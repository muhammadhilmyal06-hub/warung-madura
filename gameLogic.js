import { initWarungScene3D } from './scene3d.js';

/**
 * Kunci penyimpanan persisten di localStorage peramban HP Android.
 */
const STORAGE_KEY = 'warung_madura_v1';

/**
 * 5 Jenjang Loyalitas Pelanggan Warung Madura.
 */
export const LOYALTY_TIERS = [
  'Pembeli Baru',
  'Pembeli',
  'Pelanggan',
  'Langganan',
  'Langganan Tetap',
];

/**
 * Ambang batas poin kumulatif untuk naik jenjang loyalitas (jika bebas utang).
 */
const TIER_POINT_THRESHOLDS = [0, 15, 45, 100, 200];

/**
 * Katalog barang warung beserta harga Rupiah realistis.
 */
const WARUNG_CATALOG = [
  { keywords: ['kopi', 'kapal api', 'good day', 'abc', 'saset', 'sachet'], name: 'Kopi Sachet Seduh', price: 4000 },
  { keywords: ['mie', 'indomie', 'sarimi', 'supermi', 'mie goreng', 'mie rebus'], name: 'Mie Instan', price: 3500 },
  { keywords: ['susu', 'kental manis', 'beruang', 'ultra', 'dancow'], name: 'Susu Kaleng / Kotak', price: 6500 },
  { keywords: ['rokok', 'surya', 'sampoerna', 'djarum', 'kretek', 'sebat'], name: 'Rokok Sebungkus', price: 28000 },
  { keywords: ['beras', 'beras 1kg', 'sego'], name: 'Beras Pulen 1 Kg', price: 15000 },
  { keywords: ['galon', 'aqua', 'air mineral', 'isi ulang'], name: 'Air Galon Isi Ulang', price: 20000 },
  { keywords: ['minyak', 'minyak goreng', 'bimoli', 'minyakkita'], name: 'Minyak Goreng 1L', price: 18000 },
  { keywords: ['token', 'listrik', 'pln', 'pulsa'], name: 'Token Listrik PLN', price: 22500 },
  { keywords: ['telur', 'endog', 'telor'], name: 'Telur Ayam ½ Kg', price: 14500 },
  { keywords: ['gula', 'gula pasir', 'gulaku'], name: 'Gula Pasir 1 Kg', price: 17500 },
  { keywords: ['gas', 'lpg', 'elpiji', 'tabung melon', 'gas 3kg'], name: 'Gas LPG 3 Kg', price: 22000 },
];

/**
 * Daftar pelanggan NPC lokal acak ketika antrean penonton sedang sepi > 4 detik.
 */
const LOCAL_NPC_POOL = [
  { username: 's.jun08', sampleChat: 'Mbak beli kopi saset satu ya' },
  { username: 'nurmellyy', sampleChat: 'Beli mie goreng dua bungkus mbak' },
  { username: 'havas21', sampleChat: 'Mbak mau beli galon sama gula' },
  { username: 'opalteens', sampleChat: 'Bayar lewat qris ya mbak beli susu' },
  { username: 'fansberat', sampleChat: 'Mbak ngutang rokok dulu besok gajian' },
  { username: 'kang_ojol_kediri', sampleChat: 'Kopi hitam panas satu mbak biar melek' },
  { username: 'mbak_yuni_kos', sampleChat: 'Beli telur sama minyak goreng mbak' },
  { username: 'mas_bayu_shift3', sampleChat: 'Token listrik 20 ribu mbak' },
  { username: 'dik_dimas99', sampleChat: 'Mbak ada ayam panggang khas ngawi?' },
  { username: 'pak_rt_sebelah', sampleChat: 'Gas melon satu ya mbak warung' },
  { username: 'teh_rani_sore', sampleChat: 'Mau bayar utang kemarin mbak' },
  { username: 'bang_jago_santuy', sampleChat: 'Beli beras pakai uang monopoli boleh?' },
];

/**
 * Formatter mata uang Rupiah tanpa desimal (contoh: Rp331.500).
 */
export function formatRupiah(amount) {
  const safeNum = Math.max(0, Math.round(Number(amount) || 0));
  return `Rp${safeNum.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/**
 * Formatter menit simulasi (0..1439) menjadi format HH:MM (contoh: 427 -> 07:07).
 */
export function formatGameClock(totalMinutes) {
  const normalized = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(normalized / 60)).padStart(2, '0');
  const mm = String(normalized % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Formatter detik hitung mundur menjadi M:SS (contoh: 70 -> 1:10).
 */
export function formatCountdown(totalSeconds) {
  const safeSec = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
  const mins = Math.floor(safeSec / 60);
  const secs = String(safeSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

/**
 * Mesin Audio Sintetis Web Audio API & Opsi TTS Bahasa Indonesia (id-ID, OFF default).
 * Didesain patuh terhadap kebijakan audio interaktif TikTok LIVE.
 */
class WarungAudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = false;
    this.ttsEnabled = false; // Default OFF sesuai pedoman mikrofon asli host
    this.idVoice = null;
    this._voicesBound = false;
  }

  /**
   * Mengaktifkan AudioContext setelah ketukan jari pengguna.
   */
  enableSfx() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.sfxEnabled = true;
    this._bindSpeechVoices();
    return true;
  }

  disableSfx() {
    this.sfxEnabled = false;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  toggleSfx() {
    if (this.sfxEnabled) {
      this.disableSfx();
      return false;
    }
    return this.enableSfx();
  }

  setTtsEnabled(enabled) {
    this.ttsEnabled = Boolean(enabled);
    if (this.ttsEnabled) {
      this._bindSpeechVoices();
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /**
   * Menunggu interaksi pengguna dan event voiceschanged sebelum memanggil getVoices().
   */
  _bindSpeechVoices() {
    if (!('speechSynthesis' in window)) return;
    const pickIndonesianVoice = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      this.idVoice =
        voices.find((v) => v.lang && v.lang.toLowerCase().includes('id-id')) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('id')) ||
        null;
    };

    pickIndonesianVoice();
    if (!this._voicesBound) {
      this._voicesBound = true;
      window.speechSynthesis.addEventListener('voiceschanged', pickIndonesianVoice);
    }
  }

  /**
   * Membacakan dialog Mbak Warung bila opsi TTS diaktifkan secara sadar oleh host.
   */
  speakDialogue(text) {
    if (!this.sfxEnabled || !this.ttsEnabled || !('speechSynthesis' in window)) return;
    if (!text) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      utterance.rate = 1.06;
      utterance.pitch = 1.12;
      if (this.idVoice) {
        utterance.voice = this.idVoice;
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      // Abaikan bila browser membatasi speechSynthesis
    }
  }

  _ensureReady() {
    if (!this.sfxEnabled || !this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  /**
   * Efek suara laci kasir berdering saat pembayaran tunai/QRIS/lunas.
   */
  chaChing() {
    if (!this._ensureReady()) return;
    const now = this.ctx.currentTime;

    const notes = [1046.5, 1318.5, 2093.0]; // C6 - E6 - C7
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);

      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.065 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.065 + 0.34);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.36);
    });
  }

  /**
   * Efek suara hentakan stempel kartu hasil transaksi.
   */
  stampThud() {
    if (!this._ensureReady()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /**
   * Efek suara bel meja ringan saat pelanggan maju ke konter.
   */
  dingQueue() {
    if (!this._ensureReady()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.04);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * Efek suara klakson ringan truk suplai stok datang.
   */
  truckHorn() {
    if (!this._ensureReady()) return;
    const now = this.ctx.currentTime;

    const pulses = [0, 0.19];
    pulses.forEach((offset) => {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(311.13, now + offset); // Eb4
      oscB.frequency.setValueAtTime(392.0, now + offset);  // G4

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.09, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);

      oscA.connect(gain);
      oscB.connect(gain);
      gain.connect(this.ctx.destination);

      oscA.start(now + offset);
      oscB.start(now + offset);
      oscA.stop(now + offset + 0.16);
      oscB.stop(now + offset + 0.16);
    });
  }

  /**
   * Efek fanfare ceria saat menerima Gift TikTok / Traktir Warga / VIP Borong.
   */
  giftFanfare() {
    if (!this._ensureReady()) return;
    const now = this.ctx.currentTime;

    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);

      gain.gain.setValueAtTime(0.001, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.13, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.07 + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.48);
    });
  }
}

/**
 * Pengontrol Utama Game & State Machine Warung Madura 24 Jam.
 */
export class WarungGameController {
  constructor() {
    this.scene3d = null;
    this.audio = new WarungAudioEngine();

    // Hook opsional jika kelak dihubungkan ke parser LLM eksternal
    this.externalIntentHook = null;

    // State Machine Pelayanan:
    // 'IDLE' | 'CUSTOMER_WALK_IN' | 'PROCESSING_ORDER' | 'SHOW_OUTCOME' | 'CUSTOMER_WALK_OUT'
    this.serviceState = 'SHOW_OUTCOME';
    this.stateTimer = 0;
    this.emptyQueueTimer = 0;

    // Timer Status Warung ("BUKA" | "RESTOK!" | "VIP BORONG")
    this.warungBannerMode = 'buka';
    this.warungBannerTimer = 0;

    // Akumulator waktu real-time
    this.clockAccumulator = 0;
    this.truckAccumulator = 0;

    // Antrean Pelanggan Aktif
    this.queue = [];
    this.activeCustomer = null;

    // Data Persisten (dimuat dari localStorage warung_madura_v1)
    this.state = this._loadState();

    // Referensi Elemen DOM
    this.dom = this._cacheDomElements();
  }

  /**
   * Membuat state awal persis sesuai nilai HUD Tahap 1.
   */
  _createDefaultState() {
    return {
      stock: 60,
      cash: 331500,
      totalDebtAmount: 175000,
      debtorCount: 43,
      gameMinutes: 427, // 07:07
      likes: 174,
      likeGoal: 500,
      truckCountdown: 70, // 1:10
      quality: 'low',
      users: {
        'darren.cahyadi8': {
          points: 12,
          debtAmount: 10000,
          paidDebtCount: 0,
          totalPurchases: 2,
          tierIndex: 0,
        },
        's.jun08': {
          points: 20,
          debtAmount: 0,
          paidDebtCount: 1,
          totalPurchases: 4,
          tierIndex: 1,
        },
        'nurmellyy': {
          points: 48,
          debtAmount: 0,
          paidDebtCount: 2,
          totalPurchases: 9,
          tierIndex: 2,
        },
        'havas21': {
          points: 8,
          debtAmount: 15000,
          paidDebtCount: 0,
          totalPurchases: 1,
          tierIndex: 0,
        },
        'opalteens': {
          points: 30,
          debtAmount: 0,
          paidDebtCount: 1,
          totalPurchases: 6,
          tierIndex: 1,
        },
        'fansberat': {
          points: 110,
          debtAmount: 0,
          paidDebtCount: 3,
          totalPurchases: 22,
          tierIndex: 3,
        },
      },
    };
  }

  /**
   * Memuat state dari localStorage key warung_madura_v1 secara aman.
   */
  _loadState() {
    const fallback = this._createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        ...fallback,
        ...parsed,
        users: {
          ...fallback.users,
          ...(parsed.users || {}),
        },
      };
    } catch {
      return fallback;
    }
  }

  /**
   * Menyimpan state saat ini ke localStorage key warung_madura_v1.
   */
  _saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Abaikan bila mode private / quota penuh
    }
  }

  /**
   * Mengatur ulang seluruh data sesi lokal ke kondisi awal dan menyegarkan HUD & 3D.
   */
  resetSessionData() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Abaikan error storage
    }

    this.state = this._createDefaultState();
    this._saveState();

    this.warungBannerMode = 'buka';
    this.warungBannerTimer = 0;
    this.clockAccumulator = 0;
    this.truckAccumulator = 0;
    this.emptyQueueTimer = 0;

    this._seedInitialQueue();
    this.activeCustomer = {
      username: 'darren.cahyadi8',
      chatText: 'Beli kopi pakai uang mainan ya mbak',
      isVip: false,
      giftCoins: 0,
    };

    this.serviceState = 'SHOW_OUTCOME';
    this.stateTimer = 0;

    if (this.scene3d) {
      this.scene3d.setQuality(this.state.quality);
      this.scene3d.updateTimeOfDay(this.state.gameMinutes / 60);
      this.scene3d.triggerEventVisual('normal');
      this.scene3d.spawnCustomer({ username: this.activeCustomer.username, immediate: true });
      this.scene3d.setCashierState('kesal');
    }

    this._setSpeechBubble(
      'Monggo Mas Darren, mau beli kopi sachet apa bayar kasbon dulu nih?'
    );
    this._showStampCard({
      variant: 'warning',
      eyebrow: 'STATUS TRANSAKSI',
      title: 'Pulang Dulu, Istirahat',
      subtext: '@darren.cahyadi8 · +2 poin',
    });

    this.renderFullHud();
  }

  /**
   * Mengisi antrean awal penonton agar sesuai dengan tampilan HUD awal.
   */
  _seedInitialQueue() {
    this.queue = [
      { username: 's.jun08', chatText: 'Mbak beli kopi saset satu ya', isVip: false, giftCoins: 0 },
      { username: 'nurmellyy', chatText: 'Beli mie goreng dua bungkus mbak', isVip: false, giftCoins: 0 },
      { username: 'havas21', chatText: 'Mbak mau ngutang rokok dulu boleh?', isVip: false, giftCoins: 0 },
      { username: 'opalteens', chatText: 'Scan qris ya mbak beli susu kaleng', isVip: false, giftCoins: 0 },
      { username: 'fansberat', chatText: 'Mbak beli beras 1kg', isVip: false, giftCoins: 0 },
      { username: 'kang_ojol_kediri', chatText: 'Kopi panas satu mbak', isVip: false, giftCoins: 0 },
      { username: 'mbak_yuni_kos', chatText: 'Beli telur sama gula mbak', isVip: false, giftCoins: 0 },
      { username: 'dik_dimas99', chatText: 'Ada ayam panggang khas ngawi mbak?', isVip: false, giftCoins: 0 },
    ];
  }

  /**
   * Mengambil & memperbarui profil @username di state persisten.
   */
  getOrCreateUserProfile(username) {
    const cleanName = String(username || 'penonton').replace(/^@+/, '').trim() || 'penonton';
    if (!this.state.users[cleanName]) {
      this.state.users[cleanName] = {
        points: 0,
        debtAmount: 0,
        paidDebtCount: 0,
        totalPurchases: 0,
        tierIndex: 0,
      };
    }
    return this.state.users[cleanName];
  }

  /**
   * Menghitung ulang tierIndex (0..4) berdasarkan poin dan status bebas utang.
   */
  _recalculateUserTier(profile) {
    let computedTier = 0;
    for (let i = TIER_POINT_THRESHOLDS.length - 1; i >= 0; i -= 1) {
      if (profile.points >= TIER_POINT_THRESHOLDS[i]) {
        computedTier = i;
        break;
      }
    }
    // Jika masih menunggak utang, maksimal tertahan di tier 0 (Pembeli Baru)
    if (profile.debtAmount > 0 && computedTier > 0) {
      computedTier = 0;
    }
    profile.tierIndex = computedTier;
    return computedTier;
  }

  /**
   * Memasang hook parser LLM eksternal opsional:
   * fn({ username, text, catalog }) => Promise<IntentResult> | IntentResult | null
   */
  setIntentParserHook(fn) {
    this.externalIntentHook = typeof fn === 'function' ? fn : null;
  }

  /**
   * Meng-cache elemen DOM yang diperlukan oleh gameLogic.js.
   */
  _cacheDomElements() {
    return {
      appViewport: document.getElementById('app-viewport'),
      canvas: document.getElementById('webgl-canvas'),
      statusPill: document.getElementById('warung-status-pill'),
      statusText: document.getElementById('warung-status-text'),
      clock: document.getElementById('metric-clock'),
      stock: document.getElementById('metric-stock'),
      cash: document.getElementById('metric-cash'),
      likeText: document.getElementById('metric-like-text'),
      likeBar: document.getElementById('metric-like-bar'),
      likeProgressWrapper: document.querySelector('.like-progress'),
      servedUser: document.getElementById('metric-served-user'),
      queueContainer: document.getElementById('queue-chips-container'),
      queueOverflow: document.getElementById('queue-overflow-pill'),
      debtSummary: document.getElementById('debt-summary-text'),
      nextEvent: document.getElementById('next-event-text'),
      speechBubble: document.getElementById('mbak-speech-bubble'),
      speechText: document.getElementById('mbak-speech-text'),
      customerNameText: document.getElementById('customer-name-text'),
      stampCard: document.getElementById('transaction-stamp-card'),
      stampBadge: document.getElementById('stamp-card-badge'),
      stampTitle: document.getElementById('stamp-card-title'),
      stampSubtext: document.getElementById('stamp-card-subtext'),
      loyaltySteps: Array.from(document.querySelectorAll('#loyalty-steps-list .loyalty-step')),
      loyaltyTarget: document.getElementById('loyalty-target-text'),
      drawerToggleBtn: document.getElementById('drawer-toggle-btn'),
      drawerBackdrop: document.getElementById('drawer-backdrop'),
      controlDrawer: document.getElementById('control-drawer'),
      drawerCloseBtn: document.getElementById('drawer-close-btn'),
      btnToggleAudio: document.getElementById('btn-toggle-audio'),
      audioBtnLabel: document.getElementById('audio-btn-label'),
      btnQualityLow: document.getElementById('btn-quality-low'),
      btnQualityMedium: document.getElementById('btn-quality-medium'),
      simButtons: Array.from(document.querySelectorAll('[data-sim-action]')),
      btnResetData: document.getElementById('btn-reset-data'),
    };
  }

  /**
   * Menginisialisasi adegan 3D, kontrol laci pengaturan, dan loop simulasi.
   */
  init() {
    this._seedInitialQueue();
    this.activeCustomer = {
      username: 'darren.cahyadi8',
      chatText: 'Beli kopi pakai uang mainan ya mbak',
      isVip: false,
      giftCoins: 0,
    };

    // Suntikkan kontrol opsional TTS (OFF default) ke dalam section Audio & Performa HP
    this._injectTtsComplianceControl();

    // Inisialisasi Scene 3D dengan frame tick terhubung ke mesin status gameLogic
    if (this.dom.canvas) {
      this.scene3d = initWarungScene3D(this.dom.canvas, {
        quality: this.state.quality,
        onFrameTick: (dt) => this._onFrameTick(dt),
      });
      if (this.scene3d) {
        this.scene3d.updateTimeOfDay(this.state.gameMinutes / 60);
      }
    }

    this._bindUiEvents();
    this._syncQualityButtons();
    this.renderFullHud();

    // Hubungkan tiktokBridge.js secara dinamis bila berkas Tahap 4 sudah tersedia
    this._initOptionalBridge();

    return this;
  }

  /**
   * Menyisipkan sakelar TTS (OFF default) beserta catatan kepatuhan suara mikrofon TikTok LIVE.
   */
  _injectTtsComplianceControl() {
    const audioBtn = this.dom.btnToggleAudio;
    if (!audioBtn || !audioBtn.parentElement) return;
    if (document.getElementById('tts-compliance-box')) return;

    const wrapper = document.createElement('div');
    wrapper.id = 'tts-compliance-box';
    wrapper.style.cssText =
      'display:flex;flex-direction:column;gap:4px;padding:7px 9px;border-radius:8px;' +
      'background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.2);';

    const row = document.createElement('label');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;' +
      'font-size:0.72rem;font-weight:700;color:#e2e8f0;cursor:pointer;';

    const titleSpan = document.createElement('span');
    titleSpan.textContent = 'Suara Robot Dialog (TTS id-ID)';

    const checkbox = document.createElement('input');
    checkbox.id = 'chk-toggle-tts';
    checkbox.type = 'checkbox';
    checkbox.checked = false; // Default OFF
    checkbox.style.cssText = 'width:16px;height:16px;accent-color:#10b981;cursor:pointer;';

    checkbox.addEventListener('change', () => {
      if (checkbox.checked && !this.audio.sfxEnabled) {
        this.audio.enableSfx();
        this._updateAudioButtonUi();
      }
      this.audio.setTtsEnabled(checkbox.checked);
    });

    row.append(titleSpan, checkbox);

    const hint = document.createElement('p');
    hint.style.cssText = 'font-size:0.64rem;line-height:1.3;color:#94a3b8;';
    hint.textContent =
      'Default OFF: Gunakan suara mikrofon asli host saat siaran TikTok LIVE agar interaksi tetap otentik.';

    wrapper.append(row, hint);
    audioBtn.insertAdjacentElement('afterend', wrapper);
  }

  /**
   * Menghubungkan tiktokBridge.js saat sudah dibuat di Tahap 4.
   */
  async _initOptionalBridge() {
    try {
      const mod = await import('./tiktokBridge.js');
      if (mod && typeof mod.initTikTokBridge === 'function') {
        this.bridge = mod.initTikTokBridge({
          onViewerJoin: (user) => this.handleViewerJoin(user),
          onChat: (user, text) => this.handleChat(user, text),
          onGift: (user, gift) => this.handleGift(user, gift),
          onLike: (user, count) => this.handleLike(user, count),
        });
      }
    } catch {
      // Menunggu Tahap 4 (tiktokBridge.js); tombol simulator tetap berfungsi langsung
    }
  }

  /**
   * Mengikat event tombol laci pengaturan, audio, kualitas grafis, simulator, dan reset.
   */
  _bindUiEvents() {
    const openDrawer = () => {
      if (!this.dom.controlDrawer) return;
      this.dom.controlDrawer.classList.add('is-open');
      this.dom.controlDrawer.setAttribute('aria-hidden', 'false');
      if (this.dom.drawerBackdrop) this.dom.drawerBackdrop.hidden = false;
      if (this.dom.drawerToggleBtn) this.dom.drawerToggleBtn.setAttribute('aria-expanded', 'true');
    };

    const closeDrawer = () => {
      if (!this.dom.controlDrawer) return;
      this.dom.controlDrawer.classList.remove('is-open');
      this.dom.controlDrawer.setAttribute('aria-hidden', 'true');
      if (this.dom.drawerBackdrop) this.dom.drawerBackdrop.hidden = true;
      if (this.dom.drawerToggleBtn) this.dom.drawerToggleBtn.setAttribute('aria-expanded', 'false');
    };

    if (this.dom.drawerToggleBtn) {
      this.dom.drawerToggleBtn.addEventListener('click', openDrawer);
    }
    if (this.dom.drawerCloseBtn) {
      this.dom.drawerCloseBtn.addEventListener('click', closeDrawer);
    }
    if (this.dom.drawerBackdrop) {
      this.dom.drawerBackdrop.addEventListener('click', closeDrawer);
    }

    // Tombol Aktifkan Audio
    if (this.dom.btnToggleAudio) {
      this.dom.btnToggleAudio.addEventListener('click', () => {
        const enabled = this.audio.toggleSfx();
        this._updateAudioButtonUi();
        if (enabled) {
          this.audio.dingQueue();
        }
      });
    }

    // Sakelar Kualitas Grafis (Low / Medium)
    const applyQuality = (level) => {
      this.state.quality = level === 'medium' ? 'medium' : 'low';
      this._saveState();
      this._syncQualityButtons();
      if (this.scene3d) {
        this.scene3d.setQuality(this.state.quality);
      }
    };

    if (this.dom.btnQualityLow) {
      this.dom.btnQualityLow.addEventListener('click', () => applyQuality('low'));
    }
    if (this.dom.btnQualityMedium) {
      this.dom.btnQualityMedium.addEventListener('click', () => applyQuality('medium'));
    }

    // Tombol Simulator Komentar & Gift di Laci Kontrol
    this.dom.simButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-sim-action');
        this.runBuiltInSimulation(action);
      });
    });

    // Tombol Reset Data Lokal
    if (this.dom.btnResetData) {
      this.dom.btnResetData.addEventListener('click', () => {
        this.resetSessionData();
        this.audio.stampThud();
      });
    }
  }

  _updateAudioButtonUi() {
    if (!this.dom.btnToggleAudio || !this.dom.audioBtnLabel) return;
    const isOn = this.audio.sfxEnabled;
    this.dom.btnToggleAudio.setAttribute('data-audio-enabled', String(isOn));
    this.dom.audioBtnLabel.textContent = isOn ? 'Audio FX Aktif ✓' : 'Aktifkan Audio';
  }

  _syncQualityButtons() {
    const isMedium = this.state.quality === 'medium';
    if (this.dom.appViewport) {
      this.dom.appViewport.setAttribute('data-quality', this.state.quality);
    }
    if (this.dom.btnQualityLow) {
      this.dom.btnQualityLow.classList.toggle('is-active', !isMedium);
    }
    if (this.dom.btnQualityMedium) {
      this.dom.btnQualityMedium.classList.toggle('is-active', isMedium);
    }
  }

  /**
   * Menjalankan aksi simulator langsung dari laci kontrol (berfungsi mandiri maupun bersama bridge).
   */
  runBuiltInSimulation(preset) {
    const sampleUsers = ['bang_satria_kdr', 'nadia.putri22', 'mas_eko_malang', 'rizky_ramadhan07', 'siska_amelia'];
    const randomUser = sampleUsers[Math.floor(Math.random() * sampleUsers.length)];

    switch (preset) {
      case 'beli':
        this.handleChat(randomUser, 'Mbak beli kopi saset sama mie goreng dua bungkus!');
        break;
      case 'utang':
        this.handleChat(randomUser, 'Mbak lupa bawa uang nih, kasbon dulu ya besok dibayar!');
        break;
      case 'bayar_utang': {
        const targetUser = this.activeCustomer?.username || 'darren.cahyadi8';
        this.handleChat(targetUser, 'Mbak saya mau bayar utang lunasin sekarang!');
        break;
      }
      case 'gift_kopi':
        this.handleGift(randomUser, { giftName: 'Mawar Merah', coins: 5 });
        break;
      case 'gift_vip':
        this.handleGift('sultan_kediri_vip', { giftName: 'Singa Sultan VIP', coins: 250 });
        break;
      case 'like_50':
        this.handleLike(randomUser, 50);
        break;
      default:
        this.handleChat(randomUser, 'Mbak ada ayam panggang khas ngawi nggak?');
        break;
    }
  }

  // ==========================================================================
  // ANTARMUKA EVENT TIKTOK LIVE (DIPANGGIL OLEH TIKTOKBRIDGE ATAU SIMULATOR)
  // ==========================================================================

  /**
   * Penonton baru bergabung ke siaran LIVE -> masuk antrean bila belum ada.
   */
  handleViewerJoin(username) {
    const clean = String(username || '').replace(/^@+/, '').trim();
    if (!clean) return;
    this.getOrCreateUserProfile(clean);

    const alreadyQueued = this.queue.some((item) => item.username === clean);
    const isCurrent = this.activeCustomer && this.activeCustomer.username === clean;
    if (!alreadyQueued && !isCurrent && this.queue.length < 25) {
      this.queue.push({
        username: clean,
        chatText: 'Mbak beli kopi saset satu ya!',
        isVip: false,
        giftCoins: 0,
      });
      this.renderQueueHud();
    }
  }

  /**
   * Penonton mengirim komentar chat -> masuk atau memperbarui pesanan di antrean.
   */
  handleChat(username, text) {
    const cleanUser = String(username || 'penonton').replace(/^@+/, '').trim() || 'penonton';
    const cleanText = String(text || '').trim();
    if (!cleanText) return;

    this.getOrCreateUserProfile(cleanUser);

    // Jika penonton ini sedang dilayani dan masih di tahap awal jalan masuk, perbarui pesan ordernya
    if (
      this.activeCustomer &&
      this.activeCustomer.username === cleanUser &&
      this.serviceState === 'CUSTOMER_WALK_IN'
    ) {
      this.activeCustomer.chatText = cleanText;
      return;
    }

    const existingIdx = this.queue.findIndex((q) => q.username === cleanUser);
    if (existingIdx !== -1) {
      this.queue[existingIdx].chatText = cleanText;
    } else {
      this.queue.push({
        username: cleanUser,
        chatText: cleanText,
        isVip: false,
        giftCoins: 0,
      });
    }

    this.emptyQueueTimer = 0;
    this.renderQueueHud();
  }

  /**
   * Penonton mengirim Gift TikTok -> otomatis memotong antrean ke urutan #1 (Prioritas VIP).
   */
  handleGift(username, giftData = {}) {
    const cleanUser = String(username || 'sultan_live').replace(/^@+/, '').trim() || 'sultan_live';
    const coins = Math.max(1, Number(giftData.coins ?? giftData.diamondCount ?? 1));
    const giftName = String(giftData.giftName || 'Gift TikTok');

    this.getOrCreateUserProfile(cleanUser);

    // Hapus dari antrean lama jika sudah mengantre, lalu taruh tepat di posisi #1
    this.queue = this.queue.filter((item) => item.username !== cleanUser);
    this.queue.unshift({
      username: cleanUser,
      chatText: `Kirim ${giftName} (${coins} koin)`,
      isVip: true,
      giftCoins: coins,
      giftName,
    });

    this.emptyQueueTimer = 0;
    this.audio.giftFanfare();
    if (this.scene3d) {
      this.scene3d.triggerGiftEffect(coins >= 200 ? 'vip' : coins >= 20 ? 'sultan' : 'rose');
    }

    // Jika sedang menunggu kosong (IDLE), langsung layani pengirim gift #1
    if (this.serviceState === 'IDLE') {
      this._startNextCustomer();
    } else {
      this.renderQueueHud();
    }
  }

  /**
   * Penonton mengetuk layar mengirim Like -> setiap 500 Like mempercepat truk 30 detik & +Rp10.000 kas.
   */
  handleLike(username, count = 1) {
    const addCount = Math.max(1, Math.round(Number(count) || 1));
    this.state.likes += addCount;

    let milestoneReached = false;
    while (this.state.likes >= this.state.likeGoal) {
      this.state.likeGoal += 500;
      this.state.cash += 10000;
      this.state.truckCountdown = Math.max(1, this.state.truckCountdown - 30);
      milestoneReached = true;
    }

    if (milestoneReached) {
      this.audio.chaChing();
      this._setSpeechBubble(
        'Alhamdulillah target 500 Like tembus! Truk stok dipercepat 30 detik & kas nambah Rp10.000!'
      );
      if (this.scene3d) {
        this.scene3d.triggerGiftEffect('sultan');
      }
    }

    this._saveState();
    this.renderMetricsHud();
    this.renderEconomyHud();
  }

  // ==========================================================================
  // LOOP SIMULASI & MESIN STATUS PELAYANAN
  // ==========================================================================

  /**
   * Dipanggil setiap frame oleh scene3d.js dengan delta-time (detik).
   */
  _onFrameTick(dt) {
    // 1. Jam Simulasi: +1 menit game setiap 1 detik nyata
    this.clockAccumulator += dt;
    if (this.clockAccumulator >= 1.0) {
      const steps = Math.floor(this.clockAccumulator);
      this.clockAccumulator -= steps;
      this.state.gameMinutes = (this.state.gameMinutes + steps) % 1440;

      if (this.dom.clock) {
        this.dom.clock.textContent = formatGameClock(this.state.gameMinutes);
      }
      if (this.scene3d) {
        this.scene3d.updateTimeOfDay(this.state.gameMinutes / 60);
      }
    }

    // 2. Hitung Mundur Event Truk Stok Datang! (siklus 180 detik, awal 70 detik = 1:10)
    this.truckAccumulator += dt;
    if (this.truckAccumulator >= 1.0) {
      const secSteps = Math.floor(this.truckAccumulator);
      this.truckAccumulator -= secSteps;
      this.state.truckCountdown -= secSteps;

      if (this.state.truckCountdown <= 0) {
        this._triggerTruckRestockEvent();
      }
      if (this.dom.nextEvent) {
        this.dom.nextEvent.textContent = `Truk Stok Datang! ${formatCountdown(this.state.truckCountdown)}`;
      }
    }

    // 3. Timer Banner Status Warung ("RESTOK!" / "VIP BORONG" kembali ke "BUKA")
    if (this.warungBannerTimer > 0) {
      this.warungBannerTimer -= dt;
      if (this.warungBannerTimer <= 0) {
        this.warungBannerTimer = 0;
        this._setWarungBannerMode('buka');
      }
    }

    // 4. State Machine Pelayanan Pelanggan:
    // IDLE -> CUSTOMER_WALK_IN -> PROCESSING_ORDER -> SHOW_OUTCOME -> CUSTOMER_WALK_OUT -> IDLE
    this._updateServiceStateMachine(dt);
  }

  /**
   * Menjalankan transisi mesin status pelayanan dengan durasi baca nyaman (6–8 detik).
   */
  _updateServiceStateMachine(dt) {
    this.stateTimer += dt;

    switch (this.serviceState) {
      case 'IDLE': {
        if (this.queue.length > 0) {
          this.emptyQueueTimer = 0;
          this._startNextCustomer();
        } else {
          this.emptyQueueTimer += dt;
          // Jika antrean kosong > 4 detik, munculkan pelanggan NPC lokal acak
          if (this.emptyQueueTimer >= 4.0) {
            this.emptyQueueTimer = 0;
            const npc = LOCAL_NPC_POOL[Math.floor(Math.random() * LOCAL_NPC_POOL.length)];
            this.queue.push({
              username: npc.username,
              chatText: npc.sampleChat,
              isVip: false,
              giftCoins: 0,
            });
            this._startNextCustomer();
          }
        }
        break;
      }

      case 'CUSTOMER_WALK_IN': {
        // Beri waktu 1.2 detik untuk pelanggan berjalan menuju konter
        if (this.stateTimer >= 1.2) {
          this.serviceState = 'PROCESSING_ORDER';
          this.stateTimer = 0;
          this._beginProcessingCurrentOrder();
        }
        break;
      }

      case 'PROCESSING_ORDER': {
        // 2.6 detik fase baca pesanan & hitung kasir
        if (this.stateTimer >= 2.6) {
          this.serviceState = 'SHOW_OUTCOME';
          this.stateTimer = 0;
          this._finalizeCurrentOrderOutcome();
        }
        break;
      }

      case 'SHOW_OUTCOME': {
        // 4.4 detik fase tampil kartu stempel & dialog hasil (total 2.6 + 4.4 = 7.0 detik!)
        if (this.stateTimer >= 4.4) {
          this.serviceState = 'CUSTOMER_WALK_OUT';
          this.stateTimer = 0;
          this._hideStampCard();
        }
        break;
      }

      case 'CUSTOMER_WALK_OUT': {
        // 1.3 detik pelanggan meninggalkan konter sebelum giliran berikutnya
        if (this.stateTimer >= 1.3) {
          this.serviceState = 'IDLE';
          this.stateTimer = 0;
          this.emptyQueueTimer = 0;
        }
        break;
      }

      default:
        this.serviceState = 'IDLE';
        this.stateTimer = 0;
        break;
    }
  }

  /**
   * Mengambil pelanggan terdepan dari antrean dan memunculkannya di 3D.
   */
  _startNextCustomer() {
    const next = this.queue.shift();
    if (!next) {
      this.serviceState = 'IDLE';
      this.stateTimer = 0;
      return;
    }

    this.activeCustomer = next;
    this.serviceState = 'CUSTOMER_WALK_IN';
    this.stateTimer = 0;

    this.getOrCreateUserProfile(next.username);
    this.audio.dingQueue();

    if (this.scene3d) {
      this.scene3d.spawnCustomer({ username: next.username, immediate: false });
      this.scene3d.setCashierState('normal');
    }

    this._hideStampCard();
    this._setSpeechBubble(
      next.isVip
        ? `Wih Sultan @${next.username} lewat jalur VIP! Monggo langsung dilayani!`
        : `Monggo @${next.username}, mau belanja apa hari ini?`
    );

    this.renderMetricsHud();
    this.renderQueueHud();
    this.renderLoyaltyHud();
  }

  /**
   * Tahap PROCESSING_ORDER: Mbak Warung merespons pertanyaan/pesanan penonton.
   */
  _beginProcessingCurrentOrder() {
    if (!this.activeCustomer) return;
    const { username, chatText, isVip, giftName } = this.activeCustomer;

    if (this.scene3d) {
      this.scene3d.setCashierState('talking');
    }

    if (isVip) {
      this._setSpeechBubble(`Makasih banyak ${giftName || 'Gift'}-nya Kak @${username}! Sebentar Mbak hitung bonusnya...`);
    } else {
      const shortOrder = chatText.length > 44 ? `${chatText.slice(0, 41)}...` : chatText;
      this._setSpeechBubble(`"${shortOrder}" — bentar ya @${username}, Mbak cek dulu...`);
    }
  }

  /**
   * Tahap SHOW_OUTCOME: Mengevaluasi parser intensi/gift, memperbarui kas/stok/utang,
   * memunculkan kartu stempel miring, animasi 3D, dan suara FX.
   */
  async _finalizeCurrentOrderOutcome() {
    if (!this.activeCustomer) return;

    const customer = this.activeCustomer;
    const profile = this.getOrCreateUserProfile(customer.username);

    // 1. Cek apakah ini transaksi VIP Gift TikTok (Skenario 6)
    if (customer.isVip && customer.giftCoins > 0) {
      this._applyVipGiftOutcome(customer, profile);
      this._recalculateUserTier(profile);
      this._saveState();
      this.renderFullHud();
      return;
    }

    // 2. Jalankan hook LLM eksternal jika tersedia, atau gunakan parser aturan Bahasa Indonesia
    let intent = null;
    if (this.externalIntentHook) {
      try {
        intent = await this.externalIntentHook({
          username: customer.username,
          text: customer.chatText,
          catalog: WARUNG_CATALOG,
        });
      } catch {
        intent = null;
      }
    }

    if (!intent) {
      intent = this.parseCommentIntent(customer.chatText, customer.username);
    }

    this._applyParsedIntentOutcome(customer, profile, intent);
    this._recalculateUserTier(profile);
    this._saveState();
    this.renderFullHud();
  }

  /**
   * Parser Intensi Komentar Berbasis Aturan Bahasa Indonesia Santai (5 Skenario Komentar).
   */
  parseCommentIntent(rawText, username = 'penonton') {
    const text = String(rawText || '').toLowerCase().trim();

    // Skenario 4: Bayar Utang (bayar utang, lunasin, bayar bon)
    if (/\b(bayar\s*utang|lunasin|lunasi|bayar\s*bon|nyicil\s*utang)\b/.test(text)) {
      return { type: 'PAY_DEBT' };
    }

    // Skenario 3: Ngutang / Lupa Bawa Uang (utang, ngutang, kasbon, lupa bawa uang, lupa uang, bon)
    if (/\b(utang|ngutang|kasbon|lupa\s*bawa\s*uang|lupa\s*uang|ngebon|bon\s*dulu)\b/.test(text)) {
      return { type: 'TAKE_DEBT' };
    }

    // Cek indikator uang mainan / palsu untuk efek komedi
    const explicitFakeMoney = /\b(uang\s*mainan|monopoli|daun|palsu|uang\s*fotokopi)\b/.test(text);

    // Cek indikator QRIS / scan / transfer (Skenario 2)
    const isQrisPayment = /\b(qris|scan|transfer|tf|barcode)\b/.test(text);

    // Cek kecocokan katalog barang warung (Skenario 1)
    const matchedItem = WARUNG_CATALOG.find((item) =>
      item.keywords.some((kw) => text.includes(kw))
    );

    if (matchedItem || isQrisPayment) {
      const item = matchedItem || WARUNG_CATALOG[0]; // Default kopi sachet jika hanya bilang "scan qris"
      // Peluang acak 12% uang mainan (atau eksplisit menyebut uang mainan)
      const isFakeMoney = !isQrisPayment && (explicitFakeMoney || Math.random() < 0.12);

      if (isFakeMoney) {
        return {
          type: 'FAKE_MONEY_REJECT',
          item,
          username,
        };
      }

      if (isQrisPayment) {
        return {
          type: 'QRIS_PURCHASE',
          item,
        };
      }

      return {
        type: 'NORMAL_PURCHASE',
        item,
      };
    }

    // Skenario 5: Barang Absurd / Nyeleneh
    return {
      type: 'ABSURD_ITEM',
      rawText,
    };
  }

  /**
   * Menerapkan dampak ekonomi, loyalitas, stempel, audio, dan animasi 3D dari hasil parser komentar.
   */
  _applyParsedIntentOutcome(customer, profile, intent) {
    const uname = customer.username;

    if (intent.type === 'FAKE_MONEY_REJECT') {
      // Skenario 1B: Uang mainan / monopoli -> "Pulang Dulu, Istirahat" (+2 poin)
      profile.points += 2;

      this._setSpeechBubble(
        `Duh @${uname}, uang mainan kebanyakan nolnya, mending pulang tidur dulu gih Cong!`
      );
      this._showStampCard({
        variant: 'warning',
        eyebrow: 'UANG MAINAN TERDETEKSI',
        title: 'Pulang Dulu, Istirahat',
        subtext: `@${uname} · +2 poin`,
      });
      this.audio.stampThud();

      if (this.scene3d) {
        this.scene3d.dismissCustomer('pulang');
      }
      return;
    }

    if (intent.type === 'NORMAL_PURCHASE' || intent.type === 'QRIS_PURCHASE') {
      const item = intent.item || WARUNG_CATALOG[0];

      if (this.state.stock <= 0) {
        profile.points += 1;
        this._setSpeechBubble(
          `Waduh maaf @${uname}, stok warung lagi kosong! Tunggu Truk Stok Datang bentar lagi ya!`
        );
        this._showStampCard({
          variant: 'warning',
          eyebrow: 'STOK KOSONG',
          title: 'Tunggu Truk Restok',
          subtext: `@${uname} · +1 poin`,
        });
        this.audio.stampThud();
        if (this.scene3d) {
          this.scene3d.dismissCustomer('pulang');
        }
        return;
      }

      this.state.stock = Math.max(0, this.state.stock - 1);
      this.state.cash += item.price;
      profile.points += 3;
      profile.totalPurchases += 1;

      if (intent.type === 'QRIS_PURCHASE') {
        this._setSpeechBubble(
          `Siap @${uname}, scan QRIS mainan di pojok kanan ya, jangan scan stiker wifi! (${item.name})`
        );
        this._showStampCard({
          variant: 'success',
          eyebrow: 'QRIS WARUNG MAINAN',
          title: `${item.name} Lunas!`,
          subtext: `@${uname} · +${formatRupiah(item.price)} · +3 poin`,
        });
      } else {
        this._setSpeechBubble(
          `Makasih @${uname}! ${item.name} ${formatRupiah(item.price)} pas ya, sering-sering mampir!`
        );
        this._showStampCard({
          variant: 'success',
          eyebrow: 'TRANSAKSI BERHASIL',
          title: `${item.name} Terjual!`,
          subtext: `@${uname} · +${formatRupiah(item.price)} · +3 poin`,
        });
      }

      this.audio.chaChing();
      if (this.scene3d) {
        this.scene3d.dismissCustomer('lunas');
      }
      return;
    }

    if (intent.type === 'TAKE_DEBT') {
      // Skenario 3: Ngutang / Kasbon Rp5.000 - Rp15.000
      const debtSteps = [5000, 7500, 10000, 12500, 15000];
      const addedDebt = debtSteps[Math.floor(Math.random() * debtSteps.length)];

      if (profile.debtAmount === 0) {
        this.state.debtorCount += 1;
      }
      profile.debtAmount += addedDebt;
      this.state.totalDebtAmount += addedDebt;
      profile.points += 1;

      if (this.state.stock > 0) {
        this.state.stock -= 1;
      }

      this._setSpeechBubble(
        `Catet di Buku Utang dulu ya @${uname} (${formatRupiah(addedDebt)}), jangan kabur pas ditagih!`
      );
      this._showStampCard({
        variant: 'warning',
        eyebrow: 'BUKU UTANG BERTAMBAH',
        title: `Catat Kasbon ${formatRupiah(addedDebt)}`,
        subtext: `@${uname} · Total utang ${formatRupiah(profile.debtAmount)}`,
      });
      this.audio.stampThud();

      if (this.scene3d) {
        this.scene3d.setCashierState('kesal');
        this.scene3d.dismissCustomer('utang');
      }
      return;
    }

    if (intent.type === 'PAY_DEBT') {
      // Skenario 4: Bayar Utang -> Lunas & +10 poin
      const hadRecordedDebt = profile.debtAmount > 0;
      const settledAmount = hadRecordedDebt ? profile.debtAmount : 10000;

      if (hadRecordedDebt) {
        this.state.totalDebtAmount = Math.max(0, this.state.totalDebtAmount - settledAmount);
        this.state.debtorCount = Math.max(0, this.state.debtorCount - 1);
        profile.debtAmount = 0;
      } else if (this.state.totalDebtAmount >= settledAmount) {
        this.state.totalDebtAmount -= settledAmount;
        this.state.debtorCount = Math.max(0, this.state.debtorCount - 1);
      }

      this.state.cash += settledAmount;
      profile.paidDebtCount += 1;
      profile.points += 10;

      this._setSpeechBubble(
        `Alhamdulillah @${uname} amanah! Kasbon ${formatRupiah(settledAmount)} dicoret dari Buku Utang!`
      );
      this._showStampCard({
        variant: 'success',
        eyebrow: 'KASBON LUNAS',
        title: 'Utang Lunas!',
        subtext: `@${uname} · +${formatRupiah(settledAmount)} · +10 poin`,
      });
      this.audio.chaChing();

      if (this.scene3d) {
        this.scene3d.dismissCustomer('lunas');
      }
      return;
    }

    // Skenario 5: Barang Absurd / Nyeleneh
    profile.points += 1;
    const roastReply = this._buildAbsurdRoast(intent.rawText, uname);

    this._setSpeechBubble(roastReply);
    this._showStampCard({
      variant: 'warning',
      eyebrow: 'BARANG NYELENEH',
      title: 'Salah Alamat Bos!',
      subtext: `@${uname} · +1 poin keaktifan`,
    });
    this.audio.stampThud();

    if (this.scene3d) {
      this.scene3d.setCashierState('kaget');
      this.scene3d.dismissCustomer('pulang');
    }
  }

  /**
   * Menghasilkan roast kocak bervariasi untuk permintaan barang nyeleneh.
   */
  _buildAbsurdRoast(rawText, username) {
    const lower = String(rawText || '').toLowerCase();

    if (lower.includes('ayam panggang') || lower.includes('ngawi')) {
      return `Waduh @${username}, di sini cuma jual kebutuhan 24 jam, kalau mau Ayam Panggang khas Ngawi cari di alun-alun sana!`;
    }
    if (lower.includes('pacar') || lower.includes('jodoh')) {
      return `Et dah @${username}, ini Warung Madura bukan biro jodoh! Beli kopi saset dulu biar sadar!`;
    }
    if (lower.includes('helikopter') || lower.includes('pesawat')) {
      return `Parkirannya aja cuma muat motor matic @${username}, malah nyari helikopter di etalase mie!`;
    }
    if (lower.includes('iphone') || lower.includes('skincare')) {
      return `Adanya sabun colek sama pulsa elektrik @${username}, belum buka cabang konter Sultan!`;
    }
    if (lower.includes('seblak') || lower.includes('boba')) {
      return `Kompor seblak lagi libur @${username}, adanya mie instan seduh termos merah nih!`;
    }

    const genericRoasts = [
      `Waduh @${username}, barang aneh gitu nggak masuk rak warung! Beli mie atau kopi aja gih!`,
      `Mbak Warung sampai garuk kepala denger pesanan @${username}, di sini cuma sedia sembako 24 jam!`,
      `Salah warung kayaknya @${username}, di sini adanya beras, galon, sama buku utang!`,
    ];
    return genericRoasts[Math.floor(Math.random() * genericRoasts.length)];
  }

  /**
   * Skenario 6: Menerapkan efek Prioritas VIP Gift TikTok (Kecil / Menengah / Besar).
   */
  _applyVipGiftOutcome(customer, profile) {
    const uname = customer.username;
    const coins = customer.giftCoins;

    if (coins >= 200) {
      // Gift Besar (>= 200 koin): "Borong & Truk VIP"
      this.state.stock += 50;
      this.state.cash += 250000;
      profile.points += 60;
      profile.totalPurchases += 10;

      if (profile.debtAmount > 0) {
        this.state.totalDebtAmount = Math.max(0, this.state.totalDebtAmount - profile.debtAmount);
        this.state.debtorCount = Math.max(0, this.state.debtorCount - 1);
        profile.debtAmount = 0;
        profile.paidDebtCount += 1;
      }

      this._setWarungBannerMode('vip', 5.0);
      this._setSpeechBubble(
        `SULTAN @${uname} BORONG WARUNG! Stok +50, Kas +Rp250.000, lampu pesta menyala!`
      );
      this._showStampCard({
        variant: 'vip',
        eyebrow: `GIFT ${coins} KOIN`,
        title: 'Borong & Truk VIP!',
        subtext: `@${uname} · Stok +50 · +Rp250.000`,
      });
      this.audio.giftFanfare();

      if (this.scene3d) {
        this.scene3d.triggerEventVisual('vip_borong');
        this.scene3d.dismissCustomer('vip');
      }
      return;
    }

    if (coins >= 20) {
      // Gift Menengah (20–199 koin): "Traktir Warga"
      this.state.cash += 50000;
      profile.points += 30;
      profile.totalPurchases += 3;

      // Lunasi 1 utang pelanggan lain di antrean (atau pengirim sendiri)
      let forgivenUser = null;
      for (let i = 0; i < this.queue.length; i += 1) {
        const qProf = this.getOrCreateUserProfile(this.queue[i].username);
        if (qProf.debtAmount > 0) {
          this.state.totalDebtAmount = Math.max(0, this.state.totalDebtAmount - qProf.debtAmount);
          this.state.debtorCount = Math.max(0, this.state.debtorCount - 1);
          qProf.debtAmount = 0;
          qProf.paidDebtCount += 1;
          forgivenUser = this.queue[i].username;
          break;
        }
      }

      if (!forgivenUser && this.state.debtorCount > 0) {
        const relief = Math.min(10000, this.state.totalDebtAmount);
        this.state.totalDebtAmount -= relief;
        this.state.debtorCount = Math.max(0, this.state.debtorCount - 1);
      }

      this._setSpeechBubble(
        forgivenUser
          ? `Berkah @${uname} Traktir Warga! Kas +Rp50.000 & utang @${forgivenUser} dilunasin!`
          : `Berkah @${uname} Traktir Warga! Kas +Rp50.000 & 1 catatan utang warga diputihkan!`
      );
      this._showStampCard({
        variant: 'vip',
        eyebrow: `GIFT ${coins} KOIN`,
        title: 'Traktir Warga!',
        subtext: `@${uname} · +Rp50.000 · +30 poin`,
      });
      this.audio.giftFanfare();

      if (this.scene3d) {
        this.scene3d.triggerGiftEffect('sultan');
        this.scene3d.dismissCustomer('vip');
      }
      return;
    }

    // Gift Kecil (1–19 koin): Melunasi hingga Rp10.000 utang pengirim + +15 poin
    profile.points += 15;
    if (profile.debtAmount > 0) {
      const paid = Math.min(10000, profile.debtAmount);
      profile.debtAmount -= paid;
      this.state.totalDebtAmount = Math.max(0, this.state.totalDebtAmount - paid);
      this.state.cash += paid;
      if (profile.debtAmount === 0) {
        this.state.debtorCount = Math.max(0, this.state.debtorCount - 1);
        profile.paidDebtCount += 1;
      }
      this._setSpeechBubble(
        `Makasih gift-nya @${uname}! Utangmu otomatis kepotong ${formatRupiah(paid)} ya!`
      );
      this._showStampCard({
        variant: 'success',
        eyebrow: `GIFT ${coins} KOIN`,
        title: `Utang Berkurang ${formatRupiah(paid)}`,
        subtext: `@${uname} · +15 poin`,
      });
    } else {
      this.state.cash += 10000;
      this._setSpeechBubble(
        `Makasih banyak sawerannya @${uname}! Mbak masukin +Rp10.000 ke kas warung!`
      );
      this._showStampCard({
        variant: 'vip',
        eyebrow: `GIFT ${coins} KOIN`,
        title: 'Saweran Sultan Kecil!',
        subtext: `@${uname} · +Rp10.000 · +15 poin`,
      });
    }

    this.audio.giftFanfare();
    if (this.scene3d) {
      this.scene3d.triggerGiftEffect('rose');
      this.scene3d.dismissCustomer('vip');
    }
  }

  /**
   * Memicu Event Truk Stok Datang! saat countdown mencapai 0:00.
   */
  _triggerTruckRestockEvent() {
    this.state.truckCountdown = 180; // Siklus berikutnya 3:00
    this.state.stock += 35;
    this._saveState();

    this._setWarungBannerMode('restok', 6.0);
    this._setSpeechBubble(
      'Tin-tiin! Truk Stok Datang bawa muatan baru! Stok etalase langsung nambah +35!'
    );
    this.audio.truckHorn();

    if (this.scene3d) {
      this.scene3d.triggerEventVisual('restock');
    }
    this.renderMetricsHud();
  }

  // ==========================================================================
  // PEMBARUAN TAMPILAN DOM HUD & OVERLAY
  // ==========================================================================

  /**
   * Mengubah pil status kanan atas ("BUKA" | "RESTOK!" | "VIP BORONG").
   */
  _setWarungBannerMode(mode, durationSec = 0) {
    this.warungBannerMode = mode;
    this.warungBannerTimer = durationSec;

    if (this.dom.appViewport) {
      this.dom.appViewport.setAttribute('data-warung-state', mode);
    }
    if (!this.dom.statusPill || !this.dom.statusText) return;

    this.dom.statusPill.classList.remove('status-pill--buka', 'status-pill--restok', 'status-pill--vip');
    if (mode === 'restok') {
      this.dom.statusPill.classList.add('status-pill--restok');
      this.dom.statusText.textContent = 'RESTOK!';
    } else if (mode === 'vip') {
      this.dom.statusPill.classList.add('status-pill--vip');
      this.dom.statusText.textContent = 'VIP BORONG';
    } else {
      this.dom.statusPill.classList.add('status-pill--buka');
      this.dom.statusText.textContent = 'BUKA';
    }
  }

  /**
   * Memperbarui teks balon dialog Mbak Warung dengan animasi pop-in ulang.
   */
  _setSpeechBubble(message) {
    if (this.dom.speechText) {
      this.dom.speechText.textContent = message;
    }
    if (this.dom.speechBubble) {
      this.dom.speechBubble.classList.remove('is-visible');
      // Paksa reflow ringan agar animasi pop-in terpicu ulang saat dialog berganti
      void this.dom.speechBubble.offsetWidth;
      this.dom.speechBubble.classList.add('is-visible');
    }
    this.audio.speakDialogue(message);
  }

  /**
   * Menampilkan kartu stempel miring (-5deg) hasil transaksi.
   */
  _showStampCard({ variant = 'success', eyebrow = 'STATUS TRANSAKSI', title = '', subtext = '' }) {
    const card = this.dom.stampCard;
    if (!card) return;

    card.classList.remove('stamp-card--warning', 'stamp-card--success', 'stamp-card--vip', 'is-visible');
    if (variant === 'warning') {
      card.classList.add('stamp-card--warning');
    } else if (variant === 'vip') {
      card.classList.add('stamp-card--vip');
    } else {
      card.classList.add('stamp-card--success');
    }

    if (this.dom.stampBadge) this.dom.stampBadge.textContent = eyebrow;
    if (this.dom.stampTitle) this.dom.stampTitle.textContent = title;
    if (this.dom.stampSubtext) this.dom.stampSubtext.textContent = subtext;

    void card.offsetWidth;
    card.classList.add('is-visible');
  }

  _hideStampCard() {
    if (this.dom.stampCard) {
      this.dom.stampCard.classList.remove('is-visible');
    }
  }

  /**
   * Merender seluruh komponen HUD (Metrik, Antrean, Ekonomi, Loyalitas).
   */
  renderFullHud() {
    this.renderMetricsHud();
    this.renderQueueHud();
    this.renderEconomyHud();
    this.renderLoyaltyHud();
  }

  renderMetricsHud() {
    if (this.dom.clock) {
      this.dom.clock.textContent = formatGameClock(this.state.gameMinutes);
    }
    if (this.dom.stock) {
      this.dom.stock.textContent = String(this.state.stock);
    }
    if (this.dom.cash) {
      this.dom.cash.textContent = formatRupiah(this.state.cash);
    }

    // Progres Like relatif terhadap siklus 500 like saat ini
    const prevMilestone = Math.max(0, this.state.likeGoal - 500);
    const segmentProgress = Math.max(0, this.state.likes - prevMilestone);
    const pct = Math.min(100, Math.max(0, (segmentProgress / 500) * 100));

    if (this.dom.likeText) {
      this.dom.likeText.textContent = `${this.state.likes}/${this.state.likeGoal}`;
    }
    if (this.dom.likeBar) {
      this.dom.likeBar.style.width = `${pct.toFixed(1)}%`;
    }
    if (this.dom.likeProgressWrapper) {
      this.dom.likeProgressWrapper.setAttribute('aria-valuemax', String(this.state.likeGoal));
      this.dom.likeProgressWrapper.setAttribute('aria-valuenow', String(this.state.likes));
    }

    const activeName = this.activeCustomer ? this.activeCustomer.username : 'Menunggu...';
    if (this.dom.servedUser) {
      this.dom.servedUser.textContent = activeName;
    }
    if (this.dom.customerNameText) {
      this.dom.customerNameText.textContent = activeName;
    }
  }

  renderQueueHud() {
    const container = this.dom.queueContainer;
    if (!container) return;

    const visibleItems = this.queue.slice(0, 5);
    container.innerHTML = '';

    visibleItems.forEach((item, index) => {
      const chip = document.createElement('span');
      chip.className = 'queue-chip';
      chip.setAttribute('data-rank', String(index + 1));

      const rankEl = document.createElement('b');
      rankEl.textContent = String(index + 1);

      const labelText = document.createTextNode(
        item.isVip ? ` 👑${item.username}` : ` ${item.username}`
      );
      chip.append(rankEl, labelText);
      container.appendChild(chip);
    });

    const overflowCount = Math.max(0, this.queue.length - 5);
    if (this.dom.queueOverflow) {
      if (overflowCount > 0) {
        this.dom.queueOverflow.textContent = `+${overflowCount}`;
        this.dom.queueOverflow.classList.remove('is-hidden');
      } else {
        this.dom.queueOverflow.classList.add('is-hidden');
      }
    }
  }

  renderEconomyHud() {
    if (this.dom.debtSummary) {
      this.dom.debtSummary.textContent = `${formatRupiah(this.state.totalDebtAmount)} · ${this.state.debtorCount} orang`;
    }
    if (this.dom.nextEvent) {
      this.dom.nextEvent.textContent = `Truk Stok Datang! ${formatCountdown(this.state.truckCountdown)}`;
    }
  }

  renderLoyaltyHud() {
    const activeName = this.activeCustomer ? this.activeCustomer.username : 'darren.cahyadi8';
    const profile = this.getOrCreateUserProfile(activeName);
    const currentTier = this._recalculateUserTier(profile);

    // Update 5 segmen jenjang loyalitas
    this.dom.loyaltySteps.forEach((stepEl, idx) => {
      stepEl.classList.remove('is-completed', 'is-active');
      if (idx < currentTier) {
        stepEl.classList.add('is-completed');
      } else if (idx === currentTier) {
        stepEl.classList.add('is-active');
      }
    });

    if (!this.dom.loyaltyTarget) return;

    if (currentTier >= LOYALTY_TIERS.length - 1 && profile.debtAmount <= 0) {
      this.dom.loyaltyTarget.textContent = `${activeName} · Kasta tertinggi ${LOYALTY_TIERS[4]}!`;
      return;
    }

    const nextTierIndex = Math.min(LOYALTY_TIERS.length - 1, currentTier + 1);
    const nextTierName = LOYALTY_TIERS[nextTierIndex];

    if (profile.debtAmount > 0) {
      const remainingDebts = Math.max(1, Math.ceil(profile.debtAmount / 10000));
      this.dom.loyaltyTarget.textContent = `${activeName} · ${remainingDebts} utang lunas lagi menuju ${nextTierName}`;
    } else {
      const nextThreshold = TIER_POINT_THRESHOLDS[nextTierIndex];
      const pointsNeeded = Math.max(1, nextThreshold - profile.points);
      this.dom.loyaltyTarget.textContent = `${activeName} · ${pointsNeeded} poin lagi menuju ${nextTierName}`;
    }
  }
}

// Inisialisasi tunggal saat DOM siap
const gameController = new WarungGameController();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => gameController.init());
} else {
  gameController.init();
}

// Ekspos ke global window agar mudah diinspeksi atau dihubungkan modul eksternal
window.WarungGame = gameController;

export default gameController;
