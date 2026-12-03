const express = require("express");
const mongoose = require("mongoose");
const Receipt = require("../models/Receipt");
const Counter = require("../models/Counter");
const User = require("../models/User");
const { requireAuth, requireRole, requireAdmin } = require("../middleware/auth");

const router = express.Router();

function normalizeAmount(raw) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0 || num > 999999999) {
    return null;
  }
  return Math.round(num * 100) / 100;
}

function getSessionUserId(req) {
  return req.session?.user?.id || req.session?.user?._id || req.session?.userId || null;
}

function extractId(ref) {
  if (!ref) return "";
  if (typeof ref === "object") {
    return ref._id ? String(ref._id) : "";
  }
  return String(ref).trim();
}

async function resolveReceiptUsers(receipts) {
  const list = Array.isArray(receipts) ? receipts : [];
  const missingIds = new Set();

  for (const r of list) {
    const createdObj = r.createdBy && typeof r.createdBy === "object" ? r.createdBy : null;
    if (!createdObj?.username) {
      const id = extractId(r.createdBy);
      if (mongoose.isValidObjectId(id)) missingIds.add(id);
    }

    const updatedObj = r.updatedBy && typeof r.updatedBy === "object" ? r.updatedBy : null;
    if (r.updatedBy && !updatedObj?.username) {
      const id = extractId(r.updatedBy);
      if (mongoose.isValidObjectId(id)) missingIds.add(id);
    }
  }

  let userMap = new Map();
  if (missingIds.size > 0) {
    const users = await User.find({ _id: { $in: Array.from(missingIds) } })
      .select("username")
      .lean();
    userMap = new Map(users.map((u) => [String(u._id), u.username]));
  }

  return list.map((r) => {
    const createdId = extractId(r.createdBy);
    const createdUsername =
      (r.createdBy && typeof r.createdBy === "object" && r.createdBy.username) ||
      userMap.get(createdId) ||
      "";

    const updatedId = extractId(r.updatedBy);
    const updatedUsername =
      (r.updatedBy && typeof r.updatedBy === "object" && r.updatedBy.username) ||
      userMap.get(updatedId) ||
      "";

    return {
      ...r,
      createdBy: createdUsername
        ? { _id: createdId, username: createdUsername }
        : r.createdBy || null,
      updatedBy: updatedUsername
        ? { _id: updatedId, username: updatedUsername }
        : r.updatedBy || null
    };
  });
}

// List or search receipts (admin and user)
router.get("/", requireAuth, requireRole("admin", "user"), async (req, res, next) => {
  try {
    const query = String(req.query.q || "").trim().slice(0, 100);
    const filter = {};

    if (query) {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [
        { receiptNo: regex },
        { name: regex },
        { place: regex },
        { status: regex },
        { notes: regex }
      ];
    }

    const rawReceipts = await Receipt.find(filter)
      .populate("createdBy", "username")
      .populate("updatedBy", "username")
      .sort({ year: -1, sequence: -1, createdAt: -1 })
      .lean();

    const receipts = await resolveReceiptUsers(rawReceipts);
    return res.json({ receipts });
  } catch (err) {
    return next(err);
  }
});

// Create a new receipt (admin and user)
router.post("/", requireAuth, requireRole("admin", "user"), async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const place = String(req.body.place || "").trim();
    const notes = String(req.body.notes || "").trim();
    const amount = normalizeAmount(req.body.amount);
    const status = req.body.status === "Pending" ? "Pending" : "Paid";
    const parsedDate = req.body.receiptDate ? new Date(req.body.receiptDate) : new Date();
    const createdBy = getSessionUserId(req);

    if (!createdBy) {
      return res.status(401).json({ error: "Please sign in again." });
    }
    if (!name) {
      return res.status(400).json({ error: "Contributor name is required." });
    }
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ error: "Invalid receipt date." });
    }
    if (amount === null) {
      return res.status(400).json({ error: "Invalid receipt amount." });
    }

    const year = parsedDate.getFullYear();
    const counter = await Counter.findByIdAndUpdate(
      `receipt-${year}`,
      { $inc: { value: 1 } },
      { new: true, upsert: true }
    );
    const sequence = Number(counter.value) || 1;

    const customReceiptNo =
      req.body.receiptNo !== undefined ? String(req.body.receiptNo).trim().slice(0, 40) : "";
    const receiptNo = customReceiptNo || `${year}/${String(sequence).padStart(4, "0")}`;

    const created = await Receipt.create({
      receiptNo,
      year,
      sequence,
      receiptDate: parsedDate,
      name: name.slice(0, 120),
      place: place.slice(0, 120),
      amount,
      status,
      notes: notes.slice(0, 500),
      createdBy
    });

    const found = await Receipt.findById(created._id)
      .populate("createdBy", "username")
      .populate("updatedBy", "username")
      .lean();

    const [receipt] = await resolveReceiptUsers([found]);
    return res.status(201).json({ receipt });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: "Receipt number already exists. Please retry." });
    }
    return next(err);
  }
});

// Modify an existing receipt (admin only)
router.patch("/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid receipt ID." });
    }

    const actorId = getSessionUserId(req);
    if (!actorId) {
      return res.status(401).json({ error: "Please sign in again." });
    }

    const updates = {};

    if (req.body.receiptDate !== undefined && String(req.body.receiptDate).trim() !== "") {
      const parsedDate = new Date(req.body.receiptDate);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: "Invalid receipt date." });
      }
      updates.receiptDate = parsedDate;
    }

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) {
        return res.status(400).json({ error: "Contributor name is required." });
      }
      updates.name = name.slice(0, 120);
    }

    if (req.body.place !== undefined) {
      updates.place = String(req.body.place || "").trim().slice(0, 120);
    }

    if (req.body.amount !== undefined) {
      const amount = normalizeAmount(req.body.amount);
      if (amount === null) {
        return res.status(400).json({ error: "Invalid receipt amount." });
      }
      updates.amount = amount;
    }

    if (req.body.status !== undefined) {
      if (!["Paid", "Pending"].includes(req.body.status)) {
        return res.status(400).json({ error: "Invalid status value." });
      }
      updates.status = req.body.status;
    }

    if (req.body.notes !== undefined) {
      updates.notes = String(req.body.notes || "").trim().slice(0, 500);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No valid fields to update." });
    }

    updates.updatedBy = actorId;
    updates.updatedAt = new Date();

    const updated = await Receipt.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate("createdBy", "username")
      .populate("updatedBy", "username")
      .lean();

    if (!updated) {
      return res.status(404).json({ error: "Receipt not found." });
    }

    const [receipt] = await resolveReceiptUsers([updated]);
    return res.json({ receipt });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: "Duplicate receipt constraint conflict." });
    }
    return next(err);
  }
});

// Delete an existing receipt (admin only)
router.delete("/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid receipt ID." });
    }

    const deleted = await Receipt.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: "Receipt not found." });
    }

    return res.json({ message: "Receipt deleted.", id: String(deleted._id) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;