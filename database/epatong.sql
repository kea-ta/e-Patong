-- ============================================================
-- e-Patong Database Schema
-- Run this in phpMyAdmin or MySQL CLI
-- ============================================================

CREATE DATABASE IF NOT EXISTS epatong_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE epatong_db;

-- ── USERS ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  google_id    VARCHAR(255) UNIQUE NOT NULL,
  name         VARCHAR(255) NOT NULL,
  email        VARCHAR(255) UNIQUE NOT NULL,
  avatar       VARCHAR(500),
  points       INT DEFAULT 0,
  total_scans  INT DEFAULT 0,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ── SCANS ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS scans (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT,
  item_type        VARCHAR(100) NOT NULL,
  item_name        VARCHAR(255) NOT NULL,
  condition_status ENUM('usable','for_parts','for_disposal') NOT NULL,
  condition_label  VARCHAR(100) NOT NULL,
  scrap_value_min  DECIMAL(10,2),
  scrap_value_max  DECIMAL(10,2),
  points_earned    INT DEFAULT 0,
  confidence       DECIMAL(5,2),
  is_guest         BOOLEAN DEFAULT FALSE,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ── CATALOG ITEMS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS catalog_items (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(255) NOT NULL,
  description     TEXT,
  points_required INT NOT NULL,
  reward_type     ENUM('gcash','eload','voucher','discount') NOT NULL,
  reward_value    VARCHAR(100),
  emoji           VARCHAR(10) DEFAULT '🎁',
  stock           INT DEFAULT -1,
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ── VOUCHERS ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vouchers (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT NOT NULL,
  catalog_item_id INT NOT NULL,
  code            VARCHAR(50) UNIQUE NOT NULL,
  status          ENUM('unused','used','expired') DEFAULT 'unused',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  redeemed_at     TIMESTAMP NULL,
  expires_at      TIMESTAMP NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (catalog_item_id) REFERENCES catalog_items(id)
);

-- ── SEED: CATALOG ITEMS ───────────────────────────────────────
INSERT INTO catalog_items (name, description, points_required, reward_type, reward_value, emoji) VALUES
('₱20 GCash Credit',         'Redeem for a ₱20 GCash wallet credit voucher code.',          200,  'gcash',    '₱20',     '💚'),
('₱50 GCash Credit',         'Redeem for a ₱50 GCash wallet credit voucher code.',          450,  'gcash',    '₱50',     '💚'),
('₱100 GCash Credit',        'Redeem for a ₱100 GCash wallet credit voucher code.',         850,  'gcash',    '₱100',    '💚'),
('₱20 E-Load',               'Prepaid load for any network (Globe, Smart, DITO).',          180,  'eload',    '₱20',     '📱'),
('₱50 E-Load',               'Prepaid load for any network (Globe, Smart, DITO).',          400,  'eload',    '₱50',     '📱'),
('Free E-Waste Drop-off',    'Free drop-off pass at DENR-accredited TSD facility.',         150,  'voucher',  'Free',    '♻️'),
('Eco-Bag Discount',         '20% discount voucher at partner eco-friendly stores.',        300,  'discount', '20% OFF', '🛍️'),
('₱200 GCash Credit',        'Redeem for a ₱200 GCash wallet credit voucher code.',        1600,  'gcash',    '₱200',    '💚');
