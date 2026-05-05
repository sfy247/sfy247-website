# Skill: express-api

Express.js API best practices for the SFY project, drawn from the official Express.js performance and security guides (expressjs.com/en/advanced/best-practice-performance.html and best-practice-security.html) and production patterns from the Express community.

## Trigger

User asks about Express routing, middleware, response format, request validation, error handling, API design, middleware order, or anything related to building or improving the Express backend.

---

## 1. Middleware Order — Order Is Everything

Express executes middleware in the order it is registered. Wrong order causes silent failures.

```javascript
// app.js — correct middleware order
const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');
const pino    = require('pino-http');

const app = express();

// 1. Security headers first — before anything else
app.use(helmet());
app.use(cors(corsOptions));

// 2. Request logging — log every request
app.use(pino({ logger }));

// 3. Body parsers — before any route reads req.body
app.use(express.json({ limit: '10kb' }));      // limit prevents large payload attacks
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// 4. Rate limiting — before routes
app.use('/api/', generalLimiter);

// 5. Static files — serve frontend
app.use(express.static(path.join(__dirname, 'frontend')));

// 6. Routes
app.use('/api/signup',    require('./routes/signup'));
app.use('/api/analytics', require('./routes/analytics'));

// 7. 404 handler — after all routes
app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found.' }));

// 8. Central error handler — always last, always 4 arguments
app.use(require('./middleware/errorHandler'));

module.exports = app;
```

---

## 2. Route File Structure — Thin Routes, Fat Services

Routes should only: validate input, call a service, return a response. No business logic in routes.

```javascript
// routes/signup.js
const router        = require('express').Router();
const { body }      = require('express-validator');
const validate      = require('../middleware/validate');
const asyncHandler  = require('../utils/asyncHandler');
const signupService = require('../services/signupService');

const rules = [
  body('email').isEmail().normalizeEmail(),
  body('plan').isIn(['starter', 'essential', 'premium']),
  body('first_name').trim().notEmpty().isLength({ max: 100 }),
];

router.post('/', rules, validate, asyncHandler(async (req, res) => {
  const signup = await signupService.create(req.body);
  res.status(201).json({ success: true, data: signup });
}));

module.exports = router;
```

```javascript
// services/signupService.js — business logic lives here
const pool     = require('../db/connection');
const AppError = require('../utils/AppError');
const { PLAN_PRICES } = require('../config');

const create = async ({ first_name, last_name, email, plan, ...rest }) => {
  const amount = PLAN_PRICES[plan];
  try {
    const { rows } = await pool.query(
      `INSERT INTO signups (first_name, last_name, email, plan, amount_paid)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, email, plan, created_at`,
      [first_name, last_name, email, plan, amount]
    );
    return rows[0];
  } catch (err) {
    if (err.code === '23505') throw new AppError('Email already registered.', 409);
    throw err;
  }
};

module.exports = { create };
```

---

## 3. Standardized API Response Format

Every endpoint returns the same envelope so the frontend can always handle responses the same way.

```javascript
// Success
{
  "success": true,
  "data": { ... },          // The actual payload
  "message": "Optional."    // Human-readable confirmation
}

// Error
{
  "success": false,
  "message": "Email already registered.",
  "errors": [               // Optional — field-level errors from validation
    { "field": "email", "message": "Valid email required" }
  ]
}
```

---

## 4. HTTP Status Codes — Use Them Correctly

| Code | When to use |
|---|---|
| 200 | GET success |
| 201 | POST created a resource |
| 204 | DELETE success (no body) |
| 400 | Bad request — validation error |
| 401 | Not authenticated |
| 403 | Authenticated but not authorized |
| 404 | Resource not found |
| 409 | Conflict — e.g. duplicate email |
| 422 | Unprocessable entity — semantically invalid |
| 429 | Rate limit exceeded |
| 500 | Server error — unexpected |
| 503 | Service unavailable — DB down, health check failed |

---

## 5. Request Logging with pino-http

```javascript
// Every request automatically logged with method, URL, status, response time
const pinoHttp = require('pino-http');
app.use(pinoHttp({
  logger,
  customLogLevel: (req, res, err) => {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
}));
```

---

## 6. CORS Configuration — Be Explicit

```javascript
const corsOptions = {
  origin: (origin, callback) => {
    const allowed = process.env.ALLOWED_ORIGINS?.split(',') || [];
    // Allow requests with no origin (mobile apps, Postman, curl)
    if (!origin || allowed.includes(origin)) return callback(null, true);
    callback(new Error(`CORS blocked: ${origin}`));
  },
  methods:      ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials:  true,
  maxAge:       86400, // Cache preflight for 24 hours
};
```

---

## 7. Compression

Enable gzip compression — reduces response size by 70%+ for JSON and HTML.

```javascript
const compression = require('compression');
// Place before routes but after security middleware
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
  level: 6, // Balance between speed and compression ratio
}));
```

---

## 8. Async Error Handling — Never Forget

Every async handler that throws must reach the error middleware via `next(err)`.

```javascript
// utils/asyncHandler.js
module.exports = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// BAD — unhandled rejection crashes Node 15+
router.get('/bad', async (req, res) => {
  const data = await db.query('...');   // throws — nobody catches it
  res.json(data);
});

// GOOD
router.get('/good', asyncHandler(async (req, res) => {
  const data = await db.query('...');
  res.json(data);
}));
```

---

## 9. Environment-Aware Behavior

```javascript
const isDev = process.env.NODE_ENV === 'development';

// Disable Express's X-Powered-By header (don't advertise your stack)
app.disable('x-powered-by'); // helmet does this too, but be explicit

// In dev: show full error stack. In production: hide it.
app.use((err, req, res, next) => {
  res.status(err.status || 500).json({
    success: false,
    message: err.isOperational ? err.message : 'Internal server error.',
    ...(isDev && { stack: err.stack, detail: err.message }),
  });
});
```

---

## 10. Security Checklist for Express

- [ ] `helmet()` applied — sets 14 security headers (CSP, HSTS, X-Frame, etc.)
- [ ] Body size limited: `express.json({ limit: '10kb' })`
- [ ] Rate limiting on all `/api/` routes
- [ ] Stricter rate limit on write endpoints (POST /signup)
- [ ] All user input validated with express-validator
- [ ] Parameterized SQL queries everywhere — no string concatenation
- [ ] `X-Powered-By` disabled
- [ ] CORS explicitly configured — not `cors()` with no options
- [ ] Passwords/tokens never logged
- [ ] `NODE_ENV=production` set in deployment

---

## Output Format

When triggered, produce one of:
- **Route scaffold** — ready-to-use route + service + validation for a new endpoint
- **Security audit** — check existing routes against this checklist
- **Refactor** — restructure a bloated route file into route/controller/service
- **Middleware config** — complete middleware setup for app.js
