-- Existing databases only. New installations already have this column in schema.sql.
ALTER TABLE arcade_runs ADD COLUMN rulesVersion SMALLINT NOT NULL DEFAULT 1;
