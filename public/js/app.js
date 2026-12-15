(() => {
  "use strict";

  const API_ENDPOINTS = {
    state: "/api/state",
    sync: "/api/sync",
    dismissSample: "/api/sample-banner/dismiss",
    verifyOwner: "/api/owner/verify",
    lockOwner: "/api/owner/lock"
  };

  function getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute("content") : "";
  }

  async function apiRequest(url, method = "GET", body = null) {
    const headers = {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest"
    };
    if (method !== "GET") {
      headers["Content-Type"] = "application/json";
      headers["X-CSRF-TOKEN"] = getCsrfToken();
    }
    const res = await fetch(url, {
      method,
      headers,
      credentials: "same-origin",
      body: body !== null ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  const MONTHS_ID = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const STATUS_META = {
    belum_faktur: {
      key: "belum_faktur",
      label: "Permohonan PO Disetujui",
      upper: "PERMOHONAN PO DISETUJUI",
      color: "#5682c4"
    },
    sudah_faktur: {
      key: "sudah_faktur",
      label: "Barang Sudah Diterima Gudang (Belum Bayar)",
      upper: "BARANG SUDAH DITERIMA GUDANG",
      color: "#94b1d8"
    },
    sudah_bayar: {
      key: "sudah_bayar",
      label: "Sudah Dilakukan Pembayaran",
      upper: "SUDAH DILAKUKAN PEMBAYARAN",
      color: "#2a9d6f"
    }
  };

  const FILTER_META = {
    belum_faktur: { key: "belum_faktur", label: "Permohonan PO Disetujui", color: "#5682c4" },
    barang_diterima: { key: "barang_diterima", label: "Barang Sudah Diterima Gudang", color: "#4b73b1" },
    sudah_bayar: { key: "sudah_bayar", label: "Sudah Dilakukan Pembayaran", color: "#2a9d6f" },
    belum_bayar: { key: "belum_bayar", label: "Belum Ada Pembayaran", color: "#94b1d8" }
  };

  const DEFAULT_MATERIALS = [
    "Flexi / Banner",
    "Sticker / Vinyl",
    "Tinta / Ink",
    "Kertas / Art Paper",
    "Laminasi",
    "Media Display (X-Banner / Roll-Up)",
    "Albatros / Backlite",
    "Sparepart & Consumable",
    "Lainnya"
  ];

  const BAR_COLORS = [
    "#0066cc", "#3b82f6", "#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"
  ];

  // Application State
  let state = {
    settings: {
      title: "Print Material Budget Info",
      subtitle: "Kontrol Budget Pembelian Bahan Print — Proteksi Limit Aktif",
      logoText: "PRINT",
      logoSub: "BUDGET",
      logoDataUrl: "",
      defaultLimit: 220000000
    },
    limits: {}, // { "YYYY-MM": number }
    transactions: [], // [{ id, date, supplier, docNo, materialType, materialSpec, qty, unit, unitPrice, amount, status, notes }]
    isSampleData: false,
    sampleBannerDismissed: false
  };

  // UI View State
  const now = new Date();
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth() + 1; // 1..12
  let activeStatusFilter = ""; // "", "belum_faktur", "barang_diterima", "sudah_bayar", "belum_bayar"
  let chartMode = "status"; // "status" | "material" | "supplier"
  let isOwnerUnlocked = false;
  let pendingOwnerAction = null;
  let hasUnsavedChanges = false;
  let lastSavedTimeStr = "";

  // Cached DOM Elements
  const el = {
    sampleBanner: document.getElementById("sampleBanner"),
    btnDismissSample: document.getElementById("btnDismissSample"),
    btnClearSample: document.getElementById("btnClearSample"),
    btnLoadSampleAgain: document.getElementById("btnLoadSampleAgain"),

    brandLogoBox: document.getElementById("brandLogoBox"),
    appTitle: document.getElementById("appTitle"),
    appSubtitle: document.getElementById("appSubtitle"),

    selectMonth: document.getElementById("selectMonth"),
    selectYear: document.getElementById("selectYear"),
    btnPrevMonth: document.getElementById("btnPrevMonth"),
    btnNextMonth: document.getElementById("btnNextMonth"),

    btnOpenAddTx: document.getElementById("btnOpenAddTx"),
    btnSaveChanges: document.getElementById("btnSaveChanges"),
    btnOwnerMode: document.getElementById("btnOwnerMode"),
    btnOpenLimitModal: document.getElementById("btnOpenLimitModal"),
    btnOpenSettings: document.getElementById("btnOpenSettings"),
    kpiLimitCard: document.getElementById("kpiLimitCard"),
    saveStatusFooter: document.getElementById("saveStatusFooter"),

    dataDropdown: document.getElementById("dataDropdown"),
    btnDataMenu: document.getElementById("btnDataMenu"),
    dataDropdownMenu: document.getElementById("dataDropdownMenu"),
    btnExportExcel: document.getElementById("btnExportExcel"),
    btnExportCsv: document.getElementById("btnExportCsv"),
    btnDownloadTemplate: document.getElementById("btnDownloadTemplate"),
    btnImportCsv: document.getElementById("btnImportCsv"),
    btnBackupJson: document.getElementById("btnBackupJson"),
    btnRestoreJson: document.getElementById("btnRestoreJson"),
    btnPrintReport: document.getElementById("btnPrintReport"),
    csvFileInput: document.getElementById("csvFileInput"),
    jsonFileInput: document.getElementById("jsonFileInput"),

    meterPeriodLabel: document.getElementById("meterPeriodLabel"),
    meterPercentText: document.getElementById("meterPercentText"),
    budgetProgressFill: document.getElementById("budgetProgressFill"),
    meterStatusHint: document.getElementById("meterStatusHint"),
    meterTxCount: document.getElementById("meterTxCount"),

    kpiLimitVal: document.getElementById("kpiLimitVal"),
    kpiUsedVal: document.getElementById("kpiUsedVal"),
    kpiAvailVal: document.getElementById("kpiAvailVal"),
    kpiUsedPct: document.getElementById("kpiUsedPct"),
    kpiAvailPct: document.getElementById("kpiAvailPct"),

    sumSudahFaktur: document.getElementById("sumSudahFaktur"),
    sumBelumFaktur: document.getElementById("sumBelumFaktur"),
    sumBelumSj: document.getElementById("sumBelumSj"),
    sumSudahBayar: document.getElementById("sumSudahBayar"),
    countRowSudah: document.getElementById("countRowSudah"),
    countRowBelumFaktur: document.getElementById("countRowBelumFaktur"),
    countRowBelumSj: document.getElementById("countRowBelumSj"),
    countRowSudahBayar: document.getElementById("countRowSudahBayar"),
    summaryTotalText: document.getElementById("summaryTotalText"),

    badgeTileBelumFaktur: document.getElementById("badgeTileBelumFaktur"),
    badgeTileSudahFaktur: document.getElementById("badgeTileSudahFaktur"),
    badgeTileBelumSj: document.getElementById("badgeTileBelumSj"),
    badgeTileSudahBayar: document.getElementById("badgeTileSudahBayar"),

    chartPanelTitle: document.getElementById("chartPanelTitle"),
    chartBody: document.getElementById("chartBody"),
    chartLegend: document.getElementById("chartLegend"),

    activeStatusChip: document.getElementById("activeStatusChip"),
    activeStatusChipText: document.getElementById("activeStatusChipText"),
    btnClearStatusFilter: document.getElementById("btnClearStatusFilter"),
    filterMaterial: document.getElementById("filterMaterial"),
    filterSupplier: document.getElementById("filterSupplier"),
    searchInput: document.getElementById("searchInput"),
    txTableBody: document.getElementById("txTableBody"),

    // Transaction Modal
    txModalBackdrop: document.getElementById("txModalBackdrop"),
    txModalTitle: document.getElementById("txModalTitle"),
    txForm: document.getElementById("txForm"),
    txId: document.getElementById("txId"),
    txDate: document.getElementById("txDate"),
    txStatus: document.getElementById("txStatus"),
    txSupplier: document.getElementById("txSupplier"),
    txDocNo: document.getElementById("txDocNo"),
    txMaterialType: document.getElementById("txMaterialType"),
    txMaterialSpec: document.getElementById("txMaterialSpec"),
    txQty: document.getElementById("txQty"),
    txUnit: document.getElementById("txUnit"),
    txUnitPrice: document.getElementById("txUnitPrice"),
    txAmount: document.getElementById("txAmount"),
    txNotes: document.getElementById("txNotes"),
    supplierDatalist: document.getElementById("supplierDatalist"),
    materialDatalist: document.getElementById("materialDatalist"),
    budgetGuardBox: document.getElementById("budgetGuardBox"),
    guardPeriodName: document.getElementById("guardPeriodName"),
    guardLimit: document.getElementById("guardLimit"),
    guardUsedBefore: document.getElementById("guardUsedBefore"),
    guardThisTx: document.getElementById("guardThisTx"),
    guardRemaining: document.getElementById("guardRemaining"),
    guardStatusMsg: document.getElementById("guardStatusMsg"),
    btnSaveTx: document.getElementById("btnSaveTx"),

    // Limit Modal
    limitModalBackdrop: document.getElementById("limitModalBackdrop"),
    limitForm: document.getElementById("limitForm"),
    limitPeriodDisplay: document.getElementById("limitPeriodDisplay"),
    limitAmountInput: document.getElementById("limitAmountInput"),
    limitUsedWarning: document.getElementById("limitUsedWarning"),
    btnCopyPrevLimit: document.getElementById("btnCopyPrevLimit"),
    limitYearLabel: document.getElementById("limitYearLabel"),
    yearLimitsBody: document.getElementById("yearLimitsBody"),

    // Settings Modal
    settingsModalBackdrop: document.getElementById("settingsModalBackdrop"),
    settingsForm: document.getElementById("settingsForm"),
    settingTitle: document.getElementById("settingTitle"),
    settingSubtitle: document.getElementById("settingSubtitle"),
    settingLogoText: document.getElementById("settingLogoText"),
    settingLogoSub: document.getElementById("settingLogoSub"),
    settingLogoFile: document.getElementById("settingLogoFile"),
    btnResetLogo: document.getElementById("btnResetLogo"),
    settingDefaultLimit: document.getElementById("settingDefaultLimit"),

    // PIN Modal
    pinModalBackdrop: document.getElementById("pinModalBackdrop"),
    pinForm: document.getElementById("pinForm"),
    pinActionDesc: document.getElementById("pinActionDesc"),
    pinInput: document.getElementById("pinInput"),
    pinErrorMsg: document.getElementById("pinErrorMsg"),

    toastContainer: document.getElementById("toastContainer")
  };

  // ==================== HELPERS ====================

  function formatNumber(num) {
    const rounded = Math.round(Number(num) || 0);
    return rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function formatRp(num) {
    const val = Math.round(Number(num) || 0);
    return (val < 0 ? "-Rp " : "Rp ") + formatNumber(Math.abs(val));
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function getPeriodKey(year, month) {
    return `${year}-${pad2(month)}`;
  }

  function getCurrentPeriodKey() {
    return getPeriodKey(viewYear, viewMonth);
  }

  function formatPeriodLabel(periodKey) {
    const [y, m] = periodKey.split("-").map(Number);
    if (!y || !m) return periodKey;
    return `${MONTHS_ID[m - 1]} ${y}`;
  }

  function formatDateId(dateStr) {
    if (!dateStr) return "-";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function generateId() {
    return "tx_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function showToast(message, type = "info") {
    const div = document.createElement("div");
    div.className = `toast ${type}`;
    div.textContent = message;
    el.toastContainer.appendChild(div);
    setTimeout(() => {
      div.style.opacity = "0";
      div.style.transform = "translateY(8px)";
      div.style.transition = "all 0.2s ease";
      setTimeout(() => div.remove(), 220);
    }, 3400);
  }

  // ==================== DATA PERSISTENCE & SAMPLE DATA ====================

  function createSampleData(year, month) {
    const pKey = getPeriodKey(year, month);
    const makeDate = (day) => `${year}-${pad2(month)}-${pad2(day)}`;
    return {
      settings: { ...state.settings },
      limits: {
        [pKey]: 220000000
      },
      transactions: [
        {
          id: generateId(),
          date: makeDate(2),
          supplier: "PT Warna Mandiri Digital",
          docNo: "INV-WM-2601",
          materialType: "Flexi / Banner",
          materialSpec: "Flexi China Frontlite 280gr (3.2m x 70m)",
          qty: 35,
          unit: "Roll",
          unitPrice: 1350000,
          amount: 47250000,
          status: "sudah_faktur",
          notes: "Stok cetak spanduk & baliho bulanan"
        },
        {
          id: generateId(),
          date: makeDate(5),
          supplier: "CV Grafika Media Nusantara",
          docNo: "INV-GMN-0892",
          materialType: "Sticker / Vinyl",
          materialSpec: "Vinyl Ritrama Glossy White 1.27m x 50m",
          qty: 20,
          unit: "Roll",
          unitPrice: 1850000,
          amount: 37000000,
          status: "sudah_faktur",
          notes: "Branding kendaraan & stiker outdoor"
        },
        {
          id: generateId(),
          date: makeDate(8),
          supplier: "PT Tinta Prima Solusi",
          docNo: "INV-TPS-4410",
          materialType: "Tinta / Ink",
          materialSpec: "Tinta Eco-Solvent CMYK Premium 1L",
          qty: 48,
          unit: "Liter",
          unitPrice: 525000,
          amount: 25200000,
          status: "sudah_faktur",
          notes: "Restock 12 set CMYK"
        },
        {
          id: generateId(),
          date: makeDate(10),
          supplier: "CV Kertas Jaya Abadi",
          docNo: "INV-KJA-1120",
          materialType: "Kertas / Art Paper",
          materialSpec: "Art Carton 260gr A3+ (Plano / Rim)",
          qty: 30,
          unit: "Rim",
          unitPrice: 309186,
          amount: 9275585,
          status: "sudah_bayar",
          notes: "Barang diterima gudang & sudah dilakukan pembayaran"
        },
        {
          id: generateId(),
          date: makeDate(12),
          supplier: "CV Grafika Media Nusantara",
          docNo: "PO-GMN-0915",
          materialType: "Laminasi",
          materialSpec: "Laminasi Dingin Glossy & Doff 1.27m x 50m",
          qty: 8,
          unit: "Roll",
          unitPrice: 639551,
          amount: 5116408,
          status: "belum_faktur",
          notes: "Permohonan PO sudah disetujui, menunggu barang masuk gudang"
        },
        {
          id: generateId(),
          date: makeDate(14),
          supplier: "PT Display Indoprinting",
          docNo: "SJ-2026-078",
          materialType: "Media Display (X-Banner / Roll-Up)",
          materialSpec: "Roll-Up Banner Aluminium 85x200cm",
          qty: 25,
          unit: "Pcs",
          unitPrice: 185000,
          amount: 4625000,
          status: "sudah_bayar",
          notes: "Barang diterima gudang & sudah dilakukan pembayaran"
        }
      ],
      isSampleData: true,
      sampleBannerDismissed: false
    };
  }

  function applyServerState(payload) {
    if (!payload || typeof payload !== "object") return;
    const loadedTxs = Array.isArray(payload.transactions) ? payload.transactions : [];
    loadedTxs.forEach((tx) => {
      if (tx && tx.status === "belum_sj") tx.status = "sudah_faktur";
    });
    state = {
      settings: { ...state.settings, ...(payload.settings || {}) },
      limits: payload.limits && !Array.isArray(payload.limits) ? { ...payload.limits } : {},
      transactions: loadedTxs,
      isSampleData: Boolean(payload.isSampleData),
      sampleBannerDismissed: Boolean(payload.sampleBannerDismissed)
    };
    if (typeof payload.isOwnerUnlocked === "boolean") {
      isOwnerUnlocked = payload.isOwnerUnlocked;
    }
  }

  async function loadState() {
    if (window.__INITIAL_BUDGET_STATE__) {
      applyServerState(window.__INITIAL_BUDGET_STATE__);
      return;
    }
    try {
      const res = await apiRequest(API_ENDPOINTS.state, "GET");
      if (res.ok && res.data) {
        applyServerState(res.data);
      }
    } catch (err) {
      console.error("Gagal memuat data dari server SQL:", err);
      showToast("Gagal terhubung ke server database SQL.", "error");
    }
  }

  // ==================== OWNER ACCESS (PIN SERVER-SIDE) & SAVE TO SQL ====================

  let isSavingToSql = false;

  function formatTimeNow() {
    const d = new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }

  function renderOwnerUi() {
    if (isOwnerUnlocked) {
      el.btnOwnerMode.classList.add("unlocked");
      el.btnOwnerMode.innerHTML = "&#128275; Owner Aktif (Kunci)";
      el.btnOwnerMode.title = "Klik untuk mengunci kembali akses Owner";
    } else {
      el.btnOwnerMode.classList.remove("unlocked");
      el.btnOwnerMode.innerHTML = "&#128274; Owner";
      el.btnOwnerMode.title = "Masukkan PIN Owner untuk ubah, edit, dan hapus data";
    }
  }

  function renderSaveUi() {
    el.btnSaveChanges.disabled = isSavingToSql;
    if (isSavingToSql) {
      el.btnSaveChanges.innerHTML = "&#8987; Menyimpan...";
      return;
    }
    if (hasUnsavedChanges) {
      el.btnSaveChanges.classList.add("unsaved");
      el.btnSaveChanges.innerHTML = "&#128190; Simpan Perubahan *";
      el.saveStatusFooter.innerHTML =
        `<strong style="color:#b45309;">Ada perubahan belum disimpan ke SQL!</strong> Klik tombol <strong>Simpan Perubahan</strong> di kanan atas agar data tersimpan permanen.`;
    } else {
      el.btnSaveChanges.classList.remove("unsaved");
      el.btnSaveChanges.innerHTML = lastSavedTimeStr ? "&#9989; Tersimpan" : "&#128190; Simpan Perubahan";
      el.saveStatusFooter.innerHTML = lastSavedTimeStr
        ? `Semua perubahan tersimpan di database SQL pada pukul <strong>${lastSavedTimeStr}</strong>. Edit/ubah/hapus hanya untuk Owner.`
        : `Terhubung ke <strong>Database SQL (Laravel)</strong>. Klik <strong>Simpan Perubahan</strong> setelah menambah/mengubah data.`;
    }
  }

  function markUnsaved() {
    hasUnsavedChanges = true;
    renderSaveUi();
  }

  async function commitSaveChanges() {
    if (isSavingToSql) return;
    isSavingToSql = true;
    renderSaveUi();

    try {
      const payload = {
        settings: state.settings,
        limits: state.limits,
        transactions: state.transactions,
        isSampleData: Boolean(state.isSampleData),
        sampleBannerDismissed: Boolean(state.sampleBannerDismissed)
      };

      const res = await apiRequest(API_ENDPOINTS.sync, "POST", payload);
      if (!res.ok) {
        if (res.status === 403 && res.data && res.data.code === "OWNER_REQUIRED") {
          isOwnerUnlocked = false;
          renderOwnerUi();
          renderDashboard();
          requireOwner("Sesi Owner terkunci. Masukkan PIN Owner untuk menyimpan perubahan:", () => {
            commitSaveChanges();
          });
        }
        showToast((res.data && res.data.message) || "Gagal menyimpan perubahan ke database SQL.", "error");
        return;
      }

      if (res.data && res.data.state) {
        applyServerState(res.data.state);
      }
      hasUnsavedChanges = false;
      lastSavedTimeStr = (res.data && res.data.savedAt) || formatTimeNow();
      renderOwnerUi();
      renderDashboard();
      showToast(`Semua perubahan berhasil disimpan ke database SQL (${lastSavedTimeStr}).`, "success");
    } catch (err) {
      console.error("Gagal sync ke server SQL:", err);
      showToast("Terjadi kesalahan koneksi saat menyimpan ke database SQL.", "error");
    } finally {
      isSavingToSql = false;
      renderSaveUi();
    }
  }

  function requireOwner(actionDesc, callback) {
    if (isOwnerUnlocked) {
      if (typeof callback === "function") callback();
      return;
    }
    pendingOwnerAction = typeof callback === "function" ? callback : null;
    el.pinActionDesc.textContent = actionDesc || "Masukkan PIN Owner untuk mengakses fitur ubah, edit, dan hapus data.";
    el.pinInput.value = "";
    el.pinInput.classList.remove("pin-error");
    el.pinErrorMsg.textContent = "";
    openModal("pinModalBackdrop");
    setTimeout(() => el.pinInput.focus(), 60);
  }

  async function handlePinSubmit(e) {
    e.preventDefault();
    const entered = (el.pinInput.value || "").trim();
    try {
      const res = await apiRequest(API_ENDPOINTS.verifyOwner, "POST", { pin: entered });
      if (!res.ok || !res.data.ok) {
        el.pinErrorMsg.textContent = (res.data && res.data.message) || "PIN salah! Akses hanya untuk Owner.";
        el.pinInput.classList.remove("pin-error");
        void el.pinInput.offsetWidth;
        el.pinInput.classList.add("pin-error");
        el.pinInput.select();
        return;
      }

      isOwnerUnlocked = true;
      closeModal("pinModalBackdrop");
      renderOwnerUi();
      renderDashboard();
      showToast("Verifikasi berhasil — Mode Owner aktif.", "success");

      const action = pendingOwnerAction;
      pendingOwnerAction = null;
      if (action) action();
    } catch (err) {
      el.pinErrorMsg.textContent = "Gagal menghubungi server verifikasi.";
    }
  }

  // ==================== BUDGET CALCULATIONS ====================

  function getMonthLimit(periodKey) {
    if (Object.prototype.hasOwnProperty.call(state.limits, periodKey)) {
      return Number(state.limits[periodKey]) || 0;
    }
    return Number(state.settings.defaultLimit) || 0;
  }

  function getMonthTransactions(periodKey) {
    return state.transactions.filter((tx) => (tx.date || "").slice(0, 7) === periodKey);
  }

  function getMonthStats(periodKey, excludeTxId = null) {
    const txs = getMonthTransactions(periodKey).filter((tx) => tx.id !== excludeTxId);
    const poDisetujui = { amount: 0, count: 0 };
    const belumBayar = { amount: 0, count: 0 }; // Barang Sudah Diterima Gudang yang belum dibayar
    const sudahBayar = { amount: 0, count: 0 }; // Barang Sudah Diterima Gudang yang sudah dibayar

    for (const tx of txs) {
      const amt = Number(tx.amount) || 0;
      const st = tx.status === "belum_sj" ? "sudah_faktur" : tx.status;
      if (st === "belum_faktur") {
        poDisetujui.amount += amt;
        poDisetujui.count += 1;
      } else if (st === "sudah_bayar") {
        sudahBayar.amount += amt;
        sudahBayar.count += 1;
      } else {
        // sudah_faktur = Barang Sudah Diterima Gudang (Belum Ada Pembayaran)
        belumBayar.amount += amt;
        belumBayar.count += 1;
      }
    }

    // Barang Sudah Diterima Gudang = total barang masuk (Sudah Dibayar + Belum Ada Pembayaran)
    // Sehingga Belum Ada Pembayaran = Barang Sudah Diterima Gudang - Sudah Dilakukan Pembayaran
    const barangDiterima = {
      amount: belumBayar.amount + sudahBayar.amount,
      count: belumBayar.count + sudahBayar.count
    };

    const used = poDisetujui.amount + belumBayar.amount;
    const paid = sudahBayar.amount;
    const totalAll = used + paid;
    const limit = getMonthLimit(periodKey);
    const available = limit - used;
    const usedPct = limit > 0 ? (used / limit) * 100 : 0;

    return {
      periodKey,
      limit,
      used,
      paid,
      totalAll,
      available,
      usedPct,
      txCount: txs.length,
      summary: {
        belum_faktur: poDisetujui,
        barang_diterima: barangDiterima,
        sudah_bayar: sudahBayar,
        belum_bayar: belumBayar
      },
      transactions: txs
    };
  }

  // ==================== RENDERING ====================

  function populatePeriodSelectors() {
    el.selectMonth.innerHTML = MONTHS_ID.map(
      (name, idx) => `<option value="${idx + 1}" ${idx + 1 === viewMonth ? "selected" : ""}>${name}</option>`
    ).join("");

    const yearsSet = new Set();
    const baseYear = now.getFullYear();
    for (let y = baseYear - 3; y <= baseYear + 3; y++) yearsSet.add(y);
    yearsSet.add(viewYear);
    for (const tx of state.transactions) {
      const y = Number((tx.date || "").slice(0, 4));
      if (y) yearsSet.add(y);
    }
    const years = Array.from(yearsSet).sort((a, b) => a - b);
    el.selectYear.innerHTML = years
      .map((y) => `<option value="${y}" ${y === viewYear ? "selected" : ""}>${y}</option>`)
      .join("");
  }

  function renderBranding() {
    el.appTitle.textContent = state.settings.title || "Print Material Budget Info";
    el.appSubtitle.textContent = state.settings.subtitle || "Kontrol Budget Pembelian Bahan Print";
    document.title = `${el.appTitle.textContent} — Kontrol Budget Bahan Print`;

    if (state.settings.logoDataUrl) {
      el.brandLogoBox.innerHTML = `<img src="${state.settings.logoDataUrl}" alt="Logo" />`;
    } else {
      el.brandLogoBox.innerHTML = `
        <span>${escapeHtml(state.settings.logoText || "PRINT")}</span>
        <span class="brand-logo-sub">${escapeHtml(state.settings.logoSub || "BUDGET")}</span>
      `;
    }

    if (state.isSampleData && !state.sampleBannerDismissed) {
      el.sampleBanner.classList.remove("hidden");
    } else {
      el.sampleBanner.classList.add("hidden");
    }
  }

  function renderDashboard() {
    renderBranding();
    populatePeriodSelectors();

    const pKey = getCurrentPeriodKey();
    const stats = getMonthStats(pKey);

    // Budget Meter
    el.meterPeriodLabel.textContent = formatPeriodLabel(pKey);
    const pctClamped = Math.min(100, Math.max(0, stats.usedPct));
    el.meterPercentText.textContent = `${stats.usedPct.toFixed(1)}% terpakai`;
    el.budgetProgressFill.style.width = `${pctClamped}%`;
    el.budgetProgressFill.classList.remove("warn", "critical");
    if (stats.usedPct >= 90) {
      el.budgetProgressFill.classList.add("critical");
      el.meterStatusHint.textContent =
        stats.available <= 0
          ? "Budget bulan ini HABIS. Tambah pembelian baru akan diblokir."
          : "Perhatian: Sisa budget tinggal di bawah 10%!";
    } else if (stats.usedPct >= 75) {
      el.budgetProgressFill.classList.add("warn");
      el.meterStatusHint.textContent = "Penggunaan budget sudah melewati 75% dari limit.";
    } else {
      el.meterStatusHint.textContent = "Proteksi blokir otomatis aktif jika melebihi sisa limit.";
    }
    el.meterTxCount.textContent = `${stats.txCount} transaksi`;

    // 3 Signature KPI Cards
    el.kpiLimitVal.textContent = formatNumber(stats.limit);
    el.kpiUsedVal.textContent = formatNumber(stats.used);
    el.kpiAvailVal.textContent = formatNumber(stats.available);

    const usedPctRound = stats.limit > 0 ? Math.round((stats.used / stats.limit) * 100) : 0;
    const availPctRound = stats.limit > 0 ? Math.max(0, 100 - usedPctRound) : 0;
    el.kpiUsedPct.textContent = `${usedPctRound}%`;
    el.kpiAvailPct.textContent = `${availPctRound}%`;

    // Summary Table (Urutan: 1. Permohonan PO Disetujui, 2. Barang Sudah Diterima Gudang, 3. Sudah Dilakukan Pembayaran, 4. Belum Ada Pembayaran)
    el.sumBelumFaktur.textContent = formatNumber(stats.summary.belum_faktur.amount);
    el.sumSudahFaktur.textContent = formatNumber(stats.summary.barang_diterima.amount);
    el.sumSudahBayar.textContent = formatNumber(stats.summary.sudah_bayar.amount);
    el.sumBelumSj.textContent = formatNumber(stats.summary.belum_bayar.amount);

    el.countRowBelumFaktur.textContent = stats.summary.belum_faktur.count;
    el.countRowSudah.textContent = stats.summary.barang_diterima.count;
    el.countRowSudahBayar.textContent = stats.summary.sudah_bayar.count;
    el.countRowBelumSj.textContent = stats.summary.belum_bayar.count;
    el.summaryTotalText.textContent = `Used Aktif: ${formatRp(stats.used)} | Sudah Dibayar: ${formatRp(stats.paid)}`;

    // 4 Action Tiles Badges & Active Highlight
    el.badgeTileBelumFaktur.textContent = stats.summary.belum_faktur.count;
    el.badgeTileSudahFaktur.textContent = stats.summary.barang_diterima.count;
    el.badgeTileSudahBayar.textContent = stats.summary.sudah_bayar.count;
    el.badgeTileBelumSj.textContent = stats.summary.belum_bayar.count;

    document.querySelectorAll(".status-tile").forEach((tile) => {
      tile.classList.toggle("active", tile.dataset.filter === activeStatusFilter);
    });
    document.querySelectorAll(".summary-row").forEach((row) => {
      row.classList.toggle("active-row", row.dataset.filter === activeStatusFilter);
    });

    // Render Chart Panel
    renderChartPanel(stats);

    // Populate Filter Dropdowns & Transaction Table
    populateFilterOptions(stats.transactions);
    renderTransactionsTable(stats.transactions);
  }

  // ==================== INTERACTIVE SVG DONUT CHART & BREAKDOWNS ====================

  function polarToCartesian(cx, cy, r, angleDeg) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad)
    };
  }

  function buildDonutArcPath(cx, cy, rOuter, rInner, startAngle, endAngle) {
    const startOuter = polarToCartesian(cx, cy, rOuter, endAngle);
    const endOuter = polarToCartesian(cx, cy, rOuter, startAngle);
    const startInner = polarToCartesian(cx, cy, rInner, endAngle);
    const endInner = polarToCartesian(cx, cy, rInner, startAngle);
    const largeArc = endAngle - startAngle <= 180 ? "0" : "1";

    return [
      "M", startOuter.x, startOuter.y,
      "A", rOuter, rOuter, 0, largeArc, 0, endOuter.x, endOuter.y,
      "L", endInner.x, endInner.y,
      "A", rInner, rInner, 0, largeArc, 1, startInner.x, startInner.y,
      "Z"
    ].join(" ");
  }

  function renderChartPanel(stats) {
    // Update tab button states
    document.querySelectorAll(".chart-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === chartMode);
    });

    if (chartMode === "status") {
      el.chartPanelTitle.textContent = "Invoice Status";
      el.chartLegend.style.display = "flex";
      renderStatusDonut(stats);
    } else if (chartMode === "material") {
      el.chartPanelTitle.textContent = "Pembelian Per Jenis Bahan";
      el.chartLegend.style.display = "none";
      renderCategoryBreakdown(stats.transactions, "materialType", stats.totalAll);
    } else {
      el.chartPanelTitle.textContent = "Pembelian Per Supplier";
      el.chartLegend.style.display = "none";
      renderCategoryBreakdown(stats.transactions, "supplier", stats.totalAll);
    }
  }

  function renderStatusDonut(stats) {
    const total = stats.totalAll;
    // 3 mutually exclusive buckets summing cleanly to 100%:
    // Permohonan PO Disetujui + Sudah Dilakukan Pembayaran + Belum Ada Pembayaran
    // (where Barang Sudah Diterima Gudang = Sudah Dilakukan Pembayaran + Belum Ada Pembayaran)
    const items = [
      { ...FILTER_META.belum_faktur, ...stats.summary.belum_faktur },
      { ...FILTER_META.sudah_bayar, ...stats.summary.sudah_bayar },
      { ...FILTER_META.belum_bayar, ...stats.summary.belum_bayar }
    ];

    const cx = 260;
    const cy = 122;
    const rOuter = 70;
    const rInner = 35;

    const pctMap = {};
    items.forEach((it) => {
      pctMap[it.key] = total > 0 ? Math.round((it.amount / total) * 100) : 0;
    });
    const receivedPct = total > 0 ? Math.round((stats.summary.barang_diterima.amount / total) * 100) : 0;

    let pathsHtml = "";
    if (total <= 0) {
      pathsHtml = `
        <circle cx="${cx}" cy="${cy}" r="${(rOuter + rInner) / 2}" fill="none" stroke="#e2e8f0" stroke-width="${rOuter - rInner}" />
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="12" font-weight="600" fill="#64748b">Belum ada</text>
        <text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="12" fill="#94a3b8">transaksi</text>
      `;
    } else {
      let currentAngle = 90;
      const nonZero = items.filter((it) => it.amount > 0);

      if (nonZero.length === 1) {
        const only = nonZero[0];
        pathsHtml = `
          <circle class="donut-slice" data-key="${only.key}"
            cx="${cx}" cy="${cy}" r="${(rOuter + rInner) / 2}"
            fill="none" stroke="${only.color}" stroke-width="${rOuter - rInner}" />
        `;
      } else {
        items.forEach((it) => {
          if (it.amount <= 0) return;
          const sweep = (it.amount / total) * 360;
          const endAngle = currentAngle + Math.max(sweep, 0.5);
          const d = buildDonutArcPath(cx, cy, rOuter, rInner, currentAngle, endAngle);
          pathsHtml += `<path class="donut-slice" data-key="${it.key}" d="${d}" fill="${it.color}" stroke="#ffffff" stroke-width="1.5" />`;
          currentAngle += sweep;
        });
      }

      pathsHtml += `
        <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="14" font-weight="700" fill="#1e293b">${stats.txCount}</text>
        <text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="10.5" fill="#64748b">transaksi</text>
      `;
    }

    const labelsHtml = `
      <text x="176" y="88" text-anchor="end" font-size="11.5" font-weight="500" fill="#1f2937">
        <tspan x="176" dy="0">Belum Ada</tspan>
        <tspan x="176" dy="14">Pembayaran, ${pctMap.belum_bayar}%</tspan>
      </text>
      <text x="176" y="156" text-anchor="end" font-size="11.5" font-weight="500" fill="#1f2937">
        <tspan x="176" dy="0">Sudah Dilakukan</tspan>
        <tspan x="176" dy="14">Pembayaran, ${pctMap.sudah_bayar}%</tspan>
      </text>
      <text x="344" y="102" text-anchor="start" font-size="11.5" font-weight="500" fill="#1f2937">
        <tspan x="344" dy="0">Permohonan PO</tspan>
        <tspan x="344" dy="14">Disetujui, ${pctMap.belum_faktur}%</tspan>
      </text>
      <text x="344" y="152" text-anchor="start" font-size="11" font-weight="600" fill="#4b73b1">
        <tspan x="344" dy="0">Total Diterima</tspan>
        <tspan x="344" dy="14">Gudang: ${receivedPct}%</tspan>
      </text>
    `;

    el.chartBody.innerHTML = `
      <svg class="donut-svg" viewBox="0 0 540 245" role="img" aria-label="Grafik Status Pembelian">
        ${pathsHtml}
        ${labelsHtml}
      </svg>
      <div class="chart-tooltip" id="chartTooltip"></div>
    `;

    const tooltip = document.getElementById("chartTooltip");
    el.chartBody.querySelectorAll(".donut-slice").forEach((slice) => {
      const key = slice.dataset.key;
      const meta = FILTER_META[key];
      const info = stats.summary[key];
      const pct = total > 0 ? ((info.amount / total) * 100).toFixed(1) : "0.0";

      slice.addEventListener("mousemove", (e) => {
        const rect = el.chartBody.getBoundingClientRect();
        tooltip.innerHTML = `
          <strong>${meta.label}</strong><br/>
          ${formatRp(info.amount)} (${pct}%)<br/>
          ${info.count} transaksi — klik untuk filter
        `;
        tooltip.style.left = `${e.clientX - rect.left}px`;
        tooltip.style.top = `${e.clientY - rect.top - 8}px`;
        tooltip.classList.add("visible");
      });

      slice.addEventListener("mouseleave", () => {
        tooltip.classList.remove("visible");
      });

      slice.addEventListener("click", () => {
        toggleStatusFilter(key);
      });
    });
  }

  function renderCategoryBreakdown(transactions, field, totalUsed) {
    if (!transactions.length || totalUsed <= 0) {
      el.chartBody.innerHTML = `<div class="empty-state"><p>Belum ada data pembelian di bulan ini.</p></div>`;
      return;
    }

    const map = new Map();
    transactions.forEach((tx) => {
      const key = (tx[field] || "Lainnya").trim() || "Lainnya";
      const prev = map.get(key) || { amount: 0, count: 0 };
      prev.amount += Number(tx.amount) || 0;
      prev.count += 1;
      map.set(key, prev);
    });

    const sorted = Array.from(map.entries()).sort((a, b) => b[1].amount - a[1].amount);
    const html = sorted
      .map(([name, info], idx) => {
        const pct = totalUsed > 0 ? (info.amount / totalUsed) * 100 : 0;
        const color = BAR_COLORS[idx % BAR_COLORS.length];
        return `
          <div class="breakdown-row">
            <div class="breakdown-meta">
              <span class="breakdown-name">${escapeHtml(name)} <small style="color:var(--text-muted);font-weight:500;">(${info.count}x)</small></span>
              <span class="breakdown-val">${formatRp(info.amount)} (${pct.toFixed(1)}%)</span>
            </div>
            <div class="breakdown-bar-bg">
              <div class="breakdown-bar-fill" style="width:${Math.max(2, pct)}%;background:${color};"></div>
            </div>
          </div>
        `;
      })
      .join("");

    el.chartBody.innerHTML = `<div class="breakdown-list">${html}</div>`;
  }

  // ==================== TRANSACTIONS TABLE & FILTERS ====================

  function populateFilterOptions(monthTxs) {
    const prevMat = el.filterMaterial.value;
    const prevSup = el.filterSupplier.value;

    const materials = Array.from(new Set(monthTxs.map((t) => t.materialType).filter(Boolean))).sort();
    const suppliers = Array.from(new Set(monthTxs.map((t) => t.supplier).filter(Boolean))).sort();

    el.filterMaterial.innerHTML =
      `<option value="">Semua Jenis Bahan</option>` +
      materials.map((m) => `<option value="${escapeHtml(m)}" ${m === prevMat ? "selected" : ""}>${escapeHtml(m)}</option>`).join("");

    el.filterSupplier.innerHTML =
      `<option value="">Semua Supplier</option>` +
      suppliers.map((s) => `<option value="${escapeHtml(s)}" ${s === prevSup ? "selected" : ""}>${escapeHtml(s)}</option>`).join("");

    // Datalists for Modal Autocomplete (all historical transactions + defaults)
    const allMats = Array.from(new Set([...DEFAULT_MATERIALS, ...state.transactions.map((t) => t.materialType).filter(Boolean)])).sort();
    const allSups = Array.from(new Set(state.transactions.map((t) => t.supplier).filter(Boolean))).sort();

    el.materialDatalist.innerHTML = allMats.map((m) => `<option value="${escapeHtml(m)}"></option>`).join("");
    el.supplierDatalist.innerHTML = allSups.map((s) => `<option value="${escapeHtml(s)}"></option>`).join("");
  }

  function matchesFilter(tx, filterKey) {
    if (!filterKey) return true;
    const st = tx.status === "belum_sj" ? "sudah_faktur" : tx.status;
    if (filterKey === "belum_faktur") return st === "belum_faktur";
    if (filterKey === "barang_diterima") return st === "sudah_faktur" || st === "sudah_bayar";
    if (filterKey === "sudah_bayar") return st === "sudah_bayar";
    if (filterKey === "belum_bayar") return st === "sudah_faktur";
    return true;
  }

  function renderTransactionsTable(monthTxs) {
    if (activeStatusFilter && FILTER_META[activeStatusFilter]) {
      el.activeStatusChip.style.display = "inline-flex";
      el.activeStatusChipText.textContent = `Filter: ${FILTER_META[activeStatusFilter].label}`;
    } else {
      el.activeStatusChip.style.display = "none";
    }

    const matFilter = el.filterMaterial.value;
    const supFilter = el.filterSupplier.value;
    const query = (el.searchInput.value || "").trim().toLowerCase();

    const filtered = monthTxs
      .filter((tx) => {
        if (!matchesFilter(tx, activeStatusFilter)) return false;
        if (matFilter && tx.materialType !== matFilter) return false;
        if (supFilter && tx.supplier !== supFilter) return false;
        if (query) {
          const hay = `${tx.supplier} ${tx.docNo} ${tx.materialType} ${tx.materialSpec} ${tx.notes}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.id.localeCompare(a.id));

    if (!filtered.length) {
      el.txTableBody.innerHTML = `
        <tr>
          <td colspan="8">
            <div class="empty-state">
              <p>Tidak ada transaksi pembelian bahan print yang sesuai filter pada periode <strong>${formatPeriodLabel(getCurrentPeriodKey())}</strong>.</p>
              <button type="button" class="btn btn-sm btn-primary" id="btnEmptyAdd">+ Tambah Pembelian Baru</button>
            </div>
          </td>
        </tr>
      `;
      const btnEmpty = document.getElementById("btnEmptyAdd");
      if (btnEmpty) btnEmpty.addEventListener("click", () => openTxModal());
      return;
    }

    el.txTableBody.innerHTML = filtered
      .map((tx) => {
        const qtyStr = tx.qty ? `${tx.qty} ${escapeHtml(tx.unit || "")}` : "-";
        const priceStr = tx.unitPrice ? `@ ${formatRp(tx.unitPrice)}` : "";
        return `
          <tr>
            <td style="white-space:nowrap;">${formatDateId(tx.date)}</td>
            <td>
              <div class="tx-primary-text">${escapeHtml(tx.docNo || "-")}</div>
              ${tx.notes ? `<div class="tx-sub-text">${escapeHtml(tx.notes)}</div>` : ""}
            </td>
            <td><div class="tx-primary-text">${escapeHtml(tx.supplier)}</div></td>
            <td>
              <span class="material-tag">${escapeHtml(tx.materialType || "Lainnya")}</span>
              <div class="tx-primary-text" style="font-weight:500;">${escapeHtml(tx.materialSpec)}</div>
            </td>
            <td style="white-space:nowrap;">
              <div>${qtyStr}</div>
              <div class="tx-sub-text">${priceStr}</div>
            </td>
            <td class="amount-cell">${formatRp(tx.amount)}</td>
            <td>
              <select class="status-inline-select status-${tx.status === "belum_sj" ? "sudah_faktur" : tx.status} ${isOwnerUnlocked ? "" : "locked-select"}" data-quick-status="${tx.id}" aria-label="Ubah status dokumen" title="${isOwnerUnlocked ? "Ubah status dokumen" : "Hanya Owner yang dapat mengubah status (PIN diperlukan)"}">
                <option value="belum_faktur" ${tx.status === "belum_faktur" ? "selected" : ""}>Permohonan PO Disetujui</option>
                <option value="sudah_faktur" ${tx.status === "sudah_faktur" || tx.status === "belum_sj" ? "selected" : ""}>Barang Sudah Diterima Gudang (Belum Bayar)</option>
                <option value="sudah_bayar" ${tx.status === "sudah_bayar" ? "selected" : ""}>Sudah Dilakukan Pembayaran</option>
              </select>
            </td>
            <td>
              <div class="row-actions">
                <button type="button" class="btn btn-sm btn-secondary" data-edit-tx="${tx.id}" title="${isOwnerUnlocked ? "Edit transaksi" : "Hanya Owner (PIN diperlukan)"}">${isOwnerUnlocked ? "Edit" : "&#128274; Edit"}</button>
                <button type="button" class="btn btn-sm btn-danger-outline" data-delete-tx="${tx.id}" title="${isOwnerUnlocked ? "Hapus transaksi" : "Hanya Owner (PIN diperlukan)"}">${isOwnerUnlocked ? "Hapus" : "&#128274; Hapus"}</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    // Helper for applying status change (Owner only)
    function applyQuickStatusChange(id, newStatus) {
      const tx = state.transactions.find((t) => t.id === id);
      if (!tx) return;

      const oldStatus = tx.status;
      if (oldStatus === "sudah_bayar" && newStatus !== "sudah_bayar") {
        const pKey = (tx.date || "").slice(0, 7);
        const stats = getMonthStats(pKey, tx.id);
        const amt = Number(tx.amount) || 0;
        if (stats.limit <= 0 || stats.used + amt > stats.limit) {
          renderDashboard();
          const deficit = stats.used + amt - stats.limit;
          showToast(
            `DIBLOKIR: Mengubah status ke belum dibayar melebihi sisa limit sebesar ${formatRp(Math.max(0, deficit))}!`,
            "error"
          );
          return;
        }
      }

      tx.status = newStatus;
      markUnsaved();
      renderDashboard();
      if (oldStatus !== "sudah_bayar" && newStatus === "sudah_bayar") {
        showToast(
          `Sudah Dilakukan Pembayaran — Belum Ada Pembayaran & Used berkurang, Available bertambah ${formatRp(tx.amount)}. Klik Simpan Perubahan.`,
          "success"
        );
      } else {
        showToast(`Status diubah ke "${STATUS_META[newStatus].label}". Jangan lupa klik Simpan Perubahan.`, "info");
      }
    }

    // Bind inline actions (Protected by Owner PIN)
    el.txTableBody.querySelectorAll("[data-quick-status]").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        const id = e.target.dataset.quickStatus;
        const newStatus = e.target.value;
        const tx = state.transactions.find((t) => t.id === id);
        if (!tx) return;

        if (!isOwnerUnlocked) {
          e.target.value = tx.status === "belum_sj" ? "sudah_faktur" : tx.status;
          requireOwner("Hanya Owner yang boleh mengubah status dokumen. Masukkan PIN Owner:", () => {
            applyQuickStatusChange(id, newStatus);
          });
          return;
        }

        applyQuickStatusChange(id, newStatus);
      });
    });

    el.txTableBody.querySelectorAll("[data-edit-tx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.editTx;
        requireOwner("Hanya Owner yang boleh mengedit transaksi. Masukkan PIN Owner:", () => {
          const tx = state.transactions.find((t) => t.id === id);
          if (tx) openTxModal(tx);
        });
      });
    });

    el.txTableBody.querySelectorAll("[data-delete-tx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.deleteTx;
        requireOwner("Hanya Owner yang boleh menghapus transaksi. Masukkan PIN Owner:", () => {
          const tx = state.transactions.find((t) => t.id === id);
          if (!tx) return;
          if (confirm(`Hapus pembelian "${tx.materialSpec}" senilai ${formatRp(tx.amount)}?`)) {
            state.transactions = state.transactions.filter((t) => t.id !== id);
            markUnsaved();
            renderDashboard();
            showToast("Pembelian dihapus. Klik Simpan Perubahan untuk menyimpan permanen.", "info");
          }
        });
      });
    });
  }

  function toggleStatusFilter(statusKey) {
    activeStatusFilter = activeStatusFilter === statusKey ? "" : statusKey;
    renderDashboard();
  }

  // ==================== MODAL HELPERS ====================

  function openModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.add("open");
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.remove("open");
    if (id === "pinModalBackdrop") pendingOwnerAction = null;
  }

  // ==================== MODAL 1: TRANSACTION ADD / EDIT + HARD BUDGET LOCK ====================

  function getDefaultDateForCurrentView() {
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth() + 1;
    if (viewYear === todayYear && viewMonth === todayMonth) {
      return `${viewYear}-${pad2(viewMonth)}-${pad2(now.getDate())}`;
    }
    return `${viewYear}-${pad2(viewMonth)}-01`;
  }

  function openTxModal(tx = null) {
    el.txForm.reset();
    if (tx) {
      el.txModalTitle.textContent = "Edit Pembelian Bahan Print";
      el.txId.value = tx.id;
      el.txDate.value = tx.date;
      el.txStatus.value = tx.status;
      el.txSupplier.value = tx.supplier;
      el.txDocNo.value = tx.docNo || "";
      el.txMaterialType.value = tx.materialType || "";
      el.txMaterialSpec.value = tx.materialSpec || "";
      el.txQty.value = tx.qty || 1;
      el.txUnit.value = tx.unit || "Roll";
      el.txUnitPrice.value = tx.unitPrice || "";
      el.txAmount.value = tx.amount || 0;
      el.txNotes.value = tx.notes || "";
    } else {
      el.txModalTitle.textContent = "Tambah Pembelian Bahan Print";
      el.txId.value = "";
      el.txDate.value = getDefaultDateForCurrentView();
      if (activeStatusFilter === "sudah_bayar") {
        el.txStatus.value = "sudah_bayar";
      } else if (activeStatusFilter === "barang_diterima" || activeStatusFilter === "belum_bayar") {
        el.txStatus.value = "sudah_faktur";
      } else {
        el.txStatus.value = "belum_faktur";
      }
      el.txQty.value = 1;
      el.txUnit.value = "Roll";
      el.txUnitPrice.value = "";
      el.txAmount.value = "";
    }
    updateBudgetGuard();
    openModal("txModalBackdrop");
  }

  function evaluateBudgetGuard() {
    const dateVal = el.txDate.value || getDefaultDateForCurrentView();
    const periodKey = dateVal.slice(0, 7);
    const editingId = el.txId.value || null;
    const stats = getMonthStats(periodKey, editingId);
    const amount = Math.max(0, Math.round(Number(el.txAmount.value) || 0));
    const status = el.txStatus.value;
    const isPaid = status === "sudah_bayar";
    const effectiveCharge = isPaid ? 0 : amount;
    const remaining = stats.limit - stats.used - effectiveCharge;

    let isBlocked = false;
    let message = "";

    if (isPaid) {
      isBlocked = false;
      message = `Status Sudah Dilakukan Pembayaran — tidak menambah Used (Available tetap / bertambah menjadi ${formatRp(remaining)}).`;
    } else if (stats.limit <= 0) {
      isBlocked = true;
      message = `DIBLOKIR: Budget Limit untuk ${formatPeriodLabel(periodKey)} masih Rp 0. Atur Limit bulan tersebut terlebih dahulu.`;
    } else if (remaining < 0) {
      isBlocked = true;
      message = `DIBLOKIR: Melebihi sisa budget limit sebesar ${formatRp(Math.abs(remaining))}! Kurangi nominal atau tambah limit bulan ini.`;
    } else {
      isBlocked = false;
      message = `Aman — Pembelian dalam batas budget. Sisa tersedia setelah simpan: ${formatRp(remaining)}.`;
    }

    return { periodKey, limit: stats.limit, usedBefore: stats.used, amount, isPaid, remaining, isBlocked, message };
  }

  function updateBudgetGuard() {
    const check = evaluateBudgetGuard();
    el.guardPeriodName.textContent = formatPeriodLabel(check.periodKey);
    el.guardLimit.textContent = formatRp(check.limit);
    el.guardUsedBefore.textContent = formatRp(check.usedBefore);
    el.guardThisTx.textContent = check.isPaid ? `${formatRp(check.amount)} (Lunas)` : formatRp(check.amount);
    el.guardRemaining.textContent = formatRp(check.remaining);

    el.budgetGuardBox.classList.toggle("blocked", check.isBlocked);
    el.budgetGuardBox.classList.toggle("ok", !check.isBlocked);
    el.guardStatusMsg.textContent = (check.isBlocked ? "⛔ " : "✅ ") + check.message;
    el.btnSaveTx.disabled = check.isBlocked;
  }

  function handleAutoCalculateAmount() {
    const qty = Number(el.txQty.value);
    const unitPrice = Number(el.txUnitPrice.value);
    if (qty > 0 && unitPrice > 0) {
      el.txAmount.value = Math.round(qty * unitPrice);
    }
    updateBudgetGuard();
  }

  function handleTxSubmit(e) {
    e.preventDefault();
    const amount = Math.round(Number(el.txAmount.value) || 0);
    if (amount <= 0) {
      showToast("Total nilai pembelian harus lebih dari Rp 0.", "error");
      return;
    }

    // Hard Budget Protection Check on Submit
    const check = evaluateBudgetGuard();
    if (check.isBlocked) {
      updateBudgetGuard();
      showToast(check.message, "error");
      return;
    }

    const editingId = el.txId.value;
    if (editingId && !isOwnerUnlocked) {
      showToast("Hanya Owner yang boleh mengedit data pembelian.", "error");
      return;
    }

    const payload = {
      id: editingId || generateId(),
      date: el.txDate.value,
      status: el.txStatus.value,
      supplier: el.txSupplier.value.trim(),
      docNo: el.txDocNo.value.trim(),
      materialType: el.txMaterialType.value.trim() || "Lainnya",
      materialSpec: el.txMaterialSpec.value.trim(),
      qty: Number(el.txQty.value) || 1,
      unit: el.txUnit.value,
      unitPrice: Number(el.txUnitPrice.value) || Math.round(amount / (Number(el.txQty.value) || 1)),
      amount,
      notes: el.txNotes.value.trim()
    };

    if (editingId) {
      const idx = state.transactions.findIndex((t) => t.id === editingId);
      if (idx !== -1) state.transactions[idx] = payload;
    } else {
      state.transactions.push(payload);
    }

    // Navigate view to transaction's month if user added for another month
    const [txY, txM] = payload.date.split("-").map(Number);
    if (txY && txM) {
      viewYear = txY;
      viewMonth = txM;
    }

    markUnsaved();
    closeModal("txModalBackdrop");
    renderDashboard();
    showToast(
      editingId
        ? "Data pembelian diubah. Klik Simpan Perubahan untuk menyimpan permanen."
        : "Pembelian ditambahkan. Klik Simpan Perubahan untuk menyimpan permanen.",
      "info"
    );
  }

  // ==================== MODAL 2: BUDGET LIMIT PER BULAN ====================

  function openLimitModal() {
    const pKey = getCurrentPeriodKey();
    const stats = getMonthStats(pKey);

    el.limitPeriodDisplay.value = formatPeriodLabel(pKey);
    el.limitAmountInput.value = stats.limit;
    el.limitUsedWarning.textContent = `Used aktif bulan ini: ${formatRp(stats.used)} (Sudah dibayar: ${formatRp(stats.paid)})`;
    el.limitYearLabel.textContent = String(viewYear);

    // Build Year Overview Table
    let rowsHtml = "";
    for (let m = 1; m <= 12; m++) {
      const mk = getPeriodKey(viewYear, m);
      const ms = getMonthStats(mk);
      const pct = ms.limit > 0 ? ((ms.used / ms.limit) * 100).toFixed(0) : "0";
      const isCurrent = m === viewMonth;
      rowsHtml += `
        <tr class="${isCurrent ? "current-month-row" : ""}">
          <td>${MONTHS_ID[m - 1]}</td>
          <td>${formatNumber(ms.limit)}</td>
          <td>${formatNumber(ms.used)}</td>
          <td style="color:${ms.available < 0 ? "#b91c1c" : "inherit"}">${formatNumber(ms.available)}</td>
          <td>${pct}%</td>
        </tr>
      `;
    }
    el.yearLimitsBody.innerHTML = rowsHtml;
    openModal("limitModalBackdrop");
  }

  function handleLimitSubmit(e) {
    e.preventDefault();
    if (!isOwnerUnlocked) {
      showToast("Hanya Owner yang boleh mengubah Budget Limit.", "error");
      return;
    }
    const pKey = getCurrentPeriodKey();
    const newLimit = Math.round(Number(el.limitAmountInput.value) || 0);
    const stats = getMonthStats(pKey);

    if (newLimit < stats.used) {
      showToast(
        `Limit baru (${formatRp(newLimit)}) tidak boleh lebih kecil dari total yang sudah terpakai bulan ini (${formatRp(stats.used)}).`,
        "error"
      );
      return;
    }

    state.limits[pKey] = newLimit;
    markUnsaved();
    closeModal("limitModalBackdrop");
    renderDashboard();
    showToast(`Budget Limit ${formatPeriodLabel(pKey)} diubah ke ${formatRp(newLimit)}. Klik Simpan Perubahan.`, "info");
  }

  function handleCopyPrevLimit() {
    let py = viewYear;
    let pm = viewMonth - 1;
    if (pm < 1) {
      pm = 12;
      py -= 1;
    }
    const prevKey = getPeriodKey(py, pm);
    const prevLimit = getMonthLimit(prevKey);
    el.limitAmountInput.value = prevLimit;
    showToast(`Limit disalin dari ${formatPeriodLabel(prevKey)}: ${formatRp(prevLimit)}.`, "info");
  }

  // ==================== MODAL 3: SETTINGS & LOGO ====================

  let pendingLogoDataUrl = null;

  function openSettingsModal() {
    pendingLogoDataUrl = state.settings.logoDataUrl || "";
    el.settingTitle.value = state.settings.title || "";
    el.settingSubtitle.value = state.settings.subtitle || "";
    el.settingLogoText.value = state.settings.logoText || "PRINT";
    el.settingLogoSub.value = state.settings.logoSub || "BUDGET";
    el.settingDefaultLimit.value = state.settings.defaultLimit || 0;
    el.settingLogoFile.value = "";
    openModal("settingsModalBackdrop");
  }

  function handleLogoFileChange(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        pendingLogoDataUrl = canvas.toDataURL("image/png");
        showToast("Logo siap disimpan. Klik 'Simpan Pengaturan'.", "info");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function handleSettingsSubmit(e) {
    e.preventDefault();
    if (!isOwnerUnlocked) {
      showToast("Hanya Owner yang boleh mengubah pengaturan.", "error");
      return;
    }
    state.settings.title = el.settingTitle.value.trim() || "Print Material Budget Info";
    state.settings.subtitle = el.settingSubtitle.value.trim();
    state.settings.logoText = el.settingLogoText.value.trim() || "PRINT";
    state.settings.logoSub = el.settingLogoSub.value.trim() || "BUDGET";
    state.settings.defaultLimit = Math.max(0, Math.round(Number(el.settingDefaultLimit.value) || 0));
    if (pendingLogoDataUrl !== null) {
      state.settings.logoDataUrl = pendingLogoDataUrl;
    }
    markUnsaved();
    closeModal("settingsModalBackdrop");
    renderDashboard();
    showToast("Pengaturan diubah. Klik Simpan Perubahan untuk menyimpan permanen.", "info");
  }

  // ==================== EXPORT / IMPORT (EXCEL, CSV, JSON) ====================

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function xmlEscape(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function exportExcel() {
    const pKey = getCurrentPeriodKey();
    const stats = getMonthStats(pKey);
    const periodLabel = formatPeriodLabel(pKey);

    const txRows = stats.transactions
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
      .map((tx, idx) => `
        <Row>
          <Cell><Data ss:Type="Number">${idx + 1}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(tx.date)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(tx.docNo || "-")}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(tx.supplier)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(tx.materialType)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(tx.materialSpec)}</Data></Cell>
          <Cell><Data ss:Type="Number">${Number(tx.qty) || 0}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(tx.unit || "")}</Data></Cell>
          <Cell ss:StyleID="Num"><Data ss:Type="Number">${Number(tx.unitPrice) || 0}</Data></Cell>
          <Cell ss:StyleID="Num"><Data ss:Type="Number">${Number(tx.amount) || 0}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape((STATUS_META[tx.status] || {}).label || tx.status)}</Data></Cell>
          <Cell><Data ss:Type="String">${xmlEscape(tx.notes || "")}</Data></Cell>
        </Row>
      `)
      .join("");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="13"/></Style>
    <Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0B63B8" ss:Pattern="Solid"/></Style>
    <Style ss:ID="Num"><NumberFormat ss:Format="#,##0"/></Style>
    <Style ss:ID="BoldNum"><Font ss:Bold="1"/><NumberFormat ss:Format="#,##0"/></Style>
  </Styles>
  <Worksheet ss:Name="Ringkasan Budget">
    <Table>
      <Column ss:Width="200"/>
      <Column ss:Width="150"/>
      <Column ss:Width="110"/>
      <Row><Cell ss:StyleID="Title"><Data ss:Type="String">${xmlEscape(state.settings.title)} - ${xmlEscape(periodLabel)}</Data></Cell></Row>
      <Row/>
      <Row>
        <Cell ss:StyleID="Header"><Data ss:Type="String">RINGKASAN BUDGET</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">AMOUNT (RP)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">KETERANGAN</Data></Cell>
      </Row>
      <Row><Cell><Data ss:Type="String">Budget Limit</Data></Cell><Cell ss:StyleID="BoldNum"><Data ss:Type="Number">${stats.limit}</Data></Cell><Cell><Data ss:Type="String">100%</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">Used (Belum Dibayar)</Data></Cell><Cell ss:StyleID="BoldNum"><Data ss:Type="Number">${stats.used}</Data></Cell><Cell><Data ss:Type="String">${stats.usedPct.toFixed(1)}%</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">Available (Sisa Limit)</Data></Cell><Cell ss:StyleID="BoldNum"><Data ss:Type="Number">${stats.available}</Data></Cell><Cell><Data ss:Type="String">${Math.max(0, 100 - stats.usedPct).toFixed(1)}%</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">Sudah Dilakukan Pembayaran (Lunas)</Data></Cell><Cell ss:StyleID="BoldNum"><Data ss:Type="Number">${stats.paid}</Data></Cell><Cell><Data ss:Type="String">Tidak kurangi limit</Data></Cell></Row>
      <Row/>
      <Row>
        <Cell ss:StyleID="Header"><Data ss:Type="String">STATUS DOKUMEN</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">AMOUNT (RP)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">JUMLAH TX</Data></Cell>
      </Row>
      <Row><Cell><Data ss:Type="String">PERMOHONAN PO DISETUJUI</Data></Cell><Cell ss:StyleID="Num"><Data ss:Type="Number">${stats.summary.belum_faktur.amount}</Data></Cell><Cell><Data ss:Type="Number">${stats.summary.belum_faktur.count}</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">BARANG SUDAH DITERIMA GUDANG</Data></Cell><Cell ss:StyleID="Num"><Data ss:Type="Number">${stats.summary.barang_diterima.amount}</Data></Cell><Cell><Data ss:Type="Number">${stats.summary.barang_diterima.count}</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">SUDAH DILAKUKAN PEMBAYARAN</Data></Cell><Cell ss:StyleID="Num"><Data ss:Type="Number">${stats.summary.sudah_bayar.amount}</Data></Cell><Cell><Data ss:Type="Number">${stats.summary.sudah_bayar.count}</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">BELUM ADA PEMBAYARAN (OTOMATIS)</Data></Cell><Cell ss:StyleID="Num"><Data ss:Type="Number">${stats.summary.belum_bayar.amount}</Data></Cell><Cell><Data ss:Type="Number">${stats.summary.belum_bayar.count}</Data></Cell></Row>
    </Table>
  </Worksheet>
  <Worksheet ss:Name="Rincian Pembelian">
    <Table>
      <Column ss:Width="35"/><Column ss:Width="85"/><Column ss:Width="110"/><Column ss:Width="160"/>
      <Column ss:Width="130"/><Column ss:Width="220"/><Column ss:Width="55"/><Column ss:Width="60"/>
      <Column ss:Width="105"/><Column ss:Width="115"/><Column ss:Width="140"/><Column ss:Width="180"/>
      <Row>
        <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Tanggal</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">No. Dokumen</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Supplier</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Jenis Bahan</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Spesifikasi Barang</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Qty</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Satuan</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Harga Satuan</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Total Amount</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Status Dokumen</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Catatan</Data></Cell>
      </Row>
      ${txRows}
    </Table>
  </Worksheet>
</Workbook>`;

    downloadFile(xml, `Budget_Bahan_Print_${pKey}.xls`, "application/vnd.ms-excel;charset=utf-8");
    showToast(`Laporan Excel periode ${periodLabel} berhasil diunduh.`, "success");
  }

  function csvCell(val) {
    const s = String(val ?? "");
    if (/[",\n\r;]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function exportCsv() {
    const pKey = getCurrentPeriodKey();
    const txs = getMonthTransactions(pKey).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    const header = [
      "Tanggal", "No_Dokumen", "Supplier", "Jenis_Bahan", "Spesifikasi",
      "Qty", "Satuan", "Harga_Satuan", "Total_Amount", "Status", "Catatan"
    ];
    const lines = [header.join(",")];
    txs.forEach((tx) => {
      lines.push(
        [
          tx.date,
          tx.docNo,
          tx.supplier,
          tx.materialType,
          tx.materialSpec,
          tx.qty,
          tx.unit,
          tx.unitPrice,
          tx.amount,
          (STATUS_META[tx.status] || {}).label || tx.status,
          tx.notes
        ].map(csvCell).join(",")
      );
    });
    downloadFile("\uFEFF" + lines.join("\r\n"), `Pembelian_Bahan_Print_${pKey}.csv`, "text/csv;charset=utf-8");
    showToast(`CSV periode ${formatPeriodLabel(pKey)} berhasil diunduh.`, "success");
  }

  function downloadCsvTemplate() {
    const pKey = getCurrentPeriodKey();
    const header = "Tanggal,No_Dokumen,Supplier,Jenis_Bahan,Spesifikasi,Qty,Satuan,Harga_Satuan,Total_Amount,Status,Catatan";
    const ex1 = `${pKey}-05,INV-001,PT Warna Mandiri,Flexi / Banner,Flexi 280gr 3.2m x 70m,10,Roll,1350000,13500000,Barang Sudah Diterima Gudang,Contoh baris 1`;
    const ex2 = `${pKey}-10,PO-002,CV Grafika Media,Tinta / Ink,Tinta Eco-Solvent CMYK 1L,12,Liter,525000,6300000,Permohonan PO Disetujui,Contoh baris 2`;
    downloadFile("\uFEFF" + [header, ex1, ex2].join("\r\n"), "Template_Import_Bahan_Print.csv", "text/csv;charset=utf-8");
    showToast("Template CSV berhasil diunduh.", "success");
  }

  function parseCsvText(text) {
    const cleaned = text.replace(/^\uFEFF/, "").trim();
    if (!cleaned) return [];
    const firstLine = cleaned.split(/\r?\n/)[0];
    const delim = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";

    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inQuotes) {
        if (ch === '"' && cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(field.trim());
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && cleaned[i + 1] === "\n") i++;
        row.push(field.trim());
        if (row.some((c) => c !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
    row.push(field.trim());
    if (row.some((c) => c !== "")) rows.push(row);
    return rows;
  }

  function normalizeStatus(raw) {
    const s = String(raw || "").toLowerCase().trim();
    if (s.includes("sudah dilakukan") || s.includes("sudah bayar") || s.includes("lunas") || s === "sudah_bayar") return "sudah_bayar";
    if (s.includes("permohonan") || s.includes("disetujui") || s === "belum_faktur") return "belum_faktur";
    if (s.includes("diterima") || s.includes("gudang") || s.includes("pembayaran") || s.includes("bayar") || s === "sudah_faktur" || s === "belum_sj") return "sudah_faktur";
    return "belum_faktur";
  }

  function normalizeDate(raw) {
    const s = String(raw || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) return `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
    return getDefaultDateForCurrentView();
  }

  function handleCsvImport(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsvText(String(reader.result || ""));
      if (rows.length < 2) {
        showToast("File CSV kosong atau tidak memiliki baris data.", "error");
        return;
      }

      let added = 0;
      let blocked = 0;

      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (r.length < 5) continue;

        const date = normalizeDate(r[0]);
        const docNo = r[1] || "";
        const supplier = r[2] || "Supplier Umum";
        const materialType = r[3] || "Lainnya";
        const materialSpec = r[4] || materialType;
        const qty = Number(String(r[5] || "1").replace(/[^\d.]/g, "")) || 1;
        const unit = r[6] || "Pcs";
        const unitPrice = Number(String(r[7] || "0").replace(/[^\d]/g, "")) || 0;
        const rawAmount = Number(String(r[8] || "0").replace(/[^\d]/g, "")) || 0;
        const amount = rawAmount > 0 ? rawAmount : Math.round(qty * unitPrice);
        const status = normalizeStatus(r[9]);
        const notes = r[10] || "";

        if (amount <= 0) continue;

        // Enforce Hard Budget Limit during CSV Import (only unpaid statuses consume active limit)
        if (status !== "sudah_bayar") {
          const pKey = date.slice(0, 7);
          const stats = getMonthStats(pKey);
          if (stats.limit <= 0 || stats.used + amount > stats.limit) {
            blocked++;
            continue;
          }
        }

        state.transactions.push({
          id: generateId(),
          date,
          docNo,
          supplier,
          materialType,
          materialSpec,
          qty,
          unit,
          unitPrice: unitPrice || Math.round(amount / qty),
          amount,
          status,
          notes
        });
        added++;
      }

      if (added > 0) markUnsaved();
      renderDashboard();
      if (blocked > 0) {
        showToast(`Import selesai: ${added} berhasil, ${blocked} ditolak karena melebihi Budget Limit. Klik Simpan Perubahan.`, "error");
      } else {
        showToast(`Import CSV berhasil: ${added} transaksi ditambahkan. Klik Simpan Perubahan.`, "info");
      }
    };
    reader.readAsText(file);
  }

  function backupJson() {
    const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
    downloadFile(JSON.stringify(state, null, 2), `Backup_Print_Budget_${stamp}.json`, "application/json");
    showToast("Backup JSON berhasil diunduh.", "success");
  }

  function handleJsonRestore(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || !Array.isArray(parsed.transactions)) {
          throw new Error("Format tidak valid");
        }
        if (!confirm("Restore backup JSON akan menggantikan seluruh data saat ini. Lanjutkan?")) return;
        state = {
          settings: { ...state.settings, ...(parsed.settings || {}) },
          limits: parsed.limits || {},
          transactions: parsed.transactions,
          isSampleData: Boolean(parsed.isSampleData),
          sampleBannerDismissed: Boolean(parsed.sampleBannerDismissed)
        };
        markUnsaved();
        renderDashboard();
        showToast("Backup data dimuat. Klik Simpan Perubahan untuk menyimpan permanen.", "info");
      } catch (err) {
        showToast("File backup JSON tidak valid.", "error");
      }
    };
    reader.readAsText(file);
  }

  // ==================== EVENT BINDINGS ====================

  function bindEvents() {
    // Period navigation
    el.selectMonth.addEventListener("change", () => {
      viewMonth = Number(el.selectMonth.value);
      activeStatusFilter = "";
      renderDashboard();
    });

    el.selectYear.addEventListener("change", () => {
      viewYear = Number(el.selectYear.value);
      activeStatusFilter = "";
      renderDashboard();
    });

    el.btnPrevMonth.addEventListener("click", () => {
      viewMonth -= 1;
      if (viewMonth < 1) {
        viewMonth = 12;
        viewYear -= 1;
      }
      activeStatusFilter = "";
      renderDashboard();
    });

    el.btnNextMonth.addEventListener("click", () => {
      viewMonth += 1;
      if (viewMonth > 12) {
        viewMonth = 1;
        viewYear += 1;
      }
      activeStatusFilter = "";
      renderDashboard();
    });

    // Status Filters (Summary rows, 4 Tiles, Legend)
    document.querySelectorAll(".summary-row, .status-tile, .legend-item").forEach((node) => {
      node.addEventListener("click", () => {
        if (node.dataset.filter) toggleStatusFilter(node.dataset.filter);
      });
    });

    el.btnClearStatusFilter.addEventListener("click", () => {
      activeStatusFilter = "";
      renderDashboard();
    });

    // Chart mode tabs
    document.querySelectorAll(".chart-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        chartMode = tab.dataset.mode;
        renderChartPanel(getMonthStats(getCurrentPeriodKey()));
      });
    });

    // Search & Filters
    el.filterMaterial.addEventListener("change", () => renderTransactionsTable(getMonthTransactions(getCurrentPeriodKey())));
    el.filterSupplier.addEventListener("change", () => renderTransactionsTable(getMonthTransactions(getCurrentPeriodKey())));
    el.searchInput.addEventListener("input", () => renderTransactionsTable(getMonthTransactions(getCurrentPeriodKey())));

    // Save Changes & Owner Mode Buttons
    el.btnSaveChanges.addEventListener("click", commitSaveChanges);
    el.btnOwnerMode.addEventListener("click", async () => {
      if (isOwnerUnlocked) {
        try {
          await apiRequest(API_ENDPOINTS.lockOwner, "POST", {});
        } catch (err) {
          console.error(err);
        }
        isOwnerUnlocked = false;
        renderOwnerUi();
        renderDashboard();
        showToast("Mode Owner dikunci kembali.", "info");
      } else {
        requireOwner("Masukkan PIN Owner untuk membuka akses ubah, edit, dan hapus data.");
      }
    });
    el.pinForm.addEventListener("submit", handlePinSubmit);

    // Modals Open (Protected Owner actions)
    el.btnOpenAddTx.addEventListener("click", () => openTxModal());
    el.btnOpenLimitModal.addEventListener("click", () =>
      requireOwner("Hanya Owner yang boleh mengubah Budget Limit. Masukkan PIN Owner:", openLimitModal)
    );
    el.kpiLimitCard.addEventListener("click", () =>
      requireOwner("Hanya Owner yang boleh mengubah Budget Limit. Masukkan PIN Owner:", openLimitModal)
    );
    el.btnOpenSettings.addEventListener("click", () =>
      requireOwner("Hanya Owner yang boleh mengubah pengaturan & logo. Masukkan PIN Owner:", openSettingsModal)
    );
    el.brandLogoBox.addEventListener("click", () =>
      requireOwner("Hanya Owner yang boleh mengubah profil & logo. Masukkan PIN Owner:", openSettingsModal)
    );

    // Modals Close
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.remove("open");
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
        el.dataDropdownMenu.classList.remove("open");
      }
    });

    // Transaction Form Auto-calc & Live Budget Guard
    el.txDate.addEventListener("change", updateBudgetGuard);
    el.txStatus.addEventListener("change", updateBudgetGuard);
    el.txQty.addEventListener("input", handleAutoCalculateAmount);
    el.txUnitPrice.addEventListener("input", handleAutoCalculateAmount);
    el.txAmount.addEventListener("input", updateBudgetGuard);
    el.txForm.addEventListener("submit", handleTxSubmit);

    // Limit Form
    el.limitForm.addEventListener("submit", handleLimitSubmit);
    el.btnCopyPrevLimit.addEventListener("click", handleCopyPrevLimit);

    // Settings Form
    el.settingLogoFile.addEventListener("change", handleLogoFileChange);
    el.btnResetLogo.addEventListener("click", () => {
      pendingLogoDataUrl = "";
      el.settingLogoFile.value = "";
      showToast("Logo kustom akan dihapus saat disimpan.", "info");
    });
    el.settingsForm.addEventListener("submit", handleSettingsSubmit);

    // Data Dropdown Menu
    el.btnDataMenu.addEventListener("click", (e) => {
      e.stopPropagation();
      el.dataDropdownMenu.classList.toggle("open");
    });
    document.addEventListener("click", (e) => {
      if (!el.dataDropdown.contains(e.target)) {
        el.dataDropdownMenu.classList.remove("open");
      }
    });

    el.btnExportExcel.addEventListener("click", () => { el.dataDropdownMenu.classList.remove("open"); exportExcel(); });
    el.btnExportCsv.addEventListener("click", () => { el.dataDropdownMenu.classList.remove("open"); exportCsv(); });
    el.btnDownloadTemplate.addEventListener("click", () => { el.dataDropdownMenu.classList.remove("open"); downloadCsvTemplate(); });
    el.btnImportCsv.addEventListener("click", () => { el.dataDropdownMenu.classList.remove("open"); el.csvFileInput.click(); });
    el.btnBackupJson.addEventListener("click", () => { el.dataDropdownMenu.classList.remove("open"); backupJson(); });
    el.btnRestoreJson.addEventListener("click", () => {
      el.dataDropdownMenu.classList.remove("open");
      requireOwner("Hanya Owner yang boleh melakukan Restore Backup JSON. Masukkan PIN Owner:", () => {
        el.jsonFileInput.click();
      });
    });
    el.btnPrintReport.addEventListener("click", () => { el.dataDropdownMenu.classList.remove("open"); window.print(); });

    el.csvFileInput.addEventListener("change", handleCsvImport);
    el.jsonFileInput.addEventListener("change", handleJsonRestore);

    // Sample Data Controls
    el.btnDismissSample.addEventListener("click", async () => {
      state.sampleBannerDismissed = true;
      renderBranding();
      try {
        await apiRequest(API_ENDPOINTS.dismissSample, "POST", {});
      } catch (err) {
        console.error(err);
      }
    });

    el.btnClearSample.addEventListener("click", () => {
      requireOwner("Hanya Owner yang boleh mengosongkan data. Masukkan PIN Owner:", () => {
        if (!confirm("Kosongkan semua data contoh dan mulai dengan data bersih?")) return;
        const currentLimit = getMonthLimit(getCurrentPeriodKey());
        state.transactions = [];
        state.limits = { [getCurrentPeriodKey()]: currentLimit };
        state.isSampleData = false;
        state.sampleBannerDismissed = true;
        markUnsaved();
        renderDashboard();
        showToast("Data contoh dikosongkan. Klik Simpan Perubahan untuk menyimpan permanen.", "info");
      });
    });

    el.btnLoadSampleAgain.addEventListener("click", () => {
      requireOwner("Hanya Owner yang boleh memuat ulang data contoh. Masukkan PIN Owner:", () => {
        if (!confirm("Muat ulang data contoh untuk bulan aktif? (Data saat ini akan diganti)")) return;
        state = createSampleData(viewYear, viewMonth);
        markUnsaved();
        renderDashboard();
        showToast("Data contoh dimuat. Klik Simpan Perubahan untuk menyimpan permanen.", "info");
      });
    });

    // Warn before closing tab if there are unsaved changes
    window.addEventListener("beforeunload", (e) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  // ==================== INIT ====================

  (async function init() {
    await loadState();
    bindEvents();
    renderOwnerUi();
    renderSaveUi();
    renderDashboard();
  })();
})();
