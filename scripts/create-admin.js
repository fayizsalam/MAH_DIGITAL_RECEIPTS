require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");

async function upsertAccount({ email, username, password, role }) {
  const passwordHash = await bcrypt.hash(password, 12);
  const query = email ? { email } : { username };
  const setFields = {
    passwordHash,
    role,
    ...(email ? { email } : {}),
    ...(username ? { username } : {})
  };

  return User.findOneAndUpdate(
    query,
    { $set: setFields },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

(async () => {
  try {
    const adminEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const adminPassword = String(process.env.ADMIN_PASSWORD || "");
    if (!adminEmail || !adminPassword || adminPassword.length < 12 || adminPassword === "ChangeThisToAStrongPassword") {
      throw new Error("Set ADMIN_EMAIL and a unique ADMIN_PASSWORD of at least 12 characters in .env first.");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    await upsertAccount({
      email: adminEmail,
      password: adminPassword,
      role: "admin"
    });
    console.log(`Admin account ready: ${adminEmail}`);

    const userEmail = String(process.env.USER_EMAIL || "").trim().toLowerCase();
    const userUsername = String(process.env.USER_USERNAME || "").trim().toLowerCase();
    const userPassword = String(process.env.USER_PASSWORD || "");

    if (userEmail || userUsername || userPassword) {
      if ((!userEmail && !userUsername) || userPassword.length < 8) {
        throw new Error("Set USER_EMAIL (or USER_USERNAME) and USER_PASSWORD (at least 8 characters) to seed a user account.");
      }
      await upsertAccount({
        email: userEmail || undefined,
        username: userUsername || undefined,
        password: userPassword,
        role: "user"
      });
      console.log(`User account ready: ${userEmail || userUsername}`);
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();