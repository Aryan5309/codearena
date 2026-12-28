-- CodeArena V16 Migration: Pending Email-OTP Registrations
-- Stores BCrypt-hashed passwords and HMAC-SHA256-hashed OTPs only (never plaintext).
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests

CREATE TABLE pending_registrations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    otp_hash VARCHAR(64) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    expires_at TIMESTAMP NOT NULL,
    verified_at TIMESTAMP NULL,
    invalidated_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_pending_registrations PRIMARY KEY (id),
    INDEX idx_pending_reg_email_created (email, created_at),
    INDEX idx_pending_reg_username_created (username, created_at),
    INDEX idx_pending_reg_email_active (email, verified_at, invalidated_at, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
