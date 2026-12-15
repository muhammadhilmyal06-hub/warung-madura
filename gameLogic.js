import { WarungScene3D } from './scene3d.js';

const STORAGE_KEY = 'warung_madura_v1';
const LOYALTY_TIERS = [
  'Pembeli Baru',
  'Pembeli',
  'Pelanggan',
  'Langganan',
  'Langganan Tetap'
];

// Referensi global agar SpeechSynthesisUtterance tidak terpotong Garbage Collector Chrome Android
let activeUtterance = null;

export class AntreanSuara {
  constructor() {
    this.queue = [];
    this.isSpeaking = false;
    this.enabled = false;
    this.voices = [];

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        this.voices = window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) {
      this.reset();
    }
  }

  // Baru selesai (resolve) setelah suara benar-benar habis berbicara
  bicara(teks) {
    return new Promise((resolve) => {
      if (!this.enabled || !('speechSynthesis' in window) || !teks) {
        resolve();
        return;
      }
      this.queue.push({ teks, resolve });
      this._prosesAntrean();
    });
  }

  _prosesAntrean() {
    if (this.isSpeaking || this.queue.length === 0) return;

    this.isSpeaking = true;
    const { teks, resolve } = this.queue.shift();

    const utterance = new SpeechSynthesisUtterance(teks);
    utterance.lang = 'id-ID';
    utterance.rate = 1.04;
    utterance.pitch = 1.08;

    const suaraIndo = this.voices.find((v) => v.lang && v.lang.toLowerCase().includes('id'));
    if (suaraIndo) utterance.voice = suaraIndo;

    activeUtterance = utterance;
    let sudahSelesai = false;

    const tandaiSelesai = () => {
      if (sudahSelesai) return;
      sudahSelesai = true;
      clearTimeout(timerPengaman);
      activeUtterance = null;
      this.isSpeaking = false;

      resolve();
      this._prosesAntrean();
    };

    utterance.onend = tandaiSelesai;
    utterance.onerror = tandaiSelesai;

    // Pengaman apabila Chrome Android macet memicu event onend
    const batasWaktu = Math.max(2500, teks.length * 125 + 2200);
    const timerPengaman = setTimeout(() => {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
      tandaiSelesai();
    }, batasWaktu);

    try {
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      tandaiSelesai();
    }
  }

  reset() {
    this.queue = [];
    this.isSpeaking = false;
    activeUtterance = null;
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }
}

function formatRupiahCompact(num) {
  if (num >= 1000000) {
    return `Rp${(num / 1000000).toFixed(2).replace('.', ',')}jt`;
  }
  if (num >= 100000) {
    return `Rp${(num / 1000).toFixed(1)}rb`;
  }
  return `Rp${num.toLocaleString('id-ID')}`;
}

function formatRupiahFull(num) {
  return `Rp${Math.max(0, Math.round(num)).toLocaleString('id-ID')}`;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class WarungGameController {
  constructor() {
    this.dom = {
      canvas: document.getElementById('webgl-canvas'),
      statusPill: document.getElementById('warung-status-pill'),
      statusText: document.getElementById('warung-status-text'),
      jam: document.getElementById('hud-jam'),
      stok: document.getElementById('hud-stok'),
      kas: document.getElementById('hud-kas'),
      likeFill: document.getElementById('hud-like-fill'),
      likeText: document.getElementById('hud-like-text'),
      dilayani: document.getElementById('hud-dilayani'),
      queueList: document.getElementById('hud-queue-list'),
      utang: document.getElementById('hud-utang'),
      nextEvent: document.getElementById('hud-next-event'),
      tagMbak: document.getElementById('tag-mbak'),
      tagCustomer: document.getElementById('tag-customer'),
      dialogBox: document.getElementById('dialog-box'),
      dialogSpeaker: document.getElementById('dialog-speaker'),
      dialogText: document.getElementById('dialog-text'),
      stampCard: document.getElementById('stamp-card'),
      stampTitle: document.getElementById('stamp-title'),
      stampSub: document.getElementById('stamp-sub'),
      loyaltySteps: document.getElementById('loyalty-steps'),
      loyaltyTarget: document.getElementById('loyalty-target')
    };

    this.scene3d = new WarungScene3D(this.dom.canvas, {
      tagMbak: this.dom.tagMbak,
      tagCustomer: this.dom.tagCustomer
    });

    this.suaraWarung = new AntreanSuara();
    this.sfxEnabled = true;
    this.audioCtx = null;

    this.state = this._loadState();
    this.queue = [
      { username: 's.jun08', text: 'beli susu dan mie bayar pake qris', isVip: false },
      { username: 'nurmellyy', text: 'beli kopi hitam 2 bungkus', isVip: false },
      { username: 'havas21', text: 'beli rokok sebatang', isVip: false },
      { username: 'opalteens', text: 'beli token listrik 20rb', isVip: false },
      { username: 'fansberat', text: 'beli beras 2 kilo', isVip: false },
      { username: 'warga_kediri', text: 'beli galon isi ulang', isVip: false }
    ];

    this.isProcessingTurn = false;
    this.activeCustomer = 'darren.cahyadi8';
    this.idleSeconds = 0;

    this.scene3d.start();
    this.scene3d.setTimeOfDay(this.state.jamMinutes);
    this.scene3d.setCustomerAppearance('darren.cahyadi8', 'squint');
    this.scene3d.setCustomerAnimation('reject');

    this._renderHud();
    this._renderLoyalty('darren.cahyadi8');
    this._showInitialShowcase();
    this._startClocks();
    this._startLoop();
  }

  _defaultState() {
    return {
      jamMinutes: 7 * 60 + 7, // 07:07
      stok: 60,
      kas: 331500,
      likes: 174,
      debtTotal: 175000,
      debtCount: 43,
      truckCountdown: 70, // 1:10
      users: {
        'darren.cahyadi8': {
          points: 2,
          debtAmount: 10000,
          paidDebtCount: 0,
          totalPurchases: 0
        }
      }
    };
  }

  _loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...this._defaultState(), ...parsed };
      }
    } catch (_) {}
    return this._defaultState();
  }

  _saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (_) {}
  }

  resetAllData() {
    this.suaraWarung.reset();
    this.state = this._defaultState();
    this._saveState();
    this._renderHud();
    this._renderLoyalty(this.activeCustomer);
  }

  unlockAudio() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  playSfx(type) {
    if (!this.sfxEnabled) return;
    this.unlockAudio();
    if (!this.audioCtx) return;

    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    if (type === 'coin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(987, now);
      osc.frequency.setValueAtTime(1318, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'stamp') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'horn') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.setValueAtTime(277, now + 0.15);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    } else if (type === 'gift') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.08);
      osc.frequency.setValueAtTime(784, now + 0.16);
      osc.frequency.setValueAtTime(1046, now + 0.24);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.55);
    } else {
      // queue ding
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  }

  _getUserProfile(username) {
    if (!this.state.users[username]) {
      this.state.users[username] = {
        points: 0,
        debtAmount: 0,
        paidDebtCount: 0,
        totalPurchases: 0
      };
    }
    return this.state.users[username];
  }

  _computeTierInfo(profile) {
    let tierIndex = 0;
    if (profile.debtAmount === 0 && (profile.paidDebtCount >= 1 || profile.points >= 6)) {
      tierIndex = 1;
    }
    if (tierIndex >= 1 && profile.points >= 20) tierIndex = 2;
    if (tierIndex >= 2 && profile.points >= 50) tierIndex = 3;
    if (tierIndex >= 3 && profile.points >= 100) tierIndex = 4;

    if (tierIndex === 4) {
      return { tierIndex, targetMsg: 'Level maksimal! Pelanggan setia kebanggaan warung' };
    }

    const nextName = LOYALTY_TIERS[tierIndex + 1];
    if (profile.debtAmount > 0) {
      return {
        tierIndex,
        targetMsg: `1 utang lunas (${formatRupiahFull(profile.debtAmount)}) lagi menuju ${nextName}`
      };
    }

    const thresholds = [6, 20, 50, 100];
    const needed = Math.max(1, thresholds[tierIndex] - profile.points);
    return {
      tierIndex,
      targetMsg: `${needed} poin lagi menuju ${nextName}`
    };
  }

  _showInitialShowcase() {
    this.dom.dialogSpeaker.textContent = 'Mbak Warung';
    this.dom.dialogText.textContent =
      'Duh uang mainan kebanyakan nolnya, mending pulang tidur dulu gih Cong!';
    this.dom.dialogBox.classList.remove('hidden');

    this.dom.stampCard.className = 'stamp-card stamp-reject';
    this.dom.stampTitle.textContent = 'Pulang Dulu, Istirahat';
    this.dom.stampSub.textContent = '@darren.cahyadi8 · +2 poin';
    this.dom.stampCard.classList.remove('hidden');
  }

  _startClocks() {
    setInterval(() => {
      // 1 menit simulasi per 1 detik nyata
      this.state.jamMinutes = (this.state.jamMinutes + 1) % (24 * 60);
      this.scene3d.setTimeOfDay(this.state.jamMinutes);

      // Hitung mundur Truk Stok
      this.state.truckCountdown -= 1;
      if (this.state.truckCountdown <= 0) {
        this.state.truckCountdown = 180;
        this.state.stok += 35;
        this.playSfx('horn');
        this._flashWarungStatus('RESTOK! +35', true, 4000);
      }

      if (!this.isProcessingTurn && this.queue.length === 0) {
        this.idleSeconds += 1;
        if (this.idleSeconds >= 7) {
          this.idleSeconds = 0;
          const npcList = [
            { username: 'cak_madura', text: 'beli kopi kapal api sama rokok' },
            { username: 'mbak_kediri', text: 'beli gula 1 kilo dan minyak goreng' },
            { username: 'mas_ngawi', text: 'beli mie goreng 3 bungkus bayar qris' }
          ];
          const pick = npcList[Math.floor(Math.random() * npcList.length)];
          this.enqueueChat(pick.username, pick.text);
        }
      } else {
        this.idleSeconds = 0;
      }

      this._renderHud();
    }, 1000);
  }

  _flashWarungStatus(text, isEvent = true, durationMs = 3500) {
    this.dom.statusText.textContent = text;
    this.dom.statusPill.className = isEvent
      ? 'status-pill status-event'
      : 'status-pill status-open';

    clearTimeout(this._statusTimer);
    if (isEvent) {
      this._statusTimer = setTimeout(() => {
        this.dom.statusText.textContent = 'BUKA';
        this.dom.statusPill.className = 'status-pill status-open';
      }, durationMs);
    }
  }

  addLikes(count = 1) {
    this.state.likes += count;
    while (this.state.likes >= 500) {
      this.state.likes -= 500;
      this.state.kas += 10000;
      this.state.truckCountdown = Math.max(5, this.state.truckCountdown - 30);
      this.playSfx('coin');
      this._flashWarungStatus('500 LIKE! +Rp10rb', true, 3000);
    }
    this._saveState();
    this._renderHud();
  }

  enqueueChat(username, text) {
    const cleanUser = (username || 'penonton').replace(/^@/, '').trim();
    const cleanText = (text || '').trim();
    if (!cleanText) return;

    // Hindari spam beruntun dari user yang sama di antrean
    if (this.queue.some((item) => item.username === cleanUser && !item.isVip)) return;

    this.queue.push({
      type: 'chat',
      username: cleanUser,
      text: cleanText,
      isVip: false
    });
    this.playSfx('queue');
    this._renderHud();
  }

  enqueueGift(username, giftName = 'Gift', coinValue = 1, repeatCount = 1) {
    const cleanUser = (username || 'sultan').replace(/^@/, '').trim();
    const totalCoins = Math.max(1, coinValue * repeatCount);

    // VIP Gift selalu memotong antrean ke urutan paling depan (#1)
    this.queue.unshift({
      type: 'gift',
      username: cleanUser,
      giftName,
      totalCoins,
      isVip: true
    });
    this.playSfx('gift');
    this._renderHud();
  }

  _parseIntent(username, item) {
    const profile = this._getUserProfile(username);

    // 1. Jalur VIP Gift TikTok
    if (item.type === 'gift') {
      const coins = item.totalCoins;
      if (coins >= 200) {
        this.state.stok += 50;
        this.state.kas += 250000;
        profile.points += 60;
        this.scene3d.triggerGiftEffect('large');
        this._flashWarungStatus('VIP BORONG!', true, 5000);
        return {
          mbakExpr: 'happy',
          custExpr: 'happy',
          custAnim: 'happy',
          sfx: 'gift',
          dialog: `Masyaallah Sultan @${username} kirim ${item.giftName}! Stok warung langsung penuh +50 dan kas banjir berkah!`,
          stampType: 'stamp-vip',
          stampTitle: 'Borong & Truk VIP!',
          stampSub: `@${username} · +60 poin`
        };
      } else if (coins >= 20) {
        this.state.kas += 50000;
        profile.points += 30;
        if (this.state.debtCount > 0 && this.state.debtTotal >= 10000) {
          this.state.debtTotal -= 10000;
          this.state.debtCount = Math.max(0, this.state.debtCount - 1);
        }
        this.scene3d.triggerGiftEffect('medium');
        return {
          mbakExpr: 'happy',
          custExpr: 'happy',
          custAnim: 'happy',
          sfx: 'gift',
          dialog: `Terima kasih ${item.giftName}-nya @${username}! Kas naik Rp50.000 sekaligus traktir lunasin utang 1 warga!`,
          stampType: 'stamp-vip',
          stampTitle: 'Traktir Warga!',
          stampSub: `@${username} · +30 poin`
        };
      } else {
        const potongUtang = Math.min(profile.debtAmount, 10000);
        if (potongUtang > 0) {
          profile.debtAmount -= potongUtang;
          this.state.debtTotal = Math.max(0, this.state.debtTotal - potongUtang);
          if (profile.debtAmount === 0) {
            profile.paidDebtCount += 1;
            this.state.debtCount = Math.max(0, this.state.debtCount - 1);
          }
        }
        this.state.kas += 15000;
        profile.points += 15;
        this.scene3d.triggerGiftEffect('small');
        return {
          mbakExpr: 'happy',
          custExpr: 'happy',
          custAnim: 'happy',
          sfx: 'coin',
          dialog: `Makasih gift ${item.giftName} dari @${username}! Langsung dapat jalur VIP dan bonus +15 poin loyalitas!`,
          stampType: 'stamp-vip',
          stampTitle: 'Jalur VIP Gift!',
          stampSub: `@${username} · +15 poin`
        };
      }
    }

    const msg = item.text.toLowerCase();

    // 2. Uang mainan / palsu -> "Pulang Dulu, Istirahat"
    if (/uang mainan|monopoli|palsu|daun/.test(msg)) {
      profile.points += 2;
      return {
        mbakExpr: 'annoyed',
        custExpr: 'squint',
        custAnim: 'reject',
        sfx: 'stamp',
        dialog: 'Duh uang mainan kebanyakan nolnya, mending pulang tidur dulu gih Cong!',
        stampType: 'stamp-reject',
        stampTitle: 'Pulang Dulu, Istirahat',
        stampSub: `@${username} · +2 poin`
      };
    }

    // 3. Bayar / Lunasin Utang
    if (/bayar utang|lunas|bayar bon/.test(msg)) {
      if (profile.debtAmount > 0) {
        const bayar = profile.debtAmount;
        profile.debtAmount = 0;
        profile.paidDebtCount += 1;
        profile.points += 10;
        this.state.kas += bayar;
        this.state.debtTotal = Math.max(0, this.state.debtTotal - bayar);
        this.state.debtCount = Math.max(0, this.state.debtCount - 1);
        return {
          mbakExpr: 'happy',
          custExpr: 'happy',
          custAnim: 'happy',
          sfx: 'coin',
          dialog: `Alhamdulillah utang ${formatRupiahFull(bayar)} lunas! Nah gini dong, pelanggan teladan Warung Madura!`,
          stampType: 'stamp-success',
          stampTitle: 'Utang Lunas!',
          stampSub: `@${username} · +10 poin`
        };
      } else {
        profile.points += 3;
        return {
          mbakExpr: 'happy',
          custExpr: 'happy',
          custAnim: 'happy',
          sfx: 'coin',
          dialog: 'Kamu nggak punya catatan utang kok, malah rajin jajan. Mantap lanjutkan!',
          stampType: 'stamp-success',
          stampTitle: 'Bebas Utang!',
          stampSub: `@${username} · +3 poin`
        };
      }
    }

    // 4. Ngutang / Lupa bawa uang
    if (/utang|ngutang|kasbon|lupa bawa uang|lupa uang|\bbon\b/.test(msg)) {
      const tambahUtang = 10000;
      if (profile.debtAmount === 0) {
        this.state.debtCount += 1;
      }
      profile.debtAmount += tambahUtang;
      profile.points += 1;
      this.state.debtTotal += tambahUtang;
      return {
        mbakExpr: 'annoyed',
        custExpr: 'squint',
        custAnim: 'reject',
        sfx: 'stamp',
        dialog: `Waduh alasan lupa bawa uang lagi! Mbak catet Rp10.000 di Buku Utang ya, besok wajib dilunasin!`,
        stampType: 'stamp-debt',
        stampTitle: 'Masuk Buku Utang!',
        stampSub: `@${username} · Utang ${formatRupiahFull(profile.debtAmount)}`
      };
    }

    // 5. Barang Absurd / Nyeleneh
    if (/ayam|ngawi|seblak|boba|pacar|helikopter|iphone|skincare|pesawat|mobil/.test(msg)) {
      profile.points += 1;
      return {
        mbakExpr: 'annoyed',
        custExpr: 'squint',
        custAnim: 'reject',
        sfx: 'stamp',
        dialog: 'Waduh di sini cuma jual sembako 24 jam, kalau cari itu silakan ke alun-alun sebelah ya!',
        stampType: 'stamp-reject',
        stampTitle: 'Stok Ghaib Tidak Ada',
        stampSub: `@${username} · +1 poin`
      };
    }

    // 6. Belanja Barang Warung (Tunai / QRIS)
    const katalog = [
      { key: /galon|aqua/, nama: 'galon air', harga: 20000, qty: 2 },
      { key: /gas|elpiji/, nama: 'gas elpiji', harga: 22000, qty: 2 },
      { key: /beras/, nama: 'beras', harga: 16000, qty: 2 },
      { key: /minyak/, nama: 'minyak goreng', harga: 18000, qty: 2 },
      { key: /rokok|surya|sampoerna/, nama: 'rokok', harga: 25000, qty: 1 },
      { key: /token|listrik/, nama: 'token listrik', harga: 21500, qty: 1 },
      { key: /susu/, nama: 'susu & mie', harga: 12000, qty: 2 },
      { key: /mie|indomie/, nama: 'mie instan', harga: 7000, qty: 2 },
      { key: /kopi/, nama: 'kopi', harga: 5000, qty: 1 },
      { key: /telur|gula|teh|es/, nama: 'kebutuhan warung', harga: 10000, qty: 1 }
    ];

    const itemCocok = katalog.find((k) => k.key.test(msg));
    const pakaiQris = /qris|scan|transfer/.test(msg);

    if (itemCocok || /beli|pesan|mau/.test(msg)) {
      if (this.state.stok <= 0) {
        return {
          mbakExpr: 'annoyed',
          custExpr: 'squint',
          custAnim: 'reject',
          sfx: 'stamp',
          dialog: 'Waduh stok warung lagi habis total, tunggu Truk Stok datang sebentar lagi ya!',
          stampType: 'stamp-reject',
          stampTitle: 'Stok Lagi Kosong',
          stampSub: `@${username} · Tunggu Restok`
        };
      }

      const produk = itemCocok || { nama: 'jajanan warung', harga: 8000, qty: 1 };
      this.state.stok = Math.max(0, this.state.stok - produk.qty);
      this.state.kas += produk.harga;
      profile.points += 3;
      profile.totalPurchases += 1;

      const dialogText = pakaiQris
        ? `Siap, ${produk.nama} total ${formatRupiahFull(produk.harga)}. Silakan scan QRIS mainan di pojok kanan meja ya!`
        : `Siap ${produk.nama}-nya! Total ${formatRupiahFull(produk.harga)}, terima kasih sudah belanja di Warung Madura!`;

      return {
        mbakExpr: 'happy',
        custExpr: 'happy',
        custAnim: 'happy',
        sfx: 'coin',
        dialog: dialogText,
        stampType: 'stamp-success',
        stampTitle: pakaiQris ? 'Bayar QRIS Sukses!' : 'Transaksi Sukses!',
        stampSub: `@${username} · +3 poin`
      };
    }

    // Komentar sapaan umum
    profile.points += 1;
    return {
      mbakExpr: 'happy',
      custExpr: 'normal',
      custAnim: 'happy',
      sfx: 'queue',
      dialog: `Halo @${username}! Mau beli kopi, mie, gas, atau mau bayar utang nih? Ketik aja di kolom komentar!`,
      stampType: 'stamp-success',
      stampTitle: 'Sapa Warga Warung',
      stampSub: `@${username} · +1 poin`
    };
  }

  async _startLoop() {
    // Tahan tampilan awal 3.5 detik sebelum mulai memproses antrean pertama
    await wait(3500);

    while (true) {
      if (this.queue.length === 0) {
        await wait(300);
        continue;
      }

      this.isProcessingTurn = true;
      const nextItem = this.queue.shift();
      this.activeCustomer = nextItem.username;
      this._renderHud();

      // 1. Sembunyikan dialog lama & pelanggan baru berjalan masuk
      this.dom.dialogBox.classList.add('hidden');
      this.dom.stampCard.classList.add('hidden');
      this.dom.tagCustomer.textContent = nextItem.username;

      this.scene3d.setMbakExpression('normal');
      this.scene3d.setCustomerAppearance(nextItem.username, 'normal');
      this.scene3d.setCustomerAnimation('walkIn');

      await wait(1150);
      this.scene3d.setCustomerAnimation('idle');

      // 2. Evaluasi pesanan & perbarui state warung
      const outcome = this._parseIntent(nextItem.username, nextItem);
      this._saveState();
      this._renderHud();
      this._renderLoyalty(nextItem.username);

      // 3. Tampilkan ekspresi, dialog Mbak Warung, dan stempel hasil
      this.scene3d.setMbakExpression(outcome.mbakExpr);
      this.scene3d.setCustomerExpression(outcome.custExpr);
      this.scene3d.setCustomerAnimation(outcome.custAnim);
      this.playSfx(outcome.sfx);

      this.dom.dialogSpeaker.textContent = 'Mbak Warung';
      this.dom.dialogText.textContent = outcome.dialog;
      this.dom.dialogBox.classList.remove('hidden');

      this.dom.stampCard.className = `stamp-card ${outcome.stampType}`;
      this.dom.stampTitle.textContent = outcome.stampTitle;
      this.dom.stampSub.textContent = outcome.stampSub;
      this.dom.stampCard.classList.remove('hidden');

      // 4. Tunggu suara selesai berbicara sepenuhnya (jika TTS aktif) + jeda baca minimal 3.5 detik
      const minimalBaca = wait(3500);
      const selesaiBicara = this.suaraWarung.bicara(outcome.dialog);
      await Promise.all([minimalBaca, selesaiBicara]);

      // Jeda singkat setelah suara habis sebelum pelanggan keluar
      await wait(700);

      // 5. Pelanggan berbalik keluar
      this.dom.dialogBox.classList.add('hidden');
      this.dom.stampCard.classList.add('hidden');
      this.scene3d.setMbakExpression('normal');
      this.scene3d.setCustomerAnimation('walkOut');
      await wait(1000);

      this.isProcessingTurn = false;
    }
  }

  _renderHud() {
    const h = String(Math.floor(this.state.jamMinutes / 60)).padStart(2, '0');
    const m = String(this.state.jamMinutes % 60).padStart(2, '0');
    this.dom.jam.textContent = `${h}:${m}`;
    this.dom.stok.textContent = String(this.state.stok);
    this.dom.kas.textContent = formatRupiahCompact(this.state.kas);

    const likePct = Math.min(100, (this.state.likes / 500) * 100);
    this.dom.likeFill.style.width = `${likePct.toFixed(1)}%`;
    this.dom.likeText.textContent = `${this.state.likes}/500`;
    this.dom.dilayani.textContent = this.activeCustomer;

    // Render maksimal 5 antrean + sisa
    this.dom.queueList.innerHTML = '';
    const visible = this.queue.slice(0, 5);
    if (visible.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'q-chip';
      empty.textContent = 'Menunggu komentar...';
      this.dom.queueList.appendChild(empty);
    } else {
      visible.forEach((item, idx) => {
        const chip = document.createElement('span');
        chip.className = item.isVip ? 'q-chip vip' : 'q-chip';
        chip.innerHTML = `<b>${idx + 1}</b>${item.username}`;
        this.dom.queueList.appendChild(chip);
      });
      if (this.queue.length > 5) {
        const more = document.createElement('span');
        more.className = 'q-more';
        more.textContent = `+${this.queue.length - 5}`;
        this.dom.queueList.appendChild(more);
      }
    }

    this.dom.utang.textContent = `${formatRupiahFull(this.state.debtTotal)} · ${this.state.debtCount} orang`;

    const mins = Math.floor(this.state.truckCountdown / 60);
    const secs = String(this.state.truckCountdown % 60).padStart(2, '0');
    this.dom.nextEvent.textContent = `Truk Stok Datang! ${mins}:${secs}`;
  }

  _renderLoyalty(username) {
    const profile = this._getUserProfile(username);
    const { tierIndex, targetMsg } = this._computeTierInfo(profile);

    const stepEls = this.dom.loyaltySteps.querySelectorAll('.l-step');
    stepEls.forEach((el) => {
      const idx = Number(el.dataset.tier);
      el.classList.remove('active', 'passed');
      if (idx === tierIndex) el.classList.add('active');
      else if (idx < tierIndex) el.classList.add('passed');
    });

    this.dom.loyaltyTarget.textContent = `${username} · ${targetMsg}`;
  }
}
