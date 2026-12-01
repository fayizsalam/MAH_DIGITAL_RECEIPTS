const express = require("express");
const mongoose = require("mongoose");
const Receipt = require("../models/Receipt");
const Counter = require("../models/Counter");
const { requireAuth } = require("../middleware/auth");
const { makeReceiptPdf } = require("../services/pdf");
const router = express.Router();
router.use(requireAuth);

function cleanText(value, max) {
  return String(value || "").trim().slice(0, max);
}
function parseDate(value) {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

router.get("/", async (req, res, next) => {
  try {
    const q = cleanText(req.query.q, 100);
    const filter = {};
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { receiptNo: new RegExp(safe, "i") },
        { name: new RegExp(safe, "i") },
        { place: new RegExp(safe, "i") }
      ];
    }
    const receipts = await Receipt.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ receipts });
  } catch (err) { next(err); }
});

router.post("/", async (req, res, next) => {
  try {
    const name = cleanText(req.body.name, 120);
    const place = cleanText(req.body.place, 120);
    const notes = cleanText(req.body.notes, 500);
    const amount = Number(req.body.amount);
    const receiptDate = parseDate(req.body.receiptDate);
    const status = req.body.status === "Pending" ? "Pending" : "Paid";
    if (!name) return res.status(400).json({ error: "Name is required." });
    if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999) return res.status(400).json({ error: "Enter a valid amount." });
    if (!receiptDate) return res.status(400).json({ error: "Choose a valid receipt date." });

    const year = receiptDate.getFullYear();
    // MongoDB's atomic increment prevents duplicate numbers if two users submit together.
    const counter = await Counter.findOneAndUpdate(
      { _id: `receipt-${year}` },
      { $inc: { value: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    const sequence = counter.value;
    const receiptNo = `${year}-${String(sequence).padStart(3, "0")}`;
    const receipt = await Receipt.create({
      receiptNo, year, sequence, receiptDate, name, place, amount, status, notes,
      createdBy: new mongoose.Types.ObjectId(req.session.user.id)
    });
    res.status(201).json({ receipt });
  } catch (err) { next(err); }
});

router.get("/:id/pdf", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Receipt not found." });
    const receipt = await Receipt.findById(req.params.id).lean();
    if (!receipt) return res.status(404).json({ error: "Receipt not found." });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${receipt.receiptNo}.pdf"`);
    makeReceiptPdf(receipt, res);
  } catch (err) { next(err); }
});

module.exports = router;
