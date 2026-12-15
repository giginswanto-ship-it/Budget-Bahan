-- ============================================================================
-- Print Material Budget Info — SQL Schema (MySQL / MariaDB 8.0+)
-- Kompatibel penuh dengan Laravel Migrations di folder database/migrations/
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `print_budget`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `print_budget`;

-- 1. Tabel Pengaturan Aplikasi & Profil Perusahaan
CREATE TABLE IF NOT EXISTS `app_settings` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(160) NOT NULL DEFAULT 'Print Material Budget Info',
  `subtitle` VARCHAR(255) NULL,
  `logo_text` VARCHAR(20) NOT NULL DEFAULT 'PRINT',
  `logo_sub` VARCHAR(20) NOT NULL DEFAULT 'BUDGET',
  `logo_data_url` LONGTEXT NULL,
  `default_limit` BIGINT UNSIGNED NOT NULL DEFAULT 220000000,
  `is_sample_data` TINYINT(1) NOT NULL DEFAULT 1,
  `sample_banner_dismissed` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel Budget Limit Per Bulan (Format period_key: YYYY-MM)
CREATE TABLE IF NOT EXISTS `monthly_limits` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `period_key` CHAR(7) NOT NULL,
  `limit_amount` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `monthly_limits_period_key_unique` (`period_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel Transaksi Pembelian Bahan Print
-- Status dokumen:
--   belum_faktur = Permohonan PO Disetujui (mengurangi Available / masuk Used)
--   sudah_faktur = Barang Sudah Diterima Gudang - Belum Ada Pembayaran (masuk Used)
--   sudah_bayar  = Sudah Dilakukan Pembayaran (Bebas Limit / Used berkurang & Available bertambah)
CREATE TABLE IF NOT EXISTS `transactions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tx_code` VARCHAR(64) NOT NULL,
  `tx_date` DATE NOT NULL,
  `period_key` CHAR(7) NOT NULL,
  `supplier` VARCHAR(180) NOT NULL,
  `doc_no` VARCHAR(120) NULL,
  `material_type` VARCHAR(120) NOT NULL DEFAULT 'Lainnya',
  `material_spec` VARCHAR(255) NOT NULL,
  `qty` DECIMAL(12, 2) NOT NULL DEFAULT 1.00,
  `unit` VARCHAR(40) NOT NULL DEFAULT 'Pcs',
  `unit_price` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `amount` BIGINT UNSIGNED NOT NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'belum_faktur',
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `transactions_tx_code_unique` (`tx_code`),
  KEY `transactions_period_key_index` (`period_key`),
  KEY `transactions_tx_date_index` (`tx_date`),
  KEY `transactions_status_index` (`status`),
  KEY `transactions_supplier_index` (`supplier`),
  KEY `transactions_material_type_index` (`material_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
