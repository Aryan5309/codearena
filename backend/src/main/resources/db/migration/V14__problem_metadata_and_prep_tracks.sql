-- CodeArena V14 Migration: Stage 21 Structured Problem Metadata & Preparation Tracks
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests
-- Additive only: preserves V1-V13 and all existing subjects, topics, problems, test_cases, MCQs, SQL challenges, users, and submissions.
-- Stores optional rich provenance, BEU/GATE/Interview track metadata, complexity targets, and sample explanations
-- without altering the existing problems table or overwriting any admin-owned problem edits.

CREATE TABLE problem_metadata (
    id BIGINT NOT NULL AUTO_INCREMENT,
    problem_id BIGINT NOT NULL,
    stable_key VARCHAR(120) NOT NULL,
    pack_id VARCHAR(60) NOT NULL,
    challenge_type VARCHAR(30) NOT NULL DEFAULT 'CODING',
    topic_label VARCHAR(100) NULL,
    subtopic VARCHAR(120) NULL,
    prep_tags VARCHAR(200) NOT NULL DEFAULT '',
    provenance_type VARCHAR(40) NOT NULL,
    provenance_label VARCHAR(140) NOT NULL,
    source_name VARCHAR(180) NULL,
    source_url VARCHAR(500) NULL,
    beu_semester INT NULL,
    beu_subject_code VARCHAR(30) NULL,
    beu_exam_year INT NULL,
    beu_question_no VARCHAR(40) NULL,
    gate_topic VARCHAR(140) NULL,
    gate_exam_year INT NULL,
    gate_question_no VARCHAR(40) NULL,
    gate_classification VARCHAR(40) NULL,
    algorithmic_concept VARCHAR(180) NULL,
    interview_patterns VARCHAR(300) NULL,
    company_tag_status VARCHAR(40) NULL,
    company_tags VARCHAR(240) NULL,
    time_complexity VARCHAR(80) NULL,
    space_complexity VARCHAR(80) NULL,
    approach_summary TEXT NULL,
    accepted_languages VARCHAR(120) NULL,
    sample_explanations_json TEXT NULL,
    edge_cases_json TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL,
    CONSTRAINT pk_problem_metadata PRIMARY KEY (id),
    CONSTRAINT fk_problem_metadata_problem FOREIGN KEY (problem_id)
        REFERENCES problems (id)
        ON DELETE CASCADE,
    CONSTRAINT uq_problem_metadata_problem UNIQUE (problem_id),
    CONSTRAINT uq_problem_metadata_stable_key UNIQUE (stable_key),
    CONSTRAINT chk_problem_metadata_type CHECK (challenge_type IN ('CODING', 'PRACTICAL_FRONTEND')),
    CONSTRAINT chk_problem_metadata_beu_sem CHECK (beu_semester IS NULL OR (beu_semester >= 1 AND beu_semester <= 8)),
    INDEX idx_problem_metadata_pack (pack_id),
    INDEX idx_problem_metadata_beu (beu_semester, beu_subject_code),
    INDEX idx_problem_metadata_gate (gate_topic),
    INDEX idx_problem_metadata_provenance (provenance_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
