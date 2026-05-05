# Skill: nodejs-production

Production-grade Node.js application best practices drawn from the official Node.js documentation (nodejs.org/en/docs/guides), the Express.js security and performance guides, and the goldbergyoni/nodebestpractices repository — the most starred Node.js reference on GitHub.

## Trigger

User asks about Node.js architecture, production readiness, performance, error handling, security hardening, logging, configuration, graceful shutdown, clustering, or scaling a Node.js application.

---

## 1. Project Structure — Separation of Concerns

Follow a feature-based or layer-based structure. Never put everything in one file.

```
backend/
├── server.js           # Entry point — bootstraps app, starts listener
├── app.js              # Express app setup — middleware, routes (no listen())
├── config/
│   └── index.js        # All config from env vars, validated at startup
├── routes/             # Route definitions only — delegate to controllers
├── controllers/        # Business logic — calls services, returns responses
├── services/           # Core business rules — no HTTP context here
├── db/
│   ├── connection.js   # Pool singleton
│   └── migrations/     # SQL migration files, numbered sequentially
├── middleware/
│   ├── errorHandler.js # Central error handler (4-arg Express middleware)
│   ├── validate.js     # express-validator result checker
│   └── auth.js         # Auth/token middleware
└── utils/
    └── logger.js       # Pino or Winston logger instance
```

**Why separate app.js from server.js:** lets you import `app` in tests without binding a port. A port conflict in a test suite is a silent killer.

---

## 2. Configuration — Never Hardcode, Always Validate

```javascript
// config/index.js
require('dotenv').config();

const required = ['DATABASE_URL', 'NODE_ENV', 'PORT'];
required.forEach((key) => {
  if (!process.env[key]) throw new Error(`Missing required env var: ${key}`);
});

module.exports = {
  env:  process.env.NODE_ENV,
  port: parseInt(process.env.PORT, 10) || 3000,
  db:   { url: process.env.DATABASE_URL },
  // Never log this object — it may contain secrets
};
```

**Rules:**
- Validate all required env vars at startup — fail fast before accepting requests
- Use `.env` for local dev, never commit it
- Use platform secrets (Railway, Render, GitHub Secrets) in production
- Keep `.env.example` committed with placeholder values and comments

---

## 3. Error Handling — The Most Critical Practice

**Every async route must be wrapped or use a try/catch.** Unhandled promise rejections will crash the process in Node 15+.

### Central Error Handler (always last middleware)
```javascript
// middleware/errorHandler.js
const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const isOperational = err.isOperational || status < 500;

  logger.error({ err, req: { method: req.method, url: req.url } });

  if (!isOperational) {
    // 5xx — something unexpected, consider process restart
    process.emit('uncaughtOperationalError', err);
  }

  res.status(status).json({
    success: false,
    message: isOperational ? err.message : 'An unexpected error occurred.',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
```

### Async Route Wrapper
```javascript
// utils/asyncHandler.js
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;

// Usage in routes:
router.post('/signup', asyncHandler(async (req, res) => {
  const result = await signupService.create(req.body);
  res.status(201).json({ success: true, data: result });
}));
```

### Custom Operational Error Class
```javascript
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // Expected errors — don't page oncall
    Error.captureStackTrace(this, this.constructor);
  }
}
// throw new AppError('Email already registered.', 409);
```

---

## 4. Graceful Shutdown — Never Drop Requests

When your process receives SIGTERM (from Docker, Kubernetes, or a platform restart), finish in-flight requests before exiting.

```javascript
// server.js
const server = app.listen(port, () => logger.info(`Server on :${port}`));

const shutdown = async (signal) => {
  logger.info(`${signal} received — graceful shutdown`);

  server.close(async () => {
    await pool.end(); // close DB connection pool
    logger.info('All connections closed. Exiting.');
    process.exit(0);
  });

  // Force exit if shutdown takes too long
  setTimeout(() => {
    logger.error('Forced exit after timeout');
    process.exit(1);
  }, 10_000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection:', reason);
  shutdown('unhandledRejection');
});
```

---

## 5. Logging — Structured JSON, Not console.log

Use **Pino** (fastest) or **Winston** (most flexible). Never use `console.log` in production — it has no log levels, no structure, and can't be queried.

```javascript
// utils/logger.js — Pino
const pino = require('pino');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  ...(process.env.NODE_ENV === 'development' && {
    transport: { target: 'pino-pretty' }, // human-readable in dev
  }),
});

module.exports = logger;

// Usage:
logger.info({ userId: 123 }, 'User signed up');
logger.error({ err, requestId }, 'Signup failed');
logger.warn('Rate limit approaching');
```

**Log levels (use correctly):**
- `error` — something broke, needs attention
- `warn`  — unexpected but handled, watch it
- `info`  — normal lifecycle events (server start, signup completed)
- `debug` — detailed flow for debugging only, off in production

---

## 6. Security Hardening

```javascript
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cors = require('cors');

// Helmet sets 14 security-related HTTP headers
app.use(helmet());

// CORS — be explicit about allowed origins
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Rate limiting — protect all routes
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Try again later.' },
}));

// Stricter limit on auth/signup endpoints
const signupLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10 });
app.use('/api/signup', signupLimiter);
```

**Additional rules:**
- Always validate and sanitize user input (express-validator)
- Use parameterized queries — never string-concatenate SQL
- Never log sensitive data (passwords, tokens, full SSNs)
- Set `NODE_ENV=production` — Express disables stack traces in responses
- Use `express.json({ limit: '10kb' })` to prevent large payload attacks

---

## 7. Health Check Endpoint

Every production app needs a health check for load balancers, Docker, and uptime monitors.

```javascript
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1'); // Verify DB is reachable
    res.json({ status: 'ok', uptime: process.uptime(), timestamp: Date.now() });
  } catch (err) {
    res.status(503).json({ status: 'error', message: 'Database unavailable' });
  }
});
```

---

## 8. Database Connection Pooling

Never create a new client per request. Use a pool singleton.

```javascript
// db/connection.js
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,                     // Max connections (don't exceed DB server limit)
  idleTimeoutMillis: 30_000,   // Release idle connections after 30s
  connectionTimeoutMillis: 2_000, // Fail fast if no connection available
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: true }
    : false,
});

// Surface pool errors — prevents silent connection leaks
pool.on('error', (err) => logger.error('Idle DB client error:', err));

module.exports = pool;
```

---

## 9. Input Validation — Never Trust the Client

```javascript
const { body, validationResult } = require('express-validator');

const signupRules = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('first_name').trim().notEmpty().isLength({ max: 100 }),
  body('plan').isIn(['starter', 'essential', 'premium']),
];

// Middleware that checks results and calls next(error) on failure
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(new AppError(
      errors.array().map(e => e.msg).join(', '),
      400
    ));
  }
  next();
};
```

---

## 10. Package.json Best Practices

```json
{
  "engines": { "node": ">=20.0.0" },
  "scripts": {
    "start":   "node server.js",
    "dev":     "nodemon server.js",
    "lint":    "eslint .",
    "test":    "jest --coverage"
  },
  "dependencies": { ... },
  "devDependencies": {
    "nodemon": "^3.x",
    "eslint":  "^8.x",
    "jest":    "^29.x"
  }
}
```

**Rules:**
- Pin major versions, allow minor/patch: `"express": "^4.19.2"`
- Keep `devDependencies` separate — don't install them in production Docker builds
- Add `"engines"` field to declare minimum Node.js version
- Audit regularly: `npm audit`

---

## 11. The 12-Factor App Checklist

| Factor | Implementation |
|---|---|
| Codebase | One repo, many deploys |
| Dependencies | `package.json` — no system-level installs |
| Config | Environment variables only, never in code |
| Backing services | DB as attached resource via `DATABASE_URL` |
| Build/Release/Run | Docker separates build from run |
| Processes | Stateless — no local file storage between requests |
| Port binding | `app.listen(process.env.PORT)` |
| Concurrency | Scale via process count (clustering or containers) |
| Disposability | Fast startup + graceful shutdown (SIGTERM handler) |
| Dev/Prod parity | Docker Compose makes local match production |
| Logs | Write to stdout — platform captures and routes |
| Admin processes | Run migrations as one-off tasks, not in app startup |

---

## Output Format

When this skill is triggered, produce one of:
- **Code review** — evaluate existing code against these rules and list violations
- **Implementation guide** — step-by-step for adding a missing practice
- **Checklist** — production-readiness checklist for the current project
- **Refactor suggestion** — how to restructure a file or module
