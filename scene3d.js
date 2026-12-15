import * as THREE from 'three';

function hashUsername(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createMieTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 44, 128, 40);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MIE', 64, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createQrisToyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 320);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 52);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QRIS MAINAN', 128, 35);

  // Pola piksel dekoratif non-pindai agar aman dari aturan QR eksternal TikTok
  ctx.fillStyle = '#1c1917';
  const grid = 11;
  const cell = 14;
  const startX = 51;
  const startY = 74;
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      if ((r + c) % 2 === 0 || (r * 3 + c) % 5 === 0) {
        ctx.fillRect(startX + c * cell, startY + r * cell, cell - 2, cell - 2);
      }
    }
  }

  ctx.fillStyle = '#44403c';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('WARUNG MADURA 24J', 128, 265);
  ctx.font = '600 14px sans-serif';
  ctx.fillText('PROPERTI SIMULASI', 128, 290);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFaceTexture(expression = 'normal') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = '#1c1917';
  ctx.fillStyle = '#1c1917';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expression === 'squint') {
    // Mata menyipit > <
    ctx.beginPath();
    ctx.moveTo(26, 44);
    ctx.lineTo(46, 54);
    ctx.lineTo(26, 64);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(102, 44);
    ctx.lineTo(82, 54);
    ctx.lineTo(102, 64);
    ctx.stroke();

    // Mulut cemberut melengkung ke bawah
    ctx.beginPath();
    ctx.arc(64, 98, 16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (expression === 'happy') {
    // Mata melengkung senang ^ ^
    ctx.beginPath();
    ctx.arc(38, 56, 11, Math.PI, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(90, 56, 11, Math.PI, 0);
    ctx.stroke();

    // Senyum lebar
    ctx.beginPath();
    ctx.arc(64, 78, 18, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (expression === 'annoyed') {
    // Alis menukik kesal
    ctx.beginPath();
    ctx.moveTo(26, 40);
    ctx.lineTo(48, 48);
    ctx.moveTo(102, 40);
    ctx.lineTo(80, 48);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(38, 58, 5, 0, Math.PI * 2);
    ctx.arc(90, 58, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(48, 90);
    ctx.lineTo(80, 86);
    ctx.stroke();
  } else {
    // Normal
    ctx.beginPath();
    ctx.arc(38, 54, 6, 0, Math.PI * 2);
    ctx.arc(90, 54, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(64, 80, 13, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WarungScene3D {
  constructor(canvas, domRefs) {
    this.canvas = canvas;
    this.domRefs = domRefs;
    this.quality = 'low';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf5efe6);
    this.scene.fog = new THREE.Fog(0xf5efe6, 9, 20);

    // Kamera potret 9:16 menghadap meja konter & karakter
    this.camera = new THREE.PerspectiveCamera(
      44,
      window.innerWidth / window.innerHeight,
      0.1,
      40
    );
    this.camera.position.set(1.25, 2.38, 4.35);
    this.camera.lookAt(0.0, 1.48, -0.35);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.clock = new THREE.Clock();
    this.scratchVec = new THREE.Vector3();
    this.scratchDummy = new THREE.Object3D();

    this.customerState = 'idle';
    this.customerZ = 1.32;
    this.customerRotY = Math.PI;
    this.activeParticles = [];
    this.partyTimer = 0;

    this.faceTextures = {
      normal: createFaceTexture('normal'),
      happy: createFaceTexture('happy'),
      annoyed: createFaceTexture('annoyed'),
      squint: createFaceTexture('squint')
    };

    this._setupLights();
    this._buildEnvironment();
    this._buildMbakWarung();
    this._buildCustomer();
    this.setQuality('low');

    window.addEventListener('resize', () => this.resize());
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xfffbeb, 0xd6d3d1, 1.15);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff7ed, 1.1);
    this.dirLight.position.set(3.5, 6.5, 4.5);
    this.scene.add(this.dirLight);

    this.warungBulb = new THREE.PointLight(0xfef08a, 0.9, 8);
    this.warungBulb.position.set(0, 2.85, -0.4);
    this.scene.add(this.warungBulb);
  }

  setQuality(level) {
    this.quality = level;
    if (level === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.BasicShadowMap;
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(512, 512);
    } else {
      this.renderer.setPixelRatio(1.0);
      this.renderer.shadowMap.enabled = false;
      this.dirLight.castShadow = false;
    }
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setTimeOfDay(totalMinutes) {
    const hour = (totalMinutes / 60) % 24;
    if (hour >= 6 && hour < 16) {
      // Siang cerah
      this.scene.background.setHex(0xf5efe6);
      this.scene.fog.color.setHex(0xf5efe6);
      this.hemiLight.intensity = 1.15;
      this.dirLight.color.setHex(0xfff7ed);
      this.dirLight.intensity = 1.1;
      this.warungBulb.intensity = 0.7;
    } else if (hour >= 16 && hour < 19) {
      // Sore hangat
      this.scene.background.setHex(0xfed7aa);
      this.scene.fog.color.setHex(0xfed7aa);
      this.hemiLight.intensity = 0.95;
      this.dirLight.color.setHex(0xfb923c);
      this.dirLight.intensity = 1.05;
      this.warungBulb.intensity = 1.3;
    } else {
      // Malam lampu neon warung
      this.scene.background.setHex(0x1e293b);
      this.scene.fog.color.setHex(0x1e293b);
      this.hemiLight.intensity = 0.65;
      this.dirLight.color.setHex(0x93c5fd);
      this.dirLight.intensity = 0.45;
      this.warungBulb.intensity = 2.2;
    }
  }

  _buildEnvironment() {
    // Lantai keramik kotak-kotak
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = 128;
    tileCanvas.height = 128;
    const tctx = tileCanvas.getContext('2d');
    tctx.fillStyle = '#e7e5e4';
    tctx.fillRect(0, 0, 128, 128);
    tctx.fillStyle = '#d6d3d1';
    tctx.fillRect(0, 0, 64, 64);
    tctx.fillRect(64, 64, 64, 64);
    tctx.strokeStyle = '#a8a29e';
    tctx.lineWidth = 2;
    tctx.strokeRect(0, 0, 128, 128);

    const floorTex = new THREE.CanvasTexture(tileCanvas);
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(10, 10);
    floorTex.colorSpace = THREE.SRGBColorSpace;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshLambertMaterial({ map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Dinding belakang warung
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(8, 5, 0.2),
      new THREE.MeshLambertMaterial({ color: 0xfef3c7 })
    );
    backWall.position.set(0, 2.5, -2.3);
    this.scene.add(backWall);

    // Meja konter / etalase depan
    const counterGroup = new THREE.Group();
    const counterBody = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.05, 0.85),
      new THREE.MeshLambertMaterial({ color: 0xfde68a })
    );
    counterBody.position.set(0, 0.525, 0.15);
    counterBody.castShadow = true;
    counterBody.receiveShadow = true;
    counterGroup.add(counterBody);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(4.55, 0.08, 0.95),
      new THREE.MeshLambertMaterial({ color: 0xd97706 })
    );
    counterTop.position.set(0, 1.08, 0.15);
    counterGroup.add(counterTop);

    // Termos Merah di kiri meja konter
    const thermosBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.34, 12),
      new THREE.MeshLambertMaterial({ color: 0xdc2626 })
    );
    thermosBody.position.set(-0.78, 1.29, 0.2);
    counterGroup.add(thermosBody);

    const thermosCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.09, 12),
      new THREE.MeshLambertMaterial({ color: 0x1c1917 })
    );
    thermosCap.position.set(-0.78, 1.5, 0.2);
    counterGroup.add(thermosCap);

    // Buku Utang kecil di tengah meja
    const bookMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.03, 0.2),
      new THREE.MeshLambertMaterial({ color: 0x2563eb })
    );
    bookMesh.position.set(-0.18, 1.135, 0.34);
    bookMesh.rotation.y = 0.22;
    counterGroup.add(bookMesh);

    // Dudukan QRIS Mainan di kanan meja konter
    const qrisBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.04, 0.14),
      new THREE.MeshLambertMaterial({ color: 0x78350f })
    );
    qrisBase.position.set(0.75, 1.14, 0.24);
    qrisBase.rotation.y = -0.25;
    counterGroup.add(qrisBase);

    const qrisBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.38, 0.025),
      new THREE.MeshBasicMaterial({ map: createQrisToyTexture() })
    );
    qrisBoard.position.set(0.75, 1.34, 0.24);
    qrisBoard.rotation.y = -0.25;
    counterGroup.add(qrisBoard);

    this.scene.add(counterGroup);

    // Rak Kayu Belakang + InstancedMesh Bungkus Mie
    const shelfMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
    [1.25, 1.72].forEach((yPos) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.07, 0.45), shelfMat);
      plank.position.set(0, yPos, -1.95);
      this.scene.add(plank);
    });

    const mieGeo = new THREE.BoxGeometry(0.26, 0.32, 0.18);
    const mieMat = new THREE.MeshLambertMaterial({ map: createMieTexture() });
    const mieCols = 14;
    const mieRows = 2;
    const mieInst = new THREE.InstancedMesh(mieGeo, mieMat, mieCols * mieRows);
    let idx = 0;
    for (let r = 0; r < mieRows; r++) {
      for (let c = 0; c < mieCols; c++) {
        this.scratchDummy.position.set(-2.15 + c * 0.33, 1.44 + r * 0.47, -1.9);
        this.scratchDummy.rotation.set(0, 0, 0);
        this.scratchDummy.updateMatrix();
        mieInst.setMatrixAt(idx++, this.scratchDummy.matrix);
      }
    }
    this.scene.add(mieInst);

    // Rak Dinding Atas: Kotak Saset Warna-warni memakai 1 InstancedMesh
    const boxGeo = new THREE.BoxGeometry(0.34, 0.28, 0.22);
    const boxMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const snackCols = 12;
    const snackRows = 4;
    const snackInst = new THREE.InstancedMesh(boxGeo, boxMat, snackCols * snackRows);
    const palette = [0x38bdf8, 0xfacc15, 0xf43f5e, 0x4ade80, 0xfb923c, 0xc084fc];
    const tmpColor = new THREE.Color();

    let sIdx = 0;
    for (let r = 0; r < snackRows; r++) {
      for (let c = 0; c < snackCols; c++) {
        this.scratchDummy.position.set(-2.2 + c * 0.4, 2.35 + r * 0.34, -2.05);
        this.scratchDummy.rotation.set(0, 0, 0);
        this.scratchDummy.updateMatrix();
        snackInst.setMatrixAt(sIdx, this.scratchDummy.matrix);
        tmpColor.setHex(palette[(r * 3 + c) % palette.length]);
        snackInst.setColorAt(sIdx, tmpColor);
        sIdx++;
      }
    }
    snackInst.instanceColor.needsUpdate = true;
    this.scene.add(snackInst);
  }

  _createBlockyRig({ shirtColor, pantsColor, hairColor, hasBun = false, hasPencil = false }) {
    const group = new THREE.Group();

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfcd5b5 });
    const shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor });
    const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });
    const hairMat = new THREE.MeshLambertMaterial({ color: hairColor });

    // Kaki kiri & kanan
    const legGeo = new THREE.BoxGeometry(0.24, 0.68, 0.26);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.14, 0.34, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.14, 0.34, 0);
    group.add(leftLeg, rightLeg);

    // Badan
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.3), shirtMat);
    torso.position.set(0, 1.02, 0);
    group.add(torso);

    // Lengan kiri & kanan (pivot di bahu)
    const armGeo = new THREE.BoxGeometry(0.2, 0.62, 0.22);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.39, 1.03, 0);
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.39, 1.03, 0);
    group.add(leftArm, rightArm);

    // Kepala
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.64, 0);

    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.5), skinMat);
    headGroup.add(headMesh);

    // Bidang wajah depan
    const faceMat = new THREE.MeshBasicMaterial({
      map: this.faceTextures.normal,
      transparent: true
    });
    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.44), faceMat);
    facePlane.position.set(0, 0, 0.255);
    headGroup.add(facePlane);

    // Rambut atas
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.54), hairMat);
    hairTop.position.set(0, 0.24, -0.01);
    headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.12), hairMat);
    hairBack.position.set(0, 0.08, -0.24);
    headGroup.add(hairBack);

    if (hasBun) {
      const bun = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.24), hairMat);
      bun.position.set(0, 0.36, -0.14);
      headGroup.add(bun);
    }

    if (hasPencil) {
      const pencil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8),
        new THREE.MeshLambertMaterial({ color: 0xf97316 })
      );
      pencil.position.set(0.3, 0.2, 0.02);
      pencil.rotation.z = -0.35;
      headGroup.add(pencil);
    }

    group.add(headGroup);

    // Bayangan lingkaran ringan di lantai
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.01;
    group.add(shadowDisc);

    return { group, headGroup, faceMat, leftLeg, rightLeg, leftArm, rightArm, torso, shirtMat, pantsMat, hairMat };
  }

  _buildMbakWarung() {
    this.mbakRig = this._createBlockyRig({
      shirtColor: 0xb9382c,
      pantsColor: 0x44403c,
      hairColor: 0x1c1917,
      hasBun: true,
      hasPencil: true
    });
    this.mbakRig.group.position.set(-0.22, 0, -0.68);
    this.scene.add(this.mbakRig.group);
  }

  _buildCustomer() {
    this.custRig = this._createBlockyRig({
      shirtColor: 0xf87171,
      pantsColor: 0x1e3a8a,
      hairColor: 0x1c1917,
      hasBun: false,
      hasPencil: false
    });
    this.custRig.group.position.set(0.18, 0, this.customerZ);
    this.custRig.group.rotation.y = this.customerRotY;
    this.scene.add(this.custRig.group);
  }

  setMbakExpression(expr) {
    this.mbakRig.faceMat.map = this.faceTextures[expr] || this.faceTextures.normal;
    this.mbakRig.faceMat.needsUpdate = true;
  }

  setCustomerAppearance(username, expression = 'normal') {
    if (username === 'darren.cahyadi8') {
      this.custRig.shirtMat.color.setHex(0xf87171);
      this.custRig.pantsMat.color.setHex(0x1e3a8a);
      this.custRig.hairMat.color.setHex(0x1c1917);
    } else {
      const h = hashUsername(username || 'tamu');
      const shirtPalette = [0x38bdf8, 0x4ade80, 0xfacc15, 0xc084fc, 0xfb923c, 0xf472b6, 0x2dd4bf];
      const pantsPalette = [0x1e293b, 0x1e3a8a, 0x3f3f46, 0x44403c];
      const hairPalette = [0x1c1917, 0x451a03, 0x292524];

      this.custRig.shirtMat.color.setHex(shirtPalette[h % shirtPalette.length]);
      this.custRig.pantsMat.color.setHex(pantsPalette[(h >> 3) % pantsPalette.length]);
      this.custRig.hairMat.color.setHex(hairPalette[(h >> 6) % hairPalette.length]);
    }

    this.custRig.faceMat.map = this.faceTextures[expression] || this.faceTextures.normal;
    this.custRig.faceMat.needsUpdate = true;
  }

  setCustomerExpression(expression) {
    this.custRig.faceMat.map = this.faceTextures[expression] || this.faceTextures.normal;
    this.custRig.faceMat.needsUpdate = true;
  }

  setCustomerAnimation(state) {
    this.customerState = state;
    if (state === 'walkIn') {
      this.customerZ = 3.6;
      this.customerRotY = Math.PI;
      this.custRig.group.visible = true;
    } else if (state === 'hidden') {
      this.custRig.group.visible = false;
    } else {
      this.custRig.group.visible = true;
    }
  }

  triggerGiftEffect(tier = 'small') {
    const count = tier === 'large' ? 22 : tier === 'medium' ? 14 : 8;
    const color = tier === 'large' ? 0xfacc15 : tier === 'medium' ? 0x38bdf8 : 0xf43f5e;
    if (tier === 'large') this.partyTimer = 4.5;

    for (let i = 0; i < count; i++) {
      const geo = new THREE.CylinderGeometry(0.11, 0.11, 0.03, 10);
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((Math.random() - 0.5) * 2.2, 1.3 + Math.random() * 0.5, 0.4 + Math.random() * 0.8);
      mesh.rotation.x = Math.PI / 2;
      this.scene.add(mesh);

      this.activeParticles.push({
        mesh,
        geo,
        mat,
        vy: 1.4 + Math.random() * 1.4,
        vx: (Math.random() - 0.5) * 0.9,
        life: 1.5 + Math.random() * 0.6
      });
    }
  }

  _updateFloatingTag(domEl, worldPos, visible = true) {
    if (!domEl) return;
    if (!visible) {
      domEl.style.opacity = '0';
      return;
    }
    this.scratchVec.copy(worldPos).project(this.camera);
    const x = (this.scratchVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this.scratchVec.y * 0.5 + 0.5) * window.innerHeight;
    domEl.style.left = `${x.toFixed(1)}px`;
    domEl.style.top = `${y.toFixed(1)}px`;
    domEl.style.opacity = '1';
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.setQuality(this.quality);
  }

  start() {
    const animate = () => {
      requestAnimationFrame(animate);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.getElapsedTime();

      // Animasi idle Mbak Warung
      this.mbakRig.group.position.y = Math.sin(elapsed * 2.4) * 0.018;
      this.mbakRig.rightArm.rotation.x = Math.sin(elapsed * 3.1) * 0.12 - 0.15;

      // Animasi Pelanggan sesuai state
      const c = this.custRig;
      if (this.customerState === 'walkIn') {
        this.customerZ = THREE.MathUtils.lerp(this.customerZ, 1.32, dt * 4.2);
        this.customerRotY = Math.PI;
        c.group.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.06;
        c.leftLeg.rotation.x = Math.sin(elapsed * 11) * 0.45;
        c.rightLeg.rotation.x = -Math.sin(elapsed * 11) * 0.45;
        c.leftArm.rotation.x = -Math.sin(elapsed * 11) * 0.35;
        c.rightArm.rotation.x = Math.sin(elapsed * 11) * 0.35;
        c.headGroup.rotation.x = 0;
      } else if (this.customerState === 'happy') {
        c.group.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.24;
        c.leftArm.rotation.z = -2.5;
        c.rightArm.rotation.z = 2.5;
        c.leftLeg.rotation.x = 0;
        c.rightLeg.rotation.x = 0;
        c.headGroup.rotation.x = 0;
      } else if (this.customerState === 'reject') {
        this.customerZ = THREE.MathUtils.lerp(this.customerZ, 1.56, dt * 3);
        c.group.position.y = 0;
        c.headGroup.rotation.x = 0.24; // Menunduk lemas
        c.leftArm.rotation.z = 0;
        c.rightArm.rotation.z = 0;
      } else if (this.customerState === 'walkOut') {
        this.customerRotY = THREE.MathUtils.lerp(this.customerRotY, 0, dt * 8);
        this.customerZ += dt * 2.4;
        c.group.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.06;
        c.leftLeg.rotation.x = Math.sin(elapsed * 11) * 0.45;
        c.rightLeg.rotation.x = -Math.sin(elapsed * 11) * 0.45;
        c.headGroup.rotation.x = 0;
      } else {
        // idle
        this.customerZ = THREE.MathUtils.lerp(this.customerZ, 1.32, dt * 5);
        this.customerRotY = Math.PI;
        c.group.position.y = Math.sin(elapsed * 2.2) * 0.015;
        c.leftLeg.rotation.x = 0;
        c.rightLeg.rotation.x = 0;
        c.leftArm.rotation.x = 0;
        c.rightArm.rotation.x = 0;
        c.leftArm.rotation.z = 0;
        c.rightArm.rotation.z = 0;
        c.headGroup.rotation.x = 0;
      }

      c.group.position.z = this.customerZ;
      c.group.rotation.y = this.customerRotY;

      // Update partikel gift & bersihkan memori saat selesai
      for (let i = this.activeParticles.length - 1; i >= 0; i--) {
        const p = this.activeParticles[i];
        p.life -= dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.rotation.z += dt * 6;
        if (p.life <= 0) {
          this.scene.remove(p.mesh);
          p.geo.dispose();
          p.mat.dispose();
          this.activeParticles.splice(i, 1);
        }
      }

      // Efek lampu pesta VIP
      if (this.partyTimer > 0) {
        this.partyTimer -= dt;
        this.warungBulb.color.setHSL((elapsed * 2) % 1, 0.9, 0.6);
        this.warungBulb.intensity = 2.6;
      } else {
        this.warungBulb.color.setHex(0xfef08a);
      }

      // Proyeksi label nama 3D ke DOM
      this._updateFloatingTag(
        this.domRefs.tagMbak,
        new THREE.Vector3(-0.22, 2.28, -0.68),
        true
      );
      this._updateFloatingTag(
        this.domRefs.tagCustomer,
        new THREE.Vector3(0.18, 2.08 + c.group.position.y, this.customerZ),
        this.customerState !== 'hidden'
      );

      this.renderer.render(this.scene, this.camera);
    };

    animate();
  }
}
