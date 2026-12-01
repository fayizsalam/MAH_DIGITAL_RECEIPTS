const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeRole(value) {
  return String(value || "").trim().toLowerCase() === "admin" ? "admin" : "user";
}

router.post("/login", async (req, res, next) => {
  try {
    const username = normalizeUsername(req.body.username);
    const password = String(req.body.password || "");
    if (!username || !password) {
      return res.status(400).json({ error: "Enter your username and password." });
    }

    const user = await User.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Username or password is incorrect." });
    }

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = { id: user._id.toString(), username: user.username, role: user.role };
      req.session.save((err2) => {
        if (err2) return next(err2);
        res.json({ ok: true });
      });
    });
  } catch (err) {
    next(err);
  }
});

router.get("/users", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const users = await User.find({}, { username: 1, role: 1, createdAt: 1 })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      ok: true,
      users: users.map((u) => ({
        id: u._id.toString(),
        username: u.username,
        role: u.role,
        createdAt: u.createdAt
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.post("/users", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const username = normalizeUsername(req.body.username);
    const password = String(req.body.password || "");
    const role = normalizeRole(req.body.role);

    if (!username || !password) {
      return res.status(400).json({ error: "Enter a username and password." });
    }
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      return res.status(400).json({
        error: "Username must be 3-40 characters using letters, numbers, dots, underscores, or hyphens."
      });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters." });
    }

    const existing = await User.findOne({ username });
    if (existing) {
      return res.status(409).json({ error: "An account with that username already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await User.create({ username, passwordHash, role });

    res.status(201).json({
      ok: true,
      user: {
        id: created._id.toString(),
        username: created.username,
        role: created.role,
        createdAt: created.createdAt
      }
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/users/:id/password", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const password = String(req.body.password || "");

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters." });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    await user.save();

    res.json({ ok: true, message: `Password updated for ${user.username}` });
  } catch (err) {
    next(err);
  }
});

router.delete("/users/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }
    if (req.session.user && req.session.user.id === id) {
      return res.status(400).json({ error: "You cannot delete the currently signed-in admin account." });
    }

    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json({ ok: true, message: `Deleted user ${deleted.username}` });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.session.user });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("wisdom.sid", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production"
    });
    res.json({ ok: true });
  });
});

module.exports = router;