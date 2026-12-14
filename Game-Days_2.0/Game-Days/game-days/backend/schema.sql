CREATE TABLE IF NOT EXISTS quotas (category VARCHAR(24) PRIMARY KEY, capacity INT NOT NULL) ENGINE=InnoDB;
INSERT INTO quotas VALUES ('mario-kart',8),('smash',8),('fifa',8),('chill',20) ON DUPLICATE KEY UPDATE capacity=VALUES(capacity);
CREATE TABLE IF NOT EXISTS registrations (
 id VARCHAR(36) PRIMARY KEY, reference VARCHAR(24) NOT NULL,
 firstName VARCHAR(80) NOT NULL,lastName VARCHAR(80) NOT NULL,nickname VARCHAR(40) NOT NULL,
 email VARCHAR(180) NOT NULL,category VARCHAR(24) NOT NULL,
 status ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
 imageConsent BOOLEAN NOT NULL DEFAULT FALSE,createdAt VARCHAR(32) NOT NULL,
 UNIQUE KEY unique_session_email (email,category),
 INDEX category_status (category,status),
 FOREIGN KEY (category) REFERENCES quotas(category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS admins (email VARCHAR(180) PRIMARY KEY,password_hash VARCHAR(255) NOT NULL) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS login_attempts (ip_hash CHAR(64) PRIMARY KEY,attempts INT NOT NULL DEFAULT 0,window_start BIGINT NOT NULL) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS arcade_runs (
 id CHAR(48) PRIMARY KEY,firstName VARCHAR(80) NOT NULL,lastName VARCHAR(80) NOT NULL,
 seed BIGINT UNSIGNED NOT NULL,startedAt BIGINT NOT NULL,rulesVersion SMALLINT NOT NULL DEFAULT 1,finished BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS arcade_scores (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,firstName VARCHAR(80) NOT NULL,lastName VARCHAR(80) NOT NULL,
 playerKey CHAR(64) NOT NULL,score INT UNSIGNED NOT NULL,createdAt VARCHAR(32) NOT NULL,
 INDEX player_score(playerKey,score,id),INDEX ranking(score,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
