/**
 * ============================================================================
 * TIKTOKBRIDGE.JS — JEMBATAN WEBSOCKET TIKTOK LIVE & PANEL SIMULATOR ANDROID
 * Mendukung 4 mode sumber:
 * 1. SIMULATOR        (Offline luring dengan kasus ekstrem & form komentar bebas)
 * 2. EULERSTREAM_WS   (wss://ws.eulerstream.com dengan uniqueId + jwtKey/apiKey)
 * 3. TIKTOOL_WS       (wss://api.tik.tools?uniqueId=...&apiKey=...)
 * 4. CUSTOM_RELAY_WS  (WebSocket relay lokal Node.js / PC / custom server)
 * ============================================================================
 */

const SESSION_CREDS_KEY = 'warung_madura_ws_creds_v1';

/**
 * Daftar kode penutupan resmi EulerStream WebSocket beserta deskripsi & kebijakan reconnect.
 */
const EULERSTREAM_CLOSE_CODES = {
  4005: { label: 'Siaran LIVE telah berakhir (4005)', allowReconnect: true },
  4006: { label: 'Koneksi idle timeout (4006)', allowReconnect: true },
  4401: { label: 'Autentikasi gagal — periksa JWT / API Key (4401)', allowReconnect: false },
  4403: { label: 'Cakupan JWT tidak cocok / akses ditolak (4403)', allowReconnect: false },
  4404: { label: 'Akun target belum memulai siaran LIVE (4404)', allowReconnect: false },
  4429: { label: 'Terlalu banyak koneksi / rate limit (4429)', allowReconnect: true },
};

/**
 * Membersihkan awalan '@' dan spasi pada username TikTok.
 */
function sanitizeUniqueId(rawUsername) {
  return String(rawUsername || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/\s+/g, '');
}

/**
 * Menyimpan kredensial sementara di sessionStorage (memori sesi tab, hilang saat tab ditutup).
 * Tidak pernah menyimpan kunci rahasia secara permanen atau di kode sumber.
 */
function loadSessionCredentials() {
  try {
    const raw = sessionStorage.getItem(SESSION_CREDS_KEY);
    if (!raw) return { mode: 'SIMULATOR', uniqueId: '', authType: 'jwtKey', authKey: '', customUrl: 'ws://localhost:21213/' };
    const parsed = JSON.parse(raw);
    return {
      mode: parsed.mode || 'SIMULATOR',
      uniqueId: parsed.uniqueId || '',
      authType: parsed.authType === 'apiKey' ? 'apiKey' : 'jwtKey',
      authKey: parsed.authKey || '',
      customUrl: parsed.customUrl || 'ws://localhost:21213/',
    };
  } catch {
    return { mode: 'SIMULATOR', uniqueId: '', authType: 'jwtKey', authKey: '', customUrl: 'ws://localhost:21213/' };
  }
}

function saveSessionCredentials(creds) {
  try {
    sessionStorage.setItem(SESSION_CREDS_KEY, JSON.stringify(creds));
  } catch {
    // Abaikan bila sessionStorage dibatasi
  }
}

/**
 * Pelacak selisih combo gift beruntun (repeatCount / repeatEnd) agar gift combo
 * dari satu penonton tidak pernah terhitung ganda.
 */
class GiftComboDeduplicator {
  constructor() {
    this.streaks = new Map();
    this.ttlMs = 15000;
  }

  /**
   * Mengembalikan jumlah koin selisih (delta) yang valid untuk diproses.
   * Jika mengembalikan 0, berarti paket combo tersebut duplikat atau sudah selesai.
   */
  consumeDelta({ userKey, giftId, groupId, unitCoins, repeatCount, repeatEnd, isStreakable }) {
    this._pruneExpired();

    const safeCoins = Math.max(1, Number(unitCoins) || 1);
    const currentCount = Math.max(1, Number(repeatCount) || 1);

    // Jika gift bukan tipe combo beruntun, langsung hitung penuh satu kali
    if (!isStreakable && !groupId && currentCount <= 1 && !repeatEnd) {
      return safeCoins;
    }

    const streakKey = `${userKey}::${giftId || 'gift'}::${groupId || 'default'}`;
    const existing = this.streaks.get(streakKey);
    const now = Date.now();

    if (!existing) {
      this.streaks.set(streakKey, {
        lastCount: currentCount,
        finalized: Boolean(repeatEnd),
        updatedAt: now,
      });
      return safeCoins * currentCount;
    }

    if (existing.finalized) {
      // Paket penutup yang terkirim ulang setelah repeatEnd === true diabaikan
      return 0;
    }

    const deltaItems = Math.max(0, currentCount - existing.lastCount);
    existing.lastCount = Math.max(existing.lastCount, currentCount);
    existing.updatedAt = now;

    if (repeatEnd) {
      existing.finalized = true;
    }

    return safeCoins * deltaItems;
  }

  clear() {
    this.streaks.clear();
  }

  _pruneExpired() {
    const cutoff = Date.now() - this.ttlMs;
    for (const [key, entry] of this.streaks.entries()) {
      if (entry.updatedAt < cutoff) {
        this.streaks.delete(key);
      }
    }
  }
}

/**
 * Kelas Utama TikTokBridge untuk menghubungkan stream event TikTok LIVE
 * maupun Simulator Uji Kasus Ekstrem ke WarungGameController.
 */
export class TikTokBridge {
  constructor(handlers = {}) {
    this.handlers = {
      onViewerJoin: typeof handlers.onViewerJoin === 'function' ? handlers.onViewerJoin : () => {},
      onChat: typeof handlers.onChat === 'function' ? handlers.onChat : () => {},
      onGift: typeof handlers.onGift === 'function' ? handlers.onGift : () => {},
      onLike: typeof handlers.onLike === 'function' ? handlers.onLike : () => {},
      onRoomStats: typeof handlers.onRoomStats === 'function' ? handlers.onRoomStats : () => {},
    };

    this.creds = loadSessionCredentials();
    this.mode = this.creds.mode;
    this.ws = null;
    this.manualDisconnect = false;

    // Reconnect Exponential Backoff
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 8;
    this.reconnectTimer = null;

    // Deduplikasi combo gift
    this.giftDeduplicator = new GiftComboDeduplicator();

    // Referensi DOM Laci Kontrol
    this.ui = {};
  }

  /**
   * Menginisialisasi antarmuka laci kontrol, mengikat tombol, dan menyiapkan mode awal.
   */
  init() {
    this._setupDrawerControls();
    this._syncFormVisibility();

    if (this.mode === 'SIMULATOR') {
      this._updateStatusBadge('idle', 'Simulator Siap');
    } else {
      this._updateStatusBadge('idle', 'Siap Hubungkan');
    }

    return this;
  }

  /**
   * Membangun & menyinkronkan kontrol WebSocket dan tombol Simulator kasus ekstrem
   * di dalam Laci Kontrol (#control-drawer).
   */
  _setupDrawerControls() {
    const formEl = document.getElementById('ws-connection-form');
    const modeSelect = document.getElementById('ws-mode-select');
    const urlInput = document.getElementById('ws-url-input');
    const connectBtn = document.getElementById('btn-ws-connect');
    const statusBadge = document.getElementById('ws-status-badge');

    this.ui.statusBadge = statusBadge;
    this.ui.connectBtn = connectBtn;

    // 1. Perbarui opsi dropdown 4 mode sumber sesuai spesifikasi Tahap 4
    if (modeSelect) {
      modeSelect.innerHTML = `
        <option value="SIMULATOR">SIMULATOR (Uji Kasus Ekstrem Luring)</option>
        <option value="EULERSTREAM_WS">EULERSTREAM_WS (wss://ws.eulerstream.com)</option>
        <option value="TIKTOOL_WS">TIKTOOL_WS (wss://api.tik.tools)</option>
        <option value="CUSTOM_RELAY_WS">CUSTOM_RELAY_WS (Relay WebSocket Pribadi)</option>
      `;
      modeSelect.value = this.creds.mode;
      this.ui.modeSelect = modeSelect;
    }

    // 2. Bangun field input kredensial dinamis (uniqueId, jwtKey/apiKey, customUrl)
    if (formEl && !formEl.dataset.bridgeEnhanced) {
      formEl.dataset.bridgeEnhanced = 'true';

      // Sembunyikan input URL lama dari Tahap 1 agar digantikan field terstruktur yang rapi
      const oldUrlLabel = formEl.querySelector('label[for="ws-url-input"]');
      const oldUrlRow = formEl.querySelector('.ws-input-row');
      if (oldUrlLabel) oldUrlLabel.style.display = 'none';
      if (oldUrlRow) oldUrlRow.style.display = 'none';

      const fieldsContainer = document.createElement('div');
      fieldsContainer.id = 'bridge-dynamic-fields';
      fieldsContainer.style.cssText = 'display:flex;flex-direction:column;gap:7px;';
      fieldsContainer.innerHTML = `
        <div id="group-unique-id" style="display:flex;flex-direction:column;gap:4px;">
          <label class="field-label" for="ws-unique-id-input">Username TikTok Host (uniqueId)</label>
          <input
            id="ws-unique-id-input"
            type="text"
            class="form-input"
            placeholder="warungmadura061 (tanpa @)"
            autocomplete="off"
            spellcheck="false"
          />
        </div>

        <div id="group-auth-key" style="display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <label class="field-label" for="ws-auth-key-input">Kredensial Autentikasi</label>
            <select id="ws-auth-type-select" class="form-select" style="width:auto;padding:3px 6px;font-size:0.68rem;">
              <option value="jwtKey">jwtKey (Disarankan)</option>
              <option value="apiKey">apiKey (Sesi Uji)</option>
            </select>
          </div>
          <input
            id="ws-auth-key-input"
            type="password"
            class="form-input"
            placeholder="Tempel jwtKey atau apiKey sesi ini..."
            autocomplete="off"
            spellcheck="false"
          />
        </div>

        <div id="group-custom-url" style="display:flex;flex-direction:column;gap:4px;">
          <label class="field-label" for="ws-custom-url-input">Alamat WebSocket Relay</label>
          <input
            id="ws-custom-url-input"
            type="url"
            class="form-input"
            placeholder="ws://localhost:21213/"
            autocomplete="off"
            spellcheck="false"
          />
        </div>

        <div id="bridge-action-row" style="display:flex;gap:6px;margin-top:2px;">
          <button id="btn-bridge-connect" type="submit" class="btn btn--accent" style="flex:1;">
            Hubungkan Live
          </button>
          <button id="btn-bridge-disconnect" type="button" class="btn btn--sim" style="padding:8px 10px;" disabled>
            Putus
          </button>
        </div>

        <p id="ws-connection-log" style="font-size:0.65rem;line-height:1.35;color:#94a3b8;">
          Mode SIMULATOR aktif. Gunakan tombol uji cepat di bawah untuk simulasi langsung.
        </p>
      `;

      formEl.appendChild(fieldsContainer);

      this.ui.groupUniqueId = document.getElementById('group-unique-id');
      this.ui.uniqueIdInput = document.getElementById('ws-unique-id-input');
      this.ui.groupAuthKey = document.getElementById('group-auth-key');
      this.ui.authTypeSelect = document.getElementById('ws-auth-type-select');
      this.ui.authKeyInput = document.getElementById('ws-auth-key-input');
      this.ui.groupCustomUrl = document.getElementById('group-custom-url');
      this.ui.customUrlInput = document.getElementById('ws-custom-url-input');
      this.ui.actionRow = document.getElementById('bridge-action-row');
      this.ui.connectBtn = document.getElementById('btn-bridge-connect');
      this.ui.disconnectBtn = document.getElementById('btn-bridge-disconnect');
      this.ui.logText = document.getElementById('ws-connection-log');

      // Isi nilai dari sessionStorage
      if (this.ui.uniqueIdInput) this.ui.uniqueIdInput.value = this.creds.uniqueId;
      if (this.ui.authTypeSelect) this.ui.authTypeSelect.value = this.creds.authType;
      if (this.ui.authKeyInput) this.ui.authKeyInput.value = this.creds.authKey;
      if (this.ui.customUrlInput) this.ui.customUrlInput.value = this.creds.customUrl || (urlInput ? urlInput.value : 'ws://localhost:21213/');

      // Event perubahan mode dropdown
      if (this.ui.modeSelect) {
        this.ui.modeSelect.addEventListener('change', () => {
          this.mode = this.ui.modeSelect.value;
          this._persistFormCredentials();
          this._syncFormVisibility();

          if (this.mode === 'SIMULATOR') {
            this.disconnect(true);
            this._updateStatusBadge('idle', 'Simulator Siap');
            this._setLog('Mode SIMULATOR aktif. Siap menguji komentar, like, dan gift.');
          } else {
            this._updateStatusBadge('idle', 'Belum Terhubung');
            this._setLog(`Mode ${this.mode} dipilih. Isi parameter lalu tekan Hubungkan Live.`);
          }
        });
      }

      // Event submit form koneksi WebSocket
      formEl.addEventListener('submit', (e) => {
        e.preventDefault();
        if (this.mode === 'SIMULATOR') {
          this._setLog('Mode SIMULATOR berjalan lokal tanpa WebSocket.');
          return;
        }
        this._persistFormCredentials();
        this.connectFromForm();
      });

      // Event tombol putus koneksi
      if (this.ui.disconnectBtn) {
        this.ui.disconnectBtn.addEventListener('click', () => {
          this.disconnect(true);
          this._updateStatusBadge('idle', 'Terputus');
          this._setLog('Koneksi WebSocket diputus secara manual oleh host.');
        });
      }
    }

    // 3. Perluas panel Simulator dengan tombol kasus ekstrem lengkap & form komentar manual bebas
    this._setupExtremeSimulatorPanel();
  }

  /**
   * Menyusun tombol uji kasus ekstrem sekali ketuk + form manual username & komentar bebas.
   */
  _setupExtremeSimulatorPanel() {
    const simGrid = document.querySelector('.sim-grid');
    if (!simGrid || simGrid.dataset.extremeSimReady === 'true') return;
    simGrid.dataset.extremeSimReady = 'true';

    // Ganti isi grid simulator dengan seluruh skenario uji kasus ekstrem Tahap 4
    simGrid.style.gridTemplateColumns = '1fr';
    simGrid.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <button type="button" class="btn btn--sim" data-bridge-sim="lupa_uang">
          📒 Lupa Bawa Uang
        </button>
        <button type="button" class="btn btn--sim" data-bridge-sim="ayam_ngawi">
          🍗 Ayam Panggang Ngawi
        </button>
        <button type="button" class="btn btn--sim" data-bridge-sim="qris_susu_mie">
          📱 Susu+Mie QRIS
        </button>
        <button type="button" class="btn btn--sim" data-bridge-sim="uang_mainan">
          💴 Mie Uang Mainan
        </button>
        <button type="button" class="btn btn--sim" data-bridge-sim="bayar_utang">
          💸 Bayar Utang Mbak
        </button>
        <button type="button" class="btn btn--sim" data-bridge-sim="like_50">
          ❤️ +50 Like
        </button>
        <button type="button" class="btn btn--sim" data-bridge-sim="gift_small">
          🌹 Gift Kecil (1)
        </button>
        <button type="button" class="btn btn--sim" data-bridge-sim="gift_medium">
          🎉 Gift Sedang (25)
        </button>
      </div>

      <button type="button" class="btn btn--sim" data-bridge-sim="gift_large" style="width:100%;border-color:rgba(250,204,21,0.5);color:#fef08a;">
        👑 Gift Besar Sultan (500 Koin · Borong VIP)
      </button>

      <form id="manual-sim-form" style="display:flex;flex-direction:column;gap:6px;margin-top:4px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1);">
        <span class="field-label">Uji Komentar Bebas Manual</span>
        <input
          id="manual-sim-username"
          type="text"
          class="form-input"
          placeholder="Username (misal: mas_arif_kediri)"
          autocomplete="off"
        />
        <div style="display:flex;gap:6px;">
          <input
            id="manual-sim-comment"
            type="text"
            class="form-input"
            placeholder="Ketik isi komentar penonton..."
            autocomplete="off"
          />
          <button type="submit" class="btn btn--primary" style="flex-shrink:0;padding:8px 11px;">
            Kirim
          </button>
        </div>
      </form>
    `;

    // Ikat seluruh tombol kasus ekstrem sekali ketuk
    const simPresetButtons = simGrid.querySelectorAll('[data-bridge-sim]');
    simPresetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-bridge-sim');
        this.triggerExtremeCase(preset);
      });
    });

    // Ikat form manual username + komentar bebas
    const manualForm = document.getElementById('manual-sim-form');
    const manualUserInput = document.getElementById('manual-sim-username');
    const manualCommentInput = document.getElementById('manual-sim-comment');

    if (manualForm) {
      manualForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const rawUser = manualUserInput ? manualUserInput.value.trim() : '';
        const rawComment = manualCommentInput ? manualCommentInput.value.trim() : '';
        if (!rawComment) return;

        const username = sanitizeUniqueId(rawUser) || 'penonton_kediri';
        this.handlers.onChat(username, rawComment);
        this._setLog(`Simulasi chat @${username}: "${rawComment}"`);

        if (manualCommentInput) {
          manualCommentInput.value = '';
        }
      });
    }
  }

  /**
   * Menjalankan 9 skenario simulasi kasus ekstrem sekali ketuk.
   */
  triggerExtremeCase(preset) {
    const demoUsers = [
      'dimas_prayoga06',
      'intan.permata_kdr',
      'rizal_kediri24',
      'putri_nabila99',
      'bagus_santoso',
    ];
    const pickUser = () => demoUsers[Math.floor(Math.random() * demoUsers.length)];

    switch (preset) {
      case 'lupa_uang': {
        const u = pickUser();
        const text = 'kak beli kopi tapi lupa bawa uang';
        this.handlers.onChat(u, text);
        this._setLog(`Uji Kasus: @${u} -> "${text}"`);
        break;
      }
      case 'ayam_ngawi': {
        const u = pickUser();
        const text = 'mau beli Ayam pangganng khas ngawi';
        this.handlers.onChat(u, text);
        this._setLog(`Uji Kasus: @${u} -> "${text}"`);
        break;
      }
      case 'qris_susu_mie': {
        const u = pickUser();
        const text = 'aku mau beli susu dan mie bayar pake qris ya ka';
        this.handlers.onChat(u, text);
        this._setLog(`Uji Kasus: @${u} -> "${text}"`);
        break;
      }
      case 'uang_mainan': {
        const u = pickUser();
        const text = 'beli mie pake uang mainan';
        this.handlers.onChat(u, text);
        this._setLog(`Uji Kasus: @${u} -> "${text}"`);
        break;
      }
      case 'bayar_utang': {
        const currentServed = document.getElementById('metric-served-user')?.textContent?.trim();
        const u = currentServed && currentServed !== 'Menunggu...' ? currentServed : 'darren.cahyadi8';
        const text = 'bayar utang mbak';
        this.handlers.onChat(u, text);
        this._setLog(`Uji Kasus: @${u} -> "${text}"`);
        break;
      }
      case 'like_50': {
        const u = pickUser();
        this.handlers.onLike(u, 50);
        this._setLog(`Uji Kasus: @${u} mengirim +50 Like`);
        break;
      }
      case 'gift_small': {
        const u = pickUser();
        this.handlers.onGift(u, { giftName: 'Mawar TikTok', coins: 1 });
        this._setLog(`Uji Kasus: @${u} mengirim Gift Kecil (1 koin)`);
        break;
      }
      case 'gift_medium': {
        const u = pickUser();
        this.handlers.onGift(u, { giftName: 'Topi Koboi', coins: 25 });
        this._setLog(`Uji Kasus: @${u} mengirim Gift Sedang (25 koin)`);
        break;
      }
      case 'gift_large': {
        const u = 'sultan_warung_vip';
        this.handlers.onGift(u, { giftName: 'Singa Sultan VIP', coins: 500 });
        this._setLog(`Uji Kasus: @${u} mengirim Gift Besar (500 koin)`);
        break;
      }
      default:
        break;
    }
  }

  /**
   * Mengatur visibilitas input sesuai mode yang dipilih di dropdown.
   */
  _syncFormVisibility() {
    const mode = this.mode;
    const isSim = mode === 'SIMULATOR';
    const isCustom = mode === 'CUSTOM_RELAY_WS';
    const needsUniqueId = mode === 'EULERSTREAM_WS' || mode === 'TIKTOOL_WS';
    const needsAuth = mode === 'EULERSTREAM_WS' || mode === 'TIKTOOL_WS';

    if (this.ui.groupUniqueId) this.ui.groupUniqueId.style.display = needsUniqueId ? 'flex' : 'none';
    if (this.ui.groupAuthKey) this.ui.groupAuthKey.style.display = needsAuth ? 'flex' : 'none';
    if (this.ui.groupCustomUrl) this.ui.groupCustomUrl.style.display = isCustom ? 'flex' : 'none';
    if (this.ui.actionRow) this.ui.actionRow.style.display = isSim ? 'none' : 'flex';

    if (this.ui.authTypeSelect) {
      if (mode === 'TIKTOOL_WS') {
        this.ui.authTypeSelect.value = 'apiKey';
        this.ui.authTypeSelect.disabled = true;
      } else {
        this.ui.authTypeSelect.disabled = false;
      }
    }
  }

  _persistFormCredentials() {
    this.creds = {
      mode: this.ui.modeSelect ? this.ui.modeSelect.value : this.mode,
      uniqueId: sanitizeUniqueId(this.ui.uniqueIdInput ? this.ui.uniqueIdInput.value : ''),
      authType: this.ui.authTypeSelect ? this.ui.authTypeSelect.value : 'jwtKey',
      authKey: this.ui.authKeyInput ? this.ui.authKeyInput.value.trim() : '',
      customUrl: this.ui.customUrlInput ? this.ui.customUrlInput.value.trim() : 'ws://localhost:21213/',
    };
    if (this.ui.uniqueIdInput) {
      this.ui.uniqueIdInput.value = this.creds.uniqueId;
    }
    saveSessionCredentials(this.creds);
  }

  // ==========================================================================
  // KONEKSI WEBSOCKET MULTI-MODE & RECONNECT EXPONENTIAL BACKOFF
  // ==========================================================================

  /**
   * Membangun URL WebSocket sesuai mode yang dipilih dan memulai koneksi.
   */
  connectFromForm() {
    this._persistFormCredentials();
    const { mode, uniqueId, authType, authKey, customUrl } = this.creds;

    if (mode === 'SIMULATOR') {
      return;
    }

    let targetUrl = '';

    if (mode === 'EULERSTREAM_WS') {
      if (!uniqueId) {
        this._updateStatusBadge('error', 'Isi uniqueId');
        this._setLog('Masukkan username TikTok host (uniqueId) terlebih dahulu.');
        return;
      }
      const params = new URLSearchParams();
      params.set('uniqueId', uniqueId);
      if (authKey) {
        params.set(authType === 'apiKey' ? 'apiKey' : 'jwtKey', authKey);
      }
      targetUrl = `wss://ws.eulerstream.com?${params.toString()}`;
    } else if (mode === 'TIKTOOL_WS') {
      if (!uniqueId) {
        this._updateStatusBadge('error', 'Isi uniqueId');
        this._setLog('Masukkan username TikTok host (uniqueId) untuk Tik.Tools.');
        return;
      }
      const params = new URLSearchParams();
      params.set('uniqueId', uniqueId);
      if (authKey) {
        params.set('apiKey', authKey);
      }
      targetUrl = `wss://api.tik.tools?${params.toString()}`;
    } else if (mode === 'CUSTOM_RELAY_WS') {
      if (!customUrl) {
        this._updateStatusBadge('error', 'URL Kosong');
        this._setLog('Masukkan alamat WebSocket relay (contoh: ws://localhost:21213/).');
        return;
      }
      targetUrl = customUrl;
    }

    this.reconnectAttempts = 0;
    this.connect(mode, targetUrl);
  }

  /**
   * Membuka koneksi WebSocket ke endpoint target.
   */
  connect(mode, wsUrl) {
    this.disconnect(false);
    this.manualDisconnect = false;
    this.mode = mode;
    this.activeWsUrl = wsUrl;
    this.giftDeduplicator.clear();

    this._updateStatusBadge('idle', 'Menghubungkan...');
    this._setLog(`Menyambungkan ke ${mode}...`);
    if (this.ui.connectBtn) this.ui.connectBtn.disabled = true;
    if (this.ui.disconnectBtn) this.ui.disconnectBtn.disabled = false;

    try {
      this.ws = new WebSocket(wsUrl);
    } catch (err) {
      this._updateStatusBadge('error', 'URL Tidak Valid');
      this._setLog(`Gagal membuat WebSocket: ${err?.message || 'URL tidak valid'}`);
      if (this.ui.connectBtn) this.ui.connectBtn.disabled = false;
      return;
    }

    this.ws.addEventListener('open', () => {
      this.reconnectAttempts = 0;
      this._updateStatusBadge('connected', 'Terhubung LIVE');
      this._setLog(`Terhubung ke ${this.mode}! Menunggu interaksi penonton...`);
      if (this.ui.connectBtn) this.ui.connectBtn.disabled = false;
      if (this.ui.disconnectBtn) this.ui.disconnectBtn.disabled = false;
    });

    this.ws.addEventListener('message', (event) => {
      this._handleIncomingMessage(event.data);
    });

    this.ws.addEventListener('error', () => {
      this._updateStatusBadge('error', 'Gangguan WS');
      this._setLog(`Terjadi gangguan jaringan pada koneksi ${this.mode}.`);
    });

    this.ws.addEventListener('close', (event) => {
      this.ws = null;
      if (this.ui.connectBtn) this.ui.connectBtn.disabled = false;
      if (this.ui.disconnectBtn) this.ui.disconnectBtn.disabled = true;

      if (this.manualDisconnect || this.mode === 'SIMULATOR') {
        return;
      }

      const code = event.code;
      const eulerRule = EULERSTREAM_CLOSE_CODES[code];

      if (eulerRule) {
        this._updateStatusBadge('error', `Putus (${code})`);
        this._setLog(eulerRule.label);

        if (!eulerRule.allowReconnect) {
          // Dilarang auto-reconnect pada 4401 (auth gagal), 4403 (JWT mismatch), 4404 (belum live)
          return;
        }
      } else {
        this._updateStatusBadge('error', `Terputus (${code || 1006})`);
        this._setLog(`Koneksi terputus (kode ${code || 1006}). Mencoba sambung ulang...`);
      }

      this._scheduleExponentialReconnect();
    });
  }

  /**
   * Memutus koneksi WebSocket dengan bersih dan membatalkan timer reconnect.
   */
  disconnect(isManual = true) {
    this.manualDisconnect = Boolean(isManual);
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client disconnect');
      } catch {
        // Abaikan error saat close
      }
      this.ws = null;
    }
    if (this.ui.connectBtn) this.ui.connectBtn.disabled = false;
    if (this.ui.disconnectBtn) this.ui.disconnectBtn.disabled = true;
  }

  /**
   * Menjadwalkan koneksi ulang otomatis dengan exponential backoff + jitter ringan.
   */
  _scheduleExponentialReconnect() {
    if (this.manualDisconnect || this.mode === 'SIMULATOR') return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this._updateStatusBadge('error', 'Gagal Sambung');
      this._setLog('Batas percobaan reconnect tercapai. Tekan Hubungkan Live untuk mencoba lagi.');
      return;
    }

    const baseDelay = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempts));
    const jitter = Math.floor(Math.random() * 400);
    const delayMs = baseDelay + jitter;
    this.reconnectAttempts += 1;

    this._setLog(`Menyambung ulang dalam ${(delayMs / 1000).toFixed(1)} dtk (percobaan #${this.reconnectAttempts})...`);
    this.reconnectTimer = setTimeout(() => {
      if (!this.manualDisconnect && this.activeWsUrl && this.mode !== 'SIMULATOR') {
        this.connect(this.mode, this.activeWsUrl);
      }
    }, delayMs);
  }

  // ==========================================================================
  // PARSER PAYLOAD EULERSTREAM, TIK.TOOLS & CUSTOM RELAY
  // ==========================================================================

  /**
   * Memproses pesan JSON masuk dari WebSocket secara aman.
   */
  _handleIncomingMessage(rawData) {
    if (typeof rawData !== 'string') return;

    let payload;
    try {
      payload = JSON.parse(rawData);
    } catch {
      return;
    }
    if (!payload || typeof payload !== 'object') return;

    // 1. EulerStream batch messages: { data: { messages: [ ... ] } } atau { messages: [ ... ] }
    const batchMessages = payload?.data?.messages || payload?.messages;
    if (Array.isArray(batchMessages)) {
      for (let i = 0; i < batchMessages.length; i += 1) {
        this._routeSingleEventObject(batchMessages[i]);
      }
      return;
    }

    // 2. Objek event tunggal (EulerStream single event, Tik.Tools { event, data }, atau Custom Relay)
    this._routeSingleEventObject(payload);
  }

  /**
   * Memetakan satu objek event ke handler gameLogic.js dengan optional chaining aman.
   */
  _routeSingleEventObject(packet) {
    if (!packet || typeof packet !== 'object') return;

    const rawType = String(
      packet?.type ||
      packet?.event ||
      packet?.common?.method ||
      packet?.method ||
      ''
    );
    const body = packet?.data && typeof packet.data === 'object' ? packet.data : packet;

    // Ekstrak username penonton secara aman dari berbagai skema payload TikTok
    const username = sanitizeUniqueId(
      body?.user?.uniqueId ||
      body?.user?.nickname ||
      body?.uniqueId ||
      body?.nickname ||
      body?.username ||
      packet?.user?.uniqueId ||
      'penonton'
    ) || 'penonton';

    // A. Pesan Komentar (WebcastChatMessage / Chat / chat)
    if (
      rawType === 'WebcastChatMessage' ||
      rawType === 'Chat' ||
      rawType.toLowerCase() === 'chat' ||
      rawType.toLowerCase() === 'comment'
    ) {
      const commentText = String(body?.comment || body?.text || body?.message || '').trim();
      if (commentText) {
        this.handlers.onChat(username, commentText);
      }
      return;
    }

    // B. Pesan Gift (WebcastGiftMessage / Gift / gift) dengan Deduplikasi Combo
    if (
      rawType === 'WebcastGiftMessage' ||
      rawType === 'Gift' ||
      rawType.toLowerCase() === 'gift'
    ) {
      const giftId = body?.giftId ?? body?.gift?.id ?? body?.id ?? 'unknown_gift';
      const giftName = String(
        body?.giftName ||
        body?.gift?.name ||
        body?.describe ||
        'Gift TikTok'
      );
      const unitCoins = Number(
        body?.diamondCount ??
        body?.gift?.diamondCount ??
        body?.coins ??
        body?.coinCount ??
        1
      );
      const repeatCount = Number(body?.repeatCount ?? body?.comboCount ?? 1);
      const repeatEnd = Boolean(body?.repeatEnd ?? body?.isRepeatEnd ?? false);
      const isStreakable = Number(body?.giftType ?? body?.gift?.type ?? 0) === 1 || repeatCount > 1 || repeatEnd;
      const groupId = body?.groupId ?? body?.logId ?? body?.common?.msgId ?? '';
      const userKey = String(body?.user?.userId || body?.userId || username);

      const deltaCoins = this.giftDeduplicator.consumeDelta({
        userKey,
        giftId,
        groupId,
        unitCoins,
        repeatCount,
        repeatEnd,
        isStreakable,
      });

      if (deltaCoins > 0) {
        this.handlers.onGift(username, {
          giftName,
          coins: deltaCoins,
          repeatCount,
          repeatEnd,
        });
      }
      return;
    }

    // C. Penonton Bergabung (WebcastMemberMessage / Member / member / join)
    if (
      rawType === 'WebcastMemberMessage' ||
      rawType === 'Member' ||
      rawType.toLowerCase() === 'member' ||
      rawType.toLowerCase() === 'join'
    ) {
      this.handlers.onViewerJoin(username);
      return;
    }

    // D. Statistik Jumlah Penonton Room (WebcastRoomUserSeqMessage)
    if (rawType === 'WebcastRoomUserSeqMessage') {
      const viewerCount = Number(body?.viewerCount ?? body?.totalUser ?? 0);
      this.handlers.onRoomStats({ viewerCount });
      return;
    }

    // E. Event Like (WebcastLikeMessage / Like / like)
    if (
      rawType === 'WebcastLikeMessage' ||
      rawType === 'Like' ||
      rawType.toLowerCase() === 'like'
    ) {
      const likeCount = Math.max(1, Number(body?.likeCount ?? body?.count ?? 1));
      this.handlers.onLike(username, likeCount);
      return;
    }

    // F. Event Social (WebcastSocialMessage / Social / social — follow / share)
    if (
      rawType === 'WebcastSocialMessage' ||
      rawType === 'Social' ||
      rawType.toLowerCase() === 'social'
    ) {
      // Penonton yang share/follow dianggap masuk antrean & menyumbang +5 like dukungan
      this.handlers.onViewerJoin(username);
      this.handlers.onLike(username, 5);
    }
  }

  _updateStatusBadge(state, labelText) {
    const badge = this.ui.statusBadge;
    if (!badge) return;
    badge.classList.remove('ws-badge--idle', 'ws-badge--connected', 'ws-badge--error');
    if (state === 'connected') {
      badge.classList.add('ws-badge--connected');
    } else if (state === 'error') {
      badge.classList.add('ws-badge--error');
    } else {
      badge.classList.add('ws-badge--idle');
    }
    badge.textContent = labelText;
  }

  _setLog(message) {
    if (this.ui.logText) {
      this.ui.logText.textContent = message;
    }
  }
}

/**
 * Helper inisialisasi yang dipanggil otomatis oleh gameLogic.js.
 */
export function initTikTokBridge(handlers = {}) {
  const bridge = new TikTokBridge(handlers);
  return bridge.init();
}
