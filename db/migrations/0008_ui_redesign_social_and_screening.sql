-- UI Redesign & Engagement Features Migration
-- Adds Capstone Archive stars & comments, plus Career screening questions & applicant descriptions.

CREATE TABLE IF NOT EXISTS `capstone_archive_star` (
  `archive_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`archive_id`, `user_id`),
  KEY `idx_cas_user` (`user_id`),
  CONSTRAINT `fk_cas_archive` FOREIGN KEY (`archive_id`) REFERENCES `archived_project` (`archive_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cas_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `capstone_archive_comment` (
  `comment_id` INT NOT NULL AUTO_INCREMENT,
  `archive_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `body` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL,
  PRIMARY KEY (`comment_id`),
  KEY `idx_cac_archive` (`archive_id`, `deleted_at`, `created_at`),
  KEY `idx_cac_user` (`user_id`),
  CONSTRAINT `fk_cac_archive` FOREIGN KEY (`archive_id`) REFERENCES `archived_project` (`archive_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cac_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `posting`
  ADD COLUMN `screening_questions_json` JSON NULL AFTER `eligibility`;

ALTER TABLE `application`
  ADD COLUMN `applicant_description` TEXT NULL AFTER `status`,
  ADD COLUMN `screening_answers_json` JSON NULL AFTER `applicant_description`;
