import * as THREE from 'three';

/**
 * Scratch objects dialokasikan sekali di luar loop requestAnimationFrame
 * untuk mencegah garbage collection spike di GPU/CPU Android.
 */
const _scratchVec3A = new THREE.Vector3();
const _scratchVec3B = new THREE.Vector3();
const _scratchVec3C = new THREE.Vector3();
const _scratchMat4 = new THREE.Matrix4();
const _scratchQuat = new THREE.Quaternion();
const _scratchEuler = new THREE.Euler();
const _scratchScale = new THREE.Vector3();
const _scratchColor = new THREE.Color();

/**
 * Fungsi hash deterministik FNV-1a 32-bit untuk menurunkan tampilan unik
 * pelanggan dari string @username.
 */
function hashUsername(username) {
  const str = String(username || 'penonton').toLowerCase().trim();
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Menghasilkan palet warna deterministik berdasarkan hash username.
 */
function deriveCustomerAppearance(username) {
  const h = hashUsername(username);
  const shirtPalette = [
    0x2563eb, 0xdc2626, 0x059669, 0xd97706,
    0x7c3aed, 0x0891b2, 0xdb2777, 0x4f46e5,
    0xea580c, 0x16a34a, 0x0284c7, 0xbe123c,
  ];
  const pantsPalette = [
    0x1e293b, 0x334155, 0x1d4ed8, 0x3f3f46,
    0x44403c, 0x1e3a8a, 0x27272a, 0x475569,
  ];
  const hairPalette = [
    0x111827, 0x1f2937, 0x3b2f2f, 0x4a2c18,
    0x090d16, 0x5c3a21, 0x292524,
  ];
  const skinPalette = [
    0xf5cba7, 0xeab68c, 0xdca072, 0xf8d5b8, 0xc68859,
  ];

  return {
    shirtColor: shirtPalette[h % shirtPalette.length],
    pantsColor: pantsPalette[(h >>> 4) % pantsPalette.length],
    hairColor: hairPalette[(h >>> 8) % hairPalette.length],
    skinColor: skinPalette[(h >>> 12) % skinPalette.length],
    hasCap: ((h >>> 16) & 3) === 0,
    capColor: shirtPalette[(h >>> 18) % shirtPalette.length],
  };
}

/**
 * Membuat tekstur kanvas lantai keramik kotak-kotak cerah di depan konter.
 */
function createCeramicFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);

  const half = 128;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, half, half);
  ctx.fillRect(half, half, half, half);

  ctx.fillStyle = '#dbeafe';
  ctx.fillRect(half, 0, half, half);
  ctx.fillRect(0, half, half, half);

  // Nat keramik tipis
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, half, half);
  ctx.strokeRect(half, 0, half, half);
  ctx.strokeRect(0, half, half, half);
  ctx.strokeRect(half, half, half, half);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Membuat tekstur kanvas sampul buku tulis utang kecil di tengah meja konter.
 */
function createDebtBookTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Sampul biru khas buku tulis sekolah Indonesia
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 256, 256);

  // Punggung lakban hitam di sisi kiri
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 26, 256);

  // Kotak label putih di tengah
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(48, 44, 176, 92);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 44, 176, 92);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUKU UTANG', 136, 82);

  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('KASBON WARUNG', 136, 114);

  // Garis catatan kecil
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  for (let y = 164; y <= 220; y += 18) {
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(222, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Membuat tekstur dudukan QRIS mainan fiktif dengan pola piksel acak
 * (tanpa finder pattern QR standar agar mustahil dipindai kamera).
 */
function createFakeQrisTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Latar akrilik putih bersih
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 320);

  // Header merah khas stand pembayaran
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QRIS WARUNG', 128, 25);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('MAINAN', 128, 45);

  // Area pola piksel acak deterministik (tanpa sudut finder kotak QR asli)
  const gridOriginX = 48;
  const gridOriginY = 74;
  const cellSize = 10;
  const cols = 16;
  const rows = 16;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(gridOriginX - 6, gridOriginY - 6, cols * cellSize + 12, rows * cellSize + 12);

  let seed = 982451653;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      // Hindari membentuk pola kotak konsentris di pojok
      const isCorner = (r < 4 && c < 4) || (r < 4 && c > 11) || (r > 11 && c < 4);
      const drawDark = isCorner ? ((r + c) % 2 === 0) : ((seed & 1) === 1);
      if (drawDark) {
        ctx.fillStyle = (seed & 4) ? '#1e293b' : '#475569';
        ctx.fillRect(gridOriginX + c * cellSize, gridOriginY + r * cellSize, cellSize - 1, cellSize - 1);
      }
    }
  }

  // Tulisan tegas penanda properti simulasi
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('QRIS WARUNG MAINAN', 128, 266);

  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('PROPERTI GAME · NON-SCAN', 128, 290);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Membuat tekstur bungkus MIE untuk rak tengah di belakang konter.
 */
function createMiePackTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(8, 12, 112, 46);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MIE', 64, 46);

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(14, 70, 100, 18);

  ctx.fillStyle = '#7c2d12';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('GORENG SPESIAL', 64, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Membuat tekstur dasar kotak/saset jajanan untuk InstancedMesh.
 */
function createSachetTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);

  // Strip kilap kemasan
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(0, 0, 128, 20);
  ctx.fillRect(0, 108, 128, 20);

  // Label lingkaran tengah
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.arc(64, 64, 36, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JAJAN', 64, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('24 JAM', 64, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Membuat tekstur papan neon "WARUNG MADURA 24 JAM" di atas etalase.
 */
function createNeonSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#facc15';
  ctx.font = '900 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WARUNG MADURA', 256, 56);

  ctx.fillStyle = '#34d399';
  ctx.font = '800 28px monospace';
  ctx.fillText('BUKA 24 JAM NONSTOP', 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Menggambar ekspresi wajah ke kanvas 128x128 (untuk Mbak Warung maupun Pelanggan).
 * Mendukung: 'normal', 'senang', 'kesal', 'kaget', 'reject' (mata menyipit > <).
 */
function drawFaceToCanvas(canvas, expression = 'normal', skinHex = '#f5cba7') {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 128, 128);

  // Rona pipi halus
  ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
  ctx.beginPath();
  ctx.arc(30, 76, 11, 0, Math.PI * 2);
  ctx.arc(98, 76, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#111827';
  ctx.fillStyle = '#111827';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expression === 'senang') {
    // Mata melengkung bahagia ^ ^
    ctx.beginPath();
    ctx.arc(40, 56, 10, Math.PI, 0, false);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(88, 56, 10, Math.PI, 0, false);
    ctx.stroke();

    // Mulut tersenyum lebar
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(64, 78, 16, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'kesal') {
    // Alis menukik tajam
    ctx.beginPath();
    ctx.moveTo(26, 40);
    ctx.lineTo(50, 48);
    ctx.moveTo(102, 40);
    ctx.lineTo(78, 48);
    ctx.stroke();

    // Mata menyipit tegas
    ctx.fillRect(32, 53, 16, 8);
    ctx.fillRect(80, 53, 16, 8);

    // Mulut cemberut
    ctx.beginPath();
    ctx.arc(64, 94, 14, Math.PI * 1.15, Math.PI * 1.85, false);
    ctx.stroke();
  } else if (expression === 'kaget') {
    // Alis terangkat
    ctx.beginPath();
    ctx.arc(40, 38, 10, Math.PI * 1.1, Math.PI * 1.9, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(88, 38, 10, Math.PI * 1.1, Math.PI * 1.9, false);
    ctx.stroke();

    // Mata bulat besar
    ctx.beginPath();
    ctx.arc(40, 56, 8, 0, Math.PI * 2);
    ctx.arc(88, 56, 8, 0, Math.PI * 2);
    ctx.fill();

    // Mulut O kaget
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(64, 86, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'reject') {
    // Mata menyipit > < saat ditolak ("Pulang Dulu, Istirahat")
    ctx.beginPath();
    ctx.moveTo(30, 46);
    ctx.lineTo(48, 56);
    ctx.lineTo(30, 66);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(98, 46);
    ctx.lineTo(80, 56);
    ctx.lineTo(98, 66);
    ctx.stroke();

    // Mulut bergelombang sedih/pasrah
    ctx.beginPath();
    ctx.moveTo(46, 88);
    ctx.quadraticCurveTo(55, 81, 64, 88);
    ctx.quadraticCurveTo(73, 95, 82, 88);
    ctx.stroke();
  } else {
    // Ekspresi normal ramah ala Roblox blocky
    ctx.beginPath();
    ctx.arc(40, 55, 6.5, 0, Math.PI * 2);
    ctx.arc(88, 55, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Kilau mata putih
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(38, 53, 2.2, 0, Math.PI * 2);
    ctx.arc(86, 53, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Senyum ramah
    ctx.strokeStyle = '#111827';
    ctx.beginPath();
    ctx.arc(64, 76, 13, 0.15 * Math.PI, 0.85 * Math.PI, false);
    ctx.stroke();
  }
}

/**
 * Membuat tekstur blob bayangan lantai semi-transparan untuk mode grafis Low.
 */
function createBlobShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
  grad.addColorStop(0.65, 'rgba(2, 6, 23, 0.25)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  return new THREE.CanvasTexture(canvas);
}

/**
 * Mesin Render 3D Prosedural Warung Madura 24 Jam
 * Dioptimalkan khusus untuk Google Chrome HP Android & TikTok LIVE 9:16.
 */
export class WarungScene3D {
  constructor(canvasElement, options = {}) {
    this.canvas = canvasElement;
    this.quality = options.quality === 'medium' ? 'medium' : 'low';
    this.onFrameTick = typeof options.onFrameTick === 'function' ? options.onFrameTick : null;

    this.renderer = null;
    this.scene = null;
    this.camera = null;

    // Pencahayaan & Siklus Waktu
    this.ambientLight = null;
    this.dirLight = null;
    this.warungBulbLight = null;
    this.neonSignMesh = null;
    this.truckSpotlight = null;
    this.currentHour = 7.12; // 07:07 pagi

    // Grup Karakter Mbak Warung
    this.mbakRig = null;
    this.mbakFaceCanvas = null;
    this.mbakFaceTexture = null;
    this.mbakState = 'idle';
    this.mbakStateTimer = 0;

    // Grup Karakter Pelanggan Aktif
    this.customerRig = null;
    this.customerFaceCanvas = null;
    this.customerFaceTexture = null;
    this.customerSkinHex = '#f5cba7';
    this.customerAnimState = 'hidden'; // 'hidden' | 'walkIn' | 'idleWait' | 'happyJump' | 'rejectSlump'
    this.customerAnimTime = 0;
    this.customerWalkProgress = 0;
    this.customerExitProgress = 0;
    this.activeCustomerUsername = 'darren.cahyadi8';

    // Bayangan Lingkaran Datar (Mode Low)
    this.blobShadowTexture = null;
    this.mbakBlobShadow = null;
    this.customerBlobShadow = null;

    // Efek Partikel Gift & Event Sementara (dikelola dengan .dispose())
    this.activeParticles = [];
    this.truckFlashTimer = 0;
    this.vipFlashTimer = 0;

    // Cache DOM & Bounding Rect untuk Proyeksi 3D -> 2D
    this.projectedLayerEl = document.getElementById('projected-anchors-layer');
    this.mbakPillEl = document.getElementById('anchor-mbak-pill');
    this.mbakBubbleEl = document.getElementById('mbak-speech-bubble');
    this.customerPillEl = document.getElementById('anchor-customer-pill');
    this.cachedCanvasRect = null;
    this.cachedLayerRect = null;

    // Loop & Lifecycle
    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsedTime = 0;
    this.isDisposed = false;

    // Resource tracking untuk pembersihan total saat destroy
    this.sharedResources = [];

    this._handleResize = this._handleResize.bind(this);
    this._animate = this._animate.bind(this);
  }

  /**
   * Menginisialisasi renderer WebGL, adegan warung, karakter, dan memulai loop animasi.
   */
  init() {
    if (!this.canvas) return this;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.quality === 'medium',
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
      depth: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x162032);
    this.scene.fog = new THREE.Fog(0x162032, 6.5, 14.5);

    // Kamera perspektif potret menghadap meja kasir dari sisi pelanggan
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 25);
    this.camera.position.set(0.24, 1.84, 3.42);
    this.camera.lookAt(0, 1.14, -0.25);

    this.blobShadowTexture = createBlobShadowTexture();
    this.sharedResources.push(this.blobShadowTexture);

    this._buildLighting();
    this._buildWarungEnvironment();
    this._buildCounterAndProps();
    this._buildBackShelvesInstanced();
    this._buildMbakWarung();
    this._buildCustomerRig();

    // Terapkan mode kualitas (Low default untuk HP Android)
    this.setQuality(this.quality);

    // Atur pencahayaan awal sesuai jam 07:07
    this.updateTimeOfDay(this.currentHour);

    // Spawn pelanggan awal agar layar langsung hidup saat dibuka
    this.spawnCustomer({ username: this.activeCustomerUsername, immediate: true });

    window.addEventListener('resize', this._handleResize, { passive: true });
    this._handleResize();

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this._animate);
    return this;
  }

  /**
   * Mengatur mode kualitas grafis ('low' atau 'medium') untuk menjaga suhu & FPS HP Android.
   */
  setQuality(level) {
    this.quality = level === 'medium' ? 'medium' : 'low';
    if (!this.renderer) return;

    const dpr = window.devicePixelRatio || 1;
    if (this.quality === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.enabled = false;
      if (this.dirLight) this.dirLight.castShadow = false;
      if (this.mbakBlobShadow) this.mbakBlobShadow.visible = true;
      if (this.customerBlobShadow) {
        this.customerBlobShadow.visible = this.customerAnimState !== 'hidden';
      }
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (this.dirLight) {
        this.dirLight.castShadow = true;
        if (this.dirLight.shadow.mapSize.width !== 512) {
          this.dirLight.shadow.mapSize.set(512, 512);
          if (this.dirLight.shadow.map) {
            this.dirLight.shadow.map.dispose();
            this.dirLight.shadow.map = null;
          }
        }
      }
      if (this.mbakBlobShadow) this.mbakBlobShadow.visible = false;
      if (this.customerBlobShadow) this.customerBlobShadow.visible = false;
    }

    this._handleResize();
  }

  /**
   * Membangun sistem pencahayaan adegan & lampu sorot event.
   */
  _buildLighting() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
    this.dirLight.position.set(2.4, 4.6, 3.2);
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 11;
    this.dirLight.shadow.camera.left = -2.2;
    this.dirLight.shadow.camera.right = 2.2;
    this.dirLight.shadow.camera.top = 2.5;
    this.dirLight.shadow.camera.bottom = -1.0;
    this.dirLight.shadow.bias = -0.001;
    this.scene.add(this.dirLight);

    // Lampu bohlam hangat di dalam kios warung
    this.warungBulbLight = new THREE.PointLight(0xffedd5, 1.1, 6.5, 1.5);
    this.warungBulbLight.position.set(0, 2.15, -0.35);
    this.scene.add(this.warungBulbLight);

    // Lampu sorot truk stok / VIP (aktif saat event)
    this.truckSpotlight = new THREE.PointLight(0x38bdf8, 0, 7.5, 1.4);
    this.truckSpotlight.position.set(-1.5, 2.2, 2.3);
    this.scene.add(this.truckSpotlight);
  }

  /**
   * Membangun lantai keramik cerah, dinding kios, dan papan neon Warung Madura.
   */
  _buildWarungEnvironment() {
    // Lantai keramik kotak-kotak cerah di depan konter
    const floorTex = createCeramicFloorTexture();
    const floorGeo = new THREE.PlaneGeometry(7.5, 7.5);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.45,
      metalness: 0.05,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, 0.5);
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);
    this.sharedResources.push(floorTex, floorGeo, floorMat);

    // Dinding belakang kios warna krem-hijau khas warung
    const backWallGeo = new THREE.BoxGeometry(4.2, 3.2, 0.14);
    const backWallMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.85,
    });
    const backWall = new THREE.Mesh(backWallGeo, backWallMat);
    backWall.position.set(0, 1.6, -1.65);
    backWall.receiveShadow = true;
    this.scene.add(backWall);
    this.sharedResources.push(backWallGeo, backWallMat);

    // Dinding samping kiri & kanan kios
    const sideWallGeo = new THREE.BoxGeometry(0.14, 3.2, 2.1);
    const sideWallMat = new THREE.MeshStandardMaterial({
      color: 0xe7e5e4,
      roughness: 0.85,
    });
    const leftWall = new THREE.Mesh(sideWallGeo, sideWallMat);
    leftWall.position.set(-1.65, 1.6, -0.65);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, sideWallMat);
    rightWall.position.set(1.65, 1.6, -0.65);
    this.scene.add(rightWall);
    this.sharedResources.push(sideWallGeo, sideWallMat);

    // Kanopi / lis atas warung dengan papan neon "WARUNG MADURA 24 JAM"
    const awningGeo = new THREE.BoxGeometry(3.45, 0.44, 0.35);
    const awningMat = new THREE.MeshStandardMaterial({
      color: 0x065f46,
      roughness: 0.5,
    });
    const awningMesh = new THREE.Mesh(awningGeo, awningMat);
    awningMesh.position.set(0, 2.38, -0.15);
    this.scene.add(awningMesh);

    const neonTex = createNeonSignTexture();
    const neonGeo = new THREE.PlaneGeometry(1.75, 0.42);
    const neonMat = new THREE.MeshStandardMaterial({
      map: neonTex,
      emissive: 0xffffff,
      emissiveMap: neonTex,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    this.neonSignMesh = new THREE.Mesh(neonGeo, neonMat);
    this.neonSignMesh.position.set(0, 2.38, 0.035);
    this.scene.add(this.neonSignMesh);
    this.sharedResources.push(awningGeo, awningMat, neonTex, neonGeo, neonMat);
  }

  /**
   * Membangun meja konter krem hangat dan 3 properti wajib di atasnya:
   * 1. Termos merah tutup hitam (kiri)
   * 2. Buku tulis utang kecil (tengah)
   * 3. Dudukan QRIS mainan fiktif (kanan)
   */
  _buildCounterAndProps() {
    const counterGroup = new THREE.Group();
    this.scene.add(counterGroup);

    // Badan meja konter krem hangat
    const bodyGeo = new THREE.BoxGeometry(2.55, 0.88, 0.64);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf3e2c3,
      roughness: 0.65,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.set(0, 0.44, 0);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    counterGroup.add(bodyMesh);

    // Lis kayu cokelat hangat bagian bawah & tengah
    const trimGeo = new THREE.BoxGeometry(2.6, 0.08, 0.68);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.6,
    });
    const bottomTrim = new THREE.Mesh(trimGeo, trimMat);
    bottomTrim.position.set(0, 0.04, 0);
    counterGroup.add(bottomTrim);

    // Daun meja top table krem cerah
    const topGeo = new THREE.BoxGeometry(2.64, 0.06, 0.72);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.45,
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.set(0, 0.91, 0);
    topMesh.receiveShadow = true;
    counterGroup.add(topMesh);

    // Etalase kaca kecil di sisi kiri depan konter
    const glassGeo = new THREE.BoxGeometry(0.68, 0.34, 0.46);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.34,
      roughness: 0.15,
    });
    const glassCase = new THREE.Mesh(glassGeo, glassMat);
    glassCase.position.set(-0.88, 1.11, 0.02);
    counterGroup.add(glassCase);

    this.sharedResources.push(bodyGeo, bodyMat, trimGeo, trimMat, topGeo, topMat, glassGeo, glassMat);

    // --- 1. TERMOS MERAH TUTUP HITAM (SISI KIRI KONTER) ---
    const thermosGroup = new THREE.Group();
    thermosGroup.position.set(-0.46, 0.94, 0.06);
    counterGroup.add(thermosGroup);

    const thermosBodyGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.32, 16);
    const thermosBodyMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.35,
      metalness: 0.15,
    });
    const thermosBody = new THREE.Mesh(thermosBodyGeo, thermosBodyMat);
    thermosBody.position.y = 0.16;
    thermosBody.castShadow = true;
    thermosGroup.add(thermosBody);

    // Cincin perak bahu termos
    const ringGeo = new THREE.CylinderGeometry(0.087, 0.087, 0.03, 16);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.6,
      roughness: 0.25,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.32;
    thermosGroup.add(ringMesh);

    // Tutup hitam termos
    const lidGeo = new THREE.CylinderGeometry(0.068, 0.082, 0.075, 16);
    const lidMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.5,
    });
    const lidMesh = new THREE.Mesh(lidGeo, lidMat);
    lidMesh.position.y = 0.37;
    thermosGroup.add(lidMesh);

    // Pegangan termos hitam
    const handleGeo = new THREE.BoxGeometry(0.025, 0.19, 0.055);
    const handleMesh = new THREE.Mesh(handleGeo, lidMat);
    handleMesh.position.set(-0.1, 0.19, 0);
    thermosGroup.add(handleMesh);

    this.sharedResources.push(thermosBodyGeo, thermosBodyMat, ringGeo, ringMat, lidGeo, lidMat, handleGeo);

    // --- 2. BUKU TULIS UTANG KECIL (TENGAH MEJA KONTER) ---
    const bookTex = createDebtBookTexture();
    const bookGeo = new THREE.BoxGeometry(0.22, 0.022, 0.28);
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
    const coverMat = new THREE.MeshStandardMaterial({ map: bookTex, roughness: 0.55 });
    const bookMaterials = [pageMat, pageMat, coverMat, coverMat, pageMat, pageMat];
    const bookMesh = new THREE.Mesh(bookGeo, bookMaterials);
    bookMesh.position.set(-0.04, 0.951, 0.12);
    bookMesh.rotation.y = 0.14;
    counterGroup.add(bookMesh);

    // Pulpen kecil di atas buku utang
    const penGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.18, 8);
    const penMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
    const penMesh = new THREE.Mesh(penGeo, penMat);
    penMesh.position.set(0.03, 0.968, 0.12);
    penMesh.rotation.set(Math.PI / 2, 0, -0.45);
    counterGroup.add(penMesh);

    this.sharedResources.push(bookTex, bookGeo, pageMat, coverMat, penGeo, penMat);

    // --- 3. DUDUKAN QRIS MAINAN FIKTIF (SISI KANAN KONTER) ---
    const qrisGroup = new THREE.Group();
    qrisGroup.position.set(0.45, 0.94, 0.06);
    qrisGroup.rotation.y = -0.22;
    counterGroup.add(qrisGroup);

    // Alas dudukan akrilik
    const baseGeo = new THREE.BoxGeometry(0.18, 0.02, 0.12);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.01;
    qrisGroup.add(baseMesh);

    // Papan miring QRIS Warung Mainan
    const qrisTex = createFakeQrisTexture();
    const boardGeo = new THREE.BoxGeometry(0.17, 0.22, 0.012);
    const boardSideMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
    const boardFrontMat = new THREE.MeshStandardMaterial({ map: qrisTex, roughness: 0.35 });
    const boardMesh = new THREE.Mesh(boardGeo, [
      boardSideMat, boardSideMat, boardSideMat, boardSideMat, boardFrontMat, boardSideMat,
    ]);
    boardMesh.position.set(0, 0.12, 0);
    boardMesh.rotation.x = -0.18;
    qrisGroup.add(boardMesh);

    this.sharedResources.push(baseGeo, baseMat, qrisTex, boardGeo, boardSideMat, boardFrontMat);
  }

  /**
   * Membangun rak kayu hangat di belakang konter dengan THREE.InstancedMesh
   * untuk puluhan bungkus MIE & kotak/saset warna-warni (1-2 draw call saja).
   */
  _buildBackShelvesInstanced() {
    const shelfWoodMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.72,
    });
    const plankGeo = new THREE.BoxGeometry(2.55, 0.045, 0.34);

    // 3 tingkat papan rak kayu di dinding belakang
    const shelfHeights = [1.05, 1.44, 1.84];
    for (let i = 0; i < shelfHeights.length; i += 1) {
      const plank = new THREE.Mesh(plankGeo, shelfWoodMat);
      plank.position.set(0, shelfHeights[i], -1.42);
      this.scene.add(plank);
    }

    // Tiang vertikal rak kayu
    const postGeo = new THREE.BoxGeometry(0.06, 1.85, 0.34);
    const postPositions = [-1.24, 0, 1.24];
    for (let i = 0; i < postPositions.length; i += 1) {
      const post = new THREE.Mesh(postGeo, shelfWoodMat);
      post.position.set(postPositions[i], 1.12, -1.42);
      this.scene.add(post);
    }

    this.sharedResources.push(shelfWoodMat, plankGeo, postGeo);

    // --- INSTANCED MESH 1: BARISAN BUNGKUS MIE DI RAK TENGAH ---
    const mieTex = createMiePackTexture();
    const mieGeo = new THREE.BoxGeometry(0.145, 0.16, 0.065);
    const mieMat = new THREE.MeshStandardMaterial({
      map: mieTex,
      roughness: 0.48,
    });

    const mieCols = 14;
    const mieRows = 2;
    const mieTotal = mieCols * mieRows;
    const mieInstanced = new THREE.InstancedMesh(mieGeo, mieMat, mieTotal);

    let mieIdx = 0;
    for (let row = 0; row < mieRows; row += 1) {
      const yPos = row === 0 ? 1.16 : 1.55;
      for (let col = 0; col < mieCols; col += 1) {
        const xPos = -1.12 + col * 0.172;
        if (Math.abs(xPos) < 0.09) continue; // hindari tiang tengah rak
        _scratchVec3A.set(xPos, yPos, -1.36);
        _scratchEuler.set(-0.08, 0, 0);
        _scratchQuat.setFromEuler(_scratchEuler);
        _scratchScale.set(1, 1, 1);
        _scratchMat4.compose(_scratchVec3A, _scratchQuat, _scratchScale);
        mieInstanced.setMatrixAt(mieIdx, _scratchMat4);
        mieIdx += 1;
      }
    }
    mieInstanced.count = mieIdx;
    mieInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(mieInstanced);
    this.sharedResources.push(mieTex, mieGeo, mieMat);

    // --- INSTANCED MESH 2: KOTAK & SASET WARNA-WARNI DI DINDING ATAS ---
    const sachetTex = createSachetTexture();
    const sachetGeo = new THREE.BoxGeometry(0.13, 0.17, 0.045);
    const sachetMat = new THREE.MeshStandardMaterial({
      map: sachetTex,
      roughness: 0.4,
    });

    // Warna wajib: biru, kuning, merah, hijau, oranye
    const sachetColors = [
      0x2563eb, // Biru
      0xfacc15, // Kuning
      0xef4444, // Merah
      0x10b981, // Hijau
      0xf97316, // Oranye
    ];

    const topCols = 15;
    const hangingStrips = 4;
    const hangingRows = 4;
    const maxSachets = topCols + hangingStrips * hangingRows;
    const sachetInstanced = new THREE.InstancedMesh(sachetGeo, sachetMat, maxSachets);

    let sIdx = 0;
    // Baris atas di atas rak kayu (y = 1.95)
    for (let c = 0; c < topCols; c += 1) {
      const xPos = -1.14 + c * 0.163;
      _scratchVec3A.set(xPos, 1.95, -1.36);
      _scratchEuler.set(-0.06, 0, 0);
      _scratchQuat.setFromEuler(_scratchEuler);
      _scratchScale.set(1, 1, 1);
      _scratchMat4.compose(_scratchVec3A, _scratchQuat, _scratchScale);
      sachetInstanced.setMatrixAt(sIdx, _scratchMat4);

      _scratchColor.setHex(sachetColors[c % sachetColors.length]);
      sachetInstanced.setColorAt(sIdx, _scratchColor);
      sIdx += 1;
    }

    // Rentengan saset warna-warni menggantung di sisi kiri & kanan atas
    const stripXPositions = [-1.06, -0.88, 0.88, 1.06];
    for (let sx = 0; sx < stripXPositions.length; sx += 1) {
      for (let r = 0; r < hangingRows; r += 1) {
        const yPos = 2.02 - r * 0.19;
        _scratchVec3A.set(stripXPositions[sx], yPos, -0.58);
        _scratchEuler.set(0, sx < 2 ? 0.15 : -0.15, 0);
        _scratchQuat.setFromEuler(_scratchEuler);
        _scratchScale.set(0.88, 0.92, 0.7);
        _scratchMat4.compose(_scratchVec3A, _scratchQuat, _scratchScale);
        sachetInstanced.setMatrixAt(sIdx, _scratchMat4);

        _scratchColor.setHex(sachetColors[(sx + r) % sachetColors.length]);
        sachetInstanced.setColorAt(sIdx, _scratchColor);
        sIdx += 1;
      }
    }

    sachetInstanced.count = sIdx;
    sachetInstanced.instanceMatrix.needsUpdate = true;
    if (sachetInstanced.instanceColor) sachetInstanced.instanceColor.needsUpdate = true;
    this.scene.add(sachetInstanced);
    this.sharedResources.push(sachetTex, sachetGeo, sachetMat);
  }

  /**
   * Membangun karakter Mbak Warung bergaya blocky Roblox di balik konter:
   * - Rambut sanggul hitam
   * - Pensil oranye terselip di sisi kepala
   * - Celemek cokelat-oranye
   * - Wajah kanvas dinamis (normal, senang, kesal, kaget)
   */
  _buildMbakWarung() {
    const root = new THREE.Group();
    root.position.set(-0.22, 0, -0.54);
    this.scene.add(root);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const skinHex = '#f5cba7';
    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.6 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
    const apronMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.6 }); // Celemek cokelat-oranye
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x3f2e26, roughness: 0.75 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 });
    const pencilBodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const pencilTipMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 });

    // Kaki (di balik konter)
    const legGeo = new THREE.BoxGeometry(0.14, 0.52, 0.15);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.08, 0.26, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.08, 0.26, 0);
    bodyGroup.add(leftLeg, rightLeg);

    // Torso baju & celemek cokelat-oranye
    const torsoGeo = new THREE.BoxGeometry(0.34, 0.46, 0.2);
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 0.75, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const apronGeo = new THREE.BoxGeometry(0.31, 0.44, 0.025);
    const apronFront = new THREE.Mesh(apronGeo, apronMat);
    apronFront.position.set(0, 0.73, 0.105);
    bodyGroup.add(apronFront);

    // Tali celemek di bahu
    const strapGeo = new THREE.BoxGeometry(0.045, 0.18, 0.22);
    const leftStrap = new THREE.Mesh(strapGeo, apronMat);
    leftStrap.position.set(-0.1, 0.91, 0);
    const rightStrap = new THREE.Mesh(strapGeo, apronMat);
    rightStrap.position.set(0.1, 0.91, 0);
    bodyGroup.add(leftStrap, rightStrap);

    // Grup Kepala
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.15, 0);
    bodyGroup.add(headGroup);

    this.mbakFaceCanvas = document.createElement('canvas');
    this.mbakFaceCanvas.width = 128;
    this.mbakFaceCanvas.height = 128;
    drawFaceToCanvas(this.mbakFaceCanvas, 'normal', skinHex);

    this.mbakFaceTexture = new THREE.CanvasTexture(this.mbakFaceCanvas);
    this.mbakFaceTexture.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshStandardMaterial({ map: this.mbakFaceTexture, roughness: 0.55 });

    const headGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const headMesh = new THREE.Mesh(headGeo, [
      skinMat, skinMat, hairMat, skinMat, faceMat, hairMat,
    ]);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Rambut hitam bagian atas, samping & sanggul khas Mbak Warung
    const hairTopGeo = new THREE.BoxGeometry(0.34, 0.08, 0.34);
    const hairTop = new THREE.Mesh(hairTopGeo, hairMat);
    hairTop.position.set(0, 0.15, -0.01);
    headGroup.add(hairTop);

    const hairBackGeo = new THREE.BoxGeometry(0.34, 0.28, 0.08);
    const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
    hairBack.position.set(0, 0.02, -0.15);
    headGroup.add(hairBack);

    // Sanggul hitam besar di belakang atas kepala
    const bunGeo = new THREE.BoxGeometry(0.2, 0.2, 0.16);
    const bunMesh = new THREE.Mesh(bunGeo, hairMat);
    bunMesh.position.set(0, 0.12, -0.21);
    headGroup.add(bunMesh);

    // Pensil oranye terselip di sisi kanan kepala
    const pencilGroup = new THREE.Group();
    pencilGroup.position.set(0.175, 0.06, 0.02);
    pencilGroup.rotation.set(0.35, 0, -0.12);
    headGroup.add(pencilGroup);

    const pencilShaftGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.24, 8);
    const pencilShaft = new THREE.Mesh(pencilShaftGeo, pencilBodyMat);
    pencilShaft.rotation.x = Math.PI / 2;
    pencilGroup.add(pencilShaft);

    const pencilTipGeo = new THREE.CylinderGeometry(0.002, 0.013, 0.04, 8);
    const pencilTip = new THREE.Mesh(pencilTipGeo, pencilTipMat);
    pencilTip.rotation.x = Math.PI / 2;
    pencilTip.position.z = 0.14;
    pencilGroup.add(pencilTip);

    // Lengan kiri & kanan dengan pivot bahu
    const armGeo = new THREE.BoxGeometry(0.11, 0.4, 0.12);
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.23, 0.94, 0);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.position.y = -0.17;
    leftArmPivot.add(leftArm);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.23, 0.94, 0);
    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.position.y = -0.17;
    rightArmPivot.add(rightArm);

    bodyGroup.add(leftArmPivot, rightArmPivot);

    // Titik jangkar 3D untuk pil nama & balon dialog
    const headAnchor = new THREE.Object3D();
    headAnchor.position.set(0, 1.46, 0);
    root.add(headAnchor);

    const bubbleAnchor = new THREE.Object3D();
    bubbleAnchor.position.set(0.04, 1.62, 0);
    root.add(bubbleAnchor);

    // Bayangan blob lantai (Mode Low)
    const shadowGeo = new THREE.PlaneGeometry(0.55, 0.55);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.blobShadowTexture,
      transparent: true,
      depthWrite: false,
    });
    this.mbakBlobShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.mbakBlobShadow.rotation.x = -Math.PI / 2;
    this.mbakBlobShadow.position.set(0, 0.005, 0);
    root.add(this.mbakBlobShadow);

    this.mbakRig = {
      root,
      bodyGroup,
      headGroup,
      leftArmPivot,
      rightArmPivot,
      headAnchor,
      bubbleAnchor,
      skinHex,
    };

    this.sharedResources.push(
      skinMat, shirtMat, apronMat, pantsMat, hairMat, pencilBodyMat, pencilTipMat,
      legGeo, torsoGeo, apronGeo, strapGeo, this.mbakFaceTexture, faceMat, headGeo,
      hairTopGeo, hairBackGeo, bunGeo, pencilShaftGeo, pencilTipGeo, armGeo,
      shadowGeo, shadowMat
    );
  }

  /**
   * Membangun rig karakter Pelanggan di depan konter (gaya blocky Roblox).
   * Material baju, celana, rambut, kulit, dan wajah diperbarui setiap spawnCustomer().
   */
  _buildCustomerRig() {
    const root = new THREE.Group();
    root.position.set(0.26, 0, 0.72);
    this.scene.add(root);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf5cba7, roughness: 0.6 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

    // Kaki dengan pivot pinggul untuk animasi berjalan
    const legGeo = new THREE.BoxGeometry(0.135, 0.48, 0.14);
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.08, 0.48, 0);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.y = -0.24;
    leftLeg.castShadow = true;
    leftLegPivot.add(leftLeg);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.08, 0.48, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.y = -0.24;
    rightLeg.castShadow = true;
    rightLegPivot.add(rightLeg);

    bodyGroup.add(leftLegPivot, rightLegPivot);

    // Torso baju pelanggan
    const torsoGeo = new THREE.BoxGeometry(0.33, 0.44, 0.19);
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 0.7, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Kepala pelanggan (menghadap Mbak Warung, sehingga rotasi dasar root menghadap -Z)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.09, 0);
    bodyGroup.add(headGroup);

    this.customerFaceCanvas = document.createElement('canvas');
    this.customerFaceCanvas.width = 128;
    this.customerFaceCanvas.height = 128;
    drawFaceToCanvas(this.customerFaceCanvas, 'normal', '#f5cba7');

    this.customerFaceTexture = new THREE.CanvasTexture(this.customerFaceCanvas);
    this.customerFaceTexture.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshStandardMaterial({ map: this.customerFaceTexture, roughness: 0.55 });

    const headGeo = new THREE.BoxGeometry(0.31, 0.31, 0.31);
    const headMesh = new THREE.Mesh(headGeo, [
      skinMat, skinMat, hairMat, skinMat, faceMat, hairMat,
    ]);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Rambut atas & belakang
    const hairTopGeo = new THREE.BoxGeometry(0.33, 0.08, 0.33);
    const hairTop = new THREE.Mesh(hairTopGeo, hairMat);
    hairTop.position.set(0, 0.145, 0);
    headGroup.add(hairTop);

    // Opsional topi kasual (tampil/sembunyi sesuai hash username)
    const capGroup = new THREE.Group();
    const capCrownGeo = new THREE.BoxGeometry(0.335, 0.09, 0.335);
    const capCrown = new THREE.Mesh(capCrownGeo, capMat);
    capCrown.position.set(0, 0.15, 0);
    const capVisorGeo = new THREE.BoxGeometry(0.28, 0.025, 0.14);
    const capVisor = new THREE.Mesh(capVisorGeo, capMat);
    capVisor.position.set(0, 0.11, 0.21);
    capGroup.add(capCrown, capVisor);
    headGroup.add(capGroup);

    // Lengan dengan pivot bahu
    const armGeo = new THREE.BoxGeometry(0.105, 0.38, 0.115);
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.225, 0.89, 0);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.position.y = -0.16;
    leftArmPivot.add(leftArm);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.225, 0.89, 0);
    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.position.y = -0.16;
    rightArmPivot.add(rightArm);

    bodyGroup.add(leftArmPivot, rightArmPivot);

    // Jangkar 3D di atas kepala pelanggan untuk pil nama kuning
    const headAnchor = new THREE.Object3D();
    headAnchor.position.set(0, 1.38, 0);
    root.add(headAnchor);

    // Bayangan blob lantai (Mode Low)
    const shadowGeo = new THREE.PlaneGeometry(0.52, 0.52);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.blobShadowTexture,
      transparent: true,
      depthWrite: false,
    });
    this.customerBlobShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.customerBlobShadow.rotation.x = -Math.PI / 2;
    this.customerBlobShadow.position.set(0, 0.005, 0);
    root.add(this.customerBlobShadow);

    // Posisi awal & target di depan konter
    this.customerStartPos = new THREE.Vector3(1.28, 0, 1.05);
    this.customerCounterPos = new THREE.Vector3(0.26, 0, 0.72);
    this.customerExitPos = new THREE.Vector3(1.38, 0, 1.15);

    this.customerRig = {
      root,
      bodyGroup,
      headGroup,
      leftLegPivot,
      rightLegPivot,
      leftArmPivot,
      rightArmPivot,
      headAnchor,
      capGroup,
      materials: { skinMat, shirtMat, pantsMat, hairMat, capMat },
    };

    this.sharedResources.push(
      skinMat, shirtMat, pantsMat, hairMat, capMat,
      legGeo, torsoGeo, this.customerFaceTexture, faceMat, headGeo,
      hairTopGeo, capCrownGeo, capVisorGeo, armGeo, shadowGeo, shadowMat
    );
  }

  /**
   * Mengubah ekspresi wajah Mbak Warung ('normal' | 'senang' | 'kesal' | 'kaget')
   * dan gestur tubuhnya.
   */
  setCashierState(state) {
    const mapState = {
      idle: 'normal',
      talking: 'normal',
      happy: 'senang',
      warning: 'kesal',
      normal: 'normal',
      senang: 'senang',
      kesal: 'kesal',
      kaget: 'kaget',
    };
    const faceExpr = mapState[state] || 'normal';
    this.mbakState = state || 'idle';
    this.mbakStateTimer = 0;

    if (this.mbakFaceCanvas && this.mbakFaceTexture && this.mbakRig) {
      drawFaceToCanvas(this.mbakFaceCanvas, faceExpr, this.mbakRig.skinHex);
      this.mbakFaceTexture.needsUpdate = true;
    }
  }

  /**
   * Memunculkan pelanggan baru di depan konter dengan penampilan unik dari hash @username.
   */
  spawnCustomer(customerData = {}) {
    if (!this.customerRig) return;

    const username = customerData.username || 'pembeli_baru';
    this.activeCustomerUsername = username;

    const appearance = deriveCustomerAppearance(username);
    const { skinMat, shirtMat, pantsMat, hairMat, capMat } = this.customerRig.materials;

    shirtMat.color.setHex(appearance.shirtColor);
    pantsMat.color.setHex(appearance.pantsColor);
    hairMat.color.setHex(appearance.hairColor);
    skinMat.color.setHex(appearance.skinColor);
    capMat.color.setHex(appearance.capColor);
    this.customerRig.capGroup.visible = appearance.hasCap;

    this.customerSkinHex = `#${appearance.skinColor.toString(16).padStart(6, '0')}`;
    drawFaceToCanvas(this.customerFaceCanvas, 'normal', this.customerSkinHex);
    this.customerFaceTexture.needsUpdate = true;

    this.customerRig.root.visible = true;
    if (this.customerBlobShadow && this.quality === 'low') {
      this.customerBlobShadow.visible = true;
    }

    // Reset postur tubuh
    this.customerRig.bodyGroup.position.set(0, 0, 0);
    this.customerRig.bodyGroup.rotation.set(0, 0, 0);
    this.customerRig.headGroup.rotation.set(0, 0, 0);

    if (customerData.immediate) {
      this.customerRig.root.position.copy(this.customerCounterPos);
      // Menghadap sedikit serong ke arah Mbak Warung (-0.22, -0.54)
      this.customerRig.root.rotation.y = Math.PI + 0.34;
      this.customerAnimState = 'idleWait';
      this.customerWalkProgress = 1;
    } else {
      this.customerRig.root.position.copy(this.customerStartPos);
      this.customerRig.root.rotation.y = -Math.PI * 0.68;
      this.customerAnimState = 'walkIn';
      this.customerWalkProgress = 0;
    }
    this.customerAnimTime = 0;
  }

  /**
   * Memicu animasi hasil layanan pelanggan:
   * - 'lunas' / 'vip': happyJump (melompat senang) lalu berjalan keluar.
   * - 'utang': mengangguk hormat lalu berjalan keluar.
   * - 'pulang': rejectSlump (wajah menyipit > <, mundur lalu berbalik keluar).
   */
  dismissCustomer(outcome = 'lunas') {
    if (!this.customerRig || this.customerAnimState === 'hidden') return;

    this.customerAnimTime = 0;
    this.customerExitProgress = 0;

    if (outcome === 'pulang') {
      this.customerAnimState = 'rejectSlump';
      drawFaceToCanvas(this.customerFaceCanvas, 'reject', this.customerSkinHex);
      this.customerFaceTexture.needsUpdate = true;
      this.setCashierState('kesal');
    } else {
      this.customerAnimState = 'happyJump';
      drawFaceToCanvas(this.customerFaceCanvas, 'senang', this.customerSkinHex);
      this.customerFaceTexture.needsUpdate = true;
      this.setCashierState('senang');
    }
  }

  /**
   * Memperbarui siklus pencahayaan warung sesuai jam simulasi (0.0 - 24.0):
   * - Pagi/Siang (06:00 - 15:59): Cerah segar
   * - Sore (16:00 - 18:29): Hangat keemasan
   * - Malam (18:30 - 05:59): Suasana malam dengan lampu neon warung menyala terang
   */
  updateTimeOfDay(hourFloat) {
    this.currentHour = ((Number(hourFloat) || 0) % 24 + 24) % 24;
    if (!this.ambientLight || !this.dirLight || !this.scene) return;

    const h = this.currentHour;
    if (h >= 6 && h < 16) {
      // Pagi - Siang Cerah
      this.scene.background.setHex(0x1e293b);
      this.scene.fog.color.setHex(0x1e293b);
      this.ambientLight.color.setHex(0xf8fafc);
      this.ambientLight.intensity = 0.92;
      this.dirLight.color.setHex(0xfffbeb);
      this.dirLight.intensity = 1.3;
      if (this.warungBulbLight) this.warungBulbLight.intensity = 0.65;
      if (this.neonSignMesh) this.neonSignMesh.material.emissiveIntensity = 0.45;
    } else if (h >= 16 && h < 18.5) {
      // Sore Hangat Senja
      this.scene.background.setHex(0x291d24);
      this.scene.fog.color.setHex(0x291d24);
      this.ambientLight.color.setHex(0xffedd5);
      this.ambientLight.intensity = 0.78;
      this.dirLight.color.setHex(0xfb923c);
      this.dirLight.intensity = 1.15;
      if (this.warungBulbLight) this.warungBulbLight.intensity = 1.15;
      if (this.neonSignMesh) this.neonSignMesh.material.emissiveIntensity = 0.85;
    } else {
      // Malam Hari — Lampu Neon Warung 24 Jam Menyala Terang
      this.scene.background.setHex(0x090d16);
      this.scene.fog.color.setHex(0x090d16);
      this.ambientLight.color.setHex(0x93c5fd);
      this.ambientLight.intensity = 0.48;
      this.dirLight.color.setHex(0x60a5fa);
      this.dirLight.intensity = 0.42;
      if (this.warungBulbLight) this.warungBulbLight.intensity = 1.75;
      if (this.neonSignMesh) this.neonSignMesh.material.emissiveIntensity = 1.45;
    }
  }

  /**
   * Memicu efek visual event besar ('normal' | 'restock' | 'vip_borong').
   */
  triggerEventVisual(eventType = 'normal') {
    if (eventType === 'restock') {
      this.truckFlashTimer = 3.2;
      if (this.truckSpotlight) {
        this.truckSpotlight.color.setHex(0x38bdf8);
        this.truckSpotlight.intensity = 4.5;
      }
      this.setCashierState('kaget');
      this.triggerGiftEffect('restock');
    } else if (eventType === 'vip_borong') {
      this.vipFlashTimer = 3.5;
      if (this.truckSpotlight) {
        this.truckSpotlight.color.setHex(0xfacc15);
        this.truckSpotlight.intensity = 5.0;
      }
      this.setCashierState('senang');
      this.triggerGiftEffect('vip');
    } else {
      this.truckFlashTimer = 0;
      this.vipFlashTimer = 0;
      if (this.truckSpotlight) this.truckSpotlight.intensity = 0;
      this.setCashierState('idle');
    }
  }

  /**
   * Memunculkan partikel koin emas / mawar 3D melayang sementara.
   * Setiap partikel dibersihkan otomatis memakai .dispose() setelah selesai.
   */
  triggerGiftEffect(tier = 'rose') {
    if (!this.scene) return;

    const isVip = tier === 'vip' || tier === 'sultan';
    const isRestock = tier === 'restock';
    const count = isVip ? 16 : isRestock ? 12 : 9;

    if (isVip) {
      this.vipFlashTimer = Math.max(this.vipFlashTimer, 2.2);
      if (this.truckSpotlight) {
        this.truckSpotlight.color.setHex(0xfacc15);
        this.truckSpotlight.intensity = 4.2;
      }
    }

    for (let i = 0; i < count; i += 1) {
      let geo;
      let mat;

      if (tier === 'rose') {
        // Kuntum mawar merah prosedural
        geo = new THREE.BoxGeometry(0.065, 0.065, 0.065);
        mat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xf43f5e : 0xe11d48,
          emissive: 0x881337,
          emissiveIntensity: 0.45,
          roughness: 0.35,
        });
      } else if (isRestock) {
        // Kotak kardus suplai stok baru
        geo = new THREE.BoxGeometry(0.08, 0.065, 0.08);
        mat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0369a1,
          emissiveIntensity: 0.4,
          roughness: 0.4,
        });
      } else {
        // Koin emas 3D melayang
        geo = new THREE.CylinderGeometry(0.048, 0.048, 0.014, 12);
        mat = new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xb45309,
          emissiveIntensity: 0.55,
          metalness: 0.65,
          roughness: 0.25,
        });
      }

      const mesh = new THREE.Mesh(geo, mat);
      const angle = (i / count) * Math.PI * 2;
      const radius = 0.18 + (i % 3) * 0.14;
      mesh.position.set(
        Math.cos(angle) * radius,
        1.05 + (i % 4) * 0.08,
        0.18 + Math.sin(angle) * radius
      );
      mesh.rotation.set(Math.PI / 2, angle, 0);
      this.scene.add(mesh);

      this.activeParticles.push({
        mesh,
        geo,
        mat,
        vx: Math.cos(angle) * 0.24,
        vy: 0.85 + (i % 3) * 0.22,
        vz: Math.sin(angle) * 0.2,
        spin: 4.5 + (i % 4),
        age: 0,
        maxAge: 1.35 + (i % 3) * 0.2,
      });
    }
  }

  /**
   * Memperbarui animasi Mbak Warung, Pelanggan, partikel gift, dan lampu event.
   */
  _updateAnimations(dt) {
    // 1. Animasi Idle / Ekspresi Mbak Warung
    if (this.mbakRig) {
      this.mbakStateTimer += dt;
      const breath = Math.sin(this.elapsedTime * 2.6) * 0.012;
      this.mbakRig.bodyGroup.position.y = breath;

      if (this.mbakState === 'talking' || this.mbakState === 'senang') {
        this.mbakRig.headGroup.rotation.z = Math.sin(this.elapsedTime * 7.5) * 0.06;
        this.mbakRig.rightArmPivot.rotation.x = -0.55 + Math.sin(this.elapsedTime * 9.0) * 0.25;
      } else if (this.mbakState === 'kesal') {
        this.mbakRig.headGroup.rotation.y = Math.sin(this.elapsedTime * 11.0) * 0.09;
        this.mbakRig.rightArmPivot.rotation.x = -0.3;
      } else {
        this.mbakRig.headGroup.rotation.z = THREE.MathUtils.lerp(this.mbakRig.headGroup.rotation.z, 0, dt * 6);
        this.mbakRig.headGroup.rotation.y = Math.sin(this.elapsedTime * 1.1) * 0.08;
        this.mbakRig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.mbakRig.rightArmPivot.rotation.x, -0.15, dt * 5);
      }
    }

    // 2. Animasi Karakter Pelanggan (walkIn, idleWait, happyJump, rejectSlump)
    if (this.customerRig && this.customerAnimState !== 'hidden') {
      this.customerAnimTime += dt;
      const rig = this.customerRig;

      if (this.customerAnimState === 'walkIn') {
        this.customerWalkProgress = Math.min(1, this.customerWalkProgress + dt * 1.25);
        // Smoothstep easing untuk jalan masuk
        const t = this.customerWalkProgress;
        const ease = t * t * (3 - 2 * t);

        rig.root.position.lerpVectors(this.customerStartPos, this.customerCounterPos, ease);
        // Ayunan kaki & lengan saat melangkah
        const stride = Math.sin(this.elapsedTime * 11.5) * 0.55 * (1 - ease * 0.4);
        rig.leftLegPivot.rotation.x = stride;
        rig.rightLegPivot.rotation.x = -stride;
        rig.leftArmPivot.rotation.x = -stride * 0.75;
        rig.rightArmPivot.rotation.x = stride * 0.75;
        rig.bodyGroup.position.y = Math.abs(Math.sin(this.elapsedTime * 11.5)) * 0.035;

        // Putar menghadap kasir saat hampir sampai di konter
        const targetYaw = Math.PI + 0.34;
        rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, targetYaw, dt * 6);

        if (this.customerWalkProgress >= 1) {
          this.customerAnimState = 'idleWait';
          this.customerAnimTime = 0;
        }
      } else if (this.customerAnimState === 'idleWait') {
        // Bernapas tenang menunggu dilayani
        const idleBreath = Math.sin(this.elapsedTime * 2.8) * 0.012;
        rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, idleBreath, dt * 8);
        rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(rig.leftLegPivot.rotation.x, 0, dt * 8);
        rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(rig.rightLegPivot.rotation.x, 0, dt * 8);
        rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.x, -0.1, dt * 6);
        rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.x, -0.1, dt * 6);
        rig.headGroup.rotation.y = Math.sin(this.elapsedTime * 1.6) * 0.06;
      } else if (this.customerAnimState === 'happyJump') {
        // Melompat senang saat transaksi berhasil, lalu berjalan keluar
        if (this.customerAnimTime < 0.85) {
          const jumpPhase = (this.customerAnimTime / 0.85) * Math.PI * 2;
          rig.bodyGroup.position.y = Math.abs(Math.sin(jumpPhase)) * 0.22;
          rig.leftArmPivot.rotation.x = -2.4;
          rig.rightArmPivot.rotation.x = -2.4;
        } else {
          this.customerExitProgress = Math.min(1, this.customerExitProgress + dt * 1.35);
          rig.root.position.lerpVectors(this.customerCounterPos, this.customerExitPos, this.customerExitProgress);
          rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, 0.72, dt * 7);

          const walkSwing = Math.sin(this.elapsedTime * 12) * 0.55;
          rig.leftLegPivot.rotation.x = walkSwing;
          rig.rightLegPivot.rotation.x = -walkSwing;
          rig.leftArmPivot.rotation.x = -walkSwing * 0.7;
          rig.rightArmPivot.rotation.x = walkSwing * 0.7;
          rig.bodyGroup.position.y = Math.abs(Math.sin(this.elapsedTime * 12)) * 0.03;

          if (this.customerExitProgress >= 1) {
            this.customerAnimState = 'hidden';
            rig.root.visible = false;
            if (this.customerBlobShadow) this.customerBlobShadow.visible = false;
          }
        }
      } else if (this.customerAnimState === 'rejectSlump') {
        // Wajah > <, bahu terkulai, mundur sebentar lalu berbalik keluar
        if (this.customerAnimTime < 0.55) {
          rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(rig.bodyGroup.rotation.x, 0.16, dt * 8);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, 0.22, dt * 8);
          rig.root.position.z += dt * 0.28;
        } else {
          this.customerExitProgress = Math.min(1, this.customerExitProgress + dt * 1.25);
          rig.root.position.lerpVectors(rig.root.position, this.customerExitPos, dt * 2.4);
          rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, 0.65, dt * 6);

          const slowWalk = Math.sin(this.elapsedTime * 9.5) * 0.45;
          rig.leftLegPivot.rotation.x = slowWalk;
          rig.rightLegPivot.rotation.x = -slowWalk;
          rig.leftArmPivot.rotation.x = 0.15;
          rig.rightArmPivot.rotation.x = 0.15;

          if (this.customerExitProgress >= 1) {
            this.customerAnimState = 'hidden';
            rig.root.visible = false;
            if (this.customerBlobShadow) this.customerBlobShadow.visible = false;
          }
        }
      }
    }

    // 3. Pembaruan & Pembersihan Memori (.dispose()) Partikel Gift Sementara
    for (let i = this.activeParticles.length - 1; i >= 0; i -= 1) {
      const p = this.activeParticles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.scene.remove(p.mesh);
        p.geo.dispose();
        p.mat.dispose();
        this.activeParticles.splice(i, 1);
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.y += p.spin * dt;
        p.mesh.rotation.z += p.spin * 0.6 * dt;
        const fade = 1 - p.age / p.maxAge;
        p.mesh.scale.setScalar(Math.max(0.01, fade));
      }
    }

    // 4. Efek Kilatan Sorot Lampu Truk Restok / VIP
    if (this.truckFlashTimer > 0) {
      this.truckFlashTimer -= dt;
      if (this.truckSpotlight) {
        this.truckSpotlight.intensity = 2.6 + Math.sin(this.elapsedTime * 18) * 2.2;
      }
      if (this.truckFlashTimer <= 0 && this.truckSpotlight) {
        this.truckSpotlight.intensity = 0;
      }
    } else if (this.vipFlashTimer > 0) {
      this.vipFlashTimer -= dt;
      if (this.truckSpotlight) {
        this.truckSpotlight.intensity = 3.2 + Math.sin(this.elapsedTime * 12) * 1.6;
      }
      if (this.vipFlashTimer <= 0 && this.truckSpotlight) {
        this.truckSpotlight.intensity = 0;
      }
    }
  }

  /**
   * Memproyeksikan titik 3D kepala Mbak Warung, balon dialog, dan kepala pelanggan
   * ke koordinat persentase 2D pada DOM overlay tanpa alokasi vektor baru.
   */
  projectAnchors() {
    if (!this.camera || !this.mbakRig || !this.customerRig) return null;

    const cRect = this.cachedCanvasRect || this.canvas.getBoundingClientRect();
    const lRect = this.cachedLayerRect || (this.projectedLayerEl ? this.projectedLayerEl.getBoundingClientRect() : cRect);

    if (!cRect.width || !cRect.height || !lRect.width || !lRect.height) return null;

    // 1. Proyeksi Pil Nama Mbak Warung
    this.mbakRig.headAnchor.getWorldPosition(_scratchVec3A);
    _scratchVec3A.project(this.camera);
    const mbakX = (((_scratchVec3A.x + 1) * 0.5 * cRect.width - lRect.left) / lRect.width) * 100;
    const mbakY = (((1 - _scratchVec3A.y) * 0.5 * cRect.height - lRect.top) / lRect.height) * 100;
    const clampedMbakX = Math.max(18, Math.min(82, mbakX));
    const clampedMbakY = Math.max(8, Math.min(88, mbakY));

    if (this.mbakPillEl) {
      this.mbakPillEl.style.setProperty('--x', `${clampedMbakX.toFixed(1)}%`);
      this.mbakPillEl.style.setProperty('--y', `${clampedMbakY.toFixed(1)}%`);
    }

    // 2. Proyeksi Balon Dialog Putih Mbak Warung
    this.mbakRig.bubbleAnchor.getWorldPosition(_scratchVec3B);
    _scratchVec3B.project(this.camera);
    const bubbleX = (((_scratchVec3B.x + 1) * 0.5 * cRect.width - lRect.left) / lRect.width) * 100;
    const bubbleY = (((1 - _scratchVec3B.y) * 0.5 * cRect.height - lRect.top) / lRect.height) * 100;
    const clampedBubbleX = Math.max(32, Math.min(68, bubbleX + 4));
    const clampedBubbleY = Math.max(2, Math.min(65, bubbleY));

    if (this.mbakBubbleEl) {
      this.mbakBubbleEl.style.setProperty('--x', `${clampedBubbleX.toFixed(1)}%`);
      this.mbakBubbleEl.style.setProperty('--y', `${clampedBubbleY.toFixed(1)}%`);
    }

    // 3. Proyeksi Pil Nama Kuning Pelanggan Aktif
    const isCustomerVisible = this.customerAnimState !== 'hidden' && this.customerRig.root.visible;
    let clampedCustX = 70;
    let clampedCustY = 34;

    if (isCustomerVisible) {
      this.customerRig.headAnchor.getWorldPosition(_scratchVec3C);
      _scratchVec3C.project(this.camera);
      const custX = (((_scratchVec3C.x + 1) * 0.5 * cRect.width - lRect.left) / lRect.width) * 100;
      const custY = (((1 - _scratchVec3C.y) * 0.5 * cRect.height - lRect.top) / lRect.height) * 100;
      clampedCustX = Math.max(20, Math.min(84, custX));
      clampedCustY = Math.max(10, Math.min(88, custY));

      if (this.customerPillEl) {
        this.customerPillEl.classList.remove('is-hidden');
        this.customerPillEl.style.setProperty('--x', `${clampedCustX.toFixed(1)}%`);
        this.customerPillEl.style.setProperty('--y', `${clampedCustY.toFixed(1)}%`);
      }
    } else if (this.customerPillEl) {
      this.customerPillEl.classList.add('is-hidden');
    }

    return {
      mbak: { x: clampedMbakX, y: clampedMbakY, visible: true },
      bubble: { x: clampedBubbleX, y: clampedBubbleY, visible: true },
      customer: { x: clampedCustX, y: clampedCustY, visible: isCustomerVisible },
    };
  }

  /**
   * Menyesuaikan rasio aspek kamera & ukuran renderer saat orientasi atau viewport berubah.
   */
  _handleResize() {
    if (!this.renderer || !this.camera || !this.canvas) return;
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    if (width === 0 || height === 0) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);

    this.cachedCanvasRect = this.canvas.getBoundingClientRect();
    if (this.projectedLayerEl) {
      this.cachedLayerRect = this.projectedLayerEl.getBoundingClientRect();
    }
  }

  /**
   * Loop render utama berbasis requestAnimationFrame dengan delta-time terjaga.
   */
  _animate(timestamp) {
    if (this.isDisposed) return;

    const rawDt = (timestamp - this.lastTimestamp) * 0.001;
    this.lastTimestamp = timestamp;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    this._updateAnimations(dt);
    this.projectAnchors();

    if (this.onFrameTick) {
      this.onFrameTick(dt, this.elapsedTime);
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this._animate);
  }

  /**
   * Membersihkan seluruh geometri, material, tekstur, dan WebGL context saat aplikasi ditutup.
   */
  destroy() {
    this.isDisposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._handleResize);

    for (let i = 0; i < this.activeParticles.length; i += 1) {
      const p = this.activeParticles[i];
      this.scene.remove(p.mesh);
      p.geo.dispose();
      p.mat.dispose();
    }
    this.activeParticles.length = 0;

    for (let i = 0; i < this.sharedResources.length; i += 1) {
      const res = this.sharedResources[i];
      if (res && typeof res.dispose === 'function') {
        res.dispose();
      }
    }
    this.sharedResources.length = 0;

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}

/**
 * Helper inisialisasi cepat untuk digunakan oleh gameLogic.js.
 */
export function initWarungScene3D(canvasElement, options = {}) {
  const instance = new WarungScene3D(canvasElement, options);
  return instance.init();
}
