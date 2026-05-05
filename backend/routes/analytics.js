const router = require('express').Router();
const { body } = require('express-validator');
const pool = require('../db/connection');
const validate = require('../middleware/validate');

router.post(
  '/event',
  [
    body('event_type').trim().notEmpty().isLength({ max: 100 }),
    body('page_section').optional().trim().isLength({ max: 100 }),
    body('user_email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
    body('metadata').optional().isObject(),
  ],
  validate,
  async (req, res) => {
    const { event_type, page_section, user_email, metadata } = req.body;
    const ip_address = req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress;

    try {
      await pool.query(
        `INSERT INTO analytics_events (event_type, page_section, user_email, metadata, ip_address)
         VALUES ($1, $2, $3, $4, $5)`,
        [event_type, page_section || null, user_email || null, metadata || {}, ip_address]
      );
      res.status(201).json({ success: true });
    } catch (err) {
      console.error('Analytics error:', err.message);
      res.status(500).json({ success: false });
    }
  }
);

router.get('/summary', async (req, res) => {
  try {
    const [totals, byPlan, byAudience, recentSignups, eventCounts] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)                                        AS total_signups,
          COALESCE(SUM(amount_paid), 0)                  AS total_revenue,
          COUNT(*) FILTER (WHERE payment_status = 'completed') AS paid_signups
        FROM signups
      `),
      pool.query(`
        SELECT plan, COUNT(*) AS count, SUM(amount_paid) AS revenue
        FROM signups GROUP BY plan ORDER BY plan
      `),
      pool.query(`
        SELECT audience_type, COUNT(*) AS count
        FROM signups GROUP BY audience_type
      `),
      pool.query(`
        SELECT first_name, last_name, email, plan, amount_paid, created_at
        FROM signups ORDER BY created_at DESC LIMIT 10
      `),
      pool.query(`
        SELECT event_type, COUNT(*) AS count
        FROM analytics_events GROUP BY event_type ORDER BY count DESC
      `),
    ]);

    res.json({
      success: true,
      summary: totals.rows[0],
      by_plan: byPlan.rows,
      by_audience: byAudience.rows,
      recent_signups: recentSignups.rows,
      event_counts: eventCounts.rows,
    });
  } catch (err) {
    console.error('Summary error:', err.message);
    res.status(500).json({ success: false, message: 'Could not retrieve analytics.' });
  }
});

module.exports = router;
