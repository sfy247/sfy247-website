const router = require('express').Router();
const { body } = require('express-validator');
const pool = require('../db/connection');
const validate = require('../middleware/validate');
const { createCheckoutSession } = require('../services/stripe');

const PLAN_PRICES = { starter: 49.00, essential: 99.00, premium: 179.00 };

router.post(
  '/',
  [
    body('first_name').trim().notEmpty().withMessage('First name is required').isLength({ max: 100 }),
    body('last_name').trim().notEmpty().withMessage('Last name is required').isLength({ max: 100 }),
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('phone').optional({ checkFalsy: true }).isMobilePhone().withMessage('Invalid phone number'),
    body('audience_type').isIn(['elderly', 'youth', 'other']).withMessage('Invalid audience type'),
    body('plan').isIn(['starter', 'essential', 'premium']).withMessage('Invalid plan selected'),
    body('service_type').optional().trim().isLength({ max: 100 }),
    body('notes').optional().trim().isLength({ max: 1000 }),
  ],
  validate,
  async (req, res) => {
    const { first_name, last_name, email, phone, audience_type, service_type, plan, notes } = req.body;
    const amount_paid = PLAN_PRICES[plan];

    try {
      const result = await pool.query(
        `INSERT INTO signups
           (first_name, last_name, email, phone, audience_type, service_type, plan, amount_paid, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, email, plan, amount_paid, created_at`,
        [first_name, last_name, email, phone || null, audience_type, service_type || null, plan, amount_paid, notes || null]
      );

      const signup = result.rows[0];
      const checkoutSession = await createCheckoutSession({
        req,
        signup,
        customerEmail: email,
      });

      res.status(201).json({
        success: true,
        message: `Welcome to solutionforyou247, ${first_name}! Redirecting you to secure checkout.`,
        data: signup,
        checkout_url: checkoutSession.url,
      });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({
          success: false,
          message: 'This email is already registered. Please contact us if you need help.',
        });
      }
      console.error('Signup error:', err.message);
      res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
  }
);

module.exports = router;
