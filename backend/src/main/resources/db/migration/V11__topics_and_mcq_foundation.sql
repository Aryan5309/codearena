-- CodeArena V11 Migration: Stage 18.1 Topics System & MCQ Practice Foundation
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests
-- Additive only: preserves V1-V10 and all existing subjects, problems, users, and submissions.

-- 1. Shared Topics table (supports Coding Practice, MCQ Practice, and future SQL/practical exercises)
CREATE TABLE topics (
    id BIGINT NOT NULL AUTO_INCREMENT,
    subject_id BIGINT NOT NULL,
    name VARCHAR(120) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    description TEXT NULL,
    display_order INT NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL,
    CONSTRAINT pk_topics PRIMARY KEY (id),
    CONSTRAINT fk_topics_subject FOREIGN KEY (subject_id)
        REFERENCES subjects (id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_topics_subject_slug UNIQUE (subject_id, slug),
    INDEX idx_topics_subject_pub_order (subject_id, is_published, display_order),
    INDEX idx_topics_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Connect existing coding problems to optional topics (backward-compatible nullable FK)
ALTER TABLE problems
    ADD COLUMN topic_id BIGINT NULL;

ALTER TABLE problems
    ADD CONSTRAINT fk_problems_topic FOREIGN KEY (topic_id)
        REFERENCES topics (id)
        ON DELETE SET NULL;

ALTER TABLE problems
    ADD INDEX idx_problems_topic_published (topic_id, is_published, display_order);

-- 3. Separate MCQ Questions table (never overloaded into coding problems)
CREATE TABLE mcq_questions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    subject_id BIGINT NOT NULL,
    topic_id BIGINT NULL,
    difficulty VARCHAR(20) NOT NULL,
    question_text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_option VARCHAR(1) NOT NULL,
    explanation TEXT NULL,
    xp_reward INT NOT NULL DEFAULT 5,
    display_order INT NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL,
    CONSTRAINT pk_mcq_questions PRIMARY KEY (id),
    CONSTRAINT fk_mcq_questions_subject FOREIGN KEY (subject_id)
        REFERENCES subjects (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_mcq_questions_topic FOREIGN KEY (topic_id)
        REFERENCES topics (id)
        ON DELETE SET NULL,
    CONSTRAINT chk_mcq_questions_difficulty CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
    CONSTRAINT chk_mcq_questions_correct_option CHECK (correct_option IN ('A', 'B', 'C', 'D')),
    CONSTRAINT chk_mcq_questions_xp_non_negative CHECK (xp_reward >= 0),
    INDEX idx_mcq_questions_subject_pub (subject_id, is_published, difficulty, display_order),
    INDEX idx_mcq_questions_topic_pub (topic_id, is_published, difficulty, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. MCQ Quiz / Practice Attempts
CREATE TABLE mcq_attempts (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    subject_id BIGINT NOT NULL,
    topic_id BIGINT NULL,
    total_questions INT NOT NULL DEFAULT 0,
    correct_count INT NOT NULL DEFAULT 0,
    incorrect_count INT NOT NULL DEFAULT 0,
    score_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    xp_awarded INT NOT NULL DEFAULT 0,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at TIMESTAMP NULL,
    CONSTRAINT pk_mcq_attempts PRIMARY KEY (id),
    CONSTRAINT fk_mcq_attempts_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_mcq_attempts_subject FOREIGN KEY (subject_id)
        REFERENCES subjects (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_mcq_attempts_topic FOREIGN KEY (topic_id)
        REFERENCES topics (id)
        ON DELETE SET NULL,
    CONSTRAINT chk_mcq_attempts_counts CHECK (
        total_questions >= 0 AND correct_count >= 0 AND incorrect_count >= 0
    ),
    CONSTRAINT chk_mcq_attempts_score CHECK (score_percent >= 0 AND score_percent <= 100),
    CONSTRAINT chk_mcq_attempts_xp_non_negative CHECK (xp_awarded >= 0),
    INDEX idx_mcq_attempts_user_submitted (user_id, submitted_at),
    INDEX idx_mcq_attempts_user_subject (user_id, subject_id, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Individual answers within an attempt (no duplicate question per attempt)
CREATE TABLE mcq_attempt_answers (
    id BIGINT NOT NULL AUTO_INCREMENT,
    attempt_id BIGINT NOT NULL,
    question_id BIGINT NOT NULL,
    selected_option VARCHAR(1) NULL,
    is_correct BOOLEAN NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_mcq_attempt_answers PRIMARY KEY (id),
    CONSTRAINT fk_mcq_attempt_answers_attempt FOREIGN KEY (attempt_id)
        REFERENCES mcq_attempts (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_mcq_attempt_answers_question FOREIGN KEY (question_id)
        REFERENCES mcq_questions (id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_mcq_attempt_question UNIQUE (attempt_id, question_id),
    CONSTRAINT chk_mcq_attempt_answers_option CHECK (
        selected_option IS NULL OR selected_option IN ('A', 'B', 'C', 'D')
    ),
    INDEX idx_mcq_attempt_answers_question (question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. First-correct-solve XP tracking table (prevents XP farming across reattempts)
CREATE TABLE user_mcq_solves (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    question_id BIGINT NOT NULL,
    xp_awarded INT NOT NULL,
    solved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_user_mcq_solves PRIMARY KEY (id),
    CONSTRAINT fk_user_mcq_solves_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_user_mcq_solves_question FOREIGN KEY (question_id)
        REFERENCES mcq_questions (id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_user_mcq_solve UNIQUE (user_id, question_id),
    CONSTRAINT chk_user_mcq_solves_xp_non_negative CHECK (xp_awarded >= 0),
    INDEX idx_user_mcq_solves_question (question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
