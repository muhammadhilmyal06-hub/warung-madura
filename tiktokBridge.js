import { WarungGameController } from './gameLogic.js?v=3';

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
    document.getElementById('drawer-toggle').addEventListener('click', () => {
      this.game.unlockAudio();
      drawer.classList.remove('hidden');
    });
    document.getElementById('drawer-close').addEventListener('click', () => {
      drawer.classList.add('hidden');
    });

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
      const next = !this.game.suaraWarung.enabled;
      this.game.suaraWarung.setEnabled(next);
      btnTts.textContent = `🗣️ Suara Mbak: ${next ? 'ON' : 'OFF'}`;
      btnTts.classList.toggle('active', next);
      if (next) {
        this.game.suaraWarung.bicara('Suara Mbak Warung aktif, siap melayani warung malam!');
      }
    });

    document.getElementById('select-quality').addEventListener('change', (e) => {
      this.game.scene3d.setQuality(e.target.value);
    });

    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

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
    document.getElementById('btn-disconnect').addEventListener('click', () => this.disconnect());

    const selectLlmMode = document.getElementById('select-llm-mode');
    const llmFields = document.getElementById('llm-config-fields');
    const proxyField = document.getElementById('llm-proxy-field');
    const byokField = document.getElementById('llm-byok-field');

    selectLlmMode.addEventListener('change', (e) => {
      const m = e.target.value;
      this.game.llmConfig.mode = m;
      llmFields.classList.toggle('hidden', m === 'LOCAL');
      proxyField.classList.toggle('hidden', m !== 'PROXY');
      byokField.classList.toggle('hidden', m !== 'BYOK');
    });

    document.getElementById('select-llm-provider').addEventListener('change', (e) => {
      this.game.llmConfig.provider = e.target.value;
    });
    document.getElementById('input-llm-proxy').addEventListener('input', (e) => {
      this.game.llmConfig.proxyUrl = e.target.value.trim();
    });
    document.getElementById('input-llm-key').addEventListener('input', (e) => {
      this.game.llmConfig.sessionApiKey = e.target.value.trim();
    });

    document.querySelectorAll('.sim-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.game.unlockAudio();
        if (btn.dataset.simChat) {
          this.game.enqueueChat(btn.dataset.simUser || 'penonton', btn.dataset.simChat);
        } else if (btn.dataset.simLike) {
          this.game.addLikes(Number(btn.dataset.simLike));
        } else if (btn.dataset.simGift) {
          this.game.enqueueGift('sultan_malam', btn.dataset.simGift, Number(btn.dataset.simCoins || 1), 1);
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
      this._setStatus('Status: Kas, stok & buku utang di-reset.');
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
      try { this.ws.close(1000); } catch (_) {}
      this.ws = null;
    }
    this._setStatus('Status: Koneksi diputus.');
  }

  async connect() {
    this.disconnect();
    this.manualDisconnect = false;

    const uniqueId = document.getElementById('input-username').value.trim().replace(/^@/, '');
    let keyOrUrl = document.getElementById('input-apikey').value.trim();
    const customUrl = document.getElementById('input-custom-ws').value.trim();

    let url = '';
    if (this.mode === 'EULERSTREAM_WS') {
      if (!uniqueId || !keyOrUrl) {
        this._setStatus('Error: Isi Username TikTok dan API/JWT Key atau URL Worker.');
        return;
      }
      if (keyOrUrl.startsWith('https://')) {
        try {
          this._setStatus('Status: Meminta JWT berumur pendek dari Worker...');
          const sep = keyOrUrl.includes('?') ? '&' : '?';
          const res = await fetch(`${keyOrUrl}${sep}uniqueId=${encodeURIComponent(uniqueId)}`);
          const json = await res.json();
          if (!json.jwtKey) throw new Error('Token kosong');
          keyOrUrl = json.jwtKey;
        } catch (err) {
          this._setStatus(`Error Worker JWT: ${err.message}`);
          return;
        }
      }
      const authParam = keyOrUrl.startsWith('eyJ') ? 'jwtKey' : 'apiKey';
      url = `wss://ws.eulerstream.com?uniqueId=${encodeURIComponent(uniqueId)}&${authParam}=${encodeURIComponent(keyOrUrl)}`;
    } else if (this.mode === 'TIKTOOL_WS') {
      if (!uniqueId || !keyOrUrl) {
        this._setStatus('Error: Isi Username TikTok dan API Key TikTool.');
        return;
      }
      url = `wss://api.tik.tools?uniqueId=${encodeURIComponent(uniqueId)}&apiKey=${encodeURIComponent(keyOrUrl)}`;
    } else if (this.mode === 'CUSTOM_RELAY_WS') {
      if (!customUrl) {
        this._setStatus('Error: Isi URL WebSocket Relay.');
        return;
      }
      url = customUrl;
    } else {
      return;
    }

    this._setStatus('Status: Menghubungkan ke siaran TikTok...');
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this._setStatus(`Terhubung ke Live @${uniqueId || 'relay'}!`);
    };

    this.ws.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (Array.isArray(payload?.messages)) {
          payload.messages.forEach((m) => this._routeEvent(m));
        } else {
          this._routeEvent(payload);
        }
      } catch (_) {}
    };

    this.ws.onclose = (ev) => {
      const codeMap = {
        4404: 'Akun belum LIVE! Mulai siaran Game Seluler dulu lalu tekan Connect.',
        4005: 'Siaran LIVE telah berakhir.',
        4401: 'Autentikasi gagal (API/JWT Key salah).',
        4403: 'JWT Key tidak diizinkan untuk username ini.',
        4429: 'Terlalu banyak koneksi aktif (rate limit).',
        4006: 'Koneksi idle timeout, menyambung ulang...'
      };
      this._setStatus(`Status: ${codeMap[ev.code] || `Terputus (kode ${ev.code})`}`);

      const fatal = [4401, 4403, 4404, 4005];
      if (!this.manualDisconnect && !fatal.includes(ev.code)) {
        const delay = Math.min(15000, 1500 * Math.pow(2, this.reconnectAttempts++));
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      }
    };

    this.ws.onerror = () => {
      this._setStatus('Status: Gangguan koneksi jaringan.');
    };
  }

  _routeEvent(msg) {
    if (!msg) return;
    const type = msg.type || msg.event || '';
    const data = msg.data || msg;

    if (type === 'WebcastChatMessage' || type === 'Chat' || type === 'chat') {
      const user = data?.user?.uniqueId || data?.uniqueId || data?.nickname || 'penonton';
      const comment = data?.comment || data?.text || '';
      if (comment) this.game.enqueueChat(user, comment);
      return;
    }

    if (type === 'WebcastGiftMessage' || type === 'Gift' || type === 'gift') {
      const user = data?.user?.uniqueId || data?.uniqueId || 'sultan';
      const giftName = data?.giftDetails?.giftName || data?.giftName || 'Gift';
      const diamondCount = Number(data?.giftDetails?.diamondCount ?? data?.diamondCount ?? 1);
      const repeatCount = Number(data?.repeatCount ?? 1);
      const repeatEnd = Boolean(data?.repeatEnd);
      const giftType = Number(data?.giftDetails?.giftType ?? data?.giftType ?? 0);
      const key = `${user}:${data?.groupId || data?.giftId || giftName}`;

      if (giftType === 1 && !repeatEnd) {
        const prev = this.giftComboTracker.get(key) || 0;
        if (repeatCount > prev) {
          this.giftComboTracker.set(key, repeatCount);
          this.game.enqueueGift(user, giftName, diamondCount, repeatCount - prev);
        }
        return;
      }

      const prev = this.giftComboTracker.get(key) || 0;
      const delta = Math.max(1, repeatCount - prev);
      this.giftComboTracker.delete(key);
      this.game.enqueueGift(user, giftName, diamondCount, delta);
      return;
    }

    if (type === 'WebcastLikeMessage' || type === 'Like' || type === 'like') {
      const count = Number(data?.likeCount ?? data?.count ?? 1);
      this.game.addLikes(Math.max(1, count));
    }
  }
}

const game = new WarungGameController();
window.warungBridge = new TikTokBridge(game);
window.__bootOk = true;
