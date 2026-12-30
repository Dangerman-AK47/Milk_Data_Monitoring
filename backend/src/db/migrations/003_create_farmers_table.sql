-- Migration 003: Create farmers master table and indexes

CREATE TABLE IF NOT EXISTS farmers (
  id BIGSERIAL PRIMARY KEY,
  station_id VARCHAR(40) NOT NULL CHECK (char_length(trim(station_id)) >= 1 AND char_length(station_id) <= 40),
  farmer_code VARCHAR(20) NOT NULL CHECK (char_length(trim(farmer_code)) >= 1 AND char_length(farmer_code) <= 20),
  farmer_name VARCHAR(100) NOT NULL CHECK (char_length(trim(farmer_name)) >= 1 AND char_length(farmer_name) <= 100),
  mobile_number VARCHAR(20) NOT NULL DEFAULT '',
  enable VARCHAR(3) NOT NULL DEFAULT 'Yes' CHECK (enable IN ('Yes', 'No')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (station_id, farmer_code)
);

CREATE INDEX IF NOT EXISTS idx_farmers_station_id ON farmers (station_id);
CREATE INDEX IF NOT EXISTS idx_farmers_farmer_code ON farmers (farmer_code);
CREATE INDEX IF NOT EXISTS idx_farmers_farmer_name_lower ON farmers (LOWER(farmer_name) text_pattern_ops);
CREATE INDEX IF NOT EXISTS idx_farmers_enable ON farmers (enable);
