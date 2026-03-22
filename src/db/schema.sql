CREATE TABLE IF NOT EXISTS clinicians (
  id TEXT PRIMARY KEY,
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY,
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  clinician_id TEXT NOT NULL,
  patient_id TEXT NOT NULL,
  start TEXT NOT NULL, -- ISO 8601 datetime, sqlite has no native datetime type
  end TEXT NOT NULL, -- ISO 8601 datetime, sqlite has no native datetime type
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinician_id) REFERENCES clinicians (id),
  FOREIGN KEY (patient_id) REFERENCES patients (id)
);

CREATE INDEX IF NOT EXISTS idx_appointments_clinician_time
  ON appointments (clinician_id, start, end);
