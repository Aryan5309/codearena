-- CodeArena V7 Migration: Stage 14 Admin Dashboard, Notifications, Announcements & Audit Logs
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests

ALTER TABLE subjects
    ADD COLUMN is_coming_soon BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE subjects
    ADD COLUMN is_published BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE subjects
    ADD COLUMN updated_at TIMESTAMP NULL;

ALTER TABLE problems
    ADD COLUMN explanation TEXT NULL;

ALTER TABLE problems
    ADD COLUMN display_order INT NOT NULL DEFAULT 0;

ALTER TABLE problems
    ADD COLUMN updated_at TIMESTAMP NULL;

CREATE TABLE announcements (
    id BIGINT NOT NULL AUTO_INCREMENT,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(30) NOT NULL DEFAULT 'GENERAL',
    audience VARCHAR(40) NOT NULL DEFAULT 'ALL_USERS',
    target_subject_slug VARCHAR(50) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    created_by BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMP NULL,
    updated_at TIMESTAMP NULL,
    CONSTRAINT pk_announcements PRIMARY KEY (id),
    CONSTRAINT fk_announcements_creator FOREIGN KEY (created_by)
        REFERENCES users (id)
        ON DELETE SET NULL,
    CONSTRAINT chk_announcements_type CHECK (
        type IN ('GENERAL', 'NEW_PROBLEM', 'NEW_SUBJECT', 'MAINTENANCE', 'IMPORTANT')
    ),
    CONSTRAINT chk_announcements_audience CHECK (
        audience IN ('ALL_USERS', 'ACTIVE_STUDENTS', 'SUBJECT_STUDENTS')
    ),
    CONSTRAINT chk_announcements_status CHECK (
        status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')
    ),
    INDEX idx_announcements_status_published (status, published_at),
    INDEX idx_announcements_type_status (type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(30) NOT NULL DEFAULT 'GENERAL',
    target_url VARCHAR(255) NULL,
    event_key VARCHAR(120) NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP NULL,
    CONSTRAINT pk_notifications PRIMARY KEY (id),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE CASCADE,
    CONSTRAINT uq_notifications_user_event UNIQUE (user_id, event_key),
    CONSTRAINT chk_notifications_type CHECK (
        type IN ('GENERAL', 'NEW_PROBLEM', 'NEW_SUBJECT', 'MAINTENANCE', 'IMPORTANT', 'SYSTEM')
    ),
    INDEX idx_notifications_user_read_created (user_id, is_read, created_at),
    INDEX idx_notifications_user_created (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    admin_user_id BIGINT NOT NULL,
    action_type VARCHAR(60) NOT NULL,
    target_entity VARCHAR(50) NOT NULL,
    target_entity_id BIGINT NULL,
    metadata_json TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_admin_audit_logs PRIMARY KEY (id),
    CONSTRAINT fk_audit_admin_user FOREIGN KEY (admin_user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    INDEX idx_audit_created (created_at),
    INDEX idx_audit_admin_created (admin_user_id, created_at),
    INDEX idx_audit_target (target_entity, target_entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
