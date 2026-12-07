-- Phase 5 Migration: Research Tables (Tier 2)
-- Exact table and column names from docs/ER-diagram/er-description.md
-- Target: MySQL 8.4 LTS, InnoDB, utf8mb4

CREATE TABLE IF NOT EXISTS `research_project` (
  `rproject_id` INT NOT NULL AUTO_INCREMENT,
  `pi_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `domain_id` INT NOT NULL,
  `status` ENUM('active','completed') NOT NULL DEFAULT 'active',
  `start_year` INT NOT NULL,
  `end_year` INT NULL,
  PRIMARY KEY (`rproject_id`),
  KEY `idx_rp_pi_status` (`pi_id`, `status`),
  KEY `idx_rp_domain` (`domain_id`),
  CONSTRAINT `fk_rp_pi` FOREIGN KEY (`pi_id`) REFERENCES `faculty_profile` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rp_domain` FOREIGN KEY (`domain_id`) REFERENCES `domain` (`domain_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `faculty_expertise` (
  `faculty_id` INT NOT NULL,
  `domain_id` INT NOT NULL,
  `proficiency` ENUM('basic','intermediate','expert') NOT NULL,
  PRIMARY KEY (`faculty_id`, `domain_id`),
  KEY `idx_fe_domain` (`domain_id`),
  CONSTRAINT `fk_fe_faculty` FOREIGN KEY (`faculty_id`) REFERENCES `faculty_profile` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_fe_domain` FOREIGN KEY (`domain_id`) REFERENCES `domain` (`domain_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ra_opening` (
  `opening_id` INT NOT NULL AUTO_INCREMENT,
  `pi_id` INT NOT NULL,
  `rproject_id` INT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NOT NULL,
  `required_skills` TEXT NULL,
  `positions` INT NOT NULL DEFAULT 1,
  `deadline_at` DATETIME NOT NULL,
  `status` ENUM('open','closed') NOT NULL DEFAULT 'open',
  PRIMARY KEY (`opening_id`),
  KEY `idx_ra_status_deadline` (`status`, `deadline_at`),
  KEY `idx_ra_pi` (`pi_id`),
  CONSTRAINT `fk_ra_pi` FOREIGN KEY (`pi_id`) REFERENCES `faculty_profile` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ra_project` FOREIGN KEY (`rproject_id`) REFERENCES `research_project` (`rproject_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ra_application` (
  `ra_application_id` INT NOT NULL AUTO_INCREMENT,
  `opening_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `statement` TEXT NULL,
  `status` ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  `team_role` VARCHAR(100) NULL,
  `applied_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ra_application_id`),
  UNIQUE KEY `uq_ra_app_opening_student` (`opening_id`, `student_id`),
  KEY `idx_raa_student` (`student_id`),
  CONSTRAINT `fk_raa_opening` FOREIGN KEY (`opening_id`) REFERENCES `ra_opening` (`opening_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_raa_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `continuation_request` (
  `request_id` INT NOT NULL AUTO_INCREMENT,
  `rproject_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `justification` TEXT NOT NULL,
  `status` ENUM('pending','approved','declined') NOT NULL DEFAULT 'pending',
  `decided_by` INT NULL,
  `decided_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`request_id`),
  KEY `idx_cr_project_status` (`rproject_id`, `status`),
  KEY `idx_cr_student` (`student_id`),
  CONSTRAINT `fk_cr_project` FOREIGN KEY (`rproject_id`) REFERENCES `research_project` (`rproject_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cr_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cr_decided` FOREIGN KEY (`decided_by`) REFERENCES `faculty_profile` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
