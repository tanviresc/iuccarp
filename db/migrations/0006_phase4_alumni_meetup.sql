-- Phase 4 Migration: Alumni & Meetup Tables (Tier 2)
-- Exact table and column names from docs/ER-diagram/er-description.md
-- Target: MySQL 8.4 LTS, InnoDB, utf8mb4

CREATE TABLE IF NOT EXISTS `alumni_field_privacy` (
  `user_id` INT NOT NULL,
  `field_name` VARCHAR(50) NOT NULL,
  `visibility` ENUM('public','verified_users','private') NOT NULL DEFAULT 'private',
  PRIMARY KEY (`user_id`, `field_name`),
  CONSTRAINT `fk_afp_alumni` FOREIGN KEY (`user_id`) REFERENCES `alumni_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mentorship_request` (
  `request_id` INT NOT NULL AUTO_INCREMENT,
  `student_id` INT NOT NULL,
  `alumnus_id` INT NOT NULL,
  `request_type` ENUM('mentorship','referral') NOT NULL,
  `topic` VARCHAR(200) NOT NULL,
  `message` TEXT NOT NULL,
  `status` ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `responded_at` DATETIME NULL,
  PRIMARY KEY (`request_id`),
  KEY `idx_mr_alumnus_status` (`alumnus_id`, `status`),
  KEY `idx_mr_student` (`student_id`),
  CONSTRAINT `fk_mr_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mr_alumnus` FOREIGN KEY (`alumnus_id`) REFERENCES `alumni_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `feed_post` (
  `post_id` INT NOT NULL AUTO_INCREMENT,
  `alumnus_id` INT NOT NULL,
  `post_type` ENUM('career_path','advice','job_referral') NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `body` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`post_id`),
  KEY `idx_fp_type_created` (`post_type`, `created_at`),
  KEY `idx_fp_alumnus` (`alumnus_id`),
  CONSTRAINT `fk_fp_alumnus` FOREIGN KEY (`alumnus_id`) REFERENCES `alumni_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `meetup` (
  `meetup_id` INT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `event_date` DATE NOT NULL,
  `venue` VARCHAR(200) NULL,
  `registration_open` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by` INT NOT NULL,
  PRIMARY KEY (`meetup_id`),
  KEY `idx_meetup_date` (`event_date`),
  CONSTRAINT `fk_meetup_creator` FOREIGN KEY (`created_by`) REFERENCES `user` (`user_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `meetup_rsvp` (
  `meetup_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `rsvp_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`meetup_id`, `student_id`),
  KEY `idx_mrsvp_student` (`student_id`),
  CONSTRAINT `fk_mrsvp_meetup` FOREIGN KEY (`meetup_id`) REFERENCES `meetup` (`meetup_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mrsvp_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `business_showcase` (
  `showcase_id` INT NOT NULL AUTO_INCREMENT,
  `meetup_id` INT NOT NULL,
  `alumnus_id` INT NOT NULL,
  `business_name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `website` VARCHAR(255) NULL,
  PRIMARY KEY (`showcase_id`),
  KEY `idx_bs_meetup_alumnus` (`meetup_id`, `alumnus_id`),
  CONSTRAINT `fk_bs_meetup` FOREIGN KEY (`meetup_id`) REFERENCES `meetup` (`meetup_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bs_alumnus` FOREIGN KEY (`alumnus_id`) REFERENCES `alumni_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `meetup_slot` (
  `slot_id` INT NOT NULL AUTO_INCREMENT,
  `showcase_id` INT NOT NULL,
  `start_at` DATETIME NOT NULL,
  `end_at` DATETIME NOT NULL,
  `status` ENUM('open','booked','cancelled') NOT NULL DEFAULT 'open',
  PRIMARY KEY (`slot_id`),
  KEY `idx_mslot_showcase_status` (`showcase_id`, `status`),
  CONSTRAINT `fk_mslot_showcase` FOREIGN KEY (`showcase_id`) REFERENCES `business_showcase` (`showcase_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `slot_booking` (
  `booking_id` INT NOT NULL AUTO_INCREMENT,
  `slot_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `purpose` VARCHAR(255) NULL,
  `booked_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`booking_id`),
  UNIQUE KEY `uq_slot_booking_slot` (`slot_id`),
  KEY `idx_sbook_student` (`student_id`),
  CONSTRAINT `fk_sbook_slot` FOREIGN KEY (`slot_id`) REFERENCES `meetup_slot` (`slot_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sbook_student` FOREIGN KEY (`student_id`) REFERENCES `student_profile` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
