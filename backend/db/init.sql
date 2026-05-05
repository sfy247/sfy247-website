-- solutionforyou247 Database Schema

CREATE TABLE IF NOT EXISTS signups (
  id              SERIAL PRIMARY KEY,
  first_name      VARCHAR(100)   NOT NULL,
  last_name       VARCHAR(100)   NOT NULL,
  email           VARCHAR(255)   UNIQUE NOT NULL,
  phone           VARCHAR(20),
  audience_type   VARCHAR(20)    CHECK (audience_type IN ('elderly', 'youth', 'other')),
  service_type    VARCHAR(100),
  plan            VARCHAR(50)    NOT NULL CHECK (plan IN ('starter', 'essential', 'premium')),
  amount_paid     DECIMAL(10,2)  NOT NULL,
  payment_status  VARCHAR(20)    DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'cancelled')),
  notes           TEXT,
  created_at      TIMESTAMPTZ    DEFAULT NOW(),
  updated_at      TIMESTAMPTZ    DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id            SERIAL PRIMARY KEY,
  event_type    VARCHAR(100)  NOT NULL,
  page_section  VARCHAR(100),
  user_email    VARCHAR(255),
  metadata      JSONB         DEFAULT '{}',
  ip_address    VARCHAR(45),
  created_at    TIMESTAMPTZ   DEFAULT NOW()
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_signups_email        ON signups(email);
CREATE INDEX IF NOT EXISTS idx_signups_plan         ON signups(plan);
CREATE INDEX IF NOT EXISTS idx_signups_created_at   ON signups(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_signups_audience     ON signups(audience_type);
CREATE INDEX IF NOT EXISTS idx_analytics_event_type ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON analytics_events(created_at DESC);

-- Auto-update updated_at on signups
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER signups_updated_at
  BEFORE UPDATE ON signups
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
