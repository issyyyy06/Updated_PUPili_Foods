CREATE DATABASE IF NOT EXISTS `pupili_foods`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `pupili_foods`;

-- -------------------------------------------------------------------------
-- 1. USERS TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_code` VARCHAR(32) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('USER', 'STAFF', 'ADMIN') NOT NULL DEFAULT 'USER',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO `users` (`user_code`, `full_name`, `email`, `password_hash`, `role`) VALUES
('u-001', 'Juan Dela Cruz', 'admin@gmail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'ADMIN'),
('u-002', 'Demo PUPian', 'demo@gmail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'USER'),
('u-003', 'Staff Moderator', 'staff@gmail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'STAFF')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- -------------------------------------------------------------------------
-- 2. STALLS TABLE (Stores all campus stalls & Pureza hidden spots)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `stalls` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `location` VARCHAR(120) NOT NULL,
  `avg_price` DECIMAL(10,2) NOT NULL,
  `contact_number` VARCHAR(20) NOT NULL,
  `open_time` VARCHAR(10) NOT NULL,
  `close_time` VARCHAR(10) NOT NULL,
  `landmark_directions` VARCHAR(255) DEFAULT NULL,
  `walking_mins` TINYINT DEFAULT 3,
  `is_hidden_gem` TINYINT(1) DEFAULT 0,
  `latitude` DECIMAL(10,7) DEFAULT 14.5995000,
  `longitude` DECIMAL(10,7) DEFAULT 121.0075000,
  `status` ENUM('PENDING', 'REVIEW', 'ACTIVE', 'SUSPENDED', 'ARCHIVED') NOT NULL DEFAULT 'PENDING',
  `description` TEXT NOT NULL,
  `reason_for_suspension` TEXT DEFAULT NULL,
  `image_url` LONGTEXT DEFAULT NULL,
  `images_json` LONGTEXT DEFAULT NULL,
  `owner_id` VARCHAR(32) NOT NULL DEFAULT 'u-001',
  `date_added` DATE NOT NULL,
  `history_json` LONGTEXT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uniq_stall_name_location` (`name`, `location`)
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 3. FOODS TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `foods` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `food_code` VARCHAR(40) NOT NULL UNIQUE,
  `stall_id` INT NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `price` DECIMAL(10,2) NOT NULL,
  `rating` DECIMAL(3,1) DEFAULT 4.5,
  `is_popular` TINYINT(1) DEFAULT 1,
  `is_available` TINYINT(1) NOT NULL DEFAULT 1,
  `image_url` LONGTEXT DEFAULT NULL,
  `images_json` LONGTEXT DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 4. SUGGESTIONS TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `suggestions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `type` ENUM('Food', 'Stall') NOT NULL DEFAULT 'Food',
  `name` VARCHAR(150) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `location` VARCHAR(120) NOT NULL,
  `price` VARCHAR(40) DEFAULT NULL,
  `landmark_directions` VARCHAR(255) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `status` ENUM('Pending', 'Under Review', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  `submitted_by` VARCHAR(120) DEFAULT 'PUPian',
  `date_submitted` DATE NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 5. FEEDBACKS TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `feedbacks` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `target_type` ENUM('stall', 'food') NOT NULL DEFAULT 'stall',
  `target_id` VARCHAR(40) NOT NULL,
  `author_name` VARCHAR(120) NOT NULL,
  `is_anon` TINYINT(1) NOT NULL DEFAULT 0,
  `overall_rating` TINYINT NOT NULL DEFAULT 5,
  `quality_rating` TINYINT NOT NULL DEFAULT 5,
  `price_rating` TINYINT NOT NULL DEFAULT 5,
  `serving_rating` TINYINT NOT NULL DEFAULT 5,
  `experience_rating` TINYINT NOT NULL DEFAULT 5,
  `comment` TEXT NOT NULL,
  `reported` TINYINT(1) NOT NULL DEFAULT 0,
  `date_posted` DATE NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO `feedbacks` (`target_type`, `target_id`, `author_name`, `is_anon`, `overall_rating`, `quality_rating`, `price_rating`, `serving_rating`, `experience_rating`, `comment`, `date_posted`) VALUES
('stall', '2', 'Mikaela R.', 0, 5, 5, 5, 4, 5, 'David\'s Wings & Cafe never disappoints. Great hidden spot along Pureza after class!', '2026-09-10'),
('food', 'fd01', 'Anonymous PUPian', 1, 5, 5, 5, 5, 4, 'Sisig Rice at the Lagoon is unbeatable for the price.', '2026-09-12'),
('stall', '5', 'Carlo B.', 0, 5, 4, 4, 4, 5, 'Burger Stop is my go-to before ITech labs. Juicy patties!', '2026-09-14'),
('food', 'fd03', 'Joanna P.', 0, 4, 4, 5, 4, 4, 'Mango Graham Shake is a classic budget lifesaver on hot afternoons.', '2026-09-16');

-- -------------------------------------------------------------------------
-- 6. AUDIT LOGS TABLE
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `timestamp_iso` VARCHAR(40) NOT NULL,
  `actor` VARCHAR(120) NOT NULL,
  `action` VARCHAR(50) NOT NULL,
  `record_id` VARCHAR(40) NOT NULL,
  `details` TEXT NOT NULL
) ENGINE=InnoDB;

INSERT INTO `audit_logs` (`timestamp_iso`, `actor`, `action`, `record_id`, `details`) VALUES
('2026-06-01T08:00:00.000Z', 'Juan Dela Cruz (ADMIN)', 'CREATE', '1', 'Initialized PUPili Foods default stall dataset (8 campus stalls) in MySQL.');