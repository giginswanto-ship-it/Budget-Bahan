<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="csrf-token" content="{{ csrf_token() }}" />
  <title>Print Budget Info — Kontrol Budget Pembelian Bahan Print</title>
  <link rel="icon" type="image/x-icon" href="{{ asset('favicon.ico') }}" />
  <link rel="manifest" href="{{ asset('manifest.json') }}" />
  <link rel="stylesheet" href="{{ asset('css/styles.css') }}" />
</head>
<body>
  <div class="app-shell">
    <!-- Sample Data Notice Banner -->
    <div id="sampleBanner" class="sample-banner hidden">
      <div>
        <strong>Mode Data Contoh:</strong> Saat ini ditampilkan contoh data pembelian bahan print agar Anda dapat langsung melihat tampilan dashboard. Anda dapat menghapus data contoh kapan saja untuk mulai input data asli.
      </div>
      <div class="sample-banner-actions">
        <button type="button" class="btn btn-sm btn-secondary" id="btnDismissSample">Tutup Info</button>
        <button type="button" class="btn btn-sm btn-danger-outline" id="btnClearSample">Kosongkan &amp; Mulai Baru</button>
      </div>
    </div>

    <!-- Top Header -->
    <header class="top-header">
      <div class="brand-area">
        <div class="brand-logo-box" id="brandLogoBox" title="Klik untuk ganti logo atau nama perusahaan">
          <span id="brandLogoText">PRINT</span>
          <span class="brand-logo-sub" id="brandLogoSub">BUDGET</span>
        </div>
        <div class="brand-title-wrap">
          <h1 id="appTitle">Print Material Budget Info</h1>
          <div class="brand-subtitle" id="appSubtitle">Kontrol Budget Pembelian Bahan Print — Proteksi Limit Aktif</div>
        </div>
      </div>

      <div class="header-controls">
        <!-- Period Selector -->
        <div class="period-picker" title="Pilih Periode Bulan &amp; Tahun">
          <button type="button" class="period-nav-btn" id="btnPrevMonth" aria-label="Bulan Sebelumnya">&#8249;</button>
          <div class="period-select-wrap">
            <select id="selectMonth" class="period-select" aria-label="Bulan"></select>
            <select id="selectYear" class="period-select" aria-label="Tahun"></select>
          </div>
          <button type="button" class="period-nav-btn" id="btnNextMonth" aria-label="Bulan Berikutnya">&#8250;</button>
        </div>

        <button type="button" class="btn btn-primary" id="btnOpenAddTx">+ Tambah Pembelian</button>
        <button type="button" class="btn btn-save" id="btnSaveChanges" title="Simpan semua perubahan ke database SQL">&#128190; Simpan Perubahan</button>
        <button type="button" class="btn btn-owner" id="btnOwnerMode" title="Buka/Kunci akses Owner untuk edit, ubah status, dan hapus">&#128274; Owner</button>
        <button type="button" class="btn btn-secondary" id="btnOpenLimitModal">Atur Limit</button>

        <div class="dropdown" id="dataDropdown">
          <button type="button" class="btn btn-secondary" id="btnDataMenu">Excel / Backup &#9662;</button>
          <div class="dropdown-menu" id="dataDropdownMenu">
            <button type="button" class="dropdown-item" id="btnExportExcel">&#128202; Export ke Excel (.xls)</button>
            <button type="button" class="dropdown-item" id="btnExportCsv">&#128196; Export ke CSV (.csv)</button>
            <button type="button" class="dropdown-item" id="btnDownloadTemplate">&#128229; Download Template CSV</button>
            <button type="button" class="dropdown-item" id="btnImportCsv">&#128228; Import Data CSV</button>
            <div class="dropdown-divider"></div>
            <button type="button" class="dropdown-item" id="btnBackupJson">&#128190; Backup Semua Data (JSON)</button>
            <button type="button" class="dropdown-item" id="btnRestoreJson">&#128260; Restore Backup (JSON)</button>
            <div class="dropdown-divider"></div>
            <button type="button" class="dropdown-item" id="btnPrintReport">&#128424; Cetak / Simpan PDF</button>
          </div>
        </div>

        <button type="button" class="btn btn-secondary btn-icon" id="btnOpenSettings" title="Pengaturan Perusahaan &amp; Logo">&#9881;</button>
      </div>
    </header>

    <!-- Hidden File Inputs for Import -->
    <input type="file" id="csvFileInput" accept=".csv,text/csv" style="display:none" />
    <input type="file" id="jsonFileInput" accept=".json,application/json" style="display:none" />

    <!-- KPI Section (Budget Meter on Left, 3 Signature Gradient KPI Cards on Right) -->
    <section class="kpi-section">
      <div class="budget-meter-box">
        <div class="budget-meter-header">
          <span>Penggunaan Budget <strong id="meterPeriodLabel">-</strong></span>
          <strong id="meterPercentText">0%</strong>
        </div>
        <div class="budget-progress-track">
          <div class="budget-progress-fill" id="budgetProgressFill"></div>
        </div>
        <div class="budget-meter-foot">
          <span id="meterStatusHint">Proteksi blokir otomatis aktif jika melebihi sisa limit.</span>
          <span id="meterTxCount">0 transaksi</span>
        </div>
      </div>

      <div class="kpi-cards">
        <div class="kpi-card kpi-limit clickable" id="kpiLimitCard" title="Klik untuk mengatur Budget Limit bulan ini">
          <div class="kpi-top-row">
            <span>Limit</span>
            <span class="kpi-edit-hint">Edit</span>
          </div>
          <div class="kpi-value" id="kpiLimitVal">0</div>
        </div>

        <div class="kpi-card kpi-used">
          <div class="kpi-top-row">
            <span>Used</span>
            <span id="kpiUsedPct">0%</span>
          </div>
          <div class="kpi-value" id="kpiUsedVal">0</div>
        </div>

        <div class="kpi-card kpi-available">
          <div class="kpi-top-row">
            <span>Available</span>
            <span id="kpiAvailPct">100%</span>
          </div>
          <div class="kpi-value" id="kpiAvailVal">0</div>
        </div>
      </div>
    </section>

    <!-- Main 2-Column Dashboard Grid (Matching Attached Reference Layout) -->
    <section class="dashboard-grid">
      <!-- Left Stack: Summary Table + 3 Icon Action Cards -->
      <div class="left-stack">
        <div class="summary-table-card">
          <table class="summary-table">
            <thead>
              <tr>
                <th class="col-no">NO</th>
                <th>DESCRIPTION</th>
                <th colspan="2" class="col-amount">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              <tr data-filter="belum_faktur" class="summary-row">
                <td class="col-no">1</td>
                <td class="col-desc">
                  PERMOHONAN PO DISETUJUI
                  <span class="row-count-pill" id="countRowBelumFaktur">0</span>
                </td>
                <td class="col-currency">RP</td>
                <td class="col-amount" id="sumBelumFaktur">0</td>
              </tr>
              <tr data-filter="barang_diterima" class="summary-row">
                <td class="col-no">2</td>
                <td class="col-desc">
                  BARANG SUDAH DITERIMA GUDANG
                  <span class="row-count-pill" id="countRowSudah">0</span>
                </td>
                <td class="col-currency">RP</td>
                <td class="col-amount" id="sumSudahFaktur">0</td>
              </tr>
              <tr data-filter="sudah_bayar" class="summary-row">
                <td class="col-no">3</td>
                <td class="col-desc">
                  SUDAH DILAKUKAN PEMBAYARAN
                  <span class="row-count-pill" id="countRowSudahBayar">0</span>
                  <span class="row-count-pill" style="background:#e6f6ec;color:#1f6f43;">Bebas Limit</span>
                </td>
                <td class="col-currency">RP</td>
                <td class="col-amount" id="sumSudahBayar">0</td>
              </tr>
              <tr data-filter="belum_bayar" class="summary-row">
                <td class="col-no">4</td>
                <td class="col-desc">
                  BELUM ADA PEMBAYARAN
                  <span class="row-count-pill" id="countRowBelumSj">0</span>
                  <span class="row-count-pill" style="background:#fdecec;color:#b42318;">Otomatis</span>
                </td>
                <td class="col-currency">RP</td>
                <td class="col-amount" id="sumBelumSj">0</td>
              </tr>
            </tbody>
          </table>
          <div class="summary-table-footer">
            <span>Klik baris status atau kartu di bawah untuk menyaring daftar pembelian.</span>
            <strong id="summaryTotalText">Total: Rp 0</strong>
          </div>
        </div>

        <!-- 4 Ordered Status Action Cards -->
        <div class="status-cards-grid">
          <button type="button" class="status-tile" data-filter="belum_faktur" id="tileBelumFaktur">
            <span class="status-tile-badge" id="badgeTileBelumFaktur">0</span>
            <div class="status-tile-icon" aria-hidden="true">
              <!-- Approved PO Document SVG -->
              <svg viewBox="0 0 76 72" width="66" height="64">
                <rect x="12" y="8" width="42" height="54" rx="4" fill="#eff6ff" stroke="#3b82f6" stroke-width="2"/>
                <rect x="12" y="8" width="42" height="15" rx="4" fill="#2563eb"/>
                <rect x="12" y="18" width="42" height="5" fill="#2563eb"/>
                <text x="33" y="19.5" text-anchor="middle" font-size="10" font-weight="800" fill="#ffffff" letter-spacing="0.8">PO</text>
                <rect x="19" y="29" width="24" height="3.2" rx="1.6" fill="#60a5fa"/>
                <rect x="19" y="36.5" width="28" height="3.2" rx="1.6" fill="#93c5fd"/>
                <rect x="19" y="44" width="18" height="3.2" rx="1.6" fill="#93c5fd"/>
                <circle cx="53" cy="50" r="13" fill="#1d4ed8" stroke="#ffffff" stroke-width="2.5"/>
                <path d="M47.5 50.2l3.8 3.8 7.5-7.6" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <span class="status-tile-label">Permohonan PO Disetujui</span>
          </button>

          <button type="button" class="status-tile" data-filter="barang_diterima" id="tileSudahFaktur">
            <span class="status-tile-badge" id="badgeTileSudahFaktur">0</span>
            <div class="status-tile-icon" aria-hidden="true">
              <!-- Warehouse & Package Received SVG -->
              <svg viewBox="0 0 76 72" width="66" height="64">
                <!-- Warehouse Roof & Walls -->
                <path d="M8 28L36 10l28 18v30a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V28z" fill="#e2e8f0" stroke="#475569" stroke-width="2" stroke-linejoin="round"/>
                <path d="M6 29L36 10l30 19" fill="none" stroke="#334155" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
                <!-- Warehouse Doorway -->
                <rect x="18" y="32" width="36" height="29" rx="2" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
                <!-- Cardboard Package Inside Warehouse -->
                <rect x="23" y="40" width="26" height="21" rx="2" fill="#f5a65b" stroke="#d97706" stroke-width="1.6"/>
                <rect x="33" y="40" width="6" height="8" fill="#ea580c"/>
                <!-- Received Check Badge -->
                <circle cx="57" cy="50" r="13" fill="#0d9488" stroke="#ffffff" stroke-width="2.5"/>
                <path d="M51.5 50.2l3.8 3.8 7.5-7.6" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <span class="status-tile-label">Barang Sudah Diterima Gudang</span>
          </button>

          <button type="button" class="status-tile" data-filter="sudah_bayar" id="tileSudahBayar">
            <span class="status-tile-badge" id="badgeTileSudahBayar">0</span>
            <div class="status-tile-icon" aria-hidden="true">
              <!-- Banknote / Payment Completed SVG -->
              <svg viewBox="0 0 76 72" width="66" height="64">
                <rect x="8" y="17" width="54" height="36" rx="4" fill="#d1fae5" stroke="#10b981" stroke-width="2"/>
                <rect x="14" y="23" width="42" height="24" rx="2" fill="#6ee7b7" opacity="0.55"/>
                <circle cx="35" cy="35" r="8.5" fill="#10b981"/>
                <text x="35" y="39" text-anchor="middle" font-size="10" font-weight="800" fill="#ffffff">Rp</text>
                <circle cx="56" cy="50" r="13" fill="#059669" stroke="#ffffff" stroke-width="2.5"/>
                <path d="M50.5 50.2l3.8 3.8 7.5-7.6" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <span class="status-tile-label">Sudah Dilakukan Pembayaran</span>
          </button>

          <button type="button" class="status-tile" data-filter="belum_bayar" id="tileBelumSj">
            <span class="status-tile-badge" id="badgeTileBelumSj">0</span>
            <div class="status-tile-icon" aria-hidden="true">
              <!-- Unpaid Bill / Pending Payment SVG -->
              <svg viewBox="0 0 76 72" width="66" height="64">
                <rect x="12" y="8" width="42" height="54" rx="4" fill="#fff5f5" stroke="#ef4444" stroke-width="2"/>
                <rect x="12" y="8" width="42" height="15" rx="4" fill="#dc2626"/>
                <rect x="12" y="18" width="42" height="5" fill="#dc2626"/>
                <text x="33" y="19.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="#ffffff">Rp</text>
                <rect x="19" y="29" width="24" height="3.2" rx="1.6" fill="#fca5a5"/>
                <rect x="19" y="36.5" width="28" height="3.2" rx="1.6" fill="#fecaca"/>
                <rect x="19" y="44" width="18" height="3.2" rx="1.6" fill="#fecaca"/>
                <!-- Pending Clock / Alert Badge -->
                <circle cx="53" cy="50" r="13" fill="#f59e0b" stroke="#ffffff" stroke-width="2.5"/>
                <path d="M53 43.5v7l4.5 2.5" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <span class="status-tile-label">Belum Ada Pembayaran</span>
          </button>
        </div>
      </div>

      <!-- Right Panel: Invoice Status Donut Chart Card -->
      <div class="chart-card">
        <div class="chart-header">
          <div class="chart-title" id="chartPanelTitle">Invoice Status</div>
          <div class="chart-mode-tabs">
            <button type="button" class="chart-tab active" data-mode="status">Status Faktur</button>
            <button type="button" class="chart-tab" data-mode="material">Per Bahan</button>
            <button type="button" class="chart-tab" data-mode="supplier">Per Supplier</button>
          </div>
        </div>

        <div class="chart-body" id="chartBody">
          <!-- Dynamically populated SVG Donut Chart or Breakdown Bars -->
          <div class="chart-tooltip" id="chartTooltip"></div>
        </div>

        <div class="chart-legend-box" id="chartLegend">
          <span class="legend-item" data-filter="belum_faktur">
            <span class="legend-dot" style="background: var(--chart-belum-faktur);"></span>
            Permohonan PO Disetujui
          </span>
          <span class="legend-item" data-filter="sudah_bayar">
            <span class="legend-dot" style="background: var(--chart-sudah-bayar);"></span>
            Sudah Dilakukan Pembayaran
          </span>
          <span class="legend-item" data-filter="belum_bayar">
            <span class="legend-dot" style="background: var(--chart-sudah);"></span>
            Belum Ada Pembayaran
          </span>
        </div>
      </div>
    </section>

    <!-- Detailed Purchase Transactions Table -->
    <section class="transactions-section">
      <div class="section-header">
        <div class="section-title-group">
          <h2>Rincian Pembelian Bahan Print</h2>
          <span id="activeStatusChip" class="filter-chip" style="display:none">
            <span id="activeStatusChipText"></span>
            <button type="button" id="btnClearStatusFilter" title="Tampilkan semua status">&times;</button>
          </span>
        </div>

        <div class="filter-bar">
          <select id="filterMaterial" class="input-control" aria-label="Filter Jenis Bahan">
            <option value="">Semua Jenis Bahan</option>
          </select>
          <select id="filterSupplier" class="input-control" aria-label="Filter Supplier">
            <option value="">Semua Supplier</option>
          </select>
          <input type="text" id="searchInput" class="input-control search-input" placeholder="Cari bahan, supplier, no. PO/faktur..." />
        </div>
      </div>

      <div class="table-responsive">
        <table class="tx-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>No. PO / Dokumen</th>
              <th>Supplier</th>
              <th>Jenis &amp; Spesifikasi Bahan</th>
              <th>Qty &amp; Harga</th>
              <th style="text-align:right">Total (Rp)</th>
              <th>Status Dokumen</th>
              <th style="text-align:right">Aksi</th>
            </tr>
          </thead>
          <tbody id="txTableBody"></tbody>
        </table>
      </div>
    </section>

    <!-- Footer -->
    <footer class="app-footer">
      <div id="saveStatusFooter">Klik <strong>Simpan Perubahan</strong> setelah menambah/mengubah data. Edit/ubah/hapus hanya untuk Owner.</div>
      <div class="footer-tools">
        <button type="button" class="btn btn-sm btn-ghost" id="btnLoadSampleAgain">Muat Data Contoh</button>
      </div>
    </footer>
  </div>

  <!-- MODAL 1: Tambah / Edit Pembelian Bahan Print (With Hard Budget Guard) -->
  <div class="modal-backdrop" id="txModalBackdrop">
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="txModalTitle">
      <div class="modal-header">
        <h3 id="txModalTitle">Tambah Pembelian Bahan Print</h3>
        <button type="button" class="modal-close" data-close-modal="txModalBackdrop">&times;</button>
      </div>
      <form id="txForm">
        <div class="modal-body">
          <input type="hidden" id="txId" />
          <div class="form-grid">
            <div class="form-group">
              <label for="txDate">Tanggal Pembelian *</label>
              <input type="date" id="txDate" class="input-control" required />
            </div>

            <div class="form-group">
              <label for="txStatus">Status Dokumen *</label>
              <select id="txStatus" class="input-control" required>
                <option value="belum_faktur">Permohonan PO Disetujui</option>
                <option value="sudah_faktur">Barang Sudah Diterima Gudang (Belum Bayar)</option>
                <option value="sudah_bayar">Sudah Dilakukan Pembayaran</option>
              </select>
            </div>

            <div class="form-group">
              <label for="txSupplier">Supplier *</label>
              <input type="text" id="txSupplier" class="input-control" list="supplierDatalist" placeholder="Contoh: PT Warna Mandiri" required />
              <datalist id="supplierDatalist"></datalist>
            </div>

            <div class="form-group">
              <label for="txDocNo">No. PO / Surat Jalan / Faktur</label>
              <input type="text" id="txDocNo" class="input-control" placeholder="Contoh: INV-2026-001 / PO-045" />
            </div>

            <div class="form-group">
              <label for="txMaterialType">Jenis Bahan Print *</label>
              <input type="text" id="txMaterialType" class="input-control" list="materialDatalist" placeholder="Pilih atau ketik jenis bahan" required />
              <datalist id="materialDatalist"></datalist>
            </div>

            <div class="form-group">
              <label for="txMaterialSpec">Spesifikasi / Nama Barang *</label>
              <input type="text" id="txMaterialSpec" class="input-control" placeholder="Contoh: Flexi China 280gr 3.2m x 70m" required />
            </div>

            <div class="form-group full">
              <label>Kuantitas &amp; Nilai Pembelian (Rp) *</label>
              <div class="calc-row">
                <input type="number" id="txQty" class="input-control" min="0.01" step="any" placeholder="Qty" value="1" required />
                <select id="txUnit" class="input-control">
                  <option value="Roll">Roll</option>
                  <option value="Liter">Liter</option>
                  <option value="Botol">Botol</option>
                  <option value="Rim">Rim</option>
                  <option value="Lembar">Lembar</option>
                  <option value="Box">Box</option>
                  <option value="Pack">Pack</option>
                  <option value="Meter">Meter</option>
                  <option value="Pcs">Pcs</option>
                  <option value="Unit">Unit</option>
                </select>
                <input type="number" id="txUnitPrice" class="input-control" min="0" step="1" placeholder="Harga Satuan (Rp)" />
                <input type="number" id="txAmount" class="input-control" min="1" step="1" placeholder="Total Amount (Rp)" required />
              </div>
              <small style="color:var(--text-muted);font-size:11.5px;">Total otomatis dihitung dari Qty &times; Harga Satuan, atau dapat langsung diisi di kolom Total Amount.</small>
            </div>

            <div class="form-group full">
              <label for="txNotes">Catatan (Opsional)</label>
              <textarea id="txNotes" placeholder="Keterangan tambahan, proyek terkait, termin pembayaran, dll."></textarea>
            </div>
          </div>

          <!-- Real-Time Budget Protection Guard -->
          <div class="budget-guard ok" id="budgetGuardBox">
            <div class="budget-guard-grid">
              <div class="guard-metric">
                <span>Limit (<span id="guardPeriodName">-</span>)</span>
                <strong id="guardLimit">Rp 0</strong>
              </div>
              <div class="guard-metric">
                <span>Terpakai Lainnya</span>
                <strong id="guardUsedBefore">Rp 0</strong>
              </div>
              <div class="guard-metric">
                <span>Pembelian Ini</span>
                <strong id="guardThisTx">Rp 0</strong>
              </div>
              <div class="guard-metric">
                <span>Proyeksi Sisa (Available)</span>
                <strong id="guardRemaining">Rp 0</strong>
              </div>
            </div>
            <div class="budget-guard-status" id="guardStatusMsg">
              &#9989; Dalam batas budget limit yang tersedia.
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-close-modal="txModalBackdrop">Batal</button>
          <button type="submit" class="btn btn-primary" id="btnSaveTx">Simpan Pembelian</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL 2: Atur Budget Limit per Bulan -->
  <div class="modal-backdrop" id="limitModalBackdrop">
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="limitModalTitle">
      <div class="modal-header">
        <h3 id="limitModalTitle">Pengaturan Budget Limit Bulanan</h3>
        <button type="button" class="modal-close" data-close-modal="limitModalBackdrop">&times;</button>
      </div>
      <form id="limitForm">
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-group">
              <label>Periode Aktif</label>
              <input type="text" id="limitPeriodDisplay" class="input-control" readonly style="background:#f1f5f9;font-weight:700;" />
            </div>
            <div class="form-group">
              <label for="limitAmountInput">Budget Limit Bulan Ini (Rp) *</label>
              <input type="number" id="limitAmountInput" class="input-control" min="0" step="100000" required />
            </div>
            <div class="form-group full" style="flex-direction:row;align-items:center;justify-content:space-between;gap:8px;">
              <small id="limitUsedWarning" style="color:var(--text-secondary);"></small>
              <button type="button" class="btn btn-sm btn-secondary" id="btnCopyPrevLimit">Salin Limit Bulan Sebelumnya</button>
            </div>
          </div>

          <div style="margin-top:16px;">
            <strong style="font-size:13px;">Ringkasan Budget Tahun <span id="limitYearLabel"></span></strong>
            <div style="max-height:220px;overflow-y:auto;border:1px solid var(--border);border-radius:6px;margin-top:6px;">
              <table class="year-limits-table">
                <thead>
                  <tr>
                    <th>Bulan</th>
                    <th>Limit (Rp)</th>
                    <th>Used (Rp)</th>
                    <th>Available (Rp)</th>
                    <th>%</th>
                  </tr>
                </thead>
                <tbody id="yearLimitsBody"></tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-close-modal="limitModalBackdrop">Tutup</button>
          <button type="submit" class="btn btn-primary">Simpan Limit Bulan Ini</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL 3: Pengaturan Profil Perusahaan & Logo -->
  <div class="modal-backdrop" id="settingsModalBackdrop">
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="settingsModalTitle">
      <div class="modal-header">
        <h3 id="settingsModalTitle">Pengaturan Profil &amp; Tampilan</h3>
        <button type="button" class="modal-close" data-close-modal="settingsModalBackdrop">&times;</button>
      </div>
      <form id="settingsForm">
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-group full">
              <label for="settingTitle">Judul Dashboard</label>
              <input type="text" id="settingTitle" class="input-control" placeholder="Contoh: Print Material Budget Info" required />
            </div>
            <div class="form-group full">
              <label for="settingSubtitle">Subjudul / Nama Perusahaan</label>
              <input type="text" id="settingSubtitle" class="input-control" placeholder="Contoh: Kontrol Budget Pembelian Bahan Print" />
            </div>
            <div class="form-group">
              <label for="settingLogoText">Teks Badge Logo (Baris 1)</label>
              <input type="text" id="settingLogoText" class="input-control" maxlength="10" placeholder="PRINT" />
            </div>
            <div class="form-group">
              <label for="settingLogoSub">Teks Badge Logo (Baris 2)</label>
              <input type="text" id="settingLogoSub" class="input-control" maxlength="10" placeholder="BUDGET" />
            </div>
            <div class="form-group full">
              <label for="settingLogoFile">Upload Logo Perusahaan (Opsional — PNG/JPG)</label>
              <div style="display:flex;gap:8px;align-items:center;">
                <input type="file" id="settingLogoFile" accept="image/*" class="input-control" style="padding-top:6px;" />
                <button type="button" class="btn btn-sm btn-danger-outline" id="btnResetLogo">Hapus Logo</button>
              </div>
            </div>
            <div class="form-group full">
              <label for="settingDefaultLimit">Default Budget Limit untuk Bulan Baru (Rp)</label>
              <input type="number" id="settingDefaultLimit" class="input-control" min="0" step="100000" />
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-close-modal="settingsModalBackdrop">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Pengaturan</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL 4: Verifikasi PIN Owner -->
  <div class="modal-backdrop" id="pinModalBackdrop">
    <div class="modal-card" style="max-width:400px;" role="dialog" aria-modal="true" aria-labelledby="pinModalTitle">
      <div class="modal-header">
        <h3 id="pinModalTitle">&#128274; Verifikasi PIN Owner</h3>
        <button type="button" class="modal-close" data-close-modal="pinModalBackdrop">&times;</button>
      </div>
      <form id="pinForm">
        <div class="modal-body">
          <p id="pinActionDesc" style="font-size:13px;color:var(--text-secondary);text-align:center;margin-bottom:14px;">
            Masukkan PIN Owner untuk mengakses fitur ubah, edit, dan hapus data.
          </p>
          <div class="pin-input-wrap">
            <input type="password" id="pinInput" class="pin-input" inputmode="numeric" maxlength="6" placeholder="••••••" autocomplete="off" required />
            <div class="pin-error-msg" id="pinErrorMsg"></div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-close-modal="pinModalBackdrop">Batal</button>
          <button type="submit" class="btn btn-primary">Verifikasi PIN</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Toast Container -->
  <div class="toast-container" id="toastContainer"></div>

  <script>
    window.__INITIAL_BUDGET_STATE__ = @json($initialState);
  </script>
  <script src="{{ asset('js/app.js') }}"></script>
</body>
</html>
