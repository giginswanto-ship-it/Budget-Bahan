# Print Material Budget Info — Laravel + SQL

Aplikasi kontrol budget pembelian bahan print berbasis **Laravel 12** dan **Database SQL** (siap langsung jalan dengan **SQLite** maupun **MySQL / MariaDB**), mempertahankan 100% tampilan dan desain dashboard yang sama.

## Cara Menjalankan (Langsung Siap Pakai)
1. **Mode Aplikasi Desktop Windows (`.exe`) — Disarankan**:
   - Double-click file **`PrintBudgetApp.exe`** di folder ini.
   - Server Laravel + SQL berjalan otomatis di latar belakang tanpa jendela hitam CMD, dan aplikasi langsung terbuka di **jendela aplikasi desktop mandiri** (tanpa address bar browser). Saat jendela ditutup, server otomatis berhenti dengan rapi.
   - Ingin ikon aplikasi di Desktop Windows? Jalankan sekali **`desktop\Buat_Shortcut_Desktop.bat`**.
2. **Mode Browser Biasa**: Double-click **`JALANKAN_SERVER.bat`** (membuka `http://127.0.0.1:8000` di browser).
3. **Atau lewat terminal (PowerShell / CMD)**:
   ```bash
   php artisan migrate --seed
   php artisan serve
   ```
   Lalu buka browser ke `http://127.0.0.1:8000`.

## Konfigurasi Database MySQL / MariaDB (Opsional)
Secara default aplikasi menggunakan SQLite (`database/database.sqlite`) agar langsung bisa dipakai tanpa install MySQL. Jika ingin menggunakan **MySQL / MariaDB** (XAMPP / Laragon / Server):
1. Buat database `print_budget` (atau import langsung file [`database/schema_mysql.sql`](database/schema_mysql.sql)).
2. Ubah pengaturan di file `.env`:
   ```env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=print_budget
   DB_USERNAME=root
   DB_PASSWORD=
   ```
3. Jalankan migrasi & data contoh:
   ```bash
   php artisan migrate --seed
   ```

## Struktur Database SQL
- `app_settings` — Pengaturan judul, subjudul, logo perusahaan, dan default budget limit.
- `monthly_limits` — Pengaturan budget limit per periode bulan (`YYYY-MM`).
- `transactions` — Data pembelian bahan print (tanggal, no. PO/dokumen, supplier, jenis bahan, spesifikasi, qty, satuan, harga satuan, total amount, status, catatan).

## Fitur Utama & Aturan Bisnis
- **3 Kartu KPI**: `Limit` (hijau), `Used` (biru), dan `Available` (merah) + proteksi blokir otomatis baik di sisi frontend maupun backend Laravel SQL.
- **4 Ringkasan Status Dokumen (berurutan)**:
  1. `PERMOHONAN PO DISETUJUI`
  2. `BARANG SUDAH DITERIMA GUDANG` *(total barang masuk gudang)*
  3. `SUDAH DILAKUKAN PEMBAYARAN` *(otomatis mengurangi `Belum Ada Pembayaran` & `Used`, menambah kembali `Available`)*
  4. `BELUM ADA PEMBAYARAN` *(otomatis = `Barang Sudah Diterima Gudang` − `Sudah Dilakukan Pembayaran`)*
- **Tombol Simpan Perubahan (`POST /api/sync`)**: Menyimpan perubahan secara atomik ke database SQL (`DB::transaction`).
- **Akses Khusus Owner (Server-Side PIN Verification)**:
  - PIN default di `.env`: `OWNER_PIN=220717`.
  - Fitur ubah status, edit transaksi, hapus transaksi, atur budget limit, ubah profil/logo, kosongkan data, dan restore backup dikunci khusus untuk Owner dan diverifikasi langsung oleh backend Laravel.
- **Export / Import**: Export Excel (`.xls`), Export/Import CSV (+ Template CSV), Backup/Restore JSON, dan Cetak/PDF.
