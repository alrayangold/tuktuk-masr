window.__ERRS=[];window.onerror=function(m,u,l,c){try{window.__ERRS.push(m+' @'+l);document.title='ERR '+window.__ERRS.join(' | ');}catch(e){}};
/* ريان مصر — 3D build (WebGL / three.js inlined offline) */
(function () {
  'use strict';
  try {

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function rndi(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // ---------------- config ----------------
  var CFG = {
    maxSpeed: 31,          // world units / second
    accel: 13,
    brakeDec: 36,
    coast: 4.5,
    roadW: 10.2,
    kerbW: 0.55,
    walkW: 3.4,
    lanes: 2,
    segs: 420,
    drawDist: 190
  };

  // ---------------- shell ----------------
  var SCREENS = ['start', 'levels', 'settings', 'pause', 'over'];
  function show(id) {
    for (var i = 0; i < SCREENS.length; i++) {
      var el = document.getElementById(SCREENS[i]);
      if (el) el.classList.toggle('on', SCREENS[i] === id);
    }
  }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('rm3_' + k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('rm3_' + k, v); } catch (e) {} }
  };
  var LVLS = [
    { name: 'نهار', time: 'شوارع البلد', pal: 0 },
    { name: 'مغرب', time: 'وقت الغروب', pal: 1 },
    { name: 'ليل', time: 'وسط البلد', pal: 2 },
    { name: 'ذروة', time: 'زحمة نهار', pal: 0 },
    { name: 'سوق', time: 'مغرب مزنوق', pal: 1 },
    { name: 'صحراوي', time: 'ليل طويل', pal: 2 }
  ];
  var selLevel = clamp(parseInt(store.get('lvl', '1'), 10) || 1, 1, LVLS.length);
  var unlocked = clamp(parseInt(store.get('unlocked', '1'), 10) || 1, 1, LVLS.length);
  var gfxHigh = store.get('gfx', '1') === '1';
  var vibOn = store.get('vib', '1') === '1';
  var sndOn = store.get('snd', '1') === '1';

  var state = 'menu';            // menu | play | pause | over
  var score = 0, money = 0, stars = 0, faresDone = 0, level = 1, damage = 0;
  var best = parseInt(store.get('best', '0'), 10) || 0;
  var speed = 0, distM = 0;

  // ---------------- v2 audio (real files, streamed) ----------------
  var V2A = { ctx: null, engSrc: null, engGain: null, ambSrc: null, ambGain: null, crowdGain: null, buf: {}, ready: false, starting: false, stepT: 0, lastSpd: 0 };
  function v2AudioStart() {
    if (V2A.ready || V2A.starting) return;
    var src = window.AUDIO_V2 || {};
    if (!src.engine && !src.crowd && !src.steps) return;
    V2A.starting = true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var ctx = new AC();
    V2A.ctx = ctx;
    var STREAM = { music: 1, street: 1, traffic: 1 };
    var keys = Object.keys(src).filter(function (k) { return !STREAM[k]; }), left = keys.length;
    if (!left) { v2AudioWire(); return; }
    keys.forEach(function (k) {
      fetch(src[k]).then(function (r) { return r.arrayBuffer(); })
        .then(function (ab) { return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }); })
        .then(function (buf) { V2A.buf[k] = buf; })
        .catch(function () {})
        .then(function () { if (--left === 0) v2AudioWire(); });
    });
  }
  function v2AudioWire() {
    var ctx = V2A.ctx, B = V2A.buf;
    if (!ctx) return;
    if (B.engine) {
      var es = ctx.createBufferSource();
      es.buffer = B.engine; es.loop = true;
      var eg = ctx.createGain(); eg.gain.value = 0.0;
      es.connect(eg); eg.connect(ctx.destination); es.start(0);
      V2A.engSrc = es; V2A.engGain = eg;
    }
    if (B.crowd) {
      var cs = ctx.createBufferSource();
      cs.buffer = B.crowd; cs.loop = true;
      var cg = ctx.createGain(); cg.gain.value = 0.10;
      cs.connect(cg); cg.connect(ctx.destination); cs.start(0);
      V2A.ambSrc = cs; V2A.crowdGain = cg;
    }
    V2A.ambEls = [];
    ['street', 'traffic'].forEach(function (k) {
      var u = (window.AUDIO_V2 || {})[k];
      if (!u) return;
      try {
        var a2 = new Audio(u);
        a2.loop = true; a2.volume = 0; a2.preload = 'auto';
        V2A.ambEls.push({ el: a2, base: k === 'street' ? 0.30 : 0.16 });
        var k2 = function () { try { a2.play().catch(function () {}); } catch (eA2) {} };
        k2();
        document.addEventListener('click', k2, { once: true });
        document.addEventListener('touchstart', k2, { once: true });
      } catch (eAm) {}
    });
    if ((window.AUDIO_V2 || {}).music) {
      try {
        var au = new Audio(window.AUDIO_V2.music);
        au.loop = true; au.volume = 0; au.preload = 'auto';
        V2A.musEl = au;
        var kick = function () { try { au.play().catch(function () {}); } catch (eA) {} };
        kick();
        document.addEventListener('click', kick, { once: true });
        document.addEventListener('touchstart', kick, { once: true });
      } catch (eM2) {}
    }
    V2A.ready = true;
    try { console.log('V2AUDIO ready engine=' + !!B.engine + ' crowd=' + !!B.crowd + ' steps=' + !!B.steps + ' horn=' + !!B.horn + ' musicEl=' + !!V2A.musEl + ' amb=' + (V2A.ambEls ? V2A.ambEls.length : 0)); } catch (e) {}
  }
  function v2AudioTick(dt) {
    if (!V2A.ready || !V2A.ctx) return;
    var playing = (state === 'play');
    var sp = playing ? Math.abs(player.spd) : 0;
    var norm = Math.min(1, sp / 22);
    if (V2A.engGain) {
      var target = playing ? (0.05 + norm * 0.22) : 0.0;
      V2A.engGain.gain.value += (target - V2A.engGain.gain.value) * Math.min(1, dt * 6);
    }
    if (V2A.engSrc) {
      var rate = 0.75 + norm * 1.25;
      V2A.engSrc.playbackRate.value += (rate - V2A.engSrc.playbackRate.value) * Math.min(1, dt * 4);
    }
    if (V2A.ambEls && V2A.ambEls.length) {
      for (var ae = 0; ae < V2A.ambEls.length; ae++) {
        var A2 = V2A.ambEls[ae];
        var tv = (playing && sndOn) ? A2.base : 0.0;
        A2.el.volume = A2.el.volume + (tv - A2.el.volume) * Math.min(1, dt * 1.2);
        if (tv > 0 && A2.el.paused) { try { A2.el.play().catch(function () {}); } catch (eAp) {} }
      }
    }
    if (V2A.musEl) {
      var mt = (playing && sndOn) ? (radioOn ? 0.10 : ((typeof pal !== 'undefined' && pal.night) ? 0.12 : 0.22)) : 0.0;
      var cv = V2A.musEl.volume;
      V2A.musEl.volume = cv + (mt - cv) * Math.min(1, dt * 1.5);
      if (mt > 0 && V2A.musEl.paused) { try { V2A.musEl.play().catch(function () {}); } catch (eMp) {} }
    }
    if (V2A.crowdGain) {
      var ct = playing ? 0.12 : 0.06;
      V2A.crowdGain.gain.value += (ct - V2A.crowdGain.gain.value) * Math.min(1, dt * 2);
    }
    // footsteps on foot
    if (V2A.buf.steps && ON_FOOT && Math.abs(player.spd) > 0.6 && state === 'play') {
      V2A.stepT -= dt;
      if (V2A.stepT <= 0) {
        V2A.stepT = 0.42;
        try {
          var st = V2A.ctx.createBufferSource();
          st.buffer = V2A.buf.steps;
          st.playbackRate.value = 0.95 + Math.random() * 0.15;
          var sg = V2A.ctx.createGain(); sg.gain.value = 0.35;
          st.connect(sg); sg.connect(V2A.ctx.destination);
          st.start(0, Math.random() * Math.max(0, V2A.buf.steps.duration - 0.4), 0.35);
        } catch (eS) {}
      }
    }
  }

  var fuel = 100, energy = 100;
  var engineLvl = 0, capLvl = 0, paintLvl = 0;
  var simMode = false, fuelWarned = false;
  var shakeT = 0, flashT = 0, invuln = 0, hornT = 0;

  // ---------------- palettes (day / sunset / night) ----------------
  var PAL = [
    { sky: 0x79c8f4, skyTop: 0x2a7ec6, fog: 0xc6dae4, fogD: 0.0024, sun: 0xffe0b4, sunI: 1.34, amb: 0xa8b8c4, ambI: 0.21,
      ground: 0x9c968b, road: 0x646a73, walk: 0xc7b596, kerb: 0xd8cfba, bld: [0xa9513c, 0xc9b48c, 0x9c4a3a, 0xd6c4a0, 0xb26548], sunPos: [58, 26, -16], night: false, lamps: 0, signGlow: 0.25 },
    { sky: 0xe8804a, skyTop: 0x2a2568, fog: 0xd89663, fogD: 0.0045, sun: 0xffb066, sunI: 0.85, amb: 0x8a6f80, ambI: 0.36, warmSky: 0xffb87a,
      ground: 0x8a8478, road: 0x585058, walk: 0xa89a7e, kerb: 0xded0b6, bld: [0xd97a3a, 0xc4632c, 0xe89a52, 0xa85226, 0xdd8a45], sunPos: [-55, 14, 10], night: false, lamps: 0.35, signGlow: 0.6 },
    { sky: 0x0a1230, skyTop: 0x03040f, fog: 0x0d1734, fogD: 0.006, sun: 0x8fa6d4, sunI: 0.26, amb: 0x3c4866, ambI: 0.40,
      ground: 0x14161d, road: 0x1b1e26, walk: 0x22262f, kerb: 0x3a3f4c, bld: [0x38425c, 0x303a50, 0x424c68], sunPos: [-30, 55, -20], night: true, lamps: 1, signGlow: 1 }
  ];

  // ---------------- three.js base ----------------
  var canvas = document.getElementById('cv');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(66, 0.5, 0.6, 260);
  scene.fog = new THREE.Fog(0xe6d3b4, 115, 400);

  var SKYDOME = null, SUNSPR = null, SKY_PHOTO = null;
  var sun, amb, hemi;
  sun = new THREE.DirectionalLight(0xffd9a0, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 300;
  sun.shadow.camera.left = -68; sun.shadow.camera.right = 68;
  sun.shadow.camera.top = 68; sun.shadow.camera.bottom = -68;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0015;
  scene.add(sun);
  scene.add(sun.target);
  amb = new THREE.AmbientLight(0xffeed6, 0.30);
  scene.add(amb);
  hemi = new THREE.HemisphereLight(0xc9d9e8, 0x7a5f42, 0.32);
  scene.add(new THREE.AmbientLight(0xa08a70, 0.20));
  scene.add(hemi);

  var DUST = null, _dustT = 0;
  function buildDust() {
    var N = 260, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), i;
    for (i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 76;
      pos[i * 3 + 1] = 0.35 + Math.random() * 9.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 76;
      vel[i * 3] = (Math.random() - 0.5) * 0.55;
      vel[i * 3 + 1] = 0.05 + Math.random() * 0.18;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.55;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var cv = document.createElement('canvas'); cv.width = cv.height = 32;
    var c2 = cv.getContext('2d');
    var rg = c2.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, 'rgba(255,247,226,0.95)');
    rg.addColorStop(0.45, 'rgba(238,226,198,0.34)');
    rg.addColorStop(1, 'rgba(238,226,198,0)');
    c2.fillStyle = rg; c2.fillRect(0, 0, 32, 32);
    var tx = new THREE.CanvasTexture(cv);
    var mat = new THREE.PointsMaterial({ map: tx, size: 0.23, transparent: true, opacity: 0.42, depthWrite: false, sizeAttenuation: true, fog: true });
    DUST = new THREE.Points(geo, mat);
    DUST.frustumCulled = false;
    DUST.renderOrder = 3;
    scene.add(DUST);
    DUST.userData = { p: pos, v: vel, n: N };
  }
  function stepDust() {
    if (!DUST) return;
    var now = performance.now();
    var dt = _dustT ? Math.min(0.05, (now - _dustT) / 1000) : 0.016;
    _dustT = now;
    var p = DUST.userData.p, v = DUST.userData.v, n = DUST.userData.n;
    var cx = camera.position.x, cz = camera.position.z;
    for (var i = 0; i < n; i++) {
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      if (p[i * 3 + 1] > 10.2) p[i * 3 + 1] = 0.3;
      if (p[i * 3] - cx > 38) p[i * 3] -= 76; else if (p[i * 3] - cx < -38) p[i * 3] += 76;
      if (p[i * 3 + 2] - cz > 38) p[i * 3 + 2] -= 76; else if (p[i * 3 + 2] - cz < -38) p[i * 3 + 2] += 76;
    }
    DUST.geometry.attributes.position.needsUpdate = true;
  }
  function buildSky() {
    var cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    SKYDOME = { cv: cv, ctx: cv.getContext('2d'), tex: null, mesh: null };
    var t0 = new THREE.CanvasTexture(cv);
    t0.minFilter = THREE.LinearFilter;
    t0.wrapS = THREE.RepeatWrapping;
    SKYDOME.tex = t0;
    var skyGeo = new THREE.SphereGeometry(236, 24, 16);
    SKY_PHOTO = (window.TEX2 && TEX2.sky) ? tex2('sky') : null;
    if (SKY_PHOTO) { SKY_PHOTO.wrapS = THREE.RepeatWrapping; SKY_PHOTO.wrapT = THREE.ClampToEdgeWrapping; SKY_PHOTO.repeat.set(1, 0.52); SKY_PHOTO.offset.set(0, 0.48); }
    SKYDOME.mesh = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: SKY_PHOTO || t0, side: THREE.BackSide, fog: false, depthWrite: false }));
    SKYDOME.mesh.frustumCulled = false;
    SKYDOME.mesh.renderOrder = -1;
    scene.add(SKYDOME.mesh);
    scene.background = null;
    var sm = new THREE.SpriteMaterial({ map: TEX_GLOW, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: 0xfff4d0 });
    SUNSPR = new THREE.Sprite(sm);
    SUNSPR.scale.set(90, 90, 1);
    scene.add(SUNSPR);
  }
  function tintSky() {
    if (!SKYDOME) return;
    var g = SKYDOME.ctx, h = SKYDOME.cv.height;
    var gr = g.createLinearGradient(0, 0, 0, h);
    var hex = function (v) { return '#' + ('000000' + v.toString(16)).slice(-6); };
    gr.addColorStop(0, hex(pal.skyTop));
    gr.addColorStop(0.58, hex(pal.sky));
    gr.addColorStop(0.94, hex(pal.fog));
    gr.addColorStop(1, hex(pal.fog));
    var w = SKYDOME.cv.width;
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (pal.night) {
      for (var st = 0; st < 190; st++) {
        var sa = 0.12 + Math.random() * 0.34;
        g.fillStyle = 'rgba(255,255,245,' + sa + ')';
        var sr = Math.random() < 0.85 ? 0.7 : 1.1;
        g.beginPath(); g.arc(Math.random() * w, Math.random() * h * 0.72, sr, 0, 6.3); g.fill();
      }
      g.fillStyle = 'rgba(190,210,255,.10)';
      g.beginPath(); g.arc(w * 0.72, h * 0.2, 12, 0, 6.3); g.fill();
    } else {
      for (var cl = 0; cl < 30; cl++) {
        var cx0 = Math.random() * w, cy0 = 10 + Math.random() * h * 0.5;
        var cw = 26 + Math.random() * 64, chh = 7 + Math.random() * 13;
        var cg = g.createRadialGradient(cx0, cy0, 1, cx0, cy0, cw);
        var warm = Math.random() < 0.3;
        var ccol = warm ? '255,236,214' : '255,255,255';
        cg.addColorStop(0, 'rgba(' + ccol + ',' + (0.42 + Math.random() * 0.3) + ')');
        cg.addColorStop(0.55, 'rgba(' + ccol + ',0.16)');
        cg.addColorStop(1, 'rgba(' + ccol + ',0)');
        g.fillStyle = cg;
        g.save(); g.translate(cx0, cy0); g.scale(1, chh / cw); g.beginPath(); g.arc(0, 0, cw, 0, 6.3); g.fill(); g.restore();
      }
    }
    // horizon haze so the dome meets the fog cleanly
    var hz = g.createLinearGradient(0, h * 0.8, 0, h);
    hz.addColorStop(0, 'rgba(0,0,0,0)');
    hz.addColorStop(1, 'rgba(' + (pal.night ? '8,12,28' : '206,226,240') + ',0.30)');
    g.fillStyle = hz; g.fillRect(0, h * 0.8, w, h * 0.2);
    if (SKY_PHOTO && !pal.night) {
      if (SKYDOME.mesh.material.map !== SKY_PHOTO) { SKYDOME.mesh.material.map = SKY_PHOTO; SKYDOME.mesh.material.needsUpdate = true; }
      SKYDOME.mesh.material.color.setHex(pal.warmSky || 0xffffff);
      if (SUNSPR) { SUNSPR.material.color.setHex(pal.sun); SUNSPR.material.opacity = 1; SUNSPR.scale.setScalar(90); }
      return;
    }
    if (SKYDOME.mesh.material.map !== SKYDOME.tex) { SKYDOME.mesh.material.map = SKYDOME.tex; SKYDOME.mesh.material.needsUpdate = true; }
    SKYDOME.mesh.material.color.setHex(0xffffff);
    SKYDOME.tex.needsUpdate = true;
    if (SUNSPR) {
      SUNSPR.material.color.setHex(pal.sun);
      SUNSPR.material.opacity = pal.night ? 0.75 : 1;
      SUNSPR.scale.setScalar(pal.night ? 46 : 90);
    }
  }

  // ---------------- geometry helpers ----------------
  var _m4 = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
  var BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  var CYL = new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed();
  var CONE = new THREE.ConeGeometry(1, 1, 6).toNonIndexed();
  var SPH = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed();

  // parts: {g: geometry, p:[x,y,z], r:[rx,ry,rz], s:[sx,sy,sz], c: color}
  function mergeParts(parts) {
    var pos = [], nor = [], col = [];
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      var g = part.g || BOX;
      if (g.index) g = g.toNonIndexed();
      var pa = g.attributes.position.array, na = g.attributes.normal.array;
      var e = new THREE.Euler(part.r ? part.r[0] : 0, part.r ? part.r[1] : 0, part.r ? part.r[2] : 0);
      _m4.makeRotationFromEuler(e);
      _m4.scale(new THREE.Vector3(part.s ? part.s[0] : 1, part.s ? part.s[1] : 1, part.s ? part.s[2] : 1));
      _m4.setPosition(part.p[0], part.p[1], part.p[2]);
      _n3.getNormalMatrix(_m4);
      _c.set(part.c === undefined ? 0xffffff : part.c);
      for (var k = 0; k < pa.length; k += 3) {
        _v.set(pa[k], pa[k + 1], pa[k + 2]).applyMatrix4(_m4);
        pos.push(_v.x, _v.y, _v.z);
        _n.set(na[k], na[k + 1], na[k + 2]).applyMatrix3(_n3).normalize();
        nor.push(_n.x, _n.y, _n.z);
        col.push(_c.r, _c.g, _c.b);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    return geo;
  }
  function vcMat(opts) {
    var o = { vertexColors: true, flatShading: true };
    var shiny = false;
    if (opts) for (var k in opts) { o[k] = opts[k]; if (k === 'shininess' || k === 'specular') shiny = true; }
    return shiny ? new THREE.MeshPhongMaterial(o) : new THREE.MeshLambertMaterial(o);
  }

  // ---------------- canvas textures ----------------
  var TEX_BRAND = null;
  function brandTexture() {
    if (TEX_BRAND) return TEX_BRAND;
    var c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    var x = c.getContext('2d');
    // blue plate with gold frame
    x.fillStyle = '#0a2540'; x.fillRect(0, 0, 512, 256);
    var grd = x.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#f7d774'); grd.addColorStop(0.5, '#e8b53c'); grd.addColorStop(1, '#b8862a');
    x.fillStyle = grd; x.fillRect(10, 10, 492, 236);
    x.fillStyle = '#0a2540'; x.fillRect(20, 20, 472, 216);
    // gold badge
    x.beginPath(); x.arc(104, 128, 62, 0, Math.PI * 2);
    x.fillStyle = grd; x.fill();
    x.beginPath(); x.arc(104, 128, 46, 0, Math.PI * 2);
    x.fillStyle = '#0a2540'; x.fill();
    x.fillStyle = '#f7d774';
    x.font = 'bold 40px Tahoma, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('ر', 104, 128);
    // name
    x.textAlign = 'right'; x.fillStyle = '#f7d774';
    x.font = 'bold 62px Tahoma, Arial';
    x.fillText('وكالة الريان', 480, 96);
    x.font = 'bold 52px Tahoma, Arial';
    x.fillStyle = '#ffe9a8';
    x.fillText('جولد بلس', 480, 172);
    x.font = 'bold 26px Tahoma, Arial';
    x.fillStyle = '#9fc4e8';
    x.fillText('عقارات · سيارات · ذهب', 480, 218);
    TEX_BRAND = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding !== undefined) TEX_BRAND.encoding = THREE.sRGBEncoding;
    return TEX_BRAND;
  }
  function signTexture(text, bg, fg) {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    var x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 256, 96);
    x.strokeStyle = 'rgba(255,255,255,.65)'; x.lineWidth = 5;
    x.strokeRect(5, 5, 246, 86);
    x.fillStyle = fg;
    x.font = 'bold 44px Tahoma, Arial';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 128, 52);
    var t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function glowTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,226,150,0.95)');
    g.addColorStop(0.35, 'rgba(255,214,120,0.42)');
    g.addColorStop(1, 'rgba(255,200,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  var TEX_GLOW = glowTexture();

  // ---------------- procedural canvas textures ----------------
  function cvTex(w, h, draw, repX, repY) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (repX) t.repeat.set(repX, repY || repX);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 2;
    return t;
  }
  function grain(x, w, h, n, dark) {
    for (var i = 0; i < n; i++) {
      var v = Math.random();
      x.fillStyle = (v < 0.5 ? 'rgba(0,0,0,' : 'rgba(255,255,255,') + (0.02 + Math.random() * 0.07) + ')';
      x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  }
  (function () {
    var m = /[?&]seed=(\d+)/.exec(location.search);
    if (!m) return;
    var sd = (parseInt(m[1], 10) || 1) >>> 0;
    Math.random = function () { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  })();
  var TEX_ASPHALT_PHOTO = (window.TEX2 && (TEX2.hdroad || TEX2.asphalt)) ? tex2(TEX2.hdroad ? 'hdroad' : 'asphalt', 1, 1) : null;
  var TEX_PAVE_PHOTO = (window.TEX2 && (TEX2.hdpave || TEX2.pave)) ? tex2(TEX2.hdpave ? 'hdpave' : 'pave', 1, 1.8) : null;
  if (TEX_ASPHALT_PHOTO) TEX_ASPHALT_PHOTO.repeat.set(90, 90);
  var TEX_ASPHALT = cvTex(512, 512, function (x, w, h) {
    x.fillStyle = '#4d515b'; x.fillRect(0, 0, w, h);
    for (var p = 0; p < 9; p++) {
      x.fillStyle = 'rgba(28,30,36,' + (0.10 + Math.random() * 0.16) + ')';
      x.beginPath();
      x.ellipse(Math.random() * w, Math.random() * h, 14 + Math.random() * 44, 10 + Math.random() * 34, Math.random() * 3, 0, 6.3);
      x.fill();
    }
    grain(x, w, h, 30000);
    x.strokeStyle = 'rgba(22,24,28,.30)'; x.lineWidth = 1;
    for (var k = 0; k < 6; k++) {
      x.beginPath();
      var sx = Math.random() * w, sy = Math.random() * h;
      x.moveTo(sx, sy);
      for (var t2 = 0; t2 < 5; t2++) { sx += Math.random() * 34 - 17; sy += Math.random() * 34 - 17; x.lineTo(sx, sy); }
      x.stroke();
    }
  });
  var TEX_PAVE = cvTex(512, 512, function (x, w, h) {
    x.fillStyle = '#b0a488'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(120,112,96,.55)'; x.lineWidth = 3;
    for (var i = 0; i <= w; i += 128) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
    for (var j = 0; j <= h; j += 128) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
    for (var s2 = 0; s2 < 26; s2++) {
      x.fillStyle = 'rgba(80,74,62,' + (0.04 + Math.random() * 0.08) + ')';
      x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 8 + Math.random() * 24, 0, 0, 6.3); x.fill();
    }
    grain(x, w, h, 22000);
  });
  var TEX_SAND = cvTex(512, 512, function (x, w, h) {
    x.fillStyle = '#d3bd92'; x.fillRect(0, 0, w, h);
    for (var p2 = 0; p2 < 14; p2++) {
      x.fillStyle = 'rgba(150,124,84,' + (0.05 + Math.random() * 0.10) + ')';
      x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 18 + Math.random() * 46, 12 + Math.random() * 30, Math.random() * 3, 0, 6.3); x.fill();
    }
    for (var p3 = 0; p3 < 10; p3++) {
      x.fillStyle = 'rgba(228,214,186,' + (0.06 + Math.random() * 0.12) + ')';
      x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 28, 8 + Math.random() * 20, 0, 0, 6.3); x.fill();
    }
    // pebbles
    for (var pb = 0; pb < 900; pb++) {
      x.fillStyle = Math.random() < 0.5 ? 'rgba(120,102,74,.45)' : 'rgba(240,232,214,.5)';
      var pr = 0.6 + Math.random() * 1.6;
      x.beginPath(); x.arc(Math.random() * w, Math.random() * h, pr, 0, 6.3); x.fill();
    }
    // tyre-worn ruts
    for (var rt = 0; rt < 3; rt++) {
      x.fillStyle = 'rgba(126,106,76,.10)';
      x.fillRect(0, Math.random() * h, w, 6 + Math.random() * 14);
    }
    grain(x, w, h, 34000);
  }, 60, 60);
  var TEX_FORECOURT = (function () {
    var t = TEX_PAVE.clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 11);
    return t;
  })();
  var FORECOURT_MAT = null;
  function photoTex(key, rx, ry) {
    var t = new THREE.Texture();
    try {
      var img = new Image();
      img.onload = function () { t.image = img; t.needsUpdate = true; };
      img.src = (window.TEXB64 && TEXB64[key]) ? TEXB64[key] : '';
    } catch (e) {}
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function tex2(key, rx, ry) {
    var t = new THREE.Texture();
    try {
      var img = new Image();
      img.onload = function () { t.image = img; t.needsUpdate = true; };
      img.src = (window.TEX2 && TEX2[key]) ? TEX2[key] : '';
    } catch (e) {}
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function facadeTex(variant) {
    return cvTex(128, 256, function (x, w, h) {
      x.fillStyle = '#f2ece0'; x.fillRect(0, 0, w, h);
      if (variant === 1 || variant === 3) {
        var bh = 9, bw = 22;
        for (var by = 0; by < h; by += bh) {
          x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(0, by, w, 1);
          var boff = (Math.floor(by / bh) % 2) ? bw / 2 : 0;
          for (var bx = -bw; bx < w; bx += bw) {
            x.fillStyle = 'rgba(86,54,44,.20)'; x.fillRect(bx + boff, by, 1.6, bh - 1);
          }
        }
      }
      // faint horizontal banding
      for (var b = 0; b < h; b += 32) {
        x.fillStyle = 'rgba(190,180,164,' + (0.05 + (b / h) * 0.05) + ')';
        x.fillRect(0, b, w, 2);
      }
      var cols = variant === 1 ? 3 : (variant === 2 ? 2 : 4);
      var rows = variant === 2 ? 5 : 6;
      var gw = w / cols, gh = h / rows;
      for (var r = 0; r < rows; r++) {
        for (var c2 = 0; c2 < cols; c2++) {
          var wx = c2 * gw + gw * 0.22, wy = r * gh + gh * 0.2;
          var ww = gw * 0.56, wh = gh * 0.44;
          x.fillStyle = '#2c3542';
          x.fillRect(wx, wy, ww, wh);
          x.fillStyle = 'rgba(150,190,220,.22)';
          x.fillRect(wx, wy, ww, wh * 0.4);
          // sill
          x.fillStyle = 'rgba(255,255,255,.55)';
          x.fillRect(wx - 2, wy + wh, ww + 4, 2);
          if (variant === 0 && r % 2 === 1) { // small balcony rail
            x.fillStyle = 'rgba(70,64,56,.55)';
            x.fillRect(wx - 4, wy + wh + 2, ww + 8, 3);
          }
        }
      }
      // grime at the base
      var g2 = x.createLinearGradient(0, h * 0.72, 0, h);
      g2.addColorStop(0, 'rgba(90,80,66,0)');
      g2.addColorStop(1, 'rgba(90,80,66,.35)');
      x.fillStyle = g2; x.fillRect(0, h * 0.72, w, h * 0.28);
      grain(x, w, h, 1800);
    });
  }
  function wallTex(kind) {
    return cvTex(256, 256, function (x, w, h) {
      if (kind === 0) {
        x.fillStyle = '#6b4a3a'; x.fillRect(0, 0, w, h);
        for (var r = 0; r < 16; r++) for (var c2 = 0; c2 < 9; c2++) {
          var off = (r % 2) * 16, v = 0.80 + Math.random() * 0.34;
          x.fillStyle = 'rgb(' + Math.round(152 * v) + ',' + Math.round(74 * v) + ',' + Math.round(56 * v) + ')';
          x.fillRect(c2 * 32 + off - 16, r * 16 + 1, 30, 14);
        }
        x.fillStyle = 'rgba(60,44,34,0.20)';
        for (var i0 = 0; i0 < 260; i0++) x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 2 + Math.random() * 5);
      } else if (kind === 1) {
        x.fillStyle = '#cdc1ac'; x.fillRect(0, 0, w, h);
        for (var i = 0; i < 2600; i++) {
          var v2 = Math.random();
          x.fillStyle = 'rgba(' + Math.round(150 + v2 * 62) + ',' + Math.round(140 + v2 * 56) + ',' + Math.round(124 + v2 * 50) + ',' + (0.10 + Math.random() * 0.26) + ')';
          x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 7, 1 + Math.random() * 7);
        }
        for (var p = 0; p < 9; p++) {
          x.fillStyle = 'rgba(126,116,100,0.40)'; x.beginPath();
          x.ellipse(Math.random() * w, Math.random() * h, 4 + Math.random() * 15, 3 + Math.random() * 11, 0, 0, 6.3); x.fill();
        }
        for (var s2 = 0; s2 < 22; s2++) {
          x.strokeStyle = 'rgba(92,86,74,0.16)'; x.lineWidth = 1 + Math.random() * 2;
          var sx2 = Math.random() * w; x.beginPath(); x.moveTo(sx2, 0); x.lineTo(sx2 + Math.random() * 10 - 5, h); x.stroke();
        }
      } else {
        x.fillStyle = '#b0a89b'; x.fillRect(0, 0, w, h);
        for (var i2 = 0; i2 < 2400; i2++) {
          var v3 = Math.random();
          x.fillStyle = 'rgba(' + Math.round(150 + v3 * 40) + ',' + Math.round(146 + v3 * 38) + ',' + Math.round(137 + v3 * 36) + ',' + (0.14 + Math.random() * 0.32) + ')';
          x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 5);
        }
        x.strokeStyle = 'rgba(122,116,106,0.45)'; x.lineWidth = 2;
        for (var l = 0; l < 5; l++) { x.beginPath(); x.moveTo(0, 22 + l * 52); x.lineTo(w, 22 + l * 52); x.stroke(); }
        for (var s3 = 0; s3 < 14; s3++) {
          x.strokeStyle = 'rgba(96,92,84,0.16)'; x.lineWidth = 1 + Math.random() * 3;
          var sy3 = Math.random() * h; x.beginPath(); x.moveTo(0, sy3); x.lineTo(w, sy3 + Math.random() * 6 - 3); x.stroke();
        }
      }
    });
  }
  var SIGN_NAMES = [
    ['صيدلية', '#0e7a3c', '#ffffff', 1],
    ['بقالة', '#b32d1f', '#ffe9a8', 2],
    ['مخبز', '#8a5a1a', '#fff3cf', 3],
    ['كافيه', '#5a2a63', '#ffd9a0', 4],
    ['حلاق', '#123a63', '#e8f4ff', 5],
    ['قطع غيار', '#2b2f36', '#ffd24a', 6],
    ['موبايلات', '#0d5c74', '#ffffff', 7],
    ['الريان جولد بلس', '#0b2a5b', '#e8b93a', 8]
  ];
  function signIcon(x, cx, cy, r, kind, col) {
    x.save(); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = Math.max(2, r * 0.16);
    if (kind === 1) { x.beginPath(); x.moveTo(cx - r * 0.28, cy - r); x.lineTo(cx - r * 0.28, cy + r); x.moveTo(cx - r, cy - r * 0.28); x.lineTo(cx + r, cy - r * 0.28); x.stroke(); }
    else if (kind === 2) { x.beginPath(); x.arc(cx, cy + r * 0.2, r * 0.75, 0, 6.3); x.stroke(); x.beginPath(); x.moveTo(cx - r * 0.5, cy - r * 0.5); x.lineTo(cx + r * 0.5, cy - r * 0.5); x.stroke(); }
    else if (kind === 3) { x.beginPath(); x.ellipse(cx, cy, r, r * 0.62, 0, 0, 6.3); x.fill(); }
    else if (kind === 4) { x.beginPath(); x.moveTo(cx - r, cy - r * 0.6); x.lineTo(cx + r * 0.6, cy - r * 0.6); x.lineTo(cx + r * 0.6, cy + r * 0.2); x.lineTo(cx - r, cy + r * 0.2); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(cx + r * 0.6, cy - r * 0.4); x.arc(cx + r * 0.9, cy - r * 0.1, r * 0.3, -1.6, 1.6); x.stroke(); }
    else if (kind === 5) { x.beginPath(); x.arc(cx - r * 0.45, cy + r * 0.5, r * 0.34, 0, 6.3); x.arc(cx + r * 0.45, cy + r * 0.5, r * 0.34, 0, 6.3); x.stroke(); x.beginPath(); x.moveTo(cx - r * 0.8, cy + r * 0.1); x.lineTo(cx + r * 0.8, cy + r * 0.1); x.stroke(); }
    else if (kind === 6) { x.beginPath(); x.arc(cx, cy, r * 0.55, 0, 6.3); x.stroke(); for (var a = 0; a < 8; a++) { var an = a * 0.785; x.beginPath(); x.moveTo(cx + Math.cos(an) * r * 0.75, cy + Math.sin(an) * r * 0.75); x.lineTo(cx + Math.cos(an) * r * 1.05, cy + Math.sin(an) * r * 1.05); x.stroke(); } }
    else if (kind === 7) { x.beginPath(); x.rect(cx - r * 0.5, cy - r * 0.9, r, r * 1.8); x.stroke(); x.beginPath(); x.arc(cx, cy + r * 0.6, r * 0.1, 0, 6.3); x.fill(); }
    else { x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r * 0.7, cy - r * 0.2); x.lineTo(cx + r * 0.3, cy + r); x.lineTo(cx - r * 0.3, cy + r); x.lineTo(cx - r * 0.7, cy - r * 0.2); x.closePath(); x.fill(); }
    x.restore();
  }
  var TEX_SIGNS = (function () {
    var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    var x = cv.getContext('2d');
    for (var i = 0; i < 8; i++) {
      var cx = (i % 4) * 256, cy = Math.floor(i / 4) * 256;
      var nm = SIGN_NAMES[i];
      x.fillStyle = nm[1]; x.fillRect(cx, cy, 256, 256);
      var gr = x.createLinearGradient(cx, cy, cx, cy + 256);
      gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(0.55, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
      x.fillStyle = gr; x.fillRect(cx, cy, 256, 256);
      x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 7; x.strokeRect(cx + 12, cy + 12, 232, 232);
      signIcon(x, cx + 62, cy + 78, 34, nm[3], nm[2]);
      x.fillStyle = nm[2]; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
      x.font = (i === 7 ? 'bold 34px' : 'bold 52px') + ' Tahoma, Arial, sans-serif';
      x.fillText(nm[0], cx + 138, cy + 78);
      x.font = 'bold 30px Tahoma, Arial, sans-serif';
      x.fillStyle = 'rgba(255,255,255,.92)';
      var sub = ['٢٤ ساعة', 'أحمد حسن', 'فرن بلدي', 'قهوة ومشروبات', 'حلاقة رجالي', 'أصلي ومضمون', 'صيانة وبيع', 'توك توك'][i];
      x.fillText(sub, cx + 128, cy + 172);
      x.fillStyle = 'rgba(255,255,255,.30)';
      x.fillRect(cx + 24, cy + 208, 208, 3);
    }
    var t = new THREE.CanvasTexture(cv);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  })();
  var TEX_GRIME = (function () {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    var x = cv.getContext('2d');
    x.clearRect(0, 0, 512, 256);
    // cell 0: rain streaks, soot and damp patches
    for (var i = 0; i < 90; i++) {
      var sx = Math.random() * 256, sw = 2 + Math.random() * 16, sh = 40 + Math.random() * 200;
      var gg = x.createLinearGradient(0, 0, 0, sh);
      gg.addColorStop(0, 'rgba(52,44,34,0)');
      gg.addColorStop(0.35, 'rgba(52,44,34,' + (0.10 + Math.random() * 0.22) + ')');
      gg.addColorStop(1, 'rgba(52,44,34,0)');
      x.fillStyle = gg; x.fillRect(sx, Math.random() * (256 - sh), sw, sh);
    }
    for (var p2 = 0; p2 < 26; p2++) {
      x.fillStyle = 'rgba(60,54,44,' + (0.06 + Math.random() * 0.14) + ')';
      x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 40, 8 + Math.random() * 30, 0, 0, 6.3); x.fill();
    }
    for (var g2 = 0; g2 < 240; g2++) {
      x.fillStyle = 'rgba(40,36,28,' + (0.05 + Math.random() * 0.16) + ')';
      x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 7, 2 + Math.random() * 7);
    }
    // cell 1: graffiti scrawl on a washed wall
    x.strokeStyle = 'rgba(24,60,140,.55)'; x.lineWidth = 7; x.lineCap = 'round';
    x.beginPath(); x.moveTo(268, 150);
    var pts = [[268, 150], [300, 90], [318, 165], [352, 96], [372, 160], [404, 100], [430, 158], [462, 104], [486, 150]];
    for (var q = 1; q < pts.length; q++) { x.lineTo(pts[q][0], pts[q][1]); }
    x.stroke();
    x.strokeStyle = 'rgba(190,40,40,.45)'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(276, 200); x.bezierCurveTo(330, 176, 380, 226, 486, 196); x.stroke();
    var t = new THREE.CanvasTexture(cv);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    return t;
  })();
  var TEX_FACADE = (window.TEX2 && TEX2.brick)
    ? [tex2('brick', 2.1), tex2('plaster', 1.15), tex2('tile', 1.5), tex2('mud', 1.15)]
    : [wallTex(0), wallTex(1), wallTex(2), wallTex(1)];
  (function () {
    if (!window.TEX2) return;
    var extra = [];
    ['hd1', 'hd2', 'hd3', 'hd4', 'hd5', 'hd6', 'hd7', 'hd8', 'hd9', 'hd10', 'hd11', 'hd12', 'hd13', 'hd14', 'hd15', 'hd16', 'hd17', 'hd18', 'hd19', 'hd20', 'hd21'].forEach(function (k) {
      if (TEX2[k]) extra.push(tex2(k, 1.1));
    });
    if (extra.length) TEX_FACADE = TEX_FACADE.concat(extra);
  })();
  var TEX_FACADE_OLD = (window.TEXB64 && TEXB64.facA)
    ? [photoTex('facA'), photoTex('facB'), photoTex('facC'), photoTex('facD')]
    : [facadeTex(0), facadeTex(1), facadeTex(2), facadeTex(3)];
  var TEX_TUK = cvTex(256, 64, function (x, w, h) {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#f6fff9';
    x.font = 'bold 38px Tahoma, Arial';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 5; x.strokeStyle = '#0d3d28';
    x.strokeText('ريان مصر', w / 2, h / 2 + 2);
    x.fillText('ريان مصر', w / 2, h / 2 + 2);
  });

  // ---------------- track ----------------
  var CTRL = [
    [0, 0], [10, -120], [46, -226], [134, -284], [240, -272], [316, -202],
    [336, -100], [302, 4], [220, 62], [124, 68], [44, 40]
  ];
  var pts = [];
  for (var i = 0; i < CTRL.length; i++) pts.push(new THREE.Vector3(CTRL[i][0], 0, CTRL[i][1]));
  var path = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  var trackLen = path.getLength();
  var NS = CFG.segs;
  var SAMP = [];
  var upV = new THREE.Vector3(0, 1, 0);
  for (var si = 0; si < NS; si++) {
    var u = si / NS;
    var p = path.getPointAt(u);
    var t = path.getTangentAt(u).normalize();
    var nrm = new THREE.Vector3().crossVectors(upV, t).normalize(); // right-hand side of travel
    SAMP.push({ p: p, t: t, n: nrm });
  }
  function sampAt(s) {
    var u = ((s % trackLen) + trackLen) % trackLen / trackLen;
    var idx = Math.floor(u * NS) % NS;
    return SAMP[idx];
  }
  // smooth continuous position along the loop
  function posAt(s, lat, out) {
    var u = (((s % trackLen) + trackLen) % trackLen) / trackLen;
    var p = path.getPointAt(u);
    var t = path.getTangentAt(u).normalize();
    var nrm = new THREE.Vector3().crossVectors(upV, t).normalize();
    var target = out || new THREE.Vector3();
    target.copy(p).addScaledVector(nrm, lat);
    return { pos: target, tan: t, nrm: nrm };
  }

  // ---------------- road mesh ----------------
  function buildRoad() {
    var half = CFG.roadW / 2;
    var roadV = [], roadN = [], roadU = [], roadC = [];
    var walkV = [], walkN = [], walkU = [], walkC = [];
    var kerbV = [], kerbN = [], kerbC = [];
    var cRoad = new THREE.Color(0xffffff), cWalk = new THREE.Color(0xa8acb2), cKerb = new THREE.Color();
    var cum = 0;
    function pushTri(arrV, arrN, arrU, arrC, a, b, c, d, color, ua, ub, uc, ud) {
      var e1 = new THREE.Vector3().subVectors(b, a);
      var e2 = new THREE.Vector3().subVectors(d, a);
      var nn = new THREE.Vector3().crossVectors(e1, e2).normalize();
      if (nn.y < 0) nn.negate();
      var tri = [a, b, c, a, c, d];
      var uvs = [ua, ub, uc, ua, uc, ud];
      for (var i = 0; i < 6; i++) {
        arrV.push(tri[i].x, tri[i].y, tri[i].z);
        arrN.push(nn.x, nn.y, nn.z);
        arrU.push(uvs[i][0], uvs[i][1]);
        arrC.push(color.r, color.g, color.b);
      }
    }
    function quad(a, b, c, d, color, ua, ub, uc, ud) { pushTri(roadV, roadN, roadU, roadC, a, b, c, d, color, ua, ub, uc, ud); }
    function quadW(a, b, c, d, color, ua, ub, uc, ud) { pushTri(walkV, walkN, walkU, walkC, a, b, c, d, color, ua, ub, uc, ud); }
    function quadK(a, b, c, d, color) {
      var e1 = new THREE.Vector3().subVectors(b, a);
      var e2 = new THREE.Vector3().subVectors(d, a);
      var nn = new THREE.Vector3().crossVectors(e1, e2).normalize();
      if (nn.y < 0) nn.negate();
      var tri = [a, b, c, a, c, d];
      for (var i = 0; i < 6; i++) { kerbV.push(tri[i].x, tri[i].y, tri[i].z); kerbN.push(nn.x, nn.y, nn.z); kerbC.push(color.r, color.g, color.b); }
    }
    for (var i = 0; i < NS; i++) {
      var A = SAMP[i], B = SAMP[(i + 1) % NS];
      var segLen = A.p.distanceTo(B.p);
      if (segLen > 30) { window.__longSeg = (window.__longSeg || 0) + 1; if (!window.__longLog) { window.__longLog = 1; console.log('LONGSEG i=' + i + '/' + NS + ' len=' + segLen.toFixed(1)); } }
      var v0 = cum / 6, v1 = (cum + segLen) / 6;
      cum += segLen;
      var nAu = A.n.clone().normalize(), nBu = B.n.clone().normalize();
      var a1 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, -half);
      var a2 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, half);
      var b1 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, -half);
      var b2 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, half);
      var wRep = 1.0;
      quad(a1, b1, b2, a2, cRoad, [0, cum / 6.0], [0, (cum + segLen) / 6.0], [wRep, (cum + segLen) / 6.0], [wRep, cum / 6.0]);

      // sidewalks (raised)
      var wOut = half + CFG.kerbW + CFG.walkW;
      var s1 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, -(half + CFG.kerbW));
      var s2 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, -wOut);
      var s3 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, -(half + CFG.kerbW));
      var s4 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, -wOut);
      s1.y = s3.y = 0.24; s2.y = s4.y = 0.24;
      quadW(s1, s3, s4, s2, cWalk, [0, cum / 3.0], [0, (cum + segLen) / 3.0], [1, (cum + segLen) / 3.0], [1, cum / 3.0]);
      var r1 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, half + CFG.kerbW);
      var r2 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, wOut);
      var r3 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, half + CFG.kerbW);
      var r4 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, wOut);
      r1.y = r3.y = 0.24; r2.y = r4.y = 0.24;
      quadW(r1, r3, r4, r2, cWalk, [0, cum / 3.0], [0, (cum + segLen) / 3.0], [1, (cum + segLen) / 3.0], [1, cum / 3.0]);

      // kerb faces
      var k1 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, -half); k1.y = 0.0;
      var k2 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, -(half + CFG.kerbW)); k2.y = 0.24;
      var k3 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, -half); k3.y = 0.0;
      var k4 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, -(half + CFG.kerbW)); k4.y = 0.24;
      cKerb.set(0xd8d2c2);
      quadK(k1, k3, k4, k2, cKerb);
      var m1 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, half); m1.y = 0.0;
      var m2 = new THREE.Vector3().copy(A.p).addScaledVector(nAu, half + CFG.kerbW); m2.y = 0.24;
      var m3 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, half); m3.y = 0.0;
      var m4 = new THREE.Vector3().copy(B.p).addScaledVector(nBu, half + CFG.kerbW); m4.y = 0.24;
      quadK(m1, m3, m4, m2, cKerb);
    }
    function buildMesh(V, N, U, C, mat) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      if (U.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      var mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    }
    var roadMat = new THREE.MeshLambertMaterial({ map: TEX_ASPHALT_PHOTO || TEX_ASPHALT, normalMap: TEX_ASPHALT_PHOTO ? null : N_ASPHALT, normalScale: new THREE.Vector2(0.9, 0.9), color: TEX_ASPHALT_PHOTO ? 0xb4b4b4 : 0xffffff, vertexColors: true });
    var walkMat = new THREE.MeshLambertMaterial({ map: TEX_PAVE_PHOTO || TEX_PAVE, normalMap: TEX_PAVE_PHOTO ? null : N_PAVE, normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true });
    var kerbMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    try {
      var maxAn = renderer.capabilities.getMaxAnisotropy();
      [roadMat.map, walkMat.map, roadMat.normalMap, walkMat.normalMap].forEach(function (tx) {
        if (tx) { tx.anisotropy = maxAn; tx.needsUpdate = true; }
      });
      console.log('ANISO ' + maxAn);
    } catch (eAn) {}
    setTimeout(function () { try { var im = ROAD.material.map && ROAD.material.map.image; console.log('TEXLOAD w=' + (im ? im.width : 'x') + ' h=' + (im ? im.height : 'x') + ' complete=' + (im ? im.complete : '-') + ' rep=' + (ROAD.material.map ? ROAD.material.map.repeat.x + ',' + ROAD.material.map.repeat.y : '-')); } catch (eTL) {} }, 4000);
    console.log('TEXPIX photo=' + !!TEX_ASPHALT_PHOTO + ' keys=' + Object.keys(window.TEX2 || {}).join(',') + ' mapSrc=' + (roadMat.map && roadMat.map.image ? String(roadMat.map.image.src || (roadMat.map.image.width + 'x' + roadMat.map.image.height)).slice(0, 60) : 'none'));
    try {
      if (TEX_ASPHALT_PHOTO) { TEX_ASPHALT_PHOTO.repeat.set(1, 1); TEX_ASPHALT_PHOTO.offset.set(0, 0); TEX_ASPHALT_PHOTO.needsUpdate = true; }
      if (TEX_PAVE_PHOTO) { TEX_PAVE_PHOTO.repeat.set(1, 1); TEX_PAVE_PHOTO.offset.set(0, 0); TEX_PAVE_PHOTO.needsUpdate = true; }
      console.log('REPZERO asphalt=' + (TEX_ASPHALT_PHOTO ? TEX_ASPHALT_PHOTO.repeat.x : '-') + ' pave=' + (TEX_PAVE_PHOTO ? TEX_PAVE_PHOTO.repeat.x : '-'));
    } catch (eRZ) {}
    ROAD = buildMesh(roadV, roadN, roadU, roadC, roadMat);
    try {
      ROAD.material.polygonOffset = true;
      ROAD.material.polygonOffsetFactor = -4;
      ROAD.material.polygonOffsetUnits = -8;
      ROAD.material.needsUpdate = true;
      ROAD.position.y = 0.04;
      console.log('ROADPOLYOFF on +lift 0.04');
    } catch (eRP) { console.log('ROADPOLYOFF err ' + eRP.message); }
    if (/[?&]darkroad=1/.test(location.search)) { ROAD.material.map = null; ROAD.material.color.setHex(0x333333); ROAD.material.needsUpdate = true; console.log('ROAD dark nomap'); }
    setTimeout(function () { if (/[?&]nosea=1/.test(location.search) && SEA) { SEA.visible = false; console.log('SEA hidden'); } }, 3000);
    console.log('SEGS total=' + NS + ' long=' + (window.__longSeg || 0));
    var WALKMESH = buildMesh(walkV, walkN, walkU, walkC, walkMat);
    if (/[?&]nowalk=1/.test(location.search)) WALKMESH.visible = false;
    var KERBMESH = buildMesh(kerbV, kerbN, [], kerbC, kerbMat);
    window.__RWK = [ROAD, WALKMESH, KERBMESH];
    setTimeout(function () {
      try {
        console.log('MAT sameRW=' + (ROAD.material === WALKMESH.material) + ' sameRK=' + (ROAD.material === KERBMESH.material) + ' roadMap=' + (ROAD.material.map ? (ROAD.material.map.uuid || '').slice(0, 6) : 'none') + ' walkMap=' + (WALKMESH.material.map ? (WALKMESH.material.map.uuid || '').slice(0, 6) : 'none') + ' kerbMap=' + (KERBMESH.material.map ? (KERBMESH.material.map.uuid || '').slice(0, 6) : 'none'));
        if (/[?&]matflat=1/.test(location.search)) {
          [ROAD, WALKMESH, KERBMESH].forEach(function (mm) {
            var m = mm.material;
            m.map = null; if (m.normalMap) m.normalMap = null; if (m.roughnessMap) m.roughnessMap = null;
            m.color.setHex(0x333333); m.needsUpdate = true;
          });
          console.log('MATFLAT applied');
        }
      } catch (eM) { console.log('MAT err ' + eM.message); }
    }, 3600);
    if (/[?&]nokerb=1/.test(location.search)) { KERBMESH.visible = false; console.log('KERB hidden v=' + (kerbV.length / 3)); }

    // lane markings are baked into the asphalt texture (asphalt_lane.jpg) - no mesh
    var dv = [], dn = [], dc = [];
    // zebra crossings
    var zv = [], zn = [], zc = [];
    var cZ = new THREE.Color(0xf2efe2);
    for (var zx = 0; zx < NS; zx += 96) {
      var Sz = SAMP[zx];
      for (var b2 = 0; b2 < 6; b2++) {
        var off2 = -half + 1.0 + b2 * ((CFG.roadW - 2.0) / 5.4);
        var nZ = Sz.n.clone().normalize();
        var tZ = Sz.t.clone().normalize();
        var q1 = new THREE.Vector3().copy(Sz.p).addScaledVector(nZ, off2 - 0.32);
        var q2 = new THREE.Vector3().copy(Sz.p).addScaledVector(nZ, off2 + 0.32);
        var q3 = new THREE.Vector3().copy(q1).addScaledVector(tZ, 2.6);
        var q4 = new THREE.Vector3().copy(q2).addScaledVector(tZ, 2.6);
        q1.y = q2.y = q3.y = q4.y = 0.048;
        var tr = [q1, q2, q4, q1, q4, q3];
        for (var tq = 0; tq < 6; tq++) { zv.push(tr[tq].x, tr[tq].y, tr[tq].z); zn.push(0, 1, 0); zc.push(cZ.r, cZ.g, cZ.b); }
      }
    }
    var zg = new THREE.BufferGeometry();
    zg.setAttribute('position', new THREE.Float32BufferAttribute(zv, 3));
    zg.setAttribute('normal', new THREE.Float32BufferAttribute(zn, 3));
    zg.setAttribute('color', new THREE.Float32BufferAttribute(zc, 3));
    var zebMat = vcMat();
    zebMat.polygonOffset = true; zebMat.polygonOffsetFactor = -4; zebMat.polygonOffsetUnits = -4;
    zebMat.depthWrite = false;
    var zebMesh = new THREE.Mesh(zg, zebMat);
    zebMesh.renderOrder = 1;
    if (/[?&]nozeb=1/.test(location.search)) zebMesh.visible = false;
    if (/[?&]fixzeb=1/.test(location.search)) {
      zebMat.polygonOffset = false; zebMat.polygonOffsetFactor = 0; zebMat.polygonOffsetUnits = 0;
      zebMat.depthWrite = true; zebMesh.renderOrder = 0;
      for (var _zi = 1; _zi < zv.length; _zi += 3) zv[_zi] = 0.062;
      zg.attributes.position.needsUpdate = true;
      zebMat.needsUpdate = true;
    }
    scene.add(zebMesh);

    DASHES = null;
    setTimeout(function () {
      try {
        var tr = [];
        var cand = [];
        scene.traverse(function (o) {
          if (!o.isMesh && !o.isSprite) return;
          var m = o.material;
          if (!m || (!m.transparent && m.opacity === 1)) return;
          var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
          var cy = (bb.min.y + bb.max.y) / 2;
          var horiz = Math.max(sz.x, sz.z);
          var d = bb.getCenter(new THREE.Vector3()).distanceTo(camera.position);
          var line = o.type + ' y=' + cy.toFixed(2) + ' h=' + sz.y.toFixed(2) + ' w=' + horiz.toFixed(1) + ' d=' + d.toFixed(1) + ' op=' + m.opacity + ' col=' + (m.color ? m.color.getHexString() : '-');
          if (m.transparent) tr.push(line);
          if (m.transparent && sz.y < 2.5 && horiz > 40) cand.push(o);
        });
        tr.sort(function (a, b) { return parseFloat(a.split('d=')[1]) - parseFloat(b.split('d=')[1]); });
        console.log('WATER n=' + tr.length + ' cand=' + cand.length);
        var flats = [];
        scene.traverse(function (o) {
          if (!o.isMesh || !o.geometry) return;
          var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
          var horiz = Math.max(sz.x, sz.z);
          if (horiz > 80 && sz.y < 4 && o !== ROAD && o !== WALKMESH) {
            var m = o.material;
            flats.push({ o: o, s: horiz.toFixed(0) + 'x' + sz.y.toFixed(2) + 'x' + sz.z.toFixed(0) + ' y=' + ((bb.min.y + bb.max.y) / 2).toFixed(2) + ' col=' + (m && m.color ? m.color.getHexString() : '-') + ' map=' + (m && m.map ? 'y' : 'n') });
          }
        });
        var nd = [];
        scene.traverse(function (o) {
          if (!o.material) return;
          var ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (m) {
            if (m && m.depthTest === false) {
              var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
              nd.push(o.type + ' sz=' + sz.x.toFixed(1) + 'x' + sz.y.toFixed(1) + 'x' + sz.z.toFixed(1) + ' col=' + (m.color ? m.color.getHexString() : '-') + ' ro=' + o.renderOrder);
              if (/[?&]nodepth=1/.test(location.search)) o.visible = false;
            }
          });
        });
        try {
          var cp = camera.position.clone();
          var inside = [];
          scene.traverse(function (o) {
            if (!o.isMesh || !o.geometry) return;
            var bs = o.geometry.boundingSphere;
            if (!bs) { o.geometry.computeBoundingSphere(); bs = o.geometry.boundingSphere; }
            var c = bs.center.clone().applyMatrix4(o.matrixWorld);
            var r = bs.radius * Math.max(o.scale.x, o.scale.y, o.scale.z);
            var d = c.distanceTo(cp);
            if (d < r + 0.5) {
              var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
              inside.push('v=' + o.geometry.attributes.position.count + ' r=' + r.toFixed(1) + ' d=' + d.toFixed(2) + ' sz=' + sz.x.toFixed(1) + 'x' + sz.y.toFixed(1) + 'x' + sz.z.toFixed(1) + ' col=' + (o.material && o.material.color ? o.material.color.getHexString() : '-') + ' map=' + (o.material && o.material.map ? 'y' : 'n') + ' side=' + (o.material ? o.material.side : '-') + ' op=' + (o.material ? o.material.opacity : '-'));
            }
          });
          console.log('CAMINSIDE n=' + inside.length + ' camY=' + cp.y.toFixed(2) + ' :: ' + inside.slice(0, 6).join(' | '));
          var lowflat = [];
          scene.traverse(function (o) {
            if (!o.isMesh || !o.geometry || !o.visible) return;
            var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
            var horiz = Math.max(sz.x, sz.z);
            if (sz.y < 4.0 && horiz > 6 && bb.max.y > 0.8 && bb.min.y < 3.6) {
              var cy2 = (bb.min.y + bb.max.y) / 2;
              if (1) lowflat.push({ o: o, s: 'y=' + cy2.toFixed(2) + ' h=' + sz.y.toFixed(2) + ' w=' + horiz.toFixed(1) + ' col=' + (o.material && o.material.color ? o.material.color.getHexString() : '-') + ' map=' + (o.material && o.material.map ? 'y' : 'n') });
            }
          });
          try {
            var RW = scene.children.filter(function (c) { return c.isMesh && c.material && c.material.map && c.geometry && c.geometry.attributes.position.count > 500 && Math.abs(new THREE.Box3().setFromObject(c).getSize(new THREE.Vector3()).y) < 1; });
            console.log('FLATROAD n=' + RW.length + ' :: ' + RW.map(function (c, i) { return i + ':v' + c.geometry.attributes.position.count + ' map=' + (c.material.map.uuid || '').slice(0, 6) + ' sameAs0=' + (c.material === RW[0].material); }).join(' | '));
            if (/[?&]matflat=1/.test(location.search)) {
              RW.forEach(function (c) { var m = c.material; m.map = null; m.normalMap = null; m.color.setHex(0x333333); m.needsUpdate = true; });
              console.log('MATFLAT applied to ' + RW.length);
            }
          } catch (eMF) { console.log('MATFLAT err ' + eMF.message); }
          try {
            var els = document.querySelectorAll('div,canvas,section,span');
            var hits = [];
            for (var q = 0; q < els.length; q++) {
              var el = els[q], cs = getComputedStyle(el);
              if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
              var r = el.getBoundingClientRect();
              if (r.height < window.innerHeight * 0.25) continue;
              hits.push((el.id || el.tagName) + ' ' + Math.round(r.top) + 'h' + Math.round(r.height) + ' bg=' + cs.backgroundColor + ' bgi=' + (cs.backgroundImage || 'none').slice(0, 40) + ' op=' + cs.opacity + ' mask=' + (cs.webkitMaskImage || cs.maskImage || 'none').slice(0, 30) + ' filt=' + cs.filter);
            }
            console.log('DOMHITS n=' + hits.length + ' :: ' + hits.join(' | '));
            var cv2 = document.querySelector('canvas');
            var ccs = getComputedStyle(cv2);
            console.log('CANVAS mask=' + (ccs.webkitMaskImage || ccs.maskImage || 'none').slice(0, 40) + ' filter=' + ccs.filter + ' bg=' + ccs.backgroundColor);
            if (/[?&]nomask=1/.test(location.search)) { cv2.style.webkitMaskImage = 'none'; cv2.style.maskImage = 'none'; cv2.style.filter = 'none'; console.log('NOMASK applied'); }
          } catch (eDm) { console.log('DOM err ' + eDm.message); }
          var camkids = [];
          camera.traverse(function (o) { if (o !== camera) { var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3()); camkids.push(o.type + ' sz=' + sz.x.toFixed(1) + 'x' + sz.y.toFixed(1) + 'x' + sz.z.toFixed(1) + ' col=' + (o.material && o.material.color ? o.material.color.getHexString() : '-')); } });
          console.log('CAMKIDS n=' + camkids.length + ' :: ' + camkids.join(' | '));
          console.log('RENDERINFO ' + JSON.stringify(renderer.info.render) + ' composer=' + (typeof composer) + ' rt=' + (typeof BLOOM));
          console.log('LOWFLAT n=' + lowflat.length + ' :: ' + lowflat.map(function (f) { return f.s; }).join(' | '));
          if (/[?&]nolow=1/.test(location.search)) { lowflat.forEach(function (f) { f.o.visible = false; }); console.log('LOWFLAT hidden ' + lowflat.length); }
        } catch (eCi) { console.log('CAMINSIDE err ' + eCi.message); }
        if (/[?&]noinst=1/.test(location.search)) {
          var ni = 0;
          scene.traverse(function (o) { if (o.isInstancedMesh && o.visible) { o.visible = false; ni++; } });
          console.log('NOINST hidden ' + ni);
        }
        if (/[?&]nopools=1/.test(location.search)) {
          try { POOLS.visible = false; console.log('POOLS hidden vis was=' + POOLS.visible + ' count=' + (POOLS.count || 0)); } catch (eP) { console.log('POOLS err ' + eP.message); }
        }
        if (/[?&]sweep=1/.test(location.search)) {
          var all = [];
          scene.traverse(function (o) { if (o.isMesh && o.geometry && o.visible) all.push(o); });
          var gl = renderer.getContext(), cv = renderer.domElement;
          var sx = Math.round(cv.width * (195 / 390)), sy = Math.round(cv.height * (844 - 600) / 844);
          var buf = new Uint8Array(4);
          function sample() { gl.readPixels(sx, sy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf); return buf[0] + buf[1] + buf[2]; }
          var base = null, i = 0;
          var iv = setInterval(function () {
            if (i === 0) { base = sample(); console.log('SWEEP base=' + base + ' px=' + sx + ',' + sy + ' n=' + all.length); }
            if (i >= all.length) { clearInterval(iv); console.log('SWEEP end'); return; }
            var o = all[i];
            o.visible = false;
            requestAnimationFrame(function () {
              var v = sample();
              if (v < base - 60) {
                var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
                console.log('SWEEP HIT i=' + i + ' ' + o.type + ' v=' + o.geometry.attributes.position.count + ' sz=' + sz.x.toFixed(1) + 'x' + sz.y.toFixed(1) + 'x' + sz.z.toFixed(1) + ' col=' + (o.material && o.material.color ? o.material.color.getHexString() : '-') + ' map=' + (o.material && o.material.map ? 'y' : 'n') + ' val=' + v);
              }
              if (v < base - 60) { o.visible = true; } else { o.visible = true; }
              i++;
            });
          }, 120);
        }
        if (/[?&]noroad=1/.test(location.search)) {
          ROAD.visible = false;
          console.log('NOROAD hidden col=' + (ROAD.material && ROAD.material.color ? ROAD.material.color.getHexString() : '-') + ' map=' + (ROAD.material && ROAD.material.map ? 'y' : 'n') + ' rep=' + (ROAD.material && ROAD.material.map ? ROAD.material.map.repeat.x.toFixed(2) + ',' + ROAD.material.map.repeat.y.toFixed(2) : '-'));
        }
        var hr = /[?&]hr=(\d+)-(\d+)/.exec(location.search);
        if (hr) {
          var a0 = +hr[1], b0 = +hr[2];
          var log = [];
          scene.children.forEach(function (c, i) {
            if (i >= a0 && i <= b0) { c.visible = false; log.push(i + ':' + c.type); }
          });
          console.log('HIDRANGE ' + log.join(','));
          scene.children.slice(5, 13).forEach(function (c, i) {
            var bb = new THREE.Box3().setFromObject(c), sz = bb.getSize(new THREE.Vector3());
            console.log('CH ' + (i + 5) + ' ' + c.type + ' v=' + (c.geometry ? c.geometry.attributes.position.count : 0) + ' sz=' + sz.x.toFixed(1) + 'x' + sz.y.toFixed(1) + 'x' + sz.z.toFixed(1) + ' y=' + ((bb.min.y + bb.max.y) / 2).toFixed(2) + ' col=' + (c.material && c.material.color ? c.material.color.getHexString() : '-') + ' map=' + (c.material && c.material.map ? 'y' : 'n') + ' vis=' + c.visible);
          });
        }
        if (/[?&]hidall=1/.test(location.search)) {
          scene.children.forEach(function (c) { if (c.isMesh || c.isGroup || c.isSprite) c.visible = false; });
          console.log('HIDALL done');
        }
        console.log('NODEPTH n=' + nd.length + ' :: ' + nd.slice(0, 8).join(' | '));
        console.log('FLATS n=' + flats.length + ' :: ' + flats.map(function (f) { return f.s; }).join(' | '));
        if (/[?&]flats=1/.test(location.search)) {
          var hid = 0;
          flats.forEach(function (f) { f.o.visible = false; hid++; });
          console.log('FLATS hidden ' + hid);
        }
        if (/[?&]sinkwater=1/.test(location.search)) {
          cand.forEach(function (o) { o.position.y -= 6; });
          console.log('WATER sunk ' + cand.length);
        }
      } catch (eTr) { console.log('WATER err ' + eTr.message); }
    }, 3200);
    if (/[?&]paintroad=1/.test(location.search)) { ROAD.material = new THREE.MeshBasicMaterial({ color: 0x00ff00 }); console.log('ROAD green'); }
    if (/[?&]paintwalk=1/.test(location.search)) { WALKMESH.material = new THREE.MeshBasicMaterial({ color: 0x0000ff }); console.log('WALK blue'); }
    if (/[?&]notex=1/.test(location.search)) {
      try { ROAD.material.map = null; ROAD.material.needsUpdate = true; WALKMESH.material.map = null; WALKMESH.material.needsUpdate = true; console.log('NOTEX road+walk map removed'); } catch (eNT) {}
    }
    if (/[?&]noshadow=1/.test(location.search)) {
      renderer.shadowMap.enabled = false;
      scene.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; if (o.material) o.material.needsUpdate = true; } });
      console.log('SHADOW off hard');
    }
    if (/[?&]dashwire=1/.test(location.search)) { var dwm = new THREE.MeshBasicMaterial({ color: 0xff0000, wireframe: true }); dm.material = dwm; console.log('DASH wireframe'); }
    if (/[?&]paintdash=1/.test(location.search)) { dm.material = new THREE.MeshBasicMaterial({ color: 0xff0000 }); console.log('DASH painted red'); }
    if (/[?&]nodash=1/.test(location.search)) { dm.visible = false; console.log('DASH off'); }
    setTimeout(function () { console.log('DASHSKIP ' + (window.__skipDash || 0) + ' verts=' + (dv.length / 3)); }, 2500);

    // ground plate
    var gg = new THREE.PlaneGeometry(1400, 1400);
    gg.rotateX(-Math.PI / 2);
    var gTex = TEX_PAVE.clone();
    gTex.needsUpdate = true;
    gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping;
    gTex.repeat.set(180, 180);
    GROUND = new THREE.Mesh(gg, new THREE.MeshPhongMaterial({ color: 0x7c7870, map: gTex, shininess: 2, specular: 0x0c0f14 }));
    GROUND.position.set(168, -0.06, -110);
    GROUND.receiveShadow = true;
    if (/[?&]noground=1/.test(location.search)) GROUND.visible = false;
    if (/[?&]nobloom=1/.test(location.search)) {
      try { BLOOM.on = false; console.log('BLOOM off'); } catch (eBl) { console.log('BLOOM err ' + eBl.message); }
    }
    if (/[?&]dom=1/.test(location.search)) {
      setTimeout(function () {
        try {
          [[195, 560], [195, 700], [195, 500], [195, 460]].forEach(function (pt) {
            var el = document.elementFromPoint(pt[0], pt[1]);
            if (!el) { console.log('DOM ' + pt + ' none'); return; }
            var cs = getComputedStyle(el);
            console.log('DOM ' + pt.join(',') + ' <' + el.tagName + ' id=' + el.id + ' cls=' + el.className + '> bg=' + cs.backgroundColor + ' bgimg=' + cs.backgroundImage.slice(0, 60) + ' op=' + cs.opacity);
          });
        } catch (eD) { console.log('DOM err ' + eD.message); }
      }, 2600);
    }
    if (/[?&]fogtest=1/.test(location.search)) {
      try { if (scene.fog) { scene.fog.color.setHex(0xff00ff); console.log('FOGTEST magenta'); } } catch (eF) {}
    }
    if (/[?&]bg=1/.test(location.search)) {
      setTimeout(function () {
        try {
          var bg = scene.background;
          var bgc = bg && bg.isColor ? bg.getHexString() : (bg ? 'tex' : 'null');
          var fog = scene.fog;
          console.log('BG background=' + bgc + ' fog=' + (fog ? (fog.color ? fog.color.getHexString() : '?') + ' near=' + fog.near + ' far=' + fog.far : 'none') +
            ' clear=' + (renderer.getClearColor ? renderer.getClearColor(new THREE.Color()).getHexString() : '?'));
        } catch (eB) { console.log('BG err ' + eB.message); }
      }, 2000);
    }
    if (/[?&]children=1/.test(location.search)) {
      setTimeout(function () {
        try {
          var lines = [];
          scene.children.forEach(function (c, i) {
            if (i > 22) return;
            var bb = new THREE.Box3().setFromObject(c), sz = bb.getSize(new THREE.Vector3());
            var mat = (c.material && c.material.length ? c.material[0] : c.material) || {};
            var vv = (c.geometry && c.geometry.attributes && c.geometry.attributes.position) ? c.geometry.attributes.position.count : -1;
            lines.push(i + ' ' + c.type + ' v=' + vv + ' col=' + (mat.color ? mat.color.getHexString() : '-') +
              ' map=' + (mat.map ? 'y' : 'n') + ' tr=' + mat.transparent + ' op=' + mat.opacity +
              ' sz=' + sz.x.toFixed(0) + 'x' + sz.y.toFixed(1) + 'x' + sz.z.toFixed(0) + ' y=' + bb.min.y.toFixed(1));
          });
          console.log('CHILDREN | ' + lines.join(' | '));
        } catch (eCh) { console.log('CHILDREN err ' + eCh.message); }
      }, 2500);
    }
    if (/[?&]camkids=1/.test(location.search)) {
      setTimeout(function () {
        try {
          var cl = [];
          camera.children.forEach(function (c, i) {
            var bb = new THREE.Box3().setFromObject(c), sz = bb.getSize(new THREE.Vector3());
            cl.push(i + ' ' + c.type + ' sz=' + sz.x.toFixed(1) + 'x' + sz.y.toFixed(1) + 'x' + sz.z.toFixed(1) + ' op=' + (c.material ? c.material.opacity : '-'));
          });
          console.log('CAMKIDS n=' + camera.children.length + ' | ' + cl.join(' | '));
          if (/[?&]hidecam=1/.test(location.search)) {
            camera.children.forEach(function (c) { c.visible = false; });
            console.log('CAMKIDS hidden all');
          }
        } catch (eCK) { console.log('CAMKIDS err ' + eCK.message); }
      }, 2600);
    }
    if (/[?&]dump13=1/.test(location.search)) {
      setTimeout(function () {
        try {
          [12, 13, 14].forEach(function (i) {
            var o = scene.children[i];
            if (!o || !o.geometry) { console.log('D13 ' + i + ' no geom'); return; }
            var g = o.geometry, P = g.attributes.position, n = P ? P.count : 0;
            var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
            var pts = [];
            for (var k = 0; k < Math.min(n, 6); k++) pts.push(P.getX(k).toFixed(1) + ',' + P.getY(k).toFixed(2) + ',' + P.getZ(k).toFixed(1));
            var m = o.material;
            console.log('D13 ' + i + ' v=' + n + ' name=' + (o.name || '-') + ' sz=' + sz.x.toFixed(1) + 'x' + sz.y.toFixed(2) + 'x' + sz.z.toFixed(1) +
              ' mat=' + (m ? m.type + ' col=' + (m.color ? m.color.getHexString() : '-') + ' map=' + (m.map ? 'y' : 'n') + ' side=' + m.side + ' transparent=' + m.transparent + ' op=' + m.opacity : '-') +
              ' pts=' + pts.join(' ; '));
          });
        } catch (eD13) { console.log('D13 err ' + eD13.message); }
      }, 2600);
    }
    if (/[?&]els=1/.test(location.search)) {
      setTimeout(function () {
        try {
          var out = [];
          document.querySelectorAll('body *').forEach(function (el) {
            var r = el.getBoundingClientRect();
            if (r.height < 8 || r.width < 8) return;
            if (r.bottom < 520 || r.top > 844) return;
            var cs = getComputedStyle(el);
            var bg = cs.backgroundColor, bi = cs.backgroundImage;
            if (bg === 'rgba(0, 0, 0, 0)' && bi === 'none') return;
            out.push(el.tagName + '#' + el.id + '.' + (el.className || '') + ' [' + Math.round(r.top) + '-' + Math.round(r.bottom) + '] bg=' + bg + ' bi=' + bi.slice(0, 50) + ' op=' + cs.opacity);
          });
          console.log('ELS ' + out.length + ' :: ' + out.join(' || '));
        } catch (eE) { console.log('ELS err ' + eE.message); }
      }, 2600);
    }
    if (/[?&]paint=1/.test(location.search)) {
      setTimeout(function () {
        try {
          var cols = { 13: 0xff0000, 14: 0x0000ff, 12: 0x00ff00, 10: 0xffff00, 11: 0xff00ff };
          Object.keys(cols).forEach(function (k) {
            var o = scene.children[+k];
            if (o && o.material) { o.material = new THREE.MeshBasicMaterial({ color: cols[k] }); console.log('PAINT ' + k + ' ok'); }
          });
        } catch (eP) { console.log('PAINT err ' + eP.message); }
      }, 2600);
    }
    if (/[?&]band=1/.test(location.search)) {
      setTimeout(function () {
        try {
          var rc = new THREE.Raycaster();
          rc.setFromCamera(new THREE.Vector2(0.0, -0.75), camera);
          var hits = rc.intersectObjects(scene.children, true);
          if (!hits.length) { console.log('BAND nohit'); return; }
          var h = hits[0], o = h.object;
          var list = [];
          for (var hi = 0; hi < Math.min(hits.length, 6); hi++) {
            var ob = hits[hi].object, mm2 = ob.material;
            list.push(hits[hi].distance.toFixed(2) + 'm ' + ob.type + ' mat=' + (mm2 ? mm2.type : '-') + ' tr=' + (mm2 ? mm2.transparent : '-') + ' op=' + (mm2 ? mm2.opacity : '-') + ' col=' + (mm2 && mm2.color ? mm2.color.getHexString() : '-'));
          }
          console.log('HITS ' + list.join(' || '));
          var g = o.geometry, P = g.attributes.position, U = g.attributes.uv;
          var umin = 9e9, umax = -9e9, vmin = 9e9, vmax = -9e9;
          if (U) for (var i = 0; i < U.count; i++) { var u = U.getX(i), v = U.getY(i); if (u < umin) umin = u; if (u > umax) umax = u; if (v < vmin) vmin = v; if (v > vmax) vmax = v; }
          var m = o.material;
          var src = (m && m.map && m.map.image) ? (m.map.image.src || m.map.image.width + 'x' + m.map.image.height) : 'none';
          if (src && src.length > 80) src = src.slice(0, 80);
          console.log('BAND dist=' + h.distance.toFixed(2) + ' v=' + P.count + ' idx=' + (g.index ? g.index.count : 0) +
            ' mat=' + (m ? m.type : '-') + ' col=' + (m && m.color ? m.color.getHexString() : '-') +
            ' map=' + src + ' uv=' + umin.toFixed(2) + '..' + umax.toFixed(2) + ' / ' + vmin.toFixed(2) + '..' + vmax.toFixed(2) +
            ' sz=' + new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).toArray().map(function (x) { return x.toFixed(1); }).join('x') +
            ' sameAsRoad=' + (o === ROAD) + ' sameAsWalk=' + (o === WALKMESH));
        } catch (eB2) { console.log('BAND err ' + eB2.message); }
      }, 3200);
    }
    var HIDE = /[?&]hide=(\d+)/.exec(location.search);
    if (HIDE) {
      setTimeout(function () {
        try {
          var ix = parseInt(HIDE[1], 10);
          if (scene.children[ix]) { scene.children[ix].visible = false; console.log('HIDDEN ' + ix + ' ' + scene.children[ix].type); }
        } catch (eH) { console.log('HIDE err ' + eH.message); }
      }, 2500);
    }
    if (/[?&]ray=1/.test(location.search)) {
      setTimeout(function () {
        try {
          var rc = new THREE.Raycaster();
          var pts = [[0.5, -0.7], [0.5, -0.3], [0.2, -0.5], [0.5, 0.1]];
          pts.forEach(function (pt) {
            rc.setFromCamera(new THREE.Vector2(pt[0], pt[1]), camera);
            var hits = rc.intersectObjects(scene.children, true);
            var h = hits[0];
            if (!h) { console.log('RAY ' + pt + ' -> none'); return; }
            var o = h.object, chain = [], p = o;
            for (var d = 0; d < 4 && p; d++) { chain.push(p.type + (p.name ? '(' + p.name + ')' : '')); p = p.parent; }
            var bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
            var mat = o.material || {};
            var idx = scene.children.indexOf(o);
            var mimg = (o.material && o.material.map && o.material.map.image) ? (o.material.map.image.src || o.material.map.image.tagName || 'img?') : '-';
            if (typeof mimg === 'string' && mimg.length > 70) mimg = mimg.slice(0, 70);
            console.log('RAY idx=' + idx + ' mapSrc=' + mimg + ' verts=' + (o.geometry && o.geometry.attributes && o.geometry.attributes.position ? o.geometry.attributes.position.count : -1) + ' vc=' + (o.material && o.material.vertexColors));
            console.log('RAY ' + pt.join(',') + ' dist=' + h.distance.toFixed(1) + ' obj=' + chain.join('<') +
              ' geo=' + (o.geometry ? o.geometry.type : 'none') +
              ' size=' + sz.x.toFixed(1) + 'x' + sz.y.toFixed(1) + 'x' + sz.z.toFixed(1) +
              ' mat=' + (mat.type || '?') + ' op=' + mat.opacity + ' tr=' + mat.transparent +
              ' color=' + (mat.color ? mat.color.getHexString() : '-') + ' map=' + (mat.map ? 'yes' : 'no'));
          });
        } catch (eR) { console.log('RAY err ' + eR.message); }
      }, 2500);
    }
    if (/[?&]scenedump=1/.test(location.search)) {
      setTimeout(function () {
        try {
          var out = [];
          scene.children.forEach(function (c, i) {
            var bb = new THREE.Box3().setFromObject(c);
            var sz = bb.getSize(new THREE.Vector3());
            var big = Math.max(sz.x, sz.y, sz.z);
            if (big > 60 || !isFinite(big)) {
              out.push(i + ':' + (c.type || '?') + ' big=' + big.toFixed(0) + ' y=' + bb.min.y.toFixed(1) + '..' + bb.max.y.toFixed(1));
            }
          });
          console.log('SCENE children=' + scene.children.length + ' | ' + out.join(' | '));
        } catch (eSD) { console.log('SCENE err ' + eSD.message); }
      }, 2500);
    }
    scene.add(GROUND);
  }
  var ROAD, DASHES, GROUND;

  // ---------------- city props ----------------
  var BLD, WINS, PALMS, LAMPS, LAMP_GLOW, POOLS, REFL, SIGNS = [];
  var SHOPGLOW = [];
  var BLDM = [];
  var TUK, TUK_LIGHTS = [], CARS = [];

  var ADD_TO = null;
  function addInstanced(geo, mat, list, castShadow, receiveShadow) {
    var im = new THREE.InstancedMesh(geo, mat, list.length);
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), po = new THREE.Vector3();
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      po.set(it.x, it.y, it.z);
      q.setFromEuler(new THREE.Euler(0, it.ry || 0, 0));
      sc.set(it.sx, it.sy, it.sz);
      m.compose(po, q, sc);
      im.setMatrixAt(i, m);
      if (it.c !== undefined) { _c.set(it.c); im.setColorAt(i, _c); }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = !!castShadow;
    im.receiveShadow = !!receiveShadow;
    (ADD_TO || scene).add(im);
    return im;
  }

  var PARK_PAINT = [0xd8d8dc, 0x2c3e50, 0xb03a2e, 0x3f6b8a, 0xe6e6e2, 0x7d5a3c,
                    0xffffff, 0x1e4d3a, 0x9b2f2f, 0x2b2b30, 0x3c6e9e, 0x6b3f7a,
                    0xc46a2a, 0x7d8a6a, 0xa8b0b6, 0xefe9d8];
  var BLD_COLS = [0xa9513c, 0x9c4a3a, 0xb2604a, 0x8f4133, 0xc9b48c, 0xd6c4a0, 0xc2ad84, 0xbb9d76, 0xd8c9a8, 0xa8614a,
    0x9d4c3c, 0xb8664c, 0xa5553f, 0xc6ab80, 0xd4c19b, 0x94402f];
  var SHOP_COLS = [0x1d3f4f, 0x5c1f24, 0x24303f, 0x3a2a1c, 0x1f3b2c, 0x40263f, 0x2b2f36];
  var SIGN_COLS = [0xd94f3a, 0x2f8fd0, 0xe0a72a, 0x3a9e6a, 0x8e44ad, 0xd35400, 0x1f6f8b];
  var STALL_COLS = [0xc0392b, 0xe0a72a, 0x2d7a46, 0x1f6f8b, 0x8e44ad, 0xb9770e];
  var AWNING_COLS = [0xc0392b, 0x1f6f8b, 0x2d7a46, 0x8e44ad, 0xb9770e, 0x1a5276, 0xd35400];
  function shade(hex, f) {
    var r = ((hex >> 16) & 255) * f, g = ((hex >> 8) & 255) * f, b = (hex & 255) * f;
    return (Math.round(clamp(r, 0, 255)) << 16) | (Math.round(clamp(g, 0, 255)) << 8) | Math.round(clamp(b, 0, 255));
  }

  var CITY_GROUP = new THREE.Group();
  scene.add(CITY_GROUP);
  var CITY_BUILT = -1, CITY_READY = false;
  // ---- 27 محافظة: باراميترات لكل واحدة، نفس المحرك ----
  var GOV = (window.CITIES_DATA || []);
  var GOV_PLACES = (window.PLACES_DATA || {});
  function hx(c) { return typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c; }
  var CITY_DEF = GOV.map(function (v) {
    return { set: v.set, fLo: v.floors[0], fHi: v.floors[1], dens: v.density, wLo: v.width[0], wHi: v.width[1],
      tint: v.tint, props: v.props, palm: v.palm, sea: v.sea ? 1 : 0, land: v.land,
      cols: v.cols ? v.cols.map(hx) : null };
  });

  var MODELS = {}, MODEL_PLACE = {}, MODELS_READY = false;
  function b64buf(b64) { if (b64 && b64.byteLength) return b64.buffer ? b64.buffer : b64; var bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function mergeGroup(geos) {
    var pos = [], nor = [], uvs = [], cols = [], anyCol = false;
    for (var i = 0; i < geos.length; i++) {
      var g = geos[i];
      var pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ca = g.attributes.color;
      if (!pa) continue;
      if (ca) anyCol = true;
      for (var k = 0; k < pa.count; k++) {
        pos.push(pa.getX(k), pa.getY(k), pa.getZ(k));
        if (na) nor.push(na.getX(k), na.getY(k), na.getZ(k)); else nor.push(0, 1, 0);
        if (ua) uvs.push(ua.getX(k), ua.getY(k)); else uvs.push(0, 0);
        if (ca) cols.push(ca.getX(k), ca.getY(k), ca.getZ(k)); else cols.push(1, 1, 1);
      }
    }
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (anyCol) out.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    out.computeBoundingSphere();
    return out;
  }
  function loadModel(key, cb) {
    var fin = false;
    function done() { if (!fin) { fin = true; cb(); } }
    if (!window.GLB2 || !GLB2[key] || !THREE.GLTFLoader) { done(); return; }
    try {
      new THREE.GLTFLoader().parse(b64buf(GLB2[key]), '', function (g) {
        try {
          var root = g.scene; root.updateMatrixWorld(true);
          var groups = {}, order = [];
          root.traverse(function (o) {
            if (!o.isMesh || !o.geometry) return;
            var gm = o.geometry.clone(); gm.applyMatrix4(o.matrixWorld);
            if (gm.index) gm = gm.toNonIndexed();
            var mat = o.material;
            if (mat && !mat.isMaterial) mat = mat[0];
            var mkey = mat ? (mat.uuid + '|' + (mat.map ? 'm' : 'n') + '|' + (mat.color ? mat.color.getHexString() : 'x')) : 'x';
            if (mat && !LAMBERT_CACHE[mkey]) {
              var lm = new THREE.MeshLambertMaterial({
                color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
                map: mat.map || null,
                transparent: !!mat.transparent,
                alphaTest: mat.alphaTest || 0,
                side: mat.side,
                vertexColors: !!mat.vertexColors
              });
              if (lm.map && THREE.sRGBEncoding !== undefined) lm.map.encoding = THREE.sRGBEncoding;
              LAMBERT_CACHE[mkey] = lm;
            }
            mat = LAMBERT_CACHE[mkey] || mat;
            var id = mkey;
            if (!groups[id]) { groups[id] = { mat: mat, geos: [] }; order.push(id); }
            groups[id].geos.push(gm);
          });
          var parts = [], bb = new THREE.Box3();
          for (var i2 = 0; i2 < order.length; i2++) {
            var G = groups[order[i2]];
            var geo = mergeGroup(G.geos);
            if (geo.attributes.color && G.mat) { G.mat.vertexColors = true; G.mat.color.setHex(0xffffff); G.mat.needsUpdate = true; }
            geo.computeBoundingBox();
            if (geo.boundingBox) bb.union(geo.boundingBox);
            parts.push({ geo: geo, mat: G.mat });
          }
          var size = new THREE.Vector3(); bb.getSize(size);
          if (size.y > 0.001 && isFinite(size.y)) MODELS[key] = { parts: parts, size: size, minY: bb.min.y };
          else MODELS_ERR[key] = 'rej ' + size.x.toFixed(2) + ',' + size.y.toFixed(2) + ',' + size.z.toFixed(2) + ' parts:' + parts.length;
        } catch (e) { MODELS_ERR[key] = 'inner:' + e.message; }
        done();
      }, function (err) { MODELS_ERR[key] = 'err:' + (err && (err.message || err)); done(); });
    } catch (e) { MODELS_ERR[key] = 'outer:' + e.message; done(); }
  }
  var MODEL_KEYS = ['palm', 'stand', 'car2'];
  var LAMBERT_CACHE = {}, MODELS_ERR = {};
  function loadModels(cb) {
    var n = MODEL_KEYS.length, done = 0, fired = false;
    function fire() { if (!fired) { fired = true; MODELS_READY = true; cb(); } }
    setTimeout(fire, 8000);
    function one() { if (++done >= n) fire(); }
    for (var i = 0; i < n; i++) loadModel(MODEL_KEYS[i], one);
  }
  function placeModel(key, x, y, z, ry, targetH, targetW, targetD, col) {
    var M = MODELS[key];
    if (!M) { for (var ai = 0; ai < MODEL_KEYS.length; ai++) { if (MODELS[MODEL_KEYS[ai]]) { key = MODEL_KEYS[ai]; M = MODELS[key]; break; } } }
    if (!M) return;
    var ky = targetH / M.size.y;
    var kx = targetW ? targetW / M.size.x : ky;
    var kz = targetD ? targetD / M.size.z : ky;
    if (targetW) kx = Math.min(Math.max(kx, ky * 0.5), ky * 1.2, targetW / M.size.x);
    if (targetD) kz = Math.min(Math.max(kz, ky * 0.5), ky * 1.2, targetD / M.size.z);
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
    var m4 = new THREE.Matrix4().compose(new THREE.Vector3(x, y - M.minY * ky, z), q, new THREE.Vector3(kx, ky, kz));
    (MODEL_PLACE[key] = MODEL_PLACE[key] || []).push({ m: m4, c: col });
    return [M.size.x * kx, M.size.z * kz];
  }
  function flushModels() {
    for (var key in MODEL_PLACE) {
      var M = MODELS[key], list = MODEL_PLACE[key];
      if (!M || !list.length) continue;
      for (var p = 0; p < M.parts.length; p++) {
        var im = new THREE.InstancedMesh(M.parts[p].geo, M.parts[p].mat, list.length);
        var anyC = false;
        for (var i = 0; i < list.length; i++) {
          var ent = list[i];
          im.setMatrixAt(i, ent.m || ent);
          if (ent && ent.c !== undefined && ent.c !== null) {
            anyC = true;
            im.setColorAt(i, new THREE.Color(ent.c));
          }
        }
        if (anyC && im.instanceColor) im.instanceColor.needsUpdate = true;
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
        (ADD_TO || scene).add(im);
      }
    }
    MODEL_PLACE = {};
  }

  function zzlog(t) { try { var d = document.getElementById('zz'); if (!d) { d = document.createElement('div'); d.id = 'zz'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#000;color:#0f0;font:11px monospace;padding:2px;max-width:390px;white-space:pre-wrap'; document.body.appendChild(d); } d.textContent = t; } catch (e) {} }
  function buildCity(cid) {
    cid = cid | 0;
    BLDM.length = 0;
    var CD = CITY_DEF[cid] || CITY_DEF[0];
    if (typeof CO !== 'undefined' && CO.i > 0 && typeof CO_DEF !== 'undefined' && CO_DEF[CO.i]) {
      var ov = CO_DEF[CO.i], cdd = {};
      for (var kk in CD) cdd[kk] = CD[kk];
      for (var kk2 in ov) cdd[kk2] = ov[kk2];
      CD = cdd;
    }
    while (CITY_GROUP.children.length) { var _c0 = CITY_GROUP.children.pop(); if (_c0.geometry) _c0.geometry.dispose(); }
    ADD_TO = CITY_GROUP;
    var half = CFG.roadW / 2;
    var walkEdge = half + CFG.kerbW + CFG.walkW;
    var blds = [], wins = [], roofs = [], shops = [], fronts = [], stalls = [], bals = [], acs = [], parked = [], wires = [], plinths = [], kerbs = [], SF = [], recesses = [];
    var rails = [], sills = [], tanks = [], dishes = [], roofRooms = [], cols = [], laundry = [], signs = [], grime = [], paras = [], frames = [], shutters = [];
    var step = 3;
    for (var i = 0; i < NS; i += step) {
      var S = SAMP[i];
      var sHere = (i / NS) * trackLen;
      for (var side = -1; side <= 1; side += 2) {
        if (CD.sea && side === -1 && sHere > 8 && sHere < 245) continue;
        if (CD.land && side === 1 && sHere > CD.land[0] && sHere < CD.land[1]) continue;
        if (Math.random() < CD.dens * 0.55) continue;
        var off = side * (walkEdge + CD.set);
        var w = rnd(CD.wLo * 0.78, CD.wHi * 1.42), d = rnd(8, 18);
        var floors = CD.fLo + Math.floor(Math.random() * (CD.fHi - CD.fLo + 1));
        if (Math.random() < 0.22) floors += 3 + Math.floor(Math.random() * 6);
        if (Math.random() < 0.16) floors = Math.max(2, floors - 2 - Math.floor(Math.random() * 3));
        var h = floors * 3.0 + 0.35;
        var px = S.p.x + S.n.x * off + S.n.x * (w / 2);
        var pz = S.p.z + S.n.z * off + S.n.z * (w / 2);
        var ry = Math.atan2(S.t.x, S.t.z);
        var clash = false;
        for (var cc = 0; cc < NS; cc += 2) {
          var dx2 = SAMP[cc].p.x - px, dz2 = SAMP[cc].p.z - pz;
          if (dx2 * dx2 + dz2 * dz2 < 145) { clash = true; break; }
        }
        if (clash) continue;
        var nx2 = -S.n.x * side, nz2 = -S.n.z * side;
        var mk = Math.random();
        var PAINT = [0xffffff, 0xf6efe2, 0xefe4d0, 0xe3d6c0, 0xd9cfc4, 0xe8d2c2, 0xd6dee6, 0xe9dcc8, 0xcbbfa8, 0xf2e8d8,
          0xc98a6a, 0xb8795a, 0xc8d6de, 0xa8b8c2, 0xd8c3a0, 0xb08a6a, 0xe0b89a, 0x9fa8ae, 0xd9a98c, 0xbfc8b8];
        var bcol = pal.night ? 0x5c6272
          : (CD.cols ? pick(CD.cols)
            : (Math.random() < 0.16 ? shade(0xffffff, Math.min(1.1, rnd(0.92, 1.06) * CD.tint))
              : shade(pick(PAINT), Math.min(1.12, rnd(0.76, 1.06) * CD.tint))));
        blds.push({ x: px, y: h / 2, z: pz, sx: w, sy: h, sz: d, ry: ry, c: bcol, nx: S.n.x * side, nz: S.n.z * side, side: side, w: w, h: h });
        if (Math.random() < 0.5) paras.push({ x: px, y: h + 0.55, z: pz, sx: w * 1.02, sy: 0.9, sz: d * 1.02, ry: ry, c: shade(bcol, 0.9) });
        plinths.push({ x: px, y: 0.55, z: pz, sx: w * 1.008, sy: 1.1, sz: d * 1.008, ry: ry, c: 0xe9e2d3 });
        roofs.push({ x: px, y: h + 0.35, z: pz, sx: w * 1.03, sy: 0.7, sz: d * 1.03, ry: ry, c: shade(bcol, 0.82) });
        var fx = px - S.n.x * side * (w / 2 + 0.14), fz = pz - S.n.z * side * (w / 2 + 0.14);
        if (Math.random() < 0.62) grime.push({ x: fx - S.n.x * side * 0.06, y: rnd(1.6, Math.max(2.0, h - 1.2)), z: fz - S.n.z * side * 0.06, w: w * rnd(0.45, 0.92), h: rnd(2.2, 5.0), ry: ry + Math.PI / 2, tx: Math.random() < 0.4 ? 1 : 0 });
        fronts.push({ x: fx, y: 1.35, z: fz, sx: 0.24, sy: 2.7, sz: w * 0.9, ry: ry, c: 0x24262b });
        if (window.SHOPIMG && window.SHOPIMG.length) SF.push({ x: fx - S.n.x * side * 0.19, y: 1.32, z: fz - S.n.z * side * 0.19, w: w * 0.88, h: 2.45, ry: ry + Math.PI / 2, tx: (SF.length * 7 + i) % window.SHOPIMG.length });
        if (Math.random() < 0.7) {
          fronts.push({ x: fx - S.n.x * side * 0.10, y: 3.22, z: fz - S.n.z * side * 0.10, sx: 0.30, sy: 1.20, sz: w * 0.92, ry: ry, c: 0x24262c });
          signs.push({ x: fx - S.n.x * side * 0.34, y: 3.24, z: fz - S.n.z * side * 0.34, w: w * 0.86, h: 1.02, ry: ry + Math.PI / 2, tx: (i * 3 + (side > 0 ? 1 : 0)) % 8 });
        }
        if (Math.random() < 0.6) {
          shops.push({
            x: px + nx2 * 0.42, y: 2.55, z: pz + nz2 * 0.42,
            sx: 0.86, sy: 0.12, sz: w * 0.82, ry: ry, c: pick(AWNING_COLS)
          });
          shops.push({
            x: px + nx2 * 0.84, y: 2.30, z: pz + nz2 * 0.84,
            sx: 0.10, sy: 0.42, sz: w * 0.82, ry: ry, c: pick(AWNING_COLS)
          });
        }
        var bstyle = Math.floor(Math.random() * 4);
        var nwin = bstyle === 1 ? 6 + (Math.random() < 0.5 ? 1 : 0)
                 : (bstyle === 2 ? 2 + (Math.random() < 0.4 ? 1 : 0)
                 : (bstyle === 3 ? 3 : 4 + (Math.random() < 0.5 ? 1 : 0)));
        for (var fl = 1; fl < floors; fl++) {
          var fy = fl * 3.0;
          for (var wi = 0; wi < nwin; wi++) {
            var frac = ((wi + 0.5) / nwin - 0.5) * 0.90;
            var wxp = px - S.n.x * side * (w / 2 + 0.05) - S.t.x * (frac * w);
            var wzp = pz - S.n.z * side * (w / 2 + 0.05) - S.t.z * (frac * w);
            var wd = bstyle === 2 ? Math.min(2.7, w * 0.32)
                   : (bstyle === 1 ? Math.min(0.92, w * 0.055) : Math.min(1.35, w * 0.075));
            wins.push({ x: wxp + nx2 * 0.02, y: fy + 1.55, z: wzp + nz2 * 0.02, sx: 0.10, sy: 1.34, sz: wd, ry: ry,
              c: Math.random() < 0.6 ? 0x1b2027 : (Math.random() < 0.5 ? 0x2e3843 : 0x3b4650) });
            frames.push({ x: wxp + nx2 * 0.10, y: fy + 1.55, z: wzp + nz2 * 0.10, sx: 0.14, sy: 1.66, sz: wd + 0.30, ry: ry, c: shade(bcol, 1.06) });
            if (Math.random() < 0.42) {
              shutters.push({ x: wxp + nx2 * 0.16 - S.t.x * (wd * 0.5 + 0.12), y: fy + 1.55, z: wzp + nz2 * 0.16 - S.t.z * (wd * 0.5 + 0.12), sx: 0.05, sy: 1.30, sz: wd * 0.42, ry: ry, c: pick([0x4a6b52, 0x6b5a3a, 0x3a4f6b, 0x8a7a5a]) });
            }
            sills.push({ x: wxp + nx2 * 0.10, y: fy + 0.76, z: wzp + nz2 * 0.10, sx: 0.28, sy: 0.07, sz: Math.min(1.9, w * 0.13), ry: ry, c: 0xcfc6b6 });
            if (Math.random() < 0.34) acs.push({ x: wxp + nx2 * 0.26, y: fy + 0.30, z: wzp + nz2 * 0.26, sx: 0.52, sy: 0.44, sz: 0.62, ry: ry, c: 0xd7dbe0 });
          }
          sills.push({ x: px - S.n.x * side * (w / 2 + 0.06), y: fy, z: pz - S.n.z * side * (w / 2 + 0.06), sx: 0.16, sy: 0.10, sz: w * 0.99, ry: ry, c: shade(0xd7cfbf, rnd(0.86, 1.0)) });
          if (Math.random() < (bstyle === 3 ? 0.35 : 0.9)) {
            var bw = Math.min(bstyle === 2 ? 4.6 : 3.6, w * rnd(0.24, 0.34));
            var boff = (Math.random() - 0.5) * (w - bw) * 0.55;
            var bx = px + nx2 * 0.45 - S.t.x * boff;
            var bz = pz + nz2 * 0.45 - S.t.z * boff;
            recesses.push({ x: bx + nx2 * 0.03, y: fy + 1.32, z: bz + nz2 * 0.03, sx: 0.22, sy: 2.30, sz: bw * 0.98, ry: ry, c: 0x2b3038 });
            bals.push({ x: bx, y: fy + 0.04, z: bz, sx: 0.98, sy: 0.26, sz: bw, ry: ry, c: shade(0xdcd4c3, rnd(0.80, 1.02)) });
            bals.push({ x: bx - nx2 * 0.18, y: fy - 0.18, z: bz - nz2 * 0.18, sx: 0.62, sy: 0.30, sz: bw * 0.72, ry: ry, c: shade(0xcac2b2, rnd(0.78, 0.96)) });
            rails.push({ x: bx + nx2 * 0.42, y: fy + 0.50, z: bz + nz2 * 0.42, sx: 0.05, sy: 0.76, sz: bw, ry: ry, c: 0x24262b });
            rails.push({ x: bx + nx2 * 0.21 - S.t.x * (bw / 2), y: fy + 0.50, z: bz + nz2 * 0.21 - S.t.z * (bw / 2), sx: 0.44, sy: 0.76, sz: 0.05, ry: ry, c: 0x2a2c31 });
            rails.push({ x: bx + nx2 * 0.21 + S.t.x * (bw / 2), y: fy + 0.50, z: bz + nz2 * 0.21 + S.t.z * (bw / 2), sx: 0.44, sy: 0.76, sz: 0.05, ry: ry, c: 0x2a2c31 });
            if (Math.random() < 0.55) {
              var _ln = 2 + Math.floor(Math.random() * 2);
              for (var _li = 0; _li < _ln; _li++) {
                var _off = (_li - (_ln - 1) / 2) * bw * 0.30;
                laundry.push({
                  x: bx + nx2 * 0.40 + S.t.x * _off, y: fy + 0.26, z: bz + nz2 * 0.40 + S.t.z * _off,
                  sx: 0.03, sy: rnd(0.30, 0.52), sz: bw * rnd(0.16, 0.26), ry: ry,
                  c: pick([0xe8e2d2, 0x8fb3d9, 0xd98f8f, 0x9ed3a8, 0xe0c86a, 0xf2f2ea, 0xc94f4f, 0x4a7fc1, 0xe8b6c8])
                });
              }
            }
          }
        }
        var rn = 1 + Math.floor(Math.random() * 3);
        for (var ri = 0; ri < rn; ri++) {
          var rx = px + rnd(-w * 0.30, w * 0.30), rz = pz + rnd(-d * 0.30, d * 0.30);
          var kind = Math.random();
          if (kind < 0.44) tanks.push({ x: rx, y: h + 0.78, z: rz, sx: 0.60, sy: 1.15, sz: 0.60, ry: 0, c: pick([0x2b2f36, 0x1f3a4d, 0x3a3d42]) });
          else if (kind < 0.74) dishes.push({ x: rx, y: h + 0.62, z: rz, sx: 0.52, sy: 0.05, sz: 0.52, ry: rnd(0, 3), c: 0xcfd2d6 });
          else roofRooms.push({ x: rx, y: h + 0.95, z: rz, sx: 2.3, sy: 1.85, sz: 2.1, ry: ry, c: shade(bcol, 0.92) });
        }
        if (Math.random() < 0.38) {
          for (var ci = 0; ci < 4; ci++) {
            var cxs = (ci % 2 ? 1 : -1) * w * 0.30, czs = (ci < 2 ? 1 : -1) * d * 0.30;
            cols.push({ x: px + S.t.x * cxs + S.n.x * czs, y: h + 1.55, z: pz + S.t.z * cxs + S.n.z * czs, sx: 0.32, sy: 3.0, sz: 0.32, ry: ry, c: 0xb3ab9e });
          }
        }
      }
    }
    // yellow/black kerb stripes (reference style), one instanced mesh
    var khalf = CFG.roadW / 2 + CFG.kerbW * 0.5;
    for (var ki = 0; ki < NS; ki += 2) {
      var SK = SAMP[ki];
      var kry = Math.atan2(SK.t.x, SK.t.z);
      for (var ks = -1; ks <= 1; ks += 2) {
        kerbs.push({
          x: SK.p.x + SK.n.x * ks * khalf, y: 0.175, z: SK.p.z + SK.n.z * ks * khalf,
          sx: CFG.kerbW * 0.94, sy: 0.07, sz: 1.1, ry: kry,
          c: ((ki / 2) % 2) ? 0xf0c020 : 0x24262b
        });
      }
    }
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), kerbs, false, false);
    // manhole covers + oil stains so the asphalt is not one flat dark sheet
    var holes = [], oils = [];
    for (var mh = 0; mh < Math.floor(NS / 30); mh++) {
      var SMh = SAMP[Math.floor(Math.random() * NS)];
      var latM = rnd(-half * 0.6, half * 0.6);
      holes.push({ x: SMh.p.x + SMh.n.x * latM, y: 0.016, z: SMh.p.z + SMh.n.z * latM,
        sx: 0.70, sy: 0.035, sz: 0.70, ry: rnd(0, 3.14), c: 0x111216 });
      holes.push({ x: SMh.p.x + SMh.n.x * latM, y: 0.022, z: SMh.p.z + SMh.n.z * latM,
        sx: 0.54, sy: 0.030, sz: 0.54, ry: rnd(0, 3.14), c: 0x0b0c0f });
    }
    // potted greenery along the pavement edge (keeps the street from feeling bare)
    var pots = [];
    for (var vi = 3; vi < NS; vi += 11) {
      var SV = SAMP[vi];
      var vry = Math.atan2(SV.t.x, SV.t.z);
      for (var vs = -1; vs <= 1; vs += 2) {
        if (CD.sea && vs === -1 && (vi / NS) * trackLen < 245) continue;
        var voff = vs * (walkEdge - 0.75);
        pots.push({ x: SV.p.x + SV.n.x * voff, y: 0.42, z: SV.p.z + SV.n.z * voff,
          sx: 0.85, sy: 0.55, sz: 0.85, ry: vry, c: 0x6b4a2f });
        pots.push({ x: SV.p.x + SV.n.x * voff, y: 1.0, z: SV.p.z + SV.n.z * voff,
          sx: 0.92, sy: 0.60, sz: 0.92, ry: vry, c: 0x2f5a30 });
      }
    }
    // street-market props: produce crates, food carts, kiosks
    var crates = [], cartB = [], canop = [], kiosks = [], cwheels = [];
    for (var si2 = 5; si2 < NS; si2 += 8) {
      var SP = SAMP[si2];
      var sry = Math.atan2(SP.t.x, SP.t.z);
      for (var sd = -1; sd <= 1; sd += 2) {
        if (CD.sea && sd === -1 && (si2 / NS) * trackLen < 245) continue;
        if (Math.random() < 1 - 0.30 * CD.props) continue;
        var sx2 = SP.p.x + SP.n.x * sd * (walkEdge - 1.15);
        var sz2 = SP.p.z + SP.n.z * sd * (walkEdge - 1.15);
        var kind2 = Math.random();
        if (kind2 < 0.55) {
          var ncr = 3 + Math.floor(Math.random() * 4);
          for (var ci2 = 0; ci2 < ncr; ci2++) {
            crates.push({ x: sx2 + rnd(-0.7, 0.7), y: 0.20 + (ci2 % 2) * 0.40, z: sz2 + rnd(-0.7, 0.7),
              sx: 0.62, sy: 0.38, sz: 0.50, ry: sry + rnd(-0.35, 0.35), c: pick([0x8a6a3a, 0x9c7a45, 0x6d5230, 0xa8834e]) });
          }
        } else if (kind2 < 0.82) {
          var cry = sry + (Math.random() < 0.5 ? 0 : Math.PI / 2);
          cartB.push({ x: sx2, y: 0.78, z: sz2, sx: 1.05, sy: 0.55, sz: 1.9, ry: cry, c: pick([0xb03a2e, 0x1f6f8b, 0xd4a017, 0x2d7a46]) });
          cartB.push({ x: sx2, y: 1.12, z: sz2, sx: 1.12, sy: 0.10, sz: 1.98, ry: cry, c: 0xd9d3c4 });
          canop.push({ x: sx2, y: 2.05, z: sz2, sx: 2.0, sy: 0.10, sz: 2.0, ry: cry + 0.2, c: pick(AWNING_COLS) });
          cwheels.push({ x: sx2 + Math.cos(cry) * 0.6, y: 0.36, z: sz2 - Math.sin(cry) * 0.6, sx: 0.62, sy: 0.62, sz: 0.16, ry: cry, c: 0x17181c });
          cwheels.push({ x: sx2 - Math.cos(cry) * 0.6, y: 0.36, z: sz2 + Math.sin(cry) * 0.6, sx: 0.62, sy: 0.62, sz: 0.16, ry: cry, c: 0x17181c });
        } else {
          kiosks.push({ x: sx2, y: 1.05, z: sz2, sx: 1.9, sy: 2.1, sz: 1.7, ry: sry, c: pick([0x2d7a46, 0x1f6f8b, 0xb03a2e, 0xe0a72a]) });
          kiosks.push({ x: sx2, y: 2.24, z: sz2, sx: 2.1, sy: 0.30, sz: 1.9, ry: sry, c: 0xf0efe6 });
          kiosks.push({ x: sx2 + SP.n.x * sd * -0.9, y: 1.35, z: sz2 + SP.n.z * sd * -0.9, sx: 0.10, sy: 0.75, sz: 1.2, ry: sry, c: 0x1a2028 });
        }
      }
    }
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), crates, true, true);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), cartB, true, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), canop, false, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), cwheels, false, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), kiosks, true, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), pots, true, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), plinths, true, false);
    // buildings split into 4 facade-texture buckets (4 draw calls total)
    var NB = TEX_FACADE.length || 4, buckets = [];
    for (var bz = 0; bz < NB; bz++) buckets.push([]);
    for (var bi = 0; bi < blds.length; bi++) buckets[bi % NB].push(blds[bi]);
    function mergeBuildings(list, tex) {
      var pos = [], nor = [], uvs = [], cols = [];
      var base = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
      var bp = base.attributes.position.array, bn = base.attributes.normal.array, bu = base.attributes.uv.array;
      var m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), po = new THREE.Vector3(), e = new THREE.Euler();
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        po.set(it.x, it.y, it.z);
        q.setFromEuler(e.set(0, it.ry || 0, 0));
        sc.set(it.sx, it.sy, it.sz);
        m.compose(po, q, sc);
        var nm = new THREE.Matrix3().getNormalMatrix(m);
        _c.set(it.c === undefined ? 0xffffff : it.c);
        var ru = Math.floor(Math.random() * 3) * 0.34, rv = Math.random();
        var jf = 0.74 + Math.random() * 0.62;
        var su = Math.max(1, Math.round(it.sx / 3.6 * jf)), sv = Math.max(1, Math.round(it.sy / 3.0 * jf));
        for (var k = 0; k < bp.length; k += 3) {
          _v.set(bp[k], bp[k + 1], bp[k + 2]).applyMatrix4(m);
          pos.push(_v.x, _v.y, _v.z);
          _n.set(bn[k], bn[k + 1], bn[k + 2]).applyMatrix3(nm).normalize();
          nor.push(_n.x, _n.y, _n.z);
          cols.push(_c.r, _c.g, _c.b);
        }
        for (var u = 0; u < bu.length; u += 2) {
          uvs.push(bu[u] * su + ru, bu[u + 1] * sv + rv);
        }
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      g.computeBoundingSphere();
      var bm = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map: tex, color: 0xffffff, vertexColors: true, shininess: 5, specular: 0x0d1116 }));
      bm.receiveShadow = true;
      return bm;
    }
    for (var bk = 0; bk < NB; bk++) {
      var bmesh = mergeBuildings(buckets[bk], TEX_FACADE[bk]);
      (ADD_TO || scene).add(bmesh);
      BLDM.push(bmesh);
      if (bk === 0) BLD = bmesh;
    }

    // ---- big facade billboards (break up the repeated window grid) ----
    (function () {
      var BRANDS = [
        { t: 'وكالة الريان جولد بلس', bg: '#0d2a4a', fg: '#e8b93a' },
        { t: 'ريان مصر — توك توك', bg: '#123f2a', fg: '#f2d888' },
        { t: 'الريان جولد بلس', bg: '#3a1420', fg: '#e8c05a' },
        { t: 'توك توك مصر', bg: '#1b1b3a', fg: '#f0e0a0' }
      ];
      var mats = [];
      for (var m2 = 0; m2 < BRANDS.length; m2++) {
        var cv2 = document.createElement('canvas'); cv2.width = 512; cv2.height = 160;
        var x2 = cv2.getContext('2d');
        x2.fillStyle = BRANDS[m2].bg; x2.fillRect(0, 0, 512, 160);
        x2.strokeStyle = BRANDS[m2].fg; x2.lineWidth = 9; x2.strokeRect(9, 9, 494, 142);
        x2.fillStyle = BRANDS[m2].fg;
        x2.font = 'bold 58px Tahoma, Arial'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
        x2.fillText(BRANDS[m2].t, 256, 84);
        var tx2 = new THREE.CanvasTexture(cv2);
        if (THREE.sRGBEncoding !== undefined) tx2.encoding = THREE.sRGBEncoding;
        tx2.anisotropy = 4;
        mats.push(new THREE.MeshLambertMaterial({ map: tx2 }));
      }
      var pg = new THREE.PlaneGeometry(1, 1);
      var want = 8, placed2 = 0;
      var stride = Math.max(1, Math.floor(blds.length / (want + 2)));
      for (var b2 = stride; b2 < blds.length && placed2 < want; b2 += stride) {
        var it2 = blds[b2];
        if (!it2 || it2.h < 9) continue;
        var pw = Math.min(10, Math.max(5, it2.sx * 0.80));
        var ph = pw * 0.30;
        var my = Math.min(it2.h - 2.2 - ph / 2, Math.max(6.5, it2.h * 0.58));
        var mg = new THREE.Mesh(pg, mats[placed2 % mats.length]);
        mg.position.set(it2.x - it2.nx * (it2.sx * 0.5 + 0.30), my, it2.z - it2.nz * (it2.sx * 0.5 + 0.30));
        mg.rotation.y = Math.atan2(-it2.nx, -it2.nz);
        mg.scale.set(pw, ph, 1);
        (ADD_TO || scene).add(mg);
        // small frame behind so it reads as a real board
        var fr = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: 0x1b2028 }));
        fr.position.copy(mg.position);
        fr.position.x += it2.nx * 0.08; fr.position.z += it2.nz * 0.08;
        fr.rotation.y = mg.rotation.y;
        fr.scale.set(pw * 1.06, ph * 1.14, 1);
        (ADD_TO || scene).add(fr);
        placed2++;
      }
    })();
    var roofMesh = addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), roofs, true, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), bals, true, true);
    if (recesses.length) addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), recesses, false, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), rails, false, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), sills, false, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), roofRooms, true, true);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), cols, false, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), laundry, false, false);
    addInstanced(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), new THREE.MeshLambertMaterial({ color: 0xffffff }), tanks, true, false);
    addInstanced(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), new THREE.MeshLambertMaterial({ color: 0xffffff }), dishes, false, false);
    if (frames.length) addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), frames, false, true);
    if (shutters.length) addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), shutters, false, false);
    if (paras.length) addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), paras, true, true);
    if (grime.length) {
      var gv = [], gu = [], gn = [], gi = [], gvi = 0;
      for (var gq = 0; gq < grime.length; gq++) {
        var o6 = grime[gq], c6 = Math.cos(o6.ry), s6 = Math.sin(o6.ry);
        var gu0 = o6.tx * 0.5, gu1 = gu0 + 0.5;
        var hw6 = o6.w / 2, hh6 = o6.h / 2;
        var lx6 = [-hw6, hw6, hw6, -hw6], ly6 = [-hh6, -hh6, hh6, hh6], lu6 = [gu0, gu1, gu1, gu0], lv6 = [0, 0, 1, 1];
        for (var c6i = 0; c6i < 4; c6i++) {
          gv.push(o6.x + lx6[c6i] * c6, o6.y + ly6[c6i], o6.z - lx6[c6i] * s6);
          gn.push(s6, 0, c6);
          gu.push(lu6[c6i], lv6[c6i]);
        }
        gi.push(gvi, gvi + 1, gvi + 2, gvi, gvi + 2, gvi + 3);
        gvi += 4;
      }
      var ggeo = new THREE.BufferGeometry();
      ggeo.setAttribute('position', new THREE.Float32BufferAttribute(gv, 3));
      ggeo.setAttribute('normal', new THREE.Float32BufferAttribute(gn, 3));
      ggeo.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2));
      ggeo.setIndex(gi);
      var gm = new THREE.Mesh(ggeo, new THREE.MeshLambertMaterial({ map: TEX_GRIME, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.9 }));
      gm.renderOrder = 2;
      (ADD_TO || scene).add(gm);
    }
    // road repairs: darker patch quads so the asphalt never reads as a wallpaper
    (function () {
      var pv = [], pn = [], pi = [], pvi = 0;
      var nP = 46;
      for (var pq = 0; pq < nP; pq++) {
        var sQ = rnd(0, trackLen), latQ = rnd(-4.4, 4.4);
        var cQ = posAt(sQ, latQ), cQ2 = posAt(sQ + rnd(1.4, 3.6), latQ + rnd(-1.2, 1.2));
        var wQ = rnd(0.7, 2.2), hw2 = wQ / 2;
        var dxq = cQ2.pos.x - cQ.pos.x, dzq = cQ2.pos.z - cQ.pos.z;
        var lenQ = Math.sqrt(dxq * dxq + dzq * dzq) || 1;
        var uxq = dxq / lenQ, uzq = dzq / lenQ, vxq = -uzq, vzq = uxq;
        var yq = 0.025;
        pv.push(cQ.pos.x + vxq * hw2, yq, cQ.pos.z + vzq * hw2);
        pv.push(cQ.pos.x - vxq * hw2, yq, cQ.pos.z - vzq * hw2);
        pv.push(cQ2.pos.x - vxq * hw2, yq, cQ2.pos.z - vzq * hw2);
        pv.push(cQ2.pos.x + vxq * hw2, yq, cQ2.pos.z + vzq * hw2);
        for (var nq = 0; nq < 4; nq++) pn.push(0, 1, 0);
        pi.push(pvi, pvi + 1, pvi + 2, pvi, pvi + 2, pvi + 3);
        pvi += 4;
      }
      var pgeo = new THREE.BufferGeometry();
      pgeo.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
      pgeo.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3));
      pgeo.setIndex(pi);
      var pmat = new THREE.MeshLambertMaterial({ color: 0x3c3f46, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
      var pmesh = new THREE.Mesh(pgeo, pmat);
      pmesh.renderOrder = 1;
      (ADD_TO || scene).add(pmesh);
    })();
    // real photo shopfronts (one instanced mesh per photo)
    if (window.SHOPIMG && window.SHOPIMG.length && SF.length) {
      var pg = new THREE.PlaneGeometry(1, 1);
      var byTex = [];
      for (var t0 = 0; t0 < window.SHOPIMG.length; t0++) byTex.push([]);
      for (var si = 0; si < SF.length; si++) byTex[SF[si].tx].push(SF[si]);
      for (var t2 = 0; t2 < window.SHOPIMG.length; t2++) {
        var arr = byTex[t2]; if (!arr.length) continue;
        var tx2 = new THREE.Texture();
        if (THREE.sRGBEncoding !== undefined) tx2.encoding = THREE.sRGBEncoding;
        tx2.anisotropy = 4;
        (function (tx, src) { var im = new Image(); im.onload = function () { tx.image = im; tx.needsUpdate = true; }; im.src = src; })(tx2, window.SHOPIMG[t2]);
        var mt = new THREE.MeshLambertMaterial({ map: tx2, side: THREE.DoubleSide });
        var imesh = new THREE.InstancedMesh(pg, mt, arr.length);
        imesh.frustumCulled = false;
        var m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), p4 = new THREE.Vector3(), s4 = new THREE.Vector3();
        for (var k3 = 0; k3 < arr.length; k3++) {
          var o3 = arr[k3];
          e4.set(0, o3.ry, 0, 'YXZ'); q4.setFromEuler(e4);
          p4.set(o3.x, o3.y, o3.z); s4.set(o3.w, o3.h, 1);
          m4.compose(p4, q4, s4);
          imesh.setMatrixAt(k3, m4);
        }
        (ADD_TO || scene).add(imesh);
      }
    }
    if (signs.length) {
      var sp2 = [], su = [], sn = [], sidx = [], sv = 0;
      for (var sg = 0; sg < signs.length; sg++) {
        var o5 = signs[sg], cr = Math.cos(o5.ry), sr = Math.sin(o5.ry);
        var col5 = o5.tx % 4, row5 = Math.floor(o5.tx / 4);
        var u0 = col5 / 4, u1 = (col5 + 1) / 4, v1 = 1 - row5 / 2, v0 = 1 - (row5 + 1) / 2;
        var hw = o5.w / 2, hh = o5.h / 2;
        var lx = [-hw, hw, hw, -hw], ly = [-hh, -hh, hh, hh], lu = [u0, u1, u1, u0], lv = [v0, v0, v1, v1];
        for (var c5 = 0; c5 < 4; c5++) {
          sp2.push(o5.x + lx[c5] * cr, o5.y + ly[c5], o5.z - lx[c5] * sr);
          sn.push(sr, 0, cr);
          su.push(lu[c5], lv[c5]);
        }
        sidx.push(sv, sv + 1, sv + 2, sv, sv + 2, sv + 3);
        sv += 4;
      }
      var sgeo = new THREE.BufferGeometry();
      sgeo.setAttribute('position', new THREE.Float32BufferAttribute(sp2, 3));
      sgeo.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
      sgeo.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
      sgeo.setIndex(sidx);
      var smesh = new THREE.Mesh(sgeo, new THREE.MeshLambertMaterial({ map: TEX_SIGNS, side: THREE.DoubleSide }));
      (ADD_TO || scene).add(smesh);
    }

    // ---------------- street life: carts, café sets, vendors ----------------
    (function () {
      var FUUL = mergeParts([
        { g: BOX, p: [0, 0.95, 0], s: [1.7, 1.0, 0.95], c: 0x8a6b3a },
        { g: BOX, p: [0, 1.48, 0], s: [1.82, 0.09, 1.02], c: 0xc9a86a },
        { g: CYL, p: [0.1, 1.74, 0.08], s: [0.42, 0.44, 0.42], c: 0xb87333 },
        { g: CYL, p: [0.1, 1.99, 0.08], s: [0.45, 0.07, 0.45], c: 0xd8ae62 },
        { g: CYL, p: [-0.5, 1.68, -0.18], s: [0.2, 0.34, 0.2], c: 0xa8a8a8 },
        { g: CYL, p: [-0.62, 0.4, 0.56], s: [0.42, 0.10, 0.42], r: [1.5708, 0, 0], c: 0x2a2a30 },
        { g: CYL, p: [-0.62, 0.4, -0.56], s: [0.42, 0.10, 0.42], r: [1.5708, 0, 0], c: 0x2a2a30 },
        { g: CYL, p: [0.78, 2.15, 0], s: [0.05, 2.5, 0.05], c: 0x9a9a9a },
        { g: CONE, p: [0.78, 3.42, 0], s: [2.0, 0.6, 2.0], c: 0xc0392b },
        { g: BOX, p: [1.0, 1.05, 0.72], s: [0.5, 0.5, 0.5], c: 0xe0c86a }
      ]);
      var CARRO = mergeParts([
        { g: BOX, p: [0, 0.88, 0], s: [2.4, 0.16, 1.3], c: 0x8a6b3a },
        { g: BOX, p: [0, 1.12, 0.62], s: [2.4, 0.42, 0.06], c: 0x6b5230 },
        { g: BOX, p: [0, 1.12, -0.62], s: [2.4, 0.42, 0.06], c: 0x6b5230 },
        { g: CYL, p: [-0.2, 0.5, 0.72], s: [0.5, 0.12, 0.5], r: [1.5708, 0, 0], c: 0x3a2a1c },
        { g: CYL, p: [-0.2, 0.5, -0.72], s: [0.5, 0.12, 0.5], r: [1.5708, 0, 0], c: 0x3a2a1c },
        { g: BOX, p: [1.55, 1.02, 0.42], s: [1.1, 0.08, 0.08], c: 0x7a5c34 },
        { g: BOX, p: [1.55, 1.02, -0.42], s: [1.1, 0.08, 0.08], c: 0x7a5c34 },
        { g: BOX, p: [2.7, 1.02, 0], s: [1.25, 0.60, 0.50], c: 0x8d8579 },
        { g: BOX, p: [3.38, 1.28, 0], s: [0.34, 0.52, 0.28], c: 0x8d8579 },
        { g: BOX, p: [3.58, 1.52, 0], s: [0.42, 0.28, 0.24], c: 0x9a9285 },
        { g: BOX, p: [3.44, 1.78, 0.10], s: [0.07, 0.24, 0.07], c: 0x7a7266 },
        { g: BOX, p: [3.44, 1.78, -0.10], s: [0.07, 0.24, 0.07], c: 0x7a7266 },
        { g: BOX, p: [2.28, 0.4, 0.17], s: [0.11, 0.80, 0.11], c: 0x7a7266 },
        { g: BOX, p: [2.28, 0.4, -0.17], s: [0.11, 0.80, 0.11], c: 0x7a7266 },
        { g: BOX, p: [3.10, 0.4, 0.17], s: [0.11, 0.80, 0.11], c: 0x7a7266 },
        { g: BOX, p: [3.10, 0.4, -0.17], s: [0.11, 0.80, 0.11], c: 0x7a7266 },
        { g: BOX, p: [2.02, 1.10, 0], s: [0.06, 0.5, 0.06], c: 0x6b6358 },
        { g: BOX, p: [0.6, 1.28, 0.3], s: [0.6, 0.5, 0.5], c: 0x2d7a46 },
        { g: BOX, p: [0.6, 1.28, -0.3], s: [0.6, 0.5, 0.5], c: 0xd35400 }
      ]);
      var CAFE = mergeParts([
        { g: BOX, p: [0, 0.74, 0], s: [0.86, 0.06, 0.86], c: 0xded4c0 },
        { g: CYL, p: [0, 0.37, 0], s: [0.06, 0.74, 0.06], c: 0x8a8a90 },
        { g: BOX, p: [0.78, 0.45, 0.1], s: [0.44, 0.06, 0.44], c: 0x2f6f8c },
        { g: BOX, p: [0.98, 0.76, 0.1], s: [0.06, 0.62, 0.44], c: 0x2f6f8c },
        { g: BOX, p: [-0.78, 0.45, -0.1], s: [0.44, 0.06, 0.44], c: 0x2f6f8c },
        { g: BOX, p: [-0.98, 0.76, -0.1], s: [0.06, 0.62, 0.44], c: 0x2f6f8c },
        { g: CYL, p: [0.12, 0.82, 0.12], s: [0.05, 0.11, 0.05], c: 0xd8a53a },
        { g: CYL, p: [-0.12, 0.82, -0.14], s: [0.05, 0.11, 0.05], c: 0xd8a53a },
        { g: CYL, p: [0.3, 0.86, 0], s: [0.10, 0.30, 0.10], c: 0xb0b8c0 }
      ]);
      var VENDOR = mergeParts([
        { g: CYL, p: [0, 1.2, 0], s: [0.05, 2.4, 0.05], c: 0x9a9a9a },
        { g: CONE, p: [0, 2.55, 0], s: [1.9, 0.62, 1.9], c: 0xe0a72a },
        { g: BOX, p: [-0.55, 0.28, 0.3], s: [0.6, 0.55, 0.6], c: 0x8a6b3a },
        { g: BOX, p: [-0.55, 0.60, 0.3], s: [0.56, 0.12, 0.56], c: 0x2d7a46 },
        { g: BOX, p: [0.05, 0.24, 0.55], s: [0.6, 0.48, 0.6], c: 0x8a6b3a },
        { g: BOX, p: [0.05, 0.52, 0.55], s: [0.56, 0.12, 0.56], c: 0xd35400 },
        { g: BOX, p: [0.6, 0.22, -0.1], s: [0.44, 0.44, 0.44], c: 0x6b5230 }
      ]);
      var kinds = [FUUL, CARRO, CAFE, VENDOR];
      var busy = (CITY === 0 || CITY === 1 || CITY === 2) ? 1.9 : (GOV[CITY] && GOV[CITY].props > 0.8 ? 1.35 : 1.0);
      for (var kk = 0; kk < 4; kk++) {
        var list = [], n = Math.round((kk === 2 ? 6 : 5) * busy);
        for (var q2 = 0; q2 < n; q2++) {
          var sHere = (q2 * (trackLen / n)) + rnd(0, trackLen / n * 0.5);
          var sideL = (q2 % 2 === 0) ? 1 : -1;
          if (CD.sea && sideL === -1 && sHere < 245) sideL = 1;
          var pt = posAt(sHere, sideL * (walkEdge - 1.25));
          list.push({ x: pt.pos.x, y: 0.24, z: pt.pos.z, sx: 1, sy: 1, sz: 1, ry: Math.atan2(pt.tan.x, pt.tan.z) + (sideL > 0 ? 0 : Math.PI) });
        }
        if (list.length) addInstanced(kinds[kk], vcMat(), list, true, false);
      }
    })();
    var shopMesh = addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), shops, false, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), acs, true, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), bals, true, false);
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), fronts, false, false);
    // pavement stalls: real stand models only, never flat coloured boxes
    for (var st = 0; st < 46; st++) {
      var stIdx = Math.floor(Math.random() * NS);
      var Sst = SAMP[stIdx];
      var sd = Math.random() < 0.5 ? -1 : 1;
      if (CD.sea && sd === -1 && (stIdx / NS) * trackLen < 245) continue;
      var so = sd * (walkEdge - 1.1);
      var sx2 = Sst.p.x + Sst.n.x * so, sz2 = Sst.p.z + Sst.n.z * so;
      var sry = Math.atan2(Sst.t.x, Sst.t.z);
      if (MODELS_READY) placeModel('stand', sx2, 0.24, sz2, sry, 2.3, 2.6, 2.2);
      else STALL_SPOTS.push([sx2, sz2, sry]);
    }
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), stalls, true, false);
    WINS = addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), wins, false, false);
    WINS.visible = false;

    // palms
    var palmParts = [];
    for (var tr = 0; tr < 9; tr++) {
      var ty = 0.25 + tr * 0.86;
      var lean = 0.028 * tr * tr;
      palmParts.push({ g: CYL, p: [lean, ty, 0], s: [0.34 - tr * 0.017, 0.92, 0.34 - tr * 0.017],
        c: tr % 2 ? 0x6b5136 : 0x7d6244 });
      palmParts.push({ g: CYL, p: [lean, ty + 0.44, 0], s: [0.38 - tr * 0.018, 0.10, 0.38 - tr * 0.018],
        c: tr % 2 ? 0x5d462e : 0x6f5539 });
    }
    var frondCols = [0x1f5c2a, 0x256b30, 0x2f7a38, 0x1a4f24, 0x2b6f33, 0x357f3e];
    for (var fp = 0; fp < 12; fp++) {
      var ang = fp * (Math.PI * 2 / 12) + 0.2;
      var up = 0.55 - (fp % 4) * 0.16;
      for (var sg = 0; sg < 4; sg++) {
        var rr = 0.30 + sg * 0.72 + (fp % 3) * 0.08;
        var fy = 7.55 + up * (0.55 - sg * 0.30) - sg * sg * 0.16;
        palmParts.push({
          g: BOX,
          p: [0.24 + Math.cos(ang) * rr, fy, Math.sin(ang) * rr],
          s: [0.95 - sg * 0.13, 0.11 - sg * 0.015, 0.44 - sg * 0.075],
          r: [0, -ang, up - sg * 0.34],
          c: frondCols[(fp + sg) % frondCols.length]
        });
      }
    }
    palmParts.push({ g: SPH, p: [0.24, 7.42, 0], s: [0.60, 0.50, 0.60], c: 0x4a6b32 });
    var palmGeo = mergeParts(palmParts);
    var palms = [];
    var pstep = Math.max(4, Math.round(9 / (CD.palm || 1)));
    for (var j = 6; CD.palm !== 0 && j < NS; j += pstep) {
      var S2 = SAMP[j];
      var side2 = (j % 18 === 6) ? -1 : 1;
      var sP = (j / NS) * trackLen;
      if (CD.sea && side2 === -1 && sP < 215) continue;
      if (CD.land && side2 === 1 && sP > CD.land[0] - 8 && sP < CD.land[1]) continue;
      var off2 = side2 * (walkEdge + rnd(0.5, 1.6));
      if (MODELS_READY && MODELS.palm) {
        placeModel('palm', S2.p.x + S2.n.x * off2, 0.24, S2.p.z + S2.n.z * off2, rnd(0, 6.28), rnd(6.0, 9.0), 5.0, 5.0);
      } else palms.push({
        x: S2.p.x + S2.n.x * off2, y: 0.24, z: S2.p.z + S2.n.z * off2,
        sx: rnd(0.95, 1.3), sy: rnd(0.95, 1.35), sz: rnd(0.95, 1.3), ry: rnd(0, 6.28)
      });
    }
    PALMS = addInstanced(palmGeo, vcMat(), palms, true, false);

    // street lamps
    var poleGeo = mergeParts([
      { g: CYL, p: [0, 3.2, 0], s: [0.11, 6.4, 0.11], c: 0x6a6f7a },
      { g: BOX, p: [0.55, 6.3, 0], s: [1.2, 0.12, 0.12], c: 0x6a6f7a },
      { g: BOX, p: [1.1, 6.2, 0], s: [0.5, 0.18, 0.32], c: 0xffe6a8 }
    ]);
    var lamps = [], glows = [], pools = [], streaks = [];
    for (var k = 12; k < NS; k += 24) {
      var S3 = SAMP[k];
      var side3 = (k % 48 === 12) ? -1 : 1;
      if (CD.sea && side3 === -1 && (k / NS) * trackLen < 245) continue;
      var off3 = side3 * (half + CFG.kerbW + 0.7);
      var lx = S3.p.x + S3.n.x * off3, lz = S3.p.z + S3.n.z * off3;
      var ry3 = Math.atan2(S3.t.x, S3.t.z) + (side3 > 0 ? Math.PI : 0);
      lamps.push({ x: lx, y: 0.24, z: lz, sx: 1, sy: 1, sz: 1, ry: ry3 });
      glows.push({ x: lx + S3.n.x * -side3 * 1.1, y: 6.4, z: lz + S3.n.z * -side3 * 1.1, sx: 5.5, sy: 5.5, sz: 5.5, ry: 0 });
      pools.push({ x: lx + S3.n.x * -side3 * 2.4, y: 0.03, z: lz + S3.n.z * -side3 * 2.4, sx: 21, sy: 21, sz: 21, ry: 0 });
      streaks.push({ x: lx + S3.n.x * -side3 * 5.0, y: 0.035, z: lz + S3.n.z * -side3 * 5.0, sx: 2.8, sy: 13, sz: 1, ry: Math.atan2(S3.t.x, S3.t.z) });
    }
    LAMPS = addInstanced(poleGeo, vcMat(), lamps, true, false);
    var glowMat = new THREE.MeshBasicMaterial({ map: TEX_GLOW, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffbe63 });
    LAMP_GLOW = addInstanced(new THREE.PlaneGeometry(1, 1), glowMat, glows, false, false);
    LAMP_GLOW.visible = false;
    var poolMat = new THREE.MeshBasicMaterial({ map: TEX_GLOW, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffb659, opacity: 0.92 });
    var poolGeo = new THREE.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI / 2);
    POOLS = addInstanced(poolGeo, poolMat, pools, false, false);
    POOLS.visible = false;
    var reflMat = new THREE.MeshBasicMaterial({ map: TEX_GLOW, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffc27a, opacity: 0.32 });
    var reflGeo = new THREE.PlaneGeometry(1, 1); reflGeo.rotateX(-Math.PI / 2);
    REFL = addInstanced(reflGeo, reflMat, streaks, false, false);
    REFL.visible = false;

    // balconies on some buildings, parked cars along the kerb, overhead wires
    for (var bb = 0; bb < blds.length; bb++) {
      if (Math.random() > 0.55) continue;
      var B0 = blds[bb];
      if (B0.sx > 26 || B0.sz > 26) continue;
      var floors = Math.max(1, Math.floor((B0.sy - 3) / 3));
      for (var fl = 0; fl < floors; fl++) {
        var by = 3.2 + fl * 3.0;
        if (by > B0.sy - 1) break;
        bals.push({
          x: B0.x, y: by, z: B0.z,
          sx: B0.sx + 0.5, sy: 0.22, sz: B0.sz + 0.5, ry: B0.ry, c: 0xcfc7b8
        });
        bals.push({
          x: B0.x, y: by + 0.35, z: B0.z,
          sx: B0.sx + 0.44, sy: 0.55, sz: B0.sz + 0.44, ry: B0.ry, c: 0x8d8577
        });
      }
    }
    for (var pk2 = 0; pk2 < Math.round(46 * CD.props); pk2++) {
      var pkIdx = Math.floor(Math.random() * NS);
      var Sp = SAMP[pkIdx];
      var sd2 = Math.random() < 0.5 ? -1 : 1;
      if (CD.sea && sd2 === -1 && (pkIdx / NS) * trackLen < 245) continue;
      var off3 = sd2 * (half + CFG.kerbW + 1.35);
      var ccol = PARK_PAINT[(pk2 * 7) % PARK_PAINT.length];
      var pr = Math.atan2(Sp.t.x, Sp.t.z) + (Math.random() < 0.5 ? 0 : Math.PI);
      var px3 = Sp.p.x + Sp.n.x * off3, pz3 = Sp.p.z + Sp.n.z * off3;
      parked.push({ x: px3, y: 0.02, z: pz3, sx: 1, sy: 1, sz: 1, ry: pr, c: ccol });
    }
    var parkIm = addInstanced(carGeo(0), vcMat(), parked, true, false);
    window.__PARK = { im: parkIm, list: parked, hidden: [] };
    for (var wp = 0; wp < NS; wp += 26) {
      var Sw = SAMP[wp];
      for (var sideW = -1; sideW <= 1; sideW += 2) {
        if (CD.sea && sideW === -1 && (wp / NS) * trackLen < 245) continue;
        var ow = sideW * (half + CFG.kerbW + CFG.walkW - 0.6);
        wires.push({
          x: Sw.p.x + Sw.n.x * ow, y: 6.4, z: Sw.p.z + Sw.n.z * ow,
          sx: 0.045, sy: 0.045, sz: 26, ry: Math.atan2(Sw.t.x, Sw.t.z), c: 0x26262c
        });
      }
    }
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x26262c }), wires, false, false);

    // shop signs along the kerb
    var WORDS = ['بقالة', 'كشري', 'صيدلية', 'موبايلات', 'حلاق', 'فول وطعمية', 'ورشة', 'كافيه', 'عطارة', 'مخبز', 'جزار', 'ملبس',
                 'سوبر ماركت', 'كوافير', 'أقمشة', 'كهربا وأدوات', 'سمكرة ودوكو', 'عصير فريش', 'حلويات', 'فرن بلدي', 'صرافة',
                 'مكتبة', 'أحذية', 'بسكليت', 'ميكانيكا', 'دليفري', 'بطاطس', 'أدوات منزلية',
                 'فكهاني', 'خضار وفاكهة', 'لحوم بلدي', 'مشويات', 'ساندوتشات', 'آيس كريم', 'بلاستيك', 'أدوات صحية',
                 'زهور', 'مفاتيح', 'غيار زيت', 'كاوتش', 'موبايل صيانة', 'شحن رصيد', 'مكوجي', 'توك توك'];
    var COLS = ['#c0392b', '#1f6f8b', '#2d7a46', '#8e44ad', '#b9770e', '#1a5276',
                '#a3242b', '#0f6b5c', '#5a2d82', '#b3541e', '#1d3f7a', '#7a4b12'];
    var AW_COLS = [0xc0392b, 0x1f6f8b, 0x2d7a46, 0xb9770e, 0x8e44ad, 0x1a5276, 0xa3242b, 0x0f6b5c];
    var awnings = [], crates = [];
    var KERB_N = 26;
    for (var w2 = 0; w2 < KERB_N; w2++) {
      var idx = Math.floor((w2 + 0.5) * NS / KERB_N);
      var S4 = SAMP[idx];
      var side4 = (w2 % 2 === 0) ? -1 : 1;
      var off4 = side4 * (half + CFG.kerbW + 1.6);
      var tex = signTexture(pick(WORDS), pick(COLS), '#fff6e0');
      var mat = new THREE.MeshBasicMaterial({ map: tex });
      var sm = new THREE.Mesh(new THREE.PlaneGeometry(rnd(4.0, 5.2), rnd(1.45, 1.95)), mat);
      var sy4 = rnd(3.15, 3.65);
      sm.position.set(S4.p.x + S4.n.x * off4, sy4, S4.p.z + S4.n.z * off4);
      sm.rotation.y = Math.atan2(S4.t.x, S4.t.z) + (side4 > 0 ? -Math.PI / 2 : Math.PI / 2);
      sm.userData.kerbSign = 1;
      (ADD_TO || scene).add(sm);
      SIGNS.push(sm);
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, sy4 + 0.2, 6), new THREE.MeshLambertMaterial({ color: 0x5a5f6a }));
      post.position.set(sm.position.x, (sy4 + 0.2) / 2, sm.position.z);
      (ADD_TO || scene).add(post);
      // striped awning over the shop front + crates on the pavement
      var ax = S4.p.x + S4.n.x * (off4 - side4 * 0.85), az = S4.p.z + S4.n.z * (off4 - side4 * 0.85);
      awnings.push({ x: ax, y: sy4 + 0.86, z: az, sx: rnd(4.2, 5.4), sy: 0.14, sz: 1.7, ry: Math.atan2(S4.t.x, S4.t.z), c: pick(AW_COLS) });
      if (w2 % 2 === 0) {
        for (var cr = 0; cr < 2; cr++) {
          var cx = S4.p.x + S4.n.x * (off4 + side4 * rnd(0.3, 1.1)) + S4.t.x * rnd(-1.6, 1.6);
          var cz = S4.p.z + S4.n.z * (off4 + side4 * rnd(0.3, 1.1)) + S4.t.z * rnd(-1.6, 1.6);
          crates.push({ x: cx, y: 0.30 + cr * 0.34, z: cz, sx: rnd(0.55, 0.85), sy: 0.34, sz: rnd(0.45, 0.7), ry: rnd(0, 3.14), c: pick([0xb9814a, 0xa9713c, 0x2d7a46, 0x1f6f8b, 0xc9a227]) });
        }
      }
    }
    // smaller second row of shop boards: different sizes and heights so the kerb never repeats
    var SMALL_N = 20;
    for (var w3 = 0; w3 < SMALL_N; w3++) {
      var idx3 = Math.floor((w3 + 1) * NS / (SMALL_N + 1));
      var S5 = SAMP[idx3];
      var side5 = (w3 % 2 === 0) ? 1 : -1;
      var off5 = side5 * (half + CFG.kerbW + 1.15);
      var tex3 = signTexture(pick(WORDS), pick(COLS), '#fff6e0');
      var sm3 = new THREE.Mesh(new THREE.PlaneGeometry(rnd(2.0, 2.9), rnd(0.8, 1.1)), new THREE.MeshBasicMaterial({ map: tex3 }));
      var sy5 = rnd(2.45, 3.0);
      sm3.position.set(S5.p.x + S5.n.x * off5, sy5, S5.p.z + S5.n.z * off5);
      sm3.rotation.y = Math.atan2(S5.t.x, S5.t.z) + (side5 > 0 ? -Math.PI / 2 : Math.PI / 2);
      sm3.userData.kerbSign = 1;
      (ADD_TO || scene).add(sm3);
      SIGNS.push(sm3);
      var post3 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, sy5, 6), new THREE.MeshLambertMaterial({ color: 0x5a5f6a }));
      post3.position.set(sm3.position.x, sy5 / 2, sm3.position.z);
      (ADD_TO || scene).add(post3);
    }
    if (awnings.length) addInstanced(BOX, vcMat(), awnings, true, false);
    if (crates.length) addInstanced(BOX, vcMat(), crates, true, false);
    flushModels();
  }

  // ---------------- tuk-tuk model ----------------
  // ---- علامات الأماكن: كل مكان في المحافظة بياخد علامته على مسافة منه في الطريق ----
  function lmBuild(parts, type, sc, side, idx) {
    function at(q, lat) { return posAt(((q % trackLen) + trackLen) % trackLen, side * lat); }
    function add(g, q, lat, y, w, h, d, c, ry) { var pp = at(q, lat); parts.push({ g: g, p: [pp.pos.x, y, pp.pos.z], s: [w, h, d], r: [0, ry === undefined ? Math.atan2(pp.tan.x, pp.tan.z) : ry, 0], c: c }); }
    var t;
    if (type === 'temple') {
      for (t = 0; t < 6; t++) add(CYL, sc - 20 + t * 8, 13, 5.4, 2.2, 10.8, 2.2, 0xb99460);
      add(BOX, sc, 13, 11.6, 4.2, 1.6, 46, 0xcbab74);
      add(BOX, sc + 22, 14, 7.0, 9, 14, 9, 0xc8a86e);
      add(CONE, sc + 22, 14, 14.6, 10, 2.2, 10, 0xe0c88c);
      for (t = 0; t < 4; t++) add(CYL, sc - 26 + t * 18, 26, 3.0, 1.4, 6.0, 1.4, 0xc9a468);
    } else if (type === 'pyramid') {
      add(CONE, sc - 14, 46, 17, 34, 34, 34, 0xd9c191);
      add(CONE, sc + 30, 62, 11, 22, 22, 22, 0xd2b98a);
      add(BOX, sc - 40, 26, 3.2, 14, 6.4, 7, 0xc9b183);
    } else if (type === 'corniche') {
      for (t = 0; t < 10; t++) add(BOX, sc - 36 + t * 8, 9.4, 0.55, 0.3, 1.1, 8, 0xf0ece0);
      add(CYL, sc + 4, 22, 13, 7, 26, 7, 0xf2eee2);
      add(CYL, sc + 4, 22, 27, 9.4, 3, 9.4, 0xd8d2c4);
      add(CONE, sc + 4, 22, 32, 7, 4, 7, 0xc8c2b4);
    } else if (type === 'bridge') {
      var bang = Math.atan2(posAt(sc, 0).tan.x, posAt(sc, 0).tan.z) + Math.PI / 2;
      add(BOX, sc, 0, 6.70, 2.6, 0.30, 26, 0x8f897f, bang);
      for (t = -1; t <= 1; t += 2) {
        add(BOX, sc + t * 1.35, 0, 6.35, 0.30, 0.55, 26, 0x7d7770, bang);
        add(BOX, sc + t * 1.35, 0, 7.55, 0.16, 1.30, 26, 0xb4aea4, bang);
        add(BOX, sc, t * 11.6, 3.35, 1.3, 6.7, 1.3, 0x968f85);
        add(BOX, sc, t * 12.3, 7.55, 2.9, 1.30, 1.0, 0x968f85, bang);
      }
      for (t = 0; t < 7; t++) add(BOX, sc, -10.5 + t * 3.5, 6.9, 0.10, 0.9, 0.10, 0x6f6a63);
    } else if (type === 'port') {
      add(BOX, sc, 17, 3.4, 11, 6.8, 34, 0x2b4a66);
      add(BOX, sc, 17, 8.4, 8.5, 3.4, 13, 0xe8e4d8);
      for (t = 0; t < 4; t++) {
        var pp = at(sc - 20 + t * 14, 12.5);
        var cr = Math.atan2(pp.tan.x, pp.tan.z);
        parts.push({ p: [pp.pos.x, 11, pp.pos.z], s: [1.5, 22, 1.5], r: [0, cr, 0], c: 0xe0b838 });
        parts.push({ p: [pp.pos.x, 21.4, pp.pos.z], s: [1.1, 1.1, 19], r: [0, cr, 0], c: 0xe0b838 });
        parts.push({ p: [pp.pos.x, 4.6, pp.pos.z], s: [4.2, 9.2, 4.2], r: [0, cr, 0], c: 0x8a8478 });
      }
    } else if (type === 'resort') {
      for (t = 0; t < 4; t++) {
        add(BOX, sc - 22 + t * 15, 16, 2.6, 9, 5.2, 8, 0xf6f2e6);
        add(BOX, sc - 22 + t * 15, 16, 5.7, 10.2, 0.6, 9.2, 0xc8a468);
        add(BOX, sc - 22 + t * 15, 10, 0.3, 9.4, 0.3, 2.2, 0x1fb8cf);
      }
    } else if (type === 'rocks') {
      for (t = 0; t < 3; t++) add(CONE, sc - 20 + t * 22, 30 + t * 8, 8 - t * 2, 20 - t * 3, 16 - t * 3, 20 - t * 3, 0x6f5539);
      var NUB = [0x2f74c0, 0xe8b033, 0xd05f28, 0x2f9e8a, 0xf0e2c4];
      for (t = 0; t < 4; t++) {
        add(BOX, sc - 18 + t * 13, 11, 3.4, 7, 6.8, 7, NUB[t]);
        add(BOX, sc - 18 + t * 13, 11, 7.0, 7.8, 0.6, 7.8, 0xf2e8cf);
        add(SPH, sc - 18 + t * 13, 11, 7.2, 2.6, 2.2, 2.6, 0xf6efdc);
      }
    } else if (type === 'fields') {
      for (t = 0; t < 8; t++) add(BOX, sc - 30 + t * 9, 24 + (t % 3) * 8, 0.12, 9, 0.24, 18, t % 2 ? 0x3f7a34 : 0x4e8a3a);
      for (t = 0; t < 4; t++) {
        add(CYL, sc - 24 + t * 18, 15, 0.6, 0.35, 1.2, 0.35, 0x8a6b3a);
        add(BOX, sc - 24 + t * 18, 15, 1.35, 2.6, 0.9, 1.8, 0xb8a070);
      }
    } else if (type === 'dunes') {
      for (t = 0; t < 6; t++) add(CONE, sc - 30 + t * 12, 34 + (t % 2) * 14, 2.4, 30, 11 + t, 30, 0xe2cc9c);
    } else if (type === 'oasis') {
      add(BOX, sc, 26, 0.1, 26, 0.2, 22, 0x2a8fb0);
      for (t = 0; t < 8; t++) {
        add(CYL, sc - 24 + t * 7, 16 + (t % 2) * 5, 3.0, 0.4, 6.0, 0.4, 0x6b5136);
        add(CONE, sc - 24 + t * 7, 16 + (t % 2) * 5, 6.6, 4.2, 1.4, 4.2, 0x2f7a38);
      }
    } else if (type === 'nile') {
      // كورنيش النيل: ممشى + سور حجر + الميّة بعيد عن الشارع
      add(BOX, sc, 20.5, 0.04, 64, 0.08, 9.0, 0xcbc0a4);
      add(BOX, sc, 25.4, 0.50, 64, 1.0, 1.1, 0xd8cdb0);
      add(BOX, sc, 40.0, 0.03, 66, 0.06, 29.0, 0x17566b);
      for (t = 0; t < 8; t++) {
        add(CYL, sc - 28 + t * 8, 24.6, 2.4, 0.14, 4.8, 0.14, 0x5a5f6a);
        add(SPH, sc - 28 + t * 8, 24.6, 5.0, 0.36, 0.36, 0.36, 0xfff0c0);
      }
      for (t = 0; t < 3; t++) {
        add(BOX, sc - 18 + t * 18, 40, 0.35, 7, 0.45, 2.2, 0x8a6b45);
        add(CONE, sc - 18 + t * 18, 40, 4.6, 0.18, 7.0, 2.2, 0xeee8d8);
      }
    } else if (type === 'mountains') {
      for (t = 0; t < 5; t++) add(CONE, sc - 26 + t * 13, 38 + (t % 2) * 16, 8, 26, 20 + t * 3, 26, t % 2 ? 0x8a5a44 : 0x9a6a4e);
    } else if (type === 'citadel') {
      add(BOX, sc, 30, 3.5, 24, 7, 20, 0xc9b183);
      add(BOX, sc, 30, 8.0, 20, 2.0, 16, 0xbba176);
      for (t = 0; t < 4; t++) {
        var ca = t * Math.PI / 2;
        var pp2 = at(sc, 30);
        parts.push({ g: CYL, p: [pp2.pos.x + Math.sin(ca) * 10, 5.0, pp2.pos.z + Math.cos(ca) * 8], s: [3.2, 10, 3.2], c: 0xc2a97c });
        parts.push({ g: CONE, p: [pp2.pos.x + Math.sin(ca) * 10, 11.0, pp2.pos.z + Math.cos(ca) * 8], s: [3.6, 2.4, 3.6], c: 0xa88f66 });
      }
      add(CYL, sc, 30, 12.5, 8, 9, 8, 0xd8c8a8);
      add(SPH, sc, 30, 17.5, 5.4, 4.2, 5.4, 0x8fb8b0);
      add(CYL, sc, 30, 22.5, 0.6, 5, 0.6, 0xa89060);
    } else if (type === 'square') {
      add(BOX, sc, 18, 0.08, 15, 0.16, 22, 0xd8cdb4);
      add(CYL, sc, 16, 7, 2.2, 14, 2.2, 0xd8cba8);
      add(CONE, sc, 16, 15, 2.6, 2.4, 2.6, 0xc8b98c);
      add(CYL, sc - 12, 16, 0.85, 6.4, 1.7, 6.4, 0xd8cfbc);
      add(CYL, sc - 12, 16, 1.72, 5.4, 0.22, 5.4, 0xbfb5a2);
      add(CYL, sc - 12, 16, 1.80, 4.6, 0.10, 4.6, 0x2a6f80);
      add(CYL, sc - 12, 16, 2.6, 0.42, 1.8, 0.42, 0xc9c0ad);
      add(CYL, sc - 12, 16, 3.5, 1.7, 0.24, 1.7, 0xc9c0ad);
      for (t = 0; t < 5; t++) { add(CYL, sc - 20 + t * 10, 26, 2.2, 0.35, 4.4, 0.35, 0x6b5136); add(SPH, sc - 20 + t * 10, 26, 4.9, 3.4, 2.8, 3.4, 0x2f7a38); }
    } else if (type === 'bazaar') {
      for (t = 0; t < 7; t++) {
        add(BOX, sc - 24 + t * 8, 10.4, 3.2, 0.26, 6.4, 0.26, 0x6f5a3e);
        add(CONE, sc - 24 + t * 8, 9.2, 4.5, 3.2, 1.3, 3.2, t % 2 ? 0x9a4a2a : 0x2f6f8c);
      }
      for (t = 0; t < 14; t++) add(BOX, sc - 26 + t * 4, 9.2, 6.6, 3.8, 0.18, 4.05, t % 2 ? 0x9a4a2a : 0xe6dcc4);
      add(BOX, sc, 7.35, 6.32, 0.18, 0.32, 56, 0x6f5a3e);
      add(BOX, sc, 11.05, 6.32, 0.18, 0.32, 56, 0x6f5a3e);
      for (t = 0; t < 10; t++) add(SPH, sc - 24 + t * 5, 10.4, 4.6, 0.45, 0.55, 0.45, 0xe8c46a);
      for (t = 0; t < 4; t++) add(BOX, sc - 18 + t * 12, 10.2, 0.6, 2.2, 1.2, 1.5, 0x9a7a4a);
    } else if (type === 'church') {
      add(BOX, sc, 18, 4.0, 12, 8, 16, 0xe8dcc4);
      add(SPH, sc, 18, 8.4, 7, 4.4, 7, 0xd8c8a8);
      add(CYL, sc - 8, 18, 9, 1.6, 18, 1.6, 0xe2d6bc);
      add(CONE, sc - 8, 18, 19, 2.2, 3.4, 2.2, 0xc8b98c);
      add(BOX, sc - 8, 18, 21.4, 0.3, 2.4, 0.3, 0xc8b98c);
      add(BOX, sc - 8, 18, 22.4, 1.6, 0.3, 0.3, 0xc8b98c);
    } else if (type === 'mosque') {
      add(BOX, sc, 18, 4.0, 14, 8, 14, 0xe8dcc4);
      add(SPH, sc, 18, 8.4, 8, 4.6, 8, 0x7fb0a8);
      add(CYL, sc - 9, 18, 5, 3.2, 10, 3.2, 0xe2d6bc);
      add(SPH, sc - 9, 18, 10.4, 3.4, 3.0, 3.4, 0x7fb0a8);
      add(CYL, sc - 9, 18, 16, 1.5, 22, 1.5, 0xe8dcc4);
      add(CONE, sc - 9, 18, 28, 2.0, 4.0, 2.0, 0x9ad0c8);
      add(CYL, sc + 10, 18, 9, 1.2, 18, 1.2, 0xe2d6bc);
    } else if (type === 'towers') {
      for (t = 0; t < 3; t++) {
        var tw = 11, th = 32 + t * 10, tq = sc - 18 + t * 17, tc = t % 2 ? 0x8fa8bc : 0xa8bccb;
        add(BOX, tq, 24, 16 + t * 5, tw, th, tw, tc);
        for (var tf = 0; tf < Math.floor(th / 3.2); tf++) {
          add(BOX, tq, 24, 1.6 + tf * 3.2, tw + 0.18, 1.5, tw + 0.18, 0x2a3742);
          add(BOX, tq, 24, 2.5 + tf * 3.2, tw + 0.24, 0.22, tw + 0.24, 0xd8dce0);
        }
        for (var tm = 0; tm < 3; tm++) add(BOX, tq - 3.4 + tm * 3.4, 24, th / 2 + 1, 0.36, th, tw + 0.3, 0xc4d0da);
        add(BOX, tq, 24, 16 + t * 5 + th / 2 + 0.3, tw + 0.6, 0.6, tw + 0.6, 0xd8dce0);
      }
    } else if (type === 'fort') {
      add(BOX, sc, 22, 4.0, 22, 8, 18, 0xd8cbb0);
      for (t = 0; t < 4; t++) {
        var ca2 = t * Math.PI / 2;
        var pq = at(sc, 22);
        parts.push({ g: CYL, p: [pq.pos.x + Math.sin(ca2) * 9, 6.5, pq.pos.z + Math.cos(ca2) * 7.5], s: [4.2, 13, 4.2], c: 0xd0c2a6 });
      }
      add(CYL, sc, 22, 3.0, 1.4, 6.0, 1.4, 0xb8a88c);
    } else if (type === 'library') {
      var lry = Math.atan2(posAt(sc, 0).tan.x, posAt(sc, 0).tan.z) + 0.35;
      add(BOX, sc, 23, 6.0, 22, 12, 20, 0xc9bfae, lry);
      for (t = 0; t < 4; t++) add(BOX, sc, 23, 1.9 + t * 2.9, 22.3, 0.34, 20.3, 0xb3a894, lry);
      for (t = 0; t < 7; t++) add(BOX, sc - 9 + t * 3, 20.6, 6.4, 9.6, 0.30, 0x8f8676, lry);
      add(BOX, sc, 23, 12.3, 23.2, 0.6, 21.2, 0xa89e8b, lry);
      add(CYL, sc + 6, 20, 9.0, 16, 4, 16, 0xbfd0d8);
      add(BOX, sc, 20, 0.2, 30, 0.4, 24, 0xc8ccd0);
    } else if (type === 'dam') {
      add(BOX, sc, 28, 2.2, 38, 4.4, 10, 0xb8b4a8);
      for (t = 0; t < 6; t++) add(BOX, sc - 20 + t * 8, 24, 1.2, 5.4, 2.4, 6, 0x9aa0a4);
      add(BOX, sc, 24, 0.1, 40, 0.2, 8, 0x2f86a8);
      add(BOX, sc - 22, 24, 6.0, 6, 3, 6, 0xcfcabc);
    }
  }

  function cityExtras(cid) {
    var parts = [], t2, sp;
    function at(sPos, lat) { return posAt(sPos, lat); }
    var G0 = GOV[cid] || GOV[0];
    var names = GOV_PLACES[G0.name] || ['وسط البلد'];
    var lms = G0.landmarks || ['square'];
    var PL = names.map(function (nm, ix) { return { name: nm, lm: lms[ix % lms.length] }; });
    var np = PL.length || 1;
    WHERE_SEG = trackLen / np;
    WHERE_LIST = PL;
    WHERE_GOV = G0.name;
    for (var pi = 0; pi < np; pi++) {
      lmBuild(parts, PL[pi].lm, (pi + 0.42) * WHERE_SEG, pi % 2 ? -1 : 1, pi);
    }
    if (!parts.length) return;
    var m = new THREE.Mesh(mergeParts(parts), vcMat());
    m.castShadow = true; m.receiveShadow = true;
    CITY_GROUP.add(m);
  }

  function buildTuk() {
    var YEL = 0xf5bb1e, YELD = 0xd0951a, BLK = 0x141419, BLK2 = 0x1e1e26, DK = 0x0b0b0f;
    var GL = 0x9fd8ff, FR = 0xf4f7ef, CH = 0xb9bec6, RED = 0xd8342a;
    function extBody(pts, w, bevel, c) {
      var sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) {
        var q = pts[i];
        if (q.length === 4) sh.quadraticCurveTo(q[0], q[1], q[2], q[3]);
        else sh.lineTo(q[0], q[1]);
      }
      sh.closePath();
      var g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8, steps: 1 });
      g.translate(0, 0, -w / 2);
      g.rotateY(-Math.PI / 2);
      return g;
    }
    var parts = [
      // chassis / floor pan
      { g: extBody([[-1.98, 0.28], [1.00, 0.28], [1.00, 0.44], [-1.98, 0.44]], 1.34, 0.02, DK), p: [0, 0, 0], c: DK },
      // lower cabin panel (curved corners, not a box)
      { g: extBody([[-1.90, 0.42], [0.10, 0.42], [0.20, 0.52], [0.20, 1.05], [-1.96, 1.05], [-1.96, 0.52]], 1.50, 0.05, BLK), p: [0, 0, 0], c: BLK },
      // yellow waist band, wraps the corners
      { g: extBody([[-1.965, 1.04], [0.215, 1.04], [0.215, 1.26], [-1.965, 1.26]], 1.545, 0.04, YEL), p: [0, 0, 0], c: YEL },
      { g: extBody([[-1.94, 1.10], [0.20, 1.10], [0.20, 1.20], [-1.94, 1.20]], 1.575, 0.02, YELD), p: [0, 0, 0], c: YELD },
      // curved roof canopy with a raised lip
      { g: extBody([[-1.98, 1.84], [1.02, 1.90], [1.02, 1.98], [-0.60, 2.16, -1.70, 2.06], [-2.02, 2.02, -1.98, 1.95]], 1.72, 0.06, YEL), p: [0, 0, 0], c: YEL },
      { g: extBody([[-1.95, 1.80], [0.98, 1.84], [0.98, 1.90], [-1.95, 1.90]], 1.60, 0.02, BLK2), p: [0, 0, 0], c: BLK2 },
      // rounded nose
      { g: extBody([[0.55, 0.42], [1.52, 0.42], [1.86, 0.62, 1.86, 0.86], [1.62, 1.12, 0.55, 1.12]], 1.22, 0.07, BLK), p: [0, 0, 0], c: BLK },
      { g: extBody([[0.55, 1.08], [1.58, 1.08], [1.78, 1.16, 0.55, 1.24]], 1.26, 0.04, YEL), p: [0, 0, 0], c: YEL },
      // front mudguard arch
      { g: extBody([[1.12, 0.44], [1.70, 0.44], [1.74, 0.50], [1.44, 1.02, 1.08, 0.50]], 0.40, 0.03, BLK), p: [0, 0, 0], c: BLK },
      // rear wheel arches (both sides)
      { g: extBody([[-1.44, 0.44], [-0.60, 0.44], [-0.62, 0.52], [-1.02, 1.02, -1.42, 0.52]], 0.30, 0.03, BLK), p: [0.78, 0, 0], c: BLK },
      { g: extBody([[-1.44, 0.44], [-0.60, 0.44], [-0.62, 0.52], [-1.02, 1.02, -1.42, 0.52]], 0.30, 0.03, BLK), p: [-0.78, 0, 0], c: BLK },
      // cabin pillars (thin, open sides)
      { g: BOX, p: [0.745, 1.56, -1.90], s: [0.05, 0.62, 0.05], c: BLK },
      { g: BOX, p: [-0.745, 1.56, -1.90], s: [0.05, 0.62, 0.05], c: BLK },
      { g: BOX, p: [0.745, 1.56, -0.92], s: [0.05, 0.62, 0.05], c: BLK },
      { g: BOX, p: [-0.745, 1.56, -0.92], s: [0.05, 0.62, 0.05], c: BLK },
      { g: BOX, p: [0.745, 1.56, 0.08], s: [0.05, 0.62, 0.05], c: BLK },
      { g: BOX, p: [-0.745, 1.56, 0.08], s: [0.05, 0.62, 0.05], c: BLK },
      // side passenger door (right) with window
      { g: BOX, p: [0.762, 1.40, -1.34], s: [0.04, 0.58, 0.80], c: BLK },
      { g: BOX, p: [0.782, 1.52, -1.34], s: [0.02, 0.32, 0.62], c: GL },
      { g: BOX, p: [0.79, 1.28, -1.34], s: [0.02, 0.04, 0.26], c: CH },
      // ---- rear face: inset door, grooves, window, lights, bumper, plate ----
      { g: BOX, p: [0, 0.76, -1.985], s: [1.42, 0.62, 0.04], c: BLK },
      { g: BOX, p: [0, 0.78, -2.005], s: [1.16, 0.46, 0.02], c: BLK2 },
      { g: BOX, p: [0, 0.66, -2.016], s: [1.02, 0.03, 0.02], c: DK },
      { g: BOX, p: [0, 0.86, -2.016], s: [1.02, 0.03, 0.02], c: DK },
      { g: BOX, p: [0.46, 0.80, -2.02], s: [0.12, 0.04, 0.02], c: CH },
      { g: BOX, p: [0, 1.70, -1.995], s: [1.16, 0.34, 0.04], c: 0xbfe4f7 },
      { g: BOX, p: [0, 1.70, -2.005], s: [1.02, 0.26, 0.02], c: 0x9fc8e0 },
      { g: BOX, p: [0.58, 1.08, -2.0], s: [0.16, 0.20, 0.04], c: RED },
      { g: BOX, p: [-0.58, 1.08, -2.0], s: [0.16, 0.20, 0.04], c: RED },
      { g: BOX, p: [0, 0.52, -2.04], s: [1.48, 0.11, 0.10], c: CH },
      { g: BOX, p: [0, 0.64, -2.03], s: [0.40, 0.14, 0.02], c: FR },
      // spare tyre + exhaust
      { g: CYL, p: [-0.34, 1.20, -2.06], s: [0.22, 0.07, 0.22], r: [Math.PI / 2, 0, 0], c: 0x14141a },
      { g: CYL, p: [0.54, 0.30, -1.98], s: [0.06, 0.36, 0.06], c: 0x6a6f78 },
      // headlights, grille, plate, brow
      { g: CYL, p: [0.36, 0.80, 1.84], s: [0.19, 0.03, 0.19], r: [Math.PI / 2, 0, 0], c: 0x2b2b33 },
      { g: CYL, p: [-0.36, 0.80, 1.84], s: [0.19, 0.03, 0.19], r: [Math.PI / 2, 0, 0], c: 0x2b2b33 },
      { g: CYL, p: [0.36, 0.80, 1.86], s: [0.14, 0.03, 0.14], r: [Math.PI / 2, 0, 0], c: 0xfff8d8 },
      { g: CYL, p: [-0.36, 0.80, 1.86], s: [0.14, 0.03, 0.14], r: [Math.PI / 2, 0, 0], c: 0xfff8d8 },
      { g: CYL, p: [0.50, 0.78, 1.76], s: [0.15, 0.03, 0.15], r: [Math.PI / 2, 0.7, 0], c: 0xfff8d8 },
      { g: CYL, p: [-0.50, 0.78, 1.76], s: [0.15, 0.03, 0.15], r: [Math.PI / 2, -0.7, 0], c: 0xfff8d8 },
      { g: BOX, p: [0, 0.58, 1.87], s: [0.28, 0.13, 0.03], c: 0x1b1b21 },
      { g: BOX, p: [0, 0.58, 1.89], s: [0.22, 0.03, 0.02], c: CH },
      { g: BOX, p: [0, 0.94, 1.89], s: [0.24, 0.10, 0.03], c: 0xf2c020 },
      // mirrors on thin arms
      { g: BOX, p: [0.66, 1.70, 1.06], s: [0.20, 0.03, 0.03], c: CH },
      { g: BOX, p: [-0.66, 1.70, 1.06], s: [0.20, 0.03, 0.03], c: CH },
      { g: BOX, p: [0.78, 1.74, 1.04], s: [0.03, 0.18, 0.12], c: 0x1d2b36 },
      { g: BOX, p: [-0.78, 1.74, 1.04], s: [0.03, 0.18, 0.12], c: 0x1d2b36 },
      // dashboard + wheel + driver
      { g: BOX, p: [0, 1.10, 1.22], s: [1.02, 0.15, 0.24], c: 0x2b2b33 },
      { g: CYL, p: [0.30, 1.30, 1.10], s: [0.16, 0.04, 0.16], r: [1.15, 0, 0], c: 0x121218 },
      { g: BOX, p: [0.30, 1.16, 0.62], s: [0.42, 0.13, 0.40], c: 0x3b4152 },
      { g: BOX, p: [0.30, 1.36, 0.46], s: [0.40, 0.46, 0.13], c: 0x3b4152 },
      { g: BOX, p: [0.30, 1.52, 0.66], s: [0.32, 0.46, 0.26], c: 0x2b3550 },
      { g: BOX, p: [0.30, 1.80, 0.68], s: [0.23, 0.23, 0.23], c: 0xd9a06a },
      { g: BOX, p: [0.30, 1.90, 0.68], s: [0.24, 0.06, 0.24], c: 0x2b2118 },
      { g: BOX, p: [0.12, 1.48, 0.86], s: [0.09, 0.09, 0.28], c: 0x2b3550 },
      { g: BOX, p: [0.48, 1.48, 0.86], s: [0.09, 0.09, 0.28], c: 0x2b3550 },
      // passenger bench + curtains
      { g: BOX, p: [-0.08, 1.14, -0.94], s: [1.24, 0.15, 0.46], c: 0x6b3f5a },
      { g: BOX, p: [-0.08, 1.34, -1.14], s: [1.24, 0.42, 0.13], c: 0x6b3f5a },
      { g: BOX, p: [0.72, 1.58, -1.34], s: [0.02, 0.40, 0.66], c: 0xf2e6c8 },
      { g: BOX, p: [-0.72, 1.58, -1.34], s: [0.02, 0.40, 0.66], c: 0xf2e6c8 },
      // egyptian flag on the rear corner
      { g: BOX, p: [-0.80, 2.42, -1.70], s: [0.03, 0.80, 0.03], c: 0xd8d8d8 },
      { g: BOX, p: [-0.80, 2.72, -1.74], s: [0.02, 0.12, 0.36], c: 0xce1126 },
      { g: BOX, p: [-0.80, 2.60, -1.74], s: [0.02, 0.12, 0.36], c: 0xf7f7ec },
      { g: BOX, p: [-0.80, 2.48, -1.74], s: [0.02, 0.12, 0.36], c: 0x141414 },
      // scuffs
      { g: BOX, p: [0.762, 0.94, -0.30], s: [0.02, 0.14, 0.24], c: 0xffd75e },
      { g: BOX, p: [-0.762, 0.88, -0.60], s: [0.02, 0.09, 0.28], c: 0x6b5a3a },
      { g: BOX, p: [0.72, 0.44, -1.55], s: [0.12, 0.18, 0.32], c: 0x4a3a24 },
      { g: BOX, p: [-0.72, 0.44, -1.55], s: [0.12, 0.18, 0.32], c: 0x4a3a24 }
    ];
    var geo = mergeParts(parts);
    TUK = new THREE.Mesh(geo, vcMat({ shininess: 34, specular: 0x3a3f48 }));
    TUK.castShadow = true;
    TUK.receiveShadow = false;
    TUK.scale.setScalar(0.78);
    scene.add(TUK);
    // clear windscreen with real transparency
    var glassMat = new THREE.MeshPhongMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.35, shininess: 90, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false });
    var ws = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.00), glassMat);
    ws.position.set(0, 1.50, 1.24);
    ws.rotation.x = -0.62;
    TUK.add(ws);
    // driver: real photo cut-out (Pexels #7594198, free licence), camera-facing billboard
    if (window.DRVPNG) {
      var dt = new THREE.Texture();
      if (THREE.sRGBEncoding !== undefined) dt.encoding = THREE.sRGBEncoding;
      dt.anisotropy = 4;
      var im = new Image();
      im.onload = function () { dt.image = im; dt.needsUpdate = true; };
      im.src = window.DRVPNG;
      var dmat = new THREE.SpriteMaterial({ map: dt, transparent: true, alphaTest: 0.25, depthWrite: false });
      var dbil = new THREE.Sprite(dmat);
      dbil.scale.set(1.02, 0.96, 1);
      dbil.position.set(0.02, 1.31, 0.54);
      TUK.add(dbil);
      window.DRVM = dbil;
    }

    // cab partition panel behind the driver (real vinyl panel; also hides the model's thin centre post)
    (function () {
      try {
        var cc = document.createElement('canvas'); cc.width = 256; cc.height = 256;
        var c2 = cc.getContext('2d');
        c2.fillStyle = '#4b4139'; c2.fillRect(0, 0, 256, 256);
        for (var i2 = 0; i2 < 3200; i2++) {
          var v = 38 + Math.random() * 44;
          c2.fillStyle = 'rgba(' + Math.round(v + 20) + ',' + Math.round(v + 9) + ',' + Math.round(v) + ',' + (0.18 + Math.random() * 0.35) + ')';
          c2.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 2);
        }
        c2.strokeStyle = 'rgba(28,22,18,0.5)'; c2.lineWidth = 2;
        for (var s2 = 0; s2 < 5; s2++) { c2.beginPath(); c2.moveTo(0, 22 + s2 * 52); c2.lineTo(256, 26 + s2 * 52); c2.stroke(); }
        c2.strokeStyle = 'rgba(120,105,90,0.28)'; c2.lineWidth = 1;
        for (var s3 = 0; s3 < 5; s3++) { c2.beginPath(); c2.moveTo(0, 25 + s3 * 52); c2.lineTo(256, 29 + s3 * 52); c2.stroke(); }
        var dt2 = new THREE.CanvasTexture(cc);
        if (THREE.sRGBEncoding !== undefined) dt2.encoding = THREE.sRGBEncoding;
        dt2.wrapS = dt2.wrapT = THREE.RepeatWrapping; dt2.repeat.set(1.3, 1.0);
        var mat2 = new THREE.MeshLambertMaterial({ map: dt2 });
        var panel = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.62, 0.12), mat2);
        panel.position.set(0, 0.94, -0.11);
        panel.castShadow = true; panel.receiveShadow = true;
        TUK.add(panel);
        var chrome = new THREE.MeshLambertMaterial({ color: 0x8f979e });
        var bar = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.64, 8), chrome);
        bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.27, -0.11); TUK.add(bar);
        var p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.09, 6), chrome);
        p1.position.set(-0.29, 1.23, -0.11); TUK.add(p1);
        var p2 = p1.clone(); p2.position.x = 0.29; TUK.add(p2);
        var poleMat = new THREE.MeshPhongMaterial({ color: 0x3a3d42, shininess: 55, specular: 0x6a7078 });
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 2.30, 12), poleMat);
        pole.position.set(0, 1.20, -0.11); pole.castShadow = true; TUK.add(pole);
        var grip = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.52, 12), new THREE.MeshLambertMaterial({ color: 0x22242a }));
        grip.position.set(0, 1.86, -0.11); TUK.add(grip);
        var capT = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 12), chrome);
        capT.position.set(0, 2.34, -0.11); TUK.add(capT);
        var capB = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 12), chrome);
        capB.position.set(0, 0.06, -0.11); TUK.add(capB);
        var seatMat = new THREE.MeshPhongMaterial({ color: 0x33200f, shininess: 14, specular: 0x1a120c });
        // dark vinyl interior shell: hides the model's green cabin trim, shows as
        // headliner + far wall from outside because only back faces render
        var shellMat = new THREE.MeshLambertMaterial({ color: 0x241d18, side: THREE.BackSide });
        
        var shell = new THREE.Mesh(new THREE.BoxGeometry(1.20, 1.52, 1.80), shellMat);
        shell.position.set(0, 0.94, -0.35); TUK.add(shell);
        var shell2 = new THREE.Mesh(new THREE.BoxGeometry(0.70, 1.02, 0.62), shellMat);
        shell2.position.set(0, 0.71, 0.74); TUK.add(shell2);
        // brown leather driver seat (covers the model's own seat cushion)
        var seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.60, 0.74), seatMat);
        seat.position.set(0, 0.50, 0.84); seat.castShadow = true; TUK.add(seat);
        var seatBk = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.40, 0.14), seatMat);
        seatBk.position.set(0, 0.97, 0.46); TUK.add(seatBk);
        // rear passenger bench (brown leather)
        var seat3 = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.58), seatMat);
        seat3.position.set(0, 0.74, -1.02); TUK.add(seat3);
        var seat3b = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.50, 0.13), seatMat);
        seat3b.position.set(0, 1.06, -1.32); TUK.add(seat3b);
        // rear passenger bench
        var seat3 = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.24, 0.60), seatMat);
        seat3.position.set(0, 0.72, -1.05); TUK.add(seat3);
        var seat3b = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.54, 0.14), seatMat);
        seat3b.position.set(0, 1.06, -1.36); TUK.add(seat3b);
        window.CABPOLE = pole;
        window.CABPANEL = panel;
      } catch (e) {}
    })();
    // three wheels, like a real tuk tuk: one front, two rear
    var wheelGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.18, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    var wheelMat = new THREE.MeshLambertMaterial({ color: 0x14141a });
    var rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.20, 10);
    rimGeo.rotateZ(Math.PI / 2);
    var rimMat = new THREE.MeshLambertMaterial({ color: 0x5e646e });
    var wp = [[0, 0.38, 1.42], [0.80, 0.40, -1.02], [-0.80, 0.40, -1.02]];
    var wheelMeshes = [];
    for (var i = 0; i < 3; i++) {
      var wm = new THREE.Mesh(wheelGeo, wheelMat);
      wm.position.set(wp[i][0], wp[i][1], wp[i][2]);
      wm.castShadow = true;
      wm.userData.front = (i === 0);
      var rim = new THREE.Mesh(rimGeo, rimMat);
      wm.add(rim);
      TUK.add(wm);
      wheelMeshes.push(wm);
    }
    TUK.userData.wheels = wheelMeshes;
    // ---- upgrade parts, hidden until bought ----
    var upMat = new THREE.MeshLambertMaterial({ color: 0xa8b0bb });
    var upDark = new THREE.MeshLambertMaterial({ color: 0x5d646e });
    var upMotor = new THREE.Group();
    var m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.7, 8), upDark);
    m1.rotation.x = Math.PI / 2; m1.position.set(0.60, 0.72, -1.75); upMotor.add(m1);
    var m2 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.10, 0.10), upMat);
    m2.position.set(0, 2.56, 0.62); upMotor.add(m2);
    var m3 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 8), upDark);
    m3.position.set(-0.72, 2.20, 1.15); upMotor.add(m3);
    TUK.add(upMotor);
    var upCap = new THREE.Group();
    var c1 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.34, 0.72), new THREE.MeshLambertMaterial({ color: 0xb0603a }));
    c1.position.set(0.10, 2.92, -0.95); c1.scale.set(1.05, 1.15, 1.0); upCap.add(c1);
    var c2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.30, 0.62), new THREE.MeshLambertMaterial({ color: 0x2f6f8f }));
    c2.position.set(-0.28, 2.88, 0.30); c2.scale.set(1.0, 1.2, 1.0); upCap.add(c2);
    var c3 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 0.5), new THREE.MeshLambertMaterial({ color: 0x6d5334 }));
    c3.position.set(0, 2.78, -0.05); upCap.add(c3);
    TUK.add(upCap);
    TUK.userData.upMotor = [m1, m2, m3];
    TUK.userData.upCap = [c1, c2, c3];
    applyUpgrades();
    // side decals
    var decalMat = new THREE.MeshBasicMaterial({ map: TEX_TUK, transparent: true, depthWrite: false });
    for (var dc2 = 0; dc2 < 2; dc2++) {
      var dec = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.38), decalMat);
      dec.position.set(dc2 ? -0.80 : 0.80, 0.86, -0.30);
      dec.rotation.y = dc2 ? -Math.PI / 2 : Math.PI / 2;
      TUK.add(dec);
    }
    // Al-Rayan brand stickers: rear door + both sides
    var bMat = new THREE.MeshBasicMaterial({ map: brandTexture(), transparent: true, depthWrite: false });
    var bRear = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.29), bMat);
    bRear.position.set(0, 1.26, -1.88); bRear.rotation.y = Math.PI;
    TUK.add(bRear);
    for (var bs = 0; bs < 2; bs++) {
      var bSide = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.30), bMat);
      bSide.position.set(bs ? -0.83 : 0.83, 0.86, -0.45);
      bSide.rotation.y = bs ? -Math.PI / 2 : Math.PI / 2;
      TUK.add(bSide);
    }
    // headlight cones at night
    var coneMat = new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    for (var h = 0; h < 2; h++) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(1.45, 9, 8, 1, true), coneMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(h ? 0.52 : -0.52, 0.9, 6.2);
      cone.rotation.z = Math.PI;
      TUK.add(cone);
      TUK_LIGHTS.push(cone);
    }
    var tpoolMat = new THREE.MeshBasicMaterial({ map: TEX_GLOW, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffd9a0, opacity: 0 });
    var tpoolGeo = new THREE.PlaneGeometry(7.5, 12); tpoolGeo.rotateX(-Math.PI / 2);
    var tpool = new THREE.Mesh(tpoolGeo, tpoolMat);
    tpool.position.set(0, 0.045, 2.2);
    TUK.add(tpool);
    TUK.userData.poolMat = tpoolMat;
    var glowMat = new THREE.MeshBasicMaterial({ map: TEX_GLOW, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xfff0c0, opacity: 0 });
    for (var g2 = 0; g2 < 2; g2++) {
      var sp = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), glowMat);
      sp.position.set(g2 ? 0.52 : -0.52, 1.0, 1.5);
      TUK.add(sp);
      TUK_LIGHTS.push(sp);
    }
    // real CC0 tuk-tuk model (Auto Rickshaw, mint.gg) inlined as GLB
    (function () {
      if (!window.TUKGLB || !THREE.GLTFLoader) return;
      try {
        var buf = (window.TUKGLB && window.TUKGLB.byteLength) ? window.TUKGLB : b64buf(window.TUKGLB);
        new THREE.GLTFLoader().parse(buf, '', function (g) {
          var m = g.scene;
          var bb = new THREE.Box3().setFromObject(m), size = new THREE.Vector3();
          bb.getSize(size);
          var k = 3.55 / size.z;
          m.scale.setScalar(k);
          bb.setFromObject(m);
          m.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
          function blacken(tex) {
            try {
              var img = tex.image, c = document.createElement('canvas');
              c.width = img.width; c.height = img.height;
              var cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
              var d = cx.getImageData(0, 0, c.width, c.height), a2 = d.data;
              for (var i = 0; i < a2.length; i += 4) {
                var r = a2[i], g2 = a2[i + 1], b2 = a2[i + 2];
                var l = (r * 0.299 + g2 * 0.587 + b2 * 0.114) / 255;
                if (r > 200 && g2 > 140 && b2 < 100) {
                  var t2 = 20 + l * 95;
                  a2[i] = t2; a2[i + 1] = t2; a2[i + 2] = t2 * 1.10;
                } else if (g2 > r * 1.04 && g2 > b2 * 1.08 && l > 0.56) {
                  // light green = the model's interior trim / seat -> dark brown leather
                  var lb2 = 0.42 + l * 0.55;
                  a2[i] = Math.min(255, 92 * lb2);
                  a2[i + 1] = Math.min(255, 58 * lb2);
                  a2[i + 2] = Math.min(255, 36 * lb2);
                } else if (g2 > r * 1.04 && g2 > b2 * 1.08 && l > 0.03) {
                  var f = 0.52 + l * 0.86;
                  a2[i] = Math.min(255, 255 * f);
                  a2[i + 1] = Math.min(255, 198 * f);
                  a2[i + 2] = Math.min(255, 36 * f);
                }
              }
              cx.putImageData(d, 0, 0);
              var t = new THREE.CanvasTexture(c);
              t.flipY = tex.flipY; t.encoding = tex.encoding;
              t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
              return t;
            } catch (e) { return tex; }
          }
          m.traverse(function (o) {
            if (o.isMesh) {
              o.castShadow = true; o.receiveShadow = false;
              if (o.material) {
                if (o.material.map) o.material.map = blacken(o.material.map);
                o.material.color = new THREE.Color(0xffffff);
                if (o.material.isMeshPhongMaterial) { o.material.shininess = 40; o.material.specular = new THREE.Color(0x3a3f48); }
                o.material.emissive = new THREE.Color(0x000000);
                o.material.needsUpdate = true;
              }
            }
          });
          TUK.add(m);
          if (/[?&]notuk=1/.test(location.search)) { try { TUK.visible = false; console.log('TUK hidden'); } catch (eTK) {} }
          try {
            m.traverse(function (o) {
              if (!o.isMesh) return;
              var bbq = new THREE.Box3().setFromObject(o), szq = bbq.getSize(new THREE.Vector3());
              var bigq = Math.max(szq.x, szq.y, szq.z);
              if (bigq > 2.2) console.log('TUKPART big=' + bigq.toFixed(2) + ' ' + szq.x.toFixed(1) + 'x' + szq.y.toFixed(1) + 'x' + szq.z.toFixed(1) + ' y=' + bbq.min.y.toFixed(2));
            });
          } catch (eTQ) {}
          try {
            for (var t7 = 0; t7 < TUKTRAFFIC.length; t7++) TUKTRAFFIC[t7].add(m.clone());
          } catch (e) {}
          try { document.documentElement.setAttribute('data-glbok', '1'); } catch (e) {}
          // --- remove the thin rod inside the cab (centre post) ---
          try {
            m.traverse(function (o) {
              if (!o.isMesh || !o.geometry || !o.geometry.index) return;
              var g3 = o.geometry, ix = g3.index.array, P = g3.attributes.position, keep = [];
              window.__got = (window.__got||0) + 1;
              for (var t3 = 0; t3 < ix.length; t3 += 3) {
                var a3 = ix[t3], b3 = ix[t3 + 1], c3 = ix[t3 + 2];
                var px = (P.getX(a3) + P.getX(b3) + P.getX(c3)) / 3;
                var py = (P.getY(a3) + P.getY(b3) + P.getY(c3)) / 3;
                var pz = (P.getZ(a3) + P.getZ(b3) + P.getZ(c3)) / 3;
                if (Math.abs(px) < 0.20 && pz > -0.34 && pz < 0.06 && py > 0.02 && py < 0.72) continue;
                keep.push(a3, b3, c3);
              }
              g3.setIndex(keep);
              /* rod cull disabled: offline GLB edit used instead */
            });
          } catch (e) {}
          // --- real spinning wheels on top of the model's own ---
          try {
            var wc = document.createElement('canvas'); wc.width = wc.height = 128;
            var wx = wc.getContext('2d');
            wx.fillStyle = '#141519'; wx.beginPath(); wx.arc(64, 64, 63, 0, 6.3); wx.fill();
            wx.fillStyle = '#1d1f24'; wx.beginPath(); wx.arc(64, 64, 55, 0, 6.3); wx.fill();
            wx.strokeStyle = '#2c2f36'; wx.lineWidth = 2; wx.beginPath(); wx.arc(64, 64, 49, 0, 6.3); wx.stroke();
            wx.fillStyle = '#5b6068'; wx.beginPath(); wx.arc(64, 64, 22, 0, 6.3); wx.fill();
            wx.fillStyle = '#7d838c'; wx.beginPath(); wx.arc(64, 64, 15, 0, 6.3); wx.fill();
            wx.fillStyle = '#3a3e46'; wx.beginPath(); wx.arc(64, 64, 6, 0, 6.3); wx.fill();
            for (var sp2 = 0; sp2 < 4; sp2++) {
              wx.save(); wx.translate(64, 64); wx.rotate(sp2 * 1.5708);
              wx.fillStyle = '#4a4f57'; wx.fillRect(-3, -47, 6, 26); wx.restore();
            }
            var wt = new THREE.CanvasTexture(wc);
            if (THREE.sRGBEncoding !== undefined) wt.encoding = THREE.sRGBEncoding;
            var capMat = new THREE.MeshLambertMaterial({ map: wt });
            var tyreMat = new THREE.MeshLambertMaterial({ color: 0x17181c });
            function mkWheel(r, w) {
              var g4 = new THREE.CylinderGeometry(r, r, w, 16, 1, false);
              g4.rotateZ(Math.PI / 2);
              return new THREE.Mesh(g4, [tyreMat, capMat, capMat]);
            }
            var fg = new THREE.Group(); fg.position.set(0, -0.53, 0.774);
            var fw = mkWheel(0.172, 0.12); fg.add(fw); m.add(fg);
            var rw1 = mkWheel(0.156, 0.14); rw1.position.set(0.368, -0.538, -0.637); m.add(rw1);
            var rw2 = mkWheel(0.156, 0.14); rw2.position.set(-0.368, -0.538, -0.637); m.add(rw2);
            window.TUKWHEELS = { steer: fg, wheels: [fw, rw1, rw2], spin: 0 };
          } catch (e) {}
          TUK.geometry.setDrawRange(0, 0);
          if (TUK.userData.wheels) for (var w = 0; w < TUK.userData.wheels.length; w++) TUK.userData.wheels[w].visible = false;
        }, function (e) { try { document.title = 'GLBERR ' + e; } catch (q) {} });
      } catch (e) { try { document.title = 'GLBEX ' + e; } catch (q) {} }
    })();
    TUK.userData.bodyMat = TUK.material;
    TUK.userData.glowMat = glowMat;
    TUK.userData.coneMat = coneMat;
  }

  // ---------------- traffic ----------------
  var TRAFFIC = [];
  var CAR_PAINT = [0xc9c9cc, 0x22303f, 0x7a2f28, 0x3d4f5f, 0xd9d6cc, 0x5b4a38,
                   0xffffff, 0x8a8f96, 0x1e4d3a, 0x9b2f2f, 0x2b2b30, 0xd8d2c0,
                   0x3c6e9e, 0x6b3f7a, 0xc46a2a, 0x7d8a6a, 0x5c6b7a, 0xa8b0b6];
  var BUS_PAINT = [0xe9e7dd, 0xf2efe0, 0xcfe0e8, 0xe8dcc0, 0xd6e8d2, 0xe6e0ee];
  var TRUCK_PAINT = [0xdfe2e0, 0xe8e2d0, 0xcfd8dd, 0xe6d9c2, 0xd9e2d4];
  function carGeo(kind, v) {
    v = v || 0;
    var paint = CAR_PAINT[v % CAR_PAINT.length];
    var GLASS = 0x1b2733, TRIM = 0x14161c, LIGHT = 0xfff4cf, TAIL = 0xd8332a, BUMP = 0x2a2d34;
    function B(p, sz, c, r) { return { g: BOX, p: p, s: sz, c: c, r: r }; }
    function WHL(x, z, rad, w) { return { g: CYL, p: [x, rad, z], s: [rad, w, rad], r: [0, 0, Math.PI / 2], c: TRIM }; }
    function RIM(x, z, rad) { return { g: CYL, p: [x, rad, z], s: [rad, 0.07, rad], r: [0, 0, Math.PI / 2], c: 0xb9bcc2 }; }
    if (kind === 6) { // microbus
      return mergeParts([
        B([0, 1.06, 0], [1.98, 1.30, 5.10], BUS_PAINT[v % BUS_PAINT.length]),
        B([0, 1.72, -0.05], [1.92, 0.12, 5.00], 0xdcd9cf),
        B([1.00, 1.42, -0.10], [0.03, 0.52, 4.20], GLASS),
        B([-1.00, 1.42, -0.10], [0.03, 0.52, 4.20], GLASS),
        B([0, 1.42, 2.52], [1.86, 0.58, 0.05], GLASS, [-0.20, 0, 0]),
        B([0, 1.42, -2.56], [1.86, 0.52, 0.05], GLASS),
        B([0, 0.42, 0], [2.00, 0.34, 5.06], BUMP),
        B([0.80, 0.78, 2.56], [0.34, 0.16, 0.05], LIGHT),
        B([-0.80, 0.78, 2.56], [0.34, 0.16, 0.05], LIGHT),
        B([0.82, 0.86, -2.58], [0.30, 0.20, 0.05], TAIL),
        B([-0.82, 0.86, -2.58], [0.30, 0.20, 0.05], TAIL),
        WHL(0.94, 1.70, 0.40, 0.26), WHL(-0.94, 1.70, 0.40, 0.26),
        WHL(0.94, -1.70, 0.40, 0.26), WHL(-0.94, -1.70, 0.40, 0.26),
        RIM(0.96, 1.70, 0.19), RIM(-0.96, 1.70, 0.19),
        RIM(0.96, -1.70, 0.19), RIM(-0.96, -1.70, 0.19)
      ]);
    }
    if (kind === 8) { // small truck
      return mergeParts([
        B([0, 0.46, 0], [1.84, 0.26, 4.60], TRIM),
        B([0, 1.08, 1.34], [1.94, 1.30, 1.76], TRUCK_PAINT[v % TRUCK_PAINT.length]),
        B([0, 1.40, 2.18], [1.74, 0.54, 0.05], GLASS, [-0.18, 0, 0]),
        B([0.99, 1.40, 1.20], [0.03, 0.50, 1.10], GLASS),
        B([-0.99, 1.40, 1.20], [0.03, 0.50, 1.10], GLASS),
        B([0, 1.76, 1.30], [1.88, 0.10, 1.66], 0xd6d9d7),
        B([0, 0.62, -1.05], [1.94, 0.18, 2.62], 0x8b8f94),
        B([0.96, 0.98, -1.05], [0.06, 0.58, 2.62], 0xa8a49a),
        B([-0.96, 0.98, -1.05], [0.06, 0.58, 2.62], 0xa8a49a),
        B([0, 0.98, -2.34], [1.94, 0.58, 0.06], 0xa8a49a),
        B([0, 0.44, 2.26], [1.90, 0.24, 0.10], BUMP),
        B([0.72, 0.86, 2.24], [0.32, 0.16, 0.05], LIGHT),
        B([-0.72, 0.86, 2.24], [0.32, 0.16, 0.05], LIGHT),
        B([0.84, 0.92, -2.36], [0.26, 0.18, 0.05], TAIL),
        B([-0.84, 0.92, -2.36], [0.26, 0.18, 0.05], TAIL),
        WHL(0.90, 1.60, 0.38, 0.26), WHL(-0.90, 1.60, 0.38, 0.26),
        WHL(0.90, -1.60, 0.38, 0.26), WHL(-0.90, -1.60, 0.38, 0.26),
        RIM(0.92, 1.60, 0.18), RIM(-0.92, 1.60, 0.18),
        RIM(0.92, -1.60, 0.18), RIM(-0.92, -1.60, 0.18)
      ]);
    }
    // sedan / hatch (kinds 0-5); kind 5 is a taxi
    if (kind === 5) paint = 0xf0c020;
    var sedan = [
      B([0, 0.62, 0], [1.78, 0.50, 4.20], paint),
      B([0, 0.34, 0], [1.72, 0.24, 4.06], TRIM),
      B([0, 0.90, 1.28], [1.70, 0.18, 1.48], paint, [-0.06, 0, 0]),
      B([0, 0.92, -1.56], [1.70, 0.16, 1.10], paint, [0.05, 0, 0]),
      B([0, 1.16, -0.15], [1.64, 0.60, 2.12], paint),
      B([0, 1.49, -0.15], [1.58, 0.09, 1.92], paint),
      B([0.83, 1.20, -0.10], [0.03, 0.44, 1.86], GLASS),
      B([-0.83, 1.20, -0.10], [0.03, 0.44, 1.86], GLASS),
      B([0, 1.19, 0.94], [1.56, 0.56, 0.05], GLASS, [-0.60, 0, 0]),
      B([0, 1.19, -1.22], [1.56, 0.50, 0.05], GLASS, [0.58, 0, 0]),
      B([0, 0.66, 2.12], [0.96, 0.20, 0.05], TRIM),
      B([0, 0.44, 2.14], [1.74, 0.20, 0.10], BUMP),
      B([0, 0.44, -2.14], [1.74, 0.20, 0.10], BUMP),
      B([0.60, 0.80, 2.10], [0.42, 0.16, 0.05], LIGHT),
      B([-0.60, 0.80, 2.10], [0.42, 0.16, 0.05], LIGHT),
      B([0.64, 0.86, -2.12], [0.36, 0.16, 0.05], TAIL),
      B([-0.64, 0.86, -2.12], [0.36, 0.16, 0.05], TAIL),
      B([0.94, 1.06, 0.70], [0.16, 0.09, 0.06], TRIM),
      B([-0.94, 1.06, 0.70], [0.16, 0.09, 0.06], TRIM),
      B([0.84, 1.02, 0.72], [0.14, 0.04, 0.04], TRIM),
      B([-0.84, 1.02, 0.72], [0.14, 0.04, 0.04], TRIM),
      WHL(0.86, 1.42, 0.36, 0.24), WHL(-0.86, 1.42, 0.36, 0.24),
      WHL(0.86, -1.42, 0.36, 0.24), WHL(-0.86, -1.42, 0.36, 0.24),
      RIM(0.88, 1.42, 0.17), RIM(-0.88, 1.42, 0.17),
      RIM(0.88, -1.42, 0.17), RIM(-0.88, -1.42, 0.17)
    ];
    if (kind === 5) {
      sedan.push(B([0, 1.60, -0.15], [0.40, 0.22, 0.30], 0xf7f4e8));
      sedan.push(B([0, 1.50, -0.15], [0.32, 0.06, 0.22], 0x14161c));
    }
    return mergeParts(sedan);
  }
  var TUKTRAFFIC = [];
  var CAR2_IM = null, CAR2_LIST = [];
  function buildCar2Inst() {
    if (!MODELS.car2) return;
    var M = MODELS.car2;
    CAR2_LIST = [];
    for (var i = 0; i < TRAFFIC.length; i++) if (TRAFFIC[i].kind !== 7) CAR2_LIST.push(TRAFFIC[i]);
    if (!CAR2_LIST.length) return;
    CAR2_IM = [];
    for (var p = 0; p < M.parts.length; p++) {
      var cmat = M.parts[p].mat.clone();
      var im = new THREE.InstancedMesh(M.parts[p].geo, cmat, CAR2_LIST.length);
      im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
      scene.add(im); CAR2_IM.push(im);
    }
    for (var q = 0; q < CAR2_LIST.length; q++) {
      CAR2_LIST[q].ci = q;
      if (CAR2_LIST[q].mesh) CAR2_LIST[q].mesh.visible = false;
    }
  }
  function buildTraffic() {
    for (var i = 0; i < 46; i++) {
      var kind = i % 9;
      var mesh;
      if (kind === 7) {
        mesh = new THREE.Group();
        mesh.scale.setScalar(0.78);
        TUKTRAFFIC.push(mesh);
        scene.add(mesh);
      } else {
        mesh = new THREE.Mesh(carGeo(kind, Math.floor(Math.random() * 997)), vcMat());
        mesh.castShadow = true;
        scene.add(mesh);
      }
      TRAFFIC.push({
        mesh: mesh,
        kind: kind,
        s: (function () { var s0 = rnd(0, trackLen); if (s0 < 200 && Math.random() < 0.72) s0 = rnd(200, trackLen); return s0; })(),
        lat: pick([-3.4, -1.7, 1.7, 3.4]),
        dir: 0,
        spd: rnd(9, 19),
        len: kind === 6 ? 5.4 : (kind === 8 ? 5.0 : (kind === 7 ? 2.9 : 4.4)),
        wid: kind === 6 ? 2.2 : (kind === 7 ? 1.6 : 2.0),
        cool: 0
      });
      TRAFFIC[TRAFFIC.length - 1].dir = TRAFFIC[TRAFFIC.length - 1].lat < 0 ? 1 : -1;
    }
  }

  // ---------------- fares ----------------
  var FARES = [];
  function passengerGeo() {
    return mergeParts([
      { g: BOX, p: [0, 0.55, 0], s: [0.42, 0.85, 0.3], c: 0x3a4a6a },
      { g: BOX, p: [0, 1.12, 0], s: [0.3, 0.3, 0.3], c: 0xd9a06a },
      { g: BOX, p: [0, 0.08, 0], s: [0.44, 0.16, 0.34], c: 0x2a2a33 }
    ]);
  }
  var PASS_GEO = passengerGeo();
  var RING_GEO = new THREE.TorusGeometry(1.1, 0.10, 6, 18);
  RING_GEO.rotateX(Math.PI / 2);

  function spawnFare() {
    var side = Math.random() < 0.5 ? -1 : 1;
    var sPos = (player.s + rnd(70, 150)) % trackLen;
    var g = new THREE.Group();
    var pm = new THREE.Mesh(PASS_GEO, vcMat());
    pm.castShadow = true;
    g.add(pm);
    var ring = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ color: 0x6ef2b0, transparent: true, opacity: 0.9 }));
    ring.position.y = 0.24;
    g.add(ring);
    scene.add(g);
    FARES.push({
      s: sPos, lat: side * (CFG.roadW / 2 + 1.3), state: 'wait', value: rndi(12, 38) + capLvl * 8,
      destS: (sPos + rnd(90, 200)) % trackLen, mesh: g, ring: ring, t: 0
    });
  }
  function spawnDestMarker() {
    var g = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.06, 16),
      new THREE.MeshBasicMaterial({ color: 0x6ef2b0, transparent: true, opacity: 0.55 }));
    scene.add(g);
    return g;
  }

  // ---------------- palette ----------------
  var pal = PAL[0];
  var TOD_IDX = -1, TOD_FORCE = null;
  function todTick() {
    var h = TOD_FORCE !== null ? TOD_FORCE : ((gameMin / 60) % 24);
    var idx = (h >= 19.5 || h < 5.0) ? 2 : ((h >= 17.0 || (h >= 5.0 && h < 6.5)) ? 1 : 0);
    if (idx !== TOD_IDX) {
      TOD_IDX = idx;
      try { applyPalette(idx); } catch (eTod) {}
      try {
        var f = idx === 2 ? 0.46 : (idx === 1 ? 0.82 : 1.0);
        var seen = [];
        scene.traverse(function (o) {
          if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
          var m = o.material;
          if (m.map && m.type === 'MeshBasicMaterial' && m.userData && !m.userData.noTint) {
            if (seen.indexOf(m) < 0) { seen.push(m); m.color.setScalar(f); m.needsUpdate = true; }
          }
        });
        console.log('TOD tint f=' + f + ' mats=' + seen.length);
      } catch (eTint) {}
      try { if (typeof hudSync === 'function') hudSync(); } catch (eTod2) {}
    }
  }
  function applyPalette(idx) {
    pal = PAL[idx % PAL.length];
    scene.fog.color.setHex(pal.fog);
    scene.fog.near = pal.night ? 70 : 115;
    scene.fog.far = pal.night ? 300 : 420;
    scene.background = SKYDOME ? null : new THREE.Color(pal.sky);
    sun.color.setHex(pal.sun);
    sun.intensity = pal.sunI;
    amb.color.setHex(pal.amb);
    amb.intensity = pal.ambI;
    hemi.color.setHex(pal.skyTop);
    hemi.groundColor.setHex(pal.ground);
    hemi.intensity = pal.night ? 0.5 : 0.34;
    if (GROUND) GROUND.material.color.setHex(pal.night ? 0x2b2c30 : 0x8e8a82);
    try {
      if (typeof CO !== 'undefined' && CO.i > 0 && !pal.night) {
        var cg = CO_LIST[CO.i];
        if (GROUND && cg.ground) GROUND.material.color.setHex(cg.ground);
        if (ROAD && cg.road) ROAD.material.color.setHex(cg.road);
      }
    } catch (eCO3) {}
    try {
      if (BLD) BLD.material.color.setHex(pal.night ? 0x5b6478 : 0xffffff);
      if (GROUND) GROUND.material.color.setHex(pal.night ? 0x2a2e38 : 0xffffff);
      if (ROAD) ROAD.material.color.setHex(pal.night ? 0x24272f : 0xffffff);
    } catch (eNightTint) {}
    if (WINS) WINS.visible = pal.night;
    for (var _sg = 0; _sg < SHOPGLOW.length; _sg++) SHOPGLOW[_sg].visible = pal.night;
    if (LAMP_GLOW) LAMP_GLOW.visible = pal.lamps > 0.2;
    if (ADGLOW) ADGLOW.material.opacity = pal.night ? 0.55 : 0.0;
    if (POOLS) POOLS.visible = pal.lamps > 0.2;
    if (REFL) REFL.visible = pal.night && QUAL.refl;
    if (TUK) {
      TUK.userData.glowMat.opacity = pal.night ? 0.85 : 0.0;
      TUK.userData.coneMat.opacity = 0.0;
      if (TUK.userData.poolMat) TUK.userData.poolMat.opacity = pal.night ? 0.55 : 0.0;
    }
    BLOOM_STR = pal.night ? 1.25 : (pal.lamps > 0.2 ? 0.6 : 0.32);
    tintSky();
    for (var i = 0; i < SIGNS.length; i++) {
      SIGNS[i].material.color.setRGB(1, 1, 1).multiplyScalar(pal.night ? 1.0 : 0.92);
      if (pal.night) SIGNS[i].material.color.setHex(0xfff0c0);
    }
  }

  // ---------------- normal maps (generated from the painted height) ----------------
  function normalFrom(tex, strength, repX, repY) {
    var src = tex.image, nw = 256, nh = 256;
    var c = document.createElement('canvas'); c.width = nw; c.height = nh;
    var cx = c.getContext('2d');
    cx.drawImage(src, 0, 0, nw, nh);
    var d = cx.getImageData(0, 0, nw, nh).data;
    var out = cx.createImageData(nw, nh), o = out.data;
    var lum = new Float32Array(nw * nh);
    for (var i = 0; i < nw * nh; i++) lum[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
    for (var y = 0; y < nh; y++) {
      for (var x = 0; x < nw; x++) {
        var xl = lum[y * nw + ((x - 1 + nw) % nw)], xr = lum[y * nw + ((x + 1) % nw)];
        var yu = lum[((y - 1 + nh) % nh) * nw + x], yd = lum[((y + 1) % nh) * nw + x];
        var nx = (xl - xr) * strength, ny = (yu - yd) * strength, nz = 1;
        var len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        var q = (y * nw + x) * 4;
        o[q] = (nx / len * 0.5 + 0.5) * 255;
        o[q + 1] = (ny / len * 0.5 + 0.5) * 255;
        o[q + 2] = (nz / len * 0.5 + 0.5) * 255;
        o[q + 3] = 255;
      }
    }
    cx.putImageData(out, 0, 0);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.copy(tex.repeat);
    return t;
  }
  var N_ASPHALT = normalFrom(TEX_ASPHALT, 2.4);
  var N_PAVE = normalFrom(TEX_PAVE, 2.0);
  var N_SAND = normalFrom(TEX_SAND, 1.5);
  var N_FACADE = (window.TEX2 && TEX2.brick) ? [null, null, null, null] : [normalFrom(TEX_FACADE[0], 3.2), normalFrom(TEX_FACADE[1], 3.2), normalFrom(TEX_FACADE[2], 3.2), normalFrom(TEX_FACADE[3], 3.2)];
  FORECOURT_MAT = new THREE.MeshPhongMaterial({ map: TEX_FORECOURT, normalMap: N_PAVE, normalScale: new THREE.Vector2(0.8, 0.8), shininess: 4, specular: 0x101418 });

  // ---------------- player + camera ----------------
  var player = { s: 0, lat: 0, spd: 0, steer: 0, dir: 1 };
  var gas = false, brake = false;
  var camPos = new THREE.Vector3(0, 6, 14), camLook = new THREE.Vector3();
  var tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

  function resetRun(lv) {
    level = lv;
    score = 0; money = 0; stars = 0; faresDone = 0; damage = 0;
    moneyShown = 0; ratingSum = 0; ratingN = 0; gameMin = 17 * 60; ACTIVE = null; ORDERS = [];
    for (var fi2 = FARES.length - 1; fi2 >= 0; fi2--) { scene.remove(FARES[fi2].mesh); if (FARES[fi2].dest) scene.remove(FARES[fi2].dest); if (FARES[fi2].beam) scene.remove(FARES[fi2].beam); }
    FARES.length = 0;
    fuel = 100; energy = 100; engineLvl = 0; capLvl = 0; paintLvl = 0; applyUpgrades();
    fuelWarned = false; closePlace(); if (TUK && TUK.userData.bodyMat) TUK.userData.bodyMat.color.setHex(0xffffff);
    player.s = 0; player.lat = 0; player.spd = 0; player.steer = 0;
    distM = 0; shakeT = 0; flashT = 0; invuln = 0;
    for (var i = 0; i < FARES.length; i++) scene.remove(FARES[i].mesh);
    FARES = [];
    applyPalette(LVLS[lv - 1].pal);
    refillOrders();
    hudSync();
    setTimeout(function () { if (state === 'play' && !ACTIVE && !openPlaceId && !/[?&]nophone=1/.test(location.search)) openPhone(); }, 1200);
  }

  function hitCar(car) {
    if (invuln > 0) return;
    car.cool = 1.0;
    player.spd = Math.max(3, player.spd * 0.35);
    damage++; invuln = 1.0; shakeT = 0.5; flashT = 0.2;
    score = Math.max(0, score - 40);
    if (vibOn && navigator.vibrate) { try { navigator.vibrate(60); } catch (e) {} }
    beep(90, 0.18, 'sawtooth', 0.14);
    if (damage >= 16) endGame('التوك توك خرب — محتاج ورشة');
  }

  function updateWhere() {
    if (!WHERE_LIST.length) return;
    var i2 = Math.floor(((player.s % trackLen) + trackLen) % trackLen / WHERE_SEG);
    if (i2 >= WHERE_LIST.length) i2 = WHERE_LIST.length - 1;
    if (i2 === WHERE_IDX) return;
    WHERE_IDX = i2;
    if (!WHERE_DIV) {
      WHERE_DIV = document.createElement('div');
      WHERE_DIV.id = 'whereLbl';
      WHERE_DIV.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:150px;z-index:45;' +
        'font-family:inherit;font-size:11px;font-weight:800;color:#ffe2b0;background:rgba(12,10,24,.66);' +
        'padding:5px 13px;border-radius:13px;border:1px solid rgba(255,210,140,.28);pointer-events:none;' +
        'white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.35)';
      document.body.appendChild(WHERE_DIV);
      whereVis();
    }
    WHERE_DIV.textContent = 'أنت في: ' + WHERE_LIST[i2].name + ' — ' + WHERE_GOV;
  }
  function update(dt) {
    updateWhere();
    try { v2AudioTick(dt); } catch (eA) {}
    _pf.n++;
    if (_pf.n % 20 === 0) { try { document.documentElement.setAttribute('data-perf', (renderer.info.render.calls) + 'calls ' + (renderer.info.render.triangles) + 'tris'); } catch (e) {} }
    if (state === 'pause') return;

    if (state === 'menu') {
      // slow orbit around the parked tuk-tuk
      var t = performance.now() / 1000;
      var pp = posAt(player.s, player.lat);
      TUK.position.copy(pp.pos);
      TUK.rotation.set(0, Math.atan2(pp.tan.x, pp.tan.z), 0);
      var r = 9 + Math.sin(t * 0.3) * 1.2;
      var a = t * 0.28;
      camPos.set(pp.pos.x + Math.sin(a) * r * camDist, 3.6 * (0.55 + 0.45 * camDist), pp.pos.z + Math.cos(a) * r * camDist);
      camera.position.copy(camPos);
      camLook.copy(pp.pos).setY(1.3);
      camera.lookAt(camLook);
      updateTraffic(dt, true);
    updateStreetLife(dt);
      updatePeds(dt, pp);
      ambTick(dt);
      return;
    }
    if (state === 'over') {
      player.spd *= Math.pow(0.1, dt);
      var pp2 = posAt(player.s, player.lat);
      TUK.position.copy(pp2.pos);
      TUK.rotation.set(0, Math.atan2(pp2.tan.x, pp2.tan.z) + player.steer * 0.12, 0);
      camPos.set(pp2.pos.x - pp2.tan.x * 9 * camDist, 4.2 * (0.55 + 0.45 * camDist), pp2.pos.z - pp2.tan.z * 9 * camDist);
      camera.position.lerp(camPos, 1 - Math.pow(0.02, dt));
      camera.lookAt(pp2.pos.x + pp2.tan.x * 6, 1.4, pp2.pos.z + pp2.tan.z * 6);
      return;
    }

    // ---- driving ----
    var maxS = maxNow();
    var throttle = gas && fuel > 0;
    if (throttle) player.spd += CFG.accel * dt * (energy < 18 ? 0.8 : 1);
    else if (!brake) player.spd = player.spd > 0 ? Math.max(0, player.spd - CFG.coast * dt)
                                                  : Math.min(0, player.spd + CFG.coast * dt);
    if (brake) {
      if (player.spd > 0.5) player.spd = Math.max(0, player.spd - CFG.brakeDec * dt);
      else player.spd = Math.max(-4.6, player.spd - 7.5 * dt);
    }
    player.spd = clamp(player.spd, -4.6, maxS);
    if (ON_FOOT) player.spd = clamp(player.spd, -2.6, 2.6);

    var sp = player.spd / CFG.maxSpeed;
    // steering: gentle input, self-centring, turn rate grows with speed, no turning on the spot
    if (Math.abs(steerTarget) < 0.02) player.steer += (0 - player.steer) * clamp(dt * 4.6, 0, 1);
    else player.steer += (steerTarget - player.steer) * clamp(dt * 5.4, 0, 1);
    var spAbs = Math.abs(player.spd);
    var grip = clamp((spAbs - 1.1) / 8.0, 0, 1);            // nothing happens under ~1.1 m/s
    var turnCap = 2.9 * Math.pow(grip, 0.9);                 // capped lateral speed, planted
    var dLat = ON_FOOT ? player.steer * 2.6 * dt : player.steer * turnCap * dt * (brake ? 0.55 : 1);
    if (player.spd < 0) dLat = -dLat;
    if ((player.dir || 1) < 0) dLat = -dLat;
    player.lat += dLat;
    var lim = CFG.roadW / 2 - 1.05;
    if (player.lat > lim) { player.lat = lim; }
    if (player.lat < -lim) { player.lat = -lim; }
    if (LANE_T !== null && !ON_FOOT) {
      var dlT = LANE_T - player.lat;
      var stepT = clamp(dt * 3.2, 0, 1);
      player.lat += dlT * stepT;
      if (Math.abs(dlT) < 0.12) { player.lat = LANE_T; LANE_T = null; }
    }

    player.s += player.spd * dt * (player.dir || 1);
    player.s = ((player.s % trackLen) + trackLen) % trackLen;
    try { coTick(); } catch (eCO) {}
    distM += Math.max(0, player.spd) * dt * 0.9;

    // fuel + energy
    fuel = Math.max(0, fuel - (0.26 + 0.62 * Math.max(0, sp)) * dt * (throttle ? 1 : 0.22));
    energy = Math.max(0, energy - (0.16 + 0.34 * Math.max(0, sp)) * dt);
    if (fuel <= 0 && !fuelWarned) { fuelWarned = true; toast('خلص البنزين — روح المحطة', '#ff9a6a'); beep(140, 0.25, 'sawtooth', 0.1); }
    if (fuel > 1) fuelWarned = false;

    var pp3 = posAt(player.s, player.lat);
    if (!ON_FOOT) {
    TUK.position.copy(pp3.pos);
    var yaw = Math.atan2(pp3.tan.x, pp3.tan.z) + ((player.dir || 1) < 0 ? Math.PI : 0) + player.steer * 0.10 * grip;
    TUK.rotation.set(0, yaw, -player.steer * 0.022 * grip);
    TUK.position.y = Math.sin(performance.now() / 90) * 0.015 * (0.3 + sp);
    if (TUK.userData.wheels) {
      var wl = TUK.userData.wheels;
      for (var wi = 0; wi < wl.length; wi++) {
        wl[wi].rotation.x -= player.spd * dt * 2.6;
        if (wl[wi].userData.front) wl[wi].rotation.y = player.steer * 0.42;
      }
    }
    }

    // camera chase
    var back = ON_FOOT ? 3.5 : (6.2 + sp * 1.8 + (openPlaceId ? 4.0 : 0)), high = ON_FOOT ? 2.3 : (2.85 + sp * 0.42 + (openPlaceId ? 1.2 : 0));
    var sideOff = ON_FOOT ? 1.05 : 0;
    var dirF = ON_FOOT ? 1 : (player.dir || 1);
    tmpA.set(pp3.pos.x - pp3.tan.x * back * dirF + pp3.nrm.x * sideOff - pp3.nrm.x * player.steer * (ON_FOOT ? 0.5 : 1.2), high,
             pp3.pos.z - pp3.tan.z * back * dirF + pp3.nrm.z * sideOff - pp3.nrm.z * player.steer * (ON_FOOT ? 0.5 : 1.2));
    var k = 1 - Math.pow(0.0009, dt);
    if (camPos.distanceTo(tmpA) > 12) k = 1;
    var framed = null;
    if (openPlaceId) {
      for (var pk = 0; pk < PLACES.length; pk++) {
        if (PLACES[pk].id === openPlaceId && PLACES[pk].mesh) framed = PLACES[pk];
      }
    }
    if (SITTING && SIT_POS) {
      var sfx = Math.sin(SIT_POS.face), sfz = Math.cos(SIT_POS.face);
      var srx = Math.cos(SIT_POS.face), srz = -Math.sin(SIT_POS.face);
      tmpA.set(SIT_POS.p.x - sfx * 3.4 - srx * 1.9, SIT_POS.p.y + 1.78, SIT_POS.p.z - sfz * 3.4 - srz * 1.9);
      camPos.lerp(tmpA, k);
      camera.position.copy(camPos);
      camera.lookAt(SIT_POS.p.x, SIT_POS.p.y + 0.72, SIT_POS.p.z);
    } else if (framed && !SITTING && framed.kind !== 'shop') {
      var fp = framed.mesh.position;
      var road = posAt(framed.s, 0).pos;
      if (ON_FOOT) {
        tmpA.set(road.x * 0.50 + fp.x * 0.50, 2.9, road.z * 0.50 + fp.z * 0.50);
        camPos.lerp(tmpA, k * 0.7);
        camera.position.copy(camPos);
        camera.lookAt(fp.x, 2.0, fp.z);
      } else {
        var _pr = posAt(framed.s, 0);
        tmpA.set(fp.x - _pr.nrm.x * (framed.side * 4.6) - _pr.tan.x * 3.2, 2.7,
                 fp.z - _pr.nrm.z * (framed.side * 4.6) - _pr.tan.z * 3.2);
        camPos.lerp(tmpA, k * 0.7);
        camera.position.copy(camPos);
        camera.lookAt(fp.x, 3.0, fp.z);
      }
    } else {
      camPos.lerp(tmpA, k);
      camera.position.copy(camPos);
      if (ON_FOOT) camera.lookAt(pp3.pos.x + pp3.tan.x * 10 + pp3.nrm.x * 0.15, 1.62, pp3.pos.z + pp3.tan.z * 10 + pp3.nrm.z * 0.15);
      else camera.lookAt(pp3.pos.x + pp3.tan.x * 11 * dirF, 1.55, pp3.pos.z + pp3.tan.z * 11 * dirF);
    }
    camera.fov = 64 + sp * 10;
    camera.updateProjectionMatrix();

    // sun follows player for tight shadows
    sun.position.set(pp3.pos.x + pal.sunPos[0], pal.sunPos[1], pp3.pos.z + pal.sunPos[2]);
    sun.target.position.copy(pp3.pos);
    sun.target.updateMatrixWorld();
    if (SUNSPR) SUNSPR.position.set(pp3.pos.x + pal.sunPos[0] * 2.4, pal.sunPos[1] * 2.6, pp3.pos.z + pal.sunPos[2] * 2.4);

    updateFoot(dt, pp3);
    updateTraffic(dt, false);
    updateFares(dt, pp3);
    updateOrders(dt);
    updatePeds(dt, pp3);
    updatePlaces(dt, pp3);
    ambTick(dt);
    if (invuln > 0) invuln -= dt;
    if (shakeT > 0) shakeT -= dt;
    if (flashT > 0) flashT -= dt;
    if (hornT > 0) hornT -= dt;
    updateEngine(sp);
    hudSync();
  }

  var _pkM = new THREE.Matrix4(), _pkQ = new THREE.Quaternion(), _pkP = new THREE.Vector3(), _pkS = new THREE.Vector3();
  function hideNearParked() {
    var P = window.__PARK, cam = camera.position;
    for (var i = 0; i < P.list.length; i++) {
      var it = P.list[i];
      var dx = it.x - cam.x, dz = it.z - cam.z;
      var near = (dx * dx + dz * dz) < 169; // 13 m
      if (P.hidden[i] === near) continue;
      P.hidden[i] = near;
      _pkP.set(it.x, it.y, it.z);
      _pkQ.setFromEuler(new THREE.Euler(0, it.ry || 0, 0));
      _pkS.set(near ? 0.0001 : it.sx, near ? 0.0001 : it.sy, near ? 0.0001 : it.sz);
      _pkM.compose(_pkP, _pkQ, _pkS);
      P.im.setMatrixAt(i, _pkM);
      P.im.instanceMatrix.needsUpdate = true;
    }
  }
  var _c2m = new THREE.Matrix4(), _c2q = new THREE.Quaternion(), _c2e = new THREE.Euler(), _c2s = new THREE.Vector3(1.9, 2.5, 2.5);
  function updateTraffic(dt, idle) {
    if (!CAR2_IM && MODELS_READY && MODELS.car2) buildCar2Inst();
    var half = CFG.roadW / 2;
    for (var i = 0; i < TRAFFIC.length; i++) {
      var c = TRAFFIC[i];
      if (c.cool > 0) c.cool -= dt;
      var cdir = c.dir || 1;
      c.s = ((c.s + c.spd * dt * (idle ? 0.6 : 1) * cdir) % trackLen + trackLen) % trackLen;
      var pp = posAt(c.s, c.lat);
      c.mesh.position.copy(pp.pos);
      c.mesh.rotation.y = Math.atan2(pp.tan.x, pp.tan.z) + (cdir < 0 ? Math.PI : 0);
      var dcam = c.mesh.position.distanceTo(camera.position);
      var _cfar = dcam <= QUAL.carFar;
      c.mesh.visible = dcam > 13 && _cfar;
      if (CAR2_IM && c.ci !== undefined) {
        _c2e.set(0, Math.atan2(pp.tan.x, pp.tan.z) + (cdir < 0 ? Math.PI : 0), 0, 'YXZ'); _c2q.setFromEuler(_c2e);
        _c2m.compose(pp.pos, _c2q, _c2s);
        if (dcam <= 13 || !_cfar) _c2m.makeScale(0.0001, 0.0001, 0.0001);
        for (var pi = 0; pi < CAR2_IM.length; pi++) {
          CAR2_IM[pi].setMatrixAt(c.ci, _c2m);
          CAR2_IM[pi].instanceMatrix.needsUpdate = true;
        }
      }
      if (window.__PARK && i === 0) hideNearParked();
      if (!idle && state === 'play') {
        var ds = Math.abs(((c.s - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5);
        var dl = Math.abs(c.lat - player.lat);
        if (ds < 2.6 && dl < 1.7 && c.cool <= 0) hitCar(c);
      }
    }
  }

  function updateFares(dt, pp) {
    for (var i = FARES.length - 1; i >= 0; i--) {
      var f = FARES[i];
      f.t += dt;
      if (f.state === 'wait') {
        var fp = posAt(f.s, f.lat);
        f.mesh.position.copy(fp.pos);
        f.mesh.rotation.y = Math.atan2(fp.tan.x, fp.tan.z);
        f.ring.material.opacity = 0.55 + 0.35 * Math.sin(f.t * 5);
        f.ring.scale.setScalar(1 + 0.10 * Math.sin(f.t * 5));
        var ds = Math.abs(((f.s - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5);
        if (ds < 4.2 && Math.abs(f.lat - player.lat) < 4.0) {
          f.state = 'carry';
          f.ring.material.color.setHex(0xffd75e);
          toast((f.name || 'الزبون') + ' ركب! وصّله لـ ' + (f.to || 'العنوان'), '#8ef0c0');
          beep(660, 0.09, 'square', 0.1);
          voiceBlip('hello');
          document.getElementById('objective').classList.remove('hide');
          document.getElementById('objective').textContent = 'وصّل لـ ' + (f.to || 'العنوان') + ' — ' + coM(f.value);
        }
      } else if (f.state === 'carry') {
        // hide the passenger, show destination ring
        if (!f.dest) { f.mesh.visible = false; f.dest = spawnDestMarker(); }
        var dp = posAt(f.destS, 0);
        f.dest.position.set(dp.pos.x, 0.24, dp.pos.z);
        f.dest.material.opacity = 0.4 + 0.25 * Math.sin(f.t * 4);
        var dd = Math.abs(((f.destS - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5);
        if (dd < 4.0) {
          deliverFare(f);
          return;
        }
      }
    }

  }

  // ---------------- audio ----------------
  var AC = null, engineOsc = null, engineGain = null, master = null;
  var busSfx = null, busAmb = null, busMus = null;
  var volSfx = (parseInt(store.get('vsfx', '85'), 10) || 0) / 100;
  var volAmb = (parseInt(store.get('vamb', '70'), 10) || 0) / 100;
  var volMus = (parseInt(store.get('vmus', '60'), 10) || 0) / 100;
  var muted = !sndOn;
  function audioInit() {
    if (AC) { if (AC.state === 'suspended') { try { AC.resume(); } catch (e) {} } return; }
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      AC = new C();
      master = AC.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(AC.destination);
      busSfx = AC.createGain(); busSfx.gain.value = volSfx; busSfx.connect(master);
      busAmb = AC.createGain(); busAmb.gain.value = volAmb; busAmb.connect(master);
      busMus = AC.createGain(); busMus.gain.value = volMus; busMus.connect(master);
      engineOsc = AC.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      var lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 6;
      engineGain = AC.createGain(); engineGain.gain.value = 0;
      engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(busSfx || master);
      engineOsc.start();
      ambienceInit();
    } catch (e) { AC = null; }
  }
  var brakePrev = false;
  function brakeRattle() {
    if (!AC || muted) return;
    var t0 = AC.currentTime, len = Math.floor(AC.sampleRate * 0.28);
    var buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.5;
    var src = AC.createBufferSource(); src.buffer = buf;
    var bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 3.2;
    var g = AC.createGain(); g.gain.value = 0.10;
    src.connect(bp); bp.connect(g); g.connect(busSfx || master);
    src.start(t0); src.stop(t0 + 0.3);
  }
  function updateEngine(sp) {
    if (!AC || !engineOsc) return;
    var brk = brake && Math.abs(sp) > 3;
    if (brk && !brakePrev) brakeRattle();
    brakePrev = brk;
    engineOsc.frequency.setTargetAtTime((48 + sp * 105) * (brk ? 0.82 : 1), AC.currentTime, 0.08);
    engineGain.gain.setTargetAtTime(state === 'play' ? 0.035 + sp * 0.07 : 0, AC.currentTime, 0.15);
    if (state === 'play' && radioOn && AC) radioStart(); else radioStop();
  }
  function beep(freq, dur, type, vol) {
    if (!AC) return;
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square'; o.frequency.value = freq;
    g.gain.value = vol || 0.1;
    o.connect(g); g.connect(busSfx || master);
    var t = AC.currentTime;
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.03);
  }

  // ---- customer voices, money, radio ----
  var radioOn = store.get('radio', '1') === '1', radioTimer = null;
  function voiceBlip(kind) {
    if (!AC || muted) return;
    var n = kind === 'thanks' ? 3 : 2;
    for (var i = 0; i < n; i++) {
      var t0 = AC.currentTime + i * 0.11;
      var o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 480 + Math.random() * 300; f.Q.value = 4;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(150 + Math.random() * 60, t0);
      o.frequency.linearRampToValueAtTime(115 + Math.random() * 45, t0 + 0.1);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.055, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
      o.connect(f); f.connect(g); g.connect(busSfx || master);
      o.start(t0); o.stop(t0 + 0.12);
    }
  }
  var SPEECH = {
    pick: ['على الله يا معلم', 'خدني من هنا لو سمحت', 'أنا مستعجل شوية', 'خد بالك من المطبات', 'يالا بينا يا أسطى'],
    done: ['تسلم إيدك يا معلم', 'ربنا يكرمك', 'شكراً، خليها عليا', 'الله ينور عليك']
  };
  function voiceSay(base) {
    if (!AC || muted) return;
    var n = 4 + Math.floor(Math.random() * 3);
    for (var i = 0; i < n; i++) {
      var t0 = AC.currentTime + i * 0.095;
      var o = AC.createOscillator(), g = AC.createGain(), f1 = AC.createBiquadFilter(), f2 = AC.createBiquadFilter();
      f1.type = 'bandpass'; f1.frequency.value = 430 + Math.random() * 260; f1.Q.value = 6;
      f2.type = 'bandpass'; f2.frequency.value = 1450 + Math.random() * 700; f2.Q.value = 8;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base + Math.random() * 30, t0);
      o.frequency.linearRampToValueAtTime(base * 0.86 + Math.random() * 20, t0 + 0.085);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.088);
      o.connect(f1); f1.connect(f2); f2.connect(g); g.connect(busSfx || master);
      o.start(t0); o.stop(t0 + 0.1);
    }
  }
  function speakLine(kind, tone, who) {
    var arr = SPEECH[kind] || SPEECH.pick;
    var txt = arr[Math.floor(Math.random() * arr.length)];
    var el = document.getElementById('speech');
    if (el) {
      el.textContent = (who ? who + ': ' : '') + txt;
      el.classList.add('on');
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.classList.remove('on'); }, 2700);
    }
    voiceSay(tone || 160);
  }
  function ching() {
    if (!AC || muted) return;
    var notes = [1245, 1660];
    for (var i = 0; i < 2; i++) {
      var t0 = AC.currentTime + i * 0.07;
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'triangle'; o.frequency.value = notes[i];
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.085, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g); g.connect(busSfx || master);
      o.start(t0); o.stop(t0 + 0.24);
    }
  }
  var radioStation = parseInt(store.get('rstation', '0'), 10) || 0;
  var RSTATIONS = ['شعبي بلدي', 'مهرجانات', 'كلاسيك مصري', 'موسيقى سيارات', 'طرب وأوتار', 'إيقاع صعيدي', 'راديو الأسطى'];
  var RCFG = [
    { sc: [0, 1, 4, 5, 7, 8, 11], sp: 0.34, lead: 'square', bass: 98, perc: [1, 0, 1, 1, 0, 1, 1, 0], lp: 2000, g: 0.024 },
    { sc: [0, 3, 5, 7, 10], sp: 0.19, lead: 'sawtooth', bass: 110, perc: [1, 1, 1, 1, 1, 1, 1, 1], lp: 3200, g: 0.020 },
    { sc: [0, 2, 3, 5, 7, 8, 10], sp: 0.30, lead: 'triangle', bass: 87, perc: [1, 0, 0, 1, 0, 0, 1, 0], lp: 1700, g: 0.026 },
    { sc: [0, 3, 7, 10, 12], sp: 0.22, lead: 'square', bass: 123, perc: [1, 0, 1, 0, 1, 0, 1, 0], lp: 2400, g: 0.018 },
    { sc: [0, 1, 5, 7, 8], sp: 0.40, lead: 'sine', bass: 82, perc: [1, 0, 0, 1, 0, 0, 0, 1], lp: 1400, g: 0.030 },
    { sc: [0, 2, 5, 7, 9], sp: 0.20, lead: 'triangle', bass: 92, perc: [1, 1, 0, 1, 1, 0, 1, 0], lp: 2200, g: 0.022 },
    { sc: [0, 4, 7, 11], sp: 0.26, lead: 'sawtooth', bass: 104, perc: [1, 0, 1, 1, 1, 0, 1, 1], lp: 1900, g: 0.020 }
  ];
  function radioTick() {
    if (!AC || muted || !radioOn || state !== 'play') return;
    var c = RCFG[radioStation % RCFG.length];
    if (!c) return;
    var t0 = AC.currentTime + 0.05, st = c.sp;
    for (var i = 0; i < 8; i++) {
      if (!c.perc[i]) continue;
      var tt = t0 + i * st;
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(i % 4 === 0 ? 168 : 120, tt);
      o.frequency.exponentialRampToValueAtTime(62, tt + 0.08);
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.05, tt + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.11);
      o.connect(g); g.connect(busMus || master);
      o.start(tt); o.stop(tt + 0.13);
    }
    var bo = AC.createOscillator(), bg = AC.createGain();
    bo.type = 'sine'; bo.frequency.value = c.bass;
    bg.gain.setValueAtTime(0.0001, t0);
    bg.gain.exponentialRampToValueAtTime(0.045, t0 + 0.04);
    bg.gain.exponentialRampToValueAtTime(0.0001, t0 + st * 7.4);
    bo.connect(bg); bg.connect(busMus || master);
    bo.start(t0); bo.stop(t0 + st * 8);
    for (var k = 0; k < 6; k++) {
      var tk = t0 + k * st * 1.25;
      var q = AC.createOscillator(), qg = AC.createGain(), qf = AC.createBiquadFilter();
      qf.type = 'lowpass'; qf.frequency.value = c.lp;
      q.type = c.lead;
      q.frequency.value = 196 * Math.pow(2, c.sc[(k * 3 + radioStation) % c.sc.length] / 12);
      qg.gain.setValueAtTime(0.0001, tk);
      qg.gain.exponentialRampToValueAtTime(c.g, tk + 0.03);
      qg.gain.exponentialRampToValueAtTime(0.0001, tk + st * 1.05);
      q.connect(qf); qf.connect(qg); qg.connect(busMus || master);
      q.start(tk); q.stop(tk + st * 1.15);
    }
  }
  function radioTalk() {
    // radio talk: fast formant babble, like a presenter speaking
    var base = 118;
    for (var i = 0; i < 11; i++) {
      var t0 = AC.currentTime + i * 0.17;
      var o = AC.createOscillator(), g = AC.createGain(), f1 = AC.createBiquadFilter(), f2 = AC.createBiquadFilter();
      f1.type = 'bandpass'; f1.frequency.value = 500 + Math.random() * 380; f1.Q.value = 5;
      f2.type = 'bandpass'; f2.frequency.value = 1500 + Math.random() * 900; f2.Q.value = 7;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base + Math.random() * 26, t0);
      o.frequency.linearRampToValueAtTime(base * 0.9, t0 + 0.14);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.032, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      o.connect(f1); f1.connect(f2); f2.connect(g); g.connect(busMus || master);
      o.start(t0); o.stop(t0 + 0.17);
    }
  }
  function radioStart() { if (radioTimer) return; radioTick(); radioTimer = setInterval(radioTick, 1700); }
  function radioStop() { if (radioTimer) { clearInterval(radioTimer); radioTimer = null; } }
  function setRadio(on) {
    radioOn = on; store.set('radio', on ? '1' : '0');
    var b = document.getElementById('tglRadio');
    if (b) { b.textContent = on ? 'شغال' : 'مقفول'; b.classList.toggle('on', on); }
    if (on && AC) radioStart(); else radioStop();
  }
  function horn() {
    if (V2A.ready && V2A.buf.horn) {
      try {
        var hb = V2A.ctx.createBufferSource();
        hb.buffer = V2A.buf.horn;
        hb.playbackRate.value = 0.92 + Math.random() * 0.22;
        var hg = V2A.ctx.createGain(); hg.gain.value = 0.55;
        hb.connect(hg); hg.connect(V2A.ctx.destination);
        hb.start(0);
        return;
      } catch (eH) {}
    }
    if (!AC) return;
    beep(420, 0.15, 'square', 0.09);
    setTimeout(function () { beep(330, 0.17, 'square', 0.08); }, 85);
  }

  // ---------------- HUD ----------------
  var elScore = document.getElementById('scoreV'), elMoney = document.getElementById('moneyV');
  var elLvl = document.getElementById('lvlV'), elDist = document.getElementById('distV'), elStars = document.getElementById('starsV');
  var elSpd = document.getElementById('spdVal'), elArc = document.getElementById('spdArc'), elDmg = document.getElementById('dmgFill');
  var elGear = document.getElementById('gearTxt'), elToast = document.getElementById('toast');
  function hudSync() {
    elScore.textContent = Math.floor(score);
    moneyShown += (money - moneyShown) * 0.16;
    if (Math.abs(money - moneyShown) < 0.6) moneyShown = money;
    elMoney.textContent = Math.floor(moneyShown * CUR_RATE);
    elLvl.textContent = level;
    elDist.textContent = Math.floor(distM);
    elStars.textContent = stars;
    var fv = document.getElementById('fuelV');
    if (fv) {
      fv.textContent = Math.round(clamp(fuel, 0, 100));
      var cf = document.getElementById('cFuel');
      if (cf) cf.className = 'glass chip' + (fuel < 20 ? ' low' : '');
    }
    var kmh = Math.round(Math.abs(player.spd) / CFG.maxSpeed * 120);
    var fEl = document.getElementById('fuelFill'), eEl = document.getElementById('energyFill');
    if (fEl) {
      fEl.style.width = clamp(fuel, 0, 100) + '%';
      fEl.style.background = fuel < 20 ? 'linear-gradient(90deg,#e0503a,#ff9a6a)' : 'linear-gradient(90deg,#d99b1e,#ffd75e)';
      eEl.style.width = clamp(energy, 0, 100) + '%';
      eEl.style.background = energy < 20 ? 'linear-gradient(90deg,#e0503a,#ff9a6a)' : 'linear-gradient(90deg,#2fbf74,#6ef2b0)';
    }
    mmDraw();
    elSpd.innerHTML = (player.spd < -0.4 ? 'R ' : '') + kmh + '<small>كم/س</small>';
    var frac = clamp(player.spd / CFG.maxSpeed, 0, 1);
    elArc.setAttribute('stroke-dashoffset', String(188 * (1 - frac)));
    elDmg.style.width = clamp(100 - damage * 6, 0, 100) + '%';
    elDmg.style.background = damage > 10 ? 'linear-gradient(90deg,#e0503a,#ff9a6a)' : 'linear-gradient(90deg,#2fbf74,#6ef2b0)';
    elGear.textContent = player.spd > 1 ? 'D' : 'P';
  }
  function toast(txt, color) {
    elToast.textContent = txt;
    elToast.style.color = color || '#ffe57a';
    elToast.classList.add('show');
    clearTimeout(elToast._t);
    elToast._t = setTimeout(function () { elToast.classList.remove('show'); }, 1200);
  }

  // ---------------- places ----------------
  var PLACES = [
    { id: 'garage', name: 'الورشة',    sub: 'تصليح وترقيات',  frac: 0.13, side: 1,  col: 0xe0563a, dark: 0x8c3322, sign: 'ورشة الأسطى رمضان' },
    { id: 'petrol', name: 'محطة البنزين', sub: 'تموين',       frac: 0.36, side: -1, col: 0x2f8fd0, dark: 0x1d5f8c, sign: 'بنزينة النيل' },
    { id: 'kiosk',  name: 'الكشك',     sub: 'أكل وشرب',       frac: 0.60, side: 1,  col: 0xe0a72a, dark: 0x9c7318, sign: 'كشك عم سيد',
      goods: [ { n: 'ساندويتش فول', c: 25, e: 45 }, { n: 'مياه ساقعة', c: 12, e: 20 }, { n: 'شيبسي', c: 10, e: 8 }, { n: 'عصير مانجا', c: 18, e: 22 } ] },
    { id: 'cafe',   name: 'القهوة',    sub: 'شاي وقعدة',      frac: 0.84, side: -1, col: 0x3a9e6a, dark: 0x256b46, sign: 'قهوة الحاج عبدو', sit: true,
      goods: [ { n: 'شاي بالنعناع', c: 15, e: 30 }, { n: 'قهوة تركي', c: 20, e: 34 }, { n: 'حاجة حلوة', c: 25, e: 26 }, { n: 'شيشة', c: 30, e: 12, sc: 30 } ] },
    { id: 'pharm',  kind: 'shop', name: 'صيدلية', sub: 'دوا وعلاج', frac: 0.05, side: -1, col: 0x2f9e6a, sign: 'صيدلية النور',
      goods: [ { n: 'علبة مسكن', c: 30, e: 40 }, { n: 'شراب برد', c: 45, e: 55 }, { n: 'فيتامينات', c: 60, e: 70 }, { n: 'لزقة جروح', c: 15, e: 15 } ] },
    { id: 'groc',   kind: 'shop', name: 'بقالة', sub: 'أكل البيت', frac: 0.25, side: 1, col: 0xd8a01e, sign: 'بقالة الأسطى حسن',
      goods: [ { n: 'كيلو أرز', c: 35, e: 30 }, { n: 'زيت لتر', c: 55, e: 25 }, { n: 'بيض', c: 40, e: 30 }, { n: 'شاي علبة', c: 50, e: 25 }, { n: 'سكر', c: 25, e: 18 } ] },
    { id: 'bakery', kind: 'shop', name: 'المخبز', sub: 'عيش طازة', frac: 0.47, side: -1, col: 0xc06a2a, sign: 'مخبز أبو سنة',
      goods: [ { n: 'عيش بلدي', c: 10, e: 28 }, { n: 'فينو', c: 15, e: 24 }, { n: 'كرواسون', c: 20, e: 22 }, { n: 'كيكة', c: 35, e: 30 } ] },
    { id: 'barber', kind: 'shop', name: 'الحلاق', sub: 'حلاقة وتهذيب', frac: 0.72, side: 1, col: 0x3f6fb0, sign: 'حلاق الأسطى كريم',
      goods: [ { n: 'حلاقة شعر', c: 40, e: 20, sc: 60 }, { n: 'حلاقة دقن', c: 25, e: 15, sc: 40 }, { n: 'ماسك وش', c: 35, e: 25, sc: 40 } ] },
    { id: 'mobile', kind: 'shop', name: 'موبايلات', sub: 'خطوط وشواحن', frac: 0.93, side: -1, col: 0x8a4ab0, sign: 'موبايلات الريان جولد',
      goods: [ { n: 'شاحن سريع', c: 90, e: 10, sc: 50 }, { n: 'خط جديد', c: 60, e: 10, sc: 40 }, { n: 'سماعة', c: 120, e: 10, sc: 70 }, { n: 'جراب', c: 45, e: 5, sc: 20 } ] },
    { id: 'fruits', kind: 'shop', name: 'الخضار والفاكهة', sub: 'طازة كل يوم', frac: 0.16, side: -1, col: 0x3f8f3a, sign: 'خضار عم صابر',
      goods: [ { n: 'كيلو طماطم', c: 18, e: 25 }, { n: 'كيلو موز', c: 30, e: 30 }, { n: 'كيلو بطاطس', c: 15, e: 22 }, { n: 'خيار', c: 12, e: 15 } ] },
    { id: 'hardware', kind: 'shop', name: 'الحداد والأدوات', sub: 'كل حاجة للبيت', frac: 0.31, side: 1, col: 0x6b6f77, sign: 'حداد الأسطى مجدي',
      goods: [ { n: 'مفتاح إنجليزي', c: 75, e: 8, sc: 40 }, { n: 'مسامير', c: 20, e: 30 }, { n: 'شاكوش', c: 65, e: 10, sc: 35 }, { n: 'سلك', c: 35, e: 20 } ] },
    { id: 'tailor', kind: 'shop', name: 'الترزي', sub: 'خياطة وتعديل', frac: 0.55, side: -1, col: 0x8a3f6b, sign: 'ترزي الأسطى نبيل',
      goods: [ { n: 'تضييق بنطلون', c: 60, e: 15, sc: 50 }, { n: 'تغيير سوستة', c: 40, e: 20, sc: 40 }, { n: 'قص قميص', c: 90, e: 12, sc: 60 } ] },
    { id: 'butcher', kind: 'shop', name: 'الجزار', sub: 'لحمة طازة', frac: 0.66, side: 1, col: 0xa8323a, dark: 0x6f1f26, sign: 'جزار الأسطى سيد',
      goods: [ { n: 'كيلو لحمة', c: 240, e: 18 }, { n: 'فراخ كيلو', c: 130, e: 20 }, { n: 'كبدة', c: 90, e: 14 }, { n: 'سجق', c: 110, e: 16 } ] },
    { id: 'juice', kind: 'shop', name: 'عصير وقصب', sub: 'ساقع وطازة', frac: 0.78, side: 1, col: 0xd06a2a, sign: 'عصير الأسطة سمير',
      goods: [ { n: 'قصب كبير', c: 20, e: 30 }, { n: 'عصير برتقان', c: 25, e: 26 }, { n: 'ليمون بالنعناع', c: 22, e: 24 }, { n: 'مانجا', c: 30, e: 20 } ] }
  ];
  var SHOPS5 = true;
  if (!SHOPS5) PLACES = PLACES.filter(function (p) { return p.kind !== 'shop'; });
  var GOODCOLS = [0xd8443a, 0x2f8fd0, 0x2f9e5f, 0xe0a72a, 0x8a4ab0, 0xf0efe8, 0x3a9e6a];
  var PLACE_AT = [];
  function placeLayout() {
    for (var i = 0; i < PLACES.length; i++) {
      var pl = PLACES[i];
      pl.s = trackLen * pl.frac;
      pl.lat = pl.side * (CFG.roadW / 2 + CFG.kerbW + CFG.walkW + (pl.kind === 'shop' ? 1.2 : 5.0));
      PLACE_AT.push({ s: pl.s, x: 0, z: 0 });
    }
  }
  function buildPlaces() {
    for (var i = 0; i < PLACES.length; i++) {
      var pl = PLACES[i];
      var pp = posAt(pl.s, pl.lat);
      PLACE_AT[i].x = pp.pos.x; PLACE_AT[i].z = pp.pos.z;
      var g = new THREE.Group();
      g.position.copy(pp.pos);
      g.rotation.y = Math.atan2(pp.tan.x, pp.tan.z) + (pl.side > 0 ? -Math.PI / 2 : Math.PI / 2);
      var parts = [];
      if (pl.id === 'garage') {
        // open-fronted workshop: walls + roof, so the inside is visible from the street
        parts.push({ g: BOX, p: [0, 2.4, -3.35], s: [9, 4.8, 0.4], c: 0xbfae95 });
        parts.push({ g: BOX, p: [-4.3, 2.4, 0], s: [0.4, 4.8, 7], c: 0xb5a48b });
        parts.push({ g: BOX, p: [4.3, 2.4, 0], s: [0.4, 4.8, 7], c: 0xb5a48b });
        parts.push({ g: BOX, p: [0, 4.75, 0], s: [9.2, 0.5, 7.4], c: 0x8c7d67 });
        parts.push({ g: BOX, p: [0, 0.10, 0], s: [8.8, 0.20, 6.9], c: 0x6f6a62 });
        parts.push({ g: BOX, p: [0, 3.55, 3.42], s: [5.6, 0.5, 0.30], c: 0x6d6a63 });
        parts.push({ g: BOX, p: [-3.2, 1.9, 3.42], s: [1.6, 3.8, 0.30], c: 0xbfae95 });
        parts.push({ g: BOX, p: [3.2, 1.9, 3.42], s: [1.6, 3.8, 0.30], c: 0xbfae95 });
        // car raised on a jack inside the doorway
        parts.push({ g: BOX, p: [-0.5, 1.62, 1.35], s: [1.85, 0.55, 3.6], c: 0x2c3e50 });
        parts.push({ g: BOX, p: [-0.5, 2.00, 1.10], s: [1.70, 0.52, 1.9], c: 0x2c3e50 });
        parts.push({ g: BOX, p: [-0.5, 2.02, 0.45], s: [1.52, 0.40, 1.35], c: 0x0f1a24 });
        parts.push({ g: CYL, p: [-0.5, 1.00, 1.35], s: [0.10, 0.85, 0.10], c: 0x8a8f96 });
        parts.push({ g: BOX, p: [-0.5, 0.42, 1.35], s: [0.75, 0.14, 0.75], c: 0x5c6168 });
        parts.push({ g: CYL, p: [1.15, 0.44, 2.15], s: [0.36, 0.20, 0.36], r: [0, 0, Math.PI / 2], c: 0x14141a });
        parts.push({ g: CYL, p: [1.15, 0.44, -0.10], s: [0.36, 0.20, 0.36], r: [0, 0, Math.PI / 2], c: 0x14141a });
        // stacked tyres, oil drums, tool board, workbench
        for (var tq = 0; tq < 3; tq++) parts.push({ g: CYL, p: [3.3, 0.16 + tq * 0.30, 2.5], s: [0.36, 0.26, 0.36], c: 0x14141a });
        parts.push({ g: CYL, p: [3.7, 0.45, -0.7], s: [0.30, 0.9, 0.30], c: 0x2f6f4f });
        parts.push({ g: CYL, p: [3.0, 0.45, -1.3], s: [0.30, 0.9, 0.30], c: 0xb0603a });
        parts.push({ g: BOX, p: [0, 2.95, 3.30], s: [3.4, 1.0, 0.10], c: 0x6d5535 });
        for (var tz = 0; tz < 5; tz++) parts.push({ g: BOX, p: [-1.2 + tz * 0.6, 2.95, 3.22], s: [0.07, 0.52, 0.06], c: 0xb8bcc4 });
        parts.push({ g: BOX, p: [-2.6, 0.90, 0.5], s: [1.5, 0.12, 0.7], c: 0x8a6a3a });
        parts.push({ g: BOX, p: [-2.6, 0.45, 0.5], s: [1.3, 0.9, 0.10], c: 0x6d5334 });
        parts.push({ g: BOX, p: [-2.6, 1.02, 0.5], s: [0.30, 0.16, 0.30], c: 0x4a4f57 });
      } else if (pl.id === 'petrol') {
        parts.push({ g: BOX, p: [0, 4.3, 0], s: [11, 0.45, 8], c: 0xf2f4f6 });
        for (var q = 0; q < 4; q++) {
          parts.push({ g: BOX, p: [q < 2 ? -4.6 : 4.6, 2.15, q % 2 ? -3 : 3], s: [0.4, 4.3, 0.4], c: 0xd7dbe0 });
        }
        parts.push({ g: BOX, p: [0, 1.0, -3.4], s: [1.6, 2.0, 1.0], c: 0xd8443a });
        parts.push({ g: BOX, p: [0, 2.05, -3.4], s: [1.8, 0.4, 1.2], c: 0xf0f2f4 });
        // pumps with screens + hoses
        parts.push({ g: BOX, p: [-2.6, 1.05, -0.6], s: [1.0, 1.9, 0.7], c: 0xe8eaec });
        parts.push({ g: BOX, p: [2.6, 1.05, -0.6], s: [1.0, 1.9, 0.7], c: 0xe8eaec });
        parts.push({ g: BOX, p: [-2.6, 1.55, -0.25], s: [0.6, 0.5, 0.08], c: 0x101820 });
        parts.push({ g: BOX, p: [2.6, 1.55, -0.25], s: [0.6, 0.5, 0.08], c: 0x101820 });
        parts.push({ g: CYL, p: [-2.2, 1.05, -0.85], s: [0.09, 1.2, 0.09], c: 0x1b1b20 });
        parts.push({ g: CYL, p: [2.2, 1.05, -0.85], s: [0.09, 1.2, 0.09], c: 0x1b1b20 });
        // price board + air unit
        parts.push({ g: BOX, p: [-4.4, 2.2, 1.6], s: [1.4, 2.4, 0.12], c: 0x1d3f66 });
        parts.push({ g: BOX, p: [4.2, 0.9, 1.4], s: [0.7, 1.6, 0.6], c: 0x2f8fd0 });
      } else if (pl.id === 'kiosk') {
        parts.push({ g: BOX, p: [0, 1.3, 0], s: [3.2, 2.6, 2.8], c: 0xd9b98a });
        parts.push({ g: BOX, p: [0, 2.75, 0], s: [3.9, 0.25, 3.4], c: 0xb03a2e });
        parts.push({ g: BOX, p: [0, 1.5, 1.45], s: [2.2, 1.0, 0.12], c: 0x2a2f38 });
        parts.push({ g: BOX, p: [1.9, 0.5, 0.6], s: [0.7, 1.0, 0.7], c: 0x8a6a3a });
        // shelves of drinks behind the counter
        for (var sh = 0; sh < 3; sh++) {
          parts.push({ g: BOX, p: [0, 0.75 + sh * 0.55, -0.9], s: [2.4, 0.08, 0.4], c: 0xb9a07c });
          parts.push({ g: BOX, p: [-0.7, 0.95 + sh * 0.55, -0.9], s: [0.22, 0.32, 0.22], c: 0xd8443a });
          parts.push({ g: BOX, p: [0.1, 0.95 + sh * 0.55, -0.9], s: [0.22, 0.32, 0.22], c: 0x2f8fd0 });
          parts.push({ g: BOX, p: [0.9, 0.95 + sh * 0.55, -0.9], s: [0.22, 0.32, 0.22], c: 0x2f9e5f });
        }
        // crates of water by the door
        parts.push({ g: BOX, p: [-1.6, 0.24, 1.6], s: [0.8, 0.45, 0.55], c: 0x2f6f9e });
        parts.push({ g: BOX, p: [-1.6, 0.68, 1.6], s: [0.8, 0.42, 0.55], c: 0x2f6f9e });
      } else if (pl.kind === 'shop') {
        // shallow open-fronted booth sitting on the pavement edge, like the kiosk
        parts.push({ g: BOX, p: [0, 1.55, -0.15], s: [4.8, 3.1, 2.6], c: 0xdcc9a8 });
        parts.push({ g: BOX, p: [0, 3.22, -0.15], s: [5.3, 0.3, 3.0], c: 0x9c8467 });
        parts.push({ g: BOX, p: [0, 1.45, 1.16], s: [4.0, 2.3, 0.10], c: 0x1e242b });
        parts.push({ g: BOX, p: [0, 0.55, 1.30], s: [4.4, 0.95, 0.55], c: 0x8a6a3a });
        parts.push({ g: BOX, p: [0, 1.06, 1.30], s: [4.5, 0.10, 0.60], c: 0xcfd6cf });
        for (var aw = 0; aw < 7; aw++) {
          parts.push({ g: BOX, p: [-2.1 + aw * 0.7, 2.62, 1.72], s: [0.7, 0.12, 1.15], c: aw % 2 ? 0xf4f1e6 : pl.col });
        }
        for (var rr = 0; rr < 3; rr++) {
          parts.push({ g: BOX, p: [0, 0.72 + rr * 0.60, 0.55], s: [3.6, 0.08, 0.5], c: 0xb9a07c });
          for (var cc = 0; cc < 5; cc++) {
            parts.push({ g: BOX, p: [-1.45 + cc * 0.72, 0.92 + rr * 0.60, 0.55], s: [0.26, 0.34, 0.26], c: GOODCOLS[(cc + rr * 2) % GOODCOLS.length] });
          }
        }
        parts.push({ g: BOX, p: [-2.1, 0.9, 1.25], s: [0.45, 1.8, 0.45], c: 0x6d5334 });
        try {
          var _glow = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 2.35), new THREE.MeshBasicMaterial({ color: 0xffb469 }));
          _glow.position.set(0, 1.32, -1.32); _glow.visible = false;
          g.add(_glow); SHOPGLOW.push(_glow);
        } catch (eGl1) {}
        parts.push({ g: CYL, p: [2.0, 0.32, 1.35], s: [0.32, 0.64, 0.32], c: 0x2f6f9e });
      } else {
        parts.push({ g: BOX, p: [0, 2.0, 0], s: [7.5, 4.0, 6], c: 0xcfae86 });
        parts.push({ g: BOX, p: [0, 4.2, 0], s: [8.1, 0.4, 6.6], c: 0x9c8467 });
        for (var t2 = 0; t2 < 3; t2++) {
          parts.push({ g: CYL, p: [-2.2 + t2 * 2.2, 0.42, 3.6], s: [0.9, 0.85, 0.9], c: 0x8d6e4a });
          parts.push({ g: CYL, p: [-2.2 + t2 * 2.2, 0.85, 3.6], s: [0.95, 0.08, 0.95], c: 0xe8e2d4 });
        }
        parts.push({ g: BOX, p: [0, 3.0, 3.2], s: [7.2, 0.2, 2.2], c: 0x2d7a46 });
        try {
          var _glow2 = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.2), new THREE.MeshBasicMaterial({ color: 0xffc07a }));
          _glow2.position.set(0, 1.5, 2.85); _glow2.visible = false;
          g.add(_glow2); SHOPGLOW.push(_glow2);
        } catch (eGl2) {}
        // tables and stools on the pavement
        for (var tb = 0; tb < 3; tb++) {
          var tx = -2.4 + tb * 2.4;
          parts.push({ g: CYL, p: [tx, 0.72, 3.9], s: [0.45, 0.07, 0.45], c: 0x6d5334 });
          parts.push({ g: CYL, p: [tx, 0.36, 3.9], s: [0.06, 0.72, 0.06], c: 0x4a4f57 });
          parts.push({ g: CYL, p: [tx - 0.8, 0.24, 4.3], s: [0.20, 0.48, 0.20], c: 0x8a6a3a });
          parts.push({ g: CYL, p: [tx + 0.8, 0.24, 3.5], s: [0.20, 0.48, 0.20], c: 0x8a6a3a });
          parts.push({ g: CYL, p: [tx + 0.25, 0.86, 4.05], s: [0.05, 0.16, 0.05], c: 0xcfd6cf });
        }
      }
      var mesh = new THREE.Mesh(mergeParts(parts), vcMat());
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
      // sign
      var tex = signTexture(pl.sign || pl.name, '#' + ('000000' + pl.col.toString(16)).slice(-6), '#fffdf2');
      var sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.0), new THREE.MeshBasicMaterial({ map: tex }));
      sign.position.set(0, pl.kind === 'shop' ? 3.62 : (pl.id === 'petrol' ? 4.9 : 5.4), 0);
      sign.rotation.y = Math.PI;
      g.add(sign);
      var sign2 = sign.clone();
      sign2.position.z = -0.05;
      g.add(sign2);
      // Al-Rayan poster on the facade
      var poster = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.95),
        new THREE.MeshBasicMaterial({ map: brandTexture() }));
      poster.position.set(-3.2, 2.35, 3.60);
      g.add(poster);
      // marker beam
      var beamMat = new THREE.MeshBasicMaterial({ color: pl.col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
      var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 12, 8, 1, true), beamMat);
      beam.position.set(pl.side > 0 ? -2 : 2, 6, 0);
      g.add(beam);
      // forecourt apron removed: it kept landing on the carriageway
      // floor ring on the road side
      var ring = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.6, 20),
        new THREE.MeshBasicMaterial({ color: pl.col, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pl.side > 0 ? -6.2 : 6.2, 0.22, 0);
      g.add(ring);
      pl.mesh = g; pl.beam = beam; pl.ring = ring;
      scene.add(g);
    }
  }

  function maxNow() {
    var m = CFG.maxSpeed + engineLvl * 3.4;
    m *= (1 - damage * 0.02);
    if (energy < 18) m *= 0.72;
    return Math.max(7, m);
  }

  // ---- place panel ----
  var elPlace = document.getElementById('place');
  var elPlaceTitle = document.getElementById('placeTitle');
  var elPlaceSub = document.getElementById('placeSub');
  var elPlaceBtns = document.getElementById('placeBtns');
  var openPlaceId = null, autoOpenMute = false, BAG = {}, BAG_EL = null, SITTING = false, SIT_POS = null, FOOT_BONES = {}, SIT_OK = true;

  function cost(n) { return n; }
  function placeActions(pl) {
    if (pl.id === 'garage') {
      return [
        { t: 'إصلاح التوك توك', c: damage * 14, ok: damage > 0, run: function () { damage = 0; toast('اتصلح! رجع جديد', '#8ef0c0'); } },
        { t: 'محرك أقوى +12 كم/س', c: 140 + engineLvl * 120, ok: engineLvl < 3, run: function () { engineLvl++; applyUpgrades(); toast('محرك أقوى — شكمان جديد (' + engineLvl + '/3)', '#8ef0c0'); } },
        { t: 'سعة أكبر +8 ج للأجرة', c: 110 + capLvl * 90, ok: capLvl < 3, run: function () { capLvl++; applyUpgrades(); toast('العربية وسعت — شنطة زيادة (' + capLvl + '/3)', '#8ef0c0'); } },
        { t: 'دوكو جديد — ' + ['أبيض', 'سماوي', 'أصفر', 'مرجاني', 'بنفسجي'][paintLvl], c: 70, ok: true, run: function () { paintLvl = (paintLvl + 1) % PAINTS.length; applyPaint(); toast('دوكو جديد!', '#8ef0c0'); renderPlace(pl); } }
      ];
    }
    if (pl.id === 'petrol') {
      var need = Math.ceil((100 - fuel) * 1.7);
      return [
        { t: 'تموين كامل', c: Math.max(10, need), ok: fuel < 99, run: function () { fuel = 100; fuelWarned = false; toast('تموين كامل — يلا بينا', '#8ef0c0'); } },
        { t: 'تعبئة بـ 50 ج', c: 50, ok: fuel < 99, run: function () { fuel = Math.min(100, fuel + 32); fuelWarned = false; toast('+32 لتر', '#8ef0c0'); } }
      ];
    }
    if (pl.goods) {
      var acts = [];
      for (var gi = 0; gi < pl.goods.length; gi++) {
        (function (gd) {
          acts.push({ t: gd.n, c: gd.c, ok: true, run: function () {
            BAG[gd.n] = (BAG[gd.n] || 0) + 1;
            if (gd.e) energy = Math.min(100, energy + gd.e);
            if (gd.sc) score += gd.sc;
            toast('اشتريت ' + gd.n, '#8ef0c0');
            vendorSay(pl.id);
          } });
        })(pl.goods[gi]);
      }
      if (pl.sit && SIT_OK) acts.push({ t: SITTING ? 'اقف وامشي' : 'اقعد على الكرسي', c: 0, ok: true, run: function () { setSit(!SITTING, pl); } });
      return acts;
    }
    return [];
  }
  function whereVis() { try {
    if (!WHERE_DIV) return;
    var s1 = document.getElementById('place'), p1 = document.getElementById('phone');
    var on = (s1 && s1.classList.contains('on')) || (p1 && p1.classList.contains('on'));
    var driving = (typeof state !== 'undefined') && state === 'play';
    WHERE_DIV.style.opacity = (on || !driving) ? '0' : '1';
  } catch (e) {} }
  function openPlace(pl) {
    closePhone();
    if (openPlaceId === pl.id) { renderPlace(pl); whereVis(); return; }
    openPlaceId = pl.id;
    elPlaceTitle.textContent = pl.name;
    elPlaceSub.textContent = pl.sub;
    renderPlace(pl);
    elPlace.classList.add('on'); whereVis();
    if (FOOT_BTN) FOOT_BTN.style.display = 'none';
    if (ENTER_BTN) ENTER_BTN.style.display = 'none';
  }
  function bagLine() {
    var ks = Object.keys(BAG), out = [];
    for (var i = 0; i < ks.length; i++) if (BAG[ks[i]] > 0) out.push(ks[i] + ' ×' + BAG[ks[i]]);
    return out.length ? 'شنطتك: ' + out.join(' — ') : 'شنطتك فاضية — اشتري حاجة';
  }
  function renderPlace(pl) {
    elPlaceBtns.innerHTML = '';
    if (!BAG_EL) {
      BAG_EL = document.createElement('div');
      BAG_EL.id = 'placeBag';
      BAG_EL.style.cssText = 'margin:0 0 10px;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.10);color:#f6efdc;font:600 14px system-ui,sans-serif;direction:rtl;text-align:right';
      elPlaceBtns.parentNode.insertBefore(BAG_EL, elPlaceBtns);
    }
    BAG_EL.textContent = bagLine();
    var acts = placeActions(pl);
    for (var i = 0; i < acts.length; i++) {
      (function (a) {
        var b = document.createElement('button');
        b.className = 'pbtn';
        var dis = !a.ok;
        b.innerHTML = '<span>' + a.t + '</span><b>' + (dis ? '—' : coM(a.c)) + '</b>';
        if (dis) b.classList.add('off');
        else if (money < a.c) b.classList.add('poor');
        b.addEventListener('click', function () {
          if (!a.ok) return;
          if (money < a.c) { toast('مش معاك فلوس كفاية', '#ff9a6a'); beep(180, 0.12, 'square', 0.09); return; }
          money -= a.c; score += 20;
          a.run(); beep(880, 0.1, 'square', 0.1);
          hudSync(); renderPlace(pl);
        });
        elPlaceBtns.appendChild(b);
      })(acts[i]);
    }
  }
  function closePlace() {
    openPlaceId = null; elPlace.classList.remove('on'); whereVis();
    if (ON_FOOT && FOOT_BTN) FOOT_BTN.style.display = 'block';
  }
  var _pc = document.getElementById('placeClose');
  if (_pc) _pc.addEventListener('click', function () { autoOpenMute = true; closePlace(); beep(500, 0.05, 'square', 0.06); });
  (function () {
    var px2 = document.getElementById('placeX');
    if (px2) px2.addEventListener('click', function (ev) { ev.stopPropagation(); autoOpenMute = true; closePlace(); beep(500, 0.05, 'square', 0.06); });
    var cx2 = document.getElementById('phoneX');
    if (cx2) cx2.addEventListener('click', function (ev) { ev.stopPropagation(); try { closePhone(); } catch (e) {} });
    var cv3 = document.getElementById('cv');
    if (cv3) cv3.addEventListener('pointerdown', function () {
      try { if (openPlaceId) { autoOpenMute = true; closePlace(); return; } } catch (e1) {}
      try { var ph = document.getElementById('phone'); if (ph && ph.classList.contains('on')) closePhone(); } catch (e2) {}
    }, true);
  })();

  var PAINTS = [0xffffff, 0xa8d8ff, 0xffe08a, 0xff9b8a, 0xc8a8ff];
  function applyPaint() { if (TUK && TUK.userData.bodyMat) TUK.userData.bodyMat.color.setHex(PAINTS[paintLvl]); }
  function applyUpgrades() {
    if (!TUK || !TUK.userData.upMotor) return;
    var m = TUK.userData.upMotor, c = TUK.userData.upCap, i;
    for (i = 0; i < m.length; i++) m[i].visible = engineLvl > i;
    for (i = 0; i < c.length; i++) c[i].visible = capLvl > i;
    var w = TUK.userData.wheels || [];
    var k = 1 + 0.11 * engineLvl;
    for (i = 0; i < w.length; i++) { w[i].scale.setScalar(k); w[i].position.y = 0.42 * k; }
  }

  var ON_FOOT = false, PARK = null, FOOT_OBJ = null, FOOT_MIX = null, FOOT_BTN = null, ENTER_BTN = null, NEAR_PLACE = null, TURN_BTN = null;
  var LANE_T = null;
  function flipDir() {
    if (state !== 'play' || ON_FOOT) return;
    player.dir = -(player.dir || 1);
    player.spd = 0;
    var wantLat = (player.dir < 0 ? 1 : -1) * Math.max(2.4, Math.min(3.6, Math.abs(player.lat) || 2.4));
    LANE_T = wantLat;
    toast(player.dir < 0 ? 'لفيت ١٨٠ — ماشي في الاتجاه التاني' : 'لفيت ١٨٠ — راجع للاتجاه الأول', '#8fd3a0');
  }
  // ---------------- radio ----------------
  var RADIO = { on: false, el: null, pl: [], i: 0, host: 0, ad: 0, mi: 0 };
  var RADIO_LINES = {
    host: ['معاك راديو الريان… الساعة ستة والمشوار بدأ', 'رايح فين يا معلم؟ الريان معاك', 'إحنا معاك من أول الشارع لآخره', 'خد بالك من المطبات… وربنا يستر طريقك', 'الساعة بقت تسعة… والشارع لسه صاحي'],
    ad: ['توك توك الريان… أمك اللي جايباهالك', 'من غير ما تتعب… وصلنا', 'كل حاجة عند الحاج ريان', 'وكالة الريان جولد بلس… الثقة والسرعة', 'مشوارك علينا… والدفع على راحتك'],
    jingle: ['ريان… ريان… توك توك ريان', 'الريان جولد بلس', 'يلا بينا… يلا بينا']
  };
  function radioFiles(prefix) {
    var A = window.AUDIO_V2 || {}, out = [];
    Object.keys(A).forEach(function (k) { if (k.indexOf('v_' + prefix) === 0) out.push(k); });
    out.sort();
    return out;
  }
  function radioSave() { try { localStorage.setItem('rayan_radio', RADIO.on ? '1' : '0'); } catch (eR1) {} }
  function radioPlayNext() {
    var A = window.AUDIO_V2 || {};
    if (!RADIO.on) return;
    var hosts = radioFiles('radio_host_'), ads = radioFiles('radio_ad_'), jg = radioFiles('radio_jingle_');
    var kind, key, line;
    var step = RADIO.i % 5;
    if (step === 0 && hosts.length) { kind = 'host'; key = hosts[RADIO.host++ % hosts.length]; line = RADIO_LINES.host[(RADIO.host - 1) % RADIO_LINES.host.length]; }
    else if (step === 2 && ads.length) { kind = 'ad'; key = ads[RADIO.ad++ % ads.length]; line = RADIO_LINES.ad[(RADIO.ad - 1) % RADIO_LINES.ad.length]; }
    else if (step === 4 && jg.length) { kind = 'jingle'; key = jg[RADIO.i % jg.length]; line = RADIO_LINES.jingle[RADIO.i % RADIO_LINES.jingle.length]; }
    else { kind = 'music'; key = null; }
    RADIO.i++;
    var el = RADIO.el || new Audio();
    RADIO.el = el;
    el.onended = function () { if (RADIO.on) setTimeout(radioPlayNext, 400); };
    if (kind === 'music') {
      var pool = ['music'].concat(Object.keys(A).filter(function (k) { return /^st\d+$/.test(k); }).sort());
      var mkey = pool[RADIO.mi % pool.length];
      RADIO.mi = (RADIO.mi + 1) % 100000;
      var startIt = function () {
        var AA = window.AUDIO_V2 || {};
        if (!AA[mkey]) { setTimeout(radioPlayNext, 700); return; }
        el.src = AA[mkey]; el.loop = false; el.volume = 0.34;
        try { el.play().catch(function () {}); } catch (eM1) {}
        try {
          var nx = pool[RADIO.mi % pool.length];
          if (nx && !(window.AUDIO_V2 || {})[nx] && window.audFetch) window.audFetch(nx).catch(function () {});
        } catch (eM2) {}
      };
      if (!A[mkey] && window.audFetch) { window.audFetch(mkey).then(startIt, function () { setTimeout(radioPlayNext, 700); }); return; }
      startIt();
      return;
    } else {
      el.src = A[key] || ''; el.loop = false; el.volume = 0.85;
      if (!A[key]) { setTimeout(radioPlayNext, 500); return; }
      radioCaption((kind === 'host' ? '🎙️ ' : '📢 ') + line);
    }
    try { el.play().catch(function () { setTimeout(function () { try { el.play().catch(function () {}); } catch (eR3) {} }, 700); }); } catch (eR4) {}
  }
  function radioToggle() {
    RADIO.on = !RADIO.on;
    if (RADIO.on) { RADIO.i = 0; radioPlayNext(); }
    else if (RADIO.el) { try { RADIO.el.pause(); } catch (eR5) {} }
    if (!RADIO.on && RCAP) { try { RCAP.style.display = 'none'; } catch (eR5b) {} }
    if (RADIO_BTN) { RADIO_BTN.textContent = RADIO.on ? '📻' : '🔇'; RADIO_BTN.style.background = RADIO.on ? '#f5bb1e' : '#3a3a3a'; RADIO_BTN.style.color = RADIO.on ? '#161616' : '#ddd'; }
    radioSave();
  }
  function radioNextStation() {
    if (!RADIO.on) { radioToggle(); return; }
    RADIO.i = (RADIO.i + 1) % 5; RADIO.host++; RADIO.ad++;
    if (RADIO.el) { try { RADIO.el.pause(); } catch (eR6) {} }
    radioPlayNext();
    try { toast('📻 محطة تانية', '#ffd166'); } catch (eR7) {}
  }
  var RCAP = null, RCAP_T = 0;
  function radioCaption(txt) {
    try {
      if (!RCAP) {
        RCAP = document.createElement('div');
        RCAP.id = 'radioCap';
        RCAP.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:96px;z-index:61;max-width:330px;padding:8px 14px;border-radius:12px;background:rgba(20,22,28,.82);color:#ffd166;font:700 13px system-ui,sans-serif;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.45);display:none;direction:rtl';
        document.body.appendChild(RCAP);
      }
      RCAP.textContent = txt;
      RCAP.style.display = 'block';
      clearTimeout(RCAP_T);
      var capMs = /[?&]cap=1/.test(location.search) ? 3600000 : 30000;
      RCAP_T = setTimeout(function () { try { RCAP.style.display = 'none'; } catch (eRC1) {} }, capMs);
    } catch (eRC2) {}
  }
  var VENDOR_KIND = { kiosk: 'kiosk', cafe: 'cafe', groc: 'greengrocer', fruits: 'fruit', produce: 'greengrocer',
                      hardware: 'blacksmith', tailor: 'tailor', juice: 'juice',
                      bakery: 'bakery', barber: 'barber', mobile: 'mobile', pharm: 'pharm', garage: 'garage', petrol: 'petrol',
                      butcher: 'butcher' };
  var VENDOR_TEXT = {
    greengrocer: ['أهلاً يا معلم… عايز إيه النهاردة؟', 'الطماطم حلوة النهاردة… بكام يا معلّم؟', 'اتفضل… ربنا يبارك'],
    juice: ['قصب ساقع… على طول', 'كوباية ولا اتنين يا معلم؟', 'اتفضل… هني وشفا'],
    tailor: ['إيه الأخبار يا معلم… عايز تفصيل؟', 'القماش ده وارد… وشغل نضيف', 'تمام… هيكون جاهز بكرة'],
    blacksmith: ['حدادة وسلاح… اتفضل', 'ده شغل عمر… مش شغل يوم'],
    fruit: ['مانجة حلوة… تفاحة سكرة', 'الكيلو بكام يا معلّم؟'],
    kiosk: ['أهلاً… عايز إيه؟', 'عندي كل حاجة… من الولاعة للشيبسي'],
    cafe: ['قعدة هادية… وشاي بالنعناع', 'اتفضل اقعد… الطلب إيه؟'],
    butcher: ['لحمة نضيفة… على الله', 'اتفضل يا معلم… ربنا يبارك'],
    bakery: ['عيش سخن… عيش سخن', 'فينو طازة من الفرن', 'اتفضل يا معلم… لسه طالع'],
    barber: ['دورك يا معلم… استنى شوية', 'حلاقة ولا دقن؟', 'قعدة واحدة وتخلص'],
    mobile: ['خطوط وشواحن… أسعار حلوة', 'شاحن سريع يا معلم؟', 'ضمان سنة… اتفضل'],
    pharm: ['دوا إيه يا معلم؟', 'عندي كل حاجة… روشتة معاك؟', 'ربنا يشفيك… خد بالك من نفسك'],
    garage: ['الورشة فاتحة… إيه الحكاية؟', 'الموتور صوته غريب… سيبها شوية', 'هنظبطها… استنى نص ساعة'],
    petrol: ['بنزين ولا سولار؟', 'اتفضل… فوّل ومشي', 'العدّاد شغال يا معلم']
  };
  var VENDOR_EL = null;
  function vendorSay(placeId) {
    var kind = VENDOR_KIND[placeId];
    if (!kind) return;
    var A = window.AUDIO_V2 || {};
    var files = [];
    Object.keys(A).forEach(function (k) { if (k.indexOf('v_vendor_' + kind + '_') === 0) files.push(k); });
    files.sort();
    var lines = VENDOR_TEXT[kind] || [];
    var idx = Math.floor(Math.random() * Math.max(1, lines.length));
    if (files.length) {
      var key = files[Math.floor(Math.random() * files.length)];
      try {
        if (!VENDOR_EL) VENDOR_EL = new Audio();
        VENDOR_EL.src = A[key]; VENDOR_EL.volume = 0.9;
        VENDOR_EL.play().catch(function () {});
      } catch (eV1) {}
    }
    if (!files.length && window.AUDIO_MANIFEST) {
      var cand = Object.keys(window.AUDIO_MANIFEST).filter(function (k2) { return k2.indexOf('v_vendor_' + kind + '_') === 0; });
      if (cand.length) {
        var pick = cand[Math.floor(Math.random() * cand.length)];
        if (window.audFetch) {
          window.audFetch(pick).then(function (u) {
            if (!u) return;
            try {
              if (!VENDOR_EL) VENDOR_EL = new Audio();
              VENDOR_EL.src = u; VENDOR_EL.volume = 0.9; VENDOR_EL.play().catch(function () {});
            } catch (eV4) {}
          });
        }
        if (lines.length) { try { toast('🗣️ ' + lines[idx % lines.length], '#bfe8ff'); } catch (eV5) {} }
        return;
      }
    }
    if (!files.length) { try { vendorCall(kind); } catch (eV3) {} }
    if (lines.length) { try { toast('🗣️ ' + lines[idx % lines.length], '#bfe8ff'); } catch (eV2) {} }
  }
  // every shop type gets a voice even when it has no recorded lines yet:
  // a formant "call" shaped per trade (pitch, pace, number of shouts, metal clank for the workshop)
  var VCALL = {
    bakery:  { base: 168, n: 3, gap: 0.20, rep: 2, repGap: 0.95, vol: 0.055 },
    barber:  { base: 205, n: 4, gap: 0.12, rep: 1, repGap: 0,    vol: 0.045 },
    mobile:  { base: 248, n: 5, gap: 0.085, rep: 1, repGap: 0,   vol: 0.040 },
    pharm:   { base: 190, n: 3, gap: 0.15, rep: 1, repGap: 0,    vol: 0.038 },
    garage:  { base: 132, n: 3, gap: 0.18, rep: 1, repGap: 0,    vol: 0.055, clank: 1 },
    petrol:  { base: 178, n: 2, gap: 0.26, rep: 2, repGap: 0.80, vol: 0.050 },
    butcher: { base: 150, n: 3, gap: 0.17, rep: 1, repGap: 0,    vol: 0.050 }
  };
  function vendorCall(kind) {
    if (!AC || muted) return;
    var cfg = VCALL[kind] || { base: 180, n: 3, gap: 0.15, rep: 1, repGap: 0, vol: 0.045 };
    var reps = cfg.rep || 1;
    for (var r = 0; r < reps; r++) {
      var off = r * (cfg.repGap || 0);
      for (var i = 0; i < cfg.n; i++) {
        var t0 = AC.currentTime + off + i * cfg.gap;
        var o = AC.createOscillator(), g = AC.createGain(), f1 = AC.createBiquadFilter(), f2 = AC.createBiquadFilter();
        f1.type = 'bandpass'; f1.frequency.value = cfg.base * 2.4 + Math.random() * 200; f1.Q.value = 6;
        f2.type = 'bandpass'; f2.frequency.value = cfg.base * 8.2 + Math.random() * 500; f2.Q.value = 8;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(cfg.base + Math.random() * 26, t0);
        o.frequency.linearRampToValueAtTime(cfg.base * 0.84 + Math.random() * 16, t0 + cfg.gap * 0.8);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(cfg.vol, t0 + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + cfg.gap * 0.85);
        o.connect(f1); f1.connect(f2); f2.connect(g); g.connect(busSfx || master);
        o.start(t0); o.stop(t0 + cfg.gap);
      }
      if (cfg.clank && r === 0) {
        try {
          var cl = Math.floor(AC.sampleRate * 0.12), cb = AC.createBuffer(1, cl, AC.sampleRate), cd = cb.getChannelData(0);
          for (var q2 = 0; q2 < cl; q2++) cd[q2] = (Math.random() * 2 - 1) * Math.pow(1 - q2 / cl, 3);
          var cs2 = AC.createBufferSource(); cs2.buffer = cb;
          var cf2 = AC.createBiquadFilter(); cf2.type = 'bandpass'; cf2.frequency.value = 2100; cf2.Q.value = 3;
          var cg2 = AC.createGain(); cg2.gain.value = 0.09;
          cs2.connect(cf2); cf2.connect(cg2); cg2.connect(busSfx || master);
          cs2.start(AC.currentTime + 0.05); cs2.stop(AC.currentTime + 0.2);
        } catch (eCl) {}
      }
    }
  }
  var FIGHT_LINES = ['إيه ده يا عم! عينك فين؟', 'هتكسّرلي رجليا؟', 'انزل هنا… تعال', 'يا راجل خلي بالك… هتخبطني؟', 'انت ماشي على عماك ولا إيه؟'];
  var FIGHT_EL = null;
  function pedFight() {
    var A = window.AUDIO_V2 || {};
    var files = [];
    Object.keys(A).forEach(function (k) { if (k.indexOf('v_fight_') === 0) files.push(k); });
    files.sort();
    if (!files.length && window.AUDIO_MANIFEST) {
      var fc = Object.keys(window.AUDIO_MANIFEST).filter(function (k3) { return k3.indexOf('v_fight_') === 0; });
      if (fc.length && window.audFetch) {
        var fp = fc[Math.floor(Math.random() * fc.length)];
        window.audFetch(fp).then(function (u) {
          if (!u) return;
          try { if (!FIGHT_EL) FIGHT_EL = new Audio(); FIGHT_EL.src = u; FIGHT_EL.volume = 0.9; FIGHT_EL.play().catch(function () {}); } catch (eF2) {}
        });
      }
    }
    if (files.length) {
      try {
        if (!FIGHT_EL) FIGHT_EL = new Audio();
        FIGHT_EL.src = A[files[Math.floor(Math.random() * files.length)]];
        FIGHT_EL.volume = 0.95;
        FIGHT_EL.play().catch(function () {});
      } catch (eF1) {}
    }
    try { toast('🗯️ ' + FIGHT_LINES[Math.floor(Math.random() * FIGHT_LINES.length)], '#ff9a6a'); } catch (eF2) {}
  }
  var RADIO_BTN = null, RADIO_NEXT = null;
  function initRadioUI() {
    if (RADIO_BTN) return;
    RADIO_BTN = document.createElement('button');
    RADIO_BTN.id = 'radioBtn'; RADIO_BTN.textContent = '🔇';
    RADIO_BTN.style.cssText = 'position:fixed;left:10px;bottom:calc(30% + env(safe-area-inset-bottom, 0px) + 10px);z-index:60;width:52px;height:44px;border-radius:13px;border:0;background:#3a3a3a;color:#ddd;font:700 18px system-ui,sans-serif;box-shadow:0 5px 16px rgba(0,0,0,.4)';
    RADIO_BTN.onclick = function (e) { e.preventDefault(); radioToggle(); };
    document.body.appendChild(RADIO_BTN);
    RADIO_NEXT = document.createElement('button');
    RADIO_NEXT.id = 'radioNext'; RADIO_NEXT.textContent = '⏭';
    RADIO_NEXT.style.cssText = 'position:fixed;left:68px;bottom:calc(30% + env(safe-area-inset-bottom, 0px) + 10px);z-index:60;width:40px;height:44px;border-radius:13px;border:0;background:#2f6f8f;color:#fff;font:700 16px system-ui,sans-serif;box-shadow:0 5px 16px rgba(0,0,0,.4)';
    RADIO_NEXT.onclick = function (e) { e.preventDefault(); radioNextStation(); };
    document.body.appendChild(RADIO_NEXT);
    try { if (localStorage.getItem('rayan_radio') === '1') { RADIO.on = true; RADIO_BTN.textContent = '📻'; RADIO_BTN.style.background = '#f5bb1e'; RADIO_BTN.style.color = '#161616'; radioPlayNext(); } } catch (eR8) {}
  }
  function initFootUI() {
    if (FOOT_BTN) return;
    FOOT_BTN = document.createElement('button');
    FOOT_BTN.id = 'footBtn'; FOOT_BTN.textContent = 'انزل';
    FOOT_BTN.style.cssText = 'position:fixed;right:10px;bottom:calc(30% + env(safe-area-inset-bottom, 0px) + 10px);z-index:60;width:88px;height:44px;border-radius:13px;border:0;background:#f5bb1e;color:#161616;font:700 15px system-ui,sans-serif;box-shadow:0 5px 16px rgba(0,0,0,.4);display:none';
    FOOT_BTN.onclick = function (e) { e.preventDefault(); toggleFoot(); };
    document.body.appendChild(FOOT_BTN);
    TURN_BTN = document.createElement('button');
    TURN_BTN.id = 'turnBtn'; TURN_BTN.textContent = 'لف ١٨٠';
    TURN_BTN.style.cssText = 'position:fixed;right:104px;bottom:calc(30% + env(safe-area-inset-bottom, 0px) + 10px);z-index:60;width:84px;height:44px;border-radius:13px;border:0;background:#2f6f8f;color:#fff;font:700 14px system-ui,sans-serif;box-shadow:0 5px 16px rgba(0,0,0,.4);display:none';
    TURN_BTN.onclick = function (e) { e.preventDefault(); flipDir(); };
    document.body.appendChild(TURN_BTN);
    ENTER_BTN = document.createElement('button');
    ENTER_BTN.id = 'enterBtn'; ENTER_BTN.textContent = 'ادخل';
    ENTER_BTN.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:300px;z-index:60;min-width:190px;height:56px;border-radius:17px;border:0;background:#2d7a46;color:#fff;font:700 19px system-ui,sans-serif;box-shadow:0 7px 20px rgba(0,0,0,.45);display:none';
    ENTER_BTN.onclick = function (e) { e.preventDefault(); if (NEAR_PLACE) openPlace(NEAR_PLACE); };
    document.body.appendChild(ENTER_BTN);
  }
  function buildFootModel() {
    if (FOOT_OBJ || !HUMAN_READY || !HUMAN || !HUMAN.scene) return;
    var c = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) ? THREE.SkeletonUtils.clone(HUMAN.scene) : HUMAN.scene.clone(true);
    c.scale.setScalar(1.74 / HUMAN.h);
    c.traverse(function (o) {
      if (o.isMesh || o.isSkinnedMesh) {
        o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
        o.material = bodyFor(1, o.geometry);
      }
    });
    c.traverse(function (o) { if (o.isBone) FOOT_BONES[o.name] = o; });
    scene.add(c);
    FOOT_OBJ = c;
    if (HUMAN_CLIPS.walk) { FOOT_MIX = new THREE.AnimationMixer(c); FOOT_MIX.clipAction(HUMAN_CLIPS.walk).play(); }
  }
  function setSit(on, pl) {
    if (!FOOT_OBJ) { toast('لازم تنزل من التوك توك الأول', '#ff9a6a'); return; }
    SITTING = !!on;
    var b = FOOT_BONES;
    if (FOOT_MIX) {
      if (on) FOOT_MIX.stopAllAction();
      else if (HUMAN_CLIPS.walk) FOOT_MIX.clipAction(HUMAN_CLIPS.walk).reset().play();
    }
    if (on) {
      if (pl && pl.id === 'cafe' && CAFE_SIT) { SIT_POS = CAFE_SIT; }
      if (pl) {
        player.s = pl.s;
        player.lat = (pl.lat > 0 ? 1 : -1) * (CFG.roadW / 2 + CFG.kerbW + CFG.walkW + 1.2);
        player.spd = 0;
      }
      if (b.LeftUpLeg) b.LeftUpLeg.rotation.x = -1.30;
      if (b.LeftLeg) b.LeftLeg.rotation.x = 1.05;
      if (b.RightUpLeg) b.RightUpLeg.rotation.x = -1.30;
      if (b.RightLeg) b.RightLeg.rotation.x = 1.05;
      if (b.Spine) b.Spine.rotation.x = 0.10;
      if (pl && pl.id === 'cafe') setTimeout(function () { try { openPlace(pl); } catch (e) {} }, 140);
      else if (openPlaceId) setTimeout(function () { closePlace(); }, 60);
      toast('قاعد على الكرسي — اطلب من القايمة اللي قدامك', '#8ef0c0');
    } else {
      var ks = ['LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg', 'Spine'];
      for (var i = 0; i < ks.length; i++) if (b[ks[i]]) b[ks[i]].rotation.x = 0;
      toast('قايم — يلا بينا', '#8ef0c0');
    }
  }
  function toggleFoot() {
    if (state !== 'play' || openPlaceId) return;
    if (!ON_FOOT) {
      PARK = { s: player.s, lat: player.lat };
      ON_FOOT = true; player.spd = 0;
      player.lat = (player.lat >= 0 ? 1 : -1) * (CFG.roadW / 2 + CFG.kerbW + CFG.walkW * 0.5);
      buildFootModel();
      if (FOOT_OBJ) FOOT_OBJ.visible = true;
      if (FOOT_BTN) FOOT_BTN.textContent = 'اركب';
      toast('انت ماشي على رجلك — قرّب من أي محل', '#8fd3a0');
    } else {
      if (SITTING) setSit(false);
      ON_FOOT = false;
      if (PARK) { player.s = PARK.s; player.lat = PARK.lat; }
      player.spd = 0; player.steer = 0;
      if (FOOT_OBJ) FOOT_OBJ.visible = false;
      if (ENTER_BTN) ENTER_BTN.style.display = 'none';
      if (FOOT_BTN) FOOT_BTN.textContent = 'انزل';
      NEAR_PLACE = null;
    }
  }
  var PTEST = false;
  function updateFoot(dt, pp3) {
    if (!ON_FOOT || !FOOT_OBJ || !FOOT_OBJ.visible) return;
    if (SITTING && SIT_POS) {
      FOOT_OBJ.position.set(SIT_POS.p.x, SIT_POS.p.y - 0.50, SIT_POS.p.z);
      FOOT_OBJ.rotation.y = SIT_POS.face;
      player.spd = 0; player.steer = 0;
      return;
    }
    var fy = Math.abs(player.lat) > CFG.roadW / 2 + CFG.kerbW ? 0.24 : 0.02;
    if (SITTING) { fy -= 0.42; player.spd = 0; player.steer = 0; }
    FOOT_OBJ.position.set(pp3.pos.x, fy, pp3.pos.z);
    var mv = player.spd;
    var face = mv < -0.05 ? Math.atan2(-pp3.tan.x, -pp3.tan.z) : Math.atan2(pp3.tan.x, pp3.tan.z);
    if (SITTING) { var sg2 = player.lat >= 0 ? 1 : -1; face = Math.atan2(-pp3.nrm.x * sg2, -pp3.nrm.z * sg2); }
    FOOT_OBJ.rotation.y = face + player.steer * 0.55 + (PTEST ? Math.PI : 0);
    if (FOOT_MIX && !SITTING) FOOT_MIX.update(Math.abs(mv) > 0.12 ? dt * 1.45 : 0);
    if (window.__dbgFoot) { try { var _d = document.getElementById('__dbgfoot'); if (!_d) { _d = document.createElement('div'); _d.id = '__dbgfoot'; _d.style.cssText = 'position:fixed;left:4px;top:64px;z-index:99999;background:#000;color:#0f0;font:11px monospace;padding:3px;white-space:pre'; document.body.appendChild(_d); } _d.textContent = 'SIT' + (SITTING ? 1 : 0) + ' fy' + fy.toFixed(2) + ' lat' + player.lat.toFixed(1) + ' vis' + (FOOT_OBJ.visible ? 1 : 0) + '\nbody ' + FOOT_OBJ.position.x.toFixed(1) + ',' + FOOT_OBJ.position.y.toFixed(2) + ',' + FOOT_OBJ.position.z.toFixed(1) + '\ncam ' + camera.position.x.toFixed(1) + ',' + camera.position.y.toFixed(2) + ',' + camera.position.z.toFixed(1) + ' scl' + FOOT_OBJ.scale.x.toFixed(2); } catch (e) {} }
  }

  function updatePlaces(dt, pp) {
    var near = null, bestD = 1e9;
    for (var i = 0; i < PLACES.length; i++) {
      var pl = PLACES[i];
      var ds = Math.abs(((pl.s - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5);
      var pulse = 0.45 + 0.25 * Math.sin(performance.now() / 320 + i);
      pl.ring.material.opacity = pulse;
      pl.beam.material.opacity = pulse * 0.8;
      if (ds < 12 && ds < bestD) { bestD = ds; near = pl; }
    }
    if (simMode) return;
    if (ON_FOOT) {
      NEAR_PLACE = near;
      if (ENTER_BTN) {
        if (near && !openPlaceId) { ENTER_BTN.textContent = 'ادخل: ' + near.name; ENTER_BTN.style.display = 'block'; }
        else if (!near) ENTER_BTN.style.display = 'none';
      }
      return;
    }
    if (near && player.spd < 3.2) {
      if (!autoOpenMute && openPlaceId !== near.id) openPlace(near);
    } else if (openPlaceId && (!near || player.spd > 5.5)) {
      closePlace();
    }
    if (!near || player.spd > 6) autoOpenMute = false;
  }

  // ---------------- pedestrians (real photo billboards) ----------------
  var PEDS = [], PED_N = 112;
  // ---- adaptive quality governor (performance guard) ----
  var QUAL = { lvl: 2, name: 'high', pedFar: 52, pedFar2: 2704, carFar: 135, refl: true, shadow: true, dpr: 0, bloom: true, ms: 0, cool: 0, hi: 0, lock: false, tPlay: 0 };
  function applyQual(l) {
    l = Math.max(0, Math.min(2, l | 0));
    QUAL.lvl = l;
    if (l >= 2) { QUAL.name = 'high'; QUAL.pedFar = 52; QUAL.carFar = 135; QUAL.refl = true; QUAL.shadow = true; QUAL.dpr = 0; QUAL.bloom = true; }
    else if (l === 1) { QUAL.name = 'mid'; QUAL.pedFar = 46; QUAL.carFar = 48; QUAL.refl = false; QUAL.shadow = true; QUAL.dpr = 0; QUAL.bloom = true; }
    else { QUAL.name = 'low'; QUAL.pedFar = 30; QUAL.carFar = 30; QUAL.refl = false; QUAL.shadow = false; QUAL.dpr = 0.78; QUAL.bloom = false; }
    QUAL.pedFar2 = QUAL.pedFar * QUAL.pedFar;
    try { if (sun) sun.castShadow = QUAL.shadow; } catch (eQ1) {}
    try { if (typeof BLOOM !== 'undefined' && BLOOM) BLOOM.on = QUAL.bloom; } catch (eQ2) {}
    try { if (REFL && !QUAL.refl) REFL.visible = false; } catch (eQ3) {}
    try { gfxHigh = (l >= 2); } catch (eQ5) {}
    try { resize(); } catch (eQ6) {}
    try { window.__qual = { lvl: l, name: QUAL.name }; } catch (eQ4) {}
  }
  var HUMAN = null, HUMAN_CLIPS = {}, HUMANS = [], HUMAN_READY = false, PEDS_BUILT = false;
  var M5 = {};
  function loadModels5(cb) {
    if (!window.GLB5 || !THREE.GLTFLoader) { cb(); return; }
    var keys = Object.keys(GLB5), left = keys.length;
    if (!left) { cb(); return; }
    keys.forEach(function (k) {
      function fin() { if (--left === 0) cb(); }
      try {
        new THREE.GLTFLoader().parse(b64buf(GLB5[k]), '', function (gg) {
          try {
            var o = gg.scene;
            o.updateMatrixWorld(true);
            var bb = new THREE.Box3().setFromObject(o);
            var sz = bb.getSize(new THREE.Vector3());
            M5[k] = { obj: o, h: Math.max(0.001, sz.y), minY: bb.min.y };
          } catch (e) {}
          fin();
        }, function () { fin(); });
      } catch (e) { fin(); }
    });
  }
  // ---- HD prop textures: props are tiny on screen, keep GPU memory sane on a 2 GB phone
  var HD_TEX_MAX = (function () {
    var m = /[?&]hdtex=(\d+)/.exec(location.search);
    return m ? parseInt(m[1], 10) : 256;
  })();
  function shrinkHDTextures(root) {
    if (!HD_TEX_MAX) return 0;
    var n = 0;
    root.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(function (mat) {
        ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'specularMap'].forEach(function (slot) {
          var t = mat[slot];
          if (!t || t.__shrunk || !t.image) return;
          var max = (slot === 'map' || slot === 'emissiveMap') ? HD_TEX_MAX : Math.max(64, HD_TEX_MAX >> 1);
          try {
            var img = t.image, w = img.width || 0, h = img.height || 0;
            if (!w || Math.max(w, h) <= max) { t.__shrunk = 1; try { window.__texBefore = (window.__texBefore || 0) + w * h * 4 * 1.34; window.__texAfter = (window.__texAfter || 0) + w * h * 4 * 1.34; } catch (eTB2) {} return; }
            var sc = max / Math.max(w, h);
            var cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(w * sc)); cv.height = Math.max(1, Math.round(h * sc));
            var cx = cv.getContext('2d');
            cx.drawImage(img, 0, 0, cv.width, cv.height);
            var nt = new THREE.CanvasTexture(cv);
            nt.wrapS = t.wrapS; nt.wrapT = t.wrapT;
            if (t.repeat) nt.repeat.copy(t.repeat);
            if (t.offset) nt.offset.copy(t.offset);
            nt.flipY = t.flipY;
            if (t.encoding !== undefined) nt.encoding = t.encoding;
            nt.anisotropy = 1;
            nt.__shrunk = 1;
            mat[slot] = nt;
            try { window.__texBefore = (window.__texBefore || 0) + w * h * 4 * 1.34; window.__texAfter = (window.__texAfter || 0) + cv.width * cv.height * 4 * 1.34; } catch (eTB) {}
            mat.needsUpdate = true;
            n++;
            try { t.dispose(); } catch (e) {}
          } catch (e) {}
        });
      });
    });
    return n;
  }

  var HDM = {};
  var HDM_WAIT = {}, HDM_REQ = {};
  function loadHDModel(name, cb) {
    var set = (window.HD_MODELS || {})[name];
    if (!set && window.hdFetch) {
      if (HDM_REQ[name]) { (HDM_WAIT[name] = HDM_WAIT[name] || []).push(cb); return; }
      HDM_REQ[name] = 1;
      window.hdFetch(name).then(function (s2) {
        var q = HDM_WAIT[name] || [];
        delete HDM_WAIT[name]; delete HDM_REQ[name];
        if (!s2) { cb && cb(null); q.forEach(function (f) { f && f(null); }); return; }
        loadHDModel(name, cb);
        q.forEach(function (f) { loadHDModel(name, f); });
      }, function () { delete HDM_REQ[name]; cb && cb(null); });
      return;
    }
    if (!set) { cb && cb(null); return; }
    var mainKey = null;
    Object.keys(set).forEach(function (k) { if (/[.]gltf$/i.test(k) && !mainKey) mainKey = k; });
    if (!mainKey) { cb && cb(null); return; }
    fetch(set[mainKey]).then(function (r) { return r.text(); }).then(function (txt) {
      var j = JSON.parse(txt);
      (j.buffers || []).forEach(function (b) { if (b.uri && set[b.uri]) b.uri = set[b.uri]; });
      (j.images || []).forEach(function (im) { if (im.uri && set[im.uri]) im.uri = set[im.uri]; });
      new THREE.GLTFLoader().parse(JSON.stringify(j), '', function (gg) {
        try {
          var o = gg.scene;
          try { window.__hdTex = (window.__hdTex || 0) + shrinkHDTextures(o); } catch (eTX) {}
          o.updateMatrixWorld(true);
          var bb = new THREE.Box3().setFromObject(o);
          var sz = bb.getSize(new THREE.Vector3());
          HDM[name] = { obj: o, h: Math.max(0.001, sz.y), minY: bb.min.y };
          if (cb) cb(HDM[name]);
        } catch (e) { if (cb) cb(null); }
      }, function () { if (cb) cb(null); });
    }).catch(function () { if (cb) cb(null); });
  }
  function putHD(name, parent, x, y, z, targetH, rotY) {
    var m = HDM[name]; if (!m || !parent) return null;
    var c = m.obj.clone(true);
    var sc = targetH / m.h;
    try { if (/[?&]sizedbg=1/.test(location.search)) { var _bb = new THREE.Box3().setFromObject(c); var _sz = _bb.getSize(new THREE.Vector3()); console.log('PUTSIZE ' + name + ' sc=' + sc.toFixed(3) + ' raw=' + _sz.x.toFixed(2) + 'x' + _sz.y.toFixed(2) + 'x' + _sz.z.toFixed(2) + ' target=' + targetH); } } catch (eSz) {}
    c.scale.setScalar(sc);
    c.position.set(x, y - m.minY * sc, z);
    if (rotY) c.rotation.y = rotY;
    c.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    parent.add(c);
    return c;
  }
  function putM5(key, parent, x, y, z, targetH, rotY) {
    var m = M5[key]; if (!m || !parent) return null;
    var c = m.obj.clone(true);
    var s = targetH / m.h;
    c.scale.setScalar(s);
    c.position.set(x, y - m.minY * s, z);
    if (rotY) c.rotation.y = rotY;
    c.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    parent.add(c);
    return c;
  }
  var STALL_SPOTS = [];
  function addStalls() {
    for (var i = 0; i < STALL_SPOTS.length; i++) {
      placeModel('stand', STALL_SPOTS[i][0], 0.24, STALL_SPOTS[i][1], STALL_SPOTS[i][2], 2.3, 2.6, 2.2);
    }
    STALL_SPOTS.length = 0;
  }
  function addFuulCarts() {
    if (!M5.cart) return;
    var half = CFG.roadW / 2 + CFG.kerbW + CFG.walkW * 0.75;
    var spots = [0.030, 0.17, 0.29, 0.42, 0.55, 0.66, 0.77, 0.89];
    var potMat = new THREE.MeshPhongMaterial({ color: 0x4a4f57, shininess: 70, specular: 0xa8aeb6 });
    var lidMat = new THREE.MeshPhongMaterial({ color: 0x9a7b4a, shininess: 25 });
    for (var i = 0; i < spots.length; i++) {
      var s = (trackLen * spots[i] + (i % 3) * 9) % trackLen;
      var side = (i % 2) ? 1 : -1;
      if (typeof CD !== 'undefined' && CD && CD.sea && side === -1 && s > 8 && s < 245) side = 1;
      var q = posAt(s, side * half);
      var g = new THREE.Group();
      g.position.copy(q.pos);
      g.rotation.y = Math.atan2(q.tan.x, q.tan.z) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      putM5('cart', g, 0, 0.02, 0, 1.38, 0);
      var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.50, 18), potMat);
      pot.position.set(-0.18, 1.34, 0.02); g.add(pot);
      var lid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 16), lidMat);
      lid.position.set(-0.18, 1.62, 0.02); g.add(lid);
      putM5('bowl', g, 0.36, 1.34, 0.02, 0.28, 0.7);
      putM5('parasol', g, -0.05, 0.02, -0.62, 2.55, 0);
      var stx = signTexture('فول وطعمية', '#8a3b1e', '#fff3d8');
      var sb = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.44), new THREE.MeshBasicMaterial({ map: stx }));
      sb.position.set(0, 0.98, 0.62); g.add(sb);
      var sb2 = sb.clone(); sb2.position.z = -0.62; sb2.rotation.y = Math.PI; g.add(sb2);
      scene.add(g);
    }
  }
  var WOOD_TEX = null;
  function woodTexture() {
    if (WOOD_TEX) return WOOD_TEX;
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    var x = cv.getContext('2d');
    x.fillStyle = '#8a5a2b'; x.fillRect(0, 0, 64, 64);
    for (var i = 0; i < 64; i += 4) {
      x.fillStyle = 'rgba(' + (110 + Math.random() * 40 | 0) + ',' + (68 + Math.random() * 26 | 0) + ',' + (28 + Math.random() * 18 | 0) + ',0.85)';
      x.fillRect(0, i, 64, 3);
    }
    for (var k = 0; k < 90; k++) {
      x.fillStyle = 'rgba(60,34,12,' + (0.05 + Math.random() * 0.16).toFixed(2) + ')';
      x.fillRect(Math.random() * 64, Math.random() * 64, 8 + Math.random() * 26, 1);
    }
    WOOD_TEX = new THREE.CanvasTexture(cv);
    WOOD_TEX.wrapS = WOOD_TEX.wrapT = THREE.RepeatWrapping;
    return WOOD_TEX;
  }
  var CAFE_SIT = null;
  function makeChair() {
    var mt = new THREE.MeshPhongMaterial({ map: woodTexture(), shininess: 14, specular: 0x241a10 });
    var gr = new THREE.Group();
    function bx(w, h, d, px, py, pz) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt);
      m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; gr.add(m);
    }
    bx(0.44, 0.05, 0.44, 0, 0.45, 0);
    bx(0.05, 0.45, 0.05, -0.18, 0.225, -0.18);
    bx(0.05, 0.45, 0.05, 0.18, 0.225, -0.18);
    bx(0.05, 0.45, 0.05, -0.18, 0.225, 0.18);
    bx(0.05, 0.45, 0.05, 0.18, 0.225, 0.18);
    bx(0.44, 0.46, 0.05, 0, 0.71, -0.20);
    bx(0.36, 0.10, 0.03, 0, 0.56, -0.185);
    return gr;
  }
  function stripGroundPlate() {
    var meshes = 0, removed = 0;
    scene.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry) return;
      var g = o.geometry, pa = g.attributes.position;
      if (!pa) return;
      g.computeBoundingBox();
      var bb = g.boundingBox; if (!bb) return;
      var w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
      var flat0 = 0;
      for (var vv = 0; vv < pa.count; vv++) { if (Math.abs(pa.getY(vv)) < 0.02) flat0++; }
      if (flat0 < 2000) return;
      var idx = g.index ? g.index.array : null;
      var triCount = idx ? idx.length / 3 : Math.floor(pa.count / 3);
      var keepTri = [];
      for (var t = 0; t < triCount; t++) {
        var a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
        if (pa.getY(a) < 0.02 && pa.getY(b) < 0.02 && pa.getY(c) < 0.02) continue;
        keepTri.push(a, b, c);
      }
      if (keepTri.length === triCount * 3) return;
      var ng = new THREE.BufferGeometry();
      ['position', 'normal', 'uv', 'color'].forEach(function (nm) {
        var at = g.attributes[nm]; if (!at) return;
        var n = at.itemSize, arr = new Float32Array(keepTri.length * n);
        for (var k = 0; k < keepTri.length; k++) {
          var s0 = keepTri[k] * n;
          for (var j = 0; j < n; j++) arr[k * n + j] = at.array[s0 + j];
        }
        ng.setAttribute(nm, new THREE.BufferAttribute(arr, n));
      });
      o.geometry = ng;
      meshes++;
      removed += triCount - keepTri.length / 3;
    });
    console.log('PLATESTRIP meshes=' + meshes + ' trisRemoved=' + removed);
  }
  function addStreetPropsHD() {
    var PROP_H = { painted_wooden_bench: 0.45, modular_street_seating: 0.45, planter_box_01: 0.55,
                   planter_box_02: 0.6, planter_pot_clay: 0.62, ceramic_pot: 0.5, plastic_crate_01: 0.4,
                   plastic_crate_02: 0.4, old_tyre: 0.65, cardboard_box_01: 0.42, barrel_03: 0.9,
                   metal_stool_01: 0.45, street_lamp_01: 3.2, potted_plant_01: 0.9, pot_enamel_01: 0.4,
                   folding_wooden_stool: 0.45, brass_pot_01: 0.45, power_box_01: 0.9,
                   street_lamp_02: 3.0, plastic_monobloc_chair_01: 0.55, wicker_basket_01: 0.42,
                   trashbag: 0.55, street_rat: 0.13, outdoor_table_chair_set_01: 0.8 };
    var NAMES = Object.keys(PROP_H);
    var done = 0, lazy = window.__propDone = window.__propDone || {};
    var seeded = function (n) { var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
    function placeOne(i) {
      var pl = PLACES[i];
      if (!pl || !pl.mesh) return;
      var nm1 = NAMES[Math.floor(seeded(i * 3 + 1) * NAMES.length)];
      var nm2 = NAMES[Math.floor(seeded(i * 7 + 5) * NAMES.length)];
      var side = (i % 2) ? 1 : -1;
      var x1 = side * (2.9 + seeded(i * 11) * 0.9), z1 = 4.4 + seeded(i * 13) * 3.4;
      var x2 = -side * (2.9 + seeded(i * 17) * 0.9), z2 = 4.0 + seeded(i * 19) * 3.8;
      var lamp = (i % 2) ? 'street_lamp_01' : 'street_lamp_02';
      loadHDModel(nm1, function () { if (putHD(nm1, pl.mesh, x1, 0.02, z1, PROP_H[nm1] || 0.6, seeded(i * 23) * 6.28)) done++; });
      loadHDModel(nm2, function () { if (putHD(nm2, pl.mesh, x2, 0.02, z2, PROP_H[nm2] || 0.6, seeded(i * 29) * 6.28)) done++; });
      loadHDModel(lamp, function () { if (putHD(lamp, pl.mesh, side * 3.35, 0.02, 1.1 + seeded(i * 31) * 0.6, 3.1, side > 0 ? 1.57 : -1.57)) done++; });
    }
    window.__propPlace = placeOne;
    function ring(r) {
      var n = 0;
      try {
        for (var i = 0; i < PLACES.length; i++) {
          if (lazy[i] || !PLACES[i].mesh) continue;
          var d = Math.abs(((player.s - PLACES[i].s + trackLen * 1.5) % trackLen) - trackLen * 0.5);
          if (d < r) { lazy[i] = 1; placeOne(i); n++; }
        }
      } catch (eR) {}
      return n;
    }
    window.__propRing = ring;
    ring(280);
    setInterval(function () { ring(230); }, 800);
    try { console.log('STREETPROPS lazy places=' + PLACES.length + ' first=' + Object.keys(lazy).length); } catch (eSP) {}
  }
  function addCafeProps() {
    var names = ['planter_pot_clay', 'metal_trash_can', 'Barrel_01', 'cardboard_box_01', 'painted_wooden_bench', 'metal_stool_01'];
    var left = names.length, any = false;
    names.forEach(function (nm) {
      loadHDModel(nm, function () { if (--left === 0 && any) { /* placed below */ } });
    });
    // place after all loaded
    (function wait() {
      if (left > 0) { setTimeout(wait, 120); return; }
      for (var i = 0; i < PLACES.length; i++) {
        var pl = PLACES[i];
        if (pl.id !== 'cafe' || !pl.mesh) continue;
        putHD('planter_pot_clay', pl.mesh, -3.15, 0.02, 6.55, 0.62, 0.4);
        putHD('planter_pot_clay', pl.mesh, 3.15, 0.02, 6.55, 0.62, 2.1);
        putHD('metal_trash_can', pl.mesh, 3.5, 0.02, 5.1, 0.72, 0.9);
        putHD('Barrel_01', pl.mesh, -3.45, 0.02, 5.05, 0.88, 1.3);
        putHD('cardboard_box_01', pl.mesh, 2.55, 0.02, 4.15, 0.42, 0.6);
        putHD('painted_wooden_bench', pl.mesh, 0.1, 0.02, 7.15, 0.45, 3.14);
        try { console.log('V2PROPS placed cafe=' + ['planter_pot_clay', 'metal_trash_can', 'Barrel_01', 'cardboard_box_01', 'painted_wooden_bench'].filter(function (n) { return !!HDM[n]; }).join(',')); } catch (e) {}
      }
    })();
  }
  function addCafeModels() {
    for (var i = 0; i < PLACES.length; i++) {
      var pl = PLACES[i];
      if (pl.id !== 'cafe' || !pl.mesh) continue;
      for (var tb = 0; tb < 3; tb++) {
        var tx = -2.4 + tb * 2.4;
        var par = putM5('parasol', pl.mesh, tx, 0.02, 3.9, 2.45, 0);
        try {
          if (par) {
            var best = null, bestA = 0;
            par.traverse(function (o) {
              if (!o.isMesh || !o.geometry) return;
              o.geometry.computeBoundingBox();
              var bb2 = o.geometry.boundingBox;
              var aa = (bb2.max.x - bb2.min.x) * (bb2.max.z - bb2.min.z);
              if (aa > bestA) { bestA = aa; best = o; }
            });
            if (best) {
              var sc = document.createElement('canvas'); sc.width = 256; sc.height = 64;
              var sx2 = sc.getContext('2d');
              for (var st = 0; st < 8; st++) { sx2.fillStyle = (st % 2) ? '#1f5f4e' : '#e6e0cb'; sx2.fillRect(st * 32, 0, 32, 64); }
              sx2.fillStyle = 'rgba(0,0,0,0.10)';
              for (var sh2 = 0; sh2 < 8; sh2++) sx2.fillRect(sh2 * 32 + 28, 0, 3, 64);
              var stx2 = new THREE.CanvasTexture(sc);
              stx2.wrapS = THREE.RepeatWrapping; stx2.repeat.set(1, 1);
              if (THREE.sRGBEncoding !== undefined) stx2.encoding = THREE.sRGBEncoding;
              best.material = new THREE.MeshLambertMaterial({ map: stx2, side: THREE.DoubleSide });
            }
          }
        } catch (e) {}
        putM5('table', pl.mesh, tx, 0.02, 5.15, 0.76, Math.random() * 3.1);
        var ch = makeChair();
        ch.position.set(tx, 0.25, 6.05);
        pl.mesh.add(ch);
        if (tb === 1) {
          var ch2 = makeChair();
          ch2.position.set(tx - 0.95, 0.25, 5.15); ch2.rotation.y = Math.PI / 2;
          pl.mesh.add(ch2);
        }
      }
      // --- real shopfront behind the cafe + tiled floor (was flat beige wall / flat ground) ---
      try {
        var fc = document.createElement('canvas'); fc.width = fc.height = 128;
        var fx = fc.getContext('2d');
        fx.fillStyle = '#c2b299'; fx.fillRect(0, 0, 128, 128);
        fx.strokeStyle = '#8b7a60'; fx.lineWidth = 5;
        for (var fi3 = 0; fi3 <= 128; fi3 += 32) {
          fx.beginPath(); fx.moveTo(fi3, 0); fx.lineTo(fi3, 128); fx.stroke();
          fx.beginPath(); fx.moveTo(0, fi3); fx.lineTo(128, fi3); fx.stroke();
        }
        for (var fk = 0; fk < 260; fk++) { fx.fillStyle = 'rgba(70,55,35,' + (0.04 + Math.random() * 0.07) + ')'; fx.fillRect(Math.random() * 126, Math.random() * 126, 2, 2); }
        var ft = new THREE.CanvasTexture(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(6, 5);
        if (THREE.sRGBEncoding !== undefined) ft.encoding = THREE.sRGBEncoding;
        var flr = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 6.4), new THREE.MeshLambertMaterial({ map: ft }));
        flr.rotation.x = -Math.PI / 2; flr.position.set(0, 0.245, 4.1); flr.receiveShadow = true;
        pl.mesh.add(flr);
        // brick wall panel behind the seating
        var bc = document.createElement('canvas'); bc.width = 256; bc.height = 128;
        var bx2 = bc.getContext('2d');
        bx2.fillStyle = '#a4664e'; bx2.fillRect(0, 0, 256, 128);
        for (var row = 0; row < 8; row++) {
          for (var col = 0; col < 6; col++) {
            var ox = (row % 2) * 21 + col * 43;
            bx2.fillStyle = 'rgba(' + (150 + Math.floor(Math.random() * 30)) + ',' + (95 + Math.floor(Math.random() * 25)) + ',' + (70 + Math.floor(Math.random() * 20)) + ',1)';
            bx2.fillRect(ox + 2, row * 16 + 2, 39, 12);
          }
        }
        var bt = new THREE.CanvasTexture(bc); bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(3, 1.4);
        if (THREE.sRGBEncoding !== undefined) bt.encoding = THREE.sRGBEncoding;
        var wallP = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 3.6), new THREE.MeshLambertMaterial({ map: bt }));
        wallP.position.set(0, 1.95, 3.56); pl.mesh.add(wallP);
        // shop window + frame + door
        var glass = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.5), new THREE.MeshPhongMaterial({ color: 0x20323a, shininess: 90, specular: 0x8899aa }));
        glass.position.set(-1.3, 1.55, 3.52); pl.mesh.add(glass);
        var fr1 = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.12, 0.10), new THREE.MeshLambertMaterial({ color: 0x2b2b30 }));
        fr1.position.set(-1.3, 2.34, 3.50); pl.mesh.add(fr1);
        var fr2 = fr1.clone(); fr2.position.set(-1.3, 0.78, 3.50); pl.mesh.add(fr2);
        var fr3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.62, 0.10), new THREE.MeshLambertMaterial({ color: 0x2b2b30 }));
        fr3.position.set(-1.3, 1.55, 3.50); pl.mesh.add(fr3);
        var door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.10, 0.10), new THREE.MeshLambertMaterial({ color: 0x6b4526 }));
        door.position.set(2.05, 1.30, 3.52); pl.mesh.add(door);
        var knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd9b53a }));
        knob.position.set(1.62, 1.25, 3.60); pl.mesh.add(knob);
        // sign board over the window
        var sg = signTexture('قهوة الحاج عبدو', '#256b46', '#fff6e0');
        var sgm = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.72), new THREE.MeshBasicMaterial({ map: sg }));
        sgm.position.set(-1.3, 3.00, 3.52); pl.mesh.add(sgm);
        // awning over the window
        var aw = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.08, 1.0), new THREE.MeshLambertMaterial({ color: 0x2f7f5a }));
        aw.position.set(-1.3, 2.68, 3.05); aw.rotation.x = 0.22; pl.mesh.add(aw);
      } catch (e) {}
      pl.mesh.updateMatrixWorld(true);
      var tx0 = 0;
      var wp = pl.mesh.localToWorld(new THREE.Vector3(tx0, 0.25, 6.05));
      var wq = pl.mesh.localToWorld(new THREE.Vector3(tx0, 0.25, 5.05));
      var wc = pl.mesh.localToWorld(new THREE.Vector3(tx0 + 2.55, 1.85, 5.05));
      CAFE_SIT = { p: wp, face: Math.atan2(wq.x - wp.x, wq.z - wp.z), cam: wc, pl: pl };
    }
  }
  try { addCafeProps();
  setTimeout(function(){ try { stripGroundPlate(); } catch(eGS){ console.log('PLATESTRIP err '+eGS.message); } }, 1800);
  setTimeout(function(){ try { if (!/[?&]noprops=1/.test(location.search)) addStreetPropsHD(); } catch(eSP0){ console.log("STREETPROPS err "+eSP0.message); } }, 2600); } catch (eCP) {}
  setTimeout(function () {
    var NEW = [['WoodenTable_01', 0.0, 0.02, 5.35, 0.74, 0.0],
               ['WoodenChair_01', -1.05, 0.02, 5.35, 0.95, 1.57],
               ['WoodenChair_01', 1.05, 0.02, 5.35, 0.95, -1.57],
               ['folding_wooden_stool', -1.9, 0.02, 6.3, 0.45, 0.7],
               ['jug_01', 1.95, 0.02, 6.65, 0.55, 0.3],
               ['metal_jug', -2.05, 0.02, 4.65, 0.42, 2.0],
               ['brass_diya_lantern', 2.25, 0.02, 6.95, 0.38, 0.9],
               ['Lantern_01', -2.65, 0.02, 5.65, 0.52, 0.5],
               ['bar_chair_round_01', 2.45, 0.02, 5.55, 1.02, 2.4]];
    try { var _cs = PLACES.filter(function (p) { return p.id === 'cafe'; })[0]; if (_cs) console.log('CAFES ' + _cs.s.toFixed(1) + ' side=' + _cs.side); } catch (eC2) {}
    var idx = 0, placed = 0;
    function next() {
      if (idx >= NEW.length) {
        try {
          console.log('CAFEFURN placed=' + placed + '/' + NEW.length);
          document.title = 'CAFEFURN ' + placed + '/' + NEW.length;
          if (/[?&]camlook=cafe/.test(location.search)) {
            var cs2 = PLACES.filter(function (p) { return p.id === 'cafe'; })[0];
            var pt2 = posAt(cs2.s, cs2.side * 7.5);
            window.__CAMFIX = { p: [pt2.pos.x + pt2.n.x * 3.0, 2.4, pt2.pos.z + pt2.n.z * 3.0], l: [pt2.pos.x, 1.1, pt2.pos.z] };
            console.log('CAMLOOK cafe set');
          }
        } catch (e) {}
        return;
      }
      var row = NEW[idx++];
      loadHDModel(row[0], function (res) {
        if (res) {
          for (var i = 0; i < PLACES.length; i++) {
            var pl = PLACES[i];
            if (pl.id === 'cafe' && pl.mesh) {
              var _o = putHD(row[0], pl.mesh, row[1], row[2], row[3], row[4], row[5]);
              placed++;
              try {
                if (_o) { var _b = new THREE.Box3().setFromObject(_o); var _s = _b.getSize(new THREE.Vector3());
                  console.log('FURN ' + row[0] + ' y0=' + _b.min.y.toFixed(2) + ' y1=' + _b.max.y.toFixed(2) + ' sz=' + _s.x.toFixed(2) + 'x' + _s.y.toFixed(2) + 'x' + _s.z.toFixed(2)); }
              } catch (eB) {}
              break;
            }
          }
        }
        setTimeout(next, 0);
      });
    }
    next();
  }, 1200);


  if (/[?&]props=1/.test(location.search)) {
    var PROPS_ROW = ['WoodenTable_01', 'WoodenChair_01', 'folding_wooden_stool', 'jug_01', 'metal_jug', 'brass_diya_lantern', 'Lantern_01', 'bar_chair_round_01'];
    var heights = { Barrel_01: 0.9, planter_pot_clay: 0.62, metal_trash_can: 0.72, cardboard_box_01: 0.42, painted_wooden_bench: 0.45, metal_stool_01: 0.45,
                    WoodenTable_01: 0.74, WoodenChair_01: 0.95, folding_wooden_stool: 0.45, jug_01: 0.55, metal_jug: 0.42, brass_diya_lantern: 0.38, Lantern_01: 0.52, bar_chair_round_01: 1.02 };
    setTimeout(function () {
      var bx = 0, bz = 0;
      try { console.log('PROPSHOOK start state=' + state + ' player=' + (typeof player)); } catch (e0) {}
      try { bx = player.x; bz = player.z - 3; } catch (e1) { try { console.log('PROPSHOOK noplayer ' + e1.message); } catch (e2) {} return; }
      PROPS_ROW.forEach(function (nm, i) {
        loadHDModel(nm, function (res) {
          try { console.log('PROPSHOOK model ' + nm + ' ' + (res ? 'ok' : 'null')); } catch (e3) {}
          if (!res) return;
          var g = new THREE.Group();
          g.position.set(bx + (i - 2.5) * 1.5, 0, bz);
          scene.add(g);
          putHD(nm, g, 0, 0, 0, heights[nm] || 0.6, 0.6);
          if (i === 0) {
                  try {
              var cp = new THREE.Vector3();
              var cafe = null;
              for (var q2 = 0; q2 < PLACES.length; q2++) if (PLACES[q2].id === 'cafe') cafe = PLACES[q2];
              if (cafe && cafe.mesh) {
                cafe.mesh.getWorldPosition(cp);
                console.log('CAFEPOS ' + cp.x.toFixed(1) + ',' + cp.y.toFixed(1) + ',' + cp.z.toFixed(1));
                window.__CAMFIX = { p: [cp.x + 9, cp.y + 7, cp.z + 9], l: [cp.x, cp.y + 1, cp.z + 3] };
              }
            } catch (eCP2) { try { console.log('CAFEPOS err ' + eCP2.message); } catch (e3) {} }
            try { console.log('PROPSHOOK cam at ' + bx.toFixed(1) + ',' + bz.toFixed(1)); } catch (e) {}
          }
        });
      });
    }, 1200);
  }
  if (/[?&]proptest=1/.test(location.search)) {
    setTimeout(function () {
      var names = ['planter_pot_clay', 'metal_trash_can', 'Barrel_01', 'cardboard_box_01', 'painted_wooden_bench', 'metal_stool_01'];
      names.forEach(function (nm, i) {
        loadHDModel(nm, function () {
          var g = new THREE.Group();
          g.position.set(player.x + (i - 2.5) * 1.6, 0, player.z + 7);
          scene.add(g);
          putHD(nm, g, 0, 0.02, 0, (i === 4 || i === 5) ? 0.45 : 0.75, i * 0.7);
          try { console.log('PROPTEST ' + nm + ' y=' + (HDM[nm] ? HDM[nm].h.toFixed(2) : 'none')); } catch (e) {}
        });
      });
    }, 1500);
  }
  function loadHuman() {
    if (!window.GLB4 || !GLB4.human || !THREE.GLTFLoader) return;
    try {
      new THREE.GLTFLoader().parse(b64buf(GLB4.human), '', function (gl) {
        try {
          var root = gl.scene;
          root.updateMatrixWorld(true);
          var bb = new THREE.Box3().setFromObject(root);
          var h = bb.max.y - bb.min.y || 1;
          HUMAN = { scene: root, clips: gl.animations || [], h: h, minY: bb.min.y };
          for (var ci = 0; ci < HUMAN.clips.length; ci++) {
            var nm = HUMAN.clips[ci].name;
            if (/Walk$/i.test(nm) && !HUMAN_CLIPS.walk) HUMAN_CLIPS.walk = HUMAN.clips[ci];
            if (/Idle$/i.test(nm) && !HUMAN_CLIPS.idle) HUMAN_CLIPS.idle = HUMAN.clips[ci];
          }
          if (!HUMAN_CLIPS.walk && HUMAN.clips.length) HUMAN_CLIPS.walk = HUMAN.clips[0];
          HUMAN_READY = true;
          try { if (ON_FOOT && !FOOT_OBJ) buildFootModel(); } catch (e) {}

          if (PEDS_BUILT) {
            for (var pk = 0; pk < PED_TEXMESH.length; pk++) PED_TEXMESH[pk].visible = false;
            if (!HUMANS.length) spawnHumans(PED_N);
          }
        } catch (e) { }
      }, function () { });
    } catch (e) { }
  }
  var PED_COLS = [0x2f5fa8, 0xc0392b, 0x2e7d4f, 0xd9a02b, 0x6b4a2f, 0x8e44ad, 0x1f2a33, 0xe07a5f,
    0x3f7fbf, 0x9bc53d, 0xb5651d, 0xf0f0f0, 0x4a6fa5, 0xa83232, 0x2b6b57, 0xe8b53a];
  // ---- human bodies: real skin / clothes / hair / face drawn in a shader from body height ----
  var PALS = [
    { skin: 0xd9a97c, hair: 0x1b1512, shirt: 0xf2efe6, pants: 0x39424f, shoe: 0x201a17 },
    { skin: 0xc08a5c, hair: 0x100d0b, shirt: 0x2f6fb5, pants: 0x24282e, shoe: 0x141210 },
    { skin: 0xe2b78f, hair: 0x241a12, shirt: 0xc0483f, pants: 0x4a3f33, shoe: 0x181310 },
    { skin: 0xa9744a, hair: 0x0f0c0a, shirt: 0xe8d9a8, pants: 0x33383f, shoe: 0x201a17 },
    { skin: 0xd6a074, hair: 0x1d1712, shirt: 0x2f7a52, pants: 0x2b3550, shoe: 0x1a1512 },
    { skin: 0xcf9a68, hair: 0x2a1d14, shirt: 0x8a4a8a, pants: 0x3a3226, shoe: 0x171310 },
    { skin: 0xe6c39a, hair: 0x3a2a1c, shirt: 0xd9882a, pants: 0x243a52, shoe: 0x1c1714 },
    { skin: 0xb98050, hair: 0x141110, shirt: 0x5a6b8a, pants: 0x4a4234, shoe: 0x191512 }
  ];
  var BODY_MAT = [], BODY_MEAS = null;
  function glv(h, k) { k = k || 1; return 'vec3(' + [(h >> 16) & 255, (h >> 8) & 255, h & 255].map(function (v) { return Math.min(1, (v / 255) * k).toFixed(4); }).join(',') + ')'; }
  function bodyMeasure(geo) {
    var pos = geo.attributes.position, n = pos.count, minY = 1e9, maxY = -1e9, maxX = 0;
    for (var i = 0; i < n; i++) {
      var y = pos.getY(i), x = Math.abs(pos.getX(i));
      if (y < minY) minY = y; if (y > maxY) maxY = y; if (x > maxX) maxX = x;
    }
    return { minY: minY, H: Math.max(1e-6, maxY - minY), maxX: Math.max(1e-6, maxX) };
  }
  function bodyMaterial(pal, ms) {
    var FRONT = 1.0;
    var code = [
      'float h = clamp((vbp.y - ' + ms.minY.toFixed(6) + ') / ' + ms.H.toFixed(6) + ', 0.0, 1.0);',
      'float az = abs(vbp.z);',
      'float ax = vbp.x * ' + FRONT.toFixed(1) + ';',
      'vec3 c = ' + glv(pal.shirt, 0.46) + ';',
      'c = mix(c, ' + glv(pal.pants, 0.52) + ', 1.0 - smoothstep(0.541, 0.549, h));',
      'c = mix(c, ' + glv(0x2a2f36) + ', bnd(0.452, 0.492, h));',
      'c = mix(c, ' + glv(pal.shoe) + ', 1.0 - smoothstep(0.050, 0.060, h));',
      'c = mix(c, ' + glv(pal.skin, 0.88) + ', bnd(0.058, 0.092, h));',
      'c = mix(c, ' + glv(pal.skin, 0.88) + ', smoothstep(0.786, 0.796, h));',
      'c = mix(c, ' + glv(pal.skin, 0.88) + ', smoothstep(0.0245, 0.0265, az) * smoothstep(0.560, 0.580, h) * (1.0 - smoothstep(0.790, 0.810, h)));',
      'float front = smoothstep(' + (ms.maxX * 0.55).toFixed(6) + ', ' + (ms.maxX * 0.92).toFixed(6) + ', ax);',
      'c = mix(c, ' + glv(pal.hair) + ', smoothstep(0.960, 0.968, h));',
      'c = mix(c, ' + glv(pal.hair) + ', smoothstep(0.878, 0.893, h) * (1.0 - front));',
      'c = mix(c, ' + glv(0x1a1210) + ', bnd(0.893, 0.919, h) * smoothstep(0.0010, 0.0016, az) * (1.0 - smoothstep(0.0030, 0.0036, az)) * front);',
      'c = mix(c, ' + glv(0x7a3a34) + ', bnd(0.858, 0.872, h) * (1.0 - smoothstep(0.0016, 0.0024, az)) * front);',
      'float gr = fract(sin(dot(vbp.xyz, vec3(941.0, 2173.0, 1337.0))) * 43758.5453);',
      'c *= 0.955 + 0.09 * gr;'
    ].join('\n');
    var m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vbp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvbp = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec3 vbp;\nfloat bnd(float a, float b, float h) { float e = 0.0035; return smoothstep(a - e, a + e, h) * (1.0 - smoothstep(b - e, b + e, h)); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + code + '\ndiffuseColor.rgb = c;');
    };
    m.customProgramCacheKey = function () { return 'body'; };
    return m;
  }
  function bodyFor(i, geo) {
    var k = i % PALS.length;
    if (!BODY_MEAS) BODY_MEAS = bodyMeasure(geo);
    if (!BODY_MAT[k]) BODY_MAT[k] = bodyMaterial(PALS[k], BODY_MEAS);
    return BODY_MAT[k];
  }
  function spawnHumans(n) {
    if (!HUMAN_READY) return;
    for (var hi = 0; hi < n; hi++) {
      var obj = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) ? THREE.SkeletonUtils.clone(HUMAN.scene) : HUMAN.scene.clone(true);
      var k = 1.72 / HUMAN.h;
      obj.scale.setScalar(k);
      (function (vi) {
        obj.traverse(function (o) {
          if (o.isMesh || o.isSkinnedMesh) {
            o.castShadow = false; o.receiveShadow = false; o.frustumCulled = true;
            o.material = bodyFor(vi, o.geometry);
          }
        });
      })(hi);
      scene.add(obj);
      var mix = null;
      if (HUMAN_CLIPS.walk) {
        mix = new THREE.AnimationMixer(obj);
        var act = mix.clipAction(HUMAN_CLIPS.walk);
        act.play();
        act.time = Math.random() * 1.4;
      }
      HUMANS.push({ obj: obj, mix: mix });
    }
  }
  var PED_TEXMESH = [], PED_NTEX = 1;
  var PED_AR = [376/120, 439/120, 316/120, 220/120, 271/120, 157/120];
  var _pm = new THREE.Matrix4(), _pp = new THREE.Vector3(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _ps = new THREE.Vector3(1, 1, 1);
  var _pp2 = new THREE.Vector3(), _pq2 = new THREE.Quaternion(), _pe2 = new THREE.Euler();
  var _ms = new THREE.Matrix4(), _zero = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);

  function buildPeds() {
    for (var hz = 0; hz < HUMANS.length; hz++) { scene.remove(HUMANS[hz].obj); }
    HUMANS.length = 0;
    var imgs = (HUMAN_READY ? [] : (window.PEDPNG || []));
    PED_NTEX = Math.max(1, imgs.length);
    var geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0, 0.5, 0);
    var per = Math.ceil(PED_N / PED_NTEX);
    if (HUMAN_READY) spawnHumans(PED_N);
    for (var t = 0; HUMAN_READY ? false : t < PED_NTEX; t++) {
      var tex = new THREE.Texture();
      if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      if (!imgs[t]) continue;
      (function (tx, src) {
        var im = new Image();
        im.onload = function () { tx.image = im; tx.needsUpdate = true; };
        im.src = src;
      })(tex, imgs[t]);
      var mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
      var im2 = new THREE.InstancedMesh(geo, mat, per);
      im2.frustumCulled = false;
      im2.castShadow = false;
      scene.add(im2);
      PED_TEXMESH.push(im2);
    }
    for (var i = 0; i < PED_N; i++) {
      var kid = Math.random() < 0.16;
      var tx = i % PED_NTEX;
      PEDS.push({
        idx: i, s: Math.random() * trackLen, side: ((Math.random() * trackLen < 245) ? 1 : (Math.random() < 0.5 ? -1 : 1)),
        lat: 0, spd: (Math.random() < 0.22 ? 0 : rnd(1.1, 2.2)) * (Math.random() < 0.5 ? -1 : 1),
        t: Math.random() * 6, cool: 0, cross: (i % 6 === 0),
        kid: kid, tx: tx, slot: Math.floor(i / PED_NTEX),
        h: kid ? rnd(1.02, 1.18) : rnd(1.62, 1.82),
        phase: Math.random() * 6.28
      });
      var p0 = PEDS[i];
      p0.w = p0.h / (PED_AR[tx] || 3.0);
    }
    PEDS_BUILT = true;
  }

  function updatePeds(dt, pp) {
    var half = CFG.roadW / 2 + CFG.kerbW;
    var cx = camera.position.x, cz = camera.position.z;
    for (var i = 0; i < PEDS.length; i++) {
      var p = PEDS[i];
      p.t += dt;
      if (p.cool > 0) p.cool -= dt;
      p.s = (p.s + p.spd * dt + trackLen) % trackLen;
      if (player && typeof player.s === 'number') {
        var dsp = ((p.s - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5;
        if (dsp < -58 || dsp > 108) p.s = (player.s + (Math.random() < 0.3 ? rnd(-58, -14) : rnd(6, 108)) + trackLen) % trackLen;
      }
      var sd0 = p.side;
      if (typeof CD !== 'undefined' && CD && CD.sea && sd0 === -1 && p.s > 8 && p.s < 245) sd0 = 1;
      var lat = sd0 * (half + 1.4 + 0.9 * Math.sin(p.s * 0.05 + i));
      if (p.cross) lat = Math.sin(p.t * 0.42 + i) * (CFG.roadW / 2 - 0.6);
      var q = posAt(p.s, lat);
      p.phase += dt * (1.4 + Math.abs(p.spd) * 2.2);
      var bob = Math.abs(Math.sin(p.phase)) * 0.02;
      var gy = Math.abs(lat) > half ? 0.24 : 0.02;
      var yawC = Math.atan2(cx - q.pos.x, cz - q.pos.z);
      _pe2.set(0, yawC, 0, 'YXZ');
      _pq2.setFromEuler(_pe2);
      _pp2.set(q.pos.x, gy + bob, q.pos.z);
      var _ddx = q.pos.x - cx, _ddz = q.pos.z - cz;
      var _near = (_ddx * _ddx + _ddz * _ddz) < QUAL.pedFar2;
      _ps.set(_near ? p.w : 0.0001, _near ? p.h : 0.0001, 1);
      _ms.compose(_pp2, _pq2, _ps);
      if (HUMANS[i]) {
        var ho = HUMANS[i].obj;
        ho.visible = _near;
        ho.position.set(q.pos.x, gy, q.pos.z);
        var face = p.spd === 0 ? yawC : Math.atan2(q.tan.x * Math.sign(p.spd), q.tan.z * Math.sign(p.spd));
        ho.rotation.y = face;
        if (HUMANS[i].mix) HUMANS[i].mix.update(p.spd === 0 ? 0 : dt * (0.7 + Math.abs(p.spd) * 0.35));
      } else if (PED_TEXMESH[p.tx]) PED_TEXMESH[p.tx].setMatrixAt(p.slot, _ms);
      if (state !== 'play' || p.cool > 0) continue;
      var ds = Math.abs(((p.s - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5);
      if (ds < 2.4 && Math.abs(lat - player.lat) < 2.4 && player.spd > 4) {
        p.cool = 3;
        var hardHit = player.spd > 8;
        if (hardHit) {
          damage += 1;
          score = Math.max(0, score - 70);
          toast('خدت واحد! خلي بالك', '#ff8a6a');
          pedFight();
          beep(150, 0.22, 'sawtooth', 0.13);
          if (vibOn && navigator.vibrate) { try { navigator.vibrate(90); } catch (e) {} }
        } else {
          player.spd = Math.max(2, player.spd * 0.45);
          toast('خلي بالك من الناس', '#ffd27a');
          beep(230, 0.12, 'sine', 0.07);
        }
        shakeT = 0.55; flashT = 0.18;
        p.s = (player.s + rnd(60, 140)) % trackLen;
      }
    }
    for (var k = 0; k < PED_TEXMESH.length; k++) PED_TEXMESH[k].instanceMatrix.needsUpdate = true;
  }

  // ---------------- street life: speed bumps + traffic lights ----------------
  var BUMPS = [], BUMP_MESHES = [], BUMPS_MESH = null, LIGHTS = [], bumpCool = 0, redCool = 0;
  function buildStreetLife() {
    // speed bumps: one merged mesh, dark rubber with yellow stripes
    var parts = [], bs = [];
    for (var i = 0; i < 6; i++) {
      var sPos = (trackLen * (i + 0.5)) / 6 + 12;
      bs.push(sPos);
      var q = posAt(sPos, 0);
      var ang = Math.atan2(q.tan.x, q.tan.z);
      var seg = 16;
      for (var k = 0; k < seg; k++) {
        var xo = -CFG.roadW / 2 + (k + 0.5) * (CFG.roadW / seg);
        var c = (k % 4 === 0) ? 0xd9b53a : 0x2a2a30;
        parts.push({ g: BOX, p: [xo, 0.07, 0], s: [CFG.roadW / seg - 0.04, 0.14, 0.95], c: c });
      }
      var geo = mergeParts(parts);
      var m = new THREE.Mesh(geo, vcMat());
      m.position.copy(q.pos); m.rotation.y = ang;
      m.receiveShadow = true;
      m.userData.isBump = true;
      scene.add(m);
      BUMP_MESHES.push(m);
      parts = [];
    }
    BUMPS = bs;
    // traffic lights
    var poleParts = [
      { g: CYL, p: [0, 1.9, 0], s: [0.09, 3.8, 0.09], c: 0x3b4148 },
      { g: BOX, p: [0, 3.95, 0], s: [0.42, 1.15, 0.30], c: 0x1d2126 },
      { g: BOX, p: [0, 4.55, 0], s: [0.5, 0.12, 0.36], c: 0x2b3038 }
    ];
    var poleGeo = mergeParts(poleParts);
    var spots = [0.17, 0.55, 0.86];
    for (var j = 0; j < spots.length; j++) {
      var sp = trackLen * spots[j];
      var pq = posAt(sp, CFG.roadW / 2 + 1.0);
      var pole = new THREE.Mesh(poleGeo, vcMat());
      pole.position.copy(pq.pos);
      pole.rotation.y = Math.atan2(pq.tan.x, pq.tan.z);
      pole.castShadow = true;
      scene.add(pole);
      var lamps = [];
      for (var L = 0; L < 3; L++) {
        var lm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.10),
          new THREE.MeshBasicMaterial({ color: 0x1b1b1b }));
        lm.position.set(pq.pos.x, 4.34 - L * 0.34, pq.pos.z);
        lm.position.x += Math.sin(Math.atan2(pq.tan.x, pq.tan.z)) * 0.16;
        lm.position.z += Math.cos(Math.atan2(pq.tan.x, pq.tan.z)) * 0.16;
        lm.rotation.y = Math.atan2(pq.tan.x, pq.tan.z);
        scene.add(lm);
        lamps.push(lm);
      }
      LIGHTS.push({ s: sp, lamps: lamps, ph: Math.random() * 14 });
    }
  }
  function updateStreetLife(dt) {
    if (bumpCool > 0) bumpCool -= dt;
    if (redCool > 0) redCool -= dt;
    // traffic light colours
    for (var i = 0; i < LIGHTS.length; i++) {
      var L = LIGHTS[i];
      L.ph = (L.ph + dt) % 14;
      var green = L.ph < 7, amber = L.ph >= 7 && L.ph < 9;
      L.lamps[0].material.color.setHex(L.ph >= 9 ? 0xff2b1e : 0x3a1210);
      L.lamps[1].material.color.setHex(amber ? 0xffb01e : 0x3a2a08);
      L.lamps[2].material.color.setHex(green ? 0x2bff7a : 0x0d3a1c);
      if (state === 'play' && L.ph >= 9 && L.ph < 13.6) {
        var ds = Math.abs(((L.s - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5);
        if (ds < 2.2 && Math.abs(player.lat) < CFG.roadW / 2 && player.spd > 6 && redCool <= 0) {
          redCool = 6;
          score = Math.max(0, score - 40);
          toast('إشارة حمراء! خد بالك', '#ff8a6a');
          beep(210, 0.18, 'square', 0.10);
        }
      }
    }
    // speed bumps
    if (state === 'play' && bumpCool <= 0 && player.spd > 3) {
      for (var b = 0; b < BUMPS.length; b++) {
        var db = Math.abs(((BUMPS[b] - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5);
        if (db < 1.1) {
          bumpCool = 0.9;
          shakeT = Math.max(shakeT, 0.32);
          player.spd *= 0.88;
          beep(90, 0.12, 'sine', 0.10);
          if (vibOn && navigator.vibrate) { try { navigator.vibrate(35); } catch (e) {} }
          break;
        }
      }
    }
  }

  // ---------------- adverts + district signs ----------------
  var ADS = [
    { t: 'وكالة الريان جولد بلس', bg: '#1b1b28', fg: '#ffd75e' },
    { t: 'ريان مصر', bg: '#0f4a2f', fg: '#b8ffd8' },
    { t: 'الريان جولد بلس — عقارات', bg: '#5a1320', fg: '#ffdca8' },
    { t: 'مياه النيل', bg: '#0b3d63', fg: '#bfe9ff' },
    { t: 'شاي العروسة', bg: '#7a1010', fg: '#fff0c0' },
    { t: 'كشري التحرير', bg: '#8a5a06', fg: '#fff6d0' },
    { t: 'موبايلات النور', bg: '#2a1a4a', fg: '#d9c8ff' },
    { t: 'أسمنت الهلال', bg: '#2f3338', fg: '#e6e9ee' },
    { t: 'بسكويت الشرق', bg: '#8c3b10', fg: '#ffe4b8' },
    { t: 'توك توك — ريان مصر', bg: '#123a2a', fg: '#9df5c8' }
  ];
  var ADGLOW = null;
  var DISTRICTS = ['شبرا الخيمة', 'المطرية', 'عين شمس', 'المرج', 'الزاوية الحمرا', 'روض الفرج', 'بولاق الدكرور', 'السيدة زينب'];
  function cityDistricts() {
    if (typeof CO !== 'undefined' && CO && CO.i > 0 && CO_LIST[CO.i] && CO_LIST[CO.i].streets) return CO_LIST[CO.i].streets;
    try {
      if (typeof CITIES_DATA !== 'undefined' && CITIES_DATA[CITY]) {
        var nm = CITIES_DATA[CITY].name;
        var arr = (typeof PLACES_DATA !== 'undefined' && PLACES_DATA) ? PLACES_DATA[nm] : null;
        if (arr && arr.length >= 4) return arr;
        if (nm) return [nm, CITIES_DATA[CITY].district || nm, nm + ' الجديدة', nm + ' القبلية'];
      }
    } catch (e) {}
    return DISTRICTS;
  }
  var GLOWQ = [];
  function buildAds() {
    var half = CFG.roadW / 2 + CFG.kerbW + CFG.walkW;
    var posts = [];
    for (var i = 0; i < ADS.length; i++) {
      var idx = Math.floor((i + 0.5) * NS / ADS.length);
      var S = SAMP[idx];
      var side = (i % 2 === 0) ? -1 : 1;
      var off = side * (half - 0.6);
      var tex = signTexture(ADS[i].t, ADS[i].bg, ADS[i].fg);
      var mat = new THREE.MeshBasicMaterial({ map: tex });
      var b = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.1), mat);
      var bx = S.p.x + S.n.x * off, bz = S.p.z + S.n.z * off;
      b.position.set(bx, 5.6, bz);
      b.rotation.y = Math.atan2(S.t.x, S.t.z) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      b.userData.adSign = 1; b.userData.adIdx = i;
      scene.add(b);
      SIGNS.push(b);
      posts.push({ x: bx, y: 2.8, z: bz, sx: 0.22, sy: 5.6, sz: 0.22, ry: 0 });
      // glow quad behind the board, only lit at night
      var gc = new THREE.Color(ADS[i].fg);
      var gp = new THREE.Vector3(bx, 5.6, bz);
      var gq = [new THREE.Vector3(-4.9, -1.9, 0), new THREE.Vector3(4.9, -1.9, 0), new THREE.Vector3(4.9, 1.9, 0), new THREE.Vector3(-4.9, 1.9, 0)];
      var ga = Math.PI * 0 + Math.atan2(S.t.x, S.t.z) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      var cosA = Math.cos(ga), sinA = Math.sin(ga);
      var gv = [], gn = [], gcol = [];
      var order = [0, 1, 2, 0, 2, 3];
      for (var gi = 0; gi < 6; gi++) {
        var pt = gq[order[gi]];
        gv.push(gp.x + pt.x * cosA + 0.35 * (side > 0 ? -1 : 1) * Math.sin(ga),
                gp.y + pt.y,
                gp.z - pt.x * sinA + 0.35 * (side > 0 ? -1 : 1) * Math.cos(ga));
        gn.push(0, 0, 1);
        gcol.push(gc.r * 0.55, gc.g * 0.55, gc.b * 0.55);
      }
      GLOWQ.push({ v: gv, n: gn, c: gcol });
      posts.push({ x: bx + S.t.x * 3.2, y: 2.8, z: bz + S.t.z * 3.2, sx: 0.22, sy: 5.6, sz: 0.22, ry: 0 });
      posts.push({ x: bx - S.t.x * 3.2, y: 2.8, z: bz - S.t.z * 3.2, sx: 0.22, sy: 5.6, sz: 0.22, ry: 0 });
    }
    var DLIST = cityDistricts();
    for (var d = 0; d < DLIST.length; d++) {
      var idx2 = Math.floor((d + 0.25) * NS / DLIST.length);
      var S2 = SAMP[idx2];
      var side2 = (d % 2 === 0) ? 1 : -1;
      var off2 = side2 * (half - 1.0);
      var tex2 = signTexture(DLIST[d], '#12562f', '#f4fff8');
      var sm = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.6), new THREE.MeshBasicMaterial({ map: tex2 }));
      sm.position.set(S2.p.x + S2.n.x * off2, 3.5, S2.p.z + S2.n.z * off2);
      sm.rotation.y = Math.atan2(S2.t.x, S2.t.z) + (side2 > 0 ? -Math.PI / 2 : Math.PI / 2);
      scene.add(sm);
      posts.push({ x: sm.position.x, y: 1.7, z: sm.position.z, sx: 0.16, sy: 3.4, sz: 0.16, ry: 0 });
    }
    addInstanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x6b7280 }), posts, true, false);
    var allV = [], allN = [], allC = [];
    for (var gq2 = 0; gq2 < GLOWQ.length; gq2++) {
      var G = GLOWQ[gq2];
      for (var k2 = 0; k2 < G.v.length; k2++) { allV.push(G.v[k2]); }
      for (var k3 = 0; k3 < G.n.length; k3++) { allN.push(G.n[k3]); }
      for (var k4 = 0; k4 < G.c.length; k4++) { allC.push(G.c[k4]); }
    }
    var gg2 = new THREE.BufferGeometry();
    gg2.setAttribute('position', new THREE.Float32BufferAttribute(allV, 3));
    gg2.setAttribute('normal', new THREE.Float32BufferAttribute(allN, 3));
    gg2.setAttribute('color', new THREE.Float32BufferAttribute(allC, 3));
    ADGLOW = new THREE.Mesh(gg2, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    scene.add(ADGLOW);
  }

  // ---------------- ambience (WebAudio only) ----------------
  var ambNoise = null, ambGain = null, birdT = 0, cricketT = 0;
  var crowdNoise = null, crowdGain = null, streetT = 3, streetLfo = null;
  function streetEvent() {
    if (!AC || muted || state !== 'play') return;
    var pickN = Math.random();
    var t0 = AC.currentTime;
    if (pickN < 0.34) {
      // distant car horn
      var f = 300 + Math.random() * 220;
      for (var h = 0; h < 2; h++) {
        var o = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 900;
        o.type = 'square'; o.frequency.value = f * (h ? 0.75 : 1);
        var st = t0 + h * 0.22;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(0.022, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.17);
        o.connect(lp); lp.connect(g); g.connect(busAmb || master);
        o.start(st); o.stop(st + 0.19);
      }
    } else if (pickN < 0.44) {
      // passing car whoosh (filtered noise sweep)
      try {
        var wlen = Math.floor(AC.sampleRate * 0.7);
        var wb = AC.createBuffer(1, wlen, AC.sampleRate);
        var wd = wb.getChannelData(0);
        for (var wi = 0; wi < wlen; wi++) wd[wi] = (Math.random() * 2 - 1) * (1 - wi / wlen);
        var ws = AC.createBufferSource(); ws.buffer = wb;
        var wf = AC.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 1.4;
        var wg = AC.createGain(); wg.gain.value = 0.0;
        wf.frequency.setValueAtTime(420 + Math.random() * 220, t0);
        wf.frequency.exponentialRampToValueAtTime(1500 + Math.random() * 900, t0 + 0.55);
        wg.gain.setValueAtTime(0.0001, t0);
        wg.gain.exponentialRampToValueAtTime(0.030, t0 + 0.22);
        wg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.62);
        ws.connect(wf); wf.connect(wg); wg.connect(busAmb || master);
        ws.start(t0); ws.stop(t0 + 0.68);
      } catch (eWh) {}
    } else if (pickN < 0.56) {
      // kids shouting
      for (var k = 0; k < 3; k++) {
        var ko = AC.createOscillator(), kg = AC.createGain(), kf = AC.createBiquadFilter();
        kf.type = 'bandpass'; kf.frequency.value = 1300 + Math.random() * 700; kf.Q.value = 6;
        ko.type = 'sawtooth';
        ko.frequency.setValueAtTime(380 + Math.random() * 160, t0 + k * 0.16);
        ko.frequency.linearRampToValueAtTime(300 + Math.random() * 120, t0 + k * 0.16 + 0.13);
        kg.gain.setValueAtTime(0.0001, t0 + k * 0.16);
        kg.gain.exponentialRampToValueAtTime(0.018, t0 + k * 0.16 + 0.03);
        kg.gain.exponentialRampToValueAtTime(0.0001, t0 + k * 0.16 + 0.14);
        ko.connect(kf); kf.connect(kg); kg.connect(busAmb || master);
        ko.start(t0 + k * 0.16); ko.stop(t0 + k * 0.16 + 0.16);
      }
    } else if (pickN < 0.72) {
      // dog barking far away
      for (var d = 0; d < 2; d++) {
        var ds = t0 + d * 0.26;
        var dlen = Math.floor(AC.sampleRate * 0.09);
        var db = AC.createBuffer(1, dlen, AC.sampleRate), dd = db.getChannelData(0);
        for (var q = 0; q < dlen; q++) dd[q] = (Math.random() * 2 - 1) * (1 - q / dlen);
        var dsrc = AC.createBufferSource(); dsrc.buffer = db;
        var df = AC.createBiquadFilter(); df.type = 'bandpass'; df.frequency.value = 520; df.Q.value = 2.4;
        var dg = AC.createGain(); dg.gain.value = 0.05;
        dsrc.connect(df); df.connect(dg); dg.connect(busAmb || master);
        dsrc.start(ds); dsrc.stop(ds + 0.1);
      }
    } else if (pickN < 0.88) {
      // kiosk clatter: bottles and coins
      for (var c = 0; c < 4; c++) {
        var cs = t0 + Math.random() * 0.5;
        var co = AC.createOscillator(), cg = AC.createGain();
        co.type = 'triangle'; co.frequency.value = 1400 + Math.random() * 1600;
        cg.gain.setValueAtTime(0.0001, cs);
        cg.gain.exponentialRampToValueAtTime(0.016, cs + 0.005);
        cg.gain.exponentialRampToValueAtTime(0.0001, cs + 0.07);
        co.connect(cg); cg.connect(busAmb || master);
        co.start(cs); co.stop(cs + 0.08);
      }
    } else {
      // someone talking close by
      voiceSay(135 + Math.random() * 60);
    }
  }
  function ambienceInit() {
    if (!AC || ambGain) return;
    try {
      var len = Math.floor(AC.sampleRate * 2);
      var buf = AC.createBuffer(1, len, AC.sampleRate);
      var d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) {
        var w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.2;
      }
      ambNoise = AC.createBufferSource();
      ambNoise.buffer = buf; ambNoise.loop = true;
      var lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.7;
      ambGain = AC.createGain(); ambGain.gain.value = 0;
      ambNoise.connect(lp); lp.connect(ambGain); ambGain.connect(busAmb || master);
      ambNoise.start();
      // crowd murmur layer (band-passed noise, slow wobble)
      crowdGain = AC.createGain(); crowdGain.gain.value = 0; crowdGain.connect(busAmb || master);
      var cb = AC.createBuffer(1, len, AC.sampleRate), cd = cb.getChannelData(0);
      for (var j = 0; j < len; j++) cd[j] = (Math.random() * 2 - 1) * 0.6;
      crowdNoise = AC.createBufferSource(); crowdNoise.buffer = cb; crowdNoise.loop = true;
      var cf1 = AC.createBiquadFilter(); cf1.type = 'bandpass'; cf1.frequency.value = 780; cf1.Q.value = 1.1;
      var cf2 = AC.createBiquadFilter(); cf2.type = 'bandpass'; cf2.frequency.value = 1750; cf2.Q.value = 1.6;
      crowdNoise.connect(cf1); cf1.connect(cf2); cf2.connect(crowdGain);
      crowdNoise.start();
    } catch (e) { ambGain = null; }
  }
  function chirp() {
    if (!AC || muted) return;
    var n = 2 + Math.floor(Math.random() * 2);
    for (var i = 0; i < n; i++) {
      var t0 = AC.currentTime + i * 0.075;
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(2300 + Math.random() * 900, t0);
      o.frequency.exponentialRampToValueAtTime(1500 + Math.random() * 600, t0 + 0.06);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.034, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + 0.09);
    }
  }
  function cricket() {
    if (!AC || muted) return;
    for (var i = 0; i < 3; i++) {
      var t0 = AC.currentTime + i * 0.055;
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'triangle'; o.frequency.value = 4200 + Math.random() * 300;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.015, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + 0.05);
    }
  }
  function ambTick(dt) {
    if (!AC || !ambGain) return;
    var target = state === 'play' ? (pal.night ? 0.040 : 0.055) : 0.015;
    if (muted) target = 0;
    ambGain.gain.setTargetAtTime(target, AC.currentTime, 0.5);
    if (crowdGain) {
      var cTarget = state === 'play' ? (pal.night ? 0.020 : 0.026) : 0.004;
      if (muted) cTarget = 0;
      crowdGain.gain.setTargetAtTime(cTarget, AC.currentTime, 0.7);
      if (!streetLfo && crowdNoise) {
        // slow wobble so the crowd sounds alive
        try {
          streetLfo = AC.createOscillator(); var lg = AC.createGain();
          streetLfo.frequency.value = 0.23; lg.gain.value = 0.35;
          streetLfo.connect(lg); lg.connect(crowdGain.gain); streetLfo.start();
        } catch (e) { streetLfo = null; }
      }
    }
    if (state === 'play' && !muted) { streetT -= dt; if (streetT <= 0) { streetEvent(); streetT = 1.15 + Math.random() * 2.5; } }
    birdT -= dt; cricketT -= dt;
    if (state === 'play' && !muted) {
      if (!pal.night && birdT <= 0) { chirp(); birdT = rnd(7, 15); }
      if (pal.night && cricketT <= 0) { cricket(); cricketT = rnd(1.8, 4.0); }
    }
  }

  // ---------------- orders, phone, economy ----------------

  // ---------------- countries (travel between countries) ----------------
  var CO_SIGN_AR = ['بقالة', 'كشري', 'صيدلية', 'موبايلات', 'حلاق', 'فول وطعمية', 'ورشة', 'كافيه', 'عطارة', 'مخبز', 'جزار', 'ملبس'];
  var CO_SIGN_SA = ['بقالة', 'تمور', 'صيدلية', 'موبايلات', 'حلاق', 'مخبز', 'عطارة', 'قهوة', 'مطعم', 'ورشة', 'ملبس', 'جزار'];
  var CO_SIGN_AE = ['بقالة', 'صيدلية', 'موبايلات', 'كافيه', 'حلاق', 'عطارة', 'مخبز', 'ملبس', 'مطعم', 'ورشة', 'تمور', 'جزار'];
  var CO_SIGN_JO = ['بقالة', 'صيدلية', 'موبايلات', 'كافيه', 'حلاق', 'عطارة', 'مخبز', 'ملبس', 'مطعم', 'ورشة', 'حلويات', 'جزار'];
  var CO_SIGN_TR = ['FIRIN', 'BAKKAL', 'ECZANE', 'KAFE', 'BERBER', 'KEBAP', 'MARKET', 'CAY', 'FIRIN', 'LOKUM', 'SIMIT', 'BAKKAL'];
  var CO_SIGN_DE = ['BÄCKEREI', 'APOTHEKE', 'DÖNER', 'MARKT', 'FRISEUR', 'CAFÉ', 'KIOSK', 'BÄCKEREI', 'APOTHEKE', 'MARKT', 'DÖNER', 'CAFÉ'];
  var CO_LIST = [
    { n: 'مصر', f: 'EG', cur: 'ج.م', rate: 1, fog: 0xc6dae4, tint: 0xffffff, sky: 0xffffff,
      ground: 0x8e8a82, road: 0xffffff, palm: 1, words: CO_SIGN_AR, amb: 0xffe3bb, sunc: 0xffe0b4, hemi: 0xbfd8ff,
      scols: ['#c0392b', '#1f6f8b', '#2d7a46', '#8e44ad', '#b9770e', '#1a5276'],
      cars: [0xd8d8dc, 0x2c3e50, 0xb03a2e, 0x3f6b8a, 0xe6e6e2, 0x7d5a3c],
      streets: ['الزيتون', 'مدينة نصر', 'شبرا', 'المعادي', 'حلوان', 'الدقي', 'المهندسين', 'عين شمس', 'السيدة زينب', 'بولاق', 'العباسية', 'المرج'],
      names: ['طارق', 'كريم', 'سعيدة', 'فاطمة', 'نادية', 'مصطفى', 'عم فتحي', 'سلوى'] },
    { n: 'السعودية', f: 'SA', cur: 'ر.س', rate: 0.35, fog: 0xe8d5a8, tint: 0xffffff, sky: 0xffeec4,
      ground: 0xc9b088, road: 0xf2ecdf, palm: 1.5, words: CO_SIGN_SA, amb: 0xffcf92, sunc: 0xffd79a, hemi: 0xffe2b0,
      scols: ['#1f6b3a', '#8a5a1e', '#1a5276', '#7a2f2f', '#2d7a46', '#b9770e'],
      cars: [0xf2f2f2, 0xe6e2d8, 0x2b2b2b, 0x9aa0a6, 0xc9c2b4, 0x3f4b5a],
      streets: ['العليا', 'الملز', 'النسيم', 'الروضة', 'السلامة', 'الحمراء', 'الشرفية', 'الفيصلية', 'النزهة', 'العزيزية', 'الخالدية', 'الربوة'],
      names: ['عبدالله', 'سلطان', 'نورة', 'منى', 'فهد', 'ريم'] },
    { n: 'الإمارات', f: 'AE', cur: 'د.إ', rate: 0.40, fog: 0xd2e6f7, tint: 0xffffff, sky: 0xf6fbff,
      ground: 0xd6d0c2, road: 0x9fa7ae, palm: 1.1, words: CO_SIGN_AE, amb: 0xdcefff, sunc: 0xf2f8ff, hemi: 0xcfe8ff,
      scols: ['#1f4f7a', '#c9a227', '#2d7a46', '#8e44ad', '#1a5276', '#b9770e'],
      cars: [0xffffff, 0xf4f4f4, 0x14171a, 0xc9ced4, 0x1f4f7a, 0xe8e8e8],
      streets: ['ديرة', 'بر دبي', 'الكرامة', 'المشرف', 'النهدة', 'القصيص', 'الرفاعة', 'السطوة', 'الخان', 'أبو هيل', 'المنخول', 'البرشاء'],
      names: ['سعيد', 'خالد', 'شيخة', 'لطيفة', 'ماجد', 'عفراء'] },
    { n: 'الأردن', f: 'JO', cur: 'د.أ', rate: 0.15, fog: 0xd8cfb6, tint: 0xffffff, sky: 0xfff4d8,
      ground: 0xc8bda2, road: 0xffffff, palm: 0.4, words: CO_SIGN_JO, amb: 0xffe8c4, sunc: 0xffe6b8, hemi: 0xd8e4ff,
      scols: ['#7a2f2f', '#1a5276', '#2d7a46', '#8a6d1f', '#4a3b6b', '#b9770e'],
      cars: [0xe6e6e2, 0x2c3e50, 0x9aa0a6, 0xb03a2e, 0xd8d8dc, 0x555a60],
      streets: ['العبدلي', 'جبل عمان', 'الشميساني', 'الصويفية', 'وادي السير', 'الجبيهة', 'الزرقاء', 'إربد', 'المفرق', 'الرصيفة', 'تلاع العلي', 'مرج الحمام'],
      names: ['زيد', 'أحمد', 'رنا', 'هبة', 'معاذ', 'سلمى'] },
    { n: 'تركيا', f: 'TR', cur: 'ل.ت', rate: 4.5, fog: 0xd9d3c4, tint: 0xffffff, sky: 0xf6efe2,
      ground: 0x8f8574, road: 0x8e8f93, palm: 0.08, words: CO_SIGN_TR, amb: 0xffcda8, sunc: 0xffcf9e, hemi: 0xffd8c0,
      scols: ['#b03a2e', '#c0392b', '#e67e22', '#8e2f5a', '#1a5276', '#7a1f2b'],
      cars: [0xd8d8dc, 0x2c3e50, 0xb03a2e, 0x555a60, 0xe6e6e2, 0x1f4d3a],
      streets: ['بشكتاش', 'قاضي كوي', 'أوسكودار', 'شيشلي', 'باكير كوي', 'فاتح', 'بي أوغلو', 'أورطاكوي', 'نجاتي بيه', 'مرتر', 'أولوس', 'كاديكوي'],
      names: ['محمد', 'أمينة', 'يوسف', 'زينب', 'علي', 'فاطمة'] },
    { n: 'ألمانيا', f: 'DE', cur: 'EUR', rate: 0.18, fog: 0xc2ccd6, tint: 0xffffff, sky: 0xeff3f8,
      ground: 0x7c817c, road: 0x6d7176, palm: 0, words: CO_SIGN_DE, amb: 0xbfccdb, sunc: 0xdfe9f5, hemi: 0xa8bccf,
      scols: ['#1b3a5c', '#7a1f2b', '#2b2b2b', '#1f4d3a', '#8a6d1f', '#33404d'],
      cars: [0xffffff, 0xe8e8e8, 0x2b2b2b, 0x555a60, 0xb0b4b8, 0x1b1b1b],
      streets: ['ميته', 'كروزبرغ', 'شارلوتنبورغ', 'نويكولن', 'بانكوف', 'فيدينغ', 'ألشتات', 'هايدهاوزن', 'شفابينغ', 'زندلينغ', 'موابيت', 'تيرغارتن'],
      names: ['أمين', 'لينا', 'عمر', 'ياسمين', 'كريم', 'سارة'] }
  ];
  var CO_LATIN = {
    4: ['TURKCELL', 'ISTANBUL KEBAP', 'ÇAY BAHÇESİ', 'BAKKAL', 'ECZANE', 'FIRIN'],
    5: ['AL RAYAN GOLD', 'BÄCKEREI', 'DÖNER HAUS', 'APOTHEKE', 'ECKART MARKT', 'FRISEUR']
  };
  var CO_DEF = {
    1: { set: 4.4, dens: 0.52, fLo: 3, fHi: 7, wLo: 11, wHi: 20, palm: 1.6, props: 0.9,
         cols: [0xe8cf9e, 0xdfc188, 0xd8b878, 0xe6d3a8, 0xc9a870, 0xf0dfb8, 0xd2b184] },
    2: { set: 2.9, dens: 0.26, fLo: 14, fHi: 30, wLo: 16, wHi: 30, palm: 1.0, props: 1.4,
         cols: [0xffffff, 0xf4f9fd, 0xd7e6f2, 0xbfd6ea, 0xeaf2f8, 0xa9c4dc, 0xf7fbff] },
    3: { set: 3.7, dens: 0.58, fLo: 3, fHi: 8, wLo: 10, wHi: 18, palm: 0.4, props: 1.0,
         cols: [0xefe7d2, 0xe6dcc4, 0xf2ecdb, 0xd9cfb6, 0xf6f0e0, 0xcbbfa4] },
    4: { set: 3.1, dens: 0.34, fLo: 4, fHi: 10, wLo: 10, wHi: 19, palm: 0.1, props: 1.5,
         cols: [0xc06a45, 0xb85f3a, 0xd08a5c, 0xa9563a, 0xd9a071, 0xc9764a, 0xe0a878] },
    5: { set: 2.9, dens: 0.30, fLo: 4, fHi: 7, wLo: 12, wHi: 22, palm: 0, props: 1.2,
         cols: [0x9aa2ab, 0x8b939c, 0xa8b0b8, 0x6f767d, 0xb8bfc6, 0x8a7f74, 0x707880] }
  };
  var CO = { i: 0, gateS: 0, signMesh: null, signMesh2: null, prevS: -1, built: false, ready: false };
  var CUR_SYM = 'ج.م', CUR_RATE = 1;
  function coC() { return CO_LIST[CO.i] || CO_LIST[0]; }
  function coM(v) { return Math.round(v * CUR_RATE) + ' ' + CUR_SYM; }
  function coNames() { var c = coC(); return (CO.i > 0 && c.names) ? c.names : PNAMES; }
  function gateSignTex(txt) {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    var x = cv.getContext('2d');
    x.fillStyle = '#0e1a2a'; x.fillRect(0, 0, 512, 128);
    x.strokeStyle = '#ffd75e'; x.lineWidth = 8; x.strokeRect(6, 6, 500, 116);
    x.fillStyle = '#ffd75e'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 46px Tahoma, Arial';
    x.fillText(txt, 256, 68);
    var t = new THREE.CanvasTexture(cv);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function coSign() {
    var N = CO_LIST.length;
    var nxt = CO_LIST[(CO.i + 1) % N], prv = CO_LIST[(CO.i - 1 + N) % N];
    var pairs = [
      [CO.signMesh, gateSignTex('\u0623\u0647\u0644\u0627\u064b \u0641\u064a ' + nxt.n + '  [' + nxt.f + ']')],
      [CO.signMesh2, gateSignTex('\u0623\u0647\u0644\u0627\u064b \u0641\u064a ' + prv.n + '  [' + prv.f + ']')]
    ];
    for (var i = 0; i < pairs.length; i++) {
      var m = pairs[i][0];
      if (!m) continue;
      var old = m.material.map;
      m.material.map = pairs[i][1];
      m.material.needsUpdate = true;
      if (old && old.dispose) old.dispose();
    }
  }
  function coApply() {
    var c = coC();
    CUR_SYM = c.cur; CUR_RATE = c.rate;
    try {
      scene.fog.color.setHex(c.fog);
      if (SKYDOME && SKYDOME.mesh && SKYDOME.mesh.material && SKYDOME.mesh.material.color) SKYDOME.mesh.material.color.setHex(c.sky || 0xffffff);
      if (sun && sun.color) sun.color.setHex(CO.i === 0 ? 0xffe0b4 : 0xffe8c6);
      for (var i = 0; i < BLDM.length; i++) { var m = BLDM[i]; if (m && m.material && m.material.color) m.material.color.setHex(c.tint || 0xffffff); }
    } catch (e) {}
    try {
      if (c.amb && amb) amb.color.setHex(c.amb);
      if (c.sunc && sun) sun.color.setHex(c.sunc);
      if (c.hemi && hemi) hemi.color.setHex(c.hemi);
    } catch (eL) {}
    try { if (GROUND && c.ground) GROUND.material.color.setHex(c.ground); } catch (eG) {}
    try { if (ROAD && c.road) ROAD.material.color.setHex(c.road); } catch (eR) {}
    try {
      if (SIGNS && c.words) {
        for (var si = 0; si < SIGNS.length; si++) {
          var sm2 = SIGNS[si];
          if (!sm2 || !sm2.userData || !sm2.userData.kerbSign || !sm2.material) continue;
          if (sm2.userData.coSig === CO.i) continue;
          var t2x = signTexture(c.words[si % c.words.length], c.scols[si % c.scols.length], '#fff6e0');
          if (sm2.material.map && sm2.material.map.dispose) sm2.material.map.dispose();
          sm2.material.map = t2x; sm2.material.needsUpdate = true; sm2.userData.coSig = CO.i;
        }
      }
    } catch (eS) {}
    try {
      var pk = window.__PARK;
      if (pk && pk.im && pk.im.instanceColor && c.cars && pk.list) {
        var arr = pk.im.instanceColor.array, nn = Math.min(pk.list.length, arr.length / 3);
        for (var ci = 0; ci < nn; ci++) {
          var cc2 = new THREE.Color(c.cars[ci % c.cars.length]);
          arr[ci * 3] = cc2.r; arr[ci * 3 + 1] = cc2.g; arr[ci * 3 + 2] = cc2.b;
        }
        pk.im.instanceColor.needsUpdate = true;
      }
    } catch (eC) {}
    try { if (PALMS) PALMS.visible = !(c.palm === 0); } catch (eP) {}
    try {
      var lat = !!CO_LATIN[CO.i];
      for (var ai = 0; ai < SIGNS.length; ai++) {
        var ad = SIGNS[ai];
        if (!ad || !ad.userData || !ad.userData.adSign || !ad.material) continue;
        var key = lat ? ('L' + CO.i) : 'A';
        if (ad.userData.adCo === key) continue;
        var src = ADS[ad.userData.adIdx % ADS.length];
        var txt = lat ? CO_LATIN[CO.i][ad.userData.adIdx % CO_LATIN[CO.i].length] : src.t;
        var bgc = lat ? (CO.i === 5 ? '#1b3a5c' : '#8a1f2b') : src.bg;
        var fgc = lat ? '#f4f8ff' : src.fg;
        var nt = signTexture(txt, bgc, fgc);
        if (ad.material.map && ad.material.map.dispose) ad.material.map.dispose();
        ad.material.map = nt; ad.material.needsUpdate = true; ad.userData.adCo = key;
      }
    } catch (eA) {}
    try {
      if (CO.ready && CITY_READY && !CO.rebuilding && typeof buildCity === 'function') {
        CO.rebuilding = true;
        var _t0 = (window.performance && performance.now) ? performance.now() : Date.now();
        var kS = player.s, kLat = player.lat, kSpd = player.spd, kHead = player.heading, kY = TUK ? TUK.position.y : 0;
        buildCity(CITY);
        if (typeof cityExtras === 'function') cityExtras(CITY);
        ADD_TO = null; CITY_BUILT = CITY;
        player.s = kS; player.lat = kLat; player.spd = kSpd; player.heading = kHead;
        if (TUK) TUK.position.y = kY;
        var live = [];
        for (var s3 = 0; s3 < SIGNS.length; s3++) if (SIGNS[s3] && SIGNS[s3].parent) live.push(SIGNS[s3]);
        SIGNS = live;
        try {
          if (CO.i > 0) {
            var st2 = (coC().streets || []);
            WHERE_GOV = coC().n;
            for (var wi2 = 0; wi2 < WHERE_LIST.length; wi2++) if (st2.length) WHERE_LIST[wi2].name = st2[wi2 % st2.length];
          }
          WHERE_IDX = -1;
          if (WHERE_DIV && WHERE_LIST.length) WHERE_DIV.textContent = '\u0623\u0646\u062a \u0641\u064a: ' + WHERE_LIST[0].name + ' \u2014 ' + WHERE_GOV;
        } catch (eW) {}
        try { console.log('REBUILD ms=' + Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - _t0) + ' country=' + CO.i + ' where=' + (WHERE_DIV ? WHERE_DIV.textContent : '-')); } catch (eL) {}
        CO.rebuilding = false;
      }
    } catch (eRB) { CO.rebuilding = false; }
    try {
      var elCS = document.getElementById('cCountry'), elCN = document.getElementById('coNameV'), elCU = document.getElementById('curV');
      if (elCS) elCS.style.display = CO.i > 0 ? 'block' : 'none';
      if (elCN) elCN.textContent = c.n;
      if (elCU) elCU.textContent = CO.i > 0 ? c.cur : '\u062c';
    } catch (eHud) {}
    try { coSign(); } catch (e1) {}
    try { refillOrders(); } catch (e2) {}
    try {
      if (typeof openPlaceId !== 'undefined' && openPlaceId) {
        for (var pi2 = 0; pi2 < PLACES.length; pi2++) if (PLACES[pi2].id === openPlaceId) { openPlace(PLACES[pi2]); break; }
      }
    } catch (e3) {}
  }
  function coTravel(dir) {
    CO.i = (CO.i + dir + CO_LIST.length) % CO_LIST.length;
    coApply();
    try { syncCoGrid(); } catch (eSG) {}
    var c = coC();
    toast('دخلت ' + c.n + '  [' + c.f + ']', '#ffe57a');
    beep(680, 0.09, 'square', 0.06);
  }
  function coTick() {
    if (!CO.ready || !CO.gateS) return;
    var s = player.s, p = CO.prevS;
    if (p < 0) { CO.prevS = s; return; }
    var g = CO.gateS, crossed = 0;
    if (p < g && s >= g && (s - p) < trackLen * 0.4) crossed = 1;
    else if (p > g && s <= g && (p - s) < trackLen * 0.4) crossed = -1;
    CO.prevS = s;
    if (crossed) coTravel(crossed);
  }
  function coBuildGate() {
    if (CO.built) return;
    var L = trackLen;
    if (!L) return;
    CO.built = true;
    var s = L * 0.18;
    CO.gateS = s;
    var pr = posAt(s, 0);
    var hw = CFG.roadW / 2 + CFG.kerbW + 1.0;
    var pm = new THREE.MeshLambertMaterial({ color: 0xe6e0d2 });
    var pm2 = new THREE.MeshLambertMaterial({ color: 0x2b2f36 });
    var ay = Math.atan2(pr.nrm.x, pr.nrm.z);
    for (var sd = -1; sd <= 1; sd += 2) {
      var pil = new THREE.Mesh(new THREE.BoxGeometry(1.0, 7.6, 1.0), pm);
      pil.position.set(pr.pos.x + pr.nrm.x * hw * sd, 3.8, pr.pos.z + pr.nrm.z * hw * sd);
      pil.castShadow = true;
      scene.add(pil);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 1.5), pm2);
      cap.position.set(pil.position.x, 7.75, pil.position.z);
      scene.add(cap);
    }
    var beam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.3, hw * 2 + 1.4), pm2);
    beam.position.set(pr.pos.x, 6.7, pr.pos.z);
    beam.rotation.y = ay;
    scene.add(beam);
    var pgeo = new THREE.PlaneGeometry(hw * 2 - 0.5, 1.9);
    CO.signMesh = new THREE.Mesh(pgeo, new THREE.MeshBasicMaterial({ map: null }));
    CO.signMesh.position.set(pr.pos.x - pr.tan.x * 0.40, 6.7, pr.pos.z - pr.tan.z * 0.40);
    CO.signMesh.rotation.y = Math.atan2(-pr.tan.x, -pr.tan.z);
    scene.add(CO.signMesh);
    CO.signMesh2 = new THREE.Mesh(pgeo, new THREE.MeshBasicMaterial({ map: null }));
    CO.signMesh2.position.set(pr.pos.x + pr.tan.x * 0.40, 6.7, pr.pos.z + pr.tan.z * 0.40);
    CO.signMesh2.rotation.y = Math.atan2(pr.tan.x, pr.tan.z);
    scene.add(CO.signMesh2);
    CO.ready = true;
    coApply();
  }
  var PNAMES = ['عم صابر', 'حسنين', 'أم خيرية', 'شعبان', 'مصطفى', 'سيدة', 'أبو ضحكة', 'كريم', 'نادية', 'عم فتحي',
    'هدى', 'رجب', 'سلمى', 'أيمن', 'فاطمة', 'عبدو', 'الشيخ حامد', 'منى', 'طارق', 'زينب'];
  var ORDERS = [], ACTIVE = null, gameMin = 17 * 60, moneyShown = 0, ratingSum = 0, ratingN = 0, orderSeq = 0;
  var phoneEl = document.getElementById('phone'), phoneListEl = document.getElementById('phoneList');
  var phoneBtnEl = document.getElementById('phoneBtn'), phoneBadgeEl = document.getElementById('phoneBadge');
  var phoneTimeEl = document.getElementById('phoneTime'), clockEl = document.getElementById('clockV');
  function fmtClock(m) {
    var h = Math.floor(m / 60) % 24, mm = Math.floor(m % 60);
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function makeOffer() {
    var DL = cityDistricts();
    var fi = Math.floor(Math.random() * DL.length);
    var ti = (fi + 1 + Math.floor(Math.random() * (DL.length - 1))) % DL.length;
    var d = rndi(240, 820);
    var fare = Math.round(d * 0.05 + rndi(5, 14));
    return {
      id: ++orderSeq,
      name: (function () { var a = coNames(); return a[Math.floor(Math.random() * a.length)]; })(),
      from: DL[fi], to: DL[ti],
      dist: d, fare: fare,
      s: (player.s + rndi(60, 200)) % trackLen
    };
  }
  function refillOrders() {
    ORDERS = [];
    for (var i = 0; i < 3; i++) ORDERS.push(makeOffer());
    renderPhone();
  }
  function phoneBadgeSync() {
    if (!phoneBadgeEl) return;
    if (ACTIVE) { phoneBadgeEl.textContent = '★'; }
    else phoneBadgeEl.textContent = String(ORDERS.length);
    if (phoneBtnEl) {
      if (!ACTIVE && ORDERS.length) phoneBtnEl.classList.add('pulse');
      else phoneBtnEl.classList.remove('pulse');
    }
  }
  function renderPhone() {
    if (!phoneListEl) return;
    phoneListEl.innerHTML = '';
    if (ACTIVE) {
      var box = document.createElement('div');
      box.className = 'ord act';
      var rest = Math.round(Math.abs(((ACTIVE.state === 'wait' ? ACTIVE.s : ACTIVE.destS) - player.s + trackLen * 1.5) % trackLen - trackLen * 0.5));
      box.innerHTML = '<div class="ordTop"><b>' + ACTIVE.name + '</b><span>' + coM(ACTIVE.value) +
        '<div class="ordSub">' + ACTIVE.from + ' ← ' + ACTIVE.to + '</div>' +
        '<div class="ordMeta">' + (ACTIVE.state === 'wait' ? 'روح للزبون' : 'وصّله للعنوان') + ' · باقي ' + rest + ' م</div>';
      phoneListEl.appendChild(box);
    } else {
      for (var i = 0; i < ORDERS.length; i++) {
        (function (i) {
          var o = ORDERS[i];
          var card = document.createElement('div');
          card.className = 'ord';
          card.innerHTML = '<div class="ordTop"><b>' + o.name + '</b><span>' + coM(o.fare) +
            '<div class="ordSub">' + o.from + ' ← ' + o.to + '</div>' +
            '<div class="ordMeta">' + o.dist + ' م · بنزين حوالي ' + Math.max(1, Math.round(o.dist / 260)) + ' لتر</div>';
          var btn = document.createElement('button');
          btn.className = 'ordBtn';
          btn.textContent = 'اقبل المشوار';
          btn.addEventListener('click', function () { acceptOrder(i); });
          card.appendChild(btn);
          phoneListEl.appendChild(card);
        })(i);
      }
    }
    phoneBadgeSync();
  }
  function openPhone() {
    if (!phoneEl) return;
    if (openPlaceId) closePlace();
    renderPhone();
    phoneEl.classList.add('on'); whereVis();
    beep(520, 0.05, 'square', 0.05);
  }
  function closePhone() {
    if (phoneEl) phoneEl.classList.remove('on'); whereVis();
  }
  function mkCustRing() {
    var grp = new THREE.Group();
    var ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.25, 36),
      new THREE.MeshBasicMaterial({ color: 0x35e6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
        depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.30; ring.renderOrder = 998;
    grp.add(ring);
    var disc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 32),
      new THREE.MeshBasicMaterial({ color: 0x35e6ff, transparent: true, opacity: 0.20,
        depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.28; disc.renderOrder = 997;
    grp.add(disc);
    grp.userData.ring = ring;
    return grp;
  }
  function acceptOrder(i) {
    var o = ORDERS[i];
    if (!o || ACTIVE) return;
    for (var k = FARES.length - 1; k >= 0; k--) {
      scene.remove(FARES[k].mesh);
      if (FARES[k].dest) scene.remove(FARES[k].dest);
      if (FARES[k].beam) scene.remove(FARES[k].beam);
    }
    FARES.length = 0;
    var side = Math.random() < 0.5 ? -1 : 1;
    var g = new THREE.Group();
    var pm = new THREE.Mesh(PASS_GEO, vcMat());
    pm.castShadow = true;
    g.add(pm);
    var ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.25, 36),
      new THREE.MeshBasicMaterial({ color: 0x35e6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
        depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.30;
    ring.renderOrder = 998;
    g.add(ring);
    var disc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 32),
      new THREE.MeshBasicMaterial({ color: 0x35e6ff, transparent: true, opacity: 0.20,
        depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.28;
    disc.renderOrder = 997;
    g.add(disc);
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 9, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x6ef2b0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 4.5;
    g.add(beam);
    scene.add(g);
    var f = {
      s: o.s, lat: side * (CFG.roadW / 2 + 1.3), state: 'wait', value: o.fare,
      destS: (o.s + Math.max(90, Math.round(o.dist * 0.85))) % trackLen,
      mesh: g, ring: ring, beam: beam, t: 0, name: o.name, to: o.to, from: o.from, dist: o.dist, dmg0: damage
    };
    FARES.push(f);
    ACTIVE = f;
    ORDERS.splice(i, 1);
    closePhone();
    toast('مشوار لـ ' + o.to + ' — ' + coM(o.fare), '#8ef0c0');
    f.tone = 122 + ((i * 41) % 78);
    setTimeout(function () { speakLine('pick', f.tone, f.name); }, 420);
    beep(720, 0.07, 'square', 0.09);
    document.getElementById('objective').classList.remove('hide');
    document.getElementById('objective').textContent = 'روح للزبون في ' + o.from;
    phoneBadgeSync();
  }
  function deliverFare(f) {
    money += f.value;
    score += f.value * 6;
    faresDone++;
    var tripStars = clamp(5 - Math.round(Math.max(0, damage - (f.dmg0 || 0)) * 0.4), 1, 5);
    ratingSum += tripStars; ratingN++;
    stars = clamp(Math.round(ratingSum / ratingN), 1, 5);
    var starTxt = '';
    for (var i = 0; i < tripStars; i++) starTxt += '★';
    toast('+' + coM(f.value) + starTxt, '#ffe57a');
    beep(880, 0.11, 'square', 0.11);
    ching();
    setTimeout(function () { voiceBlip('thanks'); }, 160);
    setTimeout(function () { speakLine('done', f.tone || 150, f.name); }, 620);
    document.getElementById('objective').classList.add('hide');
    if (f.dest) scene.remove(f.dest);
    if (f.beam) scene.remove(f.beam);
    scene.remove(f.mesh);
    var idx = FARES.indexOf(f);
    if (idx >= 0) FARES.splice(idx, 1);
    ACTIVE = null;
    var wantLevel = Math.min(LVLS.length, 1 + Math.floor(distM / 700));
    if (wantLevel > level) {
      level = wantLevel;
      applyPalette(LVLS[level - 1].pal);
      toast('مستوى ' + level, '#8ef0c0');
      document.getElementById('lvlV').textContent = level;
    }
    refillOrders();
    setTimeout(function () { if (state === 'play') openPhone(); }, 1100);
  }
  function updateOrders(dt) {
    gameMin += dt * 1.4;
    try { todTick(); } catch (eTt) {}
    var t = fmtClock(gameMin);
    if (clockEl) clockEl.textContent = t;
    if (phoneTimeEl) phoneTimeEl.textContent = t;
    if (ACTIVE) {
      var tgt = ACTIVE.state === 'wait' ? ACTIVE.s : ACTIVE.destS;
      var rest = Math.round(Math.abs(((tgt - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5));
      var el = document.getElementById('objective');
      if (el && !el.classList.contains('hide')) {
        el.textContent = ACTIVE.state === 'wait' ? ('روح للزبون · ' + rest + ' م') : ('وصّل لـ ' + ACTIVE.to + ' · ' + rest + ' م');
      }
    }
  }
  if (phoneBtnEl) phoneBtnEl.addEventListener('click', function () {
    if (phoneEl && phoneEl.classList.contains('on')) closePhone(); else openPhone();
  });
  var _phc = document.getElementById('phoneClose');
  if (_phc) var phoneCloseEl = document.getElementById('phoneClose');
  if (phoneCloseEl) phoneCloseEl.addEventListener('click', closePhone);

  // ---------------- minimap ----------------
  var mmCv = document.getElementById('mm'), mmCtx = mmCv ? mmCv.getContext('2d') : null;
  var mmPts = null, mmBox = null;
  function mmInit() {
    if (!mmCtx) return;
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (var i = 0; i < SAMP.length; i++) {
      var p = SAMP[i].p;
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
    }
    var pad = 8, w = mmCv.width - pad * 2, h = mmCv.height - pad * 2;
    var sc = Math.min(w / (maxX - minX), h / (maxZ - minZ));
    mmBox = { minX: minX, minZ: minZ, sc: sc, pad: pad, ox: 0, oy: 0 };
    mmBox.ox = pad + (w - (maxX - minX) * sc) / 2;
    mmBox.oy = pad + (h - (maxZ - minZ) * sc) / 2;
    mmPts = [];
    for (var j = 0; j < SAMP.length; j += 3) {
      mmPts.push([mmBox.ox + (SAMP[j].p.x - minX) * sc, mmBox.oy + (SAMP[j].p.z - minZ) * sc]);
    }
  }
  function mmXY(x, z) { return [mmBox.ox + (x - mmBox.minX) * mmBox.sc, mmBox.oy + (z - mmBox.minZ) * mmBox.sc]; }
  function mmDraw() {
    if (!mmCtx || !mmPts) return;
    var W = mmCv.width, H = mmCv.height;
    mmCtx.clearRect(0, 0, W, H);
    mmCtx.fillStyle = 'rgba(10,14,22,.72)';
    mmCtx.fillRect(0, 0, W, H);
    mmCtx.strokeStyle = 'rgba(150,200,255,.30)';
    mmCtx.lineWidth = 7; mmCtx.lineJoin = 'round';
    mmCtx.beginPath();
    for (var i = 0; i < mmPts.length; i++) {
      var pt = mmPts[i];
      if (i === 0) mmCtx.moveTo(pt[0], pt[1]); else mmCtx.lineTo(pt[0], pt[1]);
    }
    mmCtx.closePath(); mmCtx.stroke();
    for (var k = 0; k < PLACES.length; k++) {
      var pl = PLACES[k];
      var q = posAt(pl.s, pl.lat * 0.5);
      var xy = mmXY(q.pos.x, q.pos.z);
      mmCtx.fillStyle = '#' + ('000000' + pl.col.toString(16)).slice(-6);
      mmCtx.beginPath(); mmCtx.arc(xy[0], xy[1], 3.2, 0, 6.3); mmCtx.fill();
    }
    for (var f = 0; f < FARES.length; f++) {
      var fa = FARES[f];
      var target = fa.state === 'wait' ? fa.s : fa.destS;
      var qq = posAt(target, 0);
      var xy2 = mmXY(qq.pos.x, qq.pos.z);
      mmCtx.fillStyle = fa.state === 'wait' ? '#6ef2b0' : '#ffd75e';
      mmCtx.beginPath(); mmCtx.arc(xy2[0], xy2[1], 2.6, 0, 6.3); mmCtx.fill();
    }
    if (ACTIVE) {
      var tgtS = ACTIVE.state === 'wait' ? ACTIVE.s : ACTIVE.destS;
      var span = ((tgtS - player.s + trackLen) % trackLen);
      mmCtx.strokeStyle = 'rgba(124,247,192,.95)';
      mmCtx.lineWidth = 2.6;
      mmCtx.setLineDash([3, 3]);
      mmCtx.beginPath();
      for (var ri = 0; ri <= 20; ri++) {
        var q2 = posAt((player.s + span * ri / 20) % trackLen, 0);
        var xy3 = mmXY(q2.pos.x, q2.pos.z);
        if (ri === 0) mmCtx.moveTo(xy3[0], xy3[1]); else mmCtx.lineTo(xy3[0], xy3[1]);
      }
      mmCtx.stroke();
      mmCtx.setLineDash([]);
    }
    var pp = posAt(player.s, player.lat);
    var pxy = mmXY(pp.pos.x, pp.pos.z);
    var ang = Math.atan2(pp.tan.z, pp.tan.x);
    mmCtx.save();
    mmCtx.translate(pxy[0], pxy[1]);
    mmCtx.rotate(ang);
    mmCtx.fillStyle = '#ffffff';
    mmCtx.beginPath();
    mmCtx.moveTo(5, 0); mmCtx.lineTo(-3.4, 3.4); mmCtx.lineTo(-3.4, -3.4);
    mmCtx.closePath(); mmCtx.fill();
    mmCtx.restore();
  }

  // ---------------- input ----------------
  var steerTarget = 0, steerShown = 0;
  var dragging = false, dragId = null, dragX0 = 0, dragSteer0 = 0;
  function inControlZone(t) {
    return !!(t && t.closest && t.closest('#dash, #hud, #phoneBtn, #phone, #place, .screen, button'));
  }
  document.addEventListener('pointerdown', function (e) {
    if (state !== 'play' || dragging || inControlZone(e.target)) return;
    dragging = true; dragId = e.pointerId; dragX0 = e.clientX; dragSteer0 = steerTarget;
  }, { passive: true });
  document.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== dragId) return;
    var dx = e.clientX - dragX0;
    steerTarget = clamp(dragSteer0 + dx / 240, -1, 1);
    if (Math.abs(dx) > 8 && e.cancelable) e.preventDefault();
  }, { passive: false });
  function endDrag(e) {
    if (!dragging) return;
    if (e && e.pointerId !== undefined && e.pointerId !== dragId) return;
    dragging = false; dragId = null; steerTarget = 0;
  }
  // small steering wheel, bottom-left: drag round it like a real wheel
  var wheelEl = document.getElementById('wheel');
  var wDrag = false, wId = null, wA0 = 0, wS0 = 0;
  function wAngle(e) { var r = wheelEl.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); }
  if (wheelEl) {
    wheelEl.addEventListener('pointerdown', function (e) {
      e.preventDefault(); wDrag = true; wId = e.pointerId; wA0 = wAngle(e); wS0 = steerTarget;
      try { wheelEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    wheelEl.addEventListener('pointermove', function (e) {
      if (!wDrag || e.pointerId !== wId) return;
      e.preventDefault();
      var d = wAngle(e) - wA0;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      steerTarget = clamp(wS0 + d * 0.68, -1, 1);
    });
    function wEnd(e) { if (!wDrag) return; if (e && e.pointerId !== undefined && e.pointerId !== wId) return; wDrag = false; wId = null; steerTarget = 0; }
    wheelEl.addEventListener('pointerup', wEnd);
    wheelEl.addEventListener('pointercancel', wEnd);
    window.addEventListener('blur', wEnd);
  }
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);

  function holdButton(el, on, off) {
    var active = false;
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); active = true; el.classList.add('act'); on(); });
    function up() { if (!active) return; active = false; el.classList.remove('act'); if (off) off(); }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }
  holdButton(document.getElementById('bGas'), function () { gas = true; audioInit(); }, function () { gas = false; });
  holdButton(document.getElementById('bBrake'), function () { brake = true; }, function () { brake = false; });
  holdButton(document.getElementById('bHorn'), function () { horn(); }, function () {});
  var bRadioEl = document.getElementById('bRadio');
  if (bRadioEl) {
    bRadioEl.classList.toggle('act', radioOn);
    bRadioEl.addEventListener('click', function () {
      if (radioOn) {
        radioStation = (radioStation + 1) % RSTATIONS.length;
        store.set('rstation', String(radioStation));
        toast('راديو: ' + RSTATIONS[radioStation], '#bfe9ff');
        radioStop(); if (AC) radioStart();
      } else { setRadio(true); }
      bRadioEl.classList.toggle('act', radioOn);
    });
  }
  // ---- cities: القاهرة / الجيزة / الإسكندرية ----
  var CITY = parseInt(store.get('city', '0'), 10) || 0;
  var CITY_NAMES = GOV.map(function (v) { return v.name + ' — ' + v.district; });
  var CITY_PAL = GOV.map(function (v) { return { g: hx(v.ground), f: hx(v.fog), s: hx(v.sky) }; });
  var SEA = null, PYR = null;
  var WHERE_SEG = 200, WHERE_LIST = [], WHERE_GOV = '', WHERE_DIV = null, WHERE_IDX = -1;
  try {
    var seaMat = new THREE.MeshPhongMaterial({ color: 0x1a86b4, shininess: 95, specular: 0xa8d8ff, side: THREE.DoubleSide });
    seaMat.polygonOffset = true; seaMat.polygonOffsetFactor = -8; seaMat.polygonOffsetUnits = -8;
    // water ribbon that follows the open stretch of the road, so it never floods the street or the props
    var sPos = [], sIdx = [], kk = 0;
    for (var sv = 0; sv <= 205; sv += 4) {
      var pi = posAt(sv, -6.0), po = posAt(sv, -255);
      sPos.push(pi.pos.x, 0.32, pi.pos.z, po.pos.x, 0.32, po.pos.z);
      if (kk > 0) { var a0 = (kk - 1) * 2; sIdx.push(a0, a0 + 1, a0 + 3, a0, a0 + 3, a0 + 2); }
      kk++;
    }
    var sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sg.setIndex(sIdx);
    sg.computeVertexNormals();
    SEA = new THREE.Mesh(sg, seaMat);
    SEA.visible = false; scene.add(SEA);
    // sand beach strip between the walkway and the water
    var bPos = [], bIdx = [], bk2 = 0;
    for (var bv = 0; bv <= 205; bv += 4) {
      var bi = posAt(bv, -5.5), bo = posAt(bv, -6.3);
      bPos.push(bi.pos.x, 0.28, bi.pos.z, bo.pos.x, 0.28, bo.pos.z);
      if (bk2 > 0) { var b0 = (bk2 - 1) * 2; bIdx.push(b0, b0 + 1, b0 + 3, b0, b0 + 3, b0 + 2); }
      bk2++;
    }
    var bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bg.setIndex(bIdx);
    bg.computeVertexNormals();
    var beachMat = new THREE.MeshLambertMaterial({ color: 0xd9c9a4, side: THREE.DoubleSide });
    beachMat.polygonOffset = true; beachMat.polygonOffsetFactor = -6; beachMat.polygonOffsetUnits = -6;
    var BEACH = new THREE.Mesh(bg, beachMat);
    BEACH.visible = false; scene.add(BEACH);
    // corniche stone wall along the water edge
    var wparts = [];
    for (var wv = 0; wv < 205; wv += 4) {
      var q0 = posAt(wv, -5.85), q1 = posAt(wv + 4, -5.85);
      var mwx = (q0.pos.x + q1.pos.x) / 2, mwz = (q0.pos.z + q1.pos.z) / 2;
      var wry = Math.atan2(q1.pos.x - q0.pos.x, q1.pos.z - q0.pos.z);
      var wlen = Math.sqrt((q1.pos.x - q0.pos.x) * (q1.pos.x - q0.pos.x) + (q1.pos.z - q0.pos.z) * (q1.pos.z - q0.pos.z)) + 0.25;
      wparts.push({ p: [mwx, 0.62, mwz], s: [0.5, 1.0, wlen], r: [0, wry, 0], c: 0xded6c4 });
      wparts.push({ p: [mwx, 1.18, mwz], s: [0.62, 0.14, wlen], r: [0, wry, 0], c: 0xbfb5a0 });
    }
    var WALL = new THREE.Mesh(mergeParts(wparts), vcMat());
    WALL.visible = false; scene.add(WALL);
    PYR = new THREE.Group();
    var pm2 = new THREE.MeshLambertMaterial({ color: 0xa88a60 });
    var pg2 = new THREE.ConeGeometry(40, 42, 4);
    var a1 = new THREE.Mesh(pg2, pm2); a1.position.set(62, 20, -238); PYR.add(a1);
    var a2 = new THREE.Mesh(pg2, pm2); a2.position.set(126, 13, -276); a2.scale.setScalar(0.62); PYR.add(a2);
    var a3 = new THREE.Mesh(pg2, pm2); a3.position.set(30, 9, -262); a3.scale.setScalar(0.42); PYR.add(a3);
    PYR.visible = false; scene.add(PYR);
  } catch (e) {}
  function applyCity(id) {
    CITY = id; store.set('city', String(id));
    if (CITY_READY && CITY_BUILT !== id) { buildCity(id); cityExtras(id); ADD_TO = null; CITY_BUILT = id;
      try { if (typeof refillOrders === 'function') { ORDERS = []; for (var _oi = 0; _oi < 3; _oi++) ORDERS.push(makeOffer()); } } catch (e) {} }
    var pal = CITY_PAL[id] || CITY_PAL[0];
    var sea = !!(GOV[id] && GOV[id].sea), warm = (id === 1);
    if (SEA) { SEA.visible = sea; SEA.material.color.setHex(id === 2 ? 0x1a86b4 : id === 3 ? 0x2b7f6b : id === 4 ? 0x277f95 : id === 6 ? 0x2f6f8c : 0x14b3c6); }
    if (typeof BEACH !== 'undefined' && BEACH) BEACH.visible = sea;
    if (typeof WALL !== 'undefined' && WALL) WALL.visible = sea;
    if (PYR) PYR.visible = warm;
    if (GROUND) GROUND.material.color.setHex(pal.g);
    scene.fog.color.setHex(pal.f);
    if (SKYDOME && SKYDOME.material) SKYDOME.material.color.setHex(pal.s);
    var bs = document.querySelectorAll('[data-city]');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', parseInt(bs[i].getAttribute('data-city'), 10) === id);
  }
  (function buildCityGrid() {
    var box = document.getElementById('cityGrid');
    if (!box) return;
    for (var gi = 0; gi < GOV.length; gi++) {
      var b = document.createElement('button');
      b.className = 'mini';
      b.setAttribute('data-city', gi);
      b.textContent = GOV[gi].name;
      box.appendChild(b);
    }
    box.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== box && !t.getAttribute('data-city')) t = t.parentNode;
      if (!t || t === box) return;
      var id = parseInt(t.getAttribute('data-city'), 10) || 0;
      applyCity(id);
      store.set('city', id);
      toast('المحافظة: ' + CITY_NAMES[id], '#bfe9ff');
      beep(520, 0.06, 'square', 0.05);
    });
  })();
  function syncCoGrid() {
    var bs2 = document.querySelectorAll('[data-co]');
    for (var i2b = 0; i2b < bs2.length; i2b++) bs2[i2b].classList.toggle('on', parseInt(bs2[i2b].getAttribute('data-co'), 10) === CO.i);
  }
  (function buildCoGrid() {
    var box = document.getElementById('coGrid');
    if (!box) return;
    var hdr = document.getElementById('coHdr'), row = document.getElementById('coRow');
    if (!CO_LIST || CO_LIST.length < 2) { if (hdr) hdr.style.display = 'none'; if (row) row.style.display = 'none'; return; }
    for (var ci = 0; ci < CO_LIST.length; ci++) {
      var b2 = document.createElement('button');
      b2.className = 'mini'; b2.setAttribute('data-co', ci); b2.textContent = CO_LIST[ci].n;
      box.appendChild(b2);
    }
    box.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== box && t.getAttribute('data-co') === null) t = t.parentNode;
      if (!t || t === box) return;
      var id2 = parseInt(t.getAttribute('data-co'), 10) || 0;
      CO.i = id2; coApply(); syncCoGrid();
      toast('السفر إلى ' + coC().n, '#ffe57a');
      beep(600, 0.07, 'square', 0.05);
    });
    syncCoGrid();
  })();
  if (/[?&]coonly=1/.test(q)) setTimeout(function () { try { var cr = document.getElementById('cityGrid'); if (cr && cr.parentNode) cr.parentNode.style.display = 'none'; var hs = document.querySelectorAll('.sectHdr'); if (hs && hs[0]) hs[0].style.display = 'none'; } catch (eCo) {} }, 1500);
  if (/[?&]scroll=1/.test(q)) setInterval(function () { try { var mm2 = document.getElementById('menu'); if (mm2) { mm2.scrollTop = 99999; var cg2 = document.getElementById('coGrid'); if (cg2 && cg2.scrollIntoView) cg2.scrollIntoView({ block: 'end' }); } } catch (eSc) {} }, 400);
  var _cm = /[?&]city=(\d+)/.exec(location.search);
  if (_cm) CITY = parseInt(_cm[1], 10) || 0;
  applyCity(CITY);
  // ---- perf probe ----
  var _pf = { t: performance.now(), n: 0 };
  window.__perf = { fps: 0, calls: 0, tris: 0 };
  setInterval(function () {
    var now = performance.now();
    var f = (_pf.n * 1000) / Math.max(1, now - _pf.t);
    window.__perf.fps = Math.round(f);
    try {
      window.__perf.calls = renderer.info.render.calls;
      window.__perf.tris = renderer.info.render.triangles;
    } catch (e) {}
    _pf.t = now; _pf.n = 0;
  }, 1000);
  if (/[?&]perf=1/.test(location.search)) {
    var _pv = document.createElement('div');
    _pv.style.cssText = 'position:fixed;right:6px;bottom:70px;z-index:99999;background:rgba(0,0,0,.66);color:#7dff9b;font:11px monospace;padding:4px 6px;border-radius:6px;white-space:pre;direction:ltr;line-height:1.35';
    document.body.appendChild(_pv);
    setInterval(function () {
      var mb = (performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(0) : '?');
      var inf = '';
      try { inf = 'G ' + renderer.info.memory.geometries + ' T ' + renderer.info.memory.textures + ' P ' + renderer.info.programs.length; } catch (e) {}
      _pv.textContent = 'FPS ' + window.__perf.fps + '\nRAM ' + mb + 'MB\n' + inf + '\nTX ' + ((window.__texAfter || 0) / 1048576).toFixed(1) + 'MB' + '\nHD ' + Object.keys(window.HD_MODELS || {}).length;
    }, 1000);
  }
  // ---- demo/promo hooks (used to record gameplay videos) ----
  window.__demo = {
    info: function () { try { var r = renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geo: r.memory.geometries, tex: r.memory.textures, progs: r.programs.length }; } catch (eI) { return null; } },
    tod: function (h) { try { TOD_FORCE = h; TOD_IDX = -1; todTick(); } catch (eDT) {} },
    country: function (n) { try { CO.i = (n | 0) % CO_LIST.length; coApply(); } catch (eDC) {} },
    say: function (id) {
      try {
        var pl = null;
        for (var i = 0; i < PLACES.length; i++) if (PLACES[i].id === id) pl = PLACES[i];
        if (!pl) pl = PLACES[0];
        vendorSay(pl.id);
        if (pl) openPlace(pl);
      } catch (eD1) {}
    },
    sayOnly: function (id) {
      try {
        var pl2 = null;
        for (var j = 0; j < PLACES.length; j++) if (PLACES[j].id === id) pl2 = PLACES[j];
        vendorSay(pl2 ? pl2.id : PLACES[0].id);
      } catch (eD7) {}
    },
    fight: function () { try { pedFight(); } catch (eD2) {} },
    horn: function () { try { horn(); } catch (eD3) {} },
    gas: function (on) { try { gas = !!on; } catch (eD4) {} },
    step: function (dt) { try { update(dt || 1 / 30); render(); } catch (eD6) {} },
    steer: function (v) { try { steerTarget = clamp(v, -1, 1); } catch (eD5) {} },
    qual: function (l) {
      try { if (typeof l === 'number') { QUAL.lock = true; applyQual(l); } } catch (eQ5) {}
      return { lvl: QUAL.lvl, name: QUAL.name, fps: window.__fps || null, pedFar: QUAL.pedFar, carFar: QUAL.carFar, shadow: QUAL.shadow, refl: QUAL.refl, lock: QUAL.lock };
    }
  };
  var camDist = 1, bCamEl = document.getElementById('bCam');
  if (bCamEl) bCamEl.addEventListener('click', function () {
    camDist = camDist === 1 ? 1.45 : (camDist === 1.45 ? 0.78 : 1);
    toast(camDist === 1 ? 'كاميرا عادية' : (camDist > 1 ? 'كاميرا بعيدة' : 'كاميرا قريبة'), '#bfe9ff');
    beep(520, 0.05, 'square', 0.05);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { steerTarget = -0.85; e.preventDefault(); }
    if (e.key === 'ArrowRight') { steerTarget = 0.85; e.preventDefault(); }
    if (e.key === 'ArrowUp') { gas = true; e.preventDefault(); }
    if (e.key === 'ArrowDown') { brake = true; e.preventDefault(); }
    if (e.key === 'h' || e.key === 'H') horn();
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (state === 'play') pauseGame(); else if (state === 'pause') resumeGame(); }
    if (e.key === ' ' && (state === 'menu' || state === 'over')) { e.preventDefault(); startGame(selLevel); }
  });
  document.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') steerTarget = 0;
    if (e.key === 'ArrowUp') gas = false;
    if (e.key === 'ArrowDown') brake = false;
  });

  // ---------------- shell wiring ----------------
  function startGame(lv) {
    try { v2AudioStart(); } catch (eA0) {}
    audioInit();
    if (AC && AC.state === 'suspended') AC.resume();
    if (lv) selLevel = clamp(lv, 1, LVLS.length);
    store.set('lvl', selLevel);
    resetRun(selLevel);
    gas = false; brake = false; steerTarget = 0;
    show('');
    document.getElementById('hud').classList.add('on');
    document.getElementById('dash').classList.add('on');
    document.getElementById('objective').classList.add('hide');
    state = 'play';
  }
  function pauseGame() {
    if (state !== 'play') return;
    state = 'pause'; gas = false; brake = false;
    document.getElementById('pStats').textContent = 'النقاط ' + Math.floor(score) + ' · الفلوس ' + coM(money);
    show('pause');
  }
  function resumeGame() { if (state !== 'pause') return; state = 'play'; show(''); }
  function toMenu() {
    state = 'menu';
    gas = false; brake = false;
    document.getElementById('hud').classList.remove('on');
    document.getElementById('dash').classList.remove('on');
    document.getElementById('bestLine').textContent = best > 0 ? 'أحسن نتيجة ليك: ' + best : '';
    buildLevels();
    show('start');
  }
  function endGame(why) {
    state = 'over';
    if (Math.floor(score) > best) { best = Math.floor(score); store.set('best', best); }
    document.getElementById('oScore').textContent = Math.floor(score);
    document.getElementById('oMoney').textContent = Math.floor(money);
    document.getElementById('oFares').textContent = faresDone;
    document.getElementById('oDist').textContent = Math.floor(distM);
    document.getElementById('oBest').textContent = 'أحسن نتيجة: ' + best;
    document.getElementById('oWhy').textContent = why || '';
    var um = document.getElementById('unlockMsg');
    um.textContent = '';
    if (selLevel >= unlocked && selLevel < LVLS.length) {
      unlocked = selLevel + 1;
      store.set('unlocked', unlocked);
      um.textContent = 'فتحت المستوى ' + unlocked + ' — ' + LVLS[unlocked - 1].name;
    }
    buildLevels();
    document.getElementById('hud').classList.remove('on');
    document.getElementById('dash').classList.remove('on');
    show('over');
    if (vibOn && navigator.vibrate) { try { navigator.vibrate([30, 60, 30]); } catch (e) {} }
  }
  function buildLevels() {
    var g = document.getElementById('lvlGrid');
    if (!g) return;
    g.innerHTML = '';
    for (var i = 1; i <= LVLS.length; i++) {
      (function (i) {
        var locked = i > unlocked;
        var b = document.createElement('button');
        b.className = 'lvlCard' + (locked ? ' locked' : '') + (i === selLevel ? ' sel' : '');
        b.innerHTML = '<b>' + i + '</b><span>' + LVLS[i - 1].name + '</span><i>' + (locked ? 'مقفول' : LVLS[i - 1].time) + '</i>';
        b.onclick = function () { if (locked) return; selLevel = i; startGame(i); };
        g.appendChild(b);
      })(i);
    }
  }
  function setSound(on) {
    sndOn = on; muted = !on; store.set('snd', on ? '1' : '0');
    if (master) master.gain.value = muted ? 0 : 0.9;
    var b = document.getElementById('tglSound');
    b.textContent = on ? 'شغال' : 'مقفول';
    b.classList.toggle('off', !on);
  }
  function setVol(which, v) {
    var g = v / 100;
    if (which === 'sfx') { volSfx = g; store.set('vsfx', String(v)); if (busSfx) busSfx.gain.value = g; }
    if (which === 'amb') { volAmb = g; store.set('vamb', String(v)); if (busAmb) busAmb.gain.value = g; }
    if (which === 'mus') { volMus = g; store.set('vmus', String(v)); if (busMus) busMus.gain.value = g; }
  }
  function setGfx(on) {
    gfxHigh = on; store.set('gfx', on ? '1' : '0');
    var b = document.getElementById('tglGfx');
    b.textContent = on ? 'عالي' : 'اقتصادي';
    b.classList.toggle('off', !on);
    resize();
  }
  function setVib(on) {
    vibOn = on; store.set('vib', on ? '1' : '0');
    var b = document.getElementById('tglVib');
    b.textContent = on ? 'شغال' : 'مقفول';
    b.classList.toggle('off', !on);
  }
  document.getElementById('bStart').addEventListener('click', function () { startGame(selLevel); });
  document.getElementById('bAgain').addEventListener('click', function () { startGame(selLevel); });
  document.getElementById('bLevels').addEventListener('click', function () { buildLevels(); show('levels'); });
  document.getElementById('bSettings').addEventListener('click', function () { show('settings'); });
  document.getElementById('bLevelBack').addEventListener('click', function () { show('start'); });
  document.getElementById('bSetBack').addEventListener('click', function () { show('start'); });
  document.getElementById('bPause').addEventListener('click', pauseGame);
  document.getElementById('bResume').addEventListener('click', resumeGame);
  document.getElementById('bRestart').addEventListener('click', function () { startGame(selLevel); });
  document.getElementById('bQuit').addEventListener('click', toMenu);
  document.getElementById('bMenu').addEventListener('click', toMenu);
  document.getElementById('tglSound').addEventListener('click', function () { setSound(!sndOn); });
  document.getElementById('tglRadio').addEventListener('click', function () { setRadio(!radioOn); });
  document.getElementById('tglGfx').addEventListener('click', function () { setGfx(!gfxHigh); });
  document.getElementById('tglVib').addEventListener('click', function () { setVib(!vibOn); });
  document.getElementById('bReset').addEventListener('click', function () {
    unlocked = 1; selLevel = 1; store.set('unlocked', 1); store.set('lvl', 1); buildLevels();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'play') pauseGame();
  });

  // ---------------- resize + loop ----------------
  function resize() {
    var el = document.getElementById('app');
    var vw = window.innerWidth, vh = window.innerHeight;
    var maxAspect = 0.66, sw = vw, sh = vh;
    if (vw / vh > maxAspect) { sw = Math.round(vh * maxAspect); sh = vh; }
    el.style.width = sw + 'px';
    el.style.height = sh + 'px';
    var dpr = (QUAL && QUAL.dpr > 0) ? QUAL.dpr : (gfxHigh ? Math.min(window.devicePixelRatio || 1, 1.35) : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(sw, sh, false);
    canvas.style.width = sw + 'px';
    canvas.style.height = sh + 'px';
    camera.aspect = sw / sh;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', function () { resize(); });
  window.addEventListener('orientationchange', function () { setTimeout(resize, 250); });

  // ---------------- bloom (quarter-res bright pass + separable blur) ----------------
  var BLOOM_STR = 0.45;
  var BLOOM = { w: 0, h: 0, rtScene: null, rtA: null, rtB: null, scene: null, cam: null, quad: null, on: true };
  var VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  function bloomInit() {
    BLOOM.scene = new THREE.Scene();
    BLOOM.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    BLOOM.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
    BLOOM.quad.frustumCulled = false;
    BLOOM.scene.add(BLOOM.quad);
    BLOOM.bright = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, thr: { value: 0.78 }, knee: { value: 0.40 } },
      vertexShader: VS,
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float thr; uniform float knee; varying vec2 vUv;' +
        'void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = max(c.r, max(c.g, c.b));' +
        'float k = clamp((l - thr) / max(knee, 0.001), 0.0, 1.0); gl_FragColor = vec4(c * k, 1.0); }',
      depthTest: false, depthWrite: false
    });
    BLOOM.blur = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(1, 0) } },
      vertexShader: VS,
      fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;' +
        'void main(){ vec3 s = texture2D(tDiffuse, vUv).rgb * 0.227027;' +
        's += (texture2D(tDiffuse, vUv + dir * 1.3846).rgb + texture2D(tDiffuse, vUv - dir * 1.3846).rgb) * 0.316216;' +
        's += (texture2D(tDiffuse, vUv + dir * 3.2308).rgb + texture2D(tDiffuse, vUv - dir * 3.2308).rgb) * 0.070270;' +
        'gl_FragColor = vec4(s, 1.0); }',
      depthTest: false, depthWrite: false
    });
    BLOOM.comp = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, tBloom: { value: null }, str: { value: 0.45 } },
      vertexShader: VS,
      fragmentShader: 'uniform sampler2D tScene; uniform sampler2D tBloom; uniform float str; varying vec2 vUv;' +
        'void main(){ vec3 b = texture2D(tScene, vUv).rgb; vec3 g = texture2D(tBloom, vUv).rgb;' +
        'vec3 c = max(b + g * str, 0.0);' +
        'gl_FragColor = vec4(pow(c, vec3(0.4545)), 1.0); }',
      depthTest: false, depthWrite: false
    });
  }
  function renderScene() {
    try {
      if (window.__CAMFIX) {
        camera.position.set(window.__CAMFIX.p[0], window.__CAMFIX.p[1], window.__CAMFIX.p[2]);
        camera.lookAt(window.__CAMFIX.l[0], window.__CAMFIX.l[1], window.__CAMFIX.l[2]);
        camera.fov = 64; camera.updateProjectionMatrix();
      }
    } catch (eCF) {}
    if (!BLOOM.on) { renderer.render(scene, camera); window.__calls = renderer.info.render.calls; window.__tris = renderer.info.render.triangles; return; }
    var W = renderer.domElement.width, H = renderer.domElement.height;
    if (!BLOOM.scene) bloomInit();
    if (!BLOOM.rtScene || BLOOM.w !== W || BLOOM.h !== H) {
      if (BLOOM.rtScene) { BLOOM.rtScene.dispose(); BLOOM.rtA.dispose(); BLOOM.rtB.dispose(); }
      BLOOM.w = W; BLOOM.h = H;
      BLOOM.rtScene = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
      BLOOM.rtScene.texture.encoding = THREE.sRGBEncoding;
      var bw = Math.max(64, Math.floor(W / 4)), bh = Math.max(64, Math.floor(H / 4));
      BLOOM.rtA = new THREE.WebGLRenderTarget(bw, bh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
      BLOOM.rtB = new THREE.WebGLRenderTarget(bw, bh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
    }
    renderer.setRenderTarget(BLOOM.rtScene);
    renderer.render(scene, camera);
    if (/[?&]drawstat=1/.test(location.search) && !window.__ds) {
      window.__ds = 1;
      try {
        var nm = 0, ni = 0, ns = 0, mats = {};
        scene.traverse(function (o) {
          if (!o.visible) return;
          if (o.isInstancedMesh) { ni++; var mk = 'INST:' + (o.material && o.material.type) + ':' + o.count; mats[mk] = (mats[mk] || 0) + 1; return; }
          if (o.isSprite) { ns++; return; }
          if (o.isMesh && o.material) {
            nm++;
            var ms = Array.isArray(o.material) ? o.material : [o.material];
            ms.forEach(function (mm) {
              var k = (mm.map ? 'tex' : 'plain') + ':' + mm.type + ':' + (mm.color ? mm.color.getHexString() : '-') + ':' + (mm.transparent ? 'T' : 'O');
              mats[k] = (mats[k] || 0) + 1;
            });
          }
        });
        var top = Object.keys(mats).map(function (k) { return [k, mats[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 12);
        console.log('DRAWSTAT meshes=' + nm + ' inst=' + ni + ' sprites=' + ns + ' uniqMat=' + Object.keys(mats).length);
        top.forEach(function (t) { console.log('DRAWTOP ' + t[1] + ' x ' + t[0]); });
        var wl = [];
        scene.traverse(function (o) {
          if (o.isMesh && o.visible && o.material && !o.material.map && o.material.type === 'MeshLambertMaterial' && o.material.color && o.material.color.getHexString() === 'ffffff') {
            var g2 = o.geometry, tri = g2 && g2.index ? g2.index.count / 3 : (g2 && g2.attributes && g2.attributes.position ? g2.attributes.position.count / 3 : 0);
            wl.push([tri, o.position.x.toFixed(0) + ',' + o.position.y.toFixed(0) + ',' + o.position.z.toFixed(0), o.name || '-']);
          }
        });
        wl.sort(function (a, b) { return b[0] - a[0]; });
        wl.slice(0, 10).forEach(function (w) { console.log('WLMESH tri=' + Math.round(w[0]) + ' pos=' + w[1] + ' name=' + w[2]); });
        var byMap = {}, mapN = 0;
        scene.traverse(function (o) {
          if (!o.isMesh || !o.visible || o.isInstancedMesh || !o.material || Array.isArray(o.material)) return;
          var m2 = o.material;
          var k2 = m2.map ? ('map:' + (m2.map.uuid || 'u') + ':' + (m2.map.image ? (m2.map.image.width + 'x' + m2.map.image.height) : '?')) : ('nomap:' + m2.type);
          byMap[k2] = (byMap[k2] || 0) + 1;
        });
        var bm = Object.keys(byMap).map(function (k) { return [k, byMap[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 12);
        console.log('MAPS distinct=' + Object.keys(byMap).length);
        bm.forEach(function (t) { console.log('MAPTOP ' + t[1] + ' x ' + t[0]); });
      } catch (eDs) { console.log('DRAWSTAT err ' + eDs.message); }
    }
    if (/[?&]rwk=(\d+)/.test(location.search) && !window.__rw) {
      window.__rw = 1;
      var msk = parseInt(/[?&]rwk=(\d+)/.exec(location.search)[1], 10);
      var names = ['ROAD', 'WALK', 'KERB'];
      (window.__RWK || []).forEach(function (mm, ii) { if (mm && (msk & (1 << ii))) { mm.visible = false; console.log('RWK hidden ' + names[ii]); } });
    }
    if (/[?&]hidei=(\d+)/.test(location.search) && !window.__hi) {
      window.__hi = 1;
      var ii = parseInt(/[?&]hidei=(\d+)/.exec(location.search)[1], 10);
      var al4 = [];
      scene.traverse(function (o) { if (o.isMesh && !o.isInstancedMesh) al4.push(o); });
      var o9 = al4[ii];
      if (o9) { o9.visible = false; console.log('HIDEI ' + ii + ' name=' + (o9.name || '-') + ' ' + (o9.material && o9.material.type)); }
      else console.log('HIDEI ' + ii + ' none');
    }
    if (/[?&]hideq=(\d+),(\d+)/.test(location.search) && !window.__hq) {
      window.__hq = 1;
      var hm2 = /[?&]hideq=(\d+),(\d+)/.exec(location.search);
      var ha = parseInt(hm2[1], 10), hb = parseInt(hm2[2], 10);
      var al3 = [];
      scene.traverse(function (o) { if (o.isMesh && !o.isInstancedMesh) al3.push(o); });
      var hc = 0;
      for (var q7 = ha; q7 < hb && q7 < al3.length; q7++) { if (al3[q7].visible) { al3[q7].visible = false; hc++; } }
      console.log('HIDEQ ' + ha + '-' + hb + ' hid=' + hc);
      for (var q8 = ha; q8 < hb && q8 < al3.length; q8++) {
        var o8 = al3[q8], m8 = o8.material;
        var g8 = o8.geometry, t8 = g8 && g8.index ? g8.index.count / 3 : (g8 && g8.attributes && g8.attributes.position ? g8.attributes.position.count / 3 : 0);
        var bb8 = '-';
        try { g8.computeBoundingBox(); var b8 = g8.boundingBox; bb8 = b8 ? [b8.min.y.toFixed(2), b8.max.y.toFixed(2), (b8.max.x - b8.min.x).toFixed(0)].join('/') : '-'; } catch (e8) {}
        console.log('HQITEM ' + q8 + ' tri=' + Math.round(t8) + ' ' + (m8 && m8.type) + ' map=' + !!(m8 && m8.map) + ' col=' + (m8 && m8.color ? m8.color.getHexString() : '-') + ' y=' + o8.position.y.toFixed(2) + ' bb=' + bb8 + ' vis=' + o8.visible);
      }
    }
    if (/[?&]scan=(\d+),(\d+),(\d+)/.test(location.search) && !window.__sc) {
      window.__sc = 1;
      try {
        var sm2 = /[?&]scan=(\d+),(\d+),(\d+)/.exec(location.search);
        var a0 = parseInt(sm2[1], 10), b0 = parseInt(sm2[2], 10), n0 = parseInt(sm2[3], 10);
        var all2 = [];
        scene.traverse(function (o) { if (o.isMesh && !o.isInstancedMesh) all2.push(o); });
        var wS = renderer.domElement.width, hS = renderer.domElement.height;
        var rtS = new THREE.WebGLRenderTarget(wS, hS);
        var bufS = new Uint8Array(4);
        var slice = Math.ceil((b0 - a0) / n0);
        for (var si2 = 0; si2 < n0; si2++) {
          var lo = a0 + si2 * slice, hi = Math.min(b0, lo + slice), hid = [];
          for (var q5 = lo; q5 < hi; q5++) { if (all2[q5] && all2[q5].visible) { all2[q5].visible = false; hid.push(all2[q5]); } }
          renderer.setRenderTarget(rtS); renderer.render(scene, camera);
          renderer.readRenderTargetPixels(rtS, Math.floor(200 * wS / (window.innerWidth || wS)), Math.floor((1 - 600 / (window.innerHeight || hS)) * hS), 1, 1, bufS);
          console.log('SCAN slice=' + si2 + ' range=' + lo + '-' + hi + ' rgb=' + bufS[0] + ',' + bufS[1] + ',' + bufS[2]);
          for (var q6 = 0; q6 < hid.length; q6++) hid[q6].visible = true;
        }
        renderer.setRenderTarget(null); rtS.dispose();
      } catch (eSc2) { console.log('SCAN err ' + eSc2.message); }
    }
    if (/[?&]noground=1/.test(location.search) && !window.__ng) {
      window.__ng = 1;
      var ng = 0;
      try { if (typeof GROUND !== 'undefined' && GROUND) { GROUND.visible = false; ng++; } } catch (eNg) {}
      try { if (typeof SEA !== 'undefined' && SEA) { SEA.visible = false; ng++; } } catch (eNg2) {}
      try { if (typeof BEACH !== 'undefined' && BEACH) { BEACH.visible = false; ng++; } } catch (eNg3) {}
      console.log('NOGROUND hid=' + ng);
    }
    if (/[?&]hidehalf=(\d)/.test(location.search) && !window.__hh) {
      window.__hh = 1;
      var hh = parseInt(/[?&]hidehalf=(\d)/.exec(location.search)[1], 10);
      var allm = [];
      scene.traverse(function (o) { if (o.isMesh && !o.isInstancedMesh) allm.push(o); });
      var per = Math.ceil(allm.length / 4), a = (hh - 1) * per, bnd = Math.min(allm.length, a + per), cnt = 0;
      for (var q4 = a; q4 < bnd; q4++) { if (allm[q4].visible) { allm[q4].visible = false; cnt++; } }
      console.log('HIDEHALF q=' + hh + ' range=' + a + '-' + bnd + ' of ' + allm.length + ' hid=' + cnt);
    }
    if (/[?&]hidebasic=1/.test(location.search) && !window.__hb) {
      window.__hb = 1;
      var nb = 0, lst = [];
      scene.traverse(function (o) {
        if (o.isMesh && o.visible && !o.isInstancedMesh && o.material && !Array.isArray(o.material) && o.material.type === 'MeshBasicMaterial') {
          o.visible = false; nb++;
          var g7 = o.geometry, t7 = g7 && g7.index ? g7.index.count / 3 : (g7 && g7.attributes && g7.attributes.position ? g7.attributes.position.count / 3 : 0);
          lst.push(Math.round(t7) + ':' + (o.material.map ? 'map' : 'n') + ':' + o.position.y.toFixed(2));
        }
      });
      console.log('HIDEBASIC n=' + nb + ' ' + lst.slice(0, 12).join(' | '));
    }
    if (/[?&]hideall=1/.test(location.search) && !window.__ha) {
      window.__ha = 1;
      var nHid = 0;
      scene.traverse(function (o) { if ((o.isMesh || o.isSprite || o.isPoints) && o.visible) { o.visible = false; nHid++; } });
      console.log('HIDEALL hid=' + nHid);
    }
    if (/[?&]foginfo=1/.test(location.search) && !window.__fi) {
      window.__fi = 1;
      try {
        var f6 = scene.fog;
        console.log('FOGINFO type=' + (f6 ? f6.constructor.name : 'none') + ' near=' + (f6 ? f6.near : '-') + ' far=' + (f6 ? f6.far : '-') + ' color=' + (f6 && f6.color ? f6.color.getHexString() : '-'));
        (window.__RWK || []).forEach(function (mm, ii) {
          if (!mm || !mm.material) return;
          var m7 = mm.material;
          console.log('FOGMAT ' + ii + ' type=' + m7.type + ' fog=' + m7.fog + ' obc=' + !!m7.onBeforeCompile + ' vertexColors=' + !!m7.vertexColors + ' uniforms=' + Object.keys(m7.uniforms || {}).join(','));
        });
        var cnt6 = 0;
        scene.traverse(function (o) { if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.onBeforeCompile && o.material.onBeforeCompile.toString().indexOf('void') > -1) cnt6++; });
        console.log('FOGINFO obcMeshes=' + cnt6);
      } catch (eFi) { console.log('FOGINFO err ' + eFi.message); }
    }
    if (/[?&]nofogmat=1/.test(location.search) && !window.__nf) {
      window.__nf = 1;
      (window.__RWK || []).forEach(function (mm) { if (mm && mm.material) { mm.material.fog = false; mm.material.needsUpdate = true; } });
      console.log('NOFOGMAT applied');
    }
    if (/[?&]hideover=(\d+)/.test(location.search) && !window.__ho) {
      window.__ho = 1;
      var mode = parseInt(/[?&]hideover=(\d+)/.exec(location.search)[1], 10);
      var cand2 = [];
      scene.traverse(function (o) {
        if (!o.isMesh || !o.visible || o.isInstancedMesh || !o.material || Array.isArray(o.material)) return;
        var m4 = o.material;
        if (m4.depthWrite === false || m4.polygonOffset || o.renderOrder > 0) {
          cand2.push(o);
        }
      });
      console.log('HIDEOVER n=' + cand2.length);
      cand2.slice(0, 14).forEach(function (o, ii) {
        var m5 = o.material;
        var tri5 = o.geometry && o.geometry.index ? o.geometry.index.count / 3 : (o.geometry && o.geometry.attributes.position ? o.geometry.attributes.position.count / 3 : 0);
        console.log('HOV ' + ii + ' tri=' + Math.round(tri5) + ' ' + m5.type + ' col=' + (m5.color ? m5.color.getHexString() : '-') + ' map=' + !!m5.map + ' ro=' + o.renderOrder + ' dw=' + m5.depthWrite + ' po=' + !!m5.polygonOffset + ' y=' + o.position.y.toFixed(3));
      });
      if (mode === 1) { cand2.forEach(function (o) { o.visible = false; }); console.log('HIDEOVER hidden all ' + cand2.length); }
      else { var half2 = Math.ceil(cand2.length / 2); var part = (mode === 2) ? cand2.slice(0, half2) : cand2.slice(half2); part.forEach(function (o) { o.visible = false; }); console.log('HIDEOVER hidden part ' + mode + ' n=' + part.length); }
    }
    if (/[?&]nomip=1/.test(location.search) && !window.__nm) {
      window.__nm = 1;
      try {
        if (ROAD && ROAD.material && ROAD.material.map) {
          ROAD.material.map.generateMipmaps = false;
          ROAD.material.map.minFilter = THREE.LinearFilter;
          ROAD.material.map.needsUpdate = true;
          ROAD.material.needsUpdate = true;
          console.log('NOMIP applied');
        }
      } catch (eNm) { console.log('NOMIP err ' + eNm.message); }
    }
    if (/[?&]flats=1/.test(location.search) && !window.__fl) {
      window.__fl = 1;
      var fls = [];
      scene.traverse(function (o) {
        if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.geometry) return;
        try { o.geometry.computeBoundingBox(); } catch (eF1) { return; }
        var b2 = o.geometry.boundingBox; if (!b2) return;
        if (Math.abs(b2.max.y - b2.min.y) < 0.02 && Math.abs(b2.min.y) < 0.35 && (b2.max.x - b2.min.x) > 40) {
          fls.push([(b2.max.x - b2.min.x).toFixed(0), b2.min.y.toFixed(3), o.position.y.toFixed(3), o.material && o.material.type, o.material && o.material.color ? o.material.color.getHexString() : '-', !!(o.material && o.material.map), o.renderOrder, o.material && o.material.depthWrite, o.material && o.material.polygonOffset]);
        }
      });
      console.log('FLATS n=' + fls.length);
      fls.forEach(function (f) { console.log('FLAT w=' + f[0] + ' minY=' + f[1] + ' posY=' + f[2] + ' ' + f[3] + ' col=' + f[4] + ' map=' + f[5] + ' ro=' + f[6] + ' dw=' + f[7] + ' po=' + f[8]); });
    }
    if (/[?&]lights=1/.test(location.search) && !window.__lt) {
      window.__lt = 1;
      var lc = 0;
      scene.traverse(function (o) {
        if (o.isLight) { lc++; console.log('LIGHT ' + o.type + ' int=' + o.intensity + ' pos=' + o.position.x.toFixed(1) + ',' + o.position.y.toFixed(1) + ',' + o.position.z.toFixed(1) + ' dist=' + (o.distance || 0) + ' decay=' + (o.decay === undefined ? '-' : o.decay) + ' castShadow=' + !!o.castShadow); }
      });
      console.log('LIGHTS total=' + lc);
    }
    if (/[?&]nolights=1/.test(location.search) && !window.__nl) {
      window.__nl = 1;
      scene.traverse(function (o) { if (o.isLight && !o.isAmbientLight && !o.isHemisphereLight) { o.visible = false; } });
    }
    if (/[?&]pick=([0-9]+),([0-9]+)/.test(location.search) && !window.__pk) {
      window.__pk = 1;
      try {
        var pm3 = /[?&]pick=([0-9]+),([0-9]+)/.exec(location.search);
        var px3 = parseInt(pm3[1], 10), py3 = parseInt(pm3[2], 10);
        var objs = [], saved2 = [];
        scene.traverse(function (o) {
          if (o.isMesh && o.visible && !o.isInstancedMesh) {
            saved2.push([o, o.material]);
            objs.push(o);
            var srcM = Array.isArray(o.material) ? o.material[0] : o.material;
            var idM = new THREE.MeshBasicMaterial({ color: objs.length, fog: false });
            if (srcM) {
              idM.polygonOffset = srcM.polygonOffset; idM.polygonOffsetFactor = srcM.polygonOffsetFactor; idM.polygonOffsetUnits = srcM.polygonOffsetUnits;
              idM.depthWrite = srcM.depthWrite; idM.depthTest = srcM.depthTest; idM.transparent = srcM.transparent; idM.opacity = srcM.opacity;
              idM.alphaTest = srcM.alphaTest; idM.side = srcM.side;
            }
            o.material = idM;
          }
        });
        var w3 = renderer.domElement.width, h3 = renderer.domElement.height;
        var rt3 = new THREE.WebGLRenderTarget(w3, h3);
        var oldRT3 = renderer.getRenderTarget();
        renderer.setRenderTarget(rt3);
        renderer.render(scene, camera);
        var buf3 = new Uint8Array(4);
        renderer.readRenderTargetPixels(rt3, Math.floor(px3 * w3 / (window.innerWidth || w3)), Math.floor((1 - py3 / (window.innerHeight || h3)) * h3), 1, 1, buf3);
        renderer.setRenderTarget(oldRT3);
        rt3.dispose();
        for (var si3 = 0; si3 < saved2.length; si3++) saved2[si3][0].material = saved2[si3][1];
        var idx3 = buf3[0] * 65536 + buf3[1] * 256 + buf3[2];
        var o3 = objs[idx3 - 1];
        if (!o3) console.log('PICK none rgb=' + buf3[0] + ',' + buf3[1] + ',' + buf3[2] + ' idx=' + idx3 + ' canvas=' + w3 + 'x' + h3);
        else {
          var g3 = o3.geometry, tri3 = g3 && g3.index ? g3.index.count / 3 : (g3 && g3.attributes && g3.attributes.position ? g3.attributes.position.count / 3 : 0);
          var om3 = saved2[idx3 - 1] ? saved2[idx3 - 1][1] : null;
          var bb3 = null; try { g3.computeBoundingBox(); bb3 = g3.boundingBox; } catch (eBB) {}
          console.log('PICK idx=' + idx3 + ' name=' + (o3.name || '-') + ' tri=' + Math.round(tri3) + ' pos=' + o3.position.x.toFixed(1) + ',' + o3.position.y.toFixed(1) + ',' + o3.position.z.toFixed(1) + ' origType=' + (om3 && om3.type) + ' color=' + (om3 && om3.color ? om3.color.getHexString() : '-') + ' map=' + !!(om3 && om3.map) + ' transp=' + !!(om3 && om3.transparent) + ' bb=' + (bb3 ? [bb3.min.x.toFixed(0), bb3.min.y.toFixed(1), bb3.min.z.toFixed(0), bb3.max.x.toFixed(0), bb3.max.y.toFixed(1), bb3.max.z.toFixed(0)].join('/') : '-'));
        }
      } catch (ePk) { console.log('PICK err ' + ePk.message); }
    }
    if (/[?&]calls=1/.test(location.search)) { window.__sceneCalls = renderer.info.render.calls; window.__sceneTris = renderer.info.render.triangles; if (!window.__callsLogged) { window.__callsLogged = 1; try { console.log('SCENECALLS calls=' + window.__sceneCalls + ' tris=' + window.__sceneTris); } catch (eC) {} } }
    window.__calls = renderer.info.render.calls;
    window.__tris = renderer.info.render.triangles;
    BLOOM.quad.material = BLOOM.bright;
    BLOOM.bright.uniforms.tDiffuse.value = BLOOM.rtScene.texture;
    renderer.setRenderTarget(BLOOM.rtA);
    renderer.render(BLOOM.scene, BLOOM.cam);
    BLOOM.quad.material = BLOOM.blur;
    BLOOM.blur.uniforms.tDiffuse.value = BLOOM.rtA.texture;
    BLOOM.blur.uniforms.dir.value.set(1 / BLOOM.rtA.width, 0);
    renderer.setRenderTarget(BLOOM.rtB);
    renderer.render(BLOOM.scene, BLOOM.cam);
    BLOOM.blur.uniforms.tDiffuse.value = BLOOM.rtB.texture;
    BLOOM.blur.uniforms.dir.value.set(0, 1 / BLOOM.rtA.height);
    renderer.setRenderTarget(BLOOM.rtA);
    renderer.render(BLOOM.scene, BLOOM.cam);
    BLOOM.quad.material = BLOOM.comp;
    BLOOM.comp.uniforms.str.value = BLOOM_STR;
    BLOOM.comp.uniforms.tScene.value = BLOOM.rtScene.texture;
    BLOOM.comp.uniforms.tBloom.value = BLOOM.rtA.texture;
    renderer.setRenderTarget(null);
    renderer.render(BLOOM.scene, BLOOM.cam);
  }

  var lastT = 0, fAcc = 0, fN = 0, slowCount = 0;
  function frame(t) {
   try {
    if (!lastT) lastT = t;
    var raw = (t - lastT) / 1000;
    lastT = t;
    var dt = Math.min(0.05, raw);
    if (state === 'play') {
      fAcc += raw; fN++;
      if (fN >= 60) {
        var avg = fAcc / fN;
        if (avg > 0.034) { slowCount++; if (slowCount >= 2 && gfxHigh && QUAL.lvl >= 2) { gfxHigh = false; resize(); } }
        else slowCount = 0;
        fAcc = 0; fN = 0;
        // adaptive quality: skip the first window (warm-up), then step down under 45fps,
        // step back up after three windows over 55fps, with a cooldown so it can't flutter
        var _fps = 1 / avg;
        window.__fps = Math.round(_fps * 10) / 10;
        QUAL.n = (QUAL.n || 0) + 1;
        QUAL.tPlay += avg * 60;
        if (!QUAL.lock && QUAL.tPlay > 3) {
          if (_fps < 45 && QUAL.lvl > 0 && QUAL.cool === 0) { applyQual(QUAL.lvl - 1); QUAL.cool = 3; QUAL.hi = 0; }
          else if (_fps > 55 && QUAL.lvl < 2) { QUAL.hi = (QUAL.hi || 0) + 1; if (QUAL.hi >= 3 && QUAL.cool === 0) { applyQual(QUAL.lvl + 1); QUAL.cool = 6; QUAL.hi = 0; } }
          else if (_fps <= 55) QUAL.hi = 0;
        }
        if (QUAL.cool > 0) QUAL.cool--;
        try { window.__qdbg = { n: QUAL.n, fps: window.__fps, cool: QUAL.cool, hi: QUAL.hi, lvl: QUAL.lvl, lock: QUAL.lock }; } catch (eQD) { window.__qdbg = 'ERR ' + eQD.message; }
      }
    }
    update(dt);
    if (wheelEl) wheelEl.style.transform = 'rotate(' + (player.steer * 1.15).toFixed(3) + 'rad)';
    renderer.domElement.style.filter = flashT > 0 ? 'brightness(' + (1 + flashT * 2) + ')' : 'none';
    if (phoneBtnEl) phoneBtnEl.style.display = (state === 'play') ? 'flex' : 'none';
    if (FOOT_BTN) FOOT_BTN.style.display = (state === 'play' && !openPlaceId && !ON_FOOT) ? 'block' : 'none';
    if (TURN_BTN) TURN_BTN.style.display = (state === 'play' && !openPlaceId && !ON_FOOT) ? 'block' : 'none';
    if (state !== 'play' && phoneEl && phoneEl.classList.contains('on')) closePhone();
    for (var bmi = 0; bmi < BUMP_MESHES.length; bmi++) {
      var bmm = BUMP_MESHES[bmi];
      var bdx = bmm.position.x - camera.position.x, bdz = bmm.position.z - camera.position.z;
      bmm.visible = (bdx * bdx + bdz * bdz) > 36;
    }
    if (window.TUKWHEELS) {
      var TW = window.TUKWHEELS;
      TW.spin += (player.spd || 0) * dt / 0.30;
      for (var wi = 0; wi < TW.wheels.length; wi++) TW.wheels[wi].rotation.x = TW.spin;
      TW.steer.rotation.y = -(player.steer || 0) * 0.9;
    }
    var drvM = window.DRVM || TUK.userData.driver;
    if (drvM) {
      var dwp = new THREE.Vector3(); drvM.getWorldPosition(dwp);
      drvM.lookAt(camera.position.x, dwp.y, camera.position.z);
      if (!window.__dbg1) { window.__dbg1 = 1; try { document.title = 'D ' + dwp.x.toFixed(1) + ',' + dwp.z.toFixed(1) + ' cam ' + camera.position.x.toFixed(1) + ',' + camera.position.z.toFixed(1) + ' ry ' + drvM.rotation.y.toFixed(2); } catch (e) {} }
    }
    if (CAMMODE) {
      var tp0 = posAt(player.s, player.lat);
      if (CAMMODE === 'side') {
        var ss0 = posAt(player.s, player.lat + 7.4);
        camera.position.set(ss0.pos.x, 1.30, ss0.pos.z); camera.lookAt(tp0.pos.x, 0.95, tp0.pos.z);
      } else if (CAMMODE === 'tuk') {
        camera.position.set(tp0.pos.x + 3.4, 1.85, tp0.pos.z - 5.0); camera.lookAt(tp0.pos.x, 0.95, tp0.pos.z);
      } else {
        var af0 = posAt((player.s + 5.6) % trackLen, player.lat);
        camera.position.set(af0.pos.x, 1.45, af0.pos.z); camera.lookAt(tp0.pos.x, 1.0, tp0.pos.z);
      }
    }
    if (CAMOVR) { camera.position.copy(CAMOVR.pos); camera.lookAt(CAMOVR.look); }
    if (SKYDOME && SKYDOME.mesh) { SKYDOME.mesh.position.copy(camera.position); SKYDOME.mesh.rotation.y += dt * 0.006; }
    if (!window.__bootMs) { try { window.__bootMs = Math.round(performance.now()); } catch (eBm) {} }
    renderScene();
    if (window.__stats) {
      window.__frames = (window.__frames || 0) + 1;
      if (window.__frames % 3 === 0) {
        document.title = 'CALLS:' + window.__calls + ' TRI:' + window.__tris + ' F:' + window.__frames;
      }
    }
   } catch (e) { document.title = 'ERRF: ' + e.message + ' | ' + String(e.stack || '').split('\n')[1]; }
    try { stepDust(); } catch (e2) {}
    requestAnimationFrame(frame);
  }

  // ---------------- init ----------------
  buildRoad();
  buildSky();
  buildDust();
  initFootUI();
  initRadioUI();
  if (/[?&]radio=1/.test(location.search)) setTimeout(function () { try { radioToggle(); } catch (eRZ) {} }, 2200);
  setTimeout(function () { if (FOOT_BTN && state === 'play' && !openPlaceId) FOOT_BTN.style.display = 'block'; }, 1600);
  placeLayout();
  loadHuman();
  loadModels5(function () {
    addCafeModels(); addFuulCarts(); addStalls();
    if (/[?&]m5test=1/.test(location.search)) {
      var ks = Object.keys(M5), q0 = posAt((player.s || 0) + 0, 0);
      for (var mi = 0; mi < ks.length; mi++) {
        var qq = posAt(12, -3.6 + mi * 2.4);
        var gg = new THREE.Group();
        gg.position.copy(qq.pos);
        gg.rotation.y = Math.atan2(qq.tan.x, qq.tan.z);
        putM5(ks[mi], gg, 0, 0.02, 0, ks[mi] === 'cart' ? 1.15 : (ks[mi] === 'bowl' ? 0.3 : (ks[mi] === 'parasol' ? 2.3 : 0.76)), 0);
        scene.add(gg);
      }
    }
  });
  function initCityWorld() { buildCity(CITY); cityExtras(CITY); ADD_TO = null; CITY_BUILT = CITY; CITY_READY = true; try { coBuildGate(); } catch (eCO2) {} }
  if (window.GLB2 && THREE.GLTFLoader) loadModels(function () { initCityWorld(); }); else initCityWorld();
  buildTuk();
  buildTraffic();
  buildPlaces();
  buildPeds();
  buildStreetLife();
  buildAds();
  mmInit();
  refillOrders();
  applyPalette(0);
  resize();
  setSound(sndOn); setGfx(gfxHigh); setVib(vibOn);
  ['sfx', 'amb', 'mus'].forEach(function (w) {
    var el = document.getElementById('v' + w.charAt(0).toUpperCase() + w.slice(1));
    if (!el) return;
    el.value = String(Math.round((w === 'sfx' ? volSfx : w === 'amb' ? volAmb : volMus) * 100));
    el.addEventListener('input', function () { setVol(w, parseInt(el.value, 10)); });
    el.addEventListener('change', function () { setVol(w, parseInt(el.value, 10)); });
  });
  setRadio(radioOn);
  buildLevels();
  document.getElementById('bestLine').textContent = best > 0 ? 'أحسن نتيجة ليك: ' + best : '';
  TUK.position.set(0, 0, 0);
  state = 'menu';

  var CAMOVR = null, CAMMODE = null;
  // test hooks: ?auto=1&sim=SECONDS&lv=N
  var q = location.search;
  if (/[?&]phone=1/.test(q)) setTimeout(function () { openPhone(); }, 700);
  if (/[?&]ring=1/.test(q)) setTimeout(function () {
    if (!ORDERS.length) return;
    acceptOrder(0);
    if (ACTIVE) { player.s = (ACTIVE.s - 6 + trackLen) % trackLen; player.lat = ACTIVE.lat; player.spd = 0; gas = false; player.heading = 0; }
  }, 900);
  if (/[?&]cotrip=(\d)/.test(q)) { (function () {
    var nTrip = parseInt(RegExp.$1, 10), k = 0;
    var iv = setInterval(function () {
      if (k >= nTrip) { clearInterval(iv); try { console.log('COTRIP done mem=' + (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1) + 'MB'); } catch (e0) {} return; }
      k++;
      try { coTravel(1); } catch (e1) {}
    }, 900);
  })(); }
  if (/[?&]coback=1/.test(q)) {
    setTimeout(function () { try { coTravel(1); console.log('CB to=' + coC().n + ' sym=' + CUR_SYM + ' where=' + (WHERE_DIV ? WHERE_DIV.textContent : '-')); } catch (e) {} }, 1500);
    setTimeout(function () { try { coTravel(-1); console.log('CB back=' + coC().n + ' sym=' + CUR_SYM + ' where=' + (WHERE_DIV ? WHERE_DIV.textContent : '-')); } catch (e) {} }, 3200);
    setTimeout(function () { console.log('CB final country=' + coC().n + ' sym=' + CUR_SYM + ' where=' + (WHERE_DIV ? WHERE_DIV.textContent : '-')); }, 4200);
  }
  if (/[?&]closetest=1/.test(q)) {
    setTimeout(function () {
      try {
        var pl = null;
        for (var z = 0; z < PLACES.length; z++) if (PLACES[z].id === 'pharm') pl = PLACES[z];
        if (pl) openPlace(pl);
        console.log('CLOSETEST open=' + !!document.getElementById('place').classList.contains('on'));
      } catch (e) { console.log('CLOSETEST openerr ' + e); }
    }, 1400);
    setTimeout(function () {
      var x = document.getElementById('placeX');
      if (x) x.click();
      console.log('CLOSETEST afterX=' + document.getElementById('place').classList.contains('on'));
      try { var pl2 = null; for (var z2 = 0; z2 < PLACES.length; z2++) if (PLACES[z2].id === 'pharm') pl2 = PLACES[z2]; if (pl2) openPlace(pl2); } catch (e2) {}
    }, 2200);
    setTimeout(function () {
      var cv4 = document.getElementById('cv');
      if (cv4) cv4.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      console.log('CLOSETEST afterOutside=' + document.getElementById('place').classList.contains('on'));
      var r = document.getElementById('placeX').getBoundingClientRect();
      console.log('CLOSETEST xrect w=' + Math.round(r.width) + ' h=' + Math.round(r.height) + ' top=' + Math.round(r.top) + ' right=' + Math.round(r.right) + ' vw=' + window.innerWidth + ' vh=' + window.innerHeight);
    }, 3000);
  }
  if (/[?&]closetest=3/.test(q)) {
    var L3 = function (m) { try { console.log('CT3 ' + m); } catch (e) {} };
    var P3 = function () { for (var z3 = 0; z3 < PLACES.length; z3++) if (PLACES[z3].id === 'pharm') return PLACES[z3]; return null; };
    var on3 = function () { return document.getElementById('place').classList.contains('on'); };
    var tick3 = function (n) { for (var k3 = 0; k3 < (n || 1); k3++) { try { updatePlaces(0.016, null); } catch (e3) {} } };
    setTimeout(function () { try { startGame(selLevel); } catch (eS) {} L3('started state=' + state); }, 800);
    setTimeout(function () { var pl = P3(); player.s = (pl.s - 4 + trackLen) % trackLen; player.lat = pl.side * 2.6; player.spd = 0; tick3(2); L3('A autoOpen=' + on3()); }, 1400);
    setTimeout(function () { document.getElementById('placeX').click(); L3('B afterX=' + on3()); tick3(200); L3('C after200frames_stillClosed=' + (!on3()) + ' mute=' + autoOpenMute); }, 2000);
    setTimeout(function () { tick3(200); L3('C2 afterStanding=' + (!on3())); }, 5200);
    setTimeout(function () { player.spd = 8; tick3(3); L3('D driveAway mute=' + autoOpenMute); }, 6400);
    setTimeout(function () { var pl = P3(); player.spd = 0; player.s = (pl.s - 4 + trackLen) % trackLen; player.lat = pl.side * 2.6; tick3(3); L3('E backAtShop_reopened=' + on3()); }, 7200);
  }
  if (/[?&]closetest=5/.test(q)) {
    setTimeout(function () {
      try { startGame(selLevel); } catch (eS) {}
      var pl5 = null; for (var z5 = 0; z5 < PLACES.length; z5++) if (PLACES[z5].id === 'pharm') pl5 = PLACES[z5];
      if (!pl5) return;
      player.s = (pl5.s - 4 + trackLen) % trackLen; player.lat = pl5.side * 2.6; player.spd = 0;
      updatePlaces(0.016, null);
      console.log('CT5 opened=' + document.getElementById('place').classList.contains('on'));
      document.getElementById('placeX').click();
      for (var k5 = 0; k5 < 30; k5++) updatePlaces(0.016, null);
      console.log('CT5 closed=' + !document.getElementById('place').classList.contains('on') + ' mute=' + autoOpenMute);
    }, 1300);
  }
  if (/[?&]closetest=2/.test(q)) {
    setTimeout(function () {
      var pl = null; for (var z = 0; z < PLACES.length; z++) if (PLACES[z].id === 'pharm') pl = PLACES[z];
      if (pl) openPlace(pl);
      console.log('CT2 open=' + document.getElementById('place').classList.contains('on'));
    }, 1400);
    setTimeout(function () {
      try { coTravel(1); } catch (e) {}
      console.log('CT2 afterCross country=' + coC().f + ' open=' + document.getElementById('place').classList.contains('on'));
    }, 2000);
    setTimeout(function () {
      var x = document.getElementById('placeX'); if (x) x.click();
      console.log('CT2 afterX open=' + document.getElementById('place').classList.contains('on') + ' country=' + coC().f);
    }, 2700);
    setTimeout(function () {
      console.log('CT2 speed=' + Math.round(player.spd) + ' state=' + state + ' pedals=' + (document.getElementById('pedals') ? 'visible' : 'missing'));
    }, 3400);
  }
  if (/[?&]up=(\d)/.test(q)) { var upN = parseInt(RegExp.$1, 10);
    setTimeout(function () { engineLvl = Math.min(3, upN); capLvl = Math.min(3, upN); applyUpgrades(); }, 1600); }
  if (/[?&]ringshow=1/.test(q)) setTimeout(function () {
    var g2 = mkCustRing();
    var pp2 = posAt((player.s + 10) % trackLen, player.lat + 4.2);
    g2.position.copy(pp2.pos);
    g2.rotation.y = Math.atan2(pp2.tan.x, pp2.tan.z);
    scene.add(g2);
    closePhone();
    gas = false; player.spd = 0;
    var t0 = Date.now();
    setInterval(function () {
      var k = Math.sin((Date.now() - t0) / 220);
      g2.userData.ring.material.opacity = 0.6 + 0.3 * k;
      g2.userData.ring.scale.setScalar(1 + 0.10 * k);
    }, 50);
  }, 1400);
  if (/[?&]ptest=1/.test(q)) PTEST = true;
  if (/[?&]dbg=1/.test(q)) window.__dbgFoot = 1;
  if (/[?&]dbg=6/.test(q)) setTimeout(function(){ try { var nm=(CITIES_DATA[CITY]||{}).name; var dl=cityDistricts(); document.title='CITY '+CITY+' '+nm+' | '+dl.slice(0,3).join(',')+' | ord '+ORDERS.map(function(o){return o.from+'→'+o.to;}).join(' ; '); } catch(e){ document.title='ERR '+e.message; } }, 2500);
  var _shopv = q.match(/[?&]shop=([a-z]+)/);
  if (_shopv) setTimeout(function () {
    if (!ON_FOOT) toggleFoot();
    var pl = null;
    for (var i = 0; i < PLACES.length; i++) if (PLACES[i].id === _shopv[1]) pl = PLACES[i];
    if (pl) { player.s = (pl.s - 2.2 + trackLen) % trackLen; player.lat = (pl.lat > 0 ? 1 : -1) * (CFG.roadW / 2 + CFG.kerbW + CFG.walkW * 0.55); player.spd = 0; }
  }, 900);
  if (/[?&]orders=1/.test(q)) setTimeout(function () {
    var _pb = document.getElementById('phoneBtn'); if (_pb) _pb.click();
  }, 1400);
  if (/[?&]sit=1/.test(q)) {
    var _st = 0, _sitTry = setInterval(function () {
      _st++;
      if (!ON_FOOT) toggleFoot();
      if (!FOOT_OBJ) { if (_st > 20) clearInterval(_sitTry); return; }
      var cf = null;
      for (var i = 0; i < PLACES.length; i++) if (PLACES[i].sit) cf = PLACES[i];
      if (cf) { setSit(true, cf); clearInterval(_sitTry); }
    }, 400);
  }
  if (/[?&]foot=1/.test(q)) setTimeout(function () { if (!ON_FOOT) toggleFoot(); }, 800);
  if (/[?&]turn=1/.test(q)) setTimeout(function () { try { flipDir(); console.log('TURN dir=' + player.dir); } catch (eT) {} }, 4000);
  var _tm2 = /[?&]tod=([0-9.]+)/.exec(q);
  if (_tm2) setTimeout(function () { try { TOD_FORCE = parseFloat(_tm2[1]); TOD_IDX = -1; todTick(); console.log('TOD set=' + _tm2[1] + ' idx=' + TOD_IDX); } catch (eT3) { console.log('TOD err ' + eT3.message); } }, 2500);
  if (/[?&]dir=-1/.test(q)) setTimeout(function () { try { flipDir(); console.log('DIRSET ' + player.dir); } catch (eD) {} }, 1200);
  if (/[?&]distlog=1/.test(q)) setInterval(function () { try { console.log('DISTLOG dist=' + Math.floor(distM) + ' s=' + Math.floor(player.s) + ' dir=' + player.dir + ' lat=' + player.lat.toFixed(1) + ' laneT=' + (typeof LANE_T === 'number' ? LANE_T.toFixed(1) : String(LANE_T)) + ' spd=' + player.spd.toFixed(1)); } catch (eL) {} }, 2000);
  var _coc = /[?&]country=(\d+)/.exec(q);
  if (_coc) setTimeout(function () { CO.i = parseInt(_coc[1], 10) % CO_LIST.length; coApply(); }, 1500);
  if (/[?&]gate=1/.test(q)) setTimeout(function () {
    if (!CO.gateS) return;
    var _hold = setInterval(function () {
      player.s = (CO.gateS - 24 + trackLen) % trackLen; player.lat = 0; player.spd = 0; CO.prevS = player.s;
    }, 40);
    setTimeout(function () { clearInterval(_hold); }, 90000);
  }, 1500);
  if (/[?&]at=bump/.test(q)) setTimeout(function () { player.s = (BUMPS[0] - 16 + trackLen) % trackLen; player.spd = 0; gas = false; closePhone(); }, 1500);
  if (/[?&]at=light/.test(q)) setTimeout(function () { player.s = (LIGHTS[0].s - 16 + trackLen) % trackLen; player.spd = 0; gas = false; closePhone(); }, 1500);
  if (/[?&]cam=front/.test(q)) setTimeout(function () { CAMMODE = 'front'; player.spd = 0; gas = false; }, 1600);
  if (/[?&]cam=side/.test(q)) setTimeout(function () { CAMMODE = 'side'; player.spd = 0; gas = false; }, 1600);
  if (/[?&]probe=/.test(q)) setTimeout(function () {
    try {
      var pm = /[?&]probe=([0-9]+),([0-9]+)/.exec(q);
      var px = pm ? +pm[1] : 195, py = pm ? +pm[2] : 422;
      var rc = new THREE.Raycaster();
      rc.setFromCamera(new THREE.Vector2((px / 390) * 2 - 1, -((py / 844) * 2 - 1)), camera);
      var hits = rc.intersectObject(TUK, true), o = hits[0];
      document.title = 'PROBE ' + (o ? o.object.type + ' ' + o.point.toArray().map(function (v) { return v.toFixed(2); }).join(',') : 'miss') + ' cam ' + camera.position.toArray().map(function (v) { return v.toFixed(2); }).join(',');
    } catch (e) { document.title = 'PROBERR ' + e; }
  }, 3200);
  if (/[?&]cam=tuk/.test(q)) setTimeout(function () { CAMMODE = 'tuk'; player.spd = 0; gas = false; }, 1600);
  var cpm = /[?&]cam=place(\d)/.exec(q), cidx = cpm ? parseInt(cpm[1], 10) : -1;
  if (cidx >= 0) setTimeout(function () {
    var idx = cidx, pc = PLACE_AT[idx], pl = PLACES[idx];
    var pp0 = posAt(pl.s, 0);
    var dir = new THREE.Vector3(pc.x - pp0.pos.x, 0, pc.z - pp0.pos.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    CAMOVR = { pos: new THREE.Vector3(pc.x - dir.x * 21, 4.6, pc.z - dir.z * 21), look: new THREE.Vector3(pc.x, 1.7, pc.z) };
  }, 1600);
  var vpm = /[?&]vp=(shop|pyr|sea)/.exec(q);
  if (vpm) setTimeout(function () {
    try {
      var mode = vpm[1], T = TUK.position;
      var right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      right.y = 0; right.normalize();
      var pos, look;
      if (mode === 'shop') {
        pos = T.clone().addScaledVector(right, -7); pos.y = 3.4;
        look = T.clone().addScaledVector(right, 9); look.y = 2.0;
      } else {
        var lm = mode === 'pyr' ? new THREE.Vector3(-70, 25, -205) : new THREE.Vector3(-120, 0.4, -220);
        var dv = lm.clone().sub(T); dv.y = 0; dv.normalize();
        pos = T.clone().addScaledVector(dv, -4); pos.y = mode === 'sea' ? 70 : 9.0;
        look = lm.clone();
      }
      CAMOVR = { pos: pos, look: look };
    } catch (e) { try { document.title = 'VPERR ' + e; } catch (q2) {} }
  }, 2600);
  if (/[?&]drive=1/.test(q)) { startGame(1); gas = true; }
  if (/[?&]steertest=2/.test(q)) setTimeout(function () {
    var out = [], l0;
    // 1) standstill: full lock must not move the tuk tuk sideways
    gas = false; brake = false; player.spd = 0;
    for (var q1 = 0; q1 < 90; q1++) update(1 / 60);
    l0 = player.lat; steerTarget = 1;
    for (var q2 = 0; q2 < 90; q2++) update(1 / 60);
    out.push('standstill:' + (player.lat - l0).toFixed(2));
    // 2) straight line: gas only, no steering
    steerTarget = 0; gas = true; brake = false;
    for (var q3 = 0; q3 < 120; q3++) update(1 / 60);
    l0 = player.lat;
    for (var q4 = 0; q4 < 180; q4++) update(1 / 60);
    out.push('straight:' + (player.lat - l0).toFixed(2) + '@' + player.spd.toFixed(1));
    // 3) turn at speed: one second of right lock
    l0 = player.lat; steerTarget = 1;
    for (var q5 = 0; q5 < 60; q5++) update(1 / 60);
    out.push('turn1s:' + (player.lat - l0).toFixed(2));
    // 4) release: should ease back to centre and stop drifting
    steerTarget = 0;
    for (var q6 = 0; q6 < 30; q6++) update(1 / 60);
    l0 = player.lat;
    for (var q7 = 0; q7 < 90; q7++) update(1 / 60);
    out.push('afterRelease:' + (player.lat - l0).toFixed(2));
    gas = false; brake = false;
    document.title = 'STEER2 ' + out.join(' ');
  }, 1200);
  if (/[?&]steertest=1/.test(q)) setTimeout(function () {
    var log = [], lat0 = player.lat, i;
    gas = true; brake = false; steerTarget = 1;
    for (i = 0; i < 100; i++) update(1 / 60);
    log.push('right:' + (player.lat - lat0).toFixed(2));
    steerTarget = -1;
    for (i = 0; i < 140; i++) update(1 / 60);
    log.push('left:' + (player.lat - lat0).toFixed(2));
    steerTarget = 0;
    for (i = 0; i < 70; i++) update(1 / 60);
    log.push('center:' + (player.lat - lat0).toFixed(2));
    gas = false; brake = true;
    for (i = 0; i < 160; i++) update(1 / 60);
    log.push('reverseSpd:' + player.spd.toFixed(2));
    brake = false;
    document.title = 'STEER ' + log.join(' ');
  }, 1800);
  if (/[?&]still=1/.test(q)) setTimeout(function () { gas = false; brake = true; player.spd = 0; setTimeout(function () { brake = false; }, 400); }, 300);
  if (/[?&]jobtest=1/.test(q)) setTimeout(function () {
    if (!ORDERS.length) return;
    acceptOrder(0);
    var f = ACTIVE;
    if (!f) return;
    player.s = f.s; player.lat = f.lat; player.spd = 6;
    setTimeout(function () {
      var f2 = ACTIVE;
      if (f2) {
        var gm = /[?&]gap=(\d+)/.exec(q);
        var gap = gm ? parseInt(gm[1], 10) : 0;
        player.s = (f2.destS - gap + trackLen) % trackLen; player.lat = 0;
      }
    }, 700);
  }, 700);
  if (/[?&]accept=1/.test(q)) setTimeout(function () { if (ORDERS.length) acceptOrder(0); }, 900);
  if (/[?&]auto=1/.test(q)) {
    simMode = true;
    var lm = /[?&]lv=(\d+)/.exec(q);
    startGame(lm ? parseInt(lm[1], 10) : 1);
    var sm = /[?&]sim=(\d+)/.exec(q);
    var secs = sm ? parseInt(sm[1], 10) : 0;
    gas = true;
    if (/[?&]dirsim=1/.test(q)) { player.dir = -1; LANE_T = 2.4; }
    for (var i2 = 0; i2 < secs * 60; i2++) {
      var target = null, bestD = 1e9;
      for (var f2 = 0; f2 < FARES.length; f2++) {
        var ff = FARES[f2];
        var tgt = ff.state === 'wait' ? ff.s : ff.destS;
        var d2 = ((tgt - player.s + trackLen * 1.5) % trackLen) - trackLen * 0.5;
        if (d2 > 0 && d2 < bestD) { bestD = d2; target = ff; }
      }
      if (target) {
        var tl = target.state === 'wait' ? clamp(target.lat, -4.4, 4.4) : 0;
        steerTarget = clamp((tl - player.lat) * 0.5, -1, 1);
      }
      brake = player.spd > 22;
      gas = player.spd < 20;
      update(1 / 60);
    }
    brake = false; gas = false; steerTarget = 0;
  }
  var am = /[?&]at=([0-9.]+)/.exec(q);
  if (am) {
    simMode = true;
    startGame(selLevel);
    player.s = (trackLen * parseFloat(am[1])) % trackLen;
    player.lat = 0.6;
    var atp = posAt(player.s, player.lat);
    TUK.position.copy(atp.pos);
    TUK.rotation.set(0, Math.atan2(atp.tan.x, atp.tan.z), 0);
    camera.position.set(atp.pos.x - atp.tan.x * 11, 5, atp.pos.z - atp.tan.z * 11);
    camera.lookAt(atp.pos.x, 1.6, atp.pos.z);
    hudSync();
  }
  var pm = /[?&]place=([a-z]+)/.exec(q);
  if (pm) {
    simMode = true;
    startGame(selLevel);
    for (var pi = 0; pi < PLACES.length; pi++) {
      if (PLACES[pi].id === pm[1]) {
        player.s = (PLACES[pi].s - 11 + trackLen) % trackLen;
        player.lat = PLACES[pi].side * 2.6;
        money = 320;
        fuel = 42; energy = 38; damage = 3;
        var pt = posAt(player.s, player.lat);
        TUK.position.copy(pt.pos);
        TUK.rotation.set(0, Math.atan2(pt.tan.x, pt.tan.z), 0);
        camera.position.set(pt.pos.x - pt.tan.x * 11, 5, pt.pos.z - pt.tan.z * 11);
        camera.lookAt(pt.pos.x, 1.6, pt.pos.z);
        openPlace(PLACES[pi]);
        hudSync();
      }
    }
  }
  if (/[?&]stats=1/.test(q)) { window.__stats = true; simMode = true; startGame(selLevel); }
  try {
    var _dm = (navigator.deviceMemory || 4), _hc = (navigator.hardwareConcurrency || 4);
    if (_dm <= 3 || _hc <= 4) { applyQual(1); window.__weakDev = { dm: _dm, hc: _hc }; }
  } catch (eWk) {}
  var _qm = /[?&]q=(\d)/.exec(q);
  if (_qm) { QUAL.lock = true; applyQual(parseInt(_qm[1], 10)); }
  var uim = /[?&]ui=([a-z]+)/.exec(q);
  if (uim) {
    if (uim[1] === 'levels') { buildLevels(); show('levels'); }
    else if (uim[1] === 'settings') show('settings');
    else if (uim[1] === 'pause') { startGame(selLevel); score = 1240; money = 88; faresDone = 7; distM = 1450; pauseGame(); }
    else if (uim[1] === 'over') { startGame(selLevel); score = 2480; money = 164; faresDone = 11; distM = 2130; endGame('التوك توك خرب — محتاج ورشة'); }
  }
  requestAnimationFrame(frame);
  } catch (e) { document.title = 'ERR: ' + e.message + ' | ' + String(e.stack || '').split('\n')[1]; }
})();
