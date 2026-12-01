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

exports.requireAdmin = (req, res, next) => {
  const user = req.session && req.session.user;
  if (!user) {
    if (req.originalUrl && req.originalUrl.startsWith("/api/")) {
      return res.status(401).json({ error: "Please sign in again." });
    }
    return res.redirect("/");
  }
  if (user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  return next();
};