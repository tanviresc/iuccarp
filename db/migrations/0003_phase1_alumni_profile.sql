-- Phase 1 Migration: alumni_profile table for past-graduate alumni signup & student-to-alumni conversion
-- Exact table and column names from docs/ER-diagram/er-description.md

CREATE TABLE IF NOT EXISTS `alumni_profile` (
  `user_id` INT NOT NULL,
  `batch_year` INT NOT NULL,
  `graduation_year` INT NOT NULL,
  `current_position` VARCHAR(150) NULL,
  `organization` VARCHAR(150) NULL,
  `industry` VARCHAR(100) NULL,
  `career_path` TEXT NULL,
  `higher_studies` TEXT NULL,
  `preferred_contact` ENUM('in_platform','linkedin','email') NOT NULL DEFAULT 'in_platform',
  `linkedin_url` VARCHAR(255) NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_alumni_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
