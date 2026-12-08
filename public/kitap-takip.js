(() => {
  'use strict';

  const CFG = window.MFB_KITAP_TAKIP_CONFIG || {};
  const LS_TOKEN = 'mfb_ktakip_token_v1';
  const LS_USER = 'mfb_ktakip_user_v1';
  const LS_GAS_URL = 'mfb_ktakip_gas_url_v1';
  const MAX_BYTES = CFG.MAX_FILE_BYTES || (2 * 1024 * 1024 * 1024); // 2 GB
  const DEFAULT_CHUNK = CFG.CHUNK_SIZE_BYTES || (16 * 1024 * 1024); // 16 MB

  const STAGES = [
    { id: 'ILK_YAZIM',         ad: 'İlk Yazım',         kisa: 'İlk Yazım',    sira: 1, icon: '✎' },
    { id: 'AI_TASHIHI',        ad: 'AI Tashihi',        kisa: 'AI Tashih',    sira: 2, icon: '⚡' },
    { id: 'YAYINA_GONDERILDI', ad: 'Yayına Gönderildi', kisa: 'Yayına Gitti', sira: 3, icon: '↗' },
    { id: 'CAPRAZ_TASHIH',     ad: 'Çapraz Tashih',     kisa: 'Çapraz',       sira: 4, icon: '⇄' },
    { id: 'DUZELTME_TURU',     ad: 'Düzeltme Turu',     kisa: 'Düzeltme',     sira: 5, icon: '↺' },
    { id: 'BASKI_ONAY',        ad: 'Baskı Onayı',       kisa: 'Baskı Onay',   sira: 6, icon: '✓' }
  ];
  const STAGE_MAP = Object.fromEntries(STAGES.map(s => [s.id, s]));

  const PDF_TYPE_LABELS = {
    OGRENCI: 'Öğrenci',
    OGRETMEN: 'Öğretmen / Cevaplı',
    TASHIH_NOTLU: 'Çapraz Tashih (Notlu)',
    AI_TASHIH: 'AI Tashih PDF',
    BASKI_ONAY: 'BASKI ONAY',
    DIGER: 'Diğer'
  };

  const state = {
    mode: 'local',
    token: sessionStorage.getItem(LS_TOKEN) || '',
    user: null,
    loginRole: 'admin',
    books: [],
    editors: [],
    logs: [],
    settings: { driveFolderUrl: '', spreadsheetUrl: '' },
    stageFilter: 'ALL',
    pubFilter: 'ALL',
    gradeFilter: 'ALL',
    dirFilter: 'ALL',
    procFilter: 'ALL',
    searchQuery: '',
    viewMode: 'cards',
    activeBookId: null,
    activeDetail: null,
    selectedFile: null,
    uploadAbort: null,
    setupFilesCache: null
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (!n) return '0 B';
    if (n >= 1024 * 1024 * 1024) return (n / (1024 * 1024 * 1024)).toFixed(2).replace('.', ',') + ' GB';
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
    return n + ' B';
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso);
      return d.toLocaleString('tr-TR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch {
      return String(iso);
    }
  }

  function formatShortTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  function stageDisplayLabel(stageId, roundNo) {
    const st = STAGE_MAP[stageId] || STAGES[0];
    const r = Number(roundNo || 1);
    if (stageId === 'CAPRAZ_TASHIH' || stageId === 'DUZELTME_TURU') {
      return `${st.ad} ${r}`;
    }
    return st.ad;
  }

  function turnBannerInfo(stageId, roundNo) {
    const r = Number(roundNo || 1);
    switch (stageId) {
      case 'ILK_YAZIM':
        return { cls: 'turn-yayin', text: 'Sıra: Yayın · Editörlerden AI Tashihi bekleniyor' };
      case 'AI_TASHIHI':
        return { cls: 'turn-mfb', text: 'Sıra: Admin · AI tashihi işlenip yayına gönderilecek' };
      case 'YAYINA_GONDERILDI':
        return { cls: 'turn-yayin', text: 'Sıra: Yayın · Çapraz Tashih 1 bekleniyor' };
      case 'CAPRAZ_TASHIH':
        return { cls: 'turn-mfb', text: `Sıra: Admin · Düzeltme Turu ${r} (Son PDF) yüklenecek` };
      case 'DUZELTME_TURU':
        return { cls: 'turn-yayin', text: `Sıra: Yayın · Baskı Onayı veya Çapraz ${r + 1} bekleniyor` };
      case 'BASKI_ONAY':
        return { cls: 'turn-onay', text: '✓ Yayın Baskı Onayı Verdi · Baskıya Hazır' };
      default:
        return { cls: 'turn-mfb', text: 'Takipte' };
    }
  }

  function toast(msg, type = 'info') {
    const stack = $('#toast-stack');
    const el = document.createElement('div');
    el.className = `toast t-${type}`;
    const icon = type === 'ok' ? '✓' : type === 'err' ? '!' : '★';
    el.innerHTML = `<span aria-hidden="true">${icon}</span><span>${esc(msg)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(() => el.remove(), 220);
    }, 4200);
  }

  function getApiUrl() {
    const override = (localStorage.getItem(LS_GAS_URL) || '').trim();
    if (override) return override;
    if (CFG.GOOGLE_APPS_SCRIPT_URL && CFG.GOOGLE_APPS_SCRIPT_URL.trim()) {
      return CFG.GOOGLE_APPS_SCRIPT_URL.trim();
    }
    return '/api';
  }

  function isLocalServer() {
    return getApiUrl() === '/api';
  }

  async function apiCall(payload) {
    const url = getApiUrl();
    const body = JSON.stringify({ ...payload, token: payload.token !== undefined ? payload.token : state.token });
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
      redirect: 'follow'
    });
    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Sunucudan beklenmeyen yanıt geldi (HTTP ' + resp.status + ').');
    }
    if (!data.ok) throw new Error(data.error || 'İşlem başarısız oldu.');
    return data;
  }

  function fireDownloadLog(bookKod, fileName, kind) {
    if (!state.token) return;
    apiCall({ action: 'logDownload', bookKod: bookKod || '', fileName: fileName || '', kind: kind || 'INDIR' }).catch(() => {});
  }

  function pubClass(pub) {
    const p = String(pub || '').toUpperCase();
    if (p === 'TNGC' || p.includes('TONGUC')) return 'pub-TNGC';
    if (p === 'PRTKL' || p.includes('PARTIK')) return 'pub-PRTKL';
    if (p === 'MFB' || p.includes('DERS')) return 'pub-MFB';
    return 'pub-OTHER';
  }

  // --------------------------------------------------------------------------
  // Başlangıç
  // --------------------------------------------------------------------------
  async function initApp() {
    // Eski 7 günlük localStorage oturumlarını temizle (yalnızca açık sekme boyunca oturum tutulur)
    try { localStorage.removeItem(LS_TOKEN); localStorage.removeItem(LS_USER); } catch {}
    if (CFG.DERSKUTUSU_URL) $('#dk-back-link').href = CFG.DERSKUTUSU_URL;
    bindEvents();
    await checkConnection();

    if (state.token) {
      try {
        const res = await apiCall({ action: 'bootstrap' });
        applyBootstrap(res);
        showDashboard();
        return;
      } catch {
        clearSession();
      }
    }
    showLogin();
  }

  async function checkConnection() {
    const pill = $('#conn-pill');
    const label = $('#conn-label');
    try {
      const res = await apiCall({ action: 'ping', token: '' });
      state.mode = res.mode || 'local';
      if (state.mode === 'google_drive') {
        pill.className = 'conn-pill';
        label.textContent = 'Google Drive 7/24 · 2 GB Aktif';
        $('#local-hint-box').hidden = false;
      } else {
        pill.className = 'conn-pill is-local';
        label.textContent = 'Yerel Stüdyo Modu · 2 GB Aktif';
        $('#local-hint-box').hidden = false;
      }
    } catch {
      pill.className = 'conn-pill is-offline';
      label.textContent = 'Bağlantı Yok';
      $('#local-hint-box').hidden = false;
    }
  }

  function clearSession() {
    state.token = '';
    state.user = null;
    sessionStorage.removeItem(LS_TOKEN);
    sessionStorage.removeItem(LS_USER);
    try { localStorage.removeItem(LS_TOKEN); localStorage.removeItem(LS_USER); } catch {}
  }

  function showLogin() {
    $('#login-view').hidden = false;
    $('#app-view').hidden = true;
    $('#user-badge').hidden = true;
    $('#btn-logout').hidden = true;
    $('#btn-password-open').hidden = true;
    $('#btn-drive-setup').hidden = true;
    $('#btn-logs-modal').hidden = true;
    $('#login-error').hidden = true;
    const vt = $('.view-tabs'); if (vt) { vt.hidden = true; vt.style.display = 'none'; }
    $('#login-username').focus();
  }

  function showDashboard() {
    $('#login-view').hidden = true;
    $('#app-view').hidden = false;

    const isAdmin = state.user && state.user.role === 'admin';
    const isMfb = Boolean(state.user && state.user.isSuperAdmin);
    const badge = $('#user-badge');
    badge.hidden = false;
    badge.className = 'user-badge' + (isAdmin ? '' : ' is-editor');
    $('#user-role-tag').textContent = isMfb ? 'SÜPER ADMİN' : (isAdmin ? 'ADMİN' : 'EDİTÖR');
    $('#user-display-name').textContent = state.user.displayName;

    $('#btn-logout').hidden = false;
    $('#btn-password-open').hidden = false;
    $('#btn-logs-modal').hidden = !isMfb;          // YALNIZCA MFB!
    $('#btn-drive-setup').hidden = !isMfb;         // YALNIZCA MFB!
    $('#btn-new-book').hidden = !isAdmin;          // MFB + Buğra Küçük yeni kitap ekleyebilir
    $('#btn-editors-modal').hidden = !isAdmin;
    $('#btn-sync-sonpdf').hidden = !(isAdmin && state.mode === 'local');
    const procFilterEl = $('#filter-processing');
    if (procFilterEl) {
      procFilterEl.hidden = !isMfb;
      procFilterEl.style.display = isMfb ? '' : 'none';
      if (!isMfb) {
        state.procFilter = 'ALL';
        procFilterEl.value = 'ALL';
      }
    }
    $('#search-input').placeholder = isMfb
      ? 'Kitap adı, kod (BD8MAT, SB8, YAZ2D…), ders veya not ara…'
      : 'Kitap adı, sınıf, ders veya not ara…';

    // Editörlerde ve Buğra Küçük'te yalnızca Tablo görünümü; 3 görünüm geçişi yalnız MFB'de
    const viewTabsEl = $('.view-tabs');
    if (viewTabsEl) {
      viewTabsEl.hidden = !isMfb;
      viewTabsEl.style.display = isMfb ? '' : 'none';
    }
    if (!isMfb) {
      state.viewMode = 'table';
    }
    $$('.view-tab').forEach(t => {
      const active = t.dataset.view === state.viewMode;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });

    populateFilters();
    renderStageStrip();
    renderBooks();
  }

  function sanitizeUserUtf8(u, editors, fallbackUser) {
    if (!u) return u;
    const out = Object.assign({}, u);
    const knownNames = { mfb: 'Mustafa Fatih Bal', bugra: 'Buğra Küçük', hasan: 'Hasan Tonguç', selin: 'Selin', figen: 'Figen' };
    const fromEd = Array.isArray(editors) ? editors.find(e => e.id === out.id || e.username === out.username) : null;
    if (!out.displayName || out.displayName.includes('?')) {
      if (fromEd && fromEd.displayName && !fromEd.displayName.includes('?')) out.displayName = fromEd.displayName;
      else if (fallbackUser && fallbackUser.username === out.username && fallbackUser.displayName && !fallbackUser.displayName.includes('?')) out.displayName = fallbackUser.displayName;
      else if (knownNames[out.username]) out.displayName = knownNames[out.username];
    }
    if (out.publisherLabel && out.publisherLabel.includes('?')) {
      if (fromEd && fromEd.publisherLabel && !fromEd.publisherLabel.includes('?')) out.publisherLabel = fromEd.publisherLabel;
      else if (fallbackUser && fallbackUser.username === out.username && fallbackUser.publisherLabel && !fallbackUser.publisherLabel.includes('?')) out.publisherLabel = fallbackUser.publisherLabel;
    }
    return out;
  }

  function samePersonName(a, b) {
    const na = String(a || '').trim().toLowerCase();
    const nb = String(b || '').trim().toLowerCase();
    if (!na || !nb) return false;
    if (na === nb) return true;
    const matchQ = (pat, txt) => {
      if (!pat.includes('?')) return false;
      const re = new RegExp('^' + pat.replace(/[.*+?^${}()|[\]\\]/g, m => (m === '?' ? '.' : '\\' + m)) + '$');
      return re.test(txt);
    };
    return matchQ(na, nb) || matchQ(nb, na);
  }

  function guessMimeType(fileName) {
    const ext = (String(fileName || '').toLowerCase().match(/\.([a-z0-9]{1,8})$/) || [])[1] || '';
    const map = {
      pdf: 'application/pdf',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      xls: 'application/vnd.ms-excel',
      xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12',
      csv: 'text/csv',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      doc: 'application/msword',
      rtf: 'application/rtf',
      odt: 'application/vnd.oasis.opendocument.text',
      ods: 'application/vnd.oasis.opendocument.spreadsheet',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ppt: 'application/vnd.ms-powerpoint',
      html: 'text/html',
      htm: 'text/html',
      txt: 'text/plain',
      md: 'text/markdown',
      json: 'application/json',
      xml: 'application/xml',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
      svg: 'image/svg+xml',
      zip: 'application/zip',
      rar: 'application/vnd.rar',
      '7z': 'application/x-7z-compressed'
    };
    return map[ext] || 'application/octet-stream';
  }

  function fileExtBadgeHtml(fileName) {
    const ext = ((String(fileName || '').match(/\.([a-zA-Z0-9]{1,8})$/) || [])[1] || 'DOSYA').toUpperCase();
    let bg = '#F4F4F5', fg = '#3F3F46';
    if (ext === 'PDF') { bg = '#FEE2E2'; fg = '#991B1B'; }
    else if (['XLSX', 'XLS', 'XLSM', 'CSV', 'ODS'].includes(ext)) { bg = '#DCFCE7'; fg = '#166534'; }
    else if (['DOCX', 'DOC', 'RTF', 'ODT'].includes(ext)) { bg = '#DBEAFE'; fg = '#1E40AF'; }
    else if (['HTML', 'HTM'].includes(ext)) { bg = '#F3E8FF'; fg = '#6B21A8'; }
    else if (['PNG', 'JPG', 'JPEG', 'WEBP', 'SVG'].includes(ext)) { bg = '#FEF3C7'; fg = '#92400E'; }
    else if (['ZIP', 'RAR', '7Z'].includes(ext)) { bg = '#E0E7FF'; fg = '#3730A3'; }
    return `<span class="code-chip" style="font-size:10px;padding:1px 6px;background:${bg};color:${fg};border-color:${fg}33;">${esc(ext)}</span>`;
  }

  function applyBootstrap(res) {
    state.mode = res.mode || state.mode;
    let cachedUser = null;
    try { cachedUser = JSON.parse(sessionStorage.getItem(LS_USER) || 'null'); } catch {}
    state.editors = res.editors || [];
    state.user = sanitizeUserUtf8(res.user, state.editors, state.user || cachedUser);
    state.books = res.books || [];
    state.settings = res.settings || {};
    sessionStorage.setItem(LS_USER, JSON.stringify(state.user));

    const driveLink = $('#btn-open-drive-folder');
    if (state.settings.driveFolderUrl) {
      driveLink.href = state.settings.driveFolderUrl;
      driveLink.hidden = false;
    } else {
      driveLink.hidden = true;
    }
    const sheetLink = $('#btn-open-sheet-db');
    if (state.settings.spreadsheetUrl) {
      sheetLink.href = state.settings.spreadsheetUrl;
      sheetLink.hidden = false;
    } else {
      sheetLink.hidden = true;
    }
  }

  async function refreshBootstrap(silent = false) {
    try {
      const res = await apiCall({ action: 'bootstrap' });
      applyBootstrap(res);
      populateFilters();
      renderStageStrip();
      renderBooks();
      if (!silent) toast('Kitap listesi yenilendi.', 'ok');
    } catch (err) {
      toast(err.message, 'err');
    }
  }

  // --------------------------------------------------------------------------
  // Filtreler & Ana Görünümler
  // --------------------------------------------------------------------------
  function populateFilters() {
    const pubs = Array.from(new Set(state.books.map(b => b.yayinevi).filter(Boolean))).sort();
    const pubSel = $('#filter-publisher');
    const prevPub = pubSel.value;
    pubSel.innerHTML = '<option value="ALL">Tüm Yayınevleri</option>' +
      pubs.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('');
    pubSel.value = pubs.includes(prevPub) ? prevPub : 'ALL';

    const grades = Array.from(new Set(state.books.map(b => b.sinif).filter(Boolean))).sort((a, b) => {
      const na = parseInt(a, 10), nb = parseInt(b, 10);
      return (!isNaN(na) && !isNaN(nb)) ? (na - nb) : String(a).localeCompare(String(b), 'tr');
    });
    const gradeSel = $('#filter-grade');
    const prevGrade = gradeSel.value;
    gradeSel.innerHTML = '<option value="ALL">Tüm Sınıflar</option>' +
      grades.map(g => `<option value="${esc(g)}">${esc(g)}. Sınıf</option>`).join('');
    gradeSel.value = grades.includes(prevGrade) ? prevGrade : 'ALL';

    const procSel = $('#filter-processing');
    const isMfb = Boolean(state.user && state.user.isSuperAdmin);
    if (procSel && isMfb) {
      const prevProc = state.procFilter || 'ALL';
      const activeCnt = state.books.filter(b => Boolean(b.islemeAlindi)).length;
      const inactiveCnt = state.books.length - activeCnt;
      const agCnt = state.books.filter(b => Boolean(b.islemeAlindi) && String(b.islemeKaynak || '').toLowerCase().includes('antigravity')).length;
      const clCnt = state.books.filter(b => Boolean(b.islemeAlindi) && String(b.islemeKaynak || '').toLowerCase().includes('claude')).length;
      procSel.innerHTML =
        `<option value="ALL">Tüm İşlem Durumları (${state.books.length})</option>` +
        `<option value="ACTIVE">⚙ İşleme Alınanlar (${activeCnt})</option>` +
        `<option value="INACTIVE">○ İşleme Alınmayanlar (${inactiveCnt})</option>` +
        `<option value="ANTIGRAVITY">Antigravity’de İşlenenler (${agCnt})</option>` +
        `<option value="CLAUDE">Claude’da İşlenenler (${clCnt})</option>`;
      procSel.value = ['ALL', 'ACTIVE', 'INACTIVE', 'ANTIGRAVITY', 'CLAUDE'].includes(prevProc) ? prevProc : 'ALL';
    }
  }

  function getFilteredBooks() {
    const q = state.searchQuery.trim().toLocaleLowerCase('tr');
    return state.books.filter(b => {
      if (state.stageFilter !== 'ALL' && b.asama !== state.stageFilter) return false;
      if (state.pubFilter !== 'ALL' && b.yayinevi !== state.pubFilter) return false;
      if (state.gradeFilter !== 'ALL' && b.sinif !== state.gradeFilter) return false;
      if (state.dirFilter === 'HAS_OUT' && !b.latestOut) return false;
      if (state.dirFilter === 'HAS_IN' && !b.latestIn) return false;
      if (state.dirFilter === 'NO_PDF' && b.versionCount > 0) return false;
      const isMfb = Boolean(state.user && state.user.isSuperAdmin);
      if (isMfb && state.procFilter !== 'ALL') {
        const isProc = Boolean(b.islemeAlindi);
        const srcLow = String(b.islemeKaynak || '').toLowerCase();
        if (state.procFilter === 'ACTIVE' && !isProc) return false;
        if (state.procFilter === 'INACTIVE' && isProc) return false;
        if (state.procFilter === 'ANTIGRAVITY' && !(isProc && srcLow.includes('antigravity'))) return false;
        if (state.procFilter === 'CLAUDE' && !(isProc && srcLow.includes('claude'))) return false;
      }
      if (q) {
        const extraMfb = isMfb ? ` ${b.islemeAlindi ? 'işleme alındı' : ''} ${b.islemeKaynak || ''} ${b.islemeNot || ''}` : '';
        const hay = `${b.kod} ${b.ad} ${b.yayinevi} ${b.sinif} ${b.ders} ${b.seri} ${b.durum_notu}${extraMfb}`.toLocaleLowerCase('tr');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderStageStrip() {
    const counts = { ALL: state.books.length };
    STAGES.forEach(s => { counts[s.id] = 0; });
    state.books.forEach(b => { if (counts[b.asama] !== undefined) counts[b.asama]++; });

    const items = [
      { id: 'ALL', ad: 'Tüm Kitaplar', icon: '📚', count: counts.ALL },
      ...STAGES.map(s => ({ id: s.id, ad: s.ad, icon: s.icon, count: counts[s.id] }))
    ];

    $('#stage-strip').innerHTML = items.map(it => `
      <button type="button"
        class="stage-stat-btn st-${esc(it.id)} ${state.stageFilter === it.id ? 'is-active' : ''}"
        data-stage-filter="${esc(it.id)}">
        <div class="stage-stat-top">
          <span class="stage-stat-icon" aria-hidden="true">${it.icon}</span>
          <span class="stage-stat-num num">${it.count}</span>
        </div>
        <span class="stage-stat-label">${esc(it.ad)}</span>
      </button>
    `).join('');
  }

  function renderBooks() {
    const list = getFilteredBooks();
    const container = $('#books-container');
    if (list.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div style="font-size:36px;" aria-hidden="true">📒</div>
          <h3>Bu filtreyle eşleşen kitap bulunamadı</h3>
          <p class="book-sub">Arama kutusunu temizleyebilir veya tüm aşamaları görüntüleyebilirsiniz.</p>
          <button type="button" class="btn btn-yellow" id="btn-clear-filters" style="margin-top:10px;">Filtreleri Temizle</button>
        </div>
      `;
      const clr = $('#btn-clear-filters');
      if (clr) clr.addEventListener('click', clearFilters);
      return;
    }

    const isMfb = Boolean(state.user && state.user.isSuperAdmin);
    const effectiveView = isMfb ? state.viewMode : 'table';
    if (effectiveView === 'kanban') renderKanban(container, list);
    else if (effectiveView === 'table') renderTable(container, list);
    else renderCards(container, list);
  }

  function clearFilters() {
    state.stageFilter = 'ALL';
    state.pubFilter = 'ALL';
    state.gradeFilter = 'ALL';
    state.dirFilter = 'ALL';
    state.searchQuery = '';
    $('#search-input').value = '';
    $('#filter-publisher').value = 'ALL';
    $('#filter-grade').value = 'ALL';
    $('#filter-direction').value = 'ALL';
    state.procFilter = 'ALL';
    if ($('#filter-processing')) $('#filter-processing').value = 'ALL';
    renderStageStrip();
    renderBooks();
  }

  function renderMiniSteps(stageId) {
    const cur = (STAGE_MAP[stageId] || STAGES[0]).sira;
    return `<div class="mini-steps" aria-label="Süreç ilerlemesi ${cur}/6">` +
      STAGES.map(s => {
        let cls = 'mini-step-bar';
        if (s.sira < cur) cls += ' is-done';
        else if (s.sira === cur) cls += ` is-current-${stageId}`;
        return `<span class="${cls}" title="${esc(s.ad)}"></span>`;
      }).join('') + `</div>`;
  }

  function renderMiniSlot(ver, dir, bookKod) {
    const isOut = dir === 'BENDEN_YAYINA';
    const label = isOut ? 'MFB → YAYIN' : 'YAYIN → MFB';
    const cls = isOut ? 'slot-out' : 'slot-in';

    if (!ver) {
      return `
        <div class="pdf-mini-slot ${cls} is-empty">
          <div class="slot-dir"><span>${label}</span></div>
          <div class="slot-empty-txt">${isOut ? 'Henüz PDF yok' : 'Editör dönüşü yok'}</div>
        </div>
      `;
    }

    const pgTxt = ver.pageCount ? `${ver.pageCount} s. · ` : '';
    return `
      <div class="pdf-mini-slot ${cls}">
        <div class="slot-dir">
          <span>${label}</span>
          <span class="num">${pgTxt}${formatBytes(ver.fileSize)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:5px;min-width:0;">
          <span class="pdf-red-tag">PDF</span>
          <div class="slot-fname" title="${esc(ver.fileName)}">${esc(ver.fileName)}</div>
        </div>
        <div class="slot-actions">
          <a class="slot-dl-btn" href="${esc(ver.downloadUrl)}" target="_blank" rel="noopener"
             download="${esc(ver.fileName)}" data-dl-log-kod="${esc(bookKod)}" data-dl-log-file="${esc(ver.fileName)}">İndir ↓</a>
          <button type="button" class="slot-dl-btn"
             data-preview-url="${esc(ver.previewUrl)}" data-preview-dl="${esc(ver.downloadUrl)}"
             data-preview-name="${esc(ver.fileName)}" data-preview-kod="${esc(bookKod)}">Bak</button>
        </div>
      </div>
    `;
  }

  function procSourceClass(source) {
    const s = String(source || '').toLowerCase();
    if (s.includes('claude') && s.includes('antigravity')) return 'src-both';
    if (s.includes('antigravity')) return 'src-ag';
    if (s.includes('claude')) return 'src-claude';
    return '';
  }

  function renderMfbProcControl(b, compact = false) {
    if (!state.user || !state.user.isSuperAdmin) return '';
    const active = Boolean(b.islemeAlindi);
    const src = String(b.islemeKaynak || '').trim() || 'Manuel';
    const note = String(b.islemeNot || '').trim();
    const cls = procSourceClass(src);
    if (compact) {
      if (!active) return '';
      return `<div style="margin-top:5px;"><span class="mfb-proc-pill ${cls}" style="font-size:10.5px;padding:2px 8px;" title="${esc(note || 'İşleme alındı')}">⚙ İşleme Alındı · ${esc(src)}</span></div>`;
    }
    if (active) {
      return `
        <div class="mfb-proc-cell">
          <button type="button" class="mfb-proc-toggle is-active ${cls}" data-toggle-proc="${esc(b.id)}"
            title="${esc((note ? note + ' — ' : '') + 'İşleme alındı işaretini kaldırmak için tıklayın')}">
            <span>⚙ İşleme Alındı</span>
            <span class="mfb-proc-src-tag">${esc(src)}</span>
          </button>
          ${note ? `<div class="mfb-proc-note-mini" title="${esc(note)}">${esc(note)}</div>` : ''}
        </div>
      `;
    }
    return `
      <div class="mfb-proc-cell">
        <button type="button" class="mfb-proc-toggle is-idle" data-toggle-proc="${esc(b.id)}"
          title="Tek tıkla İşleme Alındı olarak işaretle (yalnız siz görürsünüz)">+ İşleme Al</button>
      </div>
    `;
  }

  async function saveMfbProcessing(bookId, active, source, note) {
    if (!state.user || !state.user.isSuperAdmin) return;
    const res = await apiCall({
      action: 'setProcessing',
      bookId,
      active: Boolean(active),
      source: active ? (source || 'Manuel') : '',
      note: active ? (note || '') : ''
    });
    const target = state.books.find(x => x.id === bookId);
    if (target) {
      target.islemeAlindi = Boolean(res.islemeAlindi);
      target.islemeKaynak = res.islemeKaynak || '';
      target.islemeNot = res.islemeNot || '';
      target.islemeTarih = res.islemeTarih || '';
    }
    if (state.activeDetail && state.activeDetail.book && state.activeDetail.book.id === bookId) {
      state.activeDetail.book.islemeAlindi = Boolean(res.islemeAlindi);
      state.activeDetail.book.islemeKaynak = res.islemeKaynak || '';
      state.activeDetail.book.islemeNot = res.islemeNot || '';
      state.activeDetail.book.islemeTarih = res.islemeTarih || '';
      renderDrawerDetail();
    }
    populateFilters();
    renderBooks();
    toast(res.islemeAlindi ? `⚙ İşleme Alındı (${res.islemeKaynak || 'Manuel'})` : 'İşleme Alındı işareti kaldırıldı.', 'ok');
  }

  function renderCards(container, list) {
    container.innerHTML = `<div class="books-grid">` + list.map((b, idx) => {
      const st = STAGE_MAP[b.asama] || STAGES[0];
      const stLabel = stageDisplayLabel(b.asama, b.tur_no);
      const turn = turnBannerInfo(b.asama, b.tur_no);
      const pages = (b.latestOut && b.latestOut.pageCount) || b.sayfa_ogrenci || 0;
      const latestSize = b.latestOut ? formatBytes(b.latestOut.fileSize) : '';
      const coverUrl = b.coverThumbUrl || (b.latestOut && b.latestOut.thumbUrl) || (b.latestIn && b.latestIn.thumbUrl) || '';
      const fallbackHtml = `<div class="book-cover-fallback ${pubClass(b.yayinevi)}">
             <span style="font-size:32px;font-weight:700;">${esc(b.kod)}</span>
             <span style="font-size:13px;opacity:0.9;">${esc(b.yayinevi)} · ${esc(b.sinif || '')}. Sınıf</span>
           </div>`;
      const coverHtml = coverUrl
        ? `${fallbackHtml}<img src="${esc(coverUrl)}" referrerpolicy="no-referrer" alt="" loading="${idx < 6 ? 'eager' : 'lazy'}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top center;" onerror="this.remove()">`
        : fallbackHtml;

      return `
        <article class="book-card" data-book-id="${esc(b.id)}">
          <div class="book-cover-banner" data-open-book="${esc(b.id)}">
            ${coverHtml}
            <div class="cover-overlay-top">
              <span class="cover-badge mono">${esc(b.kod)} · ${esc(b.yayinevi)}</span>
              <span class="stage-pill pill-${esc(b.asama)}">${st.icon} ${esc(stLabel)}</span>
            </div>
            <div class="cover-overlay-bottom">
              ${pages ? `<span class="cover-badge num">${pages} sayfa${latestSize ? ' · ' + latestSize : ''}</span>` : '<span></span>'}
              ${b.latestOut ? `<span class="cover-badge num">${formatShortTime(b.latestOut.createdAt)}</span>` : ''}
            </div>
          </div>

          <div class="book-card-inner">
            <div style="cursor:pointer;" data-open-book="${esc(b.id)}">
              <h3 class="book-title">${esc(b.ad)}</h3>
              <p class="book-sub">${esc([b.seri, b.ders, b.sinif ? b.sinif + '. Sınıf' : ''].filter(Boolean).join(' · '))}</p>
            </div>

            ${renderMiniSteps(b.asama)}

            <div class="mfb-proc-card-row">
              <div class="turn-chip ${turn.cls}">${esc(turn.text)}</div>
              ${renderMfbProcControl(b, false)}
            </div>

            <div class="dual-pdf-strip">
              ${renderMiniSlot(b.latestOut, 'BENDEN_YAYINA', b.kod)}
              ${renderMiniSlot(b.latestIn, 'YAYINDAN_BANA', b.kod)}
            </div>

            <div class="book-card-foot">
              <div class="foot-stats num">
                <span>📄 ${b.versionCount} PDF</span>
                <span>💬 ${b.noteCount} not</span>
              </div>
              <button type="button" class="btn btn-sm btn-yellow" data-open-book="${esc(b.id)}">
                PDF Yükle / Detay →
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('') + `</div>`;
  }

  function renderKanban(container, list) {
    const byStage = {};
    STAGES.forEach(s => { byStage[s.id] = []; });
    list.forEach(b => { if (byStage[b.asama]) byStage[b.asama].push(b); });

    container.innerHTML = `<div class="kanban-board">` + STAGES.map(st => {
      const items = byStage[st.id];
      return `
        <div class="kanban-col">
          <div class="kanban-col-head st-${esc(st.id)}">
            <span>${st.icon} ${esc(st.ad)}</span>
            <span class="code-chip num">${items.length}</span>
          </div>
          <div class="kanban-list">
            ${items.length ? items.map(b => `
              <div class="kanban-item" data-open-book="${esc(b.id)}">
                <div class="kanban-item-meta">
                  <span class="mono">${esc(b.kod)}</span>
                  <span>${b.tur_no > 1 && (b.asama === 'CAPRAZ_TASHIH' || b.asama === 'DUZELTME_TURU') ? `Tur ${b.tur_no}` : `${esc(b.yayinevi)} · ${esc(b.sinif || '')}.S`}</span>
                </div>
                <h4>${esc(b.ad)}</h4>
                ${renderMfbProcControl(b, true)}
                <div class="kanban-item-meta num" style="margin-top:6px;">
                  <span>${b.latestOut ? `${b.latestOut.pageCount || b.sayfa_ogrenci} s. · ${formatBytes(b.latestOut.fileSize)}` : '—'}</span>
                  <span>${b.versionCount} PDF</span>
                </div>
              </div>
            `).join('') : '<p class="book-sub" style="text-align:center;margin:20px 0;">Bu aşamada kitap yok</p>'}
          </div>
        </div>
      `;
    }).join('') + `</div>`;
  }

  function renderTablePdfCell(versList, latestVer, bookKod, btnClass) {
    const list = Array.isArray(versList) && versList.length ? versList : (latestVer ? [latestVer] : []);
    if (!list.length) return '<span class="book-sub">Yok</span>';
    const top = list[0];
    const older = list.slice(1);
    const total = list.length;
    return `
      <div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
          <a class="btn btn-sm ${btnClass}" href="${esc(top.downloadUrl)}" target="_blank" rel="noopener" download="${esc(top.fileName)}" data-dl-log-kod="${esc(bookKod)}" data-dl-log-file="${esc(top.fileName)}">↓ ${top.pageCount ? top.pageCount + ' s. · ' : ''}${formatBytes(top.fileSize)}</a>
          <button type="button" class="btn btn-sm" data-preview-url="${esc(top.previewUrl)}" data-preview-dl="${esc(top.downloadUrl)}" data-preview-name="${esc(top.fileName)}" data-preview-kod="${esc(bookKod)}">Bak</button>
          ${fileExtBadgeHtml(top.fileName)}
        </div>
        <div class="table-pdf-fname" title="${esc(top.fileName)}">${esc(top.fileName)}</div>
        ${older.length ? `
          <details class="table-old-vers">
            <summary>📂 +${older.length} eski sürüm ▾</summary>
            <div class="table-old-vers-list">
              ${older.map((ov, idx) => {
                const verNo = total - idx - 1;
                return `
                  <div class="table-old-ver-item">
                    <div class="table-old-ver-meta" title="${esc(ov.fileName)}"><strong>#${verNo}</strong> ${fileExtBadgeHtml(ov.fileName)} ${esc(ov.fileName)}</div>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                      <a class="btn btn-sm btn-blue" style="padding:2px 7px;font-size:11px;" href="${esc(ov.downloadUrl)}" target="_blank" rel="noopener" download="${esc(ov.fileName)}" data-dl-log-kod="${esc(bookKod)}" data-dl-log-file="${esc(ov.fileName)}">↓ ${formatBytes(ov.fileSize)}</a>
                      <button type="button" class="btn btn-sm" style="padding:2px 7px;font-size:11px;" data-preview-url="${esc(ov.previewUrl)}" data-preview-dl="${esc(ov.downloadUrl)}" data-preview-name="${esc(ov.fileName)}" data-preview-kod="${esc(bookKod)}">Bak</button>
                      <span class="book-sub" style="font-size:10px;">${formatDate(ov.createdAt)}</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </details>
        ` : ''}
      </div>
    `;
  }

  function renderTable(container, list) {
    const isMfb = Boolean(state.user && state.user.isSuperAdmin);
    container.innerHTML = `
      <div class="table-wrap">
        <table class="books-table">
          <thead>
            <tr>
              ${isMfb ? '<th>Kod</th>' : ''}
              <th>Kitap</th>
              <th>Aşama / Sıra</th>
              ${isMfb ? '<th>MFB İşlem</th>' : ''}
              <th>MFB → Yayın (Güncel &amp; Eski)</th>
              <th>Yayın → MFB (Tashih · Tüm Dosyalar)</th>
              <th>İşlem</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(b => {
              const st = STAGE_MAP[b.asama] || STAGES[0];
              const stLabel = stageDisplayLabel(b.asama, b.tur_no);
              const turn = turnBannerInfo(b.asama, b.tur_no);
              const outVers = Array.isArray(b.outVersions) && b.outVersions.length
                ? b.outVersions
                : (Array.isArray(b.latestOutList) && b.latestOutList.length ? b.latestOutList : (b.latestOut ? [b.latestOut] : []));
              const inVers = Array.isArray(b.inVersions) && b.inVersions.length
                ? b.inVersions
                : (b.latestIn ? [b.latestIn] : []);
              return `
                <tr>
                  ${isMfb ? `<td><span class="code-chip">${esc(b.kod)}</span></td>` : ''}
                  <td>
                    <strong style="display:block;">${esc(b.ad)}</strong>
                    <span class="book-sub">${esc([b.yayinevi, b.sinif ? b.sinif + '. Sınıf' : '', b.sayfa_ogrenci ? b.sayfa_ogrenci + ' sayfa' : ''].filter(Boolean).join(' · '))}</span>
                  </td>
                  <td>
                    <span class="stage-pill pill-${esc(b.asama)}">${st.icon} ${esc(stLabel)}</span>
                    <div class="book-sub" style="margin-top:3px;">${esc(turn.text)}</div>
                  </td>
                  ${isMfb ? `<td>${renderMfbProcControl(b, false)}</td>` : ''}
                  <td>${renderTablePdfCell(outVers, b.latestOut, b.kod, 'btn-orange')}</td>
                  <td>${renderTablePdfCell(inVers, b.latestIn, b.kod, 'btn-purple')}</td>
                  <td>
                    <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start;">
                      <button type="button" class="btn btn-sm btn-yellow" data-open-book="${esc(b.id)}">Dosya Yükle / Sürümler (${b.versionCount || 0})</button>
                      ${(b.versionCount || 0) > 1 ? `<span class="book-sub" style="font-size:11px;cursor:pointer;text-decoration:underline;" data-open-book="${esc(b.id)}">📂 Tüm sürümler (${b.versionCount} dosya)</span>` : ''}
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // Kitap Detay Çekmecesi & Akıllı 6 Aşama + Çapraz N Döngüsü
  // --------------------------------------------------------------------------
  // Yükleyene Göre Otomatik MFB ↔ Yayın Döngüsü Hesaplayıcı (v1.5)
  // --------------------------------------------------------------------------
  function isMfbUploader(user) {
    if (!user) return false;
    return Boolean(user.isSuperAdmin || String(user.username || '').toLowerCase() === 'mfb');
  }

  function inferMfbFileType(fileName, stage) {
    const up = String(fileName || '').toUpperCase();
    if (stage === 'BASKI_ONAY' || up.includes('BASKI')) return 'BASKI_ONAY';
    if (up.includes('OGRETMEN') || up.includes('ÖĞRETMEN') || up.includes('CEVAPLI') || up.includes('CEVAP')) return 'OGRETMEN';
    return 'OGRENCI';
  }

  function computeAutoUploadPlan(book, user, fileName) {
    const curStage = (book && book.asama) || 'ILK_YAZIM';
    const oldRound = Math.max(1, Number((book && book.tur_no) || 1));
    const mfbSide = isMfbUploader(user);

    if (!mfbSide) {
      // Yayın tarafı (Hasan, Selin, Figen, diğer editörler ve varsayılan Buğra Küçük) → DAİMA Yayın → MFB
      let nextStage = 'AI_TASHIHI';
      let nextRound = 1;
      let pdfType = 'AI_TASHIH';
      if (curStage === 'ILK_YAZIM' || curStage === 'AI_TASHIHI') {
        nextStage = 'AI_TASHIHI';
        nextRound = 1;
        pdfType = 'AI_TASHIH';
      } else if (curStage === 'YAYINA_GONDERILDI') {
        nextStage = 'CAPRAZ_TASHIH';
        nextRound = 1;
        pdfType = 'TASHIH_NOTLU';
      } else if (curStage === 'CAPRAZ_TASHIH') {
        nextStage = 'CAPRAZ_TASHIH';
        nextRound = oldRound;
        pdfType = 'TASHIH_NOTLU';
      } else {
        // DUZELTME_TURU veya BASKI_ONAY sonrası yeni tashih → otomatik Çapraz N+1!
        nextStage = 'CAPRAZ_TASHIH';
        nextRound = oldRound + 1;
        pdfType = 'TASHIH_NOTLU';
      }
      const stLbl = stageDisplayLabel(nextStage, nextRound);
      return {
        direction: 'YAYINDAN_BANA',
        stage: nextStage,
        roundNo: nextRound,
        pdfType,
        dirBadgeClass: 'dir-in',
        dirBadgeText: 'Yayın → MFB',
        summaryText: `Yüklediğiniz dosya otomatik olarak "${stLbl}" aşamasıyla Mustafa Fatih Bal’a iletilir — başka seçim gerekmez.`,
        buttonText: 'Tashihi Gönder ve Kaydet ↑'
      };
    }

    // MFB tarafı (Mustafa Fatih Bal) → DAİMA MFB → Yayın
    let nextStage = curStage;
    let nextRound = oldRound;
    if (curStage === 'ILK_YAZIM') {
      nextStage = 'ILK_YAZIM';
      nextRound = 1;
    } else if (curStage === 'AI_TASHIHI' || curStage === 'YAYINA_GONDERILDI') {
      nextStage = 'YAYINA_GONDERILDI';
      nextRound = 1;
    } else if (curStage === 'CAPRAZ_TASHIH' || curStage === 'DUZELTME_TURU') {
      nextStage = 'DUZELTME_TURU';
      nextRound = oldRound;
    } else if (curStage === 'BASKI_ONAY') {
      nextStage = 'BASKI_ONAY';
      nextRound = oldRound;
    }
    const pdfType = inferMfbFileType(fileName, nextStage);
    const stLbl = stageDisplayLabel(nextStage, nextRound);
    return {
      direction: 'BENDEN_YAYINA',
      stage: nextStage,
      roundNo: nextRound,
      pdfType,
      dirBadgeClass: 'dir-out',
      dirBadgeText: 'MFB → Yayın',
      summaryText: `Yüklediğiniz dosya otomatik olarak "${stLbl}" aşamasıyla Yayına gönderilir — sıra otomatik Yayına geçer.`,
      buttonText: 'Yayına Gönder ve Kaydet ↑'
    };
  }

  function applyUploadAutoMode(book) {
    const isAdmin = Boolean(state.user && state.user.role === 'admin');
    const curBook = book || (state.activeDetail && state.activeDetail.book) || state.books.find(x => x.id === state.activeBookId) || { asama: 'ILK_YAZIM', tur_no: 1 };
    const roundNo = Math.max(1, Number(curBook.tur_no || 1));
    const plan = computeAutoUploadPlan(curBook, state.user, state.selectedFile ? state.selectedFile.name : '');

    // Otomatik akış bilgi bandı
    const badgeEl = $('#upload-auto-badge');
    const textEl = $('#upload-auto-text');
    const bannerEl = $('#upload-auto-banner');
    if (badgeEl) {
      badgeEl.className = `dir-badge ${plan.dirBadgeClass}`;
      badgeEl.textContent = plan.dirBadgeText;
    }
    if (textEl) textEl.textContent = plan.summaryText;
    if (bannerEl) bannerEl.style.background = plan.direction === 'YAYINDAN_BANA' ? '#F3E8FF' : '#FFF7ED';

    const btnStart = $('#btn-start-upload');
    if (btnStart && !state.uploadAbort) btnStart.textContent = plan.buttonText;

    const noteLbl = $('#upload-note-label');
    if (noteLbl) noteLbl.textContent = isAdmin ? 'Sürüm / Düzeltme Notu (isteğe bağlı)' : 'Tashih Notu (isteğe bağlı)';

    // Editörlerde gelişmiş ayar kutusu ve açma düğmesi KESİNLİKLE gizli!
    const advBtn = $('#btn-toggle-upload-adv');
    const advBox = $('#upload-advanced-box');
    if (!isAdmin) {
      if (advBtn) advBtn.hidden = true;
      if (advBox) advBox.hidden = true;
      state.uploadAdvancedOverride = false;
    } else {
      if (advBtn) advBtn.hidden = false;
    }

    // Gizli/gelişmiş seçicileri de otomatik planla senkron tut (admin henüz elle değiştirmediyse)
    const dirSel = $('#upload-direction');
    const stageSel = $('#upload-stage');
    const typeSel = $('#upload-type');
    if (stageSel && !state.uploadAdvancedOverride) {
      stageSel.innerHTML = `
        <option value="ILK_YAZIM">1. İlk Yazım (MFB → Yayın)</option>
        <option value="AI_TASHIHI">2. AI Tashihi (Yayın → MFB)</option>
        <option value="YAYINA_GONDERILDI">3. Yayına Gönderildi (MFB → Yayın)</option>
        <option value="CAPRAZ_TASHIH">4. Çapraz Tashih ${curBook.asama === 'DUZELTME_TURU' ? roundNo + 1 : roundNo} (Yayın → MFB)</option>
        <option value="DUZELTME_TURU">5. Düzeltme Turu ${roundNo} · Son PDF (MFB → Yayın)</option>
        <option value="BASKI_ONAY">6. Baskı Onayı (Yayın)</option>
      `;
    }
    if (!state.uploadAdvancedOverride) {
      if (dirSel) dirSel.value = plan.direction;
      if (stageSel) stageSel.value = plan.stage;
      if (typeSel) typeSel.value = plan.pdfType;
      const upSt = $('#upload-update-stage');
      const repPrev = $('#upload-replace-prev');
      if (upSt) upSt.checked = true;
      if (repPrev) repPrev.checked = true;
    }
  }

  async function openBookDrawer(bookId) {
    state.activeBookId = bookId;
    resetUploadForm();
    $('#drawer-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';

    const isMfb = Boolean(state.user && state.user.isSuperAdmin);
    const quick = state.books.find(x => x.id === bookId);
    if (quick) {
      $('#drawer-book-code').textContent = isMfb ? quick.kod : '';
      $('#drawer-book-code').hidden = !isMfb;
      $('#drawer-book-pub').textContent = quick.yayinevi;
      $('#drawer-book-title').textContent = quick.ad;
    } else {
      $('#drawer-book-code').textContent = '';
      $('#drawer-book-code').hidden = true;
    }
    // Çekmece açılır açılmaz (getBook beklemeden) otomatik akışı ve editör sade modunu uygula
    applyUploadAutoMode(quick);
    $('#drawer-versions').innerHTML = '<p class="book-sub">Sürümler yükleniyor…</p>';
    $('#drawer-notes').innerHTML = '<p class="book-sub">Notlar yükleniyor…</p>';

    try {
      const res = await apiCall({ action: 'getBook', bookId });
      state.activeDetail = res;
      renderDrawerDetail();
    } catch (err) {
      toast(err.message, 'err');
    }
  }

  function closeBookDrawer() {
    if (state.uploadAbort) {
      if (!confirm('Devam eden bir PDF yüklemesi var. İptal edip kapatmak istiyor musunuz?')) return;
      state.uploadAbort();
    }
    $('#drawer-backdrop').hidden = true;
    document.body.style.overflow = '';
    state.activeBookId = null;
    state.activeDetail = null;
  }

  function renderDrawerDetail() {
    const { book, versions, notes } = state.activeDetail;
    const st = STAGE_MAP[book.asama] || STAGES[0];
    const roundNo = Number(book.tur_no || 1);
    const stLabel = stageDisplayLabel(book.asama, roundNo);
    const isAdmin = state.user && state.user.role === 'admin';
    const isMfb = Boolean(state.user && state.user.isSuperAdmin);

    $('#drawer-book-code').textContent = isMfb ? book.kod : '';
    $('#drawer-book-code').hidden = !isMfb;
    $('#drawer-book-pub').textContent = book.yayinevi;
    const pill = $('#drawer-book-stage-pill');
    pill.className = `stage-pill pill-${book.asama}`;
    pill.textContent = `${st.icon} ${stLabel}`;
    $('#drawer-book-title').textContent = book.ad;
    $('#drawer-book-sub').textContent = [
      book.sinif ? `${book.sinif}. Sınıf` : '',
      book.ders,
      book.seri,
      book.sayfa_ogrenci ? `${book.sayfa_ogrenci} sayfa` : ''
    ].filter(Boolean).join(' · ');

    const roundBadge = $('#drawer-round-badge');
    if (book.asama === 'CAPRAZ_TASHIH' || book.asama === 'DUZELTME_TURU' || roundNo > 1) {
      roundBadge.textContent = `Çapraz / Düzeltme Turu #${roundNo}`;
      roundBadge.hidden = false;
    } else {
      roundBadge.hidden = true;
    }

    $('#btn-edit-book').hidden = !isAdmin;

    const procPill = $('#drawer-book-proc-pill');
    if (procPill) {
      if (isMfb && book.islemeAlindi) {
        const src = String(book.islemeKaynak || '').trim() || 'Manuel';
        procPill.className = `mfb-proc-pill ${procSourceClass(src)}`;
        procPill.textContent = `⚙ İşleme Alındı · ${src}`;
        procPill.hidden = false;
      } else {
        procPill.hidden = true;
      }
    }
    const procBox = $('#drawer-mfb-proc-box');
    if (procBox) {
      procBox.hidden = !isMfb;
      procBox.style.display = isMfb ? '' : 'none';
      if (isMfb) {
        $('#mfb-proc-active').checked = Boolean(book.islemeAlindi);
        const srcSel = $('#mfb-proc-source');
        const curSrc = String(book.islemeKaynak || '').trim() || 'Claude';
        const allowed = ['Claude', 'Antigravity', 'Claude + Antigravity', 'Manuel'];
        srcSel.value = allowed.includes(curSrc) ? curSrc : 'Manuel';
        $('#mfb-proc-note').value = String(book.islemeNot || '');
      }
    }

    // 6 adımlı aşama çubuğu (Adminler tıklayıp değiştirebilir; editörlerde otomatik ilerler)
    const stHead = $('#drawer-stage-heading');
    if (stHead) {
      stHead.textContent = isAdmin
        ? 'Yayın Süreci Aşaması (Otomatik ilerler · Değiştirmek için tıklayın)'
        : 'Yayın Süreci Aşaması (Dosya yüklendikçe otomatik ilerler)';
    }
    $('#drawer-pipeline').innerHTML = STAGES.map(s => {
      const isCur = s.id === book.asama;
      const isPassed = s.sira < st.sira;
      const cls = `pipe-btn ${isCur ? `is-current pill-${s.id}` : isPassed ? 'is-passed' : ''}`;
      const label = (s.id === 'CAPRAZ_TASHIH' || s.id === 'DUZELTME_TURU') ? `${s.kisa} ${roundNo}` : s.kisa;
      const clickAttr = isAdmin ? `data-set-stage="${esc(s.id)}"` : 'disabled style="cursor:default;opacity:0.95;"';
      return `
        <button type="button" class="${cls}" ${clickAttr}>
          <span class="pipe-num">${isPassed ? '✓' : s.sira}</span>
          <span>${esc(label)}</span>
        </button>
      `;
    }).join('');

    // Yayın Karar Kutusu: Baskı Onayı Ver (ek tashih için dosya yüklemek yeterli, döngü otomatik ilerler!)
    const decBox = $('#drawer-decision-banner');
    if (book.asama === 'DUZELTME_TURU' || (!isAdmin && book.asama !== 'BASKI_ONAY')) {
      decBox.hidden = false;
      const nextRound = (book.asama === 'DUZELTME_TURU') ? (roundNo + 1) : (book.asama === 'CAPRAZ_TASHIH' ? roundNo + 1 : 1);
      const nextCrossBtn = $('#btn-start-next-cross');
      nextCrossBtn.textContent = `⇄ Çapraz ${nextRound} Başlat`;
      nextCrossBtn.dataset.nextRound = String(nextRound);
      nextCrossBtn.hidden = !isAdmin;
      if (book.asama === 'DUZELTME_TURU') {
        $('#decision-title').textContent = `Düzeltme Turu ${roundNo} Son Dosya Yayında — Yayın Kararı`;
        $('#decision-desc').textContent = `Baskıya uygunsa Baskı Onayı verin; ek tashih gerekiyorsa aşağıdan dosyayı yüklemeniz yeterli (sistem otomatik Çapraz ${nextRound} turuna geçirir).`;
      } else {
        $('#decision-title').textContent = 'Baskı Onayı Hazır mı?';
        $('#decision-desc').textContent = 'Kitap baskıya hazırsa Baskı Onayı verebilirsiniz; tashih göndermek için aşağıdan dosya yüklemeniz yeterlidir.';
      }
      $('#btn-give-baski-onay').hidden = isAdmin && book.asama !== 'DUZELTME_TURU';
    } else {
      decBox.hidden = true;
    }

    // Yükleyene ve kitabın mevcut aşamasına göre otomatik yön/aşama planını uygula
    applyUploadAutoMode(book);

    // Çift yönlü en son PDF kutuları
    const latestOut = versions.find(v => v.direction === 'BENDEN_YAYINA');
    const latestIn = versions.find(v => v.direction === 'YAYINDAN_BANA');
    $('#drawer-latest-out').innerHTML = renderLatestBoxContent(latestOut, book.kod, 'Benden Yayına henüz dosya yüklenmedi.');
    $('#drawer-latest-in').innerHTML = renderLatestBoxContent(latestIn, book.kod, 'Yayından Bana henüz tashih dosyası yüklenmedi.');

    // Tüm sürüm geçmişi
    $('#drawer-ver-count').textContent = `${versions.length} dosya`;
    if (versions.length === 0) {
      $('#drawer-versions').innerHTML = '<p class="book-sub" style="margin:6px 0;">Henüz dosya yüklenmemiş. Yukarıdaki alandan 2 GB’a kadar PDF, Excel, Word, HTML veya diğer dosyaları yükleyebilirsiniz.</p>';
    } else {
      const totalVers = versions.length;
      $('#drawer-versions').innerHTML = versions.map((v, idx) => {
        const verNo = totalVers - idx;
        const isOut = v.direction === 'BENDEN_YAYINA';
        const isBaski = v.pdfType === 'BASKI_ONAY' || v.stage === 'BASKI_ONAY';
        const isOwner = Boolean(state.user && ((v.uploaderId && v.uploaderId === state.user.id) || samePersonName(v.uploaderName, state.user.displayName)));
        const canEdit = Boolean(isAdmin);
        const canDel = Boolean(isAdmin || isOwner);
        const stLbl = stageDisplayLabel(v.stage, v.roundNo);
        const pgTxt = v.pageCount ? `${v.pageCount} sayfa · ` : '';
        return `
          <div class="version-row ${isBaski ? 'is-baski' : ''}">
            <div class="version-main">
              <div class="version-title-line">
                <span class="code-chip num" style="background:#FEF3C7;">Sürüm #${verNo}</span>
                ${fileExtBadgeHtml(v.fileName)}
                <span class="dir-badge ${isOut ? 'dir-out' : 'dir-in'}" style="font-size:10.5px;padding:2px 8px;">
                  ${isOut ? 'MFB → Yayın' : 'Yayın → MFB'}
                </span>
                <span class="code-chip">${esc(PDF_TYPE_LABELS[v.pdfType] || v.pdfType)}</span>
                <span class="code-chip">${esc(stLbl)}</span>
                ${v.isLatest
                  ? '<span class="stage-pill pill-BASKI_ONAY" style="font-size:10px;padding:1px 7px;">EN GÜNCEL</span>'
                  : '<span class="code-chip" style="font-size:10px;padding:1px 7px;background:#F4F4F5;color:#52525B;">ESKİ SÜRÜM</span>'}
              </div>
              <div class="version-fname">${esc(v.fileName)}</div>
              <div class="version-meta num">
                ${pgTxt}${formatBytes(v.fileSize)} · ${esc(v.uploaderName)} · ${formatDate(v.createdAt)}
              </div>
              ${v.note ? `<div class="version-note">📝 ${esc(v.note)}</div>` : ''}
            </div>
            <div class="version-actions">
              <a class="btn btn-sm btn-blue" href="${esc(v.downloadUrl)}" target="_blank" rel="noopener"
                 download="${esc(v.fileName)}" data-dl-log-kod="${esc(book.kod)}" data-dl-log-file="${esc(v.fileName)}">İndir ↓</a>
              <button type="button" class="btn btn-sm"
                 data-preview-url="${esc(v.previewUrl)}" data-preview-dl="${esc(v.downloadUrl)}"
                 data-preview-name="${esc(v.fileName)}" data-preview-kod="${esc(book.kod)}">Önizle</button>
              ${canEdit ? `<button type="button" class="btn btn-sm btn-yellow" data-edit-ver="${esc(v.id)}">Düzenle</button>` : ''}
              ${canDel ? `<button type="button" class="btn btn-sm btn-danger" data-delete-ver="${esc(v.id)}" data-delete-ver-name="${esc(v.fileName)}">Sil</button>` : ''}
            </div>
          </div>
        `;
      }).join('');
    }

    // Kitap içi notlar
    $('#drawer-note-count').textContent = `${notes.length} not`;
    const notesEl = $('#drawer-notes');
    if (notes.length === 0) {
      notesEl.innerHTML = '<p class="book-sub" style="margin:6px 0;">Henüz not yok. Bu kitaba ait tüm tashih yazışmalarını buraya yazabilirsiniz.</p>';
    } else {
      notesEl.innerHTML = notes.map(n => `
        <div class="chat-bubble ${n.authorRole === 'admin' ? 'from-admin' : 'from-editor'}">
          <div class="chat-head">
            <span>${esc(n.authorName)} (${n.authorRole === 'admin' ? 'Admin' : 'Editör'})</span>
            <span class="num">${formatDate(n.createdAt)}</span>
          </div>
          <p class="chat-msg">${esc(n.message)}</p>
        </div>
      `).join('');
      notesEl.scrollTop = notesEl.scrollHeight;
    }
  }

  function renderLatestBoxContent(v, bookKod, emptyText) {
    if (!v) return `<p class="book-sub" style="margin:4px 0 0;">${esc(emptyText)}</p>`;
    const pgTxt = v.pageCount ? `${v.pageCount} sayfa · ` : '';
    return `
      <div style="display:flex;align-items:center;gap:6px;">
        ${fileExtBadgeHtml(v.fileName)}
        <div style="font-weight:800;font-size:13.5px;word-break:break-word;">${esc(v.fileName)}</div>
      </div>
      <div class="version-meta num">${pgTxt}${formatBytes(v.fileSize)} · ${esc(PDF_TYPE_LABELS[v.pdfType] || v.pdfType)} · ${formatDate(v.createdAt)}</div>
      ${v.note ? `<div class="version-note" style="margin:0;">${esc(v.note)}</div>` : ''}
      <div style="display:flex;gap:8px;margin-top:4px;flex-wrap:wrap;">
        <a class="btn btn-sm btn-blue" href="${esc(v.downloadUrl)}" target="_blank" rel="noopener"
           download="${esc(v.fileName)}" data-dl-log-kod="${esc(bookKod)}" data-dl-log-file="${esc(v.fileName)}">Hemen İndir ↓</a>
        <button type="button" class="btn btn-sm"
           data-preview-url="${esc(v.previewUrl)}" data-preview-dl="${esc(v.downloadUrl)}"
           data-preview-name="${esc(v.fileName)}" data-preview-kod="${esc(bookKod)}">Önizle</button>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 2 GB Parçalı Yükleme Motoru
  // --------------------------------------------------------------------------
  function resetUploadForm() {
    state.selectedFile = null;
    state.uploadAbort = null;
    state.uploadAdvancedOverride = false;
    $('#upload-file-input').value = '';
    $('#dropzone-title').textContent = 'Dosyayı buraya sürükleyin ya da tıklayıp seçin';
    $('#dropzone-sub').textContent = 'PDF, Excel (.xlsx/.xls), Word (.docx/.doc), HTML, görsel, ZIP veya tüm dosyalar · En fazla 2 GB';
    $('#upload-note').value = '';
    $('#btn-start-upload').disabled = true;
    $('#upload-progress-box').hidden = true;
    $('#upload-progress-fill').style.width = '0%';
    const advBox = $('#upload-advanced-box');
    const advBtn = $('#btn-toggle-upload-adv');
    if (advBox) advBox.hidden = true;
    if (advBtn) advBtn.textContent = '⚙ Gelişmiş Ayarlar (isteğe bağlı)';
  }

  function handleFileSelected(file) {
    if (!file) return;
    if (file.size === 0) {
      toast('Boş dosya (0 bayt) yüklenemez.', 'err');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast(`Dosya çok büyük (${formatBytes(file.size)}). Üst sınır 2 GB’dır.`, 'err');
      return;
    }
    const ext = ((String(file.name || '').match(/\.([a-zA-Z0-9]{1,8})$/) || [])[1] || 'DOSYA').toUpperCase();
    state.selectedFile = file;
    $('#dropzone-title').textContent = `Seçilen Dosya: ${file.name}`;
    $('#dropzone-sub').textContent = `Biçim: ${ext} · Boyut: ${formatBytes(file.size)} · Yüklemeye hazır`;
    $('#btn-start-upload').disabled = false;
    if (!state.uploadAdvancedOverride) applyUploadAutoMode();
  }

  async function startChunkedUpload() {
    const file = state.selectedFile;
    const bookId = state.activeBookId;
    if (!file || !bookId) return;

    const isAdmin = Boolean(state.user && state.user.role === 'admin');
    const curBook = (state.activeDetail && state.activeDetail.book) || state.books.find(x => x.id === bookId);
    const plan = computeAutoUploadPlan(curBook, state.user, file.name);
    const useAuto = !isAdmin || !state.uploadAdvancedOverride;

    const direction = useAuto ? plan.direction : $('#upload-direction').value;
    const pdfType = useAuto ? plan.pdfType : $('#upload-type').value;
    const stage = useAuto ? plan.stage : $('#upload-stage').value;
    const roundNo = useAuto ? plan.roundNo : undefined;
    const note = $('#upload-note').value.trim();
    const updateStage = useAuto ? true : $('#upload-update-stage').checked;
    const replacePrevious = useAuto ? true : $('#upload-replace-prev').checked;

    const btn = $('#btn-start-upload');
    const progBox = $('#upload-progress-box');
    const progTitle = $('#upload-progress-title');
    const progFill = $('#upload-progress-fill');
    const progPct = $('#upload-progress-pct');
    const progBytes = $('#upload-progress-bytes');
    const progSpeed = $('#upload-progress-speed');

    btn.disabled = true;
    progBox.hidden = false;
    progTitle.textContent = 'Yükleme oturumu açılıyor…';

    let aborted = false;
    let activeXhr = null;
    state.uploadAbort = () => {
      aborted = true;
      if (activeXhr) { try { activeXhr.abort(); } catch {} }
    };

    try {
      const initRes = await apiCall({
        action: 'initUpload',
        bookId, direction, pdfType, stage, note,
        autoRoute: useAuto,
        fileName: file.name, fileSize: file.size,
        mimeType: file.type || guessMimeType(file.name),
        origin: window.location.origin
      });

      const uploadUrl = initRes.uploadUrl;
      const chunkSize = initRes.chunkSize || DEFAULT_CHUNK;
      const startTime = Date.now();
      let offset = 0;
      let driveFileId = initRes.uploadId;

      while (offset < file.size) {
        if (aborted) throw new Error('Yükleme kullanıcı tarafından iptal edildi.');
        const end = Math.min(offset + chunkSize, file.size);
        const chunk = file.slice(offset, end);
        const totalChunks = Math.ceil(file.size / chunkSize);
        const currentChunkNo = Math.floor(offset / chunkSize) + 1;
        progTitle.textContent = `Yükleniyor: ${file.name} (Parça ${currentChunkNo}/${totalChunks})`;

        const result = await uploadChunkWithRetry({
          uploadUrl, chunk, start: offset, end, total: file.size,
          onXhr: (x) => { activeXhr = x; },
          onProgress: (loaded) => {
            const sent = Math.min(file.size, offset + loaded);
            const pct = (sent / file.size) * 100;
            const sec = Math.max(0.2, (Date.now() - startTime) / 1000);
            const mbps = (sent / (1024 * 1024)) / sec;
            progFill.style.width = pct.toFixed(1) + '%';
            progPct.textContent = `%${pct.toFixed(1)}`;
            progBytes.textContent = `${formatBytes(sent)} / ${formatBytes(file.size)}`;
            progSpeed.textContent = `${mbps.toFixed(1)} MB/sn`;
          },
          isAborted: () => aborted
        });

        if (result.done) {
          if (result.responseJson && result.responseJson.id) driveFileId = result.responseJson.id;
          offset = file.size;
        } else {
          offset = result.nextOffset;
        }
      }

      progTitle.textContent = 'Kayıt ve indirme bağlantısı tamamlanıyor…';
      progFill.style.width = '100%';
      progPct.textContent = '%100';

      await apiCall({
        action: 'completeUpload',
        uploadId: initRes.uploadId, driveFileId, bookId, direction, pdfType, stage, roundNo,
        autoRoute: useAuto,
        updateStage, replacePrevious,
        fileName: initRes.cleanFileName || file.name, fileSize: file.size, note
      });

      state.uploadAbort = null;
      resetUploadForm();
      toast('Dosya yüklendi, aşama güncellendi ve loga işlendi!', 'ok');

      const [detailRes, bootRes] = await Promise.all([
        apiCall({ action: 'getBook', bookId }),
        apiCall({ action: 'bootstrap' })
      ]);
      state.activeDetail = detailRes;
      applyBootstrap(bootRes);
      renderDrawerDetail();
      renderStageStrip();
      renderBooks();
    } catch (err) {
      state.uploadAbort = null;
      btn.disabled = !state.selectedFile;
      progBox.hidden = true;
      toast(err.message || 'Dosya yüklenirken hata oluştu.', 'err');
    }
  }

  function sendSingleChunkXhr({ uploadUrl, chunk, start, end, total, onXhr, onProgress }) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      onXhr(xhr);
      xhr.open('PUT', uploadUrl, true);
      xhr.setRequestHeader('Content-Range', `bytes ${start}-${end - 1}/${total}`);
      xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) onProgress(ev.loaded); };
      xhr.onload = () => {
        if (xhr.status === 200 || xhr.status === 201) {
          let json = null;
          try { json = JSON.parse(xhr.responseText || '{}'); } catch {}
          return resolve({ done: true, responseJson: json, nextOffset: total });
        }
        if (xhr.status === 308) {
          let nextOffset = end;
          try {
            const r = xhr.getResponseHeader('Range');
            if (r && r.includes('-')) {
              const last = parseInt(r.split('-')[1], 10);
              if (!isNaN(last)) nextOffset = last + 1;
            }
          } catch {}
          return resolve({ done: false, nextOffset });
        }
        reject(new Error(`Parça yükleme hatası (HTTP ${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Ağ bağlantısı kesildi.'));
      xhr.onabort = () => reject(new Error('Yükleme iptal edildi.'));
      xhr.send(chunk);
    });
  }

  function queryResumeOffset(uploadUrl, total) {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', uploadUrl, true);
      xhr.setRequestHeader('Content-Range', `bytes */${total}`);
      xhr.onload = () => {
        if (xhr.status === 308) {
          try {
            const r = xhr.getResponseHeader('Range');
            if (r && r.includes('-')) {
              const last = parseInt(r.split('-')[1], 10);
              if (!isNaN(last)) return resolve(last + 1);
            }
          } catch {}
        }
        resolve(null);
      };
      xhr.onerror = () => resolve(null);
      xhr.send();
    });
  }

  async function uploadChunkWithRetry(opts) {
    for (let attempt = 1; attempt <= 4; attempt++) {
      if (opts.isAborted()) throw new Error('Yükleme iptal edildi.');
      try {
        return await sendSingleChunkXhr(opts);
      } catch (err) {
        if (opts.isAborted() || attempt === 4) throw err;
        await new Promise(r => setTimeout(r, attempt * 1500));
        const resumed = await queryResumeOffset(opts.uploadUrl, opts.total);
        if (resumed !== null && resumed >= opts.end) return { done: false, nextOffset: resumed };
      }
    }
  }

  // --------------------------------------------------------------------------
  // YALNIZCA MFB: Log Kayıtları Görüntüleme & Düzenleme
  // --------------------------------------------------------------------------
  async function openLogsModal() {
    if (!state.user || !state.user.isSuperAdmin) {
      toast('Log kayıtlarına yalnızca Mustafa Fatih Bal (mfb) erişebilir.', 'err');
      return;
    }
    resetLogForm();
    $('#logs-modal').hidden = false;
    await loadLogs();
  }

  async function loadLogs() {
    try {
      const res = await apiCall({ action: 'listLogs', limit: 600 });
      state.logs = res.logs || [];
      renderLogsTable();
    } catch (err) {
      toast(err.message, 'err');
    }
  }

  function resetLogForm() {
    $('#lf-id').value = '';
    $('#lf-action').value = 'MFB_NOT';
    $('#lf-kod').value = '';
    $('#lf-edit-note').value = '';
    $('#lf-detail').value = '';
    $('#log-form-heading').textContent = 'Manuel Log Kaydı Ekle / Seçili Logu Düzenle';
  }

  function renderLogsTable() {
    const q = ($('#log-search').value || '').trim().toLocaleLowerCase('tr');
    const act = $('#log-action-filter').value;
    const filtered = state.logs.filter(l => {
      if (act !== 'ALL' && l.action !== act) return false;
      if (q) {
        const hay = `${l.username} ${l.displayName} ${l.action} ${l.bookKod} ${l.detail} ${l.editNote}`.toLocaleLowerCase('tr');
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = $('#logs-tbody');
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;">Eşleşen log kaydı bulunamadı.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(l => `
      <tr>
        <td class="num" style="white-space:nowrap;">${formatDate(l.createdAt)}</td>
        <td><strong>${esc(l.displayName)}</strong><br><span class="mono" style="font-size:11px;color:var(--ink-muted);">@${esc(l.username)}</span></td>
        <td><span class="code-chip">${esc(l.action)}</span></td>
        <td>${l.bookKod ? `<span class="code-chip">${esc(l.bookKod)}</span>` : '—'}</td>
        <td>
          <div>${esc(l.detail)}</div>
          ${l.edited ? `<span class="log-edited-tag">Düzenlendi: ${esc(l.editNote)}</span>` : ''}
        </td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-sm" data-edit-log="${esc(l.id)}">Düzenle</button>
          <button type="button" class="btn btn-sm btn-danger" data-del-log="${esc(l.id)}">Sil</button>
        </td>
      </tr>
    `).join('');
  }

  function exportLogsCsv() {
    const header = ['Tarih', 'KullaniciAdi', 'AdSoyad', 'Rol', 'Islem', 'KitapKodu', 'Detay', 'Duzenlendi', 'DuzenlemeNotu'];
    const rows = state.logs.map(l => [
      l.createdAt, l.username, l.displayName, l.role, l.action, l.bookKod, l.detail, l.edited ? 'EVET' : 'HAYIR', l.editNote
    ].map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(','));
    const blob = new Blob(['\uFEFF' + header.join(',') + '\n' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `MFB-KITAP-TAKIP-LOGLAR-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  // --------------------------------------------------------------------------
  // Diğer Modallar
  // --------------------------------------------------------------------------
  function openBookModal(book = null) {
    $('#book-modal-title').textContent = book ? `Kitabı Düzenle · ${book.kod}` : 'Yeni Kitap Ekle';
    $('#bf-id').value = book ? book.id : '';
    $('#bf-kod').value = book ? book.kod : '';
    $('#bf-yayinevi').value = book ? book.yayinevi : 'TNGC';
    $('#bf-ad').value = book ? book.ad : '';
    $('#bf-sinif').value = book ? book.sinif : '';
    $('#bf-ders').value = book ? book.ders : '';
    $('#bf-seri').value = book ? book.seri : '';
    $('#bf-asama').value = book ? book.asama : 'ILK_YAZIM';
    $('#bf-s-ogr').value = book ? (book.sayfa_ogrenci || 0) : 0;
    $('#bf-s-ogt').value = book ? (book.sayfa_ogretmen || 0) : 0;
    $('#bf-not').value = book ? (book.durum_notu || '') : '';
    $('#btn-archive-book').hidden = !book;
    $('#book-modal').hidden = false;
    $('#bf-kod').focus();
  }

  function renderEditorsList() {
    $('#users-list').innerHTML = state.editors.map(u => `
      <div class="version-row">
        <div class="version-main">
          <div class="version-title-line">
            <span class="role-tag" style="background:${u.role === 'admin' ? 'var(--orange)' : 'var(--purple)'};">${u.isSuperAdmin ? 'SÜPER ADMİN' : (u.role === 'admin' ? 'ADMİN' : 'EDİTÖR')}</span>
            <strong>${esc(u.displayName)}</strong>
            <span class="code-chip">${esc(u.username)}</span>
            ${u.active ? '' : '<span class="code-chip" style="background:var(--red-soft);">PASİF</span>'}
          </div>
          <div class="version-meta">${esc(u.publisherLabel || 'Tüm kitaplara erişim açık')}</div>
        </div>
        <div class="version-actions">
          ${(!u.isSuperAdmin || (state.user && state.user.isSuperAdmin)) ? `<button type="button" class="btn btn-sm" data-edit-user="${esc(u.id)}">Düzenle</button>` : ''}
          ${(u.id !== state.user.id && !u.isSuperAdmin) ? `<button type="button" class="btn btn-sm btn-danger" data-del-user="${esc(u.id)}">Sil</button>` : ''}
        </div>
      </div>
    `).join('');
  }

  function resetUserForm() {
    $('#uf-id').value = '';
    $('#uf-username').value = '';
    $('#uf-name').value = '';
    $('#uf-label').value = '';
    $('#uf-pass').value = '';
    $('#uf-role').value = 'editor';
    $('#uf-active').checked = true;
  }

  function openPreviewModal(url, dlUrl, name, bookKod) {
    $('#preview-modal-title').textContent = name || 'PDF Önizleme';
    $('#preview-dl-btn').href = dlUrl || url;
    $('#preview-dl-btn').download = name || 'kitap.pdf';
    $('#preview-dl-btn').dataset.dlLogKod = bookKod || '';
    $('#preview-dl-btn').dataset.dlLogFile = name || '';
    $('#preview-iframe').src = url;
    $('#preview-modal').hidden = false;
    fireDownloadLog(bookKod, name, 'ONIZLE');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    if (id === 'preview-modal') $('#preview-iframe').src = 'about:blank';
  }

  async function ensureSetupFilesLoaded() {
    if (state.setupFilesCache) return state.setupFilesCache;
    if (!isLocalServer()) throw new Error('Kurulum dosyaları proje klasöründeki google-apps-script/Code.gs içindedir.');
    const resp = await fetch('/api/setup-files');
    const data = await resp.json();
    if (!data.ok) throw new Error('Kurulum dosyaları okunamadı.');
    state.setupFilesCache = data;
    return data;
  }

  // --------------------------------------------------------------------------
  // Olay Dinleyicileri
  // --------------------------------------------------------------------------
  function bindEvents() {
    $$('.role-card-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const role = btn.dataset.role;
        state.loginRole = role;
        $$('.role-card-btn').forEach(b => {
          const active = b.dataset.role === role;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        const submitBtn = $('#login-submit-btn');
        if (role === 'admin') {
          submitBtn.className = 'btn btn-orange login-submit';
          submitBtn.textContent = 'Admin Olarak Giriş Yap →';
          $('#login-username').placeholder = 'mfb veya bugra';
        } else {
          submitBtn.className = 'btn btn-purple login-submit';
          submitBtn.textContent = 'Yayın Editörü Olarak Giriş Yap →';
          $('#login-username').placeholder = 'hasan, selin veya figen';
        }
      });
    });

    // Hızlı giriş doldurma butonları (yerel test)
    $$('[data-qfill]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [role, user, pass] = btn.dataset.qfill.split(':');
        document.querySelector(`.role-card-btn[data-role="${role}"]`).click();
        $('#login-username').value = user;
        $('#login-password').value = pass;
      });
    });

    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = $('#login-error');
      errEl.hidden = true;
      const submitBtn = $('#login-submit-btn');
      submitBtn.disabled = true;
      try {
        const loginRes = await apiCall({
          action: 'login', token: '',
          username: $('#login-username').value.trim(),
          password: $('#login-password').value,
          expectedRole: state.loginRole
        });
        state.token = loginRes.token;
        state.user = loginRes.user || null;
        sessionStorage.setItem(LS_TOKEN, state.token);
        if (state.user) sessionStorage.setItem(LS_USER, JSON.stringify(state.user));
        const boot = await apiCall({ action: 'bootstrap' });
        applyBootstrap(boot);
        $('#login-password').value = '';
        showDashboard();
        toast(`Hoş geldiniz, ${state.user.displayName}!`, 'ok');
      } catch (err) {
        errEl.textContent = err.message;
        errEl.hidden = false;
      } finally {
        submitBtn.disabled = false;
      }
    });

    $('#btn-logout').addEventListener('click', () => {
      clearSession();
      showLogin();
      toast('Oturum kapatıldı.', 'info');
    });

    $('#stage-strip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-stage-filter]');
      if (!btn) return;
      state.stageFilter = btn.dataset.stageFilter;
      renderStageStrip();
      renderBooks();
    });

    $('#search-input').addEventListener('input', (e) => { state.searchQuery = e.target.value; renderBooks(); });
    $('#filter-publisher').addEventListener('change', (e) => { state.pubFilter = e.target.value; renderBooks(); });
    $('#filter-grade').addEventListener('change', (e) => { state.gradeFilter = e.target.value; renderBooks(); });
    $('#filter-direction').addEventListener('change', (e) => { state.dirFilter = e.target.value; renderBooks(); });
    const procFilterEl = $('#filter-processing');
    if (procFilterEl) {
      procFilterEl.addEventListener('change', (e) => {
        if (!state.user || !state.user.isSuperAdmin) return;
        state.procFilter = e.target.value;
        renderBooks();
      });
    }
    const saveProcBtn = $('#btn-save-mfb-proc');
    if (saveProcBtn) {
      saveProcBtn.addEventListener('click', async () => {
        if (!state.activeBookId || !state.user || !state.user.isSuperAdmin) return;
        saveProcBtn.disabled = true;
        try {
          await saveMfbProcessing(
            state.activeBookId,
            $('#mfb-proc-active').checked,
            $('#mfb-proc-source').value,
            $('#mfb-proc-note').value.trim()
          );
        } catch (err) {
          toast(err.message, 'err');
        } finally {
          saveProcBtn.disabled = false;
        }
      });
    }

    $$('.view-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        if (!state.user || !state.user.isSuperAdmin) return;
        state.viewMode = tab.dataset.view;
        $$('.view-tab').forEach(t => {
          const active = t.dataset.view === state.viewMode;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        renderBooks();
      });
    });

    $('#btn-refresh').addEventListener('click', () => refreshBootstrap(false));

    // Yayın Karar Butonları: Baskı Onayı Ver & Çapraz N+1 Başlat
    $('#btn-give-baski-onay').addEventListener('click', async () => {
      if (!state.activeBookId) return;
      if (!confirm('Bu kitap için YAYIN BASKI ONAYI vermek istediğinize emin misiniz?')) return;
      try {
        await apiCall({
          action: 'updateStage',
          bookId: state.activeBookId,
          stage: 'BASKI_ONAY',
          note: `${state.user.displayName} tarafından Baskı Onayı verildi.`
        });
        const [d, b] = await Promise.all([
          apiCall({ action: 'getBook', bookId: state.activeBookId }),
          apiCall({ action: 'bootstrap' })
        ]);
        state.activeDetail = d;
        applyBootstrap(b);
        renderDrawerDetail();
        renderStageStrip();
        renderBooks();
        toast('✓ Baskı Onayı verildi!', 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    $('#btn-start-next-cross').addEventListener('click', async (e) => {
      if (!state.activeBookId) return;
      const nextRound = parseInt(e.currentTarget.dataset.nextRound || '2', 10);
      try {
        await apiCall({
          action: 'updateStage',
          bookId: state.activeBookId,
          stage: 'CAPRAZ_TASHIH',
          roundNo: nextRound,
          note: `Yeni Çapraz Tashih ${nextRound} turu açıldı (${state.user.displayName}).`
        });
        const [d, b] = await Promise.all([
          apiCall({ action: 'getBook', bookId: state.activeBookId }),
          apiCall({ action: 'bootstrap' })
        ]);
        state.activeDetail = d;
        applyBootstrap(b);
        renderDrawerDetail();
        renderStageStrip();
        renderBooks();
        toast(`Çapraz Tashih ${nextRound} açıldı! Şimdi tashih PDF’ini yükleyebilirsiniz.`, 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    // Global Delegation
    document.addEventListener('click', async (e) => {
      // İndirme loglama
      const dlLink = e.target.closest('a[data-dl-log-file]');
      if (dlLink) {
        fireDownloadLog(dlLink.dataset.dlLogKod, dlLink.dataset.dlLogFile, 'INDIR');
      }

      const prevBtn = e.target.closest('[data-preview-url]');
      if (prevBtn) {
        e.stopPropagation();
        openPreviewModal(prevBtn.dataset.previewUrl, prevBtn.dataset.previewDl, prevBtn.dataset.previewName, prevBtn.dataset.previewKod);
        return;
      }

      const procToggle = e.target.closest('[data-toggle-proc]');
      if (procToggle) {
        e.stopPropagation();
        if (!state.user || !state.user.isSuperAdmin) return;
        const bid = procToggle.dataset.toggleProc;
        const cur = state.books.find(x => x.id === bid);
        if (!cur) return;
        procToggle.disabled = true;
        try {
          const nextActive = !Boolean(cur.islemeAlindi);
          await saveMfbProcessing(bid, nextActive, nextActive ? (cur.islemeKaynak || 'Manuel') : '', nextActive ? (cur.islemeNot || '') : '');
        } catch (err) {
          toast(err.message, 'err');
        } finally {
          procToggle.disabled = false;
        }
        return;
      }

      const openTarget = e.target.closest('[data-open-book]');
      if (openTarget && !e.target.closest('a')) {
        openBookDrawer(openTarget.dataset.openBook);
        return;
      }

      const stageBtn = e.target.closest('[data-set-stage]');
      if (stageBtn && state.activeBookId) {
        const nextStage = stageBtn.dataset.setStage;
        const curBook = state.activeDetail && state.activeDetail.book;
        if (curBook && curBook.asama === nextStage) return;
        try {
          await apiCall({ action: 'updateStage', bookId: state.activeBookId, stage: nextStage });
          const [d, b] = await Promise.all([
            apiCall({ action: 'getBook', bookId: state.activeBookId }),
            apiCall({ action: 'bootstrap' })
          ]);
          state.activeDetail = d;
          applyBootstrap(b);
          renderDrawerDetail();
          renderStageStrip();
          renderBooks();
          toast(`Aşama güncellendi: ${stageDisplayLabel(nextStage, d.book.tur_no)}`, 'ok');
        } catch (err) {
          toast(err.message, 'err');
        }
        return;
      }

      const editVerBtn = e.target.closest('[data-edit-ver]');
      if (editVerBtn && state.activeBookId && state.activeDetail && state.user && state.user.role === 'admin') {
        const ver = (state.activeDetail.versions || []).find(v => v.id === editVerBtn.dataset.editVer);
        if (ver) {
          $('#vf-id').value = ver.id;
          $('#vf-filename').value = ver.fileName || '';
          $('#vf-direction').value = ver.direction || 'BENDEN_YAYINA';
          $('#vf-type').value = ver.pdfType || 'OGRENCI';
          $('#vf-stage').value = ver.stage || 'ILK_YAZIM';
          $('#vf-note').value = ver.note || '';
          $('#modal-version-edit').hidden = false;
          $('#vf-filename').focus();
        }
        return;
      }

      const delVerBtn = e.target.closest('[data-delete-ver]');
      if (delVerBtn && state.activeBookId) {
        const fname = delVerBtn.dataset.deleteVerName || 'Bu PDF';
        if (!confirm(`"${fname}" sürümünü silmek istediğinize emin misiniz?`)) return;
        try {
          await apiCall({
            action: 'deleteVersion',
            versionId: delVerBtn.dataset.deleteVer,
            trashDriveFile: true
          });
          const [d, b] = await Promise.all([
            apiCall({ action: 'getBook', bookId: state.activeBookId }),
            apiCall({ action: 'bootstrap' })
          ]);
          state.activeDetail = d;
          applyBootstrap(b);
          renderDrawerDetail();
          renderBooks();
          toast('PDF sürümü silindi.', 'info');
        } catch (err) {
          toast(err.message, 'err');
        }
        return;
      }

      const closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) { closeModal(closeModalBtn.dataset.closeModal); return; }

      const editUserBtn = e.target.closest('[data-edit-user]');
      if (editUserBtn) {
        const u = state.editors.find(x => x.id === editUserBtn.dataset.editUser);
        if (u) {
          $('#uf-id').value = u.id;
          $('#uf-username').value = u.username;
          $('#uf-name').value = u.displayName;
          $('#uf-label').value = u.publisherLabel || '';
          $('#uf-pass').value = '';
          $('#uf-role').value = u.role;
          $('#uf-active').checked = u.active;
          $('#uf-username').focus();
        }
        return;
      }

      const delUserBtn = e.target.closest('[data-del-user]');
      if (delUserBtn) {
        if (!confirm('Bu hesabı silmek istediğinize emin misiniz?')) return;
        try {
          await apiCall({ action: 'deleteUser', userId: delUserBtn.dataset.delUser });
          const res = await apiCall({ action: 'listUsers' });
          state.editors = res.users || [];
          renderEditorsList();
          toast('Kullanıcı hesabı silindi.', 'info');
        } catch (err) {
          toast(err.message, 'err');
        }
        return;
      }

      // MFB Log düzenle / sil
      const editLogBtn = e.target.closest('[data-edit-log]');
      if (editLogBtn) {
        const l = state.logs.find(x => x.id === editLogBtn.dataset.editLog);
        if (l) {
          $('#lf-id').value = l.id;
          $('#lf-action').value = l.action;
          $('#lf-kod').value = l.bookKod || '';
          $('#lf-detail').value = l.detail || '';
          $('#lf-edit-note').value = l.editNote || '';
          $('#log-form-heading').textContent = `Log Kaydını Düzenle (${formatDate(l.createdAt)})`;
          $('#lf-detail').focus();
        }
        return;
      }

      const delLogBtn = e.target.closest('[data-del-log]');
      if (delLogBtn) {
        if (!confirm('Bu log kaydını silmek istediğinize emin misiniz?')) return;
        try {
          await apiCall({ action: 'deleteLog', logId: delLogBtn.dataset.delLog });
          await loadLogs();
          toast('Log kaydı silindi.', 'info');
        } catch (err) {
          toast(err.message, 'err');
        }
      }
    });

    // Çekmece
    $('#btn-close-drawer').addEventListener('click', closeBookDrawer);
    $('#drawer-backdrop').addEventListener('click', (e) => { if (e.target.id === 'drawer-backdrop') closeBookDrawer(); });

    // 2 GB Sürükle-bırak
    const dz = $('#upload-dropzone');
    const fi = $('#upload-file-input');
    dz.addEventListener('click', () => fi.click());
    dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fi.click(); } });
    fi.addEventListener('change', (e) => handleFileSelected(e.target.files[0]));
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('is-dragover'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('is-dragover'); }));
    dz.addEventListener('drop', (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFileSelected(f);
    });
    $('#btn-start-upload').addEventListener('click', startChunkedUpload);
    $('#btn-cancel-upload').addEventListener('click', () => { if (state.uploadAbort) state.uploadAbort(); });
    const advBtn = $('#btn-toggle-upload-adv');
    if (advBtn) {
      advBtn.addEventListener('click', () => {
        if (!state.user || state.user.role !== 'admin') return;
        const box = $('#upload-advanced-box');
        if (!box) return;
        box.hidden = !box.hidden;
        advBtn.textContent = box.hidden ? '⚙ Gelişmiş Ayarlar (isteğe bağlı)' : '▲ Gelişmiş Ayarları Gizle';
      });
    }
    ['#upload-direction', '#upload-type', '#upload-stage', '#upload-update-stage', '#upload-replace-prev'].forEach(sel => {
      const el = $(sel);
      if (el) el.addEventListener('change', () => {
        if (state.user && state.user.role === 'admin') state.uploadAdvancedOverride = true;
      });
    });

    // Kitap içi not
    $('#note-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('#note-input');
      const msg = input.value.trim();
      if (!msg || !state.activeBookId) return;
      try {
        await apiCall({ action: 'addNote', bookId: state.activeBookId, message: msg });
        input.value = '';
        state.activeDetail = await apiCall({ action: 'getBook', bookId: state.activeBookId });
        renderDrawerDetail();
        refreshBootstrap(true);
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    // Admin: Kitap Ekle / Düzenle
    $('#btn-new-book').addEventListener('click', () => openBookModal(null));
    $('#btn-edit-book').addEventListener('click', () => {
      if (state.activeDetail && state.activeDetail.book) openBookModal(state.activeDetail.book);
    });

    $('#book-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const book = {
        id: $('#bf-id').value || undefined,
        kod: $('#bf-kod').value.trim().toUpperCase(),
        yayinevi: $('#bf-yayinevi').value.trim().toUpperCase(),
        ad: $('#bf-ad').value.trim(),
        sinif: $('#bf-sinif').value.trim(),
        ders: $('#bf-ders').value.trim(),
        seri: $('#bf-seri').value.trim(),
        asama: $('#bf-asama').value,
        sayfa_ogrenci: parseInt($('#bf-s-ogr').value, 10) || 0,
        sayfa_ogretmen: parseInt($('#bf-s-ogt').value, 10) || 0,
        durum_notu: $('#bf-not').value.trim()
      };
      try {
        await apiCall({ action: 'saveBook', book });
        closeModal('book-modal');
        await refreshBootstrap(true);
        if (state.activeBookId && book.id === state.activeBookId) {
          state.activeDetail = await apiCall({ action: 'getBook', bookId: state.activeBookId });
          renderDrawerDetail();
        }
        toast(`Kitap kaydedildi: ${book.kod}`, 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    $('#btn-archive-book').addEventListener('click', async () => {
      const id = $('#bf-id').value;
      if (!id || !confirm('Bu kitabı aktif listeden arşivlemek istiyor musunuz?')) return;
      try {
        await apiCall({ action: 'deleteBook', bookId: id, archiveOnly: true });
        closeModal('book-modal');
        closeBookDrawer();
        await refreshBootstrap(true);
        toast('Kitap arşivlendi.', 'info');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    // Admin: Editörler
    $('#btn-editors-modal').addEventListener('click', async () => {
      resetUserForm();
      try {
        const res = await apiCall({ action: 'listUsers' });
        state.editors = res.users || [];
        renderEditorsList();
        $('#editors-modal').hidden = false;
      } catch (err) {
        toast(err.message, 'err');
      }
    });
    $('#btn-user-reset').addEventListener('click', resetUserForm);
    $('#user-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiCall({
          action: 'saveUser',
          userData: {
            id: $('#uf-id').value || undefined,
            username: $('#uf-username').value.trim().toLowerCase(),
            displayName: $('#uf-name').value.trim(),
            publisherLabel: $('#uf-label').value.trim(),
            password: $('#uf-pass').value,
            role: $('#uf-role').value,
            active: $('#uf-active').checked
          }
        });
        resetUserForm();
        const res = await apiCall({ action: 'listUsers' });
        state.editors = res.users || [];
        renderEditorsList();
        toast('Hesap kaydedildi!', 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    $('#btn-sync-sonpdf').addEventListener('click', async () => {
      try {
        const res = await apiCall({ action: 'syncSonPdfler' });
        await refreshBootstrap(true);
        toast(`Grup PDF’leri tarandı: ${res.linked} yeni PDF bağlandı (${res.skipped} zaten kayıtlı).`, 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    // MFB: Log Modalı
    $('#btn-logs-modal').addEventListener('click', openLogsModal);
    $('#btn-refresh-logs').addEventListener('click', loadLogs);
    $('#log-search').addEventListener('input', renderLogsTable);
    $('#log-action-filter').addEventListener('change', renderLogsTable);
    $('#btn-log-reset').addEventListener('click', resetLogForm);
    $('#btn-export-logs-csv').addEventListener('click', exportLogsCsv);
    $('#log-edit-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiCall({
          action: 'saveLog',
          logData: {
            id: $('#lf-id').value || undefined,
            action: $('#lf-action').value.trim().toUpperCase(),
            bookKod: $('#lf-kod').value.trim().toUpperCase(),
            detail: $('#lf-detail').value.trim(),
            editNote: $('#lf-edit-note').value.trim()
          }
        });
        resetLogForm();
        await loadLogs();
        toast('Log kaydı kaydedildi.', 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    // Şifre değiştir
    $('#btn-password-open').addEventListener('click', () => {
      $('#pf-cur').value = '';
      $('#pf-new').value = '';
      $('#password-modal').hidden = false;
      $('#pf-cur').focus();
    });
    $('#password-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiCall({ action: 'changePassword', currentPassword: $('#pf-cur').value, newPassword: $('#pf-new').value });
        closeModal('password-modal');
        toast('Şifreniz güncellendi!', 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    // Google Drive Kurulum Modalı
    $('#btn-drive-setup').addEventListener('click', () => {
      $('#gas-url-input').value = localStorage.getItem(LS_GAS_URL) || CFG.GOOGLE_APPS_SCRIPT_URL || '';
      $('#gas-test-status').textContent = state.mode === 'google_drive'
        ? '✓ Şu anda Google Drive 7/24 bulut deposuna bağlısınız.'
        : 'Şu anda yerel test sunucusu çalışıyor. 7/24 bulut için Apps Script URL’sini girin.';
      $('#drive-modal').hidden = false;
    });

    $('#btn-save-gas-url').addEventListener('click', async () => {
      const url = $('#gas-url-input').value.trim();
      if (!url.startsWith('https://script.google.com/')) {
        $('#gas-test-status').textContent = 'Lütfen geçerli bir https://script.google.com/macros/s/.../exec adresi girin.';
        return;
      }
      $('#gas-test-status').textContent = 'Google Drive bağlantısı test ediliyor…';
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'ping' }),
          redirect: 'follow'
        });
        const data = await resp.json();
        if (!data.ok) throw new Error(data.error || 'Yanıt geçersiz');
        localStorage.setItem(LS_GAS_URL, url);
        clearSession();
        closeModal('drive-modal');
        await checkConnection();
        showLogin();
        toast('Google Drive 7/24 köprüsü bağlandı!', 'ok');
      } catch (err) {
        $('#gas-test-status').textContent = 'Bağlantı başarısız: ' + err.message;
      }
    });

    $('#btn-clear-gas-url').addEventListener('click', async () => {
      localStorage.removeItem(LS_GAS_URL);
      clearSession();
      closeModal('drive-modal');
      await checkConnection();
      showLogin();
      toast('Yerel sunucu moduna dönüldü.', 'info');
    });

    $('#btn-copy-codegs').addEventListener('click', async () => {
      try {
        const files = await ensureSetupFilesLoaded();
        await navigator.clipboard.writeText(files.codeGs);
        toast('Code.gs (v1.3 — Eski/Yeni PDF + Ad Değiştir/Düzenle + Yetkili Silme) panoya kopyalandı!', 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    $('#btn-copy-manifest').addEventListener('click', async () => {
      try {
        const files = await ensureSetupFilesLoaded();
        await navigator.clipboard.writeText(files.manifest);
        toast('appsscript.json panoya kopyalandı!', 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });

    $('#version-edit-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const versionId = $('#vf-id').value;
      const fileName = $('#vf-filename').value.trim();
      if (!versionId || !fileName) {
        toast('PDF dosya adı boş olamaz.', 'err');
        return;
      }
      const btn = $('#btn-save-version-edit');
      btn.disabled = true;
      try {
        await apiCall({
          action: 'updateVersion',
          versionId,
          fileName,
          direction: $('#vf-direction').value,
          pdfType: $('#vf-type').value,
          stage: $('#vf-stage').value,
          note: $('#vf-note').value.trim()
        });
        closeModal('modal-version-edit');
        if (state.activeBookId) {
          const [d, b] = await Promise.all([
            apiCall({ action: 'getBook', bookId: state.activeBookId }),
            apiCall({ action: 'bootstrap' })
          ]);
          state.activeDetail = d;
          applyBootstrap(b);
          renderDrawerDetail();
          renderBooks();
        }
        toast('PDF sürümü güncellendi.', 'ok');
      } catch (err) {
        const msg = String(err.message || err);
        if (msg.includes('Bilinmeyen işlem: updateVersion')) {
          toast('PDF düzenleme/ad değiştirme için Google Apps Script kodunu v1.3 ile yenileyin (aynı bağlantı kalır).', 'err');
        } else {
          toast(msg, 'err');
        }
      } finally {
        btn.disabled = false;
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      for (const id of ['modal-version-edit', 'preview-modal', 'logs-modal', 'drive-modal', 'editors-modal', 'book-modal', 'password-modal']) {
        const m = document.getElementById(id);
        if (m && !m.hidden) { closeModal(id); return; }
      }
      if (!$('#drawer-backdrop').hidden) closeBookDrawer();
    });
  }

  initApp();
})();
