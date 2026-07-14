const express  = require('express');
const passport = require('../config/passport');
const router   = express.Router();
require('dotenv').config();

const FRONTEND = process.env.FRONTEND_URL || 'http://localhost:3000';

// ── Initiate Google Login ──────────────────────────────────────
router.get('/google', passport.authenticate('google', {
  scope: ['profile', 'email']
}));

// ── Google OAuth Callback ──────────────────────────────────────
router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: `${FRONTEND}/pages/scan.html?auth=failed` }),
  (req, res) => {
    res.redirect(`${FRONTEND}/pages/dashboard.html`);
  }
);

// ── Logout ─────────────────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.json({ success: true });
    });
  });
});

// ── Get Current User ───────────────────────────────────────────
router.get('/me', (req, res) => {
  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return res.json({ user: null });
  }
  const { id, name, email, avatar, points, total_scans, created_at } = req.user;
  res.json({ user: { id, name, email, avatar, points, total_scans, created_at } });
});

module.exports = router;
