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

INSERT INTO `stalls`
(`id`, `name`, `category`, `location`, `avg_price`, `contact_number`, `open_time`, `close_time`, `landmark_directions`, `walking_mins`, `is_hidden_gem`, `latitude`, `longitude`, `status`, `description`, `reason_for_suspension`, `owner_id`, `date_added`, `history_json`)
VALUES
(1, 'Sisig Rice Bowl', 'Rice Meals', 'PUP Lagoon Stalls', 65.00, '09171234567', '07:00', '19:00', 'Center kiosk inside PUP Lagoon, facing the amphitheater.', 2, 0, 14.5979000, 121.0108000, 'ACTIVE',
 'Sizzling sisig served over steamed rice, a lunchtime favorite near the lagoon.', '', 'u-001', '2026-06-01',
 '[{"timestamp":"2026-06-01T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"}]'),

(2, 'David\'s Wings & Cafe', 'Fast Food', 'Pureza St. Foods', 120.00, '09181234567', '10:00', '21:00', '2nd side street on the right walking from LRT-2 Pureza South Exit, beside the blue printing shop.', 5, 1, 14.6015000, 121.0052000, 'ACTIVE',
 'Crispy wings and brewed coffee in one cozy hidden stall along Pureza Street.', '', 'u-002', '2026-06-05',
 '[{"timestamp":"2026-06-05T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"}]'),

(3, 'Milk Tea Express', 'Drinks', 'PUP CEA Food Shop', 55.00, '09191234567', '08:00', '18:00', 'Right across the CEA Main Gate along Pureza extension.', 3, 0, 14.5998000, 121.0061000, 'PENDING',
 'Quick-serve milk tea and fruit teas for students rushing between classes.', '', 'u-001', '2026-06-10',
 '[{"timestamp":"2026-06-10T08:00:00.000Z","from":null,"to":"PENDING","action":"Seeded"}]'),

(4, 'Halo-Halo Haven', 'Desserts', 'PUP Lagoon Stalls', 45.00, '09201234567', '09:00', '18:00', 'North corner of PUP Lagoon near the Mabini Shrine walkway.', 3, 1, 14.5983000, 121.0112000, 'REVIEW',
 'A colorful halo-halo stop with daily-made ube jam and leche flan toppings.', '', 'u-003', '2026-06-12',
 '[{"timestamp":"2026-06-12T08:00:00.000Z","from":null,"to":"PENDING","action":"Seeded"},{"timestamp":"2026-06-13T08:00:00.000Z","from":"PENDING","to":"REVIEW","action":"Submitted for review"}]'),

(5, 'Burger Stop', 'Fast Food', 'PUP ITech Shops', 85.00, '09211234567', '10:00', '20:00', 'Directly outside the ITech gate along Anonas / Pureza corner.', 4, 0, 14.5991000, 121.0074000, 'ACTIVE',
 'Classic and specialty burgers grilled to order right outside ITech.', '', 'u-002', '2026-06-15',
 '[{"timestamp":"2026-06-15T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"}]'),

(6, 'Iced Coffee Corner', 'Drinks', 'PUP ITech Shops', 40.00, '09221234567', '07:00', '17:00', 'Tucked beside the computer parts shop near ITech building.', 4, 1, 14.5994000, 121.0071000, 'SUSPENDED',
 'Affordable iced coffee and cold brew for early morning ITech classes.', 'Health permit renewal pending with the campus office.', 'u-001', '2026-06-18',
 '[{"timestamp":"2026-06-18T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"},{"timestamp":"2026-06-19T08:00:00.000Z","from":"ACTIVE","to":"SUSPENDED","action":"Suspended for permit renewal"}]'),

(7, 'Lomi House', 'Rice Meals', 'PUP CEA Food Shop', 60.00, '09231234567', '07:00', '16:00', 'Small eatery alley behind CEA building, look for the yellow tarp.', 5, 1, 14.6002000, 121.0058000, 'ARCHIVED',
 'Hearty lomi noodle bowls, a long-time CEA staple since last semester.', '', 'u-003', '2026-05-20',
 '[{"timestamp":"2026-05-20T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"},{"timestamp":"2026-06-25T08:00:00.000Z","from":"ACTIVE","to":"ARCHIVED","action":"Closed for the term"}]'),

(8, 'Fruit Shake Bar', 'Drinks', 'Pureza St. Foods', 50.00, '09241234567', '08:00', '19:00', 'Along Pureza Street walking toward Teresa, opposite the pharmacy.', 3, 1, 14.6009000, 121.0055000, 'ACTIVE',
 'Fresh fruit shakes blended to order, a refreshing stop along Pureza Street.', '', 'u-002', '2026-06-20',
 '[{"timestamp":"2026-06-20T08:00:00.000Z","from":null,"to":"ACTIVE","action":"Seeded"}]')
ON DUPLICATE KEY UPDATE `avg_price` = VALUES(`avg_price`);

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

INSERT INTO `foods` (`food_code`, `stall_id`, `name`, `category`, `price`, `rating`, `is_popular`, `is_available`, `image_url`, `images_json`, `description`) VALUES
('fd01', 1, 'Sizzling Pork Sisig Rice', 'Rice Meals', 65.00, 4.8, 1, 1, '', '[]', 'Sizzling chopped pork sisig topped with calamansi, chili, and egg over steamed white rice.'),
('fd08', 1, 'Lagoon Isaw Skewers (6pcs)', 'Snacks', 30.00, 4.5, 1, 1, '', '[]', 'Char-grilled chicken & pork skewers basted in sweet-savory glaze with spiced vinegar.'),
('fd11', 1, 'Crispy Tofu Sisig Bowl', 'Rice Meals', 55.00, 4.6, 0, 1, '', '[]', 'Golden crispy tofu cubes tossed in creamy pepper sisig dressing served over hot rice.'),
('fd02', 2, 'Honey Garlic Glazed Wings', 'Fast Food', 120.00, 4.9, 1, 1, '', '[]', '4-piece double-fried chicken wings glazed in honey garlic butter sauce with steamed rice.'),
('fd12', 2, 'Yangnyeom Spicy Wings', 'Fast Food', 125.00, 4.7, 1, 1, '', '[]', 'Korean-style sweet and spicy gochujang glazed chicken wings topped with toasted sesame.'),
('fd05', 3, 'Okinawa Brown Sugar Milk Tea', 'Drinks', 55.00, 4.4, 1, 1, '', '[]', 'Roasted brown-sugar milk tea with warm chewy tapioca pearls and cream cheese foam.'),
('fd13', 3, 'Lychee Green Tea Cooler', 'Drinks', 50.00, 4.5, 0, 1, '', '[]', 'Jasmine green tea infused with sweet lychee syrup and coconut jelly.'),
('fd07', 4, 'Special Ube Halo-Halo', 'Desserts', 45.00, 4.6, 1, 1, '', '[]', 'Shaved ice dessert loaded with house-made ube halaya, leche flan, saba, and nata.'),
('fd14', 4, 'Creamy Mais Con Yelo', 'Desserts', 40.00, 4.5, 0, 1, '', '[]', 'Sweet whole kernel corn layered with crushed ice, evaporated milk, and cornflakes.'),
('fd06', 5, 'Quarter Pound Cheese Burger', 'Fast Food', 85.00, 4.6, 1, 1, '', '[]', 'Flame-grilled beef patty with melted cheddar, crisp lettuce, tomato, and house burger sauce.'),
('fd15', 5, 'Cheesy Bacon Fries Overload', 'Snacks', 65.00, 4.4, 0, 1, '', '[]', 'Crispy crinkle-cut fries drizzled with warm cheddar cheese sauce and smoky bacon bits.'),
('fd04', 6, 'Iced Caramel Macchiato', 'Drinks', 45.00, 4.5, 1, 1, '', '[]', 'Smooth cold brew espresso layered with milk and rich buttery caramel drizzle.'),
('fd10', 6, 'Iced Spanish Latte', 'Drinks', 40.00, 4.6, 0, 1, '', '[]', 'Bold espresso shaken with sweetened condensed milk and fresh milk over ice.'),
('fd09', 7, 'Batangas Lomi Overload', 'Rice Meals', 60.00, 4.5, 0, 0, '', '[]', 'Thick egg noodles in rich savory broth topped with chicharon, kikiam, meatballs, and egg.'),
('fd03', 8, 'Mango Graham Shake', 'Drinks', 50.00, 4.7, 1, 1, '', '[]', 'Fresh Carabao mango shake topped with crushed graham crackers, pearls, and caramel.'),
('fd16', 8, 'Avocado Graham Shake', 'Drinks', 55.00, 4.6, 1, 1, '', '[]', 'Creamy blended avocado shake layered with sweet milk and crunchy graham streusel.')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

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