# Skill: postgresql-nodejs

PostgreSQL best practices for Node.js applications using the `pg` (node-postgres) driver — the official and most widely used PostgreSQL client for Node.js. References: node-postgres.com, PostgreSQL official docs, and production patterns from the pg maintainer Brian Carlson.

## Trigger

User asks about database queries, connection pooling, transactions, SQL schema design, migrations, indexes, error handling from the database, or anything related to PostgreSQL and the `pg` package.

---

## 1. Always Use Pool — Never Client Per Request

```javascript
// db/connection.js
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max:                    10,      // Max concurrent connections
  idleTimeoutMillis:  30_000,      // Release idle client after 30s
  connectionTimeoutMillis: 2_000,  // Throw if no client available in 2s
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: true }
    : false,
});

pool.on('error', (err, client) => {
  console.error('Unexpected error on idle client:', err);
});

module.exports = pool;

// CORRECT — pool manages connections automatically
const { rows } = await pool.query('SELECT * FROM signups WHERE id = $1', [id]);

// WRONG — creates a new connection on every request (connection exhaustion)
const { Client } = require('pg');
const client = new Client(...);
await client.connect();
```

---

## 2. Parameterized Queries — Non-Negotiable

Never concatenate user input into SQL strings. Use `$1, $2...` placeholders always.

```javascript
// CORRECT — parameterized, immune to SQL injection
const { rows } = await pool.query(
  'SELECT * FROM signups WHERE email = $1 AND plan = $2',
  [email, plan]
);

// WRONG — SQL injection vulnerability
const { rows } = await pool.query(
  `SELECT * FROM signups WHERE email = '${email}'`  // Never do this
);
```

---

## 3. Transactions — Wrap Multi-Step Operations

When multiple queries must succeed or fail together, use a transaction. Get a dedicated client from the pool for the duration.

```javascript
const createSignupWithEvent = async (signupData, eventData) => {
  const client = await pool.connect(); // Get a dedicated client
  try {
    await client.query('BEGIN');

    const { rows: [signup] } = await client.query(
      `INSERT INTO signups (first_name, email, plan, amount_paid)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [signupData.first_name, signupData.email, signupData.plan, signupData.amount]
    );

    await client.query(
      `INSERT INTO analytics_events (event_type, user_email)
       VALUES ($1, $2)`,
      ['signup_completed', signupData.email]
    );

    await client.query('COMMIT');
    return signup;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err; // Re-throw so the route error handler catches it
  } finally {
    client.release(); // Always release back to pool — even on error
  }
};
```

---

## 4. Error Handling — Know pg Error Codes

```javascript
const PG_ERRORS = {
  UNIQUE_VIOLATION:        '23505',
  FOREIGN_KEY_VIOLATION:   '23503',
  NOT_NULL_VIOLATION:      '23502',
  CHECK_VIOLATION:         '23514',
  CONNECTION_FAILURE:      '08006',
  TOO_MANY_CONNECTIONS:    '53300',
};

try {
  await pool.query(insertSQL, values);
} catch (err) {
  switch (err.code) {
    case PG_ERRORS.UNIQUE_VIOLATION:
      throw new AppError('Email already registered.', 409);
    case PG_ERRORS.FOREIGN_KEY_VIOLATION:
      throw new AppError('Referenced record does not exist.', 400);
    case PG_ERRORS.NOT_NULL_VIOLATION:
      throw new AppError(`Field is required: ${err.column}`, 400);
    default:
      throw err; // Let central handler deal with unexpected DB errors
  }
}
```

---

## 5. Schema Design Best Practices

```sql
-- Use TIMESTAMPTZ (with timezone), never TIMESTAMP
-- Use TEXT over VARCHAR when length isn't meaningful
-- Always add CHECK constraints for enumerated values
-- Primary keys: SERIAL (int) for internal tables, UUID for external-facing IDs

CREATE TABLE signups (
  id             SERIAL PRIMARY KEY,
  email          TEXT NOT NULL,
  plan           TEXT NOT NULL CHECK (plan IN ('starter', 'essential', 'premium')),
  amount_paid    NUMERIC(10,2) NOT NULL CHECK (amount_paid > 0),
  payment_status TEXT NOT NULL DEFAULT 'pending'
                   CHECK (payment_status IN ('pending', 'completed', 'cancelled')),
  audience_type  TEXT CHECK (audience_type IN ('elderly', 'youth', 'other')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-update updated_at via trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER signups_set_updated_at
  BEFORE UPDATE ON signups
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

---

## 6. Indexing Strategy

```sql
-- Always index foreign keys
CREATE INDEX idx_signups_email      ON signups(email);

-- Index columns used in WHERE clauses frequently
CREATE INDEX idx_signups_plan       ON signups(plan);
CREATE INDEX idx_signups_created_at ON signups(created_at DESC);

-- Partial index — only index the rows you actually query
CREATE INDEX idx_signups_completed
  ON signups(created_at DESC)
  WHERE payment_status = 'completed';

-- Composite index — when you filter on two columns together
CREATE INDEX idx_events_type_date
  ON analytics_events(event_type, created_at DESC);

-- Check index usage with EXPLAIN ANALYZE
EXPLAIN ANALYZE SELECT * FROM signups WHERE email = 'test@example.com';
```

**Rules:**
- Every foreign key column should have an index
- Don't over-index write-heavy tables — each index slows INSERT/UPDATE
- Use `EXPLAIN ANALYZE` to verify indexes are being used
- Run `VACUUM ANALYZE` periodically in production

---

## 7. Migration Strategy — Numbered SQL Files

Never alter the DB schema by hand in production. Always use numbered migration files.

```
backend/db/migrations/
├── 001_create_signups.sql
├── 002_create_analytics_events.sql
├── 003_add_notes_to_signups.sql
└── 004_add_testimonials.sql
```

```sql
-- 003_add_notes_to_signups.sql
-- Safe to run multiple times with IF NOT EXISTS / IF EXISTS guards
ALTER TABLE signups ADD COLUMN IF NOT EXISTS notes TEXT;
```

**Tools:** For this project, manual numbered SQL files run via `psql` or Docker init scripts. As the project grows, migrate to **node-pg-migrate** or **db-migrate**.

---

## 8. Query Helpers — Avoid Repetition

```javascript
// db/queries.js — reusable query wrappers

const findOne = async (text, params) => {
  const { rows } = await pool.query(text, params);
  return rows[0] || null;
};

const findMany = async (text, params) => {
  const { rows } = await pool.query(text, params);
  return rows;
};

const insert = async (table, data) => {
  const keys   = Object.keys(data);
  const values = Object.values(data);
  const cols   = keys.join(', ');
  const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
  const { rows } = await pool.query(
    `INSERT INTO ${table} (${cols}) VALUES (${placeholders}) RETURNING *`,
    values
  );
  return rows[0];
};

module.exports = { findOne, findMany, insert };
```

---

## 9. Connection in Docker

```yaml
# docker-compose.yml
services:
  db:
    image: postgres:15-alpine
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 5s
      timeout: 5s
      retries: 10

  app:
    depends_on:
      db:
        condition: service_healthy  # Wait for DB to be ready before starting app
```

**Never** use `sleep 5` to wait for Postgres. Use `service_healthy` with a real health check.

---

## 10. JSONB for Flexible Data

```sql
-- analytics_events.metadata is JSONB — query it like a column
SELECT * FROM analytics_events
WHERE metadata->>'button' = 'Get Started'
  AND event_type = 'cta_click';

-- Index a JSONB field you query often
CREATE INDEX idx_events_metadata_button
  ON analytics_events ((metadata->>'button'))
  WHERE event_type = 'cta_click';
```

---

## 11. Security Rules

- All queries parameterized — no exceptions
- DB user has minimum required permissions (no superuser in app)
- `SSL: { rejectUnauthorized: true }` in production
- Never expose raw DB errors to clients — translate to AppError
- Use connection string from env var — never hardcoded
- Rotate DB credentials periodically

---

## Output Format

When triggered, produce one of:
- **Query** — write a safe parameterized query for a specific need
- **Schema** — design a table with proper constraints and indexes
- **Migration** — write a numbered SQL migration file
- **Transaction** — wrap multi-step operations safely
- **Error handler** — map pg error codes to user-friendly responses
- **Index plan** — recommend indexes based on query patterns
