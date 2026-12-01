exports.requireAuth = (req, res, next) => {
  const user = req.session && req.session.user;
  if (!user) {
    if (req.originalUrl && req.originalUrl.startsWith("/api/")) {
      return res.status(401).json({ error: "Please sign in again." });
    }
    return res.redirect("/");
  }
  return next();
};

exports.requireRole = (...allowedRoles) => {
  const normalizedRoles = allowedRoles.map((role) => String(role).toLowerCase());
  return (req, res, next) => {
    const user = req.session && req.session.user;
    if (!user) {
      if (req.originalUrl && req.originalUrl.startsWith("/api/")) {
        return res.status(401).json({ error: "Please sign in again." });
      }
      return res.redirect("/");
    }
    const role = String(user.role || "").toLowerCase();
    if (!normalizedRoles.includes(role)) {
      if (req.originalUrl && req.originalUrl.startsWith("/api/")) {
        return res.status(403).json({ error: "Insufficient permissions." });
      }
      return res.status(403).send("Insufficient permissions.");
    }
    return next();
  };
};

exports.requireAdmin = (req, res, next) => {
  const user = req.session && req.session.user;
  if (!user) {
    if (req.originalUrl && req.originalUrl.startsWith("/api/")) {
      return res.status(401).json({ error: "Please sign in again." });
    }
    return res.redirect("/");
  }
  if (String(user.role || "").toLowerCase() !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  return next();
};