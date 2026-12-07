-- Phase 3 Migration: Career & Internship Tables (Tier 1)
-- Exact table and column names from docs/ER-diagram/er-description.md
-- Target: MySQL 8.4 LTS, InnoDB, utf8mb4

CREATE TABLE IF NOT EXISTS `portfolio` (
  `portfolio_id` INT NOT NULL AUTO_INCREMENT,
  `student_id` INT NOT NULL,
  `headline` VARCHAR(200) NULL,
  `summary` TEXT NULL,
  `cv_file_path` VARCHAR(500) NULL,
  `visibility` ENUM('private','all_users','verified_employers') NOT NULL DEFAULT 'private',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`portfolio_id`),
  UNIQUE KEY `uq_portfolio_student` (`student_id`),
  CONSTRAINT `fk_portfolio_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `portfolio_item` (
  `item_id` INT NOT NULL AUTO_INCREMENT,
  `portfolio_id` INT NOT NULL,
  `item_type` ENUM('project','internship','certification','eca','experience') NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `organization` VARCHAR(150) NULL,
  `start_date` DATE NULL,
  `end_date` DATE NULL,
  `link_url` VARCHAR(255) NULL,
  PRIMARY KEY (`item_id`),
  KEY `idx_pi_portfolio` (`portfolio_id`),
  CONSTRAINT `fk_pi_portfolio` FOREIGN KEY (`portfolio_id`) REFERENCES `portfolio` (`portfolio_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `portfolio_skill` (
  `portfolio_id` INT NOT NULL,
  `skill_id` INT NOT NULL,
  PRIMARY KEY (`portfolio_id`, `skill_id`),
  KEY `idx_ps_skill` (`skill_id`),
  CONSTRAINT `fk_ps_portfolio` FOREIGN KEY (`portfolio_id`) REFERENCES `portfolio` (`portfolio_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ps_skill` FOREIGN KEY (`skill_id`) REFERENCES `skill` (`skill_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `posting` (
  `posting_id` INT NOT NULL AUTO_INCREMENT,
  `employer_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `posting_type` ENUM('job','internship') NOT NULL,
  `field` VARCHAR(100) NOT NULL,
  `description` TEXT NOT NULL,
  `location` VARCHAR(150) NULL,
  `work_mode` ENUM('onsite','remote','hybrid') NOT NULL,
  `duration` VARCHAR(50) NULL,
  `is_paid` TINYINT(1) NOT NULL DEFAULT 1,
  `eligibility` TEXT NULL,
  `deadline_at` DATETIME NOT NULL,
  `recruitment_email` VARCHAR(255) NULL,
  `status` ENUM('draft','pending_approval','published','rejected','closed') NOT NULL DEFAULT 'pending_approval',
  `reviewed_by` INT NULL,
  `reviewed_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`posting_id`),
  KEY `idx_posting_status_deadline` (`status`, `deadline_at`),
  KEY `idx_posting_employer` (`employer_id`),
  KEY `idx_posting_filters` (`posting_type`, `work_mode`, `is_paid`),
  CONSTRAINT `fk_posting_employer` FOREIGN KEY (`employer_id`) REFERENCES `employer_profile` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_posting_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `user` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `posting_skill` (
  `posting_id` INT NOT NULL,
  `skill_id` INT NOT NULL,
  PRIMARY KEY (`posting_id`, `skill_id`),
  KEY `idx_pskill_skill` (`skill_id`),
  CONSTRAINT `fk_pskill_posting` FOREIGN KEY (`posting_id`) REFERENCES `posting` (`posting_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pskill_skill` FOREIGN KEY (`skill_id`) REFERENCES `skill` (`skill_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `application` (
  `application_id` INT NOT NULL AUTO_INCREMENT,
  `posting_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `status` ENUM('applied','shortlisted','interview','offered','rejected') NOT NULL DEFAULT 'applied',
  `applied_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`application_id`),
  UNIQUE KEY `uq_application_posting_student` (`posting_id`, `student_id`),
  KEY `idx_app_student` (`student_id`),
  KEY `idx_app_posting_status` (`posting_id`, `status`),
  CONSTRAINT `fk_app_posting` FOREIGN KEY (`posting_id`) REFERENCES `posting` (`posting_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_app_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `interview` (
  `interview_id` INT NOT NULL AUTO_INCREMENT,
  `application_id` INT NOT NULL,
  `scheduled_at` DATETIME NOT NULL,
  `mode` ENUM('onsite','online') NOT NULL,
  `location_or_link` VARCHAR(255) NULL,
  `notes` TEXT NULL,
  PRIMARY KEY (`interview_id`),
  KEY `idx_interview_app` (`application_id`),
  CONSTRAINT `fk_interview_app` FOREIGN KEY (`application_id`) REFERENCES `application` (`application_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
