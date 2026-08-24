-- =======================================================
-- Chemical Inventory Management System (CIMS)
-- Database Schema for MySQL Workbench / MySQL Server
-- Database Name: cimsdatabase
-- =======================================================

CREATE DATABASE IF NOT EXISTS cimsdatabase
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cimsdatabase;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(64) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(128) NOT NULL,
  email VARCHAR(128) NOT NULL,
  role ENUM('Admin', 'Storekeeper', 'Researcher') NOT NULL DEFAULT 'Researcher',
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_login TIMESTAMP NULL,
  created_by VARCHAR(128) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. User Credentials Export (Auditing generated credentials)
CREATE TABLE IF NOT EXISTS user_credentials_export (
  id VARCHAR(64) PRIMARY KEY,
  full_name VARCHAR(128) NOT NULL,
  email VARCHAR(128) NOT NULL,
  role VARCHAR(64) NOT NULL,
  generated_username VARCHAR(64) NOT NULL,
  temp_password VARCHAR(128) NOT NULL,
  status VARCHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Chemical Master Library
CREATE TABLE IF NOT EXISTS chemical_library (
  id VARCHAR(64) PRIMARY KEY,
  chemical_name VARCHAR(255) NOT NULL,
  cas_number VARCHAR(64) NULL,
  chemical_formula VARCHAR(128) NULL,
  molecular_weight DECIMAL(10, 3) NULL,
  category VARCHAR(128) NOT NULL,
  subcategory VARCHAR(128) NULL,
  physical_state ENUM('liquid', 'solid', 'powder', 'gas') NOT NULL DEFAULT 'liquid',
  hazard_class VARCHAR(128) NOT NULL DEFAULT 'Safe',
  intended_use TEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_chem_name (chemical_name),
  INDEX idx_cas (cas_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Current Chemical Stock
CREATE TABLE IF NOT EXISTS current_stock (
  id VARCHAR(64) PRIMARY KEY,
  chemical_id VARCHAR(64) NULL,
  chemical_name VARCHAR(255) NOT NULL,
  physical_state ENUM('liquid', 'solid', 'powder', 'gas') NOT NULL DEFAULT 'liquid',
  quantity DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
  initial_quantity DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
  unit VARCHAR(32) NOT NULL,
  container_type VARCHAR(64) NULL,
  location VARCHAR(128) NOT NULL,
  expiry_date DATE NOT NULL,
  minimum_threshold DECIMAL(12, 3) NULL,
  reorder_level DECIMAL(12, 3) NULL,
  last_updated_by VARCHAR(128) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_stock_name (chemical_name),
  INDEX idx_expiry (expiry_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Chemical Requisitions
CREATE TABLE IF NOT EXISTS chemical_requests (
  id VARCHAR(64) PRIMARY KEY,
  researcher_id VARCHAR(64) NOT NULL,
  researcher_name VARCHAR(128) NOT NULL,
  researcher_email VARCHAR(128) NOT NULL,
  chemical_name VARCHAR(255) NOT NULL,
  physical_state ENUM('liquid', 'solid', 'powder', 'gas') NOT NULL DEFAULT 'liquid',
  requested_quantity DECIMAL(12, 3) NOT NULL,
  unit VARCHAR(32) NOT NULL,
  purpose TEXT NOT NULL,
  in_system BOOLEAN NOT NULL DEFAULT TRUE,
  status ENUM('Pending', 'Approved', 'Rejected', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Pending',
  admin_remark TEXT NULL,
  approved_by VARCHAR(128) NULL,
  approved_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_req_researcher (researcher_id),
  INDEX idx_req_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Stock In / Out Transactions
CREATE TABLE IF NOT EXISTS stock_transactions (
  id VARCHAR(64) PRIMARY KEY,
  chemical_name VARCHAR(255) NOT NULL,
  type ENUM('IN', 'OUT') NOT NULL,
  quantity DECIMAL(12, 3) NOT NULL,
  unit VARCHAR(32) NOT NULL,
  performed_by VARCHAR(128) NOT NULL,
  performed_by_role VARCHAR(64) NOT NULL,
  reason TEXT NOT NULL,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tx_chem (chemical_name),
  INDEX idx_tx_time (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Email Notification Logs
CREATE TABLE IF NOT EXISTS email_notification_logs (
  id VARCHAR(64) PRIMARY KEY,
  type ENUM('LOW_STOCK', 'EXPIRING_SOON', 'NEW_USER', 'NEW_REQUEST', 'REQUEST_STATUS') NOT NULL,
  recipient_email VARCHAR(128) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  status VARCHAR(64) NOT NULL DEFAULT 'DELIVERED',
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email_type (type),
  INDEX idx_email_sent (sent_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
