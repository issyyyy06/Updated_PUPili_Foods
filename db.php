<?php
// =========================================================================
// PUPili Foods — db.php
// Secure Session Initialization, .env Loader, Self-Healing MySQL Connection,
// and Role-Based Authorization Helpers
// =========================================================================
error_reporting(0);
ini_set('display_errors', '0');

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax'
    ]);
    session_start();
}

// Load environment variables from .env.local or .env if present
function loadEnvFile(string $filePath): void {
    if (!is_readable($filePath)) return;
    $lines = file($filePath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) continue;
        $parts = explode('=', $trimmed, 2);
        if (count($parts) === 2) {
            $key = trim($parts[0]);
            $val = trim($parts[1], " \t\n\r\0\x0B\"'");
            if ($key !== '' && getenv($key) === false) {
                putenv("{$key}={$val}");
                $_ENV[$key] = $val;
            }
        }
    }
}

loadEnvFile(__DIR__ . '/.env.local');
loadEnvFile(__DIR__ . '/.env');

header('Content-Type: application/json; charset=utf-8');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    header("Access-Control-Allow-Origin: {$origin}");
    header('Access-Control-Allow-Credentials: true');
} else {
    header('Access-Control-Allow-Origin: *');
}
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, X-Requested-With, X-CSRF-Token');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

$DB_HOST = getenv('DB_HOST') ?: '127.0.0.1';
$DB_PORT = getenv('DB_PORT') ?: '3306';
$DB_NAME = getenv('DB_NAME') ?: 'pupili_foods';
$DB_USER = getenv('DB_USER') ?: 'root';
$DB_PASS = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';

try {
    $pdo = new PDO(
        "mysql:host={$DB_HOST};port={$DB_PORT};charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        ]
    );

    $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$DB_NAME}` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE `{$DB_NAME}`");

    // 1. Core Tables
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `users` (
          `id` INT AUTO_INCREMENT PRIMARY KEY,
          `user_code` VARCHAR(32) NOT NULL UNIQUE,
          `username` VARCHAR(60) DEFAULT NULL UNIQUE,
          `full_name` VARCHAR(120) NOT NULL,
          `email` VARCHAR(160) NOT NULL UNIQUE,
          `password_hash` VARCHAR(255) NOT NULL,
          `role` ENUM('USER', 'STAFF', 'ADMIN') NOT NULL DEFAULT 'USER',
          `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB;

        CREATE TABLE IF NOT EXISTS `password_resets` (
          `id` INT AUTO_INCREMENT PRIMARY KEY,
          `user_id` INT NOT NULL,
          `email` VARCHAR(160) NOT NULL,
          `role` ENUM('USER', 'STAFF', 'ADMIN') NOT NULL,
          `code_hash` VARCHAR(255) NOT NULL,
          `reset_token_hash` VARCHAR(255) DEFAULT NULL,
          `attempts` TINYINT NOT NULL DEFAULT 0,
          `verified` TINYINT(1) NOT NULL DEFAULT 0,
          `expires_at` DATETIME NOT NULL,
          `used_at` DATETIME DEFAULT NULL,
          `ip_address` VARCHAR(45) DEFAULT NULL,
          `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX `idx_reset_email_role` (`email`, `role`),
          FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB;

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
          `owner_id` VARCHAR(32) NOT NULL DEFAULT 'u-001',
          `date_added` DATE NOT NULL,
          `history_json` LONGTEXT NOT NULL,
          `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY `uniq_stall_name_location` (`name`, `location`)
        ) ENGINE=InnoDB;

        CREATE TABLE IF NOT EXISTS `foods` (
          `id` INT AUTO_INCREMENT PRIMARY KEY,
          `food_code` VARCHAR(40) NOT NULL UNIQUE,
          `stall_id` INT NOT NULL,
          `name` VARCHAR(150) NOT NULL,
          `category` VARCHAR(80) NOT NULL,
          `price` DECIMAL(10,2) NOT NULL,
          `rating` DECIMAL(3,1) DEFAULT 4.5,
          `is_popular` TINYINT(1) DEFAULT 1,
          `description` TEXT DEFAULT NULL,
          `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB;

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

        CREATE TABLE IF NOT EXISTS `audit_logs` (
          `id` INT AUTO_INCREMENT PRIMARY KEY,
          `timestamp_iso` VARCHAR(40) NOT NULL,
          `actor` VARCHAR(120) NOT NULL,
          `action` VARCHAR(50) NOT NULL,
          `record_id` VARCHAR(40) NOT NULL,
          `details` TEXT NOT NULL
        ) ENGINE=InnoDB;
    ");

    // 2. Self-healing schema migrations for existing installations
    $alterStatements = [
        "ALTER TABLE `users` ADD COLUMN `username` VARCHAR(60) DEFAULT NULL UNIQUE AFTER `user_code`",
        "ALTER TABLE `stalls` ADD COLUMN `landmark_directions` VARCHAR(255) DEFAULT NULL",
        "ALTER TABLE `stalls` ADD COLUMN `walking_mins` TINYINT DEFAULT 3",
        "ALTER TABLE `stalls` ADD COLUMN `is_hidden_gem` TINYINT(1) DEFAULT 0",
        "ALTER TABLE `stalls` ADD COLUMN `latitude` DECIMAL(10,7) DEFAULT 14.5995000",
        "ALTER TABLE `stalls` ADD COLUMN `longitude` DECIMAL(10,7) DEFAULT 121.0075000",
        "ALTER TABLE `suggestions` ADD COLUMN `landmark_directions` VARCHAR(255) DEFAULT NULL",
        "ALTER TABLE `feedbacks` ADD COLUMN `serving_rating` TINYINT NOT NULL DEFAULT 5",
        "ALTER TABLE `feedbacks` ADD COLUMN `experience_rating` TINYINT NOT NULL DEFAULT 5"
    ];
    foreach ($alterStatements as $sql) {
        try { $pdo->exec($sql); } catch (PDOException $ignore) {}
    }

    // 3. Ensure default trusted Admin, Staff, and Demo Student accounts exist with bcrypt hashes
    $seedAccounts = [
        ['code' => 'u-001', 'username' => 'admin',   'name' => 'Juan Dela Cruz',  'email' => 'admin@gmail.com', 'pass' => 'password123', 'role' => 'ADMIN'],
        ['code' => 'u-002', 'username' => 'student', 'name' => 'Demo PUPian',     'email' => 'demo@gmail.com',  'pass' => 'pupili123',   'role' => 'USER'],
        ['code' => 'u-003', 'username' => 'staff',   'name' => 'Staff Moderator', 'email' => 'staff@gmail.com', 'pass' => 'password123', 'role' => 'STAFF']
    ];

    $checkUserStmt = $pdo->prepare("SELECT id, password_hash, username FROM users WHERE LOWER(email) = :email LIMIT 1");
    $insertSeedStmt = $pdo->prepare(
        "INSERT INTO users (user_code, username, full_name, email, password_hash, role)
         VALUES (:code, :username, :name, :email, :hash, :role)"
    );
    $updateSeedStmt = $pdo->prepare(
        "UPDATE users SET username = COALESCE(username, :username), password_hash = :hash WHERE id = :id"
    );

    foreach ($seedAccounts as $sa) {
        $checkUserStmt->execute([':email' => $sa['email']]);
        $existing = $checkUserStmt->fetch();
        if (!$existing) {
            $insertSeedStmt->execute([
                ':code' => $sa['code'],
                ':username' => $sa['username'],
                ':name' => $sa['name'],
                ':email' => $sa['email'],
                ':hash' => password_hash($sa['pass'], PASSWORD_DEFAULT),
                ':role' => $sa['role']
            ]);
        } else {
            // Upgrade legacy plaintext password if found
            $stored = (string)$existing['password_hash'];
            $needsHashUpgrade = !str_starts_with($stored, '$2y$') && !str_starts_with($stored, '$argon2');
            if ($needsHashUpgrade || empty($existing['username'])) {
                $newHash = $needsHashUpgrade ? password_hash($stored ?: $sa['pass'], PASSWORD_DEFAULT) : $stored;
                $updateSeedStmt->execute([
                    ':username' => $sa['username'],
                    ':hash' => $newHash,
                    ':id' => (int)$existing['id']
                ]);
            }
        }
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'ok' => false,
        'reason' => 'Database connection error. Ensure MySQL is running and configured.'
    ]);
    exit;
}

function readJsonBody(): array {
    $raw = file_get_contents('php://input');
    if ($raw) {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }
    return !empty($_POST) ? $_POST : [];
}

function writeAudit(PDO $pdo, string $actor, string $action, string $recordId, string $details): void {
    try {
        $stmt = $pdo->prepare(
            "INSERT INTO audit_logs (timestamp_iso, actor, action, record_id, details)
             VALUES (:ts, :actor, :action, :rid, :details)"
        );
        $stmt->execute([
            ':ts' => gmdate('Y-m-d\TH:i:s.000\Z'),
            ':actor' => $actor,
            ':action' => $action,
            ':rid' => $recordId,
            ':details' => $details
        ]);
    } catch (PDOException $ignore) {}
}

function getAuthenticatedSessionUser(): ?array {
    return $_SESSION['pupili_user'] ?? null;
}

function requireRole(array $allowedRoles): array {
    $user = getAuthenticatedSessionUser();
    if (!$user || !in_array($user['role'] ?? '', $allowedRoles, true)) {
        http_response_code(403);
        echo json_encode([
            'ok' => false,
            'reason' => 'Forbidden: your account role is not authorized for this action.'
        ]);
        exit;
    }
    return $user;
}