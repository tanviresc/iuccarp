-- Phase 0 Migration: Tier 1 Accounts, Verification & System Services (D1, D6, D7, Lookups)
-- Exact table and column names from docs/ER-diagram/er-description.md
-- Target: MySQL 8.4 LTS, InnoDB, utf8mb4

CREATE TABLE IF NOT EXISTS `department` (
  `department_id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `code` VARCHAR(10) NOT NULL,
  PRIMARY KEY (`department_id`),
  UNIQUE KEY `uq_department_name` (`name`),
  UNIQUE KEY `uq_department_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user` (
  `user_id` INT NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(255) NOT NULL,
  `personal_email` VARCHAR(255) NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('student','faculty','alumni','employer','admin','maintenance') NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `mobile_encrypted` VARBINARY(512) NULL,
  `university_id` VARCHAR(20) NULL,
  `preferred_language` ENUM('en','bn') NOT NULL DEFAULT 'en',
  `status` ENUM('pending_email','pending_admin','active','locked','rejected') NOT NULL DEFAULT 'pending_email',
  `failed_login_count` INT NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL,
  `email_verified_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uq_user_email` (`email`),
  UNIQUE KEY `uq_user_university_id` (`university_id`),
  KEY `idx_user_role_status` (`role`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `student_profile` (
  `user_id` INT NOT NULL,
  `department_id` INT NOT NULL,
  `admission_term` VARCHAR(20) NOT NULL,
  `expected_graduation_year` INT NULL,
  PRIMARY KEY (`user_id`),
  KEY `idx_student_department` (`department_id`),
  CONSTRAINT `fk_student_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_student_department` FOREIGN KEY (`department_id`) REFERENCES `department` (`department_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `faculty_profile` (
  `user_id` INT NOT NULL,
  `department_id` INT NOT NULL,
  `designation` VARCHAR(100) NOT NULL,
  `is_researcher` BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (`user_id`),
  KEY `idx_faculty_department` (`department_id`),
  KEY `idx_faculty_researcher` (`is_researcher`),
  CONSTRAINT `fk_faculty_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_faculty_department` FOREIGN KEY (`department_id`) REFERENCES `department` (`department_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employer_profile` (
  `user_id` INT NOT NULL,
  `organization_name` VARCHAR(150) NOT NULL,
  `industry` VARCHAR(100) NULL,
  `website` VARCHAR(255) NULL,
  `official_email` VARCHAR(255) NOT NULL,
  `allows_direct_outreach` BOOLEAN NOT NULL DEFAULT FALSE,
  `recruitment_email` VARCHAR(255) NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_employer_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `verification_request` (
  `request_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `request_type` ENUM('faculty','employer','alumni_past_graduate','student_to_alumni') NOT NULL,
  `status` ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `submitted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `reviewed_by` INT NULL,
  `reviewed_at` DATETIME NULL,
  `decision_reason` TEXT NULL,
  PRIMARY KEY (`request_id`),
  KEY `idx_vreq_status_submitted` (`status`, `submitted_at`),
  KEY `idx_vreq_user` (`user_id`),
  CONSTRAINT `fk_vreq_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_vreq_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `user` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `email_confirmation` (
  `confirmation_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `channel` ENUM('email','sms') NOT NULL,
  `purpose` ENUM('signup','password_reset') NOT NULL,
  `code_hash` VARCHAR(255) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME NULL,
  PRIMARY KEY (`confirmation_id`),
  KEY `idx_confirm_user_purpose` (`user_id`, `purpose`, `used_at`),
  KEY `idx_confirm_expires` (`expires_at`),
  CONSTRAINT `fk_confirm_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_sessions` (
  `session_id` CHAR(36) NOT NULL,
  `user_id` INT NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `ip_address` VARCHAR(45) NULL,
  `user_agent` VARCHAR(512) NULL,
  `last_activity_at` DATETIME NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `absolute_expires_at` DATETIME NOT NULL,
  `revoked_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`session_id`),
  UNIQUE KEY `uq_session_token_hash` (`token_hash`),
  KEY `idx_session_user_revoked` (`user_id`, `revoked_at`),
  KEY `idx_session_expires` (`expires_at`),
  CONSTRAINT `fk_session_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notification` (
  `notification_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `event_type` VARCHAR(50) NOT NULL,
  `channel` ENUM('in_app','email','sms') NOT NULL,
  `language` ENUM('en','bn') NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `body` TEXT NOT NULL,
  `delivery_status` ENUM('queued','sent','failed') NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `read_at` DATETIME NULL,
  PRIMARY KEY (`notification_id`),
  KEY `idx_notif_user_created` (`user_id`, `created_at`),
  KEY `idx_notif_user_read` (`user_id`, `read_at`),
  CONSTRAINT `fk_notif_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_log` (
  `log_id` INT NOT NULL AUTO_INCREMENT,
  `actor_id` INT NULL,
  `actor_role` VARCHAR(32) NULL,
  `action` VARCHAR(100) NOT NULL,
  `entity_type` VARCHAR(64) NOT NULL,
  `entity_id` VARCHAR(64) NULL,
  `outcome` ENUM('success','failure','denied') NOT NULL,
  `details` JSON NULL,
  `ip_address` VARCHAR(45) NULL,
  `request_id` CHAR(36) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `retain_until` DATETIME NOT NULL,
  PRIMARY KEY (`log_id`),
  KEY `idx_audit_created` (`created_at`),
  KEY `idx_audit_actor_created` (`actor_id`, `created_at`),
  KEY `idx_audit_action_created` (`action`, `created_at`),
  KEY `idx_audit_retain_until` (`retain_until`),
  CONSTRAINT `fk_audit_actor` FOREIGN KEY (`actor_id`) REFERENCES `user` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `error_log` (
  `error_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NULL,
  `occurred_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `severity` ENUM('info','warning','error','critical') NOT NULL,
  `module` VARCHAR(50) NOT NULL,
  `message` TEXT NOT NULL,
  `stack_trace` TEXT NULL,
  `route` VARCHAR(255) NULL,
  `request_id` CHAR(36) NULL,
  `context` JSON NULL,
  PRIMARY KEY (`error_id`),
  KEY `idx_error_occurred` (`occurred_at`),
  KEY `idx_error_severity` (`severity`, `occurred_at`),
  KEY `idx_error_module` (`module`, `occurred_at`),
  CONSTRAINT `fk_error_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `system_config` (
  `config_key` VARCHAR(100) NOT NULL,
  `config_value` TEXT NOT NULL,
  `updated_by` INT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`config_key`),
  CONSTRAINT `fk_config_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `user` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `domain` (
  `domain_id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`domain_id`),
  UNIQUE KEY `uq_domain_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `technology` (
  `technology_id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`technology_id`),
  UNIQUE KEY `uq_technology_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `skill` (
  `skill_id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`skill_id`),
  UNIQUE KEY `uq_skill_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
