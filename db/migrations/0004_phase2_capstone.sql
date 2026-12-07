-- Phase 2 Migration: Capstone Tables (Tier 1 + Tier 2 Idea Board)
-- Exact table and column names from docs/ER-diagram/er-description.md
-- Target: MySQL 8.4 LTS, InnoDB, utf8mb4

CREATE TABLE IF NOT EXISTS `capstone_topic` (
  `topic_id` INT NOT NULL AUTO_INCREMENT,
  `faculty_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NOT NULL,
  `required_skills` TEXT NULL,
  `total_slots` INT NOT NULL,
  `status` ENUM('open','closed') NOT NULL DEFAULT 'open',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`topic_id`),
  KEY `idx_topic_faculty` (`faculty_id`),
  KEY `idx_topic_status` (`status`),
  CONSTRAINT `fk_topic_faculty` FOREIGN KEY (`faculty_id`) REFERENCES `faculty_profile` (`user_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `team` (
  `team_id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `created_by` INT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`team_id`),
  KEY `idx_team_creator` (`created_by`),
  CONSTRAINT `fk_team_creator` FOREIGN KEY (`created_by`) REFERENCES `student_profile` (`user_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `team_member` (
  `team_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `joined_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`team_id`, `student_id`),
  KEY `idx_tm_student` (`student_id`),
  CONSTRAINT `fk_tm_team` FOREIGN KEY (`team_id`) REFERENCES `team` (`team_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_tm_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `idea` (
  `idea_id` INT NOT NULL AUTO_INCREMENT,
  `student_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NOT NULL,
  `keywords` VARCHAR(255) NULL,
  `status` ENUM('open','ready_for_proposal','closed') NOT NULL DEFAULT 'open',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`idea_id`),
  KEY `idx_idea_student` (`student_id`),
  CONSTRAINT `fk_idea_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `idea_comment` (
  `comment_id` INT NOT NULL AUTO_INCREMENT,
  `idea_id` INT NOT NULL,
  `author_id` INT NOT NULL,
  `comment_type` ENUM('peer','faculty_advice') NOT NULL,
  `body` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`comment_id`),
  KEY `idx_ic_idea` (`idea_id`),
  CONSTRAINT `fk_ic_idea` FOREIGN KEY (`idea_id`) REFERENCES `idea` (`idea_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ic_author` FOREIGN KEY (`author_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `proposal` (
  `proposal_id` INT NOT NULL AUTO_INCREMENT,
  `team_id` INT NOT NULL,
  `topic_id` INT NULL,
  `supervisor_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `abstract` TEXT NOT NULL,
  `status` ENUM('draft','submitted','under_review','revision_requested','approved','rejected') NOT NULL DEFAULT 'draft',
  `last_saved_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `submitted_at` DATETIME NULL,
  `decided_at` DATETIME NULL,
  `decision_note` TEXT NULL,
  PRIMARY KEY (`proposal_id`),
  KEY `idx_proposal_team` (`team_id`),
  KEY `idx_proposal_supervisor_status` (`supervisor_id`, `status`),
  KEY `idx_proposal_topic_status` (`topic_id`, `status`),
  CONSTRAINT `fk_proposal_team` FOREIGN KEY (`team_id`) REFERENCES `team` (`team_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_proposal_topic` FOREIGN KEY (`topic_id`) REFERENCES `capstone_topic` (`topic_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_proposal_supervisor` FOREIGN KEY (`supervisor_id`) REFERENCES `faculty_profile` (`user_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `milestone` (
  `milestone_id` INT NOT NULL AUTO_INCREMENT,
  `proposal_id` INT NOT NULL,
  `milestone_type` ENUM('proposal_doc','progress_report','final_report','demo_link') NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `due_at` DATETIME NOT NULL,
  `submitted_at` DATETIME NULL,
  `status` ENUM('pending','submitted','reviewed') NOT NULL DEFAULT 'pending',
  `demo_url` VARCHAR(255) NULL,
  PRIMARY KEY (`milestone_id`),
  KEY `idx_milestone_proposal` (`proposal_id`),
  CONSTRAINT `fk_milestone_proposal` FOREIGN KEY (`proposal_id`) REFERENCES `proposal` (`proposal_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `submission_file` (
  `file_id` INT NOT NULL AUTO_INCREMENT,
  `milestone_id` INT NOT NULL,
  `uploaded_by` INT NOT NULL,
  `original_name` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(100) NOT NULL,
  `size_bytes` BIGINT NOT NULL,
  `storage_path` VARCHAR(500) NOT NULL,
  `scan_status` ENUM('pending','clean','infected') NOT NULL,
  `uploaded_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`file_id`),
  KEY `idx_sfile_milestone` (`milestone_id`),
  CONSTRAINT `fk_sfile_milestone` FOREIGN KEY (`milestone_id`) REFERENCES `milestone` (`milestone_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sfile_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `user` (`user_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `feedback` (
  `feedback_id` INT NOT NULL AUTO_INCREMENT,
  `milestone_id` INT NOT NULL,
  `supervisor_id` INT NOT NULL,
  `comment` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`feedback_id`),
  KEY `idx_feedback_milestone` (`milestone_id`),
  CONSTRAINT `fk_feedback_milestone` FOREIGN KEY (`milestone_id`) REFERENCES `milestone` (`milestone_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_feedback_supervisor` FOREIGN KEY (`supervisor_id`) REFERENCES `faculty_profile` (`user_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `archived_project` (
  `archive_id` INT NOT NULL AUTO_INCREMENT,
  `proposal_id` INT NULL,
  `title` VARCHAR(200) NOT NULL,
  `abstract` TEXT NOT NULL,
  `supervisor_id` INT NOT NULL,
  `domain_id` INT NOT NULL,
  `project_year` INT NOT NULL,
  `tools` TEXT NULL,
  `results` TEXT NULL,
  `limitations` TEXT NOT NULL,
  `future_work` TEXT NOT NULL,
  `report_url` VARCHAR(255) NULL,
  `github_url` VARCHAR(255) NULL,
  `archived_by` INT NULL,
  `archived_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`archive_id`),
  UNIQUE KEY `uq_archive_proposal` (`proposal_id`),
  KEY `idx_archive_domain_year` (`domain_id`, `project_year`),
  KEY `idx_archive_supervisor` (`supervisor_id`),
  FULLTEXT KEY `ft_archive_search` (`title`, `abstract`, `tools`),
  CONSTRAINT `chk_archive_limitations_nonempty` CHECK (CHAR_LENGTH(TRIM(`limitations`)) > 0),
  CONSTRAINT `chk_archive_future_work_nonempty` CHECK (CHAR_LENGTH(TRIM(`future_work`)) > 0),
  CONSTRAINT `fk_archive_proposal` FOREIGN KEY (`proposal_id`) REFERENCES `proposal` (`proposal_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_archive_supervisor` FOREIGN KEY (`supervisor_id`) REFERENCES `faculty_profile` (`user_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_archive_domain` FOREIGN KEY (`domain_id`) REFERENCES `domain` (`domain_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_archive_admin` FOREIGN KEY (`archived_by`) REFERENCES `user` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `archive_technology` (
  `archive_id` INT NOT NULL,
  `technology_id` INT NOT NULL,
  PRIMARY KEY (`archive_id`, `technology_id`),
  KEY `idx_at_tech` (`technology_id`),
  CONSTRAINT `fk_at_archive` FOREIGN KEY (`archive_id`) REFERENCES `archived_project` (`archive_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_at_tech` FOREIGN KEY (`technology_id`) REFERENCES `technology` (`technology_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
