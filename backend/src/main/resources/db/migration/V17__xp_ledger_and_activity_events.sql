-- CodeArena V17 Migration: Additive XP Transaction Ledger for Complete Admin Student Profile & Auditing
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests
-- Additive only: preserves V1-V16 and all existing users, balances, submissions, solves, MCQs, and SQL records.
-- Does NOT backfill or modify existing users.total_xp balances.
-- Historical solves are surfaced read-only from canonical solve tables labeled VERIFIED_HISTORICAL_SOURCE.
-- Rollback consideration: Dropping xp_transactions reverts only the new ledger table; core XP balances remain intact.

CREATE TABLE xp_transactions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    subject_id BIGINT NULL,
    activity_type VARCHAR(40) NOT NULL,
    source_type VARCHAR(40) NOT NULL,
    source_ref_id BIGINT NOT NULL,
    related_entity_type VARCHAR(40) NULL,
    related_entity_id BIGINT NULL,
    related_code VARCHAR(140) NULL,
    related_title VARCHAR(200) NULL,
    xp_amount INT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    origin VARCHAR(30) NOT NULL DEFAULT 'LIVE_LEDGER',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_xp_transactions PRIMARY KEY (id),
    CONSTRAINT fk_xp_tx_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_xp_tx_subject FOREIGN KEY (subject_id)
        REFERENCES subjects (id)
        ON DELETE SET NULL,
    CONSTRAINT uq_xp_tx_idempotent UNIQUE (user_id, source_type, source_ref_id),
    CONSTRAINT chk_xp_tx_activity_type CHECK (
        activity_type IN (
            'CODING_SOLVE',
            'MCQ_PRACTICE_SOLVE',
            'MCQ_QUIZ_SOLVE',
            'SQL_SOLVE',
            'MANUAL_ADJUSTMENT',
            'REVERSAL'
        )
    ),
    CONSTRAINT chk_xp_tx_source_type CHECK (
        source_type IN (
            'PROBLEM_SOLVE',
            'MCQ_SOLVE',
            'SQL_SOLVE',
            'ADMIN_ADJUSTMENT'
        )
    ),
    CONSTRAINT chk_xp_tx_origin CHECK (origin IN ('LIVE_LEDGER', 'BACKFILL_VERIFIED')),
    INDEX idx_xp_tx_user_created (user_id, created_at),
    INDEX idx_xp_tx_user_subject (user_id, subject_id, created_at),
    INDEX idx_xp_tx_user_activity (user_id, activity_type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
