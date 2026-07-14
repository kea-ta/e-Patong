// Blocks unauthenticated users — use on protected routes
const requireAuth = (req, res, next) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized. Please log in with Google.' });
};

// Attaches user if logged in, but allows guests — use on scan save
const optionalAuth = (req, res, next) => {
  next();
};

module.exports = { requireAuth, optionalAuth };
