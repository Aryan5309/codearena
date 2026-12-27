-- CodeArena V13 Migration: Stage 19.1 SQL Challenge Backend Foundation
-- Target: TiDB Cloud Serverless v8.5.3 (MySQL 8.0 compatible) & H2 MySQL-mode tests
-- Additive only: preserves V1-V12 and all existing subjects, topics, problems, MCQs, users, and submissions.
-- NOTE: Does NOT execute student SQL. Trusted admin schema/seed SQL is stored strictly as metadata
-- for a future isolated sql-runner sandbox (never executed against platform TiDB).

-- 1. SQL Challenges (separate from stdin/stdout coding problems and MCQs; reuses subjects & topics)
CREATE TABLE sql_challenges (
    id BIGINT NOT NULL AUTO_INCREMENT,
    subject_id BIGINT NOT NULL,
    topic_id BIGINT NULL,
    slug VARCHAR(120) NOT NULL,
    title VARCHAR(180) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    statement TEXT NOT NULL,
    challenge_mode VARCHAR(20) NOT NULL DEFAULT 'QUERY',
    schema_sql MEDIUMTEXT NOT NULL,
    schema_summary_json TEXT NULL,
    starter_query TEXT NULL,
    explanation TEXT NULL,
    order_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
    case_sensitive_columns BOOLEAN NOT NULL DEFAULT FALSE,
    max_execution_ms INT NOT NULL DEFAULT 2000,
    max_rows INT NOT NULL DEFAULT 500,
    xp_reward INT NOT NULL DEFAULT 15,
    display_order INT NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL,
    CONSTRAINT pk_sql_challenges PRIMARY KEY (id),
    CONSTRAINT fk_sql_challenges_subject FOREIGN KEY (subject_id)
        REFERENCES subjects (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_sql_challenges_topic FOREIGN KEY (topic_id)
        REFERENCES topics (id)
        ON DELETE SET NULL,
    CONSTRAINT uq_sql_challenges_slug UNIQUE (slug),
    CONSTRAINT chk_sql_challenges_difficulty CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
    CONSTRAINT chk_sql_challenges_mode CHECK (challenge_mode IN ('QUERY', 'DML')),
    CONSTRAINT chk_sql_challenges_exec_ms CHECK (max_execution_ms > 0 AND max_execution_ms <= 10000),
    CONSTRAINT chk_sql_challenges_max_rows CHECK (max_rows > 0 AND max_rows <= 5000),
    CONSTRAINT chk_sql_challenges_xp_non_negative CHECK (xp_reward >= 0),
    INDEX idx_sql_challenges_subject_pub (subject_id, is_published, display_order),
    INDEX idx_sql_challenges_topic_pub (topic_id, is_published, display_order),
    INDEX idx_sql_challenges_difficulty_pub (is_published, difficulty, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. SQL Test Cases (sample & hidden datasets + expected tabular results)
CREATE TABLE sql_test_cases (
    id BIGINT NOT NULL AUTO_INCREMENT,
    challenge_id BIGINT NOT NULL,
    name VARCHAR(120) NULL,
    seed_sql MEDIUMTEXT NOT NULL,
    verification_query TEXT NULL,
    expected_result_json MEDIUMTEXT NOT NULL,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    order_index INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_sql_test_cases PRIMARY KEY (id),
    CONSTRAINT fk_sql_test_cases_challenge FOREIGN KEY (challenge_id)
        REFERENCES sql_challenges (id)
        ON DELETE CASCADE,
    INDEX idx_sql_test_cases_challenge_sample (challenge_id, is_sample, order_index)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. SQL Submissions (immutable graded attempt history)
CREATE TABLE sql_submissions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    challenge_id BIGINT NOT NULL,
    query_text MEDIUMTEXT NOT NULL,
    verdict VARCHAR(30) NOT NULL,
    passed_count INT NOT NULL DEFAULT 0,
    total_count INT NOT NULL DEFAULT 0,
    failed_case_order INT NULL,
    execution_time_ms INT NULL,
    error_message VARCHAR(500) NULL,
    xp_awarded INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_sql_submissions PRIMARY KEY (id),
    CONSTRAINT fk_sql_submissions_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_sql_submissions_challenge FOREIGN KEY (challenge_id)
        REFERENCES sql_challenges (id)
        ON DELETE RESTRICT,
    CONSTRAINT chk_sql_submissions_verdict CHECK (
        verdict IN (
            'ACCEPTED',
            'WRONG_ANSWER',
            'SQL_ERROR',
            'TIME_LIMIT_EXCEEDED',
            'OUTPUT_LIMIT_EXCEEDED',
            'INTERNAL_ERROR'
        )
    ),
    CONSTRAINT chk_sql_submissions_counts CHECK (passed_count >= 0 AND total_count >= 0),
    CONSTRAINT chk_sql_submissions_xp_non_negative CHECK (xp_awarded >= 0),
    INDEX idx_sql_submissions_user_challenge (user_id, challenge_id, created_at),
    INDEX idx_sql_submissions_user_created (user_id, created_at),
    INDEX idx_sql_submissions_challenge_verdict (challenge_id, verdict)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. First-correct-solve SQL XP guard (prevents duplicate XP awards)
CREATE TABLE user_sql_solves (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    challenge_id BIGINT NOT NULL,
    accepted_submission_id BIGINT NOT NULL,
    xp_awarded INT NOT NULL,
    solved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_user_sql_solves PRIMARY KEY (id),
    CONSTRAINT fk_user_sql_solves_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_user_sql_solves_challenge FOREIGN KEY (challenge_id)
        REFERENCES sql_challenges (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_user_sql_solves_submission FOREIGN KEY (accepted_submission_id)
        REFERENCES sql_submissions (id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_user_sql_solve UNIQUE (user_id, challenge_id),
    CONSTRAINT chk_user_sql_solves_xp_non_negative CHECK (xp_awarded >= 0),
    INDEX idx_user_sql_solves_challenge (challenge_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
