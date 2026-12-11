/* ==========================================================================
   3B Birim Küp Görünüm Atölyesi — Mustafa Fatih Bal (MAT.7.4.1)
   Tam Çevrimdışı Three.js 3B Motoru • Gerçek Zamanlı 2B İzdüşüm •
   Simetri Kanıt Laboratuvarı • Kat Planı • 4 Öğrenme Modu • MFB Maskot Rehber
   ========================================================================== */

(() => {
  'use strict';

  // =========================================================================
  // 1. SABİTLER, RENK PALETLERİ VE HAZIR YAPILAR
  // =========================================================================
  const GRID_SIZE = 5;
  const HALF = 2; // x, z in [-2..2]
  const MAX_Y = 4; // y in [0..4] (5 kat)

  const CUBE_PALETTE = [
    { name: 'Atölye Mavisi', hex: 0x2d8be8, css: '#2d8be8' },
    { name: 'MFB Bakır',     hex: 0xd96827, css: '#d96827' },
    { name: 'Zümrüt',        hex: 0x1aa172, css: '#1aa172' },
    { name: 'Altın Gönye',   hex: 0xe3a018, css: '#e3a018' },
    { name: 'Mercan',        hex: 0xd94b5b, css: '#d94b5b' },
    { name: 'Çivit',         hex: 0x6757d6, css: '#6757d6' }
  ];

  const LAYER_COLORS = [0x2d8be8, 0x1aa172, 0xe3a018, 0xd96827, 0xbe3b67];

  const DIR_META = {
    iso:    { label: '3B İzometrik Görünüm', poss: '3B görünümü',      short: '3B',   color: '#132238' },
    front:  { label: 'Önden Görünüm',        poss: 'Önden görünümü',   short: 'Ön',   color: '#1d70d4' },
    back:   { label: 'Arkadan Görünüm',      poss: 'Arkadan görünümü', short: 'Arka', color: '#5e4fd4' },
    right:  { label: 'Sağdan Görünüm',       poss: 'Sağdan görünümü',  short: 'Sağ',  color: '#118a61' },
    left:   { label: 'Soldan Görünüm',       poss: 'Soldan görünümü',  short: 'Sol',  color: '#d9681e' },
    top:    { label: 'Üstten Görünüm',       poss: 'Üstten görünümü',  short: 'Üst',  color: '#0c8c9d' },
    bottom: { label: 'Alttan Görünüm',       poss: 'Alttan görünümü',  short: 'Alt',  color: '#be3b67' }
  };

  // Maskot poz yolları (tek-dosya derleyici bu yolları otomatik base64'e çevirir)
  const MASCOT_POSES = window.__MFB_ASSETS__ || {
    ogretmen: 'gorunum-atolyesi/assets/maskot_ogretmen.webp',
    anlatim:  'gorunum-atolyesi/assets/maskot_anlatim.webp',
    pufnokta: 'gorunum-atolyesi/assets/maskot_pufnokta.webp',
    dusunen:  'gorunum-atolyesi/assets/maskot_dusunen.webp',
    buyutec:  'gorunum-atolyesi/assets/maskot_buyutec.webp',
    basari:   'gorunum-atolyesi/assets/maskot_basari.webp'
  };

  const PUF_NOKTALAR = [
    'Önden ve arkadan görünümler birbirinin yatay ayna simetriğidir; görünen kare sayıları her zaman eşittir!',
    'Sağdan ve soldan görünümler de birbirinin ayna simetriğidir. Sağ paneldeki "Simetri" sekmesinde katlayıp kanıtlayabilirsin!',
    'Önden görünümü çizmek için her sütundaki EN YÜKSEK küp kulesini bulman yeterlidir; arkadaki kısa kuleler öndekinin arkasında gizlenir.',
    'Sağdan bakarken ÖN taraf solunda, ARKA taraf sağında kalır! Zemindeki renkli yön tabelalarına dikkat et.',
    'Üstten görünümdeki kare sayısı, yapının tabanında kaç farklı sütunda küp bulunduğunu verir; kat yüksekliğini ise tek başına göstermez.',
    'Aynı Ön, Sağ ve Üst görünüme sahip birden fazla 3B yapı kurulabilir! "Görünümden İnşa" modunda en az küple kurmayı dene.',
    'X-Ray düğmesine basarak ön sıraların arkasında gizlenen küpleri saydam biçimde görebilirsin.',
    'İzdüşüm Perdesi açıkken 3B cismin arka duvara, sol duvara ve zemine nasıl 2B gölge düşürdüğünü canlı izleyebilirsin!'
  ];

  // 12 Hazır Yapı (4 MEB Ders Kitabı + 8 Özgün Kademeli Yapı)
  const PRESETS = [
    // MEB Ders Kitabı Örnekleri
    {
      id: 'meb_120_1', group: 'meb', name: 'S.120 • 1', color: 0x2d8be8,
      cubes: [[-1,0,1],[-1,1,1],[-1,0,0],[-1,1,0],[0,0,0],[0,1,0],[1,0,0]]
    },
    {
      id: 'meb_120_2a', group: 'meb', name: 'S.120 • 2a', color: 0xd94b5b,
      cubes: [
        [-1,0,-1],[0,0,-1],[1,0,-1],[-1,0,0],[0,0,0],[1,0,0],[-1,0,1],[0,0,1],[1,0,1],
        [-1,1,-1],[0,1,-1],[-1,1,0],[0,1,0],[-1,2,-1]
      ]
    },
    {
      id: 'meb_120_2b', group: 'meb', name: 'S.120 • 2b', color: 0x1aa172,
      cubes: [
        [-1,0,-1],[0,0,-1],[1,0,-1],[-1,0,0],[0,0,0],[-1,0,1],
        [-1,1,-1],[0,1,-1],[-1,1,0],[-1,2,-1]
      ]
    },
    {
      id: 'meb_120_2c', group: 'meb', name: 'S.120 • 2c', color: 0x6757d6,
      cubes: [
        [-1,0,-1],[0,0,-1],[1,0,-1],[-1,0,0],[0,0,0],[1,0,0],[-1,0,1],[0,0,1],
        [-1,1,-1],[0,1,-1],[-1,1,0],[-1,2,-1]
      ]
    },
    // Seviyeli Özgün Yapılar
    {
      id: 'basamak', group: 'custom', name: 'Basamak Kule', color: 0xd96827,
      cubes: [[-1,0,-1],[-1,1,-1],[-1,2,-1],[0,0,-1],[0,1,-1],[1,0,-1],[1,0,0]]
    },
    {
      id: 'kopru', group: 'custom', name: 'Köprü Kemer', color: 0x2d8be8,
      cubes: [[-1,0,0],[-1,1,0],[-1,2,0],[0,2,0],[1,2,0],[1,1,0],[1,0,0],[1,0,1],[-1,0,-1]]
    },
    {
      id: 'gizli_kale', group: 'custom', name: 'Gizli Küp Kale', color: 0xe3a018,
      cubes: [
        [-1,0,1],[-1,1,1],[0,0,1],[0,1,1],[1,0,1],[1,1,1],
        [-1,0,0],[0,0,0],[1,0,0],[-1,0,-1],[0,0,-1],[0,1,-1],[0,2,-1]
      ]
    },
    {
      id: 'cift_teras', group: 'custom', name: 'Çift Teras', color: 0x1aa172,
      cubes: [[-1,0,-1],[-1,1,-1],[0,0,-1],[0,0,0],[1,0,0],[1,1,0],[1,0,1]]
    },
    {
      id: 'z_blok', group: 'custom', name: 'Z-Kalesi', color: 0x6757d6,
      cubes: [[-1,0,-1],[0,0,-1],[0,1,-1],[0,0,0],[0,1,0],[0,2,0],[0,0,1],[1,0,1],[1,1,1]]
    },
    {
      id: 'ikiz_kule', group: 'custom', name: 'İkiz Kuleler', color: 0xd94b5b,
      cubes: [
        [-1,0,-1],[-1,1,-1],[-1,2,-1],[0,0,-1],[1,0,-1],[1,1,-1],
        [-1,0,1],[0,0,1],[1,0,1],[1,1,1],[1,2,1]
      ]
    },
    {
      id: 't_anit', group: 'custom', name: 'T-Anıtı', color: 0xd96827,
      cubes: [
        [-1,0,-1],[0,0,-1],[1,0,-1],[0,0,0],[0,0,1],
        [-1,1,-1],[0,1,-1],[1,1,-1],[0,1,0],[0,2,-1]
      ]
    },
    {
      id: 'lgs_usta', group: 'custom', name: 'LGS Seçici', color: 0x2d8be8,
      cubes: [
        [-1,0,-1],[0,0,-1],[1,0,-1],[-1,0,0],[1,0,0],[-1,0,1],[0,0,1],[1,0,1],
        [-1,1,-1],[-1,2,-1],[1,1,-1],[1,1,1],[1,2,1],[0,1,1]
      ]
    }
  ];

  // 10 Doğrulanmış "Görünümden 3B İnşa" Görevi (Python exact solver ile min/max kesinleşti)
  const BUILD_CHALLENGES = [
    { name: 'Köşe Basamak',  diff: 'Kolay', min: 4,  max: 4,  cubes: [[-1,0,0],[-1,1,0],[0,0,0],[0,0,1]] },
    { name: 'L-Kule',        diff: 'Kolay', min: 6,  max: 7,  cubes: [[-1,0,1],[-1,1,1],[-1,0,0],[-1,1,0],[0,0,0],[0,1,0],[1,0,0]] },
    { name: 'Merdiven Blok', diff: 'Kolay', min: 7,  max: 7,  cubes: [[-1,0,-1],[-1,1,-1],[-1,2,-1],[0,0,-1],[0,1,-1],[1,0,-1],[1,0,0]] },
    { name: 'Çift Teras',    diff: 'Orta',  min: 7,  max: 7,  cubes: [[-1,0,-1],[-1,1,-1],[0,0,-1],[0,0,0],[1,0,0],[1,1,0],[1,0,1]] },
    { name: 'Köşe Piramit',  diff: 'Orta',  min: 9,  max: 11, cubes: [[-1,0,-1],[0,0,-1],[1,0,-1],[-1,0,0],[0,0,0],[-1,0,1],[-1,1,-1],[0,1,-1],[-1,1,0],[-1,2,-1]] },
    { name: 'Z-Kalesi',      diff: 'Orta',  min: 9,  max: 10, cubes: [[-1,0,-1],[0,0,-1],[0,1,-1],[0,0,0],[0,1,0],[0,2,0],[0,0,1],[1,0,1],[1,1,1]] },
    { name: 'İkiz Kuleler',  diff: 'Orta',  min: 10, max: 14, cubes: [[-1,0,-1],[-1,1,-1],[-1,2,-1],[0,0,-1],[1,0,-1],[1,1,-1],[-1,0,1],[0,0,1],[1,0,1],[1,1,1],[1,2,1]] },
    { name: 'T-Anıtı',       diff: 'Zor',   min: 10, max: 10, cubes: [[-1,0,-1],[0,0,-1],[1,0,-1],[0,0,0],[0,0,1],[0,1,-1],[0,1,0],[0,2,-1],[-1,1,-1],[1,1,-1]] },
    { name: 'Basamak Kale',  diff: 'Zor',   min: 12, max: 14, cubes: [[-1,0,-1],[0,0,-1],[1,0,-1],[-1,0,0],[0,0,0],[1,0,0],[-1,0,1],[0,0,1],[1,0,1],[-1,1,-1],[0,1,-1],[-1,1,0],[0,1,0],[-1,2,-1]] },
    { name: 'LGS Usta Yapı', diff: 'Zor',   min: 13, max: 18, cubes: [[-1,0,-1],[0,0,-1],[1,0,-1],[-1,0,0],[1,0,0],[-1,0,1],[0,0,1],[1,0,1],[-1,1,-1],[-1,2,-1],[1,1,-1],[1,1,1],[1,2,1],[0,1,1]] }
  ];

  // 8 Aşamalı "2B Görünüm Çiz" Görevi
  const DRAW_CHALLENGES = [
    { presetId: 'meb_120_1',  dir: 'front', title: 'Önden Görünüm' },
    { presetId: 'meb_120_1',  dir: 'top',   title: 'Üstten Görünüm' },
    { presetId: 'basamak',    dir: 'right', title: 'Sağdan Görünüm' },
    { presetId: 'cift_teras', dir: 'front', title: 'Önden Görünüm' },
    { presetId: 'meb_120_2b', dir: 'left',  title: 'Soldan Görünüm' },
    { presetId: 'z_blok',     dir: 'back',  title: 'Arkadan Görünüm' },
    { presetId: 't_anit',     dir: 'right', title: 'Sağdan Görünüm' },
    { presetId: 'lgs_usta',   dir: 'top',   title: 'Üstten Görünüm' }
  ];

  // =========================================================================
  // 2. UYGULAMA DURUMU (STATE)
  // =========================================================================
  const state = {
    mode: 'explore',          // explore | draw | build | quiz
    tool: 'add',              // add | del | paint
    selectedColor: CUBE_PALETTE[0].hex,
    activeView: 'iso',        // iso | front | back | right | left | top | bottom
    theme: 'light',
    soundEnabled: true,
    xray: false,
    layerColor: false,
    projWalls: false,
    sliceMaxY: 5,
    paperStyle2D: 'grid',     // grid | dot
    paperStyleDraw: 'grid',   // grid | dot
    hide2DAnswers: false,
    symFolded: false,
    score: 0,
    streak: 0,
    tipIndex: 0,
    activePresetId: 'meb_120_1',
    // Draw mode
    drawIdx: 0,
    drawGrid: createEmptyGrid(),
    drawChecked: false,
    // Build mode
    buildIdx: 0,
    buildSolved: false,
    // Quiz mode
    quizNum: 0,
    quizCurrent: null,
    quizAnswered: false,
    // Undo / Redo
    undoStack: [],
    redoStack: []
  };

  function createEmptyGrid() {
    return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));
  }

  // =========================================================================
  // 3. WEB AUDIO SES MOTORU (KAPATILABİLİR)
  // =========================================================================
  let audioCtx = null;
  function ensureAudio() {
    if (!state.soundEnabled) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playSound(type) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'win') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.075);
        gain.gain.setValueAtTime(0.14, now + idx * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.075);
        osc.stop(now + idx * 0.075 + 0.25);
      });
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'add') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now); osc.stop(now + 0.09);
    } else if (type === 'del') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now); osc.stop(now + 0.1);
    } else if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.045);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.start(now); osc.stop(now + 0.06);
    } else if (type === 'wrong') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(205, now);
      osc.frequency.linearRampToValueAtTime(138, now + 0.19);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.start(now); osc.stop(now + 0.22);
    }
  }

  // =========================================================================
  // 4. THREE.JS 3B SAHNE, KAMERA VE GÖRSEL MOTORU
  // =========================================================================
  const stageEl = document.getElementById('canvas-stage');
  const scene = new THREE.Scene();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(stageEl.clientWidth, stageEl.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stageEl.insertBefore(renderer.domElement, stageEl.firstChild);

  const aspect = stageEl.clientWidth / Math.max(stageEl.clientHeight, 1);
  const perspCam = new THREE.PerspectiveCamera(38, aspect, 0.1, 200);
  const ORTHO_BASE = 8.4;
  let orthoZoom = 1.0;
  const orthoCam = new THREE.OrthographicCamera(
    (-ORTHO_BASE * aspect) / 2,
    (ORTHO_BASE * aspect) / 2,
    ORTHO_BASE / 2,
    -ORTHO_BASE / 2,
    0.1,
    120
  );
  let activeCam = perspCam;

  // Işıklandırma (Stüdyo kalitesinde yumuşak ve net kenar kontrastı)
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7d7ea, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 0.78);
  keyLight.position.set(8, 15, 11);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 36;
  const sc = 5.5;
  keyLight.shadow.camera.left = -sc;
  keyLight.shadow.camera.right = sc;
  keyLight.shadow.camera.top = sc;
  keyLight.shadow.camera.bottom = -sc;
  keyLight.shadow.bias = -0.0006;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xdcebff, 0.44);
  fillLight.position.set(-10, 7, -8);
  scene.add(fillLight);

  const bottomLight = new THREE.DirectionalLight(0xf3f7ff, 0.42);
  bottomLight.position.set(0, -12, 2);
  scene.add(bottomLight);

  // Zemin Plakası ve Mimarlık Izgarası
  const floorGroup = new THREE.Group();
  scene.add(floorGroup);

  const floorGeo = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  floorGroup.add(floorMesh);

  // Görünmez raycast zemin plakası (Alt görünümde bile referans sabit)
  const hitFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitFloor.rotation.x = -Math.PI / 2;
  scene.add(hitFloor);

  let gridHelper = new THREE.GridHelper(GRID_SIZE, GRID_SIZE, 0x94a8c2, 0xcbd7e6);
  gridHelper.position.y = 0.004;
  floorGroup.add(gridHelper);

  // Zemin dış çerçeve hattı
  const borderPts = [
    new THREE.Vector3(-2.5, 0.008, -2.5),
    new THREE.Vector3( 2.5, 0.008, -2.5),
    new THREE.Vector3( 2.5, 0.008,  2.5),
    new THREE.Vector3(-2.5, 0.008,  2.5),
    new THREE.Vector3(-2.5, 0.008, -2.5)
  ];
  const floorBorder = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(borderPts),
    new THREE.LineBasicMaterial({ color: 0x52647d })
  );
  floorGroup.add(floorBorder);

  // "Görünümden İnşa" modunda 3x3 merkez rehber çerçevesi
  const zone3Pts = [
    new THREE.Vector3(-1.5, 0.014, -1.5),
    new THREE.Vector3( 1.5, 0.014, -1.5),
    new THREE.Vector3( 1.5, 0.014,  1.5),
    new THREE.Vector3(-1.5, 0.014,  1.5),
    new THREE.Vector3(-1.5, 0.014, -1.5)
  ];
  const buildZoneFrame = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(zone3Pts),
    new THREE.LineBasicMaterial({ color: 0xc85a17 })
  );
  buildZoneFrame.visible = false;
  floorGroup.add(buildZoneFrame);

  // 4 Renkli Yön Tabelası (ÖN, ARKA, SAĞ, SOL)
  const labelsGroup = new THREE.Group();
  scene.add(labelsGroup);

  function createDirectionSign(text, x, z, rotY, bgCss) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 104;
    const g = c.getContext('2d');
    const r = 24;
    g.fillStyle = bgCss;
    g.beginPath();
    g.moveTo(r, 8);
    g.lineTo(c.width - r, 8);
    g.quadraticCurveTo(c.width - 8, 8, c.width - 8, r);
    g.lineTo(c.width - 8, c.height - r);
    g.quadraticCurveTo(c.width - 8, c.height - 8, c.width - r, c.height - 8);
    g.lineTo(r, c.height - 8);
    g.quadraticCurveTo(8, c.height - 8, 8, c.height - r);
    g.lineTo(8, r);
    g.quadraticCurveTo(8, 8, r, 8);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 4;
    g.stroke();

    g.fillStyle = '#ffffff';
    g.font = '800 44px "Plus Jakarta Sans", -apple-system, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, c.height / 2 + 2);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.56), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rotY;
    mesh.position.set(x, 0.012, z);
    labelsGroup.add(mesh);
  }

  createDirectionSign('ÖN',   0,    3.18, 0,           '#1d70d4');
  createDirectionSign('ARKA', 0,   -3.18, 0,           '#5e4fd4');
  createDirectionSign('SAĞ',  3.18, 0,    Math.PI / 2, '#118a61');
  createDirectionSign('SOL', -3.18, 0,    Math.PI / 2, '#d9681e');

  // Canlı İzdüşüm Perdeleri (Arka: Ön Görünüm, Sol: Sağ Görünüm, Zemin: Üst Görünüm)
  const projWallGroup = new THREE.Group();
  projWallGroup.visible = false;
  scene.add(projWallGroup);

  function createProjWallBacking(w, h, colorHex, pos, rot) {
    const grp = new THREE.Group();
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false })
    );
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)),
      new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55 })
    );
    grp.add(pane, frame);
    grp.position.set(pos[0], pos[1], pos[2]);
    grp.rotation.set(rot[0], rot[1], rot[2]);
    return grp;
  }

  const backWall = createProjWallBacking(5, 5, 0x1d70d4, [0, 2.5, -2.62], [0, 0, 0]);
  const leftWall = createProjWallBacking(5, 5, 0x118a61, [-2.62, 2.5, 0], [0, Math.PI / 2, 0]);
  projWallGroup.add(backWall, leftWall);
  const projTilesGroup = new THREE.Group();
  projWallGroup.add(projTilesGroup);

  // Küp veri deposu ve 3B gruplar
  const cubesMap = new Map(); // key "x,y,z" -> { gx, gy, gz, color, mesh, edges }
  const cubesGroup = new THREE.Group();
  scene.add(cubesGroup);

  // Quiz harf etiketleri (A, B, C, D) 3B sprite grubu
  const badgeGroup = new THREE.Group();
  scene.add(badgeGroup);

  // Hover Hayalet Küp (Küp Ekle / Sil / Boya önizlemesi)
  const unitGeo = new THREE.BoxGeometry(0.996, 0.996, 0.996);
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.001, 1.001, 1.001));

  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x138a57,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });
  const ghostMesh = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), ghostMat);
  const ghostEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)),
    new THREE.LineBasicMaterial({ color: 0x138a57 })
  );
  ghostMesh.add(ghostEdge);
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  // =========================================================================
  // 5. KAMERA YÖRÜNGE VE TAM DİK ORTOGRAFİK GEÇİŞ MOTORU
  // =========================================================================
  const orbit = {
    theta: Math.PI * 0.24,   // Yatay açı (Ön + Sağ izometrik)
    phi:   Math.PI * 0.31,   // Dikey eğim (0=tepe, PI/2=ufuk)
    radius: 12.2,
    target: new THREE.Vector3(0, 1.0, 0),
    // Animasyon hedefi
    anim: null
  };

  function keyOf(gx, gy, gz) {
    return `${gx},${gy},${gz}`;
  }

  function inBounds(gx, gy, gz) {
    return gx >= -HALF && gx <= HALF && gz >= -HALF && gz <= HALF && gy >= 0 && gy <= MAX_Y;
  }

  function getStructureCenterY() {
    if (cubesMap.size === 0) return 0.9;
    let maxY = 0;
    cubesMap.forEach((c) => {
      if (c.gy + 1 > maxY) maxY = c.gy + 1;
    });
    return Math.max(0.85, maxY * 0.5);
  }

  function applyPerspectiveFromOrbit() {
    const sinPhi = Math.sin(orbit.phi);
    perspCam.position.set(
      orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
    );
    perspCam.up.set(0, 1, 0);
    perspCam.lookAt(orbit.target);
  }

  function applyStrictOrthoCamera(view) {
    const cy = getStructureCenterY();
    const d = 18;
    const w = stageEl.clientWidth;
    const h = Math.max(stageEl.clientHeight, 1);
    const asp = w / h;
    const frustum = ORTHO_BASE / orthoZoom;

    orthoCam.left = (-frustum * asp) / 2;
    orthoCam.right = (frustum * asp) / 2;
    orthoCam.top = frustum / 2;
    orthoCam.bottom = -frustum / 2;
    orthoCam.updateProjectionMatrix();

    if (view === 'front') {
      orthoCam.up.set(0, 1, 0);
      orthoCam.position.set(0, cy, d);
      orthoCam.lookAt(0, cy, 0);
    } else if (view === 'back') {
      orthoCam.up.set(0, 1, 0);
      orthoCam.position.set(0, cy, -d);
      orthoCam.lookAt(0, cy, 0);
    } else if (view === 'right') {
      orthoCam.up.set(0, 1, 0);
      orthoCam.position.set(d, cy, 0);
      orthoCam.lookAt(0, cy, 0);
    } else if (view === 'left') {
      orthoCam.up.set(0, 1, 0);
      orthoCam.position.set(-d, cy, 0);
      orthoCam.lookAt(0, cy, 0);
    } else if (view === 'top') {
      // ARKA (-Z) yukarı, ÖN (+Z) aşağı, SOL (-X) sol, SAĞ (+X) sağ
      orthoCam.up.set(0, 0, -1);
      orthoCam.position.set(0, d, 0);
      orthoCam.lookAt(0, 0, 0);
    } else if (view === 'bottom') {
      // ÖN (+Z) yukarı, ARKA (-Z) aşağı, SOL (-X) sol, SAĞ (+X) sağ
      orthoCam.up.set(0, 0, 1);
      orthoCam.position.set(0, -d, 0);
      orthoCam.lookAt(0, 0, 0);
    }
  }

  function updateFloorVisibilityForView(view) {
    const isBottom = view === 'bottom';
    const isSideOrtho = ['front', 'back', 'right', 'left'].includes(view);
    floorMesh.visible = !isBottom && !isSideOrtho;
    gridHelper.visible = !isBottom && !isSideOrtho;
    floorBorder.visible = !isBottom;
    labelsGroup.visible = !isBottom && !isSideOrtho;
    buildZoneFrame.visible = state.mode === 'build' && !isBottom && !isSideOrtho;
  }

  function setView(view, instant = false) {
    state.activeView = view;
    document.querySelectorAll('.cam-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === view);
    });
    document.querySelectorAll('.v2d-card').forEach((c) => {
      c.classList.toggle('active-view', c.dataset.view === view);
    });

    if (view === 'iso') {
      activeCam = perspCam;
      updateFloorVisibilityForView('iso');
      const targetTheta = Math.PI * 0.24;
      const targetPhi = Math.PI * 0.31;
      const targetY = getStructureCenterY();
      if (instant) {
        orbit.theta = targetTheta;
        orbit.phi = targetPhi;
        orbit.target.set(0, targetY, 0);
        orbit.anim = null;
        applyPerspectiveFromOrbit();
      } else {
        orbit.anim = {
          start: performance.now(),
          dur: 280,
          fromTheta: orbit.theta,
          toTheta: targetTheta,
          fromPhi: orbit.phi,
          toPhi: targetPhi,
          fromY: orbit.target.y,
          toY: targetY,
          lockOrtho: null
        };
      }
    } else {
      // Önce perspektif kamerayı eksene yumuşakça hizala, bitince TAM DİK Ortografik kameraya kilitle!
      const targets = {
        front:  { theta: 0,           phi: Math.PI / 2 },
        back:   { theta: Math.PI,     phi: Math.PI / 2 },
        right:  { theta: Math.PI / 2, phi: Math.PI / 2 },
        left:   { theta: -Math.PI / 2, phi: Math.PI / 2 },
        top:    { theta: 0,           phi: 0.02 },
        bottom: { theta: 0,           phi: Math.PI - 0.02 }
      };
      const t = targets[view];
      const targetY = getStructureCenterY();
      if (instant) {
        orbit.theta = t.theta;
        orbit.phi = t.phi;
        orbit.target.set(0, targetY, 0);
        orbit.anim = null;
        activeCam = orthoCam;
        applyStrictOrthoCamera(view);
        updateFloorVisibilityForView(view);
      } else {
        activeCam = perspCam;
        updateFloorVisibilityForView('iso');
        // En kısa yatay açı farkı
        let dTheta = t.theta - orbit.theta;
        while (dTheta > Math.PI) dTheta -= Math.PI * 2;
        while (dTheta < -Math.PI) dTheta += Math.PI * 2;
        orbit.anim = {
          start: performance.now(),
          dur: 260,
          fromTheta: orbit.theta,
          toTheta: orbit.theta + dTheta,
          fromPhi: orbit.phi,
          toPhi: t.phi,
          fromY: orbit.target.y,
          toY: targetY,
          lockOrtho: view
        };
      }

      // Maskot yön rehberi tepkisi
      if (state.mode === 'explore') {
        const viewHints = {
          front:  'Önden tam dik bakıştayız! Her sütunda en yüksek kule kaç katlıysa o kadar kare görünür.',
          back:   'Arkadan görünüm, önden görünümün yatay aynadaki yansımasıdır. Kare sayıları birebir aynıdır!',
          right:  'Sağdan tam dik bakıştayız! ÖN taraf solunda, ARKA taraf sağında kalır.',
          left:   'Soldan görünüm, sağdan görünümün yatay simetriğidir. Sağ paneldeki Simetri sekmesinden kanıtlayabilirsin!',
          top:    'Üstten görünüm yapının taban ayak izidir! Kat yüksekliğini görmek için sağdaki "Kat Planı" sekmesine bak.',
          bottom: 'Alttan görünüm üstten görünümün dikey simetriğidir; zemin plakasını gizledik ki tabanı net görebilesin!'
        };
        setMascot('buyutec', viewHints[view]);
      }
    }
    updateViewHUD();
  }

  // =========================================================================
  // 6. KÜP EKLEME, SİLME, BOYAMA VE UNDO/REDO
  // =========================================================================
  function createCubeVisual(gx, gy, gz, colorHex) {
    const effColor = state.layerColor ? LAYER_COLORS[Math.min(gy, LAYER_COLORS.length - 1)] : colorHex;
    const mat = new THREE.MeshLambertMaterial({
      color: effColor,
      transparent: state.xray,
      opacity: state.xray ? 0.36 : 1.0,
      depthWrite: !state.xray
    });
    const mesh = new THREE.Mesh(unitGeo, mat);
    mesh.position.set(gx, gy + 0.5, gz);
    mesh.castShadow = !state.xray;
    mesh.receiveShadow = true;
    mesh.userData = { gx, gy, gz };

    const edgeColor = state.theme === 'dark' ? 0x0b1524 : 0x132238;
    const edges = new THREE.LineSegments(
      edgeGeo,
      new THREE.LineBasicMaterial({ color: edgeColor, transparent: true, opacity: state.xray ? 0.72 : 0.88 })
    );
    mesh.add(edges);
    mesh.visible = gy < state.sliceMaxY;
    cubesGroup.add(mesh);
    return { gx, gy, gz, color: colorHex, mesh, edges };
  }

  function snapshotCubes() {
    const arr = [];
    cubesMap.forEach((c) => arr.push([c.gx, c.gy, c.gz, c.color]));
    return arr;
  }

  function pushUndo() {
    state.undoStack.push(snapshotCubes());
    if (state.undoStack.length > 60) state.undoStack.shift();
    state.redoStack.length = 0;
    updateUndoRedoButtons();
  }

  function restoreSnapshot(arr) {
    clearCubesInternal();
    arr.forEach(([x, y, z, col]) => addCubeInternal(x, y, z, col));
    onStructureChanged();
  }

  function updateUndoRedoButtons() {
    document.getElementById('btn-undo').disabled = state.undoStack.length === 0;
    document.getElementById('btn-redo').disabled = state.redoStack.length === 0;
  }

  function addCubeInternal(gx, gy, gz, colorHex) {
    if (!inBounds(gx, gy, gz)) return false;
    const k = keyOf(gx, gy, gz);
    if (cubesMap.has(k)) return false;
    const item = createCubeVisual(gx, gy, gz, colorHex);
    cubesMap.set(k, item);
    return true;
  }

  function addCube(gx, gy, gz, colorHex = state.selectedColor, record = true) {
    if (!inBounds(gx, gy, gz)) {
      showToast('Zemin sınırına (5×5×5) ulaştın!');
      return false;
    }
    const k = keyOf(gx, gy, gz);
    if (cubesMap.has(k)) return false;
    if (record) pushUndo();
    addCubeInternal(gx, gy, gz, colorHex);
    playSound('add');
    onStructureChanged();
    return true;
  }

  function removeCube(gx, gy, gz, record = true) {
    const k = keyOf(gx, gy, gz);
    const item = cubesMap.get(k);
    if (!item) return false;
    if (record) pushUndo();
    cubesGroup.remove(item.mesh);
    item.mesh.material.dispose();
    item.edges.material.dispose();
    cubesMap.delete(k);
    playSound('del');
    onStructureChanged();
    return true;
  }

  function paintCube(gx, gy, gz, colorHex = state.selectedColor) {
    const item = cubesMap.get(keyOf(gx, gy, gz));
    if (!item || item.color === colorHex) return;
    pushUndo();
    item.color = colorHex;
    refreshCubeMaterials();
    playSound('click');
    onStructureChanged();
  }

  function clearCubesInternal() {
    cubesMap.forEach((item) => {
      cubesGroup.remove(item.mesh);
      item.mesh.material.dispose();
      item.edges.material.dispose();
    });
    cubesMap.clear();
  }

  function clearAllCubes(record = true) {
    if (cubesMap.size === 0) return;
    if (record) pushUndo();
    clearCubesInternal();
    playSound('del');
    onStructureChanged();
  }

  function refreshCubeMaterials() {
    const edgeColor = state.theme === 'dark' ? 0x0b1524 : 0x132238;
    cubesMap.forEach((item) => {
      const eff = state.layerColor ? LAYER_COLORS[Math.min(item.gy, LAYER_COLORS.length - 1)] : item.color;
      item.mesh.material.color.setHex(eff);
      item.mesh.material.transparent = state.xray;
      item.mesh.material.opacity = state.xray ? 0.36 : 1.0;
      item.mesh.material.depthWrite = !state.xray;
      item.mesh.material.needsUpdate = true;
      item.mesh.castShadow = !state.xray;
      item.edges.material.color.setHex(edgeColor);
      item.edges.material.opacity = state.xray ? 0.72 : 0.88;
      item.mesh.visible = item.gy < state.sliceMaxY;
    });
  }

  // =========================================================================
  // 7. MATEMATİKSEL İZDÜŞÜM, GİZLİ KÜP VE YÜZEY ALANI MOTORU
  // =========================================================================
  function getCubesArray() {
    const arr = [];
    cubesMap.forEach((c) => {
      if (c.gy < state.sliceMaxY) arr.push([c.gx, c.gy, c.gz]);
    });
    return arr;
  }

  function computeProjection(cubes, view) {
    const grid = createEmptyGrid();
    for (let i = 0; i < cubes.length; i++) {
      const [x, y, z] = cubes[i];
      let row = 0, col = 0;
      if (view === 'front')       { col = x + 2; row = 4 - y; }
      else if (view === 'back')   { col = 2 - x; row = 4 - y; }
      else if (view === 'right')  { col = 2 - z; row = 4 - y; }
      else if (view === 'left')   { col = z + 2; row = 4 - y; }
      else if (view === 'top')    { col = x + 2; row = z + 2; }
      else if (view === 'bottom') { col = x + 2; row = 2 - z; }
      if (row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE) {
        grid[row][col] = true;
      }
    }
    return grid;
  }

  function countGridSquares(grid) {
    let n = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (grid[r][c]) n++;
      }
    }
    return n;
  }

  // Ötelemeden bağımsız (translation-invariant) şekil imzası (Kareli kâğıt adil kontrol!)
  function normalizeGrid(grid) {
    let minR = 99, maxR = -1, minC = 99, maxC = -1;
    const pts = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (grid[r][c]) {
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
          pts.push([r, c]);
        }
      }
    }
    if (pts.length === 0) return { key: '', h: 0, w: 0, minR: 0, minC: 0, pts: [] };
    const norm = pts.map(([r, c]) => [r - minR, c - minC]);
    norm.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return {
      key: norm.map(([r, c]) => `${r}:${c}`).join('|'),
      h: maxR - minR + 1,
      w: maxC - minC + 1,
      minR,
      minC,
      pts: norm
    };
  }

  function gridsMatchNormalized(g1, g2) {
    const n1 = normalizeGrid(g1);
    const n2 = normalizeGrid(g2);
    return n1.key !== '' && n1.key === n2.key;
  }

  function flipGridHorizontal(grid) {
    return grid.map((row) => [...row].reverse());
  }

  // Ön-Sağ-Üst izometrik bakışta diğer küplerin arkasında tamamen gizlenen küp sayısı
  function countHiddenCubes(cubes) {
    const set = new Set(cubes.map(([x, y, z]) => `${x},${y},${z}`));
    let hidden = 0;
    for (const [x, y, z] of cubes) {
      // (+1,0,0), (0,+1,0), (0,0,+1) üç yüzü de başka küple kapalıysa ön-sağ-üst izometrikte görünmez!
      const frontBlocked = set.has(`${x},${y},${z + 1}`);
      const rightBlocked = set.has(`${x + 1},${y},${z}`);
      const topBlocked   = set.has(`${x},${y + 1},${z}`);
      if (frontBlocked && rightBlocked && topBlocked) hidden++;
    }
    return hidden;
  }

  // Dış yüzey alanı (birim kare cinsinden — MAT.7.4.2 köprüsü)
  function computeSurfaceArea(cubes) {
    const set = new Set(cubes.map(([x, y, z]) => `${x},${y},${z}`));
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    let area = 0;
    for (const [x, y, z] of cubes) {
      for (const [dx, dy, dz] of dirs) {
        if (!set.has(`${x + dx},${y + dy},${z + dz}`)) area++;
      }
    }
    return area;
  }

  // 2B SVG Kareli / Noktalı Kâğıt Üreticisi
  function render2DSvg(grid, colorHexCss, paper = 'grid', trim3 = false) {
    const size = trim3 ? 3 : 5;
    const offset = trim3 ? 1 : 0;
    const cell = 20;
    const pad = 4;
    const total = size * cell + pad * 2;
    const isDark = state.theme === 'dark';
    const bg = isDark ? '#0f1c2e' : '#ffffff';
    const lineCol = isDark ? 'rgba(164,194,230,0.22)' : 'rgba(19,34,56,0.14)';
    const dotCol = isDark ? 'rgba(164,194,230,0.45)' : 'rgba(19,34,56,0.34)';
    const strokeSquare = isDark ? '#0a1423' : '#132238';

    let s = `<svg viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
    s += `<rect x="0" y="0" width="${total}" height="${total}" rx="5" fill="${bg}" />`;

    if (paper === 'grid') {
      for (let i = 0; i <= size; i++) {
        const p = pad + i * cell;
        s += `<line x1="${p}" y1="${pad}" x2="${p}" y2="${total - pad}" stroke="${lineCol}" stroke-width="1"/>`;
        s += `<line x1="${pad}" y1="${p}" x2="${total - pad}" y2="${p}" stroke="${lineCol}" stroke-width="1"/>`;
      }
    } else {
      for (let r = 0; r <= size; r++) {
        for (let c = 0; c <= size; c++) {
          s += `<circle cx="${pad + c * cell}" cy="${pad + r * cell}" r="1.45" fill="${dotCol}" />`;
        }
      }
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const gr = trim3 ? r + 2 : r; // 3x3 yan görünümlerde alt 3 satır (y=0,1,2)
        const gc = c + offset;
        if (grid[gr] && grid[gr][gc]) {
          s += `<rect x="${pad + c * cell + 1}" y="${pad + r * cell + 1}" width="${cell - 2}" height="${cell - 2}" rx="2.5" fill="${colorHexCss}" stroke="${strokeSquare}" stroke-width="1.2"/>`;
        }
      }
    }
    s += `</svg>`;
    return s;
  }

  // Üstten görünüm 3x3 kırpılmış (z in [-1..1], x in [-1..1] -> rows 1..3, cols 1..3)
  function renderTop3Svg(grid, colorHexCss) {
    const cell = 20, pad = 4, size = 3, total = size * cell + pad * 2;
    const isDark = state.theme === 'dark';
    const bg = isDark ? '#0f1c2e' : '#ffffff';
    const lineCol = isDark ? 'rgba(164,194,230,0.22)' : 'rgba(19,34,56,0.14)';
    const strokeSquare = isDark ? '#0a1423' : '#132238';
    let s = `<svg viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
    s += `<rect x="0" y="0" width="${total}" height="${total}" rx="5" fill="${bg}" />`;
    for (let i = 0; i <= size; i++) {
      const p = pad + i * cell;
      s += `<line x1="${p}" y1="${pad}" x2="${p}" y2="${total - pad}" stroke="${lineCol}" stroke-width="1"/>`;
      s += `<line x1="${pad}" y1="${p}" x2="${total - pad}" y2="${p}" stroke="${lineCol}" stroke-width="1"/>`;
    }
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (grid[r + 1][c + 1]) {
          s += `<rect x="${pad + c * cell + 1}" y="${pad + r * cell + 1}" width="${cell - 2}" height="${cell - 2}" rx="2.5" fill="${colorHexCss}" stroke="${strokeSquare}" stroke-width="1.2"/>`;
        }
      }
    }
    s += `</svg>`;
    return s;
  }

  // Canlı 3B İzdüşüm Perdelerini Güncelle
  function updateProjectionWalls(cubes) {
    while (projTilesGroup.children.length > 0) {
      const ch = projTilesGroup.children.pop();
      ch.geometry.dispose();
      ch.material.dispose();
    }
    if (!state.projWalls) return;

    const frontG = computeProjection(cubes, 'front');
    const rightG = computeProjection(cubes, 'right');
    const topG   = computeProjection(cubes, 'top');

    const tileGeo = new THREE.PlaneGeometry(0.92, 0.92);

    // Arka duvara Önden izdüşüm (z = -2.60)
    const frontMat = new THREE.MeshBasicMaterial({ color: 0x1d70d4, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (frontG[r][c]) {
          const m = new THREE.Mesh(tileGeo.clone(), frontMat.clone());
          m.position.set(c - 2, (4 - r) + 0.5, -2.59);
          projTilesGroup.add(m);
        }
      }
    }

    // Sol duvara Sağdan izdüşüm (x = -2.60): col = 2 - z -> z = 2 - col
    const rightMat = new THREE.MeshBasicMaterial({ color: 0x118a61, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (rightG[r][c]) {
          const m = new THREE.Mesh(tileGeo.clone(), rightMat.clone());
          m.rotation.y = Math.PI / 2;
          m.position.set(-2.59, (4 - r) + 0.5, 2 - c);
          projTilesGroup.add(m);
        }
      }
    }

    // Zemine Üstten izdüşüm (y = 0.015)
    const topMat = new THREE.MeshBasicMaterial({ color: 0x0c8c9d, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (topG[r][c]) {
          const m = new THREE.Mesh(tileGeo.clone(), topMat.clone());
          m.rotation.x = -Math.PI / 2;
          m.position.set(c - 2, 0.016, r - 2);
          projTilesGroup.add(m);
        }
      }
    }
    tileGeo.dispose();
  }

  // =========================================================================
  // 8. TÜM CANLI ARAYÜZ GÜNCELLEMELERİ (HUD, 2B KARTLAR, SİMETRİ, KAT PLANI)
  // =========================================================================
  function updateViewHUD() {
    const meta = DIR_META[state.activeView];
    document.getElementById('view-title').textContent = meta.label;
    document.getElementById('view-dot').style.background = meta.color;
    const metricEl = document.getElementById('view-metric');
    if (state.activeView === 'iso') {
      metricEl.textContent = 'Sürükle & Döndür';
    } else {
      const cnt = countGridSquares(computeProjection(getCubesArray(), state.activeView));
      metricEl.textContent = `Görünen Kare: ${cnt}`;
    }
  }

  function renderRightPanels(cubes) {
    const views = ['front', 'back', 'right', 'left', 'top', 'bottom'];
    const projCache = {};
    views.forEach((v) => {
      const g = computeProjection(cubes, v);
      projCache[v] = g;
      document.getElementById(`cnt-${v}`).textContent = countGridSquares(g);
      document.getElementById(`svg-${v}`).innerHTML = render2DSvg(g, DIR_META[v].color, state.paperStyle2D, false);
    });

    // Simetri Laboratuvarı
    views.forEach((v) => {
      const el = document.getElementById(`sym-${v}`);
      if (el) el.innerHTML = render2DSvg(projCache[v], DIR_META[v].color, 'grid', false);
    });

    // Kat Planı (Mat Plan)
    renderMatPlan(cubes);
  }

  function renderMatPlan(cubes) {
    const heights = Array.from({ length: 5 }, () => Array(5).fill(0));
    const maxYAt = Array.from({ length: 5 }, () => Array(5).fill(0));
    for (const [x, y, z] of cubes) {
      const r = z + 2, c = x + 2;
      heights[r][c] += 1;
      if (y + 1 > maxYAt[r][c]) maxYAt[r][c] = y + 1;
    }

    const gridEl = document.getElementById('mat-grid');
    gridEl.innerHTML = '';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const h = heights[r][c];
        const btn = document.createElement('button');
        btn.className = `mat-cell ${h > 0 ? 'h' + Math.min(h, 5) : ''}`;
        btn.textContent = h > 0 ? String(h) : '·';
        btn.title = `Sütun (${c - 2}, ${r - 2}): ${h} küp (Sol tık +1, Sağ tık −1)`;
        btn.addEventListener('click', () => {
          const gx = c - 2, gz = r - 2;
          // Bu sütundaki ilk boş y seviyesine küp ekle
          for (let gy = 0; gy <= MAX_Y; gy++) {
            if (!cubesMap.has(keyOf(gx, gy, gz))) {
              addCube(gx, gy, gz);
              break;
            }
          }
        });
        btn.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          const gx = c - 2, gz = r - 2;
          for (let gy = MAX_Y; gy >= 0; gy--) {
            if (cubesMap.has(keyOf(gx, gy, gz))) {
              removeCube(gx, gy, gz);
              break;
            }
          }
        });
        gridEl.appendChild(btn);
      }
    }

    // Sağdan maks (her satırın maks yüksekliği)
    const rightMaxEl = document.getElementById('mat-right-max');
    rightMaxEl.innerHTML = '';
    for (let r = 0; r < 5; r++) {
      const m = Math.max(...maxYAt[r]);
      const chip = document.createElement('div');
      chip.className = 'mat-max-chip';
      chip.textContent = m;
      rightMaxEl.appendChild(chip);
    }

    // Önden maks (her sütunun maks yüksekliği)
    const botMaxEl = document.getElementById('mat-bottom-max');
    botMaxEl.innerHTML = '';
    for (let c = 0; c < 5; c++) {
      let m = 0;
      for (let r = 0; r < 5; r++) if (maxYAt[r][c] > m) m = maxYAt[r][c];
      const chip = document.createElement('div');
      chip.className = 'mat-max-chip';
      chip.textContent = m;
      botMaxEl.appendChild(chip);
    }
  }

  function onStructureChanged() {
    const cubes = getCubesArray();
    document.getElementById('stat-cubes').textContent = cubes.length;
    document.getElementById('stat-hidden').textContent = countHiddenCubes(cubes);
    document.getElementById('stat-surface').textContent = `${computeSurfaceArea(cubes)} br²`;

    updateViewHUD();
    renderRightPanels(cubes);
    updateProjectionWalls(cubes);
    if (state.activeView !== 'iso') {
      applyStrictOrthoCamera(state.activeView);
    }
    if (state.mode === 'build') {
      evaluateBuildProgress(false);
    }
  }

  // =========================================================================
  // 9. MUSTAFA FATİH BAL MASKOT REHBERİ VE KONFETİ
  // =========================================================================
  function setMascot(pose, text) {
    const img = document.getElementById('mascot-img');
    const txt = document.getElementById('bubble-text');
    const targetSrc = MASCOT_POSES[pose] || MASCOT_POSES.ogretmen;
    if (img.getAttribute('src') !== targetSrc) {
      img.setAttribute('src', targetSrc);
    }
    img.classList.remove('pop');
    void img.offsetWidth;
    img.classList.add('pop');
    txt.textContent = text;
  }

  // Hafif canvas konfeti kutlaması
  const confettiCanvas = document.getElementById('confetti-canvas');
  const confettiCtx = confettiCanvas.getContext('2d');
  let confettiParts = [];

  function fireConfetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    confettiCanvas.width = stageEl.clientWidth;
    confettiCanvas.height = stageEl.clientHeight;
    const cols = ['#c85a17', '#1d70d4', '#118a61', '#e3a018', '#be3b67', '#5e4fd4'];
    confettiParts = [];
    for (let i = 0; i < 64; i++) {
      confettiParts.push({
        x: confettiCanvas.width * (0.3 + Math.random() * 0.4),
        y: confettiCanvas.height * 0.42,
        vx: (Math.random() - 0.5) * 11,
        vy: -Math.random() * 10 - 3,
        size: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.25,
        color: cols[i % cols.length],
        life: 1.0
      });
    }
  }

  function stepConfetti() {
    if (confettiParts.length === 0) return;
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    for (let i = confettiParts.length - 1; i >= 0; i--) {
      const p = confettiParts[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.rot += p.vrot;
      p.life -= 0.015;
      if (p.life <= 0) {
        confettiParts.splice(i, 1);
        continue;
      }
      confettiCtx.save();
      confettiCtx.globalAlpha = Math.max(0, p.life);
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      confettiCtx.restore();
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function addScore(pts) {
    state.score += pts;
    document.getElementById('global-score').textContent = state.score;
  }

  // =========================================================================
  // 10. HAZIR YAPILAR VE RASTGELE YAPI ÜRETİCİ
  // =========================================================================
  function loadPreset(id, silent = false) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    state.activePresetId = id;
    clearBadges();
    clearCubesInternal();
    p.cubes.forEach(([x, y, z]) => addCubeInternal(x, y, z, p.color));
    state.selectedColor = p.color;
    state.undoStack.length = 0;
    state.redoStack.length = 0;
    updateUndoRedoButtons();
    syncColorPaletteUI();
    state.sliceMaxY = 5;
    document.getElementById('layer-slice').value = 5;
    document.getElementById('layer-slice-val').textContent = 'Tümü (5)';
    onStructureChanged();
    setView('iso');
    document.querySelectorAll('.preset-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.preset === id);
    });
    if (!silent) {
      playSound('add');
      showToast(`${p.name} yüklendi (${p.cubes.length} birim küp).`);
      setMascot('anlatim', `${p.name} yapısında ${p.cubes.length} birim küp var. Sağdaki yönlere veya 2B kartlara tıklayarak görünümleri incele!`);
    }
  }

  function generateRandomStructure(level) {
    const targetCount = level === 'easy' ? 6 : level === 'medium' ? 10 : 14;
    const maxH = level === 'easy' ? 2 : level === 'medium' ? 3 : 4;
    const set = new Set(['0,0,0']);
    const list = [[0, 0, 0]];

    let tries = 0;
    while (list.length < targetCount && tries < 200) {
      tries++;
      const [bx, by, bz] = list[Math.floor(Math.random() * list.length)];
      const dirs = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]];
      const [dx, dy, dz] = dirs[Math.floor(Math.random() * dirs.length)];
      const nx = bx + dx, ny = by + dy, nz = bz + dz;
      if (nx < -1 || nx > 1 || nz < -1 || nz > 1 || ny < 0 || ny >= maxH) continue;
      // Yerçekimi: y > 0 ise altı dolu olmalı
      if (ny > 0 && !set.has(`${nx},${ny - 1},${nz}`)) continue;
      const k = `${nx},${ny},${nz}`;
      if (!set.has(k)) {
        set.add(k);
        list.push([nx, ny, nz]);
      }
    }

    const col = CUBE_PALETTE[Math.floor(Math.random() * CUBE_PALETTE.length)].hex;
    clearBadges();
    clearCubesInternal();
    list.forEach(([x, y, z]) => addCubeInternal(x, y, z, col));
    state.selectedColor = col;
    syncColorPaletteUI();
    onStructureChanged();
    setView('iso');
    playSound('add');
    const lbl = level === 'easy' ? 'Kolay' : level === 'medium' ? 'Orta' : 'Zor';
    showToast(`🎲 ${lbl} rastgele yapı üretildi (${list.length} küp).`);
    setMascot('ogretmen', `${list.length} birim küplü yeni bir ${lbl.toLowerCase()} yapı ürettim! Bakalım kaç küp gizli kalmış?`);
  }

  // =========================================================================
  // 11. MOD 2: 2B GÖRÜNÜM ÇİZİM GÖREVİ (MAT.7.4.1-a)
  // =========================================================================
  let drawPointerDown = false;
  let drawPaintVal = true;

  function buildDrawBoardDOM() {
    const board = document.getElementById('draw-board');
    board.innerHTML = '';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const cell = document.createElement('button');
        cell.className = 'draw-cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.setAttribute('aria-label', `Satır ${r + 1}, Sütun ${c + 1}`);
        cell.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          drawPointerDown = true;
          drawPaintVal = !state.drawGrid[r][c];
          setDrawCell(r, c, drawPaintVal);
        });
        cell.addEventListener('pointerenter', () => {
          if (drawPointerDown) setDrawCell(r, c, drawPaintVal);
        });
        board.appendChild(cell);
      }
    }
    window.addEventListener('pointerup', () => { drawPointerDown = false; });
  }

  function setDrawCell(r, c, val) {
    state.drawGrid[r][c] = val;
    state.drawChecked = false;
    document.getElementById('draw-legend').hidden = true;
    const cell = document.querySelector(`.draw-cell[data-r="${r}"][data-c="${c}"]`);
    if (cell) {
      cell.classList.remove('res-ok', 'res-extra', 'res-miss');
      cell.classList.toggle('filled', val);
    }
    playSound('click');
  }

  function clearDrawBoard() {
    state.drawGrid = createEmptyGrid();
    state.drawChecked = false;
    document.getElementById('draw-legend').hidden = true;
    document.getElementById('draw-feedback').className = 'mission-feedback';
    document.getElementById('draw-feedback').textContent = '';
    document.querySelectorAll('.draw-cell').forEach((c) => {
      c.classList.remove('filled', 'res-ok', 'res-extra', 'res-miss');
    });
  }

  function loadDrawChallenge(idx) {
    state.drawIdx = (idx + DRAW_CHALLENGES.length) % DRAW_CHALLENGES.length;
    const ch = DRAW_CHALLENGES[state.drawIdx];
    loadPreset(ch.presetId, true);
    clearDrawBoard();

    // 2B cevap panelini çizim modunda otomatik gizle (kopya önlemi)
    setHide2D(true);

    const dirMeta = DIR_META[ch.dir];
    document.getElementById('draw-level-badge').textContent = `Görev ${state.drawIdx + 1} / ${DRAW_CHALLENGES.length}`;
    document.getElementById('draw-prompt').innerHTML =
      `Sahnede verilen yapının <strong style="color:${dirMeta.color}">${dirMeta.poss}nü</strong> kareli zeminde boyayarak çiz.`;

    const isTopBot = ch.dir === 'top' || ch.dir === 'bottom';
    document.getElementById('draw-axis-top').textContent =
      ch.dir === 'top' ? 'ARKA (−Z)' : ch.dir === 'bottom' ? 'ÖN (+Z)' : 'ÜST';
    document.getElementById('draw-axis-bottom').textContent =
      ch.dir === 'top' ? 'ÖN (+Z)' : ch.dir === 'bottom' ? 'ARKA (−Z)' : 'ZEMİN (SOL → SAĞ)';

    // Çizim rengini yön rengiyle uyumlu yap
    document.querySelectorAll('.draw-cell').forEach((cell) => {
      cell.style.setProperty('--dir-front', dirMeta.color);
    });

    setMascot('dusunen', `Şimdi bu yapının ${ch.title.toLowerCase()} çizimini yapma zamanı! 3B modeli döndürerek inceleyebilirsin.`);
  }

  function checkDrawAnswer() {
    const ch = DRAW_CHALLENGES[state.drawIdx];
    const target = computeProjection(getCubesArray(), ch.dir);
    const userG = state.drawGrid;
    const fb = document.getElementById('draw-feedback');

    if (countGridSquares(userG) === 0) {
      fb.className = 'mission-feedback info';
      fb.textContent = 'Önce ızgarada en az bir kare boyamalısın!';
      playSound('wrong');
      return;
    }

    const ok = gridsMatchNormalized(userG, target);
    const cells = document.querySelectorAll('.draw-cell');
    cells.forEach((c) => c.classList.remove('res-ok', 'res-extra', 'res-miss'));

    if (ok) {
      cells.forEach((c) => {
        if (userG[+c.dataset.r][+c.dataset.c]) c.classList.add('res-ok');
      });
      if (!state.drawChecked) {
        addScore(20);
        state.drawChecked = true;
      }
      fb.className = 'mission-feedback ok';
      fb.textContent = `Harika! ${ch.title} birebir doğru (+20 puan). Kamerayla tam dikten doğrulayabilirsin!`;
      playSound('win');
      fireConfetti();
      setView(ch.dir);
      setMascot('basari', `Tebrikler! ${ch.title} çizimin mükemmel. Kamerayı da ${DIR_META[ch.dir].short} yönüne çevirdim, birebir örtüştüğünü gör!`);
    } else {
      // Hata görselleştirme: sol-alt hizalamalı karşılaştırma
      const uNorm = normalizeGrid(userG);
      const tNorm = normalizeGrid(target);
      const tSet = new Set(tNorm.pts.map(([r, c]) => `${r + uNorm.minR},${c + uNorm.minC}`));
      const uSet = new Set(uNorm.pts.map(([r, c]) => `${r + uNorm.minR},${c + uNorm.minC}`));

      // Eğer kullanıcı şekli sağa/aşağı taşırıyorsa doğrudan target koordinatlarıyla göster
      const useRaw = [...tSet].some((k) => {
        const [r, c] = k.split(',').map(Number);
        return r >= 5 || c >= 5;
      });
      const finalTarget = useRaw ? target : createEmptyGrid();
      if (!useRaw) {
        tSet.forEach((k) => {
          const [r, c] = k.split(',').map(Number);
          if (r >= 0 && r < 5 && c >= 0 && c < 5) finalTarget[r][c] = true;
        });
      }

      let missCount = 0, extraCount = 0;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const el = document.querySelector(`.draw-cell[data-r="${r}"][data-c="${c}"]`);
          const u = userG[r][c], t = finalTarget[r][c];
          if (u && t) el.classList.add('res-ok');
          else if (u && !t) { el.classList.add('res-extra'); extraCount++; }
          else if (!u && t) { el.classList.add('res-miss'); missCount++; }
        }
      }
      document.getElementById('draw-legend').hidden = false;
      fb.className = 'mission-feedback err';
      fb.textContent = `Çok yaklaştın! ${missCount} eksik, ${extraCount} fazla kare var. Renkli işaretlere bakıp düzelt.`;
      playSound('wrong');
      setMascot('dusunen', `Kırmızı kareler fazla, sarı çerçeveli kareler ise eksik! ${DIR_META[ch.dir].short} taraftan bakınca hangi sütun kaç katlı tekrar kontrol et.`);
    }
  }

  // =========================================================================
  // 12. MOD 3: GÖRÜNÜMDEN 3B YAPI İNŞA ET (MAT.7.4.1-a + TYMM EN AZ KÜP)
  // =========================================================================
  function loadBuildChallenge(idx) {
    state.buildIdx = (idx + BUILD_CHALLENGES.length) % BUILD_CHALLENGES.length;
    state.buildSolved = false;
    const ch = BUILD_CHALLENGES[state.buildIdx];

    clearBadges();
    clearCubesInternal();
    state.undoStack.length = 0;
    state.redoStack.length = 0;
    updateUndoRedoButtons();
    setTool('add');
    setView('iso');
    setHide2D(false);

    document.getElementById('build-level-badge').textContent = `İnşa ${state.buildIdx + 1} / ${BUILD_CHALLENGES.length}`;
    document.getElementById('build-diff-pill').textContent = `${ch.diff} · ${ch.name}`;
    document.getElementById('build-min-cubes').textContent = `${ch.min} küp`;
    document.getElementById('build-range-cubes').textContent = `${ch.min} – ${ch.max} küp`;
    document.getElementById('build-feedback').className = 'mission-feedback';
    document.getElementById('build-feedback').textContent = '';

    // 3 Hedef 2B Görünümü Çiz
    const tFront = computeProjection(ch.cubes, 'front');
    const tRight = computeProjection(ch.cubes, 'right');
    const tTop   = computeProjection(ch.cubes, 'top');

    document.getElementById('tv-svg-front').innerHTML = render2DSvg(tFront, DIR_META.front.color, 'grid', true);
    document.getElementById('tv-svg-right').innerHTML = render2DSvg(tRight, DIR_META.right.color, 'grid', true);
    document.getElementById('tv-svg-top').innerHTML   = renderTop3Svg(tTop, DIR_META.top.color);

    onStructureChanged();
    setMascot('ogretmen', `Yeni görev: "${ch.name}"! Önden, Sağdan ve Üstten görünümlere uygun 3B yapıyı turuncu 3×3 alana kur. ${ch.min} küple kurarsan TYMM Altın Yıldızı kazanırsın!`);
  }

  function evaluateBuildProgress(explicitCheck = false) {
    const ch = BUILD_CHALLENGES[state.buildIdx];
    const cubes = getCubesArray();
    document.getElementById('build-cur-cubes').textContent = `${cubes.length} küp`;

    const tFront = computeProjection(ch.cubes, 'front');
    const tRight = computeProjection(ch.cubes, 'right');
    const tTop   = computeProjection(ch.cubes, 'top');

    const cFront = computeProjection(cubes, 'front');
    const cRight = computeProjection(cubes, 'right');
    const cTop   = computeProjection(cubes, 'top');

    const okF = gridsMatchNormalized(cFront, tFront);
    const okR = gridsMatchNormalized(cRight, tRight);
    const okT = gridsMatchNormalized(cTop, tTop);

    const setCard = (id, ok) => {
      document.getElementById(`tv-${id}`).classList.toggle('matched', ok);
      document.getElementById(`tv-status-${id}`).textContent = ok ? '✓' : '○';
    };
    setCard('front', okF);
    setCard('right', okR);
    setCard('top', okT);

    // Yerçekimi kontrolü (havada asılı küp uyarısı)
    const set = new Set(cubes.map(([x, y, z]) => `${x},${y},${z}`));
    const hasFloating = cubes.some(([x, y, z]) => y > 0 && !set.has(`${x},${y - 1},${z}`));

    const fb = document.getElementById('build-feedback');
    if (okF && okR && okT && !hasFloating) {
      const isOptimal = cubes.length <= ch.min;
      if (!state.buildSolved) {
        state.buildSolved = true;
        addScore(isOptimal ? 40 : 25);
        playSound('win');
        fireConfetti();
      }
      fb.className = 'mission-feedback ok';
      if (isOptimal) {
        fb.textContent = `🏆 MÜKEMMEL! Bütün görünümleri EN AZ küple (${cubes.length} küp) kurdun! (+40 puan · TYMM Zenginleştirme Yıldızı)`;
        setMascot('basari', `İnanılmazsın! Hem 3 yönü eksiksiz eşleştirdin hem de tam ${ch.min} birim küple en tasarruflu çözümü buldun!`);
      } else {
        fb.textContent = `✓ Bütün görünümler doğru! (${cubes.length} küp, +25 puan). İstersen fazladan ${cubes.length - ch.min} küp çıkarıp EN AZ küp yıldızını alabilirsin!`;
        setMascot('basari', `Harika iş! 3 görünüm de tam tuttu. Bir meydan okuma daha: Görünümleri bozmadan ${cubes.length - ch.min} küp eksiltip en az küp rekorunu kırabilir misin?`);
      }
    } else if (explicitCheck) {
      playSound('wrong');
      if (hasFloating) {
        fb.className = 'mission-feedback err';
        fb.textContent = 'Dikkat: Havada asılı (altı boş) birim küp var! Önce tüm küplerin zemine veya alttaki küpe oturduğundan emin ol.';
        setMascot('pufnokta', 'Küp kuleleri zeminden yukarı doğru desteklenmeli; havada kalan küpün altına destek ekle veya onu sil.');
      } else {
        const missing = [];
        if (!okF) missing.push('Önden');
        if (!okR) missing.push('Sağdan');
        if (!okT) missing.push('Üstten');
        fb.className = 'mission-feedback err';
        fb.textContent = `Henüz eşleşmeyen yönler: ${missing.join(', ')}. Önce Üstten görünümle tabanı döşemek çok kolaylaştırır!`;
        setMascot('dusunen', `${missing.join(' ve ')} görünümü henüz hedefle uyuşmuyor. İpucu: Önce Üstten görünümdeki taban karelerini 1 kat döşe, sonra yükselt!`);
      }
    }
  }

  // =========================================================================
  // 13. MOD 4: ÇOKLU DEĞERLENDİRME GÖREVİ (4 FARKLI LGS / MEB SORU TÜRÜ)
  // =========================================================================
  function clearBadges() {
    while (badgeGroup.children.length > 0) {
      const ch = badgeGroup.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material && ch.material.map) ch.material.map.dispose();
      if (ch.material) ch.material.dispose();
    }
  }

  function addCubeLetterBadge(gx, gy, gz, letter) {
    // Küpün tam tepe merkezine oturan ince çizgi + net dairesel harf etiketi
    const stemGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(gx, gy + 1.0, gz),
      new THREE.Vector3(gx, gy + 1.24, gz)
    ]);
    const stem = new THREE.Line(stemGeo, new THREE.LineBasicMaterial({ color: 0x132238 }));
    badgeGroup.add(stem);

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    g.beginPath();
    g.arc(64, 64, 52, 0, Math.PI * 2);
    g.fillStyle = '#c85a17';
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = '800 62px "Plus Jakarta Sans", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(letter, 64, 68);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(gx, gy + 1.48, gz);
    sp.scale.set(0.62, 0.62, 1);
    sp.renderOrder = 999;
    badgeGroup.add(sp);
  }

  function perturbGrid(grid) {
    const copy = grid.map((r) => [...r]);
    // Rastgele dolu bir hücrenin üstüne/yanına ekle veya tepeyi sil
    const filled = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (copy[r][c]) filled.push([r, c]);
    if (filled.length === 0) return copy;
    const [r, c] = filled[Math.floor(Math.random() * filled.length)];
    if (r > 0 && !copy[r - 1][c]) copy[r - 1][c] = true;
    else if (c < 4 && !copy[r][c + 1]) copy[r][c + 1] = true;
    else if (filled.length > 2) copy[r][c] = false;
    return copy;
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function generateNextQuiz() {
    clearBadges();
    state.quizAnswered = false;
    setHide2D(true);
    setView('iso');

    const types = ['visual_choice', 'remove_invariant', 'identify_dir', 'deep_count'];
    const qType = types[state.quizNum % types.length];
    state.quizNum++;

    // Zengin yapılardan birini seç
    const pool = PRESETS.filter((p) => p.cubes.length >= 7);
    const preset = pool[Math.floor(Math.random() * pool.length)];
    loadPreset(preset.id, true);
    const cubes = preset.cubes;

    const badgeEl = document.getElementById('quiz-type-badge');
    const qEl = document.getElementById('quiz-question');
    const extraEl = document.getElementById('quiz-extra-visual');
    const optsEl = document.getElementById('quiz-options');
    const fbEl = document.getElementById('quiz-feedback');
    extraEl.hidden = true;
    extraEl.innerHTML = '';
    optsEl.innerHTML = '';
    fbEl.className = 'mission-feedback';
    fbEl.textContent = '';

    // ------------------------------------------------------------------
    // TÜR 1: LGS GÖRSEL 2B ŞIK SEÇİMİ
    // ------------------------------------------------------------------
    if (qType === 'visual_choice') {
      const dirs = ['front', 'right', 'left', 'top', 'back'];
      const dir = dirs[Math.floor(Math.random() * dirs.length)];
      const correctG = computeProjection(cubes, dir);
      const usedKeys = new Set([normalizeGrid(correctG).key]);
      const distractors = [];

      // 1. Yatay ayna çeldiricisi
      const flipped = flipGridHorizontal(correctG);
      if (!usedKeys.has(normalizeGrid(flipped).key)) {
        usedKeys.add(normalizeGrid(flipped).key);
        distractors.push(flipped);
      }
      // 2. Komşu yön çeldiricileri
      for (const od of shuffle(dirs)) {
        if (distractors.length >= 3) break;
        const og = computeProjection(cubes, od);
        const k = normalizeGrid(og).key;
        if (!usedKeys.has(k)) {
          usedKeys.add(k);
          distractors.push(og);
        }
      }
      // 3. Eksik kalırsa kontrollü bozulmuş çeldirici
      let guard = 0;
      while (distractors.length < 3 && guard < 40) {
        guard++;
        const pg = perturbGrid(correctG);
        const k = normalizeGrid(pg).key;
        if (k && !usedKeys.has(k)) {
          usedKeys.add(k);
          distractors.push(pg);
        }
      }

      const options = shuffle([
        { grid: correctG, isCorrect: true },
        ...distractors.map((g) => ({ grid: g, isCorrect: false }))
      ]);

      badgeEl.textContent = 'LGS Görsel 2B Şık';
      qEl.innerHTML = `Sahnede verilen eş küplerden oluşan yapının <strong style="color:${DIR_META[dir].color}">${DIR_META[dir].poss}</strong> aşağıdakilerden hangisidir?`;

      state.quizCurrent = {
        type: qType,
        dir,
        hint: `${DIR_META[dir].label} için yapıda ${countGridSquares(correctG)} birim kare görünür. Sütun yüksekliklerini soldan sağa takip et!`
      };

      const letters = ['A', 'B', 'C', 'D'];
      options.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.className = 'quiz-opt-btn';
        btn.innerHTML = `<span class="quiz-opt-letter">${letters[i]})</span>${render2DSvg(opt.grid, DIR_META[dir].color, 'grid', false)}`;
        btn.addEventListener('click', () => handleQuizPick(btn, opt.isCorrect, options, () => setView(dir)));
        optsEl.appendChild(btn);
      });
      setMascot('dusunen', `Şıklara dikkat! Çeldiricilerden biri bu görünümün ayna simetriği olabilir. Yön tabelalarına göre düşün!`);
      return;
    }

    // ------------------------------------------------------------------
    // TÜR 2: LGS SEÇİCİ — HANGİ KÜP ÇIKARILIRSA GÖRÜNÜM DEĞİŞMEZ?
    // ------------------------------------------------------------------
    if (qType === 'remove_invariant') {
      // Uygun yapı & yön bul (en az 1 görünümü bozmayan, en az 3 görünümü bozan çıkarılabilir küp)
      const candidates = shuffle(PRESETS.filter((p) => p.cubes.length >= 9));
      let found = null;
      for (const cand of candidates) {
        const cset = new Set(cand.cubes.map(([x, y, z]) => `${x},${y},${z}`));
        // Üstünde başka küp olmayan ve ön-sağ izometrikte tepe yüzü açık küpler
        const removable = cand.cubes.filter(([x, y, z]) => {
          if (cset.has(`${x},${y + 1},${z}`)) return false;
          // Ön-sağ çaprazından yüksek kule tarafından örtülmeyen küpleri tercih et
          const occluded = cset.has(`${x + 1},${y + 1},${z + 1}`) || cset.has(`${x},${y + 1},${z + 1}`) || cset.has(`${x + 1},${y + 1},${z}`);
          return !occluded;
        });
        for (const dir of shuffle(['front', 'right', 'top'])) {
          const baseKey = normalizeGrid(computeProjection(cand.cubes, dir)).key;
          const keep = [], change = [];
          for (const cb of removable) {
            const rest = cand.cubes.filter((q) => q[0] !== cb[0] || q[1] !== cb[1] || q[2] !== cb[2]);
            const rk = normalizeGrid(computeProjection(rest, dir)).key;
            if (rk === baseKey) keep.push(cb);
            else change.push(cb);
          }
          if (keep.length >= 1 && change.length >= 3) {
            found = { preset: cand, dir, keep: keep[0], change: shuffle(change).slice(0, 3) };
            break;
          }
        }
        if (found) break;
      }

      if (found) {
        loadPreset(found.preset.id, true);
        const picks = shuffle([
          { cube: found.keep, isCorrect: true },
          ...found.change.map((cb) => ({ cube: cb, isCorrect: false }))
        ]);
        const letters = ['A', 'B', 'C', 'D'];
        picks.forEach((p, idx) => {
          addCubeLetterBadge(p.cube[0], p.cube[1], p.cube[2], letters[idx]);
        });

        badgeEl.textContent = 'LGS Etki Analizi';
        qEl.innerHTML = `3B yapıda işaretli <strong>A, B, C, D</strong> küplerinden hangisi çıkarılırsa yapının <strong style="color:${DIR_META[found.dir].color}">${DIR_META[found.dir].poss}</strong> <u>değişmez</u>?`;

        state.quizCurrent = {
          type: qType,
          dir: found.dir,
          hint: `Bir küp çıkarıldığında ${DIR_META[found.dir].label.toLowerCase()} değişmiyorsa, o küpün aynı bakış doğrultusunda arkasında veya önünde en az onun kadar yüksek başka bir küp vardır!`
        };

        picks.forEach((p, i) => {
          const btn = document.createElement('button');
          btn.className = 'quiz-opt-btn';
          btn.textContent = `${letters[i]} Küpü`;
          btn.addEventListener('click', () => handleQuizPick(btn, p.isCorrect, picks, () => {
            removeCube(found.keep[0], found.keep[1], found.keep[2], false);
            setView(found.dir);
          }));
          optsEl.appendChild(btn);
        });
        setMascot('buyutec', `LGS tarzı çok seçici bir soru! ${DIR_META[found.dir].short} bakış doğrultusunda hangi küpün arkasında/önünde yedek küp var, iyi incele!`);
        return;
      }
    }

    // ------------------------------------------------------------------
    // TÜR 3: VERİLEN 2B GÖRÜNÜM HANGİ YÖNE AİTTİR?
    // ------------------------------------------------------------------
    if (qType === 'identify_dir') {
      const dirs = ['front', 'back', 'right', 'left', 'top'];
      const keysByDir = {};
      dirs.forEach((d) => { keysByDir[d] = normalizeGrid(computeProjection(cubes, d)).key; });
      const uniqueDirs = dirs.filter((d) => dirs.filter((o) => keysByDir[o] === keysByDir[d]).length === 1);
      if (uniqueDirs.length > 0) {
        const targetDir = uniqueDirs[Math.floor(Math.random() * uniqueDirs.length)];
        const targetG = computeProjection(cubes, targetDir);
        const others = shuffle(dirs.filter((d) => d !== targetDir)).slice(0, 3);
        const options = shuffle([targetDir, ...others]);

        badgeEl.textContent = 'Yön Eşleştirme';
        qEl.textContent = 'Aşağıda kareli kâğıtta verilen 2B görünüm, sahnedeki yapıya hangi yönden bakılarak elde edilmiştir?';
        extraEl.hidden = false;
        extraEl.innerHTML = render2DSvg(targetG, '#c85a17', 'grid', false);

        state.quizCurrent = {
          type: qType,
          dir: targetDir,
          hint: `Bu görünümde tam ${countGridSquares(targetG)} birim kare var. En yüksek kulelerin hangi tarafta (solda mı sağda mı) olduğuna bak!`
        };

        options.forEach((d) => {
          const btn = document.createElement('button');
          btn.className = 'quiz-opt-btn';
          btn.textContent = DIR_META[d].label;
          btn.addEventListener('click', () => handleQuizPick(btn, d === targetDir, options, () => setView(targetDir)));
          optsEl.appendChild(btn);
        });
        setMascot('dusunen', `Kareli kâğıttaki şekli incele! En yüksek sütun solda mı, sağda mı? Doğru yönü hemen bulabilirsin.`);
        return;
      }
    }

    // ------------------------------------------------------------------
    // TÜR 4: İKİ ADIMLI SAYMA & GİZLİ KÜP ANALİZİ
    // ------------------------------------------------------------------
    const fCnt = countGridSquares(computeProjection(cubes, 'front'));
    const rCnt = countGridSquares(computeProjection(cubes, 'right'));
    const askSum = Math.random() > 0.5;
    const ans = askSum ? fCnt + rCnt : cubes.length;
    const wrongs = new Set();
    const deltas = [-3, -2, -1, 1, 2, 3, 4];
    for (const d of shuffle(deltas)) {
      if (wrongs.size >= 3) break;
      if (ans + d > 1) wrongs.add(ans + d);
    }
    const opts = shuffle([ans, ...wrongs]);

    badgeEl.textContent = askSum ? 'İki Adımlı İlişki' : 'Birim Küp & Gizli Küp';
    qEl.textContent = askSum
      ? 'Bu yapının Önden ve Sağdan görünümlerinde görünen kare sayılarının TOPLAMI kaçtır?'
      : 'Bu yapıda arkada gizli kalanlar dâhil toplam kaç adet eş birim küp vardır?';

    state.quizCurrent = {
      type: qType,
      dir: 'iso',
      hint: askSum
        ? `Önden ${fCnt} kare görünüyor; şimdi Sağdan bakınca kaç kare göründüğünü hesaplayıp topla!`
        : 'Yapıyı katman katman (1. kat, 2. kat, 3. kat) sayarsan arkada gizlenen küpleri hiç unutmazsın!'
    };

    opts.forEach((v) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-opt-btn tabular';
      btn.textContent = String(v);
      btn.addEventListener('click', () => handleQuizPick(btn, v === ans, opts, () => {
        if (!askSum) {
          state.xray = true;
          document.getElementById('btn-xray').classList.add('active');
          refreshCubeMaterials();
        }
      }));
      optsEl.appendChild(btn);
    });
    setMascot('dusunen', askSum ? 'İki aşamalı soru: Önce Önden, sonra Sağdan görünen kareleri belirleyip topla!' : 'Dikkat! Öndeki kulelerin arkasında gizli küpler olabilir; kat kat saymayı dene.');
  }

  function handleQuizPick(btn, isCorrect, _allOpts, onReveal) {
    if (state.quizAnswered) return;
    state.quizAnswered = true;
    const fb = document.getElementById('quiz-feedback');
    const allBtns = document.querySelectorAll('.quiz-opt-btn');
    allBtns.forEach((b) => { b.disabled = true; });

    if (isCorrect) {
      btn.classList.add('correct');
      state.streak++;
      const pts = 15 + Math.min(state.streak * 5, 25);
      addScore(pts);
      document.getElementById('quiz-streak').textContent = `Seri: ${state.streak}`;
      fb.className = 'mission-feedback ok';
      fb.textContent = `✓ Doğru cevap! (+${pts} puan · Seri: ${state.streak})`;
      playSound('win');
      fireConfetti();
      if (onReveal) onReveal();
      setMascot('basari', `Harika! Doğru çözümle serini ${state.streak} yaptın. Sahnedeki 3B kanıtı inceleyip sonraki soruya geçebilirsin!`);
    } else {
      btn.classList.add('wrong');
      state.streak = 0;
      document.getElementById('quiz-streak').textContent = 'Seri: 0';
      fb.className = 'mission-feedback err';
      fb.textContent = `✕ Yanlış seçim. ${state.quizCurrent ? state.quizCurrent.hint : ''}`;
      playSound('wrong');
      if (onReveal) onReveal();
      setMascot('pufnokta', `Hiç sorun değil, doğrusu sahnede gösterildi! ${state.quizCurrent ? state.quizCurrent.hint : ''}`);
    }
  }

  // =========================================================================
  // 14. MOD GEÇİŞLERİ VE ARAYÜZ OLAYLARI
  // =========================================================================
  function switchMode(mode) {
    state.mode = mode;
    clearBadges();
    document.querySelectorAll('.mode-tab').forEach((t) => {
      const act = t.dataset.mode === mode;
      t.classList.toggle('active', act);
      t.setAttribute('aria-selected', act ? 'true' : 'false');
    });
    document.querySelectorAll('.mode-pane').forEach((p) => {
      p.classList.toggle('active', p.id === `pane-${mode}`);
    });

    const titles = {
      explore: 'Hazır Yapılar & Dilim',
      draw:    '2B Görünüm Çizim Görevi',
      build:   'Görünümden 3B İnşa',
      quiz:    'Çoklu Değerlendirme'
    };
    document.getElementById('left-panel-title').textContent = titles[mode];
    document.getElementById('left-panel').classList.remove('collapsed');

    // İnşa alt çubuğu yalnız explore ve build modlarında aktif; draw/quiz'de sadeleştir
    const dock = document.getElementById('build-dock');
    dock.style.display = (mode === 'explore' || mode === 'build') ? 'flex' : 'none';

    buildZoneFrame.visible = (mode === 'build' && state.activeView === 'iso');

    playSound('click');

    if (mode === 'explore') {
      setHide2D(false);
      if (cubesMap.size === 0) loadPreset('meb_120_1', true);
      setMascot('ogretmen', 'Serbest Keşif & İnşa modundasın! İstediğin gibi küp ekle, sil, İzdüşüm Perdesini aç veya sağdaki Simetri sekmesini dene.');
    } else if (mode === 'draw') {
      loadDrawChallenge(state.drawIdx);
    } else if (mode === 'build') {
      loadBuildChallenge(state.buildIdx);
    } else if (mode === 'quiz') {
      generateNextQuiz();
    }
  }

  function setTool(tool) {
    state.tool = tool;
    document.querySelectorAll('.tool-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
    ghostMesh.visible = false;
  }

  function setHide2D(hide) {
    state.hide2DAnswers = hide;
    const grid = document.getElementById('views-2d-grid');
    const btn = document.getElementById('btn-hide-views');
    grid.classList.toggle('hidden-answers', hide);
    btn.classList.toggle('active', hide);
    btn.setAttribute('aria-pressed', hide ? 'true' : 'false');
    btn.textContent = hide ? '👁️ Göster' : '👁️ Gizle';
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    document.getElementById('theme-icon').textContent = theme === 'dark' ? '☀️' : '🌙';

    // Three.js zemin ve ızgara renklerini güncelle
    floorGroup.remove(gridHelper);
    gridHelper.geometry.dispose();
    if (theme === 'dark') {
      floorMat.color.setHex(0x14243b);
      gridHelper = new THREE.GridHelper(GRID_SIZE, GRID_SIZE, 0x3b82f6, 0x263f63);
      floorBorder.material.color.setHex(0x4a6fa5);
      hemiLight.intensity = 0.85;
    } else {
      floorMat.color.setHex(0xffffff);
      gridHelper = new THREE.GridHelper(GRID_SIZE, GRID_SIZE, 0x94a8c2, 0xcbd7e6);
      floorBorder.material.color.setHex(0x52647d);
      hemiLight.intensity = 0.94;
    }
    gridHelper.position.y = 0.004;
    floorGroup.add(gridHelper);
    updateFloorVisibilityForView(state.activeView);
    refreshCubeMaterials();
    renderRightPanels(getCubesArray());
  }

  function syncColorPaletteUI() {
    document.querySelectorAll('.color-dot').forEach((d) => {
      d.classList.toggle('active', Number(d.dataset.hex) === state.selectedColor);
    });
  }

  // =========================================================================
  // 15. FARE / DOKUNMATİK 3B ETKİLEŞİM VE RAYCASTING
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let isDragging = false;
  let dragMoved = 0;
  let lastX = 0, lastY = 0;

  function updatePointerNDC(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function computeHoverTarget() {
    if (state.mode === 'draw' || state.mode === 'quiz') {
      ghostMesh.visible = false;
      return null;
    }
    raycaster.setFromCamera(pointer, activeCam);
    const meshes = [];
    cubesMap.forEach((c) => { if (c.mesh.visible) meshes.push(c.mesh); });
    const hits = raycaster.intersectObjects(meshes, false);

    if (state.tool === 'del' || state.tool === 'paint') {
      if (hits.length > 0) {
        const { gx, gy, gz } = hits[0].object.userData;
        ghostMesh.position.set(gx, gy + 0.5, gz);
        const col = state.tool === 'del' ? 0xcf3535 : state.selectedColor;
        ghostMat.color.setHex(col);
        ghostEdge.material.color.setHex(col);
        ghostMesh.visible = true;
        return { gx, gy, gz, action: state.tool };
      }
      ghostMesh.visible = false;
      return null;
    }

    // Add tool
    if (hits.length > 0) {
      const hit = hits[0];
      const { gx, gy, gz } = hit.object.userData;
      const n = hit.face.normal;
      const nx = gx + Math.round(n.x);
      const ny = gy + Math.round(n.y);
      const nz = gz + Math.round(n.z);
      if (inBounds(nx, ny, nz) && !cubesMap.has(keyOf(nx, ny, nz))) {
        ghostMesh.position.set(nx, ny + 0.5, nz);
        ghostMat.color.setHex(0x138a57);
        ghostEdge.material.color.setHex(0x138a57);
        ghostMesh.visible = true;
        return { gx: nx, gy: ny, gz: nz, action: 'add' };
      }
      ghostMesh.visible = false;
      return null;
    }

    const floorHits = raycaster.intersectObject(hitFloor, false);
    if (floorHits.length > 0) {
      const pt = floorHits[0].point;
      const gx = Math.round(pt.x);
      const gz = Math.round(pt.z);
      if (inBounds(gx, 0, gz) && !cubesMap.has(keyOf(gx, 0, gz))) {
        ghostMesh.position.set(gx, 0.5, gz);
        ghostMat.color.setHex(0x138a57);
        ghostEdge.material.color.setHex(0x138a57);
        ghostMesh.visible = true;
        return { gx, gy: 0, gz, action: 'add' };
      }
    }
    ghostMesh.visible = false;
    return null;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return; // Sağ tık ayrı ele alınır
    isDragging = true;
    dragMoved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    renderer.domElement.setPointerCapture(e.pointerId);
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    updatePointerNDC(e);
    if (isDragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      dragMoved += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;

      if (dragMoved > 5) {
        if (state.activeView !== 'iso') {
          state.activeView = 'iso';
          activeCam = perspCam;
          updateFloorVisibilityForView('iso');
          document.querySelectorAll('.cam-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.cam === 'iso');
          });
          document.querySelectorAll('.v2d-card').forEach((c) => c.classList.remove('active-view'));
          updateViewHUD();
        }
        orbit.anim = null;
        orbit.theta -= dx * 0.0082;
        orbit.phi = Math.max(0.08, Math.min(Math.PI - 0.12, orbit.phi - dy * 0.0082));
        applyPerspectiveFromOrbit();
        ghostMesh.visible = false;
      }
    } else {
      computeHoverTarget();
    }
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!isDragging) return;
    isDragging = false;
    try { renderer.domElement.releasePointerCapture(e.pointerId); } catch (_) {}

    if (dragMoved < 6) {
      updatePointerNDC(e);
      const target = computeHoverTarget();
      if (target) {
        if (target.action === 'add') addCube(target.gx, target.gy, target.gz);
        else if (target.action === 'del') removeCube(target.gx, target.gy, target.gz);
        else if (target.action === 'paint') paintCube(target.gx, target.gy, target.gz);
        computeHoverTarget();
      }
    }
  });

  renderer.domElement.addEventListener('pointerleave', () => {
    ghostMesh.visible = false;
  });

  // Sağ tık ile hızlı küp silme
  renderer.domElement.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (state.mode !== 'explore' && state.mode !== 'build') return;
    updatePointerNDC(e);
    raycaster.setFromCamera(pointer, activeCam);
    const meshes = [];
    cubesMap.forEach((c) => { if (c.mesh.visible) meshes.push(c.mesh); });
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const { gx, gy, gz } = hits[0].object.userData;
      removeCube(gx, gy, gz);
    }
  });

  // Tekerlek ile yakınlaştır / uzaklaştır
  renderer.domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (activeCam === perspCam) {
      orbit.radius = Math.max(6.2, Math.min(22, orbit.radius + e.deltaY * 0.01));
      applyPerspectiveFromOrbit();
    } else {
      orthoZoom = Math.max(0.6, Math.min(2.1, orthoZoom - e.deltaY * 0.001));
      applyStrictOrthoCamera(state.activeView);
    }
  }, { passive: false });

  // =========================================================================
  // 16. UI KURULUMU VE DÜĞME BAĞLANTILARI
  // =========================================================================
  function initUI() {
    // Hazır yapılar listesini doldur
    const mebGrid = document.getElementById('preset-grid-meb');
    const customGrid = document.getElementById('preset-grid-custom');
    PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = 'preset-btn';
      btn.dataset.preset = p.id;
      const cssHex = '#' + p.color.toString(16).padStart(6, '0');
      btn.innerHTML = `<span class="preset-swatch" style="background:${cssHex}"></span><span>${p.name}</span>`;
      btn.addEventListener('click', () => loadPreset(p.id));
      (p.group === 'meb' ? mebGrid : customGrid).appendChild(btn);
    });

    // Renk paleti
    const palEl = document.getElementById('color-palette');
    CUBE_PALETTE.forEach((col) => {
      const dot = document.createElement('button');
      dot.className = 'color-dot';
      dot.dataset.hex = col.hex;
      dot.style.background = col.css;
      dot.title = col.name;
      dot.setAttribute('aria-label', col.name);
      dot.addEventListener('click', () => {
        state.selectedColor = col.hex;
        syncColorPaletteUI();
        playSound('click');
      });
      palEl.appendChild(dot);
    });
    syncColorPaletteUI();

    // 2B Çizim tahtası
    buildDrawBoardDOM();

    // Mod sekmeleri
    document.querySelectorAll('.mode-tab').forEach((t) => {
      t.addEventListener('click', () => switchMode(t.dataset.mode));
    });

    // Sağ panel sekmeleri
    document.querySelectorAll('.rtab').forEach((t) => {
      t.addEventListener('click', () => {
        document.querySelectorAll('.rtab').forEach((x) => {
          const a = x === t;
          x.classList.toggle('active', a);
          x.setAttribute('aria-selected', a ? 'true' : 'false');
        });
        document.querySelectorAll('.rtab-pane').forEach((p) => {
          p.classList.toggle('active', p.id === `rp-${t.dataset.rtab}`);
        });
        playSound('click');
        if (t.dataset.rtab === 'symmetry') {
          setMascot('pufnokta', 'Simetri Laboratuvarı! "Ayna Ekseniyle Katla" düğmesine basarak karşıt yönlerin birebir ayna simetriği olduğunu kanıtla!');
        } else if (t.dataset.rtab === 'matplan') {
          setMascot('ogretmen', 'Kat Planı üstten her sütunda kaç küp olduğunu gösterir. Mavi sayılar Önden, yeşil sayılar Sağdan yüksekliği verir!');
        }
      });
    });

    // 2B Kartlara tıklayınca kamerayı o yöne çevir
    document.querySelectorAll('.v2d-card').forEach((c) => {
      c.addEventListener('click', () => {
        playSound('click');
        setView(c.dataset.view);
      });
    });

    // Kamera rayı
    document.querySelectorAll('.cam-btn').forEach((b) => {
      b.addEventListener('click', () => {
        playSound('click');
        setView(b.dataset.cam);
      });
    });

    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      if (activeCam === perspCam) {
        orbit.radius = Math.max(6.2, orbit.radius - 1.5);
        applyPerspectiveFromOrbit();
      } else {
        orthoZoom = Math.min(2.1, orthoZoom + 0.16);
        applyStrictOrthoCamera(state.activeView);
      }
    });
    document.getElementById('btn-zoom-out').addEventListener('click', () => {
      if (activeCam === perspCam) {
        orbit.radius = Math.min(22, orbit.radius + 1.5);
        applyPerspectiveFromOrbit();
      } else {
        orthoZoom = Math.max(0.6, orthoZoom - 0.16);
        applyStrictOrthoCamera(state.activeView);
      }
    });
    document.getElementById('btn-cam-reset').addEventListener('click', () => {
      orthoZoom = 1.0;
      orbit.radius = 12.2;
      setView('iso');
      playSound('click');
    });

    // Alt inşa araçları
    document.querySelectorAll('.tool-btn').forEach((b) => {
      b.addEventListener('click', () => {
        setTool(b.dataset.tool);
        playSound('click');
      });
    });
    document.getElementById('btn-undo').addEventListener('click', () => {
      if (state.undoStack.length === 0) return;
      state.redoStack.push(snapshotCubes());
      restoreSnapshot(state.undoStack.pop());
      updateUndoRedoButtons();
      playSound('del');
    });
    document.getElementById('btn-redo').addEventListener('click', () => {
      if (state.redoStack.length === 0) return;
      state.undoStack.push(snapshotCubes());
      restoreSnapshot(state.redoStack.pop());
      updateUndoRedoButtons();
      playSound('add');
    });
    document.getElementById('btn-clear').addEventListener('click', () => {
      clearAllCubes(true);
      showToast('Sahne temizlendi.');
    });

    // 3B Analiz düğmeleri (X-Ray, Kat Rengi, İzdüşüm Perdesi)
    document.getElementById('btn-xray').addEventListener('click', (e) => {
      state.xray = !state.xray;
      e.currentTarget.classList.toggle('active', state.xray);
      e.currentTarget.setAttribute('aria-pressed', state.xray ? 'true' : 'false');
      refreshCubeMaterials();
      playSound('click');
      if (state.xray) {
        setMascot('buyutec', 'X-Ray modu açık! Artık ön sıradaki küplerin arkasında gizlenen küpleri de rahatça görebilirsin.');
      }
    });
    document.getElementById('btn-layer-color').addEventListener('click', (e) => {
      state.layerColor = !state.layerColor;
      e.currentTarget.classList.toggle('active', state.layerColor);
      e.currentTarget.setAttribute('aria-pressed', state.layerColor ? 'true' : 'false');
      refreshCubeMaterials();
      playSound('click');
      if (state.layerColor) {
        setMascot('pufnokta', 'Kat Renklendirme açık: 1. kat Mavi, 2. kat Yeşil, 3. kat Altın, 4. kat Turuncu! Yükseklik farkı artık çok net.');
      }
    });
    document.getElementById('btn-proj-walls').addEventListener('click', (e) => {
      state.projWalls = !state.projWalls;
      e.currentTarget.classList.toggle('active', state.projWalls);
      e.currentTarget.setAttribute('aria-pressed', state.projWalls ? 'true' : 'false');
      projWallGroup.visible = state.projWalls;
      updateProjectionWalls(getCubesArray());
      playSound('click');
      if (state.projWalls) {
        setMascot('anlatim', 'İzdüşüm Perdesi açıldı! Arka duvarda Önden, sol duvarda Sağdan ve zeminde Üstten gölge izdüşümlerini canlı izle.');
      }
    });

    // Kat Dilimleyici
    document.getElementById('layer-slice').addEventListener('input', (e) => {
      state.sliceMaxY = Number(e.target.value);
      document.getElementById('layer-slice-val').textContent =
        state.sliceMaxY === 5 ? 'Tümü (5)' : `1 – ${state.sliceMaxY}. Kat`;
      refreshCubeMaterials();
      onStructureChanged();
    });

    // Rastgele yapı düğmeleri
    document.querySelectorAll('[data-rand]').forEach((b) => {
      b.addEventListener('click', () => generateRandomStructure(b.dataset.rand));
    });

    // Kâğıt türü (Kareli / Noktalı)
    document.querySelectorAll('.paper-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.paperStyleDraw = b.dataset.paper;
        document.querySelectorAll('.paper-btn').forEach((x) => x.classList.toggle('active', x === b));
        document.getElementById('draw-board').classList.toggle('dot-mode', state.paperStyleDraw === 'dot');
        playSound('click');
      });
    });
    document.querySelectorAll('.paper-btn-2').forEach((b) => {
      b.addEventListener('click', () => {
        state.paperStyle2D = b.dataset.paper2;
        document.querySelectorAll('.paper-btn-2').forEach((x) => x.classList.toggle('active', x === b));
        renderRightPanels(getCubesArray());
        playSound('click');
      });
    });

    // Tahta modu (2B görünümleri gizle / göster)
    document.getElementById('btn-hide-views').addEventListener('click', () => {
      setHide2D(!state.hide2DAnswers);
      playSound('click');
    });

    // Simetri Katlama
    document.getElementById('btn-sym-fold').addEventListener('click', (e) => {
      state.symFolded = !state.symFolded;
      e.currentTarget.setAttribute('aria-pressed', state.symFolded ? 'true' : 'false');
      document.querySelector('.sym-pairs').classList.toggle('folded', state.symFolded);
      e.currentTarget.textContent = state.symFolded ? '↩️ Aynayı Eski Hâline Aç' : '🪞 Ayna Ekseniyle Katla & Kanıtla';
      playSound('click');
      if (state.symFolded) {
        setMascot('basari', 'Gördün mü? Aynadan çevirince Arka=Ön, Sol=Sağ ve Alt=Üst görünümler birebir çakışıyor!');
      }
    });

    // 2B Çizim Modu düğmeleri
    document.getElementById('btn-draw-check').addEventListener('click', checkDrawAnswer);
    document.getElementById('btn-draw-clear').addEventListener('click', () => { clearDrawBoard(); playSound('del'); });
    document.getElementById('btn-draw-hint').addEventListener('click', () => {
      const ch = DRAW_CHALLENGES[state.drawIdx];
      const cnt = countGridSquares(computeProjection(getCubesArray(), ch.dir));
      setMascot('pufnokta', `İpucu: ${ch.title} toplam ${cnt} birim kareden oluşuyor! Önce zemine oturan en alt sırayı, sonra yukarı uzanan kuleleri boya.`);
      playSound('click');
    });
    document.getElementById('btn-draw-next').addEventListener('click', () => loadDrawChallenge(state.drawIdx + 1));

    // Görünümden İnşa düğmeleri
    document.getElementById('btn-build-check').addEventListener('click', () => evaluateBuildProgress(true));
    document.getElementById('btn-build-hint').addEventListener('click', () => {
      const ch = BUILD_CHALLENGES[state.buildIdx];
      setMascot('pufnokta', `İpucu: Önce Üstten görünümdeki kareleri turuncu 3×3 alana 1 kat olarak döşe. Sonra Önden ve Sağdan yüksekliklere göre kuleleri yükselt (hedef en az ${ch.min} küp)!`);
      playSound('click');
    });
    document.getElementById('btn-build-solve').addEventListener('click', () => {
      const ch = BUILD_CHALLENGES[state.buildIdx];
      clearCubesInternal();
      ch.cubes.forEach(([x, y, z]) => addCubeInternal(x, y, z, CUBE_PALETTE[0].hex));
      state.buildSolved = true;
      onStructureChanged();
      playSound('add');
      setMascot('anlatim', `İşte "${ch.name}" görevinin örnek bir çözümü (${ch.cubes.length} küp)! 3B modeli döndürüp sağdaki görünümlerle nasıl eşleştiğini incele.`);
    });
    document.getElementById('btn-build-next').addEventListener('click', () => loadBuildChallenge(state.buildIdx + 1));

    // Çoklu Görev düğmeleri
    document.getElementById('btn-quiz-hint').addEventListener('click', () => {
      if (state.quizCurrent) setMascot('pufnokta', state.quizCurrent.hint);
      playSound('click');
    });
    document.getElementById('btn-quiz-next').addEventListener('click', generateNextQuiz);

    // Panel daraltma
    document.getElementById('btn-toggle-left').addEventListener('click', (e) => {
      const p = document.getElementById('left-panel');
      p.classList.toggle('collapsed');
      e.currentTarget.textContent = p.classList.contains('collapsed') ? '›' : '‹';
    });
    document.getElementById('btn-toggle-right').addEventListener('click', (e) => {
      const p = document.getElementById('right-panel');
      p.classList.toggle('collapsed');
      e.currentTarget.textContent = p.classList.contains('collapsed') ? '‹' : '›';
    });

    // Maskot küçült / aç + Püf nokta döngüsü
    document.getElementById('btn-mascot-min').addEventListener('click', () => {
      document.getElementById('mascot-stage').style.display = 'none';
      document.getElementById('btn-mascot-open').hidden = false;
    });
    document.getElementById('btn-mascot-open').addEventListener('click', () => {
      document.getElementById('mascot-stage').style.display = 'flex';
      document.getElementById('btn-mascot-open').hidden = true;
      playSound('click');
    });
    document.getElementById('btn-next-tip').addEventListener('click', () => {
      const msg = PUF_NOKTALAR[state.tipIndex % PUF_NOKTALAR.length];
      state.tipIndex++;
      setMascot('pufnokta', msg);
      playSound('click');
    });

    // Üst çubuk araçları (Ses, Tema, Tam Ekran, Yardım)
    document.getElementById('btn-sound').addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      document.getElementById('sound-icon').textContent = state.soundEnabled ? '🔊' : '🔇';
      showToast(state.soundEnabled ? 'Ses efektleri açıldı.' : 'Ses efektleri kapatıldı.');
    });
    document.getElementById('btn-theme').addEventListener('click', () => {
      applyTheme(state.theme === 'light' ? 'dark' : 'light');
      playSound('click');
    });
    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    const helpModal = document.getElementById('help-modal');
    document.getElementById('btn-help').addEventListener('click', () => { helpModal.hidden = false; });
    document.getElementById('btn-help-close').addEventListener('click', () => { helpModal.hidden = true; });
    helpModal.addEventListener('click', (e) => { if (e.target === helpModal) helpModal.hidden = true; });

    // Klavye kısayolları
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') { helpModal.hidden = true; return; }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        document.getElementById('btn-undo').click();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        document.getElementById('btn-redo').click();
        return;
      }
      const camKeys = { '0': 'iso', '1': 'front', '2': 'back', '3': 'right', '4': 'left', '5': 'top', '6': 'bottom' };
      if (camKeys[e.key]) { setView(camKeys[e.key]); return; }
      const k = e.key.toLowerCase();
      if (k === 'e') setTool('add');
      else if (k === 's') setTool('del');
      else if (k === 'b') setTool('paint');
      else if (k === 'x') document.getElementById('btn-xray').click();
      else if (k === 'p') document.getElementById('btn-proj-walls').click();
    });
  }

  // =========================================================================
  // 17. PENCERE BOYUTLANDIRMA VE ANİMASYON DÖNGÜSÜ
  // =========================================================================
  function handleResize() {
    const w = stageEl.clientWidth;
    const h = Math.max(stageEl.clientHeight, 1);
    renderer.setSize(w, h);
    perspCam.aspect = w / h;
    perspCam.updateProjectionMatrix();
    if (activeCam === orthoCam) {
      applyStrictOrthoCamera(state.activeView);
    }
  }
  window.addEventListener('resize', handleResize);

  function animate(now) {
    requestAnimationFrame(animate);
    if (orbit.anim) {
      const a = orbit.anim;
      const rawT = Math.min(1, (now - a.start) / a.dur);
      const t = 1 - Math.pow(1 - rawT, 3); // Ease-out cubic
      orbit.theta = a.fromTheta + (a.toTheta - a.fromTheta) * t;
      orbit.phi = a.fromPhi + (a.toPhi - a.fromPhi) * t;
      orbit.target.y = a.fromY + (a.toY - a.fromY) * t;
      applyPerspectiveFromOrbit();

      if (rawT >= 1) {
        const lockView = a.lockOrtho;
        orbit.anim = null;
        if (lockView) {
          activeCam = orthoCam;
          applyStrictOrthoCamera(lockView);
          updateFloorVisibilityForView(lockView);
        }
      }
    }
    stepConfetti();
    renderer.render(scene, activeCam);
  }

  // Başlat!
  initUI();
  applyPerspectiveFromOrbit();
  loadPreset('meb_120_1', true);
  requestAnimationFrame(animate);
})();
