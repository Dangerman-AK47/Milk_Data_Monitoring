-- Migration 001: Create milk monitoring records table and performance indexes

CREATE TABLE IF NOT EXISTS records (
  id BIGSERIAL PRIMARY KEY,
  srno SMALLINT NOT NULL CHECK (srno BETWEEN 1 AND 9999),
  idno SMALLINT NOT NULL CHECK (idno BETWEEN 1 AND 9999),
  time CHAR(5) NOT NULL CHECK (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  shift CHAR(1) NOT NULL CHECK (shift IN ('M', 'E')),
  animal CHAR(1) NOT NULL CHECK (animal IN ('C', 'B', 'M', 'A')),
  record_type SMALLINT NOT NULL CHECK (record_type BETWEEN 0 AND 99),
  fat_val NUMERIC(4, 2) NOT NULL CHECK (fat_val >= 0 AND fat_val <= 99.99),
  f_entry CHAR(1) NOT NULL CHECK (f_entry IN ('A', 'M')),
  snf_val NUMERIC(4, 2) NOT NULL CHECK (snf_val >= 0 AND snf_val <= 99.99),
  clr_val NUMERIC(4, 2) NOT NULL CHECK (clr_val >= 0 AND clr_val <= 99.99),
  water SMALLINT NOT NULL CHECK (water BETWEEN 0 AND 9999),
  ltr NUMERIC(6, 2) NOT NULL CHECK (ltr >= 0 AND ltr <= 5000.00),
  rate NUMERIC(5, 2) NOT NULL CHECK (rate >= 0 AND rate <= 999.99),
  rs NUMERIC(7, 2) NOT NULL CHECK (rs >= 0 AND rs <= 99999.99),
  protine NUMERIC(4, 2) NOT NULL CHECK (protine >= 0 AND protine <= 99.99),
  lacto NUMERIC(4, 2) NOT NULL CHECK (lacto >= 0 AND lacto <= 99.99),
  station_id VARCHAR(40) NOT NULL CHECK (char_length(trim(station_id)) >= 1 AND char_length(station_id) <= 40),
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Primary dashboard ordering (latest received records first)
CREATE INDEX IF NOT EXISTS idx_records_received_at_id
  ON records (received_at DESC, id DESC);

-- Filter by SHIFT
CREATE INDEX IF NOT EXISTS idx_records_shift_received_at
  ON records (shift, received_at DESC, id DESC);

-- Filter and distinct lookup by StationID
CREATE INDEX IF NOT EXISTS idx_records_station_id
  ON records (station_id);

-- Case-insensitive prefix lookup on StationID
CREATE INDEX IF NOT EXISTS idx_records_station_id_lower
  ON records (LOWER(station_id) text_pattern_ops);

-- Combined SHIFT + StationID filtering
CREATE INDEX IF NOT EXISTS idx_records_shift_station_received
  ON records (shift, station_id, received_at DESC, id DESC);
