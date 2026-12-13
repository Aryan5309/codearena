-- CodeArena V1 Schema Migration
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible)

CREATE TABLE subjects (
    id BIGINT NOT NULL AUTO_INCREMENT,
    slug VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(40) NOT NULL,
    description TEXT NULL,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_subjects PRIMARY KEY (id),
    CONSTRAINT uq_subjects_slug UNIQUE (slug),
    INDEX idx_subjects_category_active (category, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE problems (
    id BIGINT NOT NULL AUTO_INCREMENT,
    subject_id BIGINT NOT NULL,
    slug VARCHAR(120) NOT NULL,
    title VARCHAR(180) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    statement TEXT NOT NULL,
    constraints_text TEXT NULL,
    input_format TEXT NULL,
    output_format TEXT NULL,
    sample_input TEXT NULL,
    sample_output TEXT NULL,
    xp_reward INT NOT NULL DEFAULT 10,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_problems PRIMARY KEY (id),
    CONSTRAINT uq_problems_slug UNIQUE (slug),
    CONSTRAINT fk_problems_subject FOREIGN KEY (subject_id)
        REFERENCES subjects (id)
        ON DELETE RESTRICT,
    CONSTRAINT chk_problems_difficulty CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
    INDEX idx_problems_subject_difficulty (subject_id, difficulty, is_published)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Note: Rows with is_sample = FALSE are hidden judge test cases.
-- Their input_data and expected_output must never be exposed by student-facing APIs.
CREATE TABLE test_cases (
    id BIGINT NOT NULL AUTO_INCREMENT,
    problem_id BIGINT NOT NULL,
    input_data TEXT NOT NULL,
    expected_output TEXT NOT NULL,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    order_index INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_test_cases PRIMARY KEY (id),
    CONSTRAINT fk_test_cases_problem FOREIGN KEY (problem_id)
        REFERENCES problems (id)
        ON DELETE CASCADE,
    INDEX idx_test_cases_problem_sample (problem_id, is_sample, order_index)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
