function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Non authentifié. Veuillez vous connecter.' });
  }
  next();
}

function requireManager(req, res, next) {
  if (!req.session || req.session.role !== 'manager') {
    return res.status(403).json({ error: "Action réservée au manager." });
  }
  next();
}

module.exports = { requireAuth, requireManager };
