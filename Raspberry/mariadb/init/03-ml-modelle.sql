-- Gespeicherte ML-Modelle der n8n-Workflows (siehe Raspberry/n8n/README.md).
--
-- Workflow "7 ML: Isolation Forest trainieren" und "8 ML: LSTM Durchlaufzeit"
-- legen ihr trainiertes Modell als JSON in dieser Tabelle ab. Der
-- Anomalie-Poller (Workflow 1) liest das Isolation-Forest-Modell von hier.
--
-- Läuft bei einer NEUEN Installation automatisch mit. Bei einer BESTEHENDEN
-- Installation einmalig manuell einspielen (auf dem Pi im Ordner Raspberry):
--   docker compose -f compose/docker-compose.yml exec -T db \
--     sh -c 'mariadb -u root -p"$MARIADB_ROOT_PASSWORD" telemetry' < mariadb/init/03-ml-modelle.sql

USE telemetry;

CREATE TABLE IF NOT EXISTS ml_modelle (
    name VARCHAR(60) PRIMARY KEY,
    typ VARCHAR(30) NOT NULL,
    modell LONGTEXT NOT NULL,
    info TEXT,
    trainiert_am DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

GRANT SELECT, INSERT, UPDATE ON telemetry.ml_modelle TO 'anomalie_writer'@'%';
GRANT SELECT ON telemetry.ml_modelle TO 'mcp_read'@'%';

FLUSH PRIVILEGES;
