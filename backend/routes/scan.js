const express  = require('express');
const db       = require('../config/db');
const { optionalAuth, requireAuth } = require('../middleware/authMiddleware');
const router   = express.Router();

// ── E-Waste data: points and scrap values per category ─────────
const EWASTE_DATA = {
  'Mobile Phone':      { points: 50,  scrapMin: 50,  scrapMax: 200 },
  'Laptop':            { points: 150, scrapMin: 200, scrapMax: 800 },
  'Tablet':            { points: 80,  scrapMin: 100, scrapMax: 400 },
  'Battery':           { points: 30,  scrapMin: 15,  scrapMax: 50  },
  'Charger/Adapter':   { points: 20,  scrapMin: 10,  scrapMax: 40  },
  'Circuit Board':     { points: 100, scrapMin: 100, scrapMax: 400 },
  'Monitor/Display':   { points: 120, scrapMin: 150, scrapMax: 500 },
  'Keyboard':          { points: 25,  scrapMin: 20,  scrapMax: 80  },
  'Mouse':             { points: 15,  scrapMin: 10,  scrapMax: 40  },
  'Television':        { points: 130, scrapMin: 200, scrapMax: 600 },
};

// ── POST /api/scan/save — save a scan result ───────────────────
router.post('/save', optionalAuth, async (req, res) => {
  const {
    item_type, item_name, condition_status,
    condition_label, confidence
  } = req.body;

  if (!item_type || !item_name || !condition_status) {
    return res.status(400).json({ error: 'Missing required scan fields.' });
  }

  const meta      = EWASTE_DATA[item_name] || { points: 10, scrapMin: 5, scrapMax: 30 };
  const isGuest   = !req.isAuthenticated || !req.isAuthenticated();
  const userId    = isGuest ? null : req.user.id;

  // Guests earn 0 points; logged-in users earn full points
  const pointsEarned = isGuest ? 0 : meta.points;

  try {
    const [result] = await db.query(
      `INSERT INTO scans
         (user_id, item_type, item_name, condition_status, condition_label,
          scrap_value_min, scrap_value_max, points_earned, confidence, is_guest)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, item_type, item_name, condition_status, condition_label,
       meta.scrapMin, meta.scrapMax, pointsEarned, confidence, isGuest]
    );

    // Award points and increment scan count for logged-in users
    if (!isGuest) {
      await db.query(
        'UPDATE users SET points = points + ?, total_scans = total_scans + 1 WHERE id = ?',
        [pointsEarned, userId]
      );
    }

    const [saved] = await db.query('SELECT * FROM scans WHERE id = ?', [result.insertId]);

    res.json({
      success:      true,
      scan:         saved[0],
      pointsEarned: pointsEarned,
      isGuest,
    });

  } catch (err) {
    console.error('Save scan error:', err);
    res.status(500).json({ error: 'Failed to save scan.' });
  }
});

// ── GET /api/scan/history — get logged-in user's scan history ──
router.get('/history', requireAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT * FROM scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json({ scans: rows });
  } catch (err) {
    console.error('Scan history error:', err);
    res.status(500).json({ error: 'Failed to fetch scan history.' });
  }
});

module.exports = router;
