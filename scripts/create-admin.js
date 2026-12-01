require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");

(async () => {
  try {
    const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const password = String(process.env.ADMIN_PASSWORD || "");
    if (!email || !password || password.length < 12 || password === "ChangeThisToAStrongPassword") {
      throw new Error("Set ADMIN_EMAIL and a unique ADMIN_PASSWORD of at least 12 characters in .env first.");
    }
    await mongoose.connect(process.env.MONGODB_URI);
    const passwordHash = await bcrypt.hash(password, 12);
    await User.findOneAndUpdate(
      { email },
      { $set: { email, passwordHash, role: "admin" } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    console.log(`Admin account ready: ${email}`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
