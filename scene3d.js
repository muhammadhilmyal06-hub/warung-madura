import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';

function hashUsername(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Penggabung geometri mandiri tanpa bergantung pada addon BufferGeometryUtils.js
function safeMerge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    totalVerts += parts[i].attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  let offset = 0;

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const count = p.attributes.position.count;
    pos.set(p.attributes.position.array, offset * 3);
    if (p.attributes.normal) norm.set(p.attributes.normal.array, offset * 3);
    if (p.attributes.uv) uv.set(p.attributes.uv.array, offset * 2);
    offset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

  parts.forEach((p, i) => {
    p.dispose();
    if (geos[i] !== p) geos[i].dispose();
  });
  return merged;
}

function createSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#0a1126');
  grad.addColorStop(0.42, '#1a2749');
  grad.addColorStop(0.75, '#2b3e6d');
  grad.addColorStop(1.0, '#182442');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMoonTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(0, 0, 128, 128);
  const craters = [
    [42, 46, 16, 'rgba(217, 198, 150, 0.35)'],
    [80, 38, 11, 'rgba(217, 198, 150, 0.28)'],
    [72, 82, 19, 'rgba(205, 185, 138, 0.32)'],
    [38, 86, 9, 'rgba(217, 198, 150, 0.25)']
  ];
  craters.forEach(([x, y, r, col]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowTexture(innerRgba, outerRgba) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.45, outerRgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGedekTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a47148';
  ctx.fillRect(0, 0, 256, 256);

  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const alt = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = alt ? '#c28d5e' : '#8b5a34';
      if (alt) {
        ctx.fillRect(x + 1, y + 2, step - 2, step - 4);
      } else {
        ctx.fillRect(x + 2, y + 1, step - 4, step - 2);
      }
      ctx.fillStyle = 'rgba(42, 24, 12, 0.35)';
      ctx.fillRect(x, y, step, 1);
      ctx.fillRect(x, y, 1, step);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignCounterTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WARUNG MADURA', 256, 52);

  ctx.fillStyle = '#fde047';
  ctx.font = '800 24px sans-serif';
  ctx.fillText('BUKA 24 JAM', 256, 98);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallNoticeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 244, 148);

  ctx.fillStyle = '#18181b';
  ctx.font = '900 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WARUNG MADURA', 128, 46);
  ctx.font = '800 20px sans-serif';
  ctx.fillStyle = '#dc2626';
  ctx.fillText('BUKA 24 JAM', 128, 82);
  ctx.fillStyle = '#18181b';
  ctx.font = '700 17px sans-serif';
  ctx.fillText('TUTUP PAS KIAMAT', 128, 118);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createQrisToyTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 128, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QRIS MAINAN', 64, 19);

  ctx.fillStyle = '#18181b';
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 6; col++) {
      if ((r * 3 + col) % 2 === 0 || (r + col * 2) % 5 === 0) {
        ctx.fillRect(24 + col * 14, 42 + r * 14, 10, 10);
      }
    }
  }
  ctx.fillStyle = '#52525b';
  ctx.font = '700 11px sans-serif';
  ctx.fillText('SIMULASI', 64, 144);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFaceTexture(expr = 'normal') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = '#18181b';
  ctx.fillStyle = '#18181b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expr === 'squint') {
    ctx.beginPath();
    ctx.moveTo(26, 46); ctx.lineTo(46, 56); ctx.lineTo(26, 66);
    ctx.moveTo(102, 46); ctx.lineTo(82, 56); ctx.lineTo(102, 66);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 98, 15, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (expr === 'happy') {
    ctx.beginPath();
    ctx.arc(38, 56, 10, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(90, 56, 10, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 78, 17, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (expr === 'annoyed') {
    ctx.beginPath();
    ctx.moveTo(24, 38); ctx.lineTo(48, 48);
    ctx.moveTo(104, 38); ctx.lineTo(80, 48);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(38, 58, 6, 0, Math.PI * 2);
    ctx.arc(90, 58, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(48, 90); ctx.lineTo(80, 86);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(38, 54, 6.5, 0, Math.PI * 2);
    ctx.arc(90, 54, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(64, 80, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCatFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(34, 64, 60, 42);

  ctx.fillStyle = '#18181b';
  ctx.fillRect(26, 40, 18, 20);
  ctx.fillRect(84, 40, 18, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(30, 44, 6, 6);
  ctx.fillRect(88, 44, 6, 6);

  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(56, 68, 16, 10);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 78); ctx.lineTo(64, 88);
  ctx.moveTo(52, 92); ctx.lineTo(64, 88); ctx.lineTo(76, 92);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WarungScene3D {
  constructor(canvas, domRefs) {
    this.canvas = canvas;
    this.domRefs = domRefs;
    this.quality = 'low';
    this.targetFps = 30;
    this.frameInterval = 1000 / 30;
    this.lastRenderTime = 0;
    this.isPaused = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x162242);
    this.scene.fog = new THREE.FogExp2(0x182446, 0.042);

    this.camera = new THREE.PerspectiveCamera(
      50,
      window.innerWidth / window.innerHeight,
      0.1,
      45
    );
    this.camera.position.set(-1.65, 1.90, 3.25);
    this.camera.lookAt(0.08, 1.75, -0.45);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'default'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x162242, 1);
    this.renderer.shadowMap.enabled = false;
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.clock = new THREE.Clock();
    this.scratchVec = new THREE.Vector3();
    this.tagPos = new THREE.Vector3();
    this.scratchDummy = new THREE.Object3D();

    this.customerState = 'idle';
    this.customerPos = new THREE.Vector3(-1.10, 0, 1.25);
    this.customerRotY = 2.30;
    this.catHappyTimer = 0;
    this.partyTimer = 0;
    this.activeParticles = [];

    this.faceTextures = {
      normal: createFaceTexture('normal'),
      happy: createFaceTexture('happy'),
      annoyed: createFaceTexture('annoyed'),
      squint: createFaceTexture('squint')
    };

    this._setupLights();
    this._buildNightSkyAndVillage();
    this._buildWarungDiorama();
    this._buildCounterProps();
    this._buildOrangeCat();
    this._buildMbakWarung();
    this._buildCustomer();
    this.setQuality('low');

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      this.isPaused = document.hidden;
      if (!this.isPaused) this.clock.getDelta();
    });
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0x7aa2f7, 0x111827, 0.85);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0x93c5fd, 0.6);
    this.moonLight.position.set(-4.5, 6.0, -2.5);
    this.scene.add(this.moonLight);

    this.hangingLight = new THREE.PointLight(0xffcb6b, 2.5, 7.5, 1.4);
    this.hangingLight.position.set(0.55, 2.16, -0.68);
    this.scene.add(this.hangingLight);
  }

  setQuality(level) {
    this.quality = level;
    if (level === 'high') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.targetFps = 60;
    } else if (level === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      this.targetFps = 30;
    } else {
      this.renderer.setPixelRatio(1.0);
      this.targetFps = 30;
    }
    this.frameInterval = 1000 / this.targetFps;
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _buildNightSkyAndVillage() {
    const skyPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 16),
      new THREE.MeshBasicMaterial({ map: createSkyTexture(), fog: false })
    );
    skyPlane.position.set(2.5, 4.2, -10.5);
    skyPlane.lookAt(this.camera.position.x, 2.8, this.camera.position.z);
    skyPlane.matrixAutoUpdate = false;
    skyPlane.updateMatrix();
    this.scene.add(skyPlane);

    const starCount = 150;
    const posArr = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      posArr[i * 3] = (Math.random() - 0.3) * 18;
      posArr[i * 3 + 1] = 2.0 + Math.random() * 6.5;
      posArr[i * 3 + 2] = -9.5 + Math.random() * 2.5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.085, fog: false })
    );
    stars.matrixAutoUpdate = false;
    stars.updateMatrix();
    this.scene.add(stars);

    const moonMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 24),
      new THREE.MeshBasicMaterial({ map: createMoonTexture(), fog: false })
    );
    moonMesh.position.set(0.56, 2.68, -4.10);
    moonMesh.lookAt(this.camera.position);
    moonMesh.matrixAutoUpdate = false;
    moonMesh.updateMatrix();
    this.scene.add(moonMesh);

    const moonGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(254, 249, 195, 0.72)', 'rgba(186, 230, 253, 0.22)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        fog: false
      })
    );
    moonGlow.position.set(0.56, 2.68, -4.15);
    moonGlow.scale.set(2.9, 2.9, 1);
    moonGlow.matrixAutoUpdate = false;
    moonGlow.updateMatrix();
    this.scene.add(moonGlow);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 18),
      new THREE.MeshLambertMaterial({ color: 0x1e293b })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.matrixAutoUpdate = false;
    ground.updateMatrix();
    this.scene.add(ground);

    const houseGeos = [];
    const addHouse = (x, z, w, h, d) => {
      const body = new THREE.BoxGeometry(w, h, d);
      body.translate(x, h / 2, z);
      houseGeos.push(body);

      const roof = new THREE.ConeGeometry(w * 0.78, 0.95, 4);
      roof.rotateY(Math.PI / 4);
      roof.translate(x, h + 0.45, z);
      houseGeos.push(roof);
    };
    addHouse(0.85, -4.7, 1.9, 1.55, 1.5);
    addHouse(2.35, -5.2, 2.1, 1.75, 1.6);

    const housesMesh = new THREE.Mesh(
      safeMerge(houseGeos),
      new THREE.MeshLambertMaterial({ color: 0x141e38 })
    );
    housesMesh.matrixAutoUpdate = false;
    housesMesh.updateMatrix();
    this.scene.add(housesMesh);

    const winGeo = new THREE.PlaneGeometry(0.18, 0.22);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xfde047, fog: false });
    const winOffsets = [
      [0.45, 1.05, -3.93], [0.66, 1.05, -3.93], [0.45, 0.80, -3.93], [0.66, 0.80, -3.93],
      [1.10, 1.05, -3.93], [1.31, 1.05, -3.93], [1.10, 0.80, -3.93], [1.31, 0.80, -3.93],
      [1.85, 1.15, -4.38], [2.06, 1.15, -4.38], [1.85, 0.90, -4.38], [2.06, 0.90, -4.38]
    ];
    const winInst = new THREE.InstancedMesh(winGeo, winMat, winOffsets.length);
    winOffsets.forEach(([x, y, z], i) => {
      this.scratchDummy.position.set(x, y, z);
      this.scratchDummy.rotation.set(0, 0, 0);
      this.scratchDummy.updateMatrix();
      winInst.setMatrixAt(i, this.scratchDummy.matrix);
    });
    winInst.instanceMatrix.needsUpdate = true;
    winInst.matrixAutoUpdate = false;
    winInst.updateMatrix();
    this.scene.add(winInst);
  }

  _buildWarungDiorama() {
    const woodGeos = [];
    const postCoords = [
      [-0.45, 1.25, -0.35],
      [1.35, 1.25, -0.35],
      [-0.45, 1.32, -1.45],
      [1.35, 1.32, -1.45]
    ];
    postCoords.forEach(([px, py, pz]) => {
      const p = new THREE.BoxGeometry(0.11, 2.55, 0.11);
      p.translate(px, py, pz);
      woodGeos.push(p);
    });

    const counterBase = new THREE.BoxGeometry(1.92, 0.96, 0.68);
    counterBase.translate(0.45, 0.48, -0.35);
    woodGeos.push(counterBase);

    const deck = new THREE.BoxGeometry(2.15, 0.10, 1.45);
    deck.translate(0.45, 0.05, -0.82);
    woodGeos.push(deck);

    const catStool = new THREE.BoxGeometry(0.38, 0.42, 0.36);
    catStool.translate(-0.56, 0.21, 0.16);
    woodGeos.push(catStool);

    const woodMesh = new THREE.Mesh(
      safeMerge(woodGeos),
      new THREE.MeshLambertMaterial({ color: 0x5c3a21 })
    );
    woodMesh.matrixAutoUpdate = false;
    woodMesh.updateMatrix();
    this.scene.add(woodMesh);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.04, 0.08, 0.78),
      new THREE.MeshLambertMaterial({ color: 0xd99b52 })
    );
    counterTop.position.set(0.45, 0.99, -0.35);
    counterTop.matrixAutoUpdate = false;
    counterTop.updateMatrix();
    this.scene.add(counterTop);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(2.40, 0.10, 1.65),
      new THREE.MeshLambertMaterial({ color: 0x451a03 })
    );
    roof.position.set(0.45, 2.56, -0.88);
    roof.rotation.x = 0.14;
    roof.matrixAutoUpdate = false;
    roof.updateMatrix();
    this.scene.add(roof);

    const gedekTex = createGedekTexture();
    const gedekMat = new THREE.MeshLambertMaterial({ map: gedekTex });
    const gedekGeos = [];
    const backGedek = new THREE.BoxGeometry(1.92, 2.40, 0.06);
    backGedek.translate(0.45, 1.30, -1.46);
    gedekGeos.push(backGedek);

    const rightGedek = new THREE.BoxGeometry(0.06, 2.40, 1.15);
    rightGedek.translate(1.36, 1.30, -0.90);
    gedekGeos.push(rightGedek);

    const gedekMesh = new THREE.Mesh(safeMerge(gedekGeos), gedekMat);
    gedekMesh.matrixAutoUpdate = false;
    gedekMesh.updateMatrix();
    this.scene.add(gedekMesh);

    const frontSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 0.34),
      new THREE.MeshBasicMaterial({ map: createSignCounterTexture() })
    );
    frontSign.position.set(0.32, 0.56, 0.00);
    frontSign.matrixAutoUpdate = false;
    frontSign.updateMatrix();
    this.scene.add(frontSign);

    this.clockCanvas = document.createElement('canvas');
    this.clockCanvas.width = 128;
    this.clockCanvas.height = 128;
    this.clockTex = new THREE.CanvasTexture(this.clockCanvas);
    this.clockTex.colorSpace = THREE.SRGBColorSpace;
    this.updateClockFace(23 * 60 + 45);

    const wallClock = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 20),
      new THREE.MeshBasicMaterial({ map: this.clockTex })
    );
    wallClock.position.set(-0.08, 2.02, -1.41);
    wallClock.matrixAutoUpdate = false;
    wallClock.updateMatrix();
    this.scene.add(wallClock);

    const noticeBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.42),
      new THREE.MeshBasicMaterial({ map: createWallNoticeTexture() })
    );
    noticeBoard.position.set(0.95, 1.72, -1.41);
    noticeBoard.matrixAutoUpdate = false;
    noticeBoard.updateMatrix();
    this.scene.add(noticeBoard);

    const lampGeos = [];
    const cord = new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6);
    cord.translate(0.55, 2.46, -0.70);
    lampGeos.push(cord);

    const shade = new THREE.ConeGeometry(0.20, 0.14, 12);
    shade.translate(0.55, 2.27, -0.70);
    lampGeos.push(shade);

    const lampHousing = new THREE.Mesh(
      safeMerge(lampGeos),
      new THREE.MeshLambertMaterial({ color: 0x166534 })
    );
    lampHousing.matrixAutoUpdate = false;
    lampHousing.updateMatrix();
    this.scene.add(lampHousing);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.set(0.55, 2.18, -0.70);
    bulb.matrixAutoUpdate = false;
    bulb.updateMatrix();
    this.scene.add(bulb);

    const bulbGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(254, 240, 138, 0.75)', 'rgba(251, 191, 36, 0.15)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      })
    );
    bulbGlow.position.set(0.55, 2.16, -0.70);
    bulbGlow.scale.set(1.15, 1.15, 1);
    bulbGlow.matrixAutoUpdate = false;
    bulbGlow.updateMatrix();
    this.scene.add(bulbGlow);
  }

  updateClockFace(totalMinutes) {
    const ctx = this.clockCanvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 6;
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
      ctx.lineTo(64 + Math.cos(a) * 53, 64 + Math.sin(a) * 53);
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const mins = totalMinutes % 60;
    const hrs = (totalMinutes / 60) % 12;
    const minAng = (mins / 60) * Math.PI * 2 - Math.PI / 2;
    const hrAng = (hrs / 12) * Math.PI * 2 - Math.PI / 2;

    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(hrAng) * 30, 64 + Math.sin(hrAng) * 30);
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(minAng) * 44, 64 + Math.sin(minAng) * 44);
    ctx.lineWidth = 4;
    ctx.stroke();

    this.clockTex.needsUpdate = true;
  }

  _buildCounterProps() {
    const redPropGeos = [];
    const thermosBody = new THREE.CylinderGeometry(0.085, 0.085, 0.28, 12);
    thermosBody.translate(-0.18, 1.17, -0.22);
    redPropGeos.push(thermosBody);

    const lid1 = new THREE.CylinderGeometry(0.084, 0.084, 0.04, 10);
    lid1.translate(0.72, 1.24, -0.24);
    redPropGeos.push(lid1);

    const redProps = new THREE.Mesh(
      safeMerge(redPropGeos),
      new THREE.MeshLambertMaterial({ color: 0xdc2626 })
    );
    redProps.matrixAutoUpdate = false;
    redProps.updateMatrix();
    this.scene.add(redProps);

    const thermosCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.085, 0.07, 12),
      new THREE.MeshLambertMaterial({ color: 0xe5e7eb })
    );
    thermosCap.position.set(-0.18, 1.34, -0.22);
    thermosCap.matrixAutoUpdate = false;
    thermosCap.updateMatrix();
    this.scene.add(thermosCap);

    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.048, 0.11, 10),
      new THREE.MeshLambertMaterial({ color: 0xf5f5f4 })
    );
    mug.position.set(0.02, 1.085, -0.18);
    mug.matrixAutoUpdate = false;
    mug.updateMatrix();
    this.scene.add(mug);

    const coffeeTop = new THREE.Mesh(
      new THREE.CircleGeometry(0.048, 10),
      new THREE.MeshBasicMaterial({ color: 0x3f2314 })
    );
    coffeeTop.rotation.x = -Math.PI / 2;
    coffeeTop.position.set(0.02, 1.142, -0.18);
    coffeeTop.matrixAutoUpdate = false;
    coffeeTop.updateMatrix();
    this.scene.add(coffeeTop);

    const jar1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.19, 10),
      new THREE.MeshLambertMaterial({ color: 0xfde047 })
    );
    jar1.position.set(0.72, 1.125, -0.24);
    jar1.matrixAutoUpdate = false;
    jar1.updateMatrix();
    this.scene.add(jar1);

    const jar2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.19, 10),
      new THREE.MeshLambertMaterial({ color: 0xfb923c })
    );
    jar2.position.set(0.94, 1.125, -0.32);
    jar2.matrixAutoUpdate = false;
    jar2.updateMatrix();
    this.scene.add(jar2);

    const lid2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.084, 0.04, 10),
      new THREE.MeshLambertMaterial({ color: 0x2563eb })
    );
    lid2.position.set(0.94, 1.24, -0.32);
    lid2.matrixAutoUpdate = false;
    lid2.updateMatrix();
    this.scene.add(lid2);

    const qrisStand = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 0.02),
      new THREE.MeshBasicMaterial({ map: createQrisToyTexture() })
    );
    qrisStand.position.set(1.12, 1.15, -0.16);
    qrisStand.rotation.y = -0.38;
    qrisStand.matrixAutoUpdate = false;
    qrisStand.updateMatrix();
    this.scene.add(qrisStand);
  }

  _buildOrangeCat() {
    this.catGroup = new THREE.Group();
    this.catGroup.position.set(-0.56, 0.42, 0.16);
    this.catGroup.rotation.y = 0.55;

    const orangeMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });
    const darkOrangeMat = new THREE.MeshLambertMaterial({ color: 0xea580c });

    const catGeos = [];
    const body = new THREE.BoxGeometry(0.22, 0.22, 0.28);
    body.translate(0, 0.11, 0);
    catGeos.push(body);

    const head = new THREE.BoxGeometry(0.24, 0.20, 0.22);
    head.translate(0, 0.29, 0.05);
    catGeos.push(head);

    const earL = new THREE.BoxGeometry(0.06, 0.08, 0.05);
    earL.translate(-0.08, 0.42, 0.05);
    catGeos.push(earL);

    const earR = new THREE.BoxGeometry(0.06, 0.08, 0.05);
    earR.translate(0.08, 0.42, 0.05);
    catGeos.push(earR);

    this.catGroup.add(new THREE.Mesh(safeMerge(catGeos), orangeMat));

    const catFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.21, 0.18),
      new THREE.MeshBasicMaterial({ map: createCatFaceTexture(), transparent: true })
    );
    catFace.position.set(0, 0.29, 0.162);
    this.catGroup.add(catFace);

    this.catTail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.05), darkOrangeMat);
    this.catTail.position.set(0, 0.16, -0.15);
    this.catTail.rotation.x = -0.45;
    this.catGroup.add(this.catTail);

    this.scene.add(this.catGroup);
  }

  _createBlockyRig({ shirtColor, pantsColor, hairColor, hasBun = false, hasPencil = false, hasApron = false, mergeLegs = false }) {
    const group = new THREE.Group();
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfcd5b5 });
    const shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor });
    const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });
    const hairMat = new THREE.MeshLambertMaterial({ color: hairColor });

    let leftLeg = null;
    let rightLeg = null;
    if (mergeLegs) {
      const l1 = new THREE.BoxGeometry(0.22, 0.66, 0.24);
      l1.translate(-0.13, 0.33, 0);
      const l2 = new THREE.BoxGeometry(0.22, 0.66, 0.24);
      l2.translate(0.13, 0.33, 0);
      group.add(new THREE.Mesh(safeMerge([l1, l2]), pantsMat));
    } else {
      const legGeo = new THREE.BoxGeometry(0.22, 0.66, 0.24);
      leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(-0.13, 0.33, 0);
      rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(0.13, 0.33, 0);
      group.add(leftLeg, rightLeg);
    }

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.64, 0.28), shirtMat);
    torso.position.set(0, 0.98, 0);
    group.add(torso);

    if (hasApron) {
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.56, 0.04),
        new THREE.MeshLambertMaterial({ color: 0xfef3c7 })
      );
      apron.position.set(0, 0.94, 0.15);
      group.add(apron);
    }

    const armGeo = new THREE.BoxGeometry(0.18, 0.58, 0.20);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.36, 0.99, 0);
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.36, 0.99, 0);
    group.add(leftArm, rightArm);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.56, 0);

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.46), skinMat);
    headGroup.add(headBox);

    const faceMat = new THREE.MeshBasicMaterial({ map: this.faceTextures.normal, transparent: true });
    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.40), faceMat);
    facePlane.position.set(0, 0, 0.235);
    headGroup.add(facePlane);

    const hairGeos = [];
    const hairTop = new THREE.BoxGeometry(0.51, 0.14, 0.50);
    hairTop.translate(0, 0.21, -0.01);
    hairGeos.push(hairTop);

    const hairBack = new THREE.BoxGeometry(0.50, 0.36, 0.12);
    hairBack.translate(0, 0.06, -0.22);
    hairGeos.push(hairBack);

    if (hasBun) {
      const bun = new THREE.BoxGeometry(0.22, 0.20, 0.20);
      bun.translate(0, 0.32, -0.14);
      hairGeos.push(bun);
    }
    headGroup.add(new THREE.Mesh(safeMerge(hairGeos), hairMat));

    if (hasPencil) {
      const pencil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.30, 8),
        new THREE.MeshLambertMaterial({ color: 0xf97316 })
      );
      pencil.position.set(0.28, 0.18, 0.02);
      pencil.rotation.z = -0.35;
      headGroup.add(pencil);
    }

    group.add(headGroup);

    const blobShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 })
    );
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.015;
    group.add(blobShadow);

    return { group, headGroup, faceMat, leftLeg, rightLeg, leftArm, rightArm, shirtMat, pantsMat, hairMat };
  }

  _buildMbakWarung() {
    this.mbakRig = this._createBlockyRig({
      shirtColor: 0xb91c1c,
      pantsColor: 0x3f3f46,
      hairColor: 0x18181b,
      hasBun: true,
      hasPencil: true,
      hasApron: true,
      mergeLegs: true
    });
    this.mbakRig.group.position.set(0.55, 0.08, -0.95);
    this.scene.add(this.mbakRig.group);
  }

  _buildCustomer() {
    this.custRig = this._createBlockyRig({
      shirtColor: 0x15803d,
      pantsColor: 0x1e293b,
      hairColor: 0x18181b
    });
    this.custRig.group.position.copy(this.customerPos);
    this.custRig.group.rotation.y = this.customerRotY;
    this.scene.add(this.custRig.group);
  }

  setMbakExpression(expr) {
    this.mbakRig.faceMat.map = this.faceTextures[expr] || this.faceTextures.normal;
    this.mbakRig.faceMat.needsUpdate = true;
  }

  setCustomerAppearance(username, expr = 'normal') {
    const h = hashUsername(username || 'warga');
    const shirts = [0x15803d, 0x2563eb, 0xdc2626, 0x9333ea, 0xd97706, 0x0d9488, 0xe11d48];
    const pants = [0x1e293b, 0x1e3a8a, 0x3f3f46, 0x292524];
    const hairs = [0x18181b, 0x451a03, 0x27272a];

    this.custRig.shirtMat.color.setHex(shirts[h % shirts.length]);
    this.custRig.pantsMat.color.setHex(pants[(h >> 3) % pants.length]);
    this.custRig.hairMat.color.setHex(hairs[(h >> 6) % hairs.length]);
    this.custRig.faceMat.map = this.faceTextures[expr] || this.faceTextures.normal;
    this.custRig.faceMat.needsUpdate = true;
  }

  setCustomerExpression(expr) {
    this.custRig.faceMat.map = this.faceTextures[expr] || this.faceTextures.normal;
    this.custRig.faceMat.needsUpdate = true;
  }

  setCustomerAnimation(state) {
    this.customerState = state;
    if (state === 'walkIn') {
      this.customerPos.set(-2.35, 0, 2.35);
      this.customerRotY = 2.30;
      this.custRig.group.visible = true;
    } else if (state === 'happy') {
      this.catHappyTimer = 1.6;
    }
  }

  triggerCatJoy() {
    this.catHappyTimer = 2.0;
  }

  triggerGiftEffect(tier = 'small') {
    this.catHappyTimer = 2.5;
    const count = tier === 'large' ? 18 : tier === 'medium' ? 12 : 7;
    const color = tier === 'large' ? 0xfacc15 : tier === 'medium' ? 0x38bdf8 : 0xf43f5e;
    if (tier === 'large') this.partyTimer = 4.2;

    for (let i = 0; i < count; i++) {
      const geo = new THREE.BoxGeometry(0.10, 0.10, 0.10);
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        0.35 + (Math.random() - 0.5) * 1.6,
        1.25 + Math.random() * 0.4,
        -0.35 + (Math.random() - 0.5) * 0.9
      );
      this.scene.add(mesh);

      this.activeParticles.push({
        mesh, geo, mat,
        vy: 1.2 + Math.random() * 1.3,
        vx: (Math.random() - 0.5) * 0.8,
        life: 1.4 + Math.random() * 0.5
      });
    }
  }

  _updateFloatingTag(el, worldPos, visible = true) {
    if (!el) return;
    if (!visible) {
      el.style.opacity = '0';
      return;
    }
    this.scratchVec.copy(worldPos).project(this.camera);
    const x = (this.scratchVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this.scratchVec.y * 0.5 + 0.5) * window.innerHeight;
    el.style.left = `${x.toFixed(1)}px`;
    el.style.top = `${y.toFixed(1)}px`;
    el.style.opacity = '1';
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.setQuality(this.quality);
  }

  start() {
    const renderFrame = (now) => {
      if (this.isPaused) return;
      if (this.lastRenderTime !== 0 && now - this.lastRenderTime < this.frameInterval - 2) return;
      this.lastRenderTime = now;

      const dt = Math.min(this.clock.getDelta(), 0.06);
      const elapsed = this.clock.getElapsedTime();

      this.mbakRig.group.position.y = 0.08 + Math.sin(elapsed * 2.3) * 0.015;
      this.mbakRig.rightArm.rotation.x = Math.sin(elapsed * 3.0) * 0.1 - 0.15;

      this.catTail.rotation.z = Math.sin(elapsed * 3.5) * 0.25;
      if (this.catHappyTimer > 0) {
        this.catHappyTimer -= dt;
        this.catGroup.position.y = 0.42 + Math.abs(Math.sin(elapsed * 10)) * 0.14;
      } else {
        this.catGroup.position.y = 0.42;
      }

      const c = this.custRig;
      if (this.customerState === 'walkIn') {
        this.customerPos.x = THREE.MathUtils.lerp(this.customerPos.x, -1.10, dt * 4.5);
        this.customerPos.z = THREE.MathUtils.lerp(this.customerPos.z, 1.25, dt * 4.5);
        this.customerRotY = 2.30;
        c.group.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.05;
        c.leftLeg.rotation.x = Math.sin(elapsed * 11) * 0.42;
        c.rightLeg.rotation.x = -Math.sin(elapsed * 11) * 0.42;
        c.leftArm.rotation.x = -Math.sin(elapsed * 11) * 0.35;
        c.rightArm.rotation.x = Math.sin(elapsed * 11) * 0.35;
        c.headGroup.rotation.x = 0;
      } else if (this.customerState === 'happy') {
        c.group.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.18;
        c.leftArm.rotation.z = -2.4;
        c.rightArm.rotation.z = 2.4;
        c.leftLeg.rotation.x = 0;
        c.rightLeg.rotation.x = 0;
        c.headGroup.rotation.x = -0.05;
      } else if (this.customerState === 'reject') {
        this.customerPos.x = THREE.MathUtils.lerp(this.customerPos.x, -1.24, dt * 3);
        this.customerPos.z = THREE.MathUtils.lerp(this.customerPos.z, 1.40, dt * 3);
        c.group.position.y = 0;
        c.headGroup.rotation.x = 0.25;
        c.leftArm.rotation.z = 0;
        c.rightArm.rotation.z = 0;
      } else if (this.customerState === 'walkOut') {
        this.customerRotY = THREE.MathUtils.lerp(this.customerRotY, -0.75, dt * 7);
        this.customerPos.x -= dt * 1.45;
        this.customerPos.z += dt * 1.55;
        c.group.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.05;
        c.leftLeg.rotation.x = Math.sin(elapsed * 11) * 0.42;
        c.rightLeg.rotation.x = -Math.sin(elapsed * 11) * 0.42;
        c.headGroup.rotation.x = 0;
      } else {
        this.customerPos.x = THREE.MathUtils.lerp(this.customerPos.x, -1.10, dt * 5);
        this.customerPos.z = THREE.MathUtils.lerp(this.customerPos.z, 1.25, dt * 5);
        this.customerRotY = 2.30;
        c.group.position.y = Math.sin(elapsed * 2.1) * 0.012;
        c.leftLeg.rotation.x = 0;
        c.rightLeg.rotation.x = 0;
        c.leftArm.rotation.x = 0;
        c.rightArm.rotation.x = 0;
        c.leftArm.rotation.z = 0;
        c.rightArm.rotation.z = 0;
        c.headGroup.rotation.x = 0;
      }

      c.group.position.x = this.customerPos.x;
      c.group.position.z = this.customerPos.z;
      c.group.rotation.y = this.customerRotY;

      for (let i = this.activeParticles.length - 1; i >= 0; i--) {
        const p = this.activeParticles[i];
        p.life -= dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.rotation.y += dt * 5;
        if (p.life <= 0) {
          this.scene.remove(p.mesh);
          p.geo.dispose();
          p.mat.dispose();
          this.activeParticles.splice(i, 1);
        }
      }

      if (this.partyTimer > 0) {
        this.partyTimer -= dt;
        this.hangingLight.color.setHSL((elapsed * 2) % 1, 0.9, 0.62);
        this.hangingLight.intensity = 3.2;
      } else {
        this.hangingLight.color.setHex(0xffcb6b);
        this.hangingLight.intensity = 2.5;
      }

      this._updateFloatingTag(
        this.domRefs.tagMbak,
        this.tagPos.set(0.55, 2.02 + (this.mbakRig.group.position.y - 0.08), -0.95),
        true
      );
      this._updateFloatingTag(
        this.domRefs.tagCustomer,
        this.tagPos.set(this.customerPos.x, 1.90 + c.group.position.y, this.customerPos.z),
        true
      );

      this.renderer.render(this.scene, this.camera);
    };

    const loop = (now) => {
      requestAnimationFrame(loop);
      renderFrame(now);
    };

    renderFrame(performance.now());
    requestAnimationFrame(loop);
  }
}
 import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';

function hashUsername(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Penggabung geometri mandiri tanpa bergantung pada addon BufferGeometryUtils.js
function safeMerge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    totalVerts += parts[i].attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  let offset = 0;

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const count = p.attributes.position.count;
    pos.set(p.attributes.position.array, offset * 3);
    if (p.attributes.normal) norm.set(p.attributes.normal.array, offset * 3);
    if (p.attributes.uv) uv.set(p.attributes.uv.array, offset * 2);
    offset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

  parts.forEach((p, i) => {
    p.dispose();
    if (geos[i] !== p) geos[i].dispose();
  });
  return merged;
}

function createSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#0a1126');
  grad.addColorStop(0.42, '#1a2749');
  grad.addColorStop(0.75, '#2b3e6d');
  grad.addColorStop(1.0, '#182442');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMoonTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(0, 0, 128, 128);
  const craters = [
    [42, 46, 16, 'rgba(217, 198, 150, 0.35)'],
    [80, 38, 11, 'rgba(217, 198, 150, 0.28)'],
    [72, 82, 19, 'rgba(205, 185, 138, 0.32)'],
    [38, 86, 9, 'rgba(217, 198, 150, 0.25)']
  ];
  craters.forEach(([x, y, r, col]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowTexture(innerRgba, outerRgba) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.45, outerRgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGedekTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a47148';
  ctx.fillRect(0, 0, 256, 256);

  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const alt = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = alt ? '#c28d5e' : '#8b5a34';
      if (alt) {
        ctx.fillRect(x + 1, y + 2, step - 2, step - 4);
      } else {
        ctx.fillRect(x + 2, y + 1, step - 4, step - 2);
      }
      ctx.fillStyle = 'rgba(42, 24, 12, 0.35)';
      ctx.fillRect(x, y, step, 1);
      ctx.fillRect(x, y, 1, step);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignCounterTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WARUNG MADURA', 256, 52);

  ctx.fillStyle = '#fde047';
  ctx.font = '800 24px sans-serif';
  ctx.fillText('BUKA 24 JAM', 256, 98);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallNoticeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 244, 148);

  ctx.fillStyle = '#18181b';
  ctx.font = '900 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WARUNG MADURA', 128, 46);
  ctx.font = '800 20px sans-serif';
  ctx.fillStyle = '#dc2626';
  ctx.fillText('BUKA 24 JAM', 128, 82);
  ctx.fillStyle = '#18181b';
  ctx.font = '700 17px sans-serif';
  ctx.fillText('TUTUP PAS KIAMAT', 128, 118);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createQrisToyTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 128, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QRIS MAINAN', 64, 19);

  ctx.fillStyle = '#18181b';
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 6; col++) {
      if ((r * 3 + col) % 2 === 0 || (r + col * 2) % 5 === 0) {
        ctx.fillRect(24 + col * 14, 42 + r * 14, 10, 10);
      }
    }
  }
  ctx.fillStyle = '#52525b';
  ctx.font = '700 11px sans-serif';
  ctx.fillText('SIMULASI', 64, 144);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFaceTexture(expr = 'normal') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = '#18181b';
  ctx.fillStyle = '#18181b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expr === 'squint') {
    ctx.beginPath();
    ctx.moveTo(26, 46); ctx.lineTo(46, 56); ctx.lineTo(26, 66);
    ctx.moveTo(102, 46); ctx.lineTo(82, 56); ctx.lineTo(102, 66);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 98, 15, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (expr === 'happy') {
    ctx.beginPath();
    ctx.arc(38, 56, 10, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(90, 56, 10, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 78, 17, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (expr === 'annoyed') {
    ctx.beginPath();
    ctx.moveTo(24, 38); ctx.lineTo(48, 48);
    ctx.moveTo(104, 38); ctx.lineTo(80, 48);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(38, 58, 6, 0, Math.PI * 2);
    ctx.arc(90, 58, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(48, 90); ctx.lineTo(80, 86);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(38, 54, 6.5, 0, Math.PI * 2);
    ctx.arc(90, 54, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(64, 80, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCatFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(34, 64, 60, 42);

  ctx.fillStyle = '#18181b';
  ctx.fillRect(26, 40, 18, 20);
  ctx.fillRect(84, 40, 18, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(30, 44, 6, 6);
  ctx.fillRect(88, 44, 6, 6);

  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(56, 68, 16, 10);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 78); ctx.lineTo(64, 88);
  ctx.moveTo(52, 92); ctx.lineTo(64, 88); ctx.lineTo(76, 92);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WarungScene3D {
  constructor(canvas, domRefs) {
    this.canvas = canvas;
    this.domRefs = domRefs;
    this.quality = 'low';
    this.targetFps = 30;
    this.frameInterval = 1000 / 30;
    this.lastRenderTime = 0;
    this.isPaused = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x162242);
    this.scene.fog = new THREE.FogExp2(0x182446, 0.042);

    this.camera = new THREE.PerspectiveCamera(
      50,
      window.innerWidth / window.innerHeight,
      0.1,
      45
    );
    this.camera.position.set(-1.65, 1.90, 3.25);
    this.camera.lookAt(0.08, 1.75, -0.45);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'default'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x162242, 1);
    this.renderer.shadowMap.enabled = false;
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.clock = new THREE.Clock();
    this.scratchVec = new THREE.Vector3();
    this.tagPos = new THREE.Vector3();
    this.scratchDummy = new THREE.Object3D();

    this.customerState = 'idle';
    this.customerPos = new THREE.Vector3(-1.10, 0, 1.25);
    this.customerRotY = 2.30;
    this.catHappyTimer = 0;
    this.partyTimer = 0;
    this.activeParticles = [];

    this.faceTextures = {
      normal: createFaceTexture('normal'),
      happy: createFaceTexture('happy'),
      annoyed: createFaceTexture('annoyed'),
      squint: createFaceTexture('squint')
    };

    this._setupLights();
    this._buildNightSkyAndVillage();
    this._buildWarungDiorama();
    this._buildCounterProps();
    this._buildOrangeCat();
    this._buildMbakWarung();
    this._buildCustomer();
    this.setQuality('low');

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      this.isPaused = document.hidden;
      if (!this.isPaused) this.clock.getDelta();
    });
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0x7aa2f7, 0x111827, 0.85);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0x93c5fd, 0.6);
    this.moonLight.position.set(-4.5, 6.0, -2.5);
    this.scene.add(this.moonLight);

    this.hangingLight = new THREE.PointLight(0xffcb6b, 2.5, 7.5, 1.4);
    this.hangingLight.position.set(0.55, 2.16, -0.68);
    this.scene.add(this.hangingLight);
  }

  setQuality(level) {
    this.quality = level;
    if (level === 'high') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.targetFps = 60;
    } else if (level === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      this.targetFps = 30;
    } else {
      this.renderer.setPixelRatio(1.0);
      this.targetFps = 30;
    }
    this.frameInterval = 1000 / this.targetFps;
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _buildNightSkyAndVillage() {
    const skyPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 16),
      new THREE.MeshBasicMaterial({ map: createSkyTexture(), fog: false })
    );
    skyPlane.position.set(2.5, 4.2, -10.5);
    skyPlane.lookAt(this.camera.position.x, 2.8, this.camera.position.z);
    skyPlane.matrixAutoUpdate = false;
    skyPlane.updateMatrix();
    this.scene.add(skyPlane);

    const starCount = 150;
    const posArr = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      posArr[i * 3] = (Math.random() - 0.3) * 18;
      posArr[i * 3 + 1] = 2.0 + Math.random() * 6.5;
      posArr[i * 3 + 2] = -9.5 + Math.random() * 2.5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.085, fog: false })
    );
    stars.matrixAutoUpdate = false;
    stars.updateMatrix();
    this.scene.add(stars);

    const moonMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 24),
      new THREE.MeshBasicMaterial({ map: createMoonTexture(), fog: false })
    );
    moonMesh.position.set(0.56, 2.68, -4.10);
    moonMesh.lookAt(this.camera.position);
    moonMesh.matrixAutoUpdate = false;
    moonMesh.updateMatrix();
    this.scene.add(moonMesh);

    const moonGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(254, 249, 195, 0.72)', 'rgba(186, 230, 253, 0.22)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        fog: false
      })
    );
    moonGlow.position.set(0.56, 2.68, -4.15);
    moonGlow.scale.set(2.9, 2.9, 1);
    moonGlow.matrixAutoUpdate = false;
    moonGlow.updateMatrix();
    this.scene.add(moonGlow);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 18),
      new THREE.MeshLambertMaterial({ color: 0x1e293b })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.matrixAutoUpdate = false;
    ground.updateMatrix();
    this.scene.add(ground);

    const houseGeos = [];
    const addHouse = (x, z, w, h, d) => {
      const body = new THREE.BoxGeometry(w, h, d);
      body.translate(x, h / 2, z);
      houseGeos.push(body);

      const roof = new THREE.ConeGeometry(w * 0.78, 0.95, 4);
      roof.rotateY(Math.PI / 4);
      roof.translate(x, h + 0.45, z);
      houseGeos.push(roof);
    };
    addHouse(0.85, -4.7, 1.9, 1.55, 1.5);
    addHouse(2.35, -5.2, 2.1, 1.75, 1.6);

    const housesMesh = new THREE.Mesh(
      safeMerge(houseGeos),
      new THREE.MeshLambertMaterial({ color: 0x141e38 })
    );
    housesMesh.matrixAutoUpdate = false;
    housesMesh.updateMatrix();
    this.scene.add(housesMesh);

    const winGeo = new THREE.PlaneGeometry(0.18, 0.22);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xfde047, fog: false });
    const winOffsets = [
      [0.45, 1.05, -3.93], [0.66, 1.05, -3.93], [0.45, 0.80, -3.93], [0.66, 0.80, -3.93],
      [1.10, 1.05, -3.93], [1.31, 1.05, -3.93], [1.10, 0.80, -3.93], [1.31, 0.80, -3.93],
      [1.85, 1.15, -4.38], [2.06, 1.15, -4.38], [1.85, 0.90, -4.38], [2.06, 0.90, -4.38]
    ];
    const winInst = new THREE.InstancedMesh(winGeo, winMat, winOffsets.length);
    winOffsets.forEach(([x, y, z], i) => {
      this.scratchDummy.position.set(x, y, z);
      this.scratchDummy.rotation.set(0, 0, 0);
      this.scratchDummy.updateMatrix();
      winInst.setMatrixAt(i, this.scratchDummy.matrix);
    });
    winInst.instanceMatrix.needsUpdate = true;
    winInst.matrixAutoUpdate = false;
    winInst.updateMatrix();
    this.scene.add(winInst);
  }

  _buildWarungDiorama() {
    const woodGeos = [];
    const postCoords = [
      [-0.45, 1.25, -0.35],
      [1.35, 1.25, -0.35],
      [-0.45, 1.32, -1.45],
      [1.35, 1.32, -1.45]
    ];
    postCoords.forEach(([px, py, pz]) => {
      const p = new THREE.BoxGeometry(0.11, 2.55, 0.11);
      p.translate(px, py, pz);
      woodGeos.push(p);
    });

    const counterBase = new THREE.BoxGeometry(1.92, 0.96, 0.68);
    counterBase.translate(0.45, 0.48, -0.35);
    woodGeos.push(counterBase);

    const deck = new THREE.BoxGeometry(2.15, 0.10, 1.45);
    deck.translate(0.45, 0.05, -0.82);
    woodGeos.push(deck);

    const catStool = new THREE.BoxGeometry(0.38, 0.42, 0.36);
    catStool.translate(-0.56, 0.21, 0.16);
    woodGeos.push(catStool);

    const woodMesh = new THREE.Mesh(
      safeMerge(woodGeos),
      new THREE.MeshLambertMaterial({ color: 0x5c3a21 })
    );
    woodMesh.matrixAutoUpdate = false;
    woodMesh.updateMatrix();
    this.scene.add(woodMesh);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.04, 0.08, 0.78),
      new THREE.MeshLambertMaterial({ color: 0xd99b52 })
    );
    counterTop.position.set(0.45, 0.99, -0.35);
    counterTop.matrixAutoUpdate = false;
    counterTop.updateMatrix();
    this.scene.add(counterTop);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(2.40, 0.10, 1.65),
      new THREE.MeshLambertMaterial({ color: 0x451a03 })
    );
    roof.position.set(0.45, 2.56, -0.88);
    roof.rotation.x = 0.14;
    roof.matrixAutoUpdate = false;
    roof.updateMatrix();
    this.scene.add(roof);

    const gedekTex = createGedekTexture();
    const gedekMat = new THREE.MeshLambertMaterial({ map: gedekTex });
    const gedekGeos = [];
    const backGedek = new THREE.BoxGeometry(1.92, 2.40, 0.06);
    backGedek.translate(0.45, 1.30, -1.46);
    gedekGeos.push(backGedek);

    const rightGedek = new THREE.BoxGeometry(0.06, 2.40, 1.15);
    rightGedek.translate(1.36, 1.30, -0.90);
    gedekGeos.push(rightGedek);

    const gedekMesh = new THREE.Mesh(safeMerge(gedekGeos), gedekMat);
    gedekMesh.matrixAutoUpdate = false;
    gedekMesh.updateMatrix();
    this.scene.add(gedekMesh);

    const frontSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 0.34),
      new THREE.MeshBasicMaterial({ map: createSignCounterTexture() })
    );
    frontSign.position.set(0.32, 0.56, 0.00);
    frontSign.matrixAutoUpdate = false;
    frontSign.updateMatrix();
    this.scene.add(frontSign);

    this.clockCanvas = document.createElement('canvas');
    this.clockCanvas.width = 128;
    this.clockCanvas.height = 128;
    this.clockTex = new THREE.CanvasTexture(this.clockCanvas);
    this.clockTex.colorSpace = THREE.SRGBColorSpace;
    this.updateClockFace(23 * 60 + 45);

    const wallClock = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 20),
      new THREE.MeshBasicMaterial({ map: this.clockTex })
    );
    wallClock.position.set(-0.08, 2.02, -1.41);
    wallClock.matrixAutoUpdate = false;
    wallClock.updateMatrix();
    this.scene.add(wallClock);

    const noticeBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.42),
      new THREE.MeshBasicMaterial({ map: createWallNoticeTexture() })
    );
    noticeBoard.position.set(0.95, 1.72, -1.41);
    noticeBoard.matrixAutoUpdate = false;
    noticeBoard.updateMatrix();
    this.scene.add(noticeBoard);

    const lampGeos = [];
    const cord = new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6);
    cord.translate(0.55, 2.46, -0.70);
    lampGeos.push(cord);

    const shade = new THREE.ConeGeometry(0.20, 0.14, 12);
    shade.translate(0.55, 2.27, -0.70);
    lampGeos.push(shade);

    const lampHousing = new THREE.Mesh(
      safeMerge(lampGeos),
      new THREE.MeshLambertMaterial({ color: 0x166534 })
    );
    lampHousing.matrixAutoUpdate = false;
    lampHousing.updateMatrix();
    this.scene.add(lampHousing);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.set(0.55, 2.18, -0.70);
    bulb.matrixAutoUpdate = false;
    bulb.updateMatrix();
    this.scene.add(bulb);

    const bulbGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(254, 240, 138, 0.75)', 'rgba(251, 191, 36, 0.15)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      })
    );
    bulbGlow.position.set(0.55, 2.16, -0.70);
    bulbGlow.scale.set(1.15, 1.15, 1);
    bulbGlow.matrixAutoUpdate = false;
    bulbGlow.updateMatrix();
    this.scene.add(bulbGlow);
  }

  updateClockFace(totalMinutes) {
    const ctx = this.clockCanvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 6;
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
      ctx.lineTo(64 + Math.cos(a) * 53, 64 + Math.sin(a) * 53);
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const mins = totalMinutes % 60;
    const hrs = (totalMinutes / 60) % 12;
    const minAng = (mins / 60) * Math.PI * 2 - Math.PI / 2;
    const hrAng = (hrs / 12) * Math.PI * 2 - Math.PI / 2;

    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(hrAng) * 30, 64 + Math.sin(hrAng) * 30);
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(minAng) * 44, 64 + Math.sin(minAng) * 44);
    ctx.lineWidth = 4;
    ctx.stroke();

    this.clockTex.needsUpdate = true;
  }

  _buildCounterProps() {
    const redPropGeos = [];
    const thermosBody = new THREE.CylinderGeometry(0.085, 0.085, 0.28, 12);
    thermosBody.translate(-0.18, 1.17, -0.22);
    redPropGeos.push(thermosBody);

    const lid1 = new THREE.CylinderGeometry(0.084, 0.084, 0.04, 10);
    lid1.translate(0.72, 1.24, -0.24);
    redPropGeos.push(lid1);

    const redProps = new THREE.Mesh(
      safeMerge(redPropGeos),
      new THREE.MeshLambertMaterial({ color: 0xdc2626 })
    );
    redProps.matrixAutoUpdate = false;
    redProps.updateMatrix();
    this.scene.add(redProps);

    const thermosCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.085, 0.07, 12),
      new THREE.MeshLambertMaterial({ color: 0xe5e7eb })
    );
    thermosCap.position.set(-0.18, 1.34, -0.22);
    thermosCap.matrixAutoUpdate = false;
    thermosCap.updateMatrix();
    this.scene.add(thermosCap);

    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.048, 0.11, 10),
      new THREE.MeshLambertMaterial({ color: 0xf5f5f4 })
    );
    mug.position.set(0.02, 1.085, -0.18);
    mug.matrixAutoUpdate = false;
    mug.updateMatrix();
    this.scene.add(mug);

    const coffeeTop = new THREE.Mesh(
      new THREE.CircleGeometry(0.048, 10),
      new THREE.MeshBasicMaterial({ color: 0x3f2314 })
    );
    coffeeTop.rotation.x = -Math.PI / 2;
    coffeeTop.position.set(0.02, 1.142, -0.18);
    coffeeTop.matrixAutoUpdate = false;
    coffeeTop.updateMatrix();
    this.scene.add(coffeeTop);

    const jar1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.19, 10),
      new THREE.MeshLambertMaterial({ color: 0xfde047 })
    );
    jar1.position.set(0.72, 1.125, -0.24);
    jar1.matrixAutoUpdate = false;
    jar1.updateMatrix();
    this.scene.add(jar1);

    const jar2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.19, 10),
      new THREE.MeshLambertMaterial({ color: 0xfb923c })
    );
    jar2.position.set(0.94, 1.125, -0.32);
    jar2.matrixAutoUpdate = false;
    jar2.updateMatrix();
    this.scene.add(jar2);

    const lid2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.084, 0.04, 10),
      new THREE.MeshLambertMaterial({ color: 0x2563eb })
    );
    lid2.position.set(0.94, 1.24, -0.32);
    lid2.matrixAutoUpdate = false;
    lid2.updateMatrix();
    this.scene.add(lid2);

    const qrisStand = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 0.02),
      new THREE.MeshBasicMaterial({ map: createQrisToyTexture() })
    );
    qrisStand.position.set(1.12, 1.15, -0.16);
    qrisStand.rotation.y = -0.38;
    qrisStand.matrixAutoUpdate = false;
    qrisStand.updateMatrix();
    this.scene.add(qrisStand);
  }

  _buildOrangeCat() {
    this.catGroup = new THREE.Group();
    this.catGroup.position.set(-0.56, 0.42, 0.16);
    this.catGroup.rotation.y = 0.55;

    const orangeMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });
    const darkOrangeMat = new THREE.MeshLambertMaterial({ color: 0xea580c });

    const catGeos = [];
    const body = new THREE.BoxGeometry(0.22, 0.22, 0.28);
    body.translate(0, 0.11, 0);
    catGeos.push(body);

    const head = new THREE.BoxGeometry(0.24, 0.20, 0.22);
    head.translate(0, 0.29, 0.05);
    catGeos.push(head);

    const earL = new THREE.BoxGeometry(0.06, 0.08, 0.05);
    earL.translate(-0.08, 0.42, 0.05);
    catGeos.push(earL);

    const earR = new THREE.BoxGeometry(0.06, 0.08, 0.05);
    earR.translate(0.08, 0.42, 0.05);
    catGeos.push(earR);

    this.catGroup.add(new THREE.Mesh(safeMerge(catGeos), orangeMat));

    const catFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.21, 0.18),
      new THREE.MeshBasicMaterial({ map: createCatFaceTexture(), transparent: true })
    );
    catFace.position.set(0, 0.29, 0.162);
    this.catGroup.add(catFace);

    this.catTail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.05), darkOrangeMat);
    this.catTail.position.set(0, 0.16, -0.15);
    this.catTail.rotation.x = -0.45;
    this.catGroup.add(this.catTail);

    this.scene.add(this.catGroup);
  }

  _createBlockyRig({ shirtColor, pantsColor, hairColor, hasBun = false, hasPencil = false, hasApron = false, mergeLegs = false }) {
    const group = new THREE.Group();
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfcd5b5 });
    const shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor });
    const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });
    const hairMat = new THREE.MeshLambertMaterial({ color: hairColor });

    let leftLeg = null;
    let rightLeg = null;
    if (mergeLegs) {
      const l1 = new THREE.BoxGeometry(0.22, 0.66, 0.24);
      l1.translate(-0.13, 0.33, 0);
      const l2 = new THREE.BoxGeometry(0.22, 0.66, 0.24);
      l2.translate(0.13, 0.33, 0);
      group.add(new THREE.Mesh(safeMerge([l1, l2]), pantsMat));
    } else {
      const legGeo = new THREE.BoxGeometry(0.22, 0.66, 0.24);
      leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(-0.13, 0.33, 0);
      rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(0.13, 0.33, 0);
      group.add(leftLeg, rightLeg);
    }

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.64, 0.28), shirtMat);
    torso.position.set(0, 0.98, 0);
    group.add(torso);

    if (hasApron) {
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.56, 0.04),
        new THREE.MeshLambertMaterial({ color: 0xfef3c7 })
      );
      apron.position.set(0, 0.94, 0.15);
      group.add(apron);
    }

    const armGeo = new THREE.BoxGeometry(0.18, 0.58, 0.20);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.36, 0.99, 0);
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.36, 0.99, 0);
    group.add(leftArm, rightArm);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.56, 0);

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.46), skinMat);
    headGroup.add(headBox);

    const faceMat = new THREE.MeshBasicMaterial({ map: this.faceTextures.normal, transparent: true });
    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.40), faceMat);
    facePlane.position.set(0, 0, 0.235);
    headGroup.add(facePlane);

    const hairGeos = [];
    const hairTop = new THREE.BoxGeometry(0.51, 0.14, 0.50);
    hairTop.translate(0, 0.21, -0.01);
    hairGeos.push(hairTop);

    const hairBack = new THREE.BoxGeometry(0.50, 0.36, 0.12);
    hairBack.translate(0, 0.06, -0.22);
    hairGeos.push(hairBack);

    if (hasBun) {
      const bun = new THREE.BoxGeometry(0.22, 0.20, 0.20);
      bun.translate(0, 0.32, -0.14);
      hairGeos.push(bun);
    }
    headGroup.add(new THREE.Mesh(safeMerge(hairGeos), hairMat));

    if (hasPencil) {
      const pencil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.30, 8),
        new THREE.MeshLambertMaterial({ color: 0xf97316 })
      );
      pencil.position.set(0.28, 0.18, 0.02);
      pencil.rotation.z = -0.35;
      headGroup.add(pencil);
    }

    group.add(headGroup);

    const blobShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 })
    );
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.015;
    group.add(blobShadow);

    return { group, headGroup, faceMat, leftLeg, rightLeg, leftArm, rightArm, shirtMat, pantsMat, hairMat };
  }

  _buildMbakWarung() {
    this.mbakRig = this._createBlockyRig({
      shirtColor: 0xb91c1c,
      pantsColor: 0x3f3f46,
      hairColor: 0x18181b,
      hasBun: true,
      hasPencil: true,
      hasApron: true,
      mergeLegs: true
    });
    this.mbakRig.group.position.set(0.55, 0.08, -0.95);
    this.scene.add(this.mbakRig.group);
  }

  _buildCustomer() {
    this.custRig = this._createBlockyRig({
      shirtColor: 0x15803d,
      pantsColor: 0x1e293b,
      hairColor: 0x18181b
    });
    this.custRig.group.position.copy(this.customerPos);
    this.custRig.group.rotation.y = this.customerRotY;
    this.scene.add(this.custRig.group);
  }

  setMbakExpression(expr) {
    this.mbakRig.faceMat.map = this.faceTextures[expr] || this.faceTextures.normal;
    this.mbakRig.faceMat.needsUpdate = true;
  }

  setCustomerAppearance(username, expr = 'normal') {
    const h = hashUsername(username || 'warga');
    const shirts = [0x15803d, 0x2563eb, 0xdc2626, 0x9333ea, 0xd97706, 0x0d9488, 0xe11d48];
    const pants = [0x1e293b, 0x1e3a8a, 0x3f3f46, 0x292524];
    const hairs = [0x18181b, 0x451a03, 0x27272a];

    this.custRig.shirtMat.color.setHex(shirts[h % shirts.length]);
    this.custRig.pantsMat.color.setHex(pants[(h >> 3) % pants.length]);
    this.custRig.hairMat.color.setHex(hairs[(h >> 6) % hairs.length]);
    this.custRig.faceMat.map = this.faceTextures[expr] || this.faceTextures.normal;
    this.custRig.faceMat.needsUpdate = true;
  }

  setCustomerExpression(expr) {
    this.custRig.faceMat.map = this.faceTextures[expr] || this.faceTextures.normal;
    this.custRig.faceMat.needsUpdate = true;
  }

  setCustomerAnimation(state) {
    this.customerState = state;
    if (state === 'walkIn') {
      this.customerPos.set(-2.35, 0, 2.35);
      this.customerRotY = 2.30;
      this.custRig.group.visible = true;
    } else if (state === 'happy') {
      this.catHappyTimer = 1.6;
    }
  }

  triggerCatJoy() {
    this.catHappyTimer = 2.0;
  }

  triggerGiftEffect(tier = 'small') {
    this.catHappyTimer = 2.5;
    const count = tier === 'large' ? 18 : tier === 'medium' ? 12 : 7;
    const color = tier === 'large' ? 0xfacc15 : tier === 'medium' ? 0x38bdf8 : 0xf43f5e;
    if (tier === 'large') this.partyTimer = 4.2;

    for (let i = 0; i < count; i++) {
      const geo = new THREE.BoxGeometry(0.10, 0.10, 0.10);
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        0.35 + (Math.random() - 0.5) * 1.6,
        1.25 + Math.random() * 0.4,
        -0.35 + (Math.random() - 0.5) * 0.9
      );
      this.scene.add(mesh);

      this.activeParticles.push({
        mesh, geo, mat,
        vy: 1.2 + Math.random() * 1.3,
        vx: (Math.random() - 0.5) * 0.8,
        life: 1.4 + Math.random() * 0.5
      });
    }
  }

  _updateFloatingTag(el, worldPos, visible = true) {
    if (!el) return;
    if (!visible) {
      el.style.opacity = '0';
      return;
    }
    this.scratchVec.copy(worldPos).project(this.camera);
    const x = (this.scratchVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this.scratchVec.y * 0.5 + 0.5) * window.innerHeight;
    el.style.left = `${x.toFixed(1)}px`;
    el.style.top = `${y.toFixed(1)}px`;
    el.style.opacity = '1';
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.setQuality(this.quality);
  }

  start() {
    const renderFrame = (now) => {
      if (this.isPaused) return;
      if (this.lastRenderTime !== 0 && now - this.lastRenderTime < this.frameInterval - 2) return;
      this.lastRenderTime = now;

      const dt = Math.min(this.clock.getDelta(), 0.06);
      const elapsed = this.clock.getElapsedTime();

      this.mbakRig.group.position.y = 0.08 + Math.sin(elapsed * 2.3) * 0.015;
      this.mbakRig.rightArm.rotation.x = Math.sin(elapsed * 3.0) * 0.1 - 0.15;

      this.catTail.rotation.z = Math.sin(elapsed * 3.5) * 0.25;
      if (this.catHappyTimer > 0) {
        this.catHappyTimer -= dt;
        this.catGroup.position.y = 0.42 + Math.abs(Math.sin(elapsed * 10)) * 0.14;
      } else {
        this.catGroup.position.y = 0.42;
      }

      const c = this.custRig;
      if (this.customerState === 'walkIn') {
        this.customerPos.x = THREE.MathUtils.lerp(this.customerPos.x, -1.10, dt * 4.5);
        this.customerPos.z = THREE.MathUtils.lerp(this.customerPos.z, 1.25, dt * 4.5);
        this.customerRotY = 2.30;
        c.group.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.05;
        c.leftLeg.rotation.x = Math.sin(elapsed * 11) * 0.42;
        c.rightLeg.rotation.x = -Math.sin(elapsed * 11) * 0.42;
        c.leftArm.rotation.x = -Math.sin(elapsed * 11) * 0.35;
        c.rightArm.rotation.x = Math.sin(elapsed * 11) * 0.35;
        c.headGroup.rotation.x = 0;
      } else if (this.customerState === 'happy') {
        c.group.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.18;
        c.leftArm.rotation.z = -2.4;
        c.rightArm.rotation.z = 2.4;
        c.leftLeg.rotation.x = 0;
        c.rightLeg.rotation.x = 0;
        c.headGroup.rotation.x = -0.05;
      } else if (this.customerState === 'reject') {
        this.customerPos.x = THREE.MathUtils.lerp(this.customerPos.x, -1.24, dt * 3);
        this.customerPos.z = THREE.MathUtils.lerp(this.customerPos.z, 1.40, dt * 3);
        c.group.position.y = 0;
        c.headGroup.rotation.x = 0.25;
        c.leftArm.rotation.z = 0;
        c.rightArm.rotation.z = 0;
      } else if (this.customerState === 'walkOut') {
        this.customerRotY = THREE.MathUtils.lerp(this.customerRotY, -0.75, dt * 7);
        this.customerPos.x -= dt * 1.45;
        this.customerPos.z += dt * 1.55;
        c.group.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.05;
        c.leftLeg.rotation.x = Math.sin(elapsed * 11) * 0.42;
        c.rightLeg.rotation.x = -Math.sin(elapsed * 11) * 0.42;
        c.headGroup.rotation.x = 0;
      } else {
        this.customerPos.x = THREE.MathUtils.lerp(this.customerPos.x, -1.10, dt * 5);
        this.customerPos.z = THREE.MathUtils.lerp(this.customerPos.z, 1.25, dt * 5);
        this.customerRotY = 2.30;
        c.group.position.y = Math.sin(elapsed * 2.1) * 0.012;
        c.leftLeg.rotation.x = 0;
        c.rightLeg.rotation.x = 0;
        c.leftArm.rotation.x = 0;
        c.rightArm.rotation.x = 0;
        c.leftArm.rotation.z = 0;
        c.rightArm.rotation.z = 0;
        c.headGroup.rotation.x = 0;
      }

      c.group.position.x = this.customerPos.x;
      c.group.position.z = this.customerPos.z;
      c.group.rotation.y = this.customerRotY;

      for (let i = this.activeParticles.length - 1; i >= 0; i--) {
        const p = this.activeParticles[i];
        p.life -= dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.rotation.y += dt * 5;
        if (p.life <= 0) {
          this.scene.remove(p.mesh);
          p.geo.dispose();
          p.mat.dispose();
          this.activeParticles.splice(i, 1);
        }
      }

      if (this.partyTimer > 0) {
        this.partyTimer -= dt;
        this.hangingLight.color.setHSL((elapsed * 2) % 1, 0.9, 0.62);
        this.hangingLight.intensity = 3.2;
      } else {
        this.hangingLight.color.setHex(0xffcb6b);
        this.hangingLight.intensity = 2.5;
      }

      this._updateFloatingTag(
        this.domRefs.tagMbak,
        this.tagPos.set(0.55, 2.02 + (this.mbakRig.group.position.y - 0.08), -0.95),
        true
      );
      this._updateFloatingTag(
        this.domRefs.tagCustomer,
        this.tagPos.set(this.customerPos.x, 1.90 + c.group.position.y, this.customerPos.z),
        true
      );

      this.renderer.render(this.scene, this.camera);
    };

    const loop = (now) => {
      requestAnimationFrame(loop);
      renderFrame(now);
    };

    renderFrame(performance.now());
    requestAnimationFrame(loop);
  }
}
