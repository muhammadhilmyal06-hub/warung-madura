import { WarungGameController } from './gameLogic.js';

class TikTokBridge {
  constructor(game) {
    this.game = game;
    this.ws = null;
    this.mode = 'SIMULATOR';
    this.manualDisconnect = false;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.giftComboTracker = new Map();

    this._bindUI();
  }

  _bindUI() {
    const drawer = document.getElementById('control-drawer');
    const toggleBtn = document.getElementById('drawer-toggle');
    const closeBtn = document.getElementById('drawer-close');

    toggleBtn.addEventListener('click', () => {
      this.game.unlockAudio();
      drawer.classList.remove('hidden');
    });

    closeBtn.addEventListener('click', () => {
      drawer.classList.add('hidden');
    });

    // Audio & Grafis
    const btnSfx = document.getElementById('btn-toggle-sfx');
    btnSfx.addEventListener('click', () => {
      this.game.unlockAudio();
      this.game.sfxEnabled = !this.game.sfxEnabled;
      btnSfx.textContent = `🔊 Efek Suara: ${this.game.sfxEnabled ? 'ON' : 'OFF'}`;
      btnSfx.classList.toggle('active', this.game.sfxEnabled);
    });

    const btnTts = document.getElementById('btn-toggle-tts');
    btnTts.addEventListener('click', () => {
      this.game.unlockAudio();
      const nextState = !this.game.suaraWarung.enabled;
      this.game.suaraWarung.setEnabled(nextState);
      btnTts.textContent = `🗣️ Suara Mbak: ${nextState ? 'ON' : 'OFF'}`;
      btnTts.classList.toggle('active', nextState);
      if (nextState) {
        this.game.suaraWarung.bicara('Suara Mbak Warung aktif, siap melayani pelanggan!');
      }
    });

    const selectQuality = document.getElementById('select-quality');
    selectQuality.addEventListener('change', (e) => {
      this.game.scene3d.setQuality(e.target.value);
    });

    const btnFullscreen = document.getElementById('btn-fullscreen');
    btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    // Mode Koneksi WebSocket
    const selectSource = document.getElementById('select-source');
    const wsFields = document.getElementById('ws-config-fields');
    const fieldApikey = document.getElementById('field-apikey');
    const fieldWsUrl = document.getElementById('field-ws-url');

    selectSource.addEventListener('change', (e) => {
      this.mode = e.target.value;
      if (this.mode === 'SIMULATOR') {
        wsFields.classList.add('hidden');
        this.disconnect();
        this._setStatus('Status: Mode Simulator Aktif');
      } else {
        wsFields.classList.remove('hidden');
        fieldApikey.classList.toggle('hidden', this.mode === 'CUSTOM_RELAY_WS');
        fieldWsUrl.classList.toggle('hidden', this.mode !== 'CUSTOM_RELAY_WS');
      }
    });

    document.getElementById('btn-connect').addEventListener('click', () => {
      this.game.unlockAudio();
      this.connect();
    });

    document.getElementById('btn-disconnect').addEventListener('click', () => {
      this.disconnect();
    });

    // Tombol Simulator Cepat
    document.querySelectorAll('.sim-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.game.unlockAudio();
        if (btn.dataset.simChat) {
          this.game.enqueueChat(btn.dataset.simUser || 'penonton', btn.dataset.simChat);
        } else if (btn.dataset.simLike) {
          this.game.addLikes(Number(btn.dataset.simLike));
        } else if (btn.dataset.simGift) {
          this.game.enqueueGift(
            'sultan_live',
            btn.dataset.simGift,
            Number(btn.dataset.simCoins || 1),
            1
          );
        }
      });
    });

    document.getElementById('btn-sim-send').addEventListener('click', () => {
      this.game.unlockAudio();
      const user = document.getElementById('sim-user').value.trim() || 'penonton_baru';
      const msgInput = document.getElementById('sim-msg');
      const msg = msgInput.value.trim();
      if (msg) {
        this.game.enqueueChat(user, msg);
        msgInput.value = '';
      }
    });

    document.getElementById('btn-reset-data').addEventListener('click', () => {
      this.game.resetAllData();
      this._setStatus('Status: Data kas, stok & buku utang di-reset.');
    });
  }

  _setStatus(text) {
    const el = document.getElementById('ws-status-text');
    if (el) el.textContent = text;
  }

  disconnect() {
    this.manualDisconnect = true;
    clearTimeout(this.reconnectTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch (_) {}
      this.ws = null;
    }
    this._setStatus('Status: Koneksi diputus.');
  }

  connect() {
    this.disconnect();
    this.manualDisconnect = false;

    const uniqueId = document
      .getElementById('input-username')
      .value.trim()
      .replace(/^@/, '');
    const key = document.getElementById('input-apikey').value.trim();
    const customUrl = document.getElementById('input-custom-ws').value.trim();

    let url = '';
    if (this.mode === 'EULERSTREAM_WS') {
      if (!uniqueId || !key) {
        this._setStatus('Error: Isi Username TikTok dan API/JWT Key dulu!');
        return;
      }
      const authParam = key.startsWith('eyJ') ? 'jwtKey' : 'apiKey';
      url = `wss://ws.eulerstream.com?uniqueId=${encodeURIComponent(uniqueId)}&${authParam}=${encodeURIComponent(key)}`;
    } else if (this.mode === 'TIKTOOL_WS') {
      if (!uniqueId || !key) {
        this._setStatus('Error: Isi Username TikTok dan API Key TikTool!');
        return;
      }
      url = `wss://api.tik.tools?uniqueId=${encodeURIComponent(uniqueId)}&apiKey=${encodeURIComponent(key)}`;
    } else if (this.mode === 'CUSTOM_RELAY_WS') {
      if (!customUrl) {
        this._setStatus('Error: Isi URL WebSocket tujuan!');
        return;
      }
      url = customUrl;
    } else {
      return;
    }

    this._setStatus('Status: Menghubungkan ke server Live...');
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this._setStatus(`Terhubung ke Live @${uniqueId || 'relay'}!`);
    };

    this.ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        this._handlePayload(payload);
      } catch (_) {}
    };

    this.ws.onclose = (ev) => {
      const codeMap = {
        4404: 'Akun belum LIVE! Mulai Live TikTok dulu lalu klik Connect.',
        4005: 'Siaran LIVE telah berakhir.',
        4401: 'Autentikasi gagal (API Key / JWT Key tidak valid).',
        4403: 'Cakupan JWT Key tidak cocok dengan username ini.',
        4429: 'Terlalu banyak koneksi WebSocket aktif.',
        4006: 'Koneksi idle terputus.'
      };

      const msg = codeMap[ev.code] || `Terputus (kode ${ev.code}).`;
      this._setStatus(`Status: ${msg}`);

      const fatalCodes = [4401, 4403, 4404, 4005];
      if (!this.manualDisconnect && !fatalCodes.includes(ev.code)) {
        const delay = Math.min(15000, 1500 * Math.pow(2, this.reconnectAttempts++));
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      }
    };

    this.ws.onerror = () => {
      this._setStatus('Status: Gangguan jaringan WebSocket.');
    };
  }

  _handlePayload(payload) {
    // Format EulerStream bisa berupa array messages atau objek tunggal
    if (Array.isArray(payload?.messages)) {
      payload.messages.forEach((m) => this._routeEvent(m));
    } else {
      this._routeEvent(payload);
    }
  }

  _routeEvent(msg) {
    if (!msg) return;
    const type = msg.type || msg.event || '';
    const data = msg.data || msg;

    // 1. Komentar Chat
    if (type === 'WebcastChatMessage' || type === 'Chat' || type === 'chat') {
      const user = data?.user?.uniqueId || data?.uniqueId || data?.nickname || 'penonton';
      const comment = data?.comment || data?.text || '';
      if (comment) this.game.enqueueChat(user, comment);
      return;
    }

    // 2. Gift TikTok (dengan deduplikasi combo)
    if (type === 'WebcastGiftMessage' || type === 'Gift' || type === 'gift') {
      const user = data?.user?.uniqueId || data?.uniqueId || 'sultan';
      const giftName = data?.giftDetails?.giftName || data?.giftName || 'Gift';
      const diamondCount = Number(data?.giftDetails?.diamondCount ?? data?.diamondCount ?? 1);
      const repeatCount = Number(data?.repeatCount ?? 1);
      const repeatEnd = Boolean(data?.repeatEnd);
      const giftType = Number(data?.giftDetails?.giftType ?? data?.giftType ?? 0);
      const comboKey = `${user}:${data?.groupId || data?.giftId || giftName}`;

      // Jika gift bertipe streak (giftType === 1), hitung selisih atau tunggu repeatEnd
      if (giftType === 1 && !repeatEnd) {
        const prev = this.giftComboTracker.get(comboKey) || 0;
        if (repeatCount > prev) {
          this.giftComboTracker.set(comboKey, repeatCount);
          this.game.enqueueGift(user, giftName, diamondCount, repeatCount - prev);
        }
        return;
      }

      const prev = this.giftComboTracker.get(comboKey) || 0;
      const delta = Math.max(1, repeatCount - prev);
      this.giftComboTracker.delete(comboKey);
      this.game.enqueueGift(user, giftName, diamondCount, delta);
      return;
    }

    // 3. Tap Like
    if (type === 'WebcastLikeMessage' || type === 'Like' || type === 'like') {
      const count = Number(data?.likeCount ?? data?.count ?? 1);
      this.game.addLikes(Math.max(1, count));
    }
  }
}

const game = new WarungGameController();
window.warungBridge = new TikTokBridge(game);
