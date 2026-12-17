/* توك توك مصر — browser tuk-tuk driving game */
(function () {
  'use strict';

  // ---------------- utils ----------------
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var rndi = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var easeIn = function (a, b, p) { return a + (b - a) * Math.pow(p, 2); };
  var easeOut = function (a, b, p) { return a + (b - a) * (1 - Math.pow(1 - p, 2)); };
  var easeInOut = function (a, b, p) { return a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5); };
  var expFog = function (d, density) { return 1 / Math.pow(Math.E, d * d * density); };

  function mk(w, h, fn) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    fn(x, w, h);
    return c;
  }
  function rr(x, a, b, w, h, r) {
    x.beginPath();
    x.moveTo(a + r, b);
    x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r);
    x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h);
    x.lineTo(a + r, b + h); x.quadraticCurveTo(a, b + h, a, b + h - r);
    x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b);
    x.closePath();
  }

  // ---------------- config ----------------
  var CFG = {
    fov: 100,
    cameraHeight: 1100,
    roadWidth: 1900,
    segmentLength: 200,
    rumbleLength: 3,
    lanes: 3,
    drawDistance: 108,
    fogDensity: 3,
    maxSpeed: 12000,
    accel: 4200,
    brakeDecel: 13000,
    offRoadLimit: 5200,
    offRoadDecel: 9000,
    centrifugal: 0.32,
    maxW: 480
  };

  var COLORS = {
    LIGHT: { road: '#4b4a52', grass: '#c9a86e', rumble: '#d24b36', lane: '#efe6cd' },
    DARK:  { road: '#454449', grass: '#bf9d63', rumble: '#f2efe6', lane: null },
    SAND:  { road: '#57525a', grass: '#d8b87c', rumble: '#cf4a35', lane: '#f3ead2' }
  };

  var PALETTES = [
    { // نهار — شمس عالية وسماء صافية
      skyTop: '#1f7fc4', skyMid: '#63b4e6', skyLow: '#cfe8f7',
      sun: '#fffbe2', sunGlow: 'rgba(255,250,210,0.65)',
      haze: 'rgba(238,232,214,0.72)', grass: '#d5b378', grass2: '#caa76c',
      road: '#4e4d56', road2: '#46454e', rumbleA: '#d84c35', rumbleB: '#f4f1e6',
      lane: '#f2ead4', kerb: '#c8c2b2', kerb2: '#b4ad9c',
      tint: 'rgba(255,226,160,0.10)', night: false, cloud: 'rgba(255,255,255,0.92)'
    },
    { // غروب — ذهبي ودافئ
      skyTop: '#20265e', skyMid: '#a8425f', skyLow: '#ffb46b',
      sun: '#ffc46a', sunGlow: 'rgba(255,150,70,0.62)',
      haze: 'rgba(255,168,104,0.62)', grass: '#b08a54', grass2: '#a37f4b',
      road: '#463f4a', road2: '#3e3843', rumbleA: '#c24332', rumbleB: '#ecdfc4',
      lane: '#e8d9b4', kerb: '#a99a86', kerb2: '#95897a',
      tint: 'rgba(255,120,60,0.16)', night: false, cloud: 'rgba(255,196,150,0.85)'
    },
    { // ليل — إضاءة مدينة
      skyTop: '#04061a', skyMid: '#0a1230', skyLow: '#1d2b52',
      sun: '#e8f0ff', sunGlow: 'rgba(150,190,255,0.34)',
      haze: 'rgba(12,20,44,0.74)', grass: '#242639', grass2: '#1f2132',
      road: '#2d2c36', road2: '#282730', rumbleA: '#8e3a2c', rumbleB: '#6d6a63',
      lane: '#bcb69e', kerb: '#4a4a58', kerb2: '#3e3e4a',
      tint: 'rgba(20,40,90,0.30)', night: true, cloud: 'rgba(120,140,190,0.35)'
    }
  ];

  // ---------------- sprite art ----------------
  var SIGN_WORDS = ['بقالة', 'كشري', 'ميكانيكا', 'صيدلية', 'موبايلات', 'حلاق', 'فول وطعمية', 'ورشة', 'كافيه', 'عطارة', 'مخبز', 'جزار'];
  var SIGN_COLORS = ['#c0392b', '#1f6f8b', '#2d7a46', '#8e44ad', '#b9770e', '#1a5276'];

  function building(w, h) {
    return mk(w, h, function (x) {
      var base = pick(['#d9b98a', '#cfa878', '#e3c69b', '#c49a6c', '#dcc09a', '#b98f63', '#cfae86']);
      var g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,0.10)');
      g.addColorStop(1, 'rgba(0,0,0,0.20)');
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(w * 0.74, 0, w * 0.26, h);
      x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, 0, w, h * 0.018);
      x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(0, h * 0.018, w, h * 0.012);

      var cols = Math.max(2, Math.floor(w / 26));
      var rows = Math.max(3, Math.floor(h / 34));
      var cw = w / cols, rh = h / rows;
      var ww = cw * 0.46, wh = rh * 0.46;

      for (var r = 0; r < rows; r++) {
        if (r > 0 && Math.random() < 0.5) {
          x.fillStyle = 'rgba(255,255,255,0.10)';
          x.fillRect(0, r * rh - 1, w, 2);
        }
        for (var c = 0; c < cols; c++) {
          var wx = c * cw + cw * 0.27, wy = r * rh + rh * 0.26;
          x.fillStyle = 'rgba(60,48,36,0.35)';
          x.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
          x.fillStyle = Math.random() < 0.3 ? '#2b2b33' : (Math.random() < 0.5 ? '#6c8497' : '#4d6070');
          x.fillRect(wx, wy, ww, wh);
          x.fillStyle = 'rgba(200,230,255,0.35)';
          x.fillRect(wx, wy, ww, wh * 0.22);
          if (Math.random() < 0.32) {
            x.fillStyle = 'rgba(214,196,158,0.6)';
            x.fillRect(wx, wy, ww, wh * 0.5);
          }
          if (Math.random() < 0.22) {
            x.fillStyle = '#dcdcd2'; x.fillRect(wx + ww * 0.5, wy + wh * 0.78, ww * 0.45, wh * 0.28);
            x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(wx + ww * 0.55, wy + wh * 0.85, ww * 0.35, wh * 0.06);
          }
        }
        if (r > 0 && Math.random() < 0.3) {
          var by = r * rh + rh * 0.8;
          x.fillStyle = 'rgba(255,255,255,0.22)';
          x.fillRect(w * 0.04, by, w * 0.92, 3);
          x.strokeStyle = 'rgba(40,40,50,0.45)'; x.lineWidth = 1;
          for (var bx = w * 0.06; bx < w * 0.94; bx += 7) {
            x.beginPath(); x.moveTo(bx, by); x.lineTo(bx, by - rh * 0.22); x.stroke();
          }
          x.beginPath(); x.moveTo(w * 0.04, by - rh * 0.22); x.lineTo(w * 0.96, by - rh * 0.22); x.stroke();
        }
      }

      if (Math.random() < 0.7) {
        x.fillStyle = 'rgba(70,70,80,0.55)';
        x.fillRect(w * 0.62, 0, w * 0.16, h * 0.06);
        x.beginPath(); x.ellipse(w * 0.7, h * 0.005, w * 0.09, w * 0.05, 0, 0, 6.3); x.fill();
      }
      if (Math.random() < 0.55) {
        x.fillStyle = '#e8e8e8';
        x.beginPath(); x.ellipse(w * 0.22, h * 0.05, w * 0.08, w * 0.05, 0, 0, 6.3); x.fill();
        x.strokeStyle = '#a8a8a8'; x.lineWidth = 1; x.stroke();
      }
      if (Math.random() < 0.35) {
        x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 1;
        x.beginPath(); x.moveTo(0, h * 0.3); x.lineTo(w, h * 0.33); x.stroke();
        for (var i = 0; i < 3; i++) {
          x.fillStyle = pick(['#e74c3c', '#3498db', '#f1c40f', '#ecf0f1', '#2ecc71']);
          x.fillRect(w * (0.12 + i * 0.3), h * 0.3, w * 0.13, h * 0.075);
        }
      }

      var sh = Math.max(14, h * 0.082);
      x.fillStyle = 'rgba(0,0,0,0.22)';
      x.fillRect(w * 0.04, h - sh * 2.35, w * 0.92, sh * 1.25);
      x.fillStyle = pick(SIGN_COLORS);
      x.fillRect(w * 0.05, h - sh * 2.15, w * 0.9, sh);
      x.fillStyle = 'rgba(255,255,255,0.16)';
      x.fillRect(w * 0.05, h - sh * 2.15, w * 0.9, sh * 0.22);
      x.fillStyle = '#fff';
      x.font = 'bold ' + Math.round(sh * 0.7) + 'px Tahoma,Arial';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(pick(SIGN_WORDS), w / 2, h - sh * 1.6);
      if (Math.random() < 0.55) {
        for (var a2 = 0; a2 < 7; a2++) {
          x.fillStyle = a2 % 2 ? 'rgba(245,245,235,0.92)' : 'rgba(180,60,45,0.92)';
          x.beginPath();
          x.moveTo(w * (0.06 + a2 * 0.128), h - sh * 1.1);
          x.lineTo(w * (0.19 + a2 * 0.128), h - sh * 1.1);
          x.lineTo(w * (0.21 + a2 * 0.128), h - sh * 0.78);
          x.lineTo(w * (0.04 + a2 * 0.128), h - sh * 0.78);
          x.closePath(); x.fill();
        }
      }
      x.fillStyle = 'rgba(22,16,12,0.82)';
      x.fillRect(w * 0.12, h - sh * 0.86, w * 0.76, sh * 0.86);
      x.fillStyle = 'rgba(255,225,160,0.18)';
      x.fillRect(w * 0.2, h - sh * 0.7, w * 0.22, sh * 0.7);
    });
  }

  function nightOf(img) {
    var w = Math.round(img.width * 0.74), h = Math.round(img.height * 0.74);
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.drawImage(img, 0, 0, w, h);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(9,14,40,0.66)';
    x.fillRect(0, 0, w, h);
    var cols = Math.max(2, Math.floor(w / 19)), rows = Math.max(3, Math.floor(h / 25));
    var cw = w / cols, rh = h / rows;
    for (var r = 0; r < rows; r++) {
      for (var cc = 0; cc < cols; cc++) {
        if (Math.random() < 0.42) {
          x.fillStyle = Math.random() < 0.78 ? 'rgba(255,206,110,0.9)' : 'rgba(150,200,255,0.55)';
          x.fillRect(cc * cw + cw * 0.27, r * rh + rh * 0.26, cw * 0.46, rh * 0.46);
        }
      }
    }
    x.globalCompositeOperation = 'source-over';
    return c;
  }

  var BUILDINGS = [];
  for (var bi = 0; bi < 7; bi++) {
    var bw = 150 + rndi(0, 80), bh = 220 + rndi(0, 180);
    var dayImg = building(bw, bh);
    BUILDINGS.push({ img: dayImg, night: nightOf(dayImg), worldW: bw / 260 });
  }

  var PALM = mk(140, 300, function (x, w, h) {
    // trunk
    var g = x.createLinearGradient(w * 0.42, 0, w * 0.58, 0);
    g.addColorStop(0, '#6b4a2a'); g.addColorStop(0.5, '#8d6238'); g.addColorStop(1, '#5d3f22');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(w * 0.44, h); x.quadraticCurveTo(w * 0.38, h * 0.5, w * 0.48, h * 0.24);
    x.lineTo(w * 0.56, h * 0.24); x.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.56, h);
    x.closePath(); x.fill();
    // fronds
    x.fillStyle = '#2f7d3a';
    for (var i = 0; i < 9; i++) {
      var a = -Math.PI * 0.95 + i * (Math.PI * 0.9 / 8);
      x.save(); x.translate(w * 0.52, h * 0.25); x.rotate(a);
      x.beginPath(); x.moveTo(0, 0);
      x.quadraticCurveTo(w * 0.34, -w * 0.1, w * 0.62, w * 0.02);
      x.quadraticCurveTo(w * 0.34, w * 0.08, 0, w * 0.06);
      x.closePath(); x.fill(); x.restore();
    }
    x.fillStyle = '#3f9a4a';
    for (var j = 0; j < 5; j++) {
      var a2 = -Math.PI * 0.7 + j * (Math.PI * 0.5 / 4);
      x.save(); x.translate(w * 0.52, h * 0.25); x.rotate(a2);
      x.beginPath(); x.moveTo(0, 0);
      x.quadraticCurveTo(w * 0.26, -w * 0.06, w * 0.46, w * 0.03);
      x.quadraticCurveTo(w * 0.26, w * 0.06, 0, w * 0.04);
      x.closePath(); x.fill(); x.restore();
    }
    x.fillStyle = '#8a5a2b'; x.beginPath(); x.arc(w * 0.52, h * 0.25, w * 0.06, 0, 6.3); x.fill();
  });

  var LAMP = mk(80, 320, function (x, w, h) {
    var hg = x.createRadialGradient(w * 0.9, h * 0.2, 0, w * 0.9, h * 0.2, w * 0.9);
    hg.addColorStop(0, 'rgba(255,226,150,0.55)');
    hg.addColorStop(0.45, 'rgba(255,214,120,0.16)');
    hg.addColorStop(1, 'rgba(255,210,110,0)');
    x.fillStyle = hg;
    x.beginPath(); x.arc(w * 0.9, h * 0.2, w * 0.9, 0, 6.3); x.fill();
    x.fillStyle = '#5c5f66'; x.fillRect(w * 0.44, h * 0.1, w * 0.12, h * 0.9);
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(w * 0.45, h * 0.1, w * 0.03, h * 0.9);
    x.strokeStyle = '#5c5f66'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(w * 0.5, h * 0.12); x.quadraticCurveTo(w * 0.85, h * 0.06, w * 0.9, h * 0.18); x.stroke();
    x.fillStyle = '#fff3c8'; x.beginPath(); x.ellipse(w * 0.9, h * 0.2, w * 0.1, w * 0.05, 0, 0, 6.3); x.fill();
  });

  var KIOSK = mk(180, 160, function (x, w, h) {
    x.fillStyle = '#8d6e4b'; x.fillRect(0, h * 0.22, w, h * 0.78);
    x.fillStyle = '#c0392b'; x.fillRect(0, 0, w, h * 0.24);
    x.fillStyle = '#fff'; x.font = 'bold 26px Tahoma,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('شاي', w / 2, h * 0.12);
    x.fillStyle = 'rgba(20,20,30,0.75)'; x.fillRect(w * 0.12, h * 0.34, w * 0.76, h * 0.4);
    x.fillStyle = '#e8c25a';
    for (var i = 0; i < 4; i++) x.fillRect(w * (0.18 + i * 0.18), h * 0.3, w * 0.08, h * 0.08);
  });

  var BILLBOARD = mk(240, 180, function (x, w, h) {
    x.fillStyle = '#6b5b45'; x.fillRect(w * 0.46, h * 0.4, w * 0.08, h * 0.6);
    x.fillStyle = '#f5f2e8'; x.fillRect(0, 0, w, h * 0.45);
    x.fillStyle = '#1a5276'; x.fillRect(4, 4, w - 8, h * 0.3);
    x.fillStyle = '#fff'; x.font = 'bold 30px Tahoma,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('الريان', w / 2, h * 0.13);
    x.fillStyle = '#c0392b'; x.font = 'bold 22px Tahoma,Arial';
    x.fillText('جولد بلس', w / 2, h * 0.34);
  });

  var CLOUD = mk(240, 96, function (x, w, h) {
    function blob(cx, cy, r, a) {
      var g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
      g.addColorStop(0.6, 'rgba(255,255,255,' + (a * 0.75) + ')');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
    }
    blob(w * 0.34, h * 0.62, w * 0.24, 0.95);
    blob(w * 0.52, h * 0.5, w * 0.28, 0.95);
    blob(w * 0.7, h * 0.62, w * 0.2, 0.9);
    blob(w * 0.46, h * 0.7, w * 0.3, 0.85);
  });

  var PARKED = mk(200, 120, function (x, w, h) {
    // side view of a parked car on the kerb
    x.fillStyle = 'rgba(0,0,0,0.28)';
    x.beginPath(); x.ellipse(w * 0.5, h * 0.9, w * 0.44, h * 0.07, 0, 0, 6.3); x.fill();
    var body = pick(['#c9ccd2', '#2f3a4a', '#8f3a30', '#e6e6e2', '#3f6b8a']);
    x.fillStyle = body;
    rr(x, w * 0.06, h * 0.42, w * 0.88, h * 0.34, 10); x.fill();
    x.beginPath();
    x.moveTo(w * 0.2, h * 0.44); x.lineTo(w * 0.32, h * 0.2);
    x.lineTo(w * 0.68, h * 0.2); x.lineTo(w * 0.8, h * 0.44);
    x.closePath(); x.fill();
    x.fillStyle = '#22303a';
    x.beginPath();
    x.moveTo(w * 0.26, h * 0.4); x.lineTo(w * 0.35, h * 0.24);
    x.lineTo(w * 0.63, h * 0.24); x.lineTo(w * 0.73, h * 0.4);
    x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.22)';
    x.fillRect(w * 0.35, h * 0.24, w * 0.1, h * 0.16);
    x.fillStyle = '#15151c';
    x.beginPath(); x.arc(w * 0.24, h * 0.78, h * 0.11, 0, 6.3); x.fill();
    x.beginPath(); x.arc(w * 0.76, h * 0.78, h * 0.11, 0, 6.3); x.fill();
    x.fillStyle = '#55555f';
    x.beginPath(); x.arc(w * 0.24, h * 0.78, h * 0.05, 0, 6.3); x.fill();
    x.beginPath(); x.arc(w * 0.76, h * 0.78, h * 0.05, 0, 6.3); x.fill();
  });

  var STALL = mk(200, 170, function (x, w, h) {
    // street stall with a striped awning
    x.fillStyle = 'rgba(0,0,0,0.25)';
    x.fillRect(w * 0.06, h * 0.92, w * 0.88, h * 0.05);
    x.fillStyle = '#6f5232'; x.fillRect(w * 0.1, h * 0.5, w * 0.8, h * 0.42);
    x.fillStyle = '#2b1f14'; x.fillRect(w * 0.14, h * 0.58, w * 0.72, h * 0.3);
    // goods
    for (var i = 0; i < 5; i++) {
      x.fillStyle = pick(['#e8c25a', '#d9534f', '#5cb85c', '#f0ad4e', '#9b59b6']);
      x.beginPath(); x.arc(w * (0.2 + i * 0.15), h * 0.62, w * 0.045, 0, 6.3); x.fill();
    }
    // awning stripes
    for (var k = 0; k < 8; k++) {
      x.fillStyle = k % 2 ? '#f2f2ea' : '#c0392b';
      x.beginPath();
      x.moveTo(w * (0.06 + k * 0.11), h * 0.3);
      x.lineTo(w * (0.17 + k * 0.11), h * 0.3);
      x.lineTo(w * (0.2 + k * 0.11), h * 0.5);
      x.lineTo(w * (0.03 + k * 0.11), h * 0.5);
      x.closePath(); x.fill();
    }
    x.fillStyle = '#7a5230'; x.fillRect(w * 0.08, h * 0.24, w * 0.84, h * 0.08);
  });

  var LIGHTS = mk(90, 250, function (x, w, h) {
    x.fillStyle = '#4b4e55'; x.fillRect(w * 0.44, h * 0.1, w * 0.12, h * 0.9);
    x.fillStyle = '#2c2f35'; rr(x, w * 0.24, h * 0.06, w * 0.52, h * 0.34, 6); x.fill();
    var lamps = [['#e5453a', 0.13], ['#e8c25a', 0.22], ['#3ec46d', 0.31]];
    for (var i = 0; i < 3; i++) {
      x.fillStyle = lamps[i][0];
      x.beginPath(); x.arc(w * 0.5, h * lamps[i][1], w * 0.11, 0, 6.3); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.35)';
      x.beginPath(); x.arc(w * 0.47, h * (lamps[i][1] - 0.015), w * 0.035, 0, 6.3); x.fill();
    }
  });

  var BIN = mk(90, 110, function (x, w, h) {
    x.fillStyle = 'rgba(0,0,0,0.25)';
    x.beginPath(); x.ellipse(w * 0.5, h * 0.95, w * 0.3, h * 0.04, 0, 0, 6.3); x.fill();
    x.fillStyle = '#2f6b4a';
    rr(x, w * 0.24, h * 0.28, w * 0.52, h * 0.64, 6); x.fill();
    x.fillStyle = '#25553b';
    rr(x, w * 0.2, h * 0.2, w * 0.6, h * 0.12, 4); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.12)';
    x.fillRect(w * 0.28, h * 0.32, w * 0.1, h * 0.56);
  });

  var MINARET = mk(140, 520, function (x, w, h) {
    x.fillStyle = '#cbb18a';
    x.fillRect(w * 0.36, h * 0.3, w * 0.28, h * 0.7);
    x.fillStyle = '#bfa276';
    x.fillRect(w * 0.30, h * 0.26, w * 0.40, h * 0.05);
    x.fillRect(w * 0.33, h * 0.50, w * 0.34, h * 0.035);
    x.fillStyle = '#cbb18a';
    x.fillRect(w * 0.40, h * 0.10, w * 0.20, h * 0.16);
    x.fillStyle = '#bfa276';
    x.fillRect(w * 0.34, h * 0.08, w * 0.32, h * 0.03);
    x.fillStyle = '#9fb7a4';
    x.beginPath(); x.arc(w * 0.5, h * 0.08, w * 0.13, Math.PI, 0); x.fill();
    x.fillStyle = '#e0c56a';
    x.fillRect(w * 0.485, 0, w * 0.03, h * 0.03);
    x.fillStyle = 'rgba(35,45,60,0.55)';
    x.fillRect(w * 0.44, h * 0.34, w * 0.12, h * 0.08);
    x.fillRect(w * 0.44, h * 0.58, w * 0.12, h * 0.08);
  });

  // ---- vehicles ----
  function wheels(x, w, h, y, r, spread) {
    x.fillStyle = '#141418';
    x.beginPath(); x.ellipse(w * (0.5 - spread), y, r, r * 1.15, 0, 0, 6.3); x.fill();
    x.beginPath(); x.ellipse(w * (0.5 + spread), y, r, r * 1.15, 0, 0, 6.3); x.fill();
    x.fillStyle = '#3a3a44';
    x.beginPath(); x.ellipse(w * (0.5 - spread), y, r * 0.45, r * 0.5, 0, 0, 6.3); x.fill();
    x.beginPath(); x.ellipse(w * (0.5 + spread), y, r * 0.45, r * 0.5, 0, 0, 6.3); x.fill();
  }

  // Player tuk-tuk (rear view), seen from behind
  var TUK = mk(300, 430, function (x, w, h) {
    // soft ground shadow
    x.fillStyle = 'rgba(0,0,0,0.30)';
    x.beginPath(); x.ellipse(w / 2, h * 0.972, w * 0.46, h * 0.024, 0, 0, 6.3); x.fill();

    // ---- rear wheels ----
    function wheel(cx) {
      x.fillStyle = '#0b0b10';
      x.beginPath(); x.ellipse(cx, h * 0.902, w * 0.101, h * 0.058, 0, 0, 6.3); x.fill();
      x.fillStyle = '#26262e';
      x.beginPath(); x.ellipse(cx, h * 0.902, w * 0.050, h * 0.029, 0, 0, 6.3); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.09)'; x.lineWidth = 2.4;
      for (var a = 0; a < 8; a++) {
        var an = a * Math.PI / 4;
        x.beginPath();
        x.moveTo(cx + Math.cos(an) * w * 0.052, h * 0.902 + Math.sin(an) * h * 0.031);
        x.lineTo(cx + Math.cos(an) * w * 0.096, h * 0.902 + Math.sin(an) * h * 0.055);
        x.stroke();
      }
      x.fillStyle = '#8d939a';
      x.beginPath(); x.ellipse(cx, h * 0.902, w * 0.016, h * 0.010, 0, 0, 6.3); x.fill();
      // mudguard
      var mg = x.createLinearGradient(0, h * 0.80, 0, h * 0.86);
      mg.addColorStop(0, '#2b9c67'); mg.addColorStop(1, '#0f4f31');
      x.fillStyle = mg;
      x.beginPath(); x.ellipse(cx, h * 0.848, w * 0.109, h * 0.036, 0, Math.PI, 0); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.20)';
      x.beginPath(); x.ellipse(cx, h * 0.848, w * 0.104, h * 0.011, 0, Math.PI, 0); x.fill();
    }
    wheel(w * 0.183); wheel(w * 0.817);

    // ---- lower body shell ----
    var g = x.createLinearGradient(0, h * 0.545, 0, h * 0.945);
    g.addColorStop(0, '#4cc98c');
    g.addColorStop(0.30, '#2b9a66');
    g.addColorStop(0.68, '#146b45');
    g.addColorStop(1, '#08331e');
    x.fillStyle = g;
    rr(x, w * 0.102, h * 0.580, w * 0.796, h * 0.330, 14); x.fill();
    // rim light along the top edge
    x.fillStyle = 'rgba(190,255,220,0.34)';
    rr(x, w * 0.106, h * 0.583, w * 0.788, h * 0.012, 6); x.fill();
    // side falloff (rounded body)
    var sg = x.createLinearGradient(w * 0.10, 0, w * 0.90, 0);
    sg.addColorStop(0, 'rgba(0,0,0,0.34)');
    sg.addColorStop(0.18, 'rgba(0,0,0,0)');
    sg.addColorStop(0.55, 'rgba(255,255,255,0.07)');
    sg.addColorStop(0.85, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(0,0,0,0.34)');
    x.fillStyle = sg;
    rr(x, w * 0.102, h * 0.580, w * 0.796, h * 0.330, 14); x.fill();
    // panel seam + chrome strip
    x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(w * 0.145, h * 0.655); x.lineTo(w * 0.855, h * 0.655); x.stroke();
    x.fillStyle = 'rgba(226,232,226,0.75)';
    rr(x, w * 0.13, h * 0.838, w * 0.74, h * 0.010, 4); x.fill();
    // side vents
    x.fillStyle = 'rgba(0,0,0,0.34)';
    for (var v = 0; v < 4; v++) x.fillRect(w * (0.155 + v * 0.022), h * 0.665, w * 0.013, h * 0.045);
    for (var v2 = 0; v2 < 4; v2++) x.fillRect(w * (0.735 + v2 * 0.022), h * 0.665, w * 0.013, h * 0.045);

    // bumper + step
    x.fillStyle = '#dfe6e0';
    rr(x, w * 0.125, h * 0.868, w * 0.75, h * 0.030, 7); x.fill();
    x.fillStyle = 'rgba(0,0,0,0.20)';
    rr(x, w * 0.125, h * 0.888, w * 0.75, h * 0.012, 4); x.fill();
    x.fillStyle = '#1b1b22';
    rr(x, w * 0.30, h * 0.900, w * 0.40, h * 0.014, 4); x.fill();

    // ---- cabin opening ----
    x.fillStyle = '#08080e';
    rr(x, w * 0.180, h * 0.300, w * 0.640, h * 0.300, 8); x.fill();
    // interior glow from the cabin lamp
    var ig = x.createRadialGradient(w * 0.5, h * 0.36, 0, w * 0.5, h * 0.36, w * 0.42);
    ig.addColorStop(0, 'rgba(255,222,150,0.20)');
    ig.addColorStop(1, 'rgba(255,222,150,0)');
    x.fillStyle = ig;
    rr(x, w * 0.180, h * 0.300, w * 0.640, h * 0.300, 8); x.fill();
    // passengers
    x.fillStyle = '#2c2e3d';
    x.beginPath(); x.arc(w * 0.335, h * 0.425, w * 0.070, 0, 6.3); x.fill();
    x.beginPath(); x.arc(w * 0.645, h * 0.418, w * 0.066, 0, 6.3); x.fill();
    x.fillStyle = '#22232f';
    x.beginPath(); x.moveTo(w * 0.245, h * 0.585); x.lineTo(w * 0.255, h * 0.500);
    x.quadraticCurveTo(w * 0.335, h * 0.470, w * 0.415, h * 0.500);
    x.lineTo(w * 0.425, h * 0.585); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(w * 0.555, h * 0.585); x.lineTo(w * 0.563, h * 0.494);
    x.quadraticCurveTo(w * 0.645, h * 0.466, w * 0.727, h * 0.494);
    x.lineTo(w * 0.735, h * 0.585); x.closePath(); x.fill();
    // headrests + shoulder highlights
    x.fillStyle = 'rgba(150,170,205,0.14)';
    x.beginPath(); x.arc(w * 0.330, h * 0.408, w * 0.028, 0, 6.3); x.fill();
    x.beginPath(); x.arc(w * 0.640, h * 0.402, w * 0.026, 0, 6.3); x.fill();
    // hanging tassel
    x.strokeStyle = '#e8c25a'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(w * 0.5, h * 0.300); x.lineTo(w * 0.5, h * 0.365); x.stroke();
    x.fillStyle = '#e8c25a';
    x.beginPath(); x.arc(w * 0.5, h * 0.375, w * 0.019, 0, 6.3); x.fill();

    // window frame
    x.strokeStyle = '#d9dfd9'; x.lineWidth = 5;
    rr(x, w * 0.180, h * 0.300, w * 0.640, h * 0.300, 8); x.stroke();

    // ---- canopy roof ----
    var rg = x.createLinearGradient(0, h * 0.115, 0, h * 0.315);
    rg.addColorStop(0, '#57d69a');
    rg.addColorStop(0.55, '#2b9d68');
    rg.addColorStop(1, '#0d5232');
    x.fillStyle = rg;
    x.beginPath();
    x.moveTo(w * 0.068, h * 0.312); x.lineTo(w * 0.142, h * 0.128);
    x.lineTo(w * 0.858, h * 0.128); x.lineTo(w * 0.932, h * 0.312);
    x.closePath(); x.fill();
    // roof edge highlight + shadow
    x.strokeStyle = 'rgba(200,255,225,0.55)'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(w * 0.150, h * 0.140); x.lineTo(w * 0.850, h * 0.140); x.stroke();
    x.fillStyle = 'rgba(0,0,0,0.22)';
    x.beginPath();
    x.moveTo(w * 0.068, h * 0.312); x.lineTo(w * 0.932, h * 0.312);
    x.lineTo(w * 0.920, h * 0.328); x.lineTo(w * 0.080, h * 0.328);
    x.closePath(); x.fill();
    // white stripe with logo band
    x.fillStyle = '#eef7ef';
    x.beginPath();
    x.moveTo(w * 0.285, h * 0.176); x.lineTo(w * 0.715, h * 0.176);
    x.lineTo(w * 0.735, h * 0.222); x.lineTo(w * 0.265, h * 0.222);
    x.closePath(); x.fill();
    x.fillStyle = '#2f9a68';
    x.fillRect(w * 0.395, h * 0.192, w * 0.21, h * 0.007);
    x.fillStyle = 'rgba(20,80,52,0.85)';
    x.font = 'bold 13px Tahoma,Arial'; x.textAlign = 'center';
    x.fillText('ريان مصر', w * 0.5, h * 0.212);
    x.textAlign = 'left';

    // canopy frame posts
    var pg = x.createLinearGradient(0, 0, w * 0.06, 0);
    pg.addColorStop(0, '#9aa3a0'); pg.addColorStop(0.5, '#e6ebe6'); pg.addColorStop(1, '#8b9390');
    x.fillStyle = pg;
    x.fillRect(w * 0.152, h * 0.300, w * 0.030, h * 0.300);
    x.fillRect(w * 0.818, h * 0.300, w * 0.030, h * 0.300);

    // mirrors
    x.strokeStyle = '#8d9490'; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath(); x.moveTo(w * 0.118, h * 0.300); x.lineTo(w * 0.032, h * 0.240); x.stroke();
    x.beginPath(); x.moveTo(w * 0.882, h * 0.300); x.lineTo(w * 0.968, h * 0.240); x.stroke();
    x.fillStyle = '#2b2b33';
    x.beginPath(); x.ellipse(w * 0.028, h * 0.236, w * 0.026, w * 0.038, 0, 0, 6.3); x.fill();
    x.beginPath(); x.ellipse(w * 0.972, h * 0.236, w * 0.026, w * 0.038, 0, 0, 6.3); x.fill();
    x.fillStyle = 'rgba(200,220,255,0.30)';
    x.beginPath(); x.ellipse(w * 0.024, h * 0.230, w * 0.011, w * 0.016, 0, 0, 6.3); x.fill();
    x.beginPath(); x.ellipse(w * 0.976, h * 0.230, w * 0.011, w * 0.016, 0, 0, 6.3); x.fill();

    // ---- tail lights ----
    function tail(cx) {
      var tg = x.createLinearGradient(0, h * 0.690, 0, h * 0.760);
      tg.addColorStop(0, '#ff7a5e'); tg.addColorStop(0.4, '#e5342a'); tg.addColorStop(1, '#8a140d');
      x.fillStyle = tg;
      rr(x, cx, h * 0.690, w * 0.118, h * 0.062, 6); x.fill();
      x.fillStyle = 'rgba(255,210,190,0.65)';
      rr(x, cx + w * 0.006, h * 0.696, w * 0.106, h * 0.012, 3); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1.5;
      rr(x, cx, h * 0.690, w * 0.118, h * 0.062, 6); x.stroke();
    }
    tail(w * 0.180); tail(w * 0.702);

    // number plate
    x.fillStyle = '#f7f7ec';
    rr(x, w * 0.385, h * 0.780, w * 0.230, h * 0.052, 4); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1.5;
    rr(x, w * 0.385, h * 0.780, w * 0.230, h * 0.052, 4); x.stroke();
    x.fillStyle = '#151515'; x.font = 'bold 19px Tahoma,Arial'; x.textAlign = 'center';
    x.fillText('٤٨٢١', w * 0.5, h * 0.816);
    x.textAlign = 'left';

    // exhaust pipe
    var eg = x.createLinearGradient(w * 0.855, 0, w * 0.90, 0);
    eg.addColorStop(0, '#4d4d55'); eg.addColorStop(0.5, '#9aa0a6'); eg.addColorStop(1, '#3a3a42');
    x.fillStyle = eg;
    x.fillRect(w * 0.858, h * 0.798, w * 0.030, h * 0.082);
    x.fillStyle = 'rgba(0,0,0,0.55)';
    x.beginPath(); x.ellipse(w * 0.873, h * 0.880, w * 0.016, h * 0.006, 0, 0, 6.3); x.fill();

    // sticker on the back panel
    x.save();
    x.translate(w * 0.268, h * 0.735); x.rotate(-0.06);
    x.fillStyle = 'rgba(255,255,255,0.85)';
    rr(x, 0, 0, w * 0.09, h * 0.030, 3); x.fill();
    x.fillStyle = '#1a6b47'; x.font = 'bold 10px Tahoma,Arial';
    x.fillText('مصر', w * 0.014, h * 0.022);
    x.restore();
  });

  function carSprite(body, roof, w, h) {
    return mk(w, h, function (x) {
      x.fillStyle = 'rgba(0,0,0,0.28)';
      x.beginPath(); x.ellipse(w / 2, h * 0.96, w * 0.42, h * 0.04, 0, 0, 6.3); x.fill();
      wheels(x, w, h, h * 0.9, w * 0.075, 0.33);
      var g = x.createLinearGradient(0, h * 0.35, 0, h * 0.92);
      g.addColorStop(0, body); g.addColorStop(1, 'rgba(0,0,0,0.35)');
      x.fillStyle = g;
      rr(x, w * 0.1, h * 0.42, w * 0.8, h * 0.48, 8); x.fill();
      // cabin
      x.fillStyle = roof;
      x.beginPath();
      x.moveTo(w * 0.18, h * 0.44); x.lineTo(w * 0.26, h * 0.18);
      x.lineTo(w * 0.74, h * 0.18); x.lineTo(w * 0.82, h * 0.44);
      x.closePath(); x.fill();
      // rear window
      x.fillStyle = '#22303a';
      x.beginPath();
      x.moveTo(w * 0.24, h * 0.4); x.lineTo(w * 0.3, h * 0.22);
      x.lineTo(w * 0.7, h * 0.22); x.lineTo(w * 0.76, h * 0.4);
      x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.18)';
      x.beginPath();
      x.moveTo(w * 0.3, h * 0.38); x.lineTo(w * 0.35, h * 0.24);
      x.lineTo(w * 0.5, h * 0.24); x.lineTo(w * 0.44, h * 0.38);
      x.closePath(); x.fill();
      // lights
      x.fillStyle = '#e5342a';
      rr(x, w * 0.13, h * 0.55, w * 0.14, h * 0.075, 3); x.fill();
      rr(x, w * 0.73, h * 0.55, w * 0.14, h * 0.075, 3); x.fill();
      // plate
      x.fillStyle = '#eee'; rr(x, w * 0.41, h * 0.72, w * 0.18, h * 0.06, 2); x.fill();
    });
  }

  var CAR_COLORS = [['#d8d8dc', '#b8b8c0'], ['#2c3e50', '#1b2733'], ['#b03a2e', '#7d2419'],
                    ['#e8e8e8', '#cfcfcf'], ['#2e86c1', '#1f5f8b'], ['#7d7d84', '#5c5c63']];

  function microbus() {
    return mk(192, 240, function (x, w, h) {
      x.fillStyle = 'rgba(0,0,0,0.28)';
      x.beginPath(); x.ellipse(w / 2, h * 0.96, w * 0.44, h * 0.045, 0, 0, 6.3); x.fill();
      wheels(x, w, h, h * 0.9, w * 0.075, 0.34);
      x.fillStyle = '#f0f0ea'; rr(x, w * 0.06, h * 0.08, w * 0.88, h * 0.84, 7); x.fill();
      // stripes
      x.fillStyle = '#c0392b'; x.fillRect(w * 0.06, h * 0.5, w * 0.88, h * 0.07);
      x.fillStyle = '#1f6f8b'; x.fillRect(w * 0.06, h * 0.58, w * 0.88, h * 0.04);
      // windows
      x.fillStyle = '#243440';
      rr(x, w * 0.12, h * 0.16, w * 0.76, h * 0.26, 4); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.2)';
      rr(x, w * 0.16, h * 0.19, w * 0.28, h * 0.2, 3); x.fill();
      // lights + plate
      x.fillStyle = '#e5342a';
      rr(x, w * 0.09, h * 0.68, w * 0.13, h * 0.09, 3); x.fill();
      rr(x, w * 0.78, h * 0.68, w * 0.13, h * 0.09, 3); x.fill();
      x.fillStyle = '#eee'; rr(x, w * 0.4, h * 0.78, w * 0.2, h * 0.06, 2); x.fill();
    });
  }

  function truckSprite() {
    return mk(220, 300, function (x, w, h) {
      x.fillStyle = 'rgba(0,0,0,0.3)';
      x.beginPath(); x.ellipse(w / 2, h * 0.96, w * 0.44, h * 0.04, 0, 0, 6.3); x.fill();
      wheels(x, w, h, h * 0.9, w * 0.08, 0.33);
      // cargo box with painted pattern
      x.fillStyle = '#3f6b8a'; rr(x, w * 0.08, h * 0.08, w * 0.84, h * 0.78, 4); x.fill();
      x.strokeStyle = '#e8d9a0'; x.lineWidth = 3; x.strokeRect(w * 0.12, h * 0.12, w * 0.76, h * 0.68);
      x.fillStyle = '#e8d9a0'; x.font = 'bold 26px Tahoma,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('الله', w / 2, h * 0.3); x.fillText('أكبر', w / 2, h * 0.44);
      x.fillStyle = '#d9a441';
      x.beginPath(); x.arc(w * 0.5, h * 0.64, w * 0.12, 0, 6.3); x.fill();
      x.fillStyle = '#e5342a';
      rr(x, w * 0.1, h * 0.86, w * 0.14, h * 0.05, 2); x.fill();
      rr(x, w * 0.76, h * 0.86, w * 0.14, h * 0.05, 2); x.fill();
    });
  }

  function cartSprite() {
    return mk(220, 220, function (x, w, h) {
      x.fillStyle = 'rgba(0,0,0,0.28)';
      x.beginPath(); x.ellipse(w / 2, h * 0.95, w * 0.42, h * 0.045, 0, 0, 6.3); x.fill();
      // donkey
      x.fillStyle = '#8a6a4a';
      rr(x, w * 0.3, h * 0.42, w * 0.34, h * 0.3, 8); x.fill();
      x.beginPath(); x.ellipse(w * 0.66, h * 0.46, w * 0.08, h * 0.1, 0, 0, 6.3); x.fill();
      x.fillRect(w * 0.34, h * 0.7, w * 0.05, h * 0.22);
      x.fillRect(w * 0.55, h * 0.7, w * 0.05, h * 0.22);
      // cart + hay
      x.fillStyle = '#8d6e4b'; rr(x, w * 0.02, h * 0.55, w * 0.3, h * 0.28, 3); x.fill();
      x.fillStyle = '#d9b85c'; x.beginPath(); x.ellipse(w * 0.17, h * 0.52, w * 0.15, h * 0.1, 0, 0, 6.3); x.fill();
      x.fillStyle = '#1a1a22';
      x.beginPath(); x.arc(w * 0.1, h * 0.87, w * 0.07, 0, 6.3); x.fill();
    });
  }

  var TRAFFIC_ART = {
    car1: { img: carSprite('#d8d8dc', '#c4c4cc', 200, 232), worldW: 0.17 },
    car2: { img: carSprite('#2c3e50', '#1b2733', 200, 232), worldW: 0.17 },
    car3: { img: carSprite('#b03a2e', '#7d2419', 200, 232), worldW: 0.17 },
    car4: { img: carSprite('#2e86c1', '#1f5f8b', 200, 232), worldW: 0.17 },
    micro: { img: microbus(), worldW: 0.19 },
    truck: { img: truckSprite(), worldW: 0.24 },
    cart: { img: cartSprite(), worldW: 0.2 },
    tuk: { img: TUK, worldW: 0.12 }
  };

  // passenger waiting on the side of the road
  var PASSENGER = mk(100, 240, function (x, w, h) {
    x.fillStyle = 'rgba(0,0,0,0.25)';
    x.beginPath(); x.ellipse(w / 2, h * 0.96, w * 0.3, h * 0.03, 0, 0, 6.3); x.fill();
    x.fillStyle = pick(['#2e86c1', '#c0392b', '#7d3c98', '#1e8449']);
    x.fillRect(w * 0.34, h * 0.42, w * 0.32, h * 0.42);
    x.fillStyle = '#c9a07a';
    x.beginPath(); x.arc(w / 2, h * 0.32, w * 0.13, 0, 6.3); x.fill();
    x.fillStyle = '#1a1a22';
    x.fillRect(w * 0.38, h * 0.84, w * 0.1, h * 0.14);
    x.fillRect(w * 0.52, h * 0.84, w * 0.1, h * 0.14);
    // waving arm
    x.strokeStyle = '#c9a07a'; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath(); x.moveTo(w * 0.64, h * 0.48); x.lineTo(w * 0.85, h * 0.24); x.stroke();
  });

  var DEST = mk(160, 160, function (x, w, h) {
    x.strokeStyle = '#7cf0b4'; x.lineWidth = 5;
    x.beginPath(); x.arc(w / 2, h / 2, w * 0.36, 0, 6.3); x.stroke();
    x.fillStyle = 'rgba(124,240,180,0.28)';
    x.beginPath(); x.arc(w / 2, h / 2, w * 0.36, 0, 6.3); x.fill();
    x.fillStyle = '#7cf0b4';
    x.beginPath(); x.moveTo(w / 2, h * 0.28); x.lineTo(w * 0.64, h * 0.48);
    x.lineTo(w * 0.36, h * 0.48); x.closePath(); x.fill();
  });

  var BUBBLE = mk(192, 152, function (x, w, h) {
    x.fillStyle = 'rgba(0,0,0,0.18)';
    rr(x, 4, 6, w - 8, h * 0.62, 12); x.fill();
    x.fillStyle = '#ffe57a';
    rr(x, 0, 0, w, h * 0.62, 12); x.fill();
    x.beginPath();
    x.moveTo(w * 0.42, h * 0.6); x.lineTo(w * 0.58, h * 0.6); x.lineTo(w * 0.5, h * 0.78);
    x.closePath(); x.fill();
    x.fillStyle = '#5a3b00';
    x.font = 'bold 52px Tahoma,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('زبون', w / 2, h * 0.31);
  });

  // ---------------- track ----------------
  var segments = [];
  var trackLength = 0;

  function lastY() { return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y; }

  function addSegment(curve, y) {
    var n = segments.length;
    segments.push({
      index: n,
      p1: { world: { y: lastY(), z: n * CFG.segmentLength }, camera: {}, screen: {} },
      p2: { world: { y: y, z: (n + 1) * CFG.segmentLength }, camera: {}, screen: {} },
      curve: curve,
      sprites: [],
      cars: [],
      color: Math.floor(n / CFG.rumbleLength) % 2 ? COLORS.DARK : COLORS.LIGHT,
      fog: 1, clip: 0, looped: false
    });
  }

  function addRoad(enter, hold, leave, curve, y) {
    var startY = lastY();
    var endY = startY + (y || 0) * CFG.segmentLength;
    var total = enter + hold + leave, n;
    for (n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  function addStraight(n) { addRoad(n || 40, n || 40, n || 40, 0, 0); }
  function addCurve(n, curve, y) { addRoad(n || 40, n || 40, n || 40, curve || 2, y || 0); }
  function addHill(n, y) { addRoad(n || 40, n || 40, n || 40, 0, y || 20); }

  function addScenery() {
    for (var i = 6; i < segments.length; i++) {
      var s = segments[i];
      var side = (i % 2 === 0) ? -1 : 1;
      if (i % 9 === 0) {
        var b = pick(BUILDINGS);
        s.sprites.push({ img: b.img, night: b.night, worldW: b.worldW * 1.15, offset: side * rnd(2.35, 3.3) });
      }
      if (i % 11 === 4) s.sprites.push({ img: PARKED, worldW: 0.3, offset: side * rnd(1.14, 1.26) });
      if (i % 29 === 7) s.sprites.push({ img: STALL, worldW: 0.34, offset: side * rnd(1.2, 1.45) });
      if (i % 41 === 12) s.sprites.push({ img: LIGHTS, worldW: 0.12, offset: side * rnd(1.12, 1.2) });
      if (i % 53 === 20) s.sprites.push({ img: BIN, worldW: 0.1, offset: side * rnd(1.1, 1.18) });
      if (i % 13 === 5) s.sprites.push({ img: PALM, worldW: 0.22, offset: (i % 26 === 5 ? -1 : 1) * rnd(1.4, 1.75) });
      if (i % 17 === 8) s.sprites.push({ img: LAMP, worldW: 0.12, offset: (i % 34 === 8 ? -1 : 1) * 1.03 });
      if (i % 23 === 11) s.sprites.push({ img: KIOSK, worldW: 0.3, offset: side * rnd(1.45, 1.8) });
      if (i % 31 === 17) s.sprites.push({ img: BILLBOARD, worldW: 0.55, offset: (i % 62 === 17 ? -1 : 1) * rnd(1.9, 2.4) });
      if (i % 37 === 3) s.sprites.push({ img: MINARET, worldW: 0.62, offset: (i % 74 === 3 ? -1 : 1) * rnd(3.1, 3.9) });
    }
  }

  function buildTrack() {
    segments = [];
    addStraight(50);
    addCurve(50, 2, 0);
    addHill(50, 18);
    addCurve(50, -3, -10);
    addStraight(60);
    addCurve(40, 4, 0);
    addHill(40, -14);
    addCurve(50, -2, 6);
    addStraight(50);
    addCurve(40, 3, -8);
    addCurve(40, -4, 8);
    addStraight(60);
    addHill(40, 12);
    addCurve(50, 2, 0);
    addStraight(50);
    // level out at the seam so the loop has no jump
    var n = segments.length;
    var tail = 60;
    var y0 = lastY();
    for (var i = 0; i < tail; i++) addSegment(0, easeInOut(y0, 0, i / tail));
    while (segments.length % CFG.rumbleLength !== 0) addSegment(0, 0);
    trackLength = segments.length * CFG.segmentLength;
    addScenery();
  }

  function findSegment(z) {
    return segments[Math.floor(z / CFG.segmentLength) % segments.length];
  }

  // ---------------- state ----------------
  var W = 0, H = 0, cameraDepth = 1, playerZ = 0;
  var position = 0, playerX = 0, speed = 0, distanceM = 0, distUnits = 0;
  function relZ(z) {
    var r = z - position;
    if (r > trackLength / 2) r -= trackLength;
    if (r < -trackLength / 2) r += trackLength;
    return r;
  }
  var state = 'menu';   // menu | play | pause | over

  // ---------------- game shell ----------------
  var SCREENS = ['start', 'levels', 'settings', 'pause', 'over'];
  function show(id) {
    for (var i = 0; i < SCREENS.length; i++) {
      var el = document.getElementById(SCREENS[i]);
      if (el) el.classList.toggle('on', SCREENS[i] === id);
    }
  }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('rm_' + k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('rm_' + k, v); } catch (e) {} }
  };
  var LVLS = [
    { name: 'نهار', time: 'شوارع البلد' },
    { name: 'مغرب', time: 'وقت الغروب' },
    { name: 'ليل', time: 'وسط البلد' },
    { name: 'ذروة', time: 'زحمة نهار' },
    { name: 'سوق', time: 'مغرب مزنوق' },
    { name: 'صحراوي', time: 'ليل طويل' }
  ];
  var selLevel = Math.max(1, Math.min(LVLS.length, parseInt(store.get('lvl', '1'), 10) || 1));
  var unlocked = Math.max(1, Math.min(LVLS.length, parseInt(store.get('unlocked', '1'), 10) || 1));
  var gfxHigh = store.get('gfx', '1') === '1';
  var vibOn = store.get('vib', '1') === '1';
  var sndOn = store.get('snd', '1') === '1';
  var muted = !sndOn;
  var money = 0, score = 0, stars = 0, faresDone = 0, level = 1;
  var damage = 0, shakeT = 0, flashT = 0, bounce = 0, invuln = 0;
  var traffic = [], fares = [], particles = [];
  var braking = false, steer = 0, hornT = 0, smokeT = 0, dustT = 0;
  var best = 0;
  try { best = parseInt(localStorage.getItem('tuktuk_best') || '0', 10) || 0; } catch (e) { best = 0; }

  var cv = document.getElementById('cv');
  var ctx = cv.getContext('2d', { alpha: false });

  // ---------------- audio ----------------
  var AC = null, engine = null, engineGain = null, masterGain = null, muted = false;
  function audioInit() {
    if (AC) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = AC.createGain(); masterGain.gain.value = 0.5; masterGain.connect(AC.destination);
      engine = AC.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 55;
      var lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 6;
      engineGain = AC.createGain(); engineGain.gain.value = 0;
      engine.connect(lp); lp.connect(engineGain); engineGain.connect(masterGain);
      engine.start();
    } catch (e) { AC = null; }
  }
  function engineUpdate() {
    if (!AC || !engine) return;
    var p = clamp(speed / CFG.maxSpeed, 0, 1);
    engine.frequency.setTargetAtTime(45 + p * 95, AC.currentTime, 0.08);
    engineGain.gain.setTargetAtTime(state === 'play' ? 0.05 + p * 0.09 : 0.0, AC.currentTime, 0.15);
  }
  function blip(freq, dur, type, vol) {
    if (!AC) return;
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square'; o.frequency.value = freq;
    g.gain.value = vol || 0.12;
    o.connect(g); g.connect(masterGain);
    var t = AC.currentTime;
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function horn() {
    if (!AC) return;
    blip(420, 0.16, 'square', 0.1);
    setTimeout(function () { blip(330, 0.18, 'square', 0.09); }, 90);
  }
  function crash() {
    if (!AC) return;
    var b = AC.createBuffer(1, AC.sampleRate * 0.25, AC.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    var s = AC.createBufferSource(); s.buffer = b;
    var g = AC.createGain(); g.gain.value = 0.28;
    s.connect(g); g.connect(masterGain); s.start();
  }

  // ---------------- game logic ----------------
  var TRAFFIC_KINDS = [
    { k: 'car1', w: 34, minS: 5200, maxS: 8200 },
    { k: 'car2', w: 18, minS: 5000, maxS: 8000 },
    { k: 'car3', w: 12, minS: 4800, maxS: 7600 },
    { k: 'car4', w: 10, minS: 5000, maxS: 7800 },
    { k: 'micro', w: 12, minS: 3600, maxS: 5600 },
    { k: 'truck', w: 8, minS: 2600, maxS: 4200 },
    { k: 'cart', w: 5, minS: 900, maxS: 1600 },
    { k: 'tuk', w: 10, minS: 2400, maxS: 3800 }
  ];

  function pickKind() {
    var total = 0, i;
    for (i = 0; i < TRAFFIC_KINDS.length; i++) total += TRAFFIC_KINDS[i].w;
    var r = Math.random() * total;
    for (i = 0; i < TRAFFIC_KINDS.length; i++) { r -= TRAFFIC_KINDS[i].w; if (r <= 0) return TRAFFIC_KINDS[i]; }
    return TRAFFIC_KINDS[0];
  }

  function spawnTraffic(n) {
    for (var i = 0; i < n; i++) {
      var kind = pickKind();
      var art = TRAFFIC_ART[kind.k];
      traffic.push({
        z: rnd(600, trackLength - 600),
        offset: pick([-0.66, -0.33, 0, 0.33, 0.66]),
        speed: rnd(kind.minS, kind.maxS),
        img: art.img,
        worldW: art.worldW,
        cool: 0
      });
    }
  }

  function spawnFare() {
    var side = Math.random() < 0.5 ? -1 : 1;
    fares.push({
      z: (position + rnd(20000, 34000)) % trackLength,
      offset: side * 0.97,
      state: 'wait',
      judged: false,
      value: rndi(12, 38),
      destZ: 0
    });
  }

  function reset() {
    buildTrack();
    position = 0; playerX = 0; speed = 0; distanceM = 0; distUnits = 0;
    money = 0; score = 0; stars = 0; faresDone = 0;
    damage = 0; shakeT = 0; flashT = 0; bounce = 0; invuln = 0;
    traffic = []; fares = []; particles = [];
    spawnTraffic(70 + level * 8);
    spawnFare();
    spawnFare();
    pal = PALETTES[0];
    rebuildTheme();
  }

  var pal = PALETTES[0];

  function toast(txt, color) {
    var el = document.getElementById('toast');
    el.textContent = txt;
    el.style.color = color || '#ffe57a';
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 1200);
  }

  function levelUp() {
    level++;
    pal = PALETTES[(level - 1) % PALETTES.length];
    rebuildTheme();
    spawnTraffic(5);
    document.getElementById('lvlV').textContent = level;
    toast('مستوى ' + level, '#8ef0c0');
    blip(660, 0.1, 'square', 0.1);
    setTimeout(function () { blip(880, 0.14, 'square', 0.1); }, 110);
  }

  function hit(car) {
    if (window.__god) return;
    if (car.cool > 0) return;
    car.cool = 1.2;
    car.z = (car.z + 700) % trackLength;
    speed = Math.max(900, speed * 0.45);
    damage++; invuln = 1.1;
    shakeT = 0.45; flashT = 0.22;
    crash();
    if (vibOn && navigator.vibrate) { try { navigator.vibrate(45); } catch (e) {} }
    score = Math.max(0, score - 40);
    for (var i = 0; i < 14; i++) {
      particles.push({
        x: W / 2 + rnd(-40, 40), y: H * 0.78 + rnd(-20, 20),
        vx: rnd(-160, 160), vy: rnd(-220, -40), life: rnd(0.3, 0.7), t: 0,
        c: pick(['#ffd75e', '#ff8a3d', '#fff'])
      });
    }
    if (damage >= 10) endGame('التوك توك خرب — محتاج ورشة');
  }

  function endGame(why) {
    state = 'over';
    document.getElementById('oScore').textContent = Math.floor(score);
    document.getElementById('oMoney').textContent = Math.floor(money);
    document.getElementById('oFares').textContent = faresDone;
    document.getElementById('oWhy').textContent = why || '';
    if (Math.floor(score) > best) {
      best = Math.floor(score);
      try { localStorage.setItem('tuktuk_best', String(best)); } catch (e) {}
      document.getElementById('oBest').textContent = 'أحسن نتيجة ليك: ' + best;
    } else {
      document.getElementById('oBest').textContent = 'أحسن نتيجة: ' + best;
    }
    document.getElementById('oDist').textContent = Math.floor(distanceM);
    var um = document.getElementById('unlockMsg');
    um.textContent = '';
    if (selLevel >= unlocked && selLevel < LVLS.length) {
      unlocked = selLevel + 1;
      store.set('unlocked', unlocked);
      um.textContent = 'فتحت المستوى ' + unlocked + ' — ' + LVLS[unlocked - 1].name;
    }
    buildLevels();
    show('over');
    document.getElementById('ctrl').classList.remove('on');
    document.getElementById('hud').classList.remove('on');
    if (vibOn && navigator.vibrate) { try { navigator.vibrate([30, 60, 30]); } catch (e) {} }
  }

  function update(dt) {
    if (state === 'pause') { engineUpdate(); return; }
    if (state === 'over') {
      speed *= Math.pow(0.25, dt);
      engineUpdate();
      return;
    }
    if (state === 'menu') {
      speed = 5200;
      position += speed * dt;
      for (var mi = 0; mi < traffic.length; mi++) traffic[mi].z = (traffic[mi].z + traffic[mi].speed * dt) % trackLength;
      playerX = Math.sin(performance.now() / 2800) * 0.42;
      bounce += dt * 13;
      cloudT += dt * 3;
      skyOffset = (skyOffset + findSegment(position % trackLength).curve * dt * 0.02) % 1;
      engineUpdate();
      return;
    }
    var speedPct = speed / CFG.maxSpeed;
    var seg = findSegment(position);

    // longitudinal
    if (braking) {
      speed -= CFG.brakeDecel * dt;
      if (speed < 0) speed = 0;
    } else {
      var target = CFG.maxSpeed * (1 - damage * 0.02);
      speed += CFG.accel * dt;
      if (speed > target) speed = target;
    }

    // steering + centrifugal
    playerX += steer * 1.95 * dt * (0.45 + 0.55 * speedPct);
    playerX -= speedPct * seg.curve * 0.20 * dt;
    playerX = clamp(playerX, -1.35, 1.35);

    var offRoad = Math.abs(playerX) > 1;
    if (offRoad) {
      if (speed > CFG.offRoadLimit) speed -= CFG.offRoadDecel * dt;
      shakeT = Math.max(shakeT, 0.1);
      if (Math.random() < 0.5) {
        particles.push({
          x: W / 2 + rnd(-30, 30), y: H * 0.82, vx: rnd(-90, 90), vy: rnd(-140, -30),
          life: rnd(0.25, 0.5), t: 0, c: 'rgba(205,175,120,0.9)'
        });
      }
    }

    skyOffset = (skyOffset + seg.curve * speedPct * dt * 0.02) % 1;
    var prev = position;
    position = (position + speed * dt) % trackLength;
    distUnits += speed * dt;
    distanceM = distUnits / 360;
    score += (speed * dt) / 360;

    // level
    var wantLevel = 1 + Math.floor(distanceM / 600);
    if (wantLevel > level) levelUp();

    // traffic
    for (var i = 0; i < traffic.length; i++) {
      var c = traffic[i];
      if (c.cool > 0) c.cool -= dt;
      c.z = (c.z + c.speed * dt) % trackLength;
      if (c.cool > 0 || invuln > 0) continue;
      var rel = c.z - (position % trackLength);
      if (rel > trackLength / 2) rel -= trackLength;
      if (rel < -trackLength / 2) rel += trackLength;
      if (rel > -260 && rel < 130 && Math.abs(c.offset - playerX) < 0.30) hit(c);
    }

    // fares
    for (var j = fares.length - 1; j >= 0; j--) {
      var f = fares[j];
      var fr = relZ(f.z);
      if (f.state === 'wait' && !f.judged && fr < 0 && fr > -900) {
        f.judged = true;
        if (Math.abs(playerX - f.offset) < 0.36 && speed < 6800) {
          f.state = 'carry';
          f.destZ = (position + rnd(16000, 28000)) % trackLength;
          toast('الزبون ركب! وصّله', '#8ef0c0');
          blip(760, 0.12, 'sine', 0.14);
          document.getElementById('objective').classList.remove('hide');
          document.getElementById('objective').textContent = 'وصّل الزبون — خد الأجرة ' + f.value + ' ج';
        } else {
          fares.splice(j, 1);
          toast('فات الزبون', '#ff9a9a');
          setTimeout(spawnFare, 900);
        }
        continue;
      }
      var dr = relZ(f.destZ);
      if (f.state === 'carry' && dr < 0 && dr > -900) {
        if (Math.abs(playerX - f.offset) < 0.55) {
          var tip = speed < 7000 ? rndi(3, 9) : 0;
          money += f.value + tip;
          score += 140 + f.value * 2;
          stars++; faresDone++;
          toast('+' + (f.value + tip) + ' ج' + (tip ? ' (بقشيش)' : ''), '#ffe57a');
          blip(880, 0.1, 'sine', 0.15);
          setTimeout(function () { blip(1180, 0.12, 'sine', 0.13); }, 100);
          document.getElementById('objective').classList.add('hide');
          fares.splice(j, 1);
          setTimeout(spawnFare, 1400);
        } else {
          f.destZ = (f.destZ + 2200) % trackLength; // second chance
        }
      }
    }
    while (fares.filter(function (f) { return f.state === 'wait' && !f.judged; }).length < 2) spawnFare();

    // particles
    for (var k = particles.length - 1; k >= 0; k--) {
      var p = particles[k];
      p.t += dt;
      if (p.t > p.life) { particles.splice(k, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt;
    }

    // exhaust smoke, wheel dust, off-road sand
    if (state === 'play') {
      var pw2 = Math.min(W * 0.32, H * 0.42);
      var ph2 = pw2 * (TUK.height / TUK.width);
      var bot2 = H * 0.915;
      if (particles.length < 95) {
        smokeT += dt;
        if (smokeT > 0.075 && speed > 400) {
          smokeT = 0;
          particles.push({
            x: W / 2 + pw2 * 0.37 + rnd(-3, 3), y: bot2 - ph2 * 0.16,
            vx: rnd(-16, 26), vy: rnd(-46, -14), life: rnd(0.45, 0.85), t: 0,
            c: pal.night ? 'rgba(126,138,168,0.30)' : 'rgba(206,204,198,0.34)',
            r0: 4, grow: 16, a0: 0.55, spr: pal.night ? SMOKE_N : SMOKE
          });
        }
        if (Math.abs(playerX) > 1 && speed > 1200) {
          dustT += dt;
          if (dustT > 0.045) {
            dustT = 0;
            particles.push({
              x: W / 2 + rnd(-pw2 * 0.55, pw2 * 0.55), y: bot2 - rnd(0, 8),
              vx: rnd(-52, 52), vy: rnd(-105, -35), life: rnd(0.35, 0.75), t: 0,
              c: pal.night ? 'rgba(120,110,96,0.42)' : 'rgba(220,192,138,0.62)',
              r0: 3, grow: 14, a0: 0.75, spr: pal.night ? SAND_N : SAND
            });
          }
        }
        if (speed > CFG.maxSpeed * 0.8 && Math.random() < 0.4) {
          particles.push({
            x: W / 2 + (Math.random() < 0.5 ? -1 : 1) * rnd(pw2 * 0.4, pw2 * 0.8), y: bot2 - rnd(4, ph2 * 0.35),
            vx: (Math.random() < 0.5 ? -1 : 1) * rnd(60, 160), vy: rnd(-40, 10),
            life: rnd(0.25, 0.5), t: 0, c: 'rgba(255,255,255,0.30)', r0: 2, grow: 7, a0: 0.35, spr: SPARK
          });
        }
      }
    }

    if (invuln > 0) invuln -= dt;
    if (shakeT > 0) shakeT -= dt;
    if (flashT > 0) flashT -= dt;
    if (hornT > 0) hornT -= dt;
    bounce += dt * (6 + speedPct * 16);
    cloudT += dt * (2 + speedPct * 6);
    engineUpdate();
    hudUpdate();
  }

  var hudAcc = 0;
  function hudUpdate() {
    document.getElementById('moneyV').textContent = Math.floor(money);
    document.getElementById('scoreV').textContent = Math.floor(score);
    document.getElementById('distV').textContent = Math.floor(distanceM);
    document.getElementById('starsV').textContent = stars;
    document.getElementById('spdVal').textContent = Math.round(speed / 100);
    var ring = document.getElementById('speedo');
    if (ring) ring.style.setProperty('--p', Math.round(clamp(speed / CFG.maxSpeed, 0, 1) * 270) + 'deg');
    var fill = document.getElementById('dmgFill');
    var hp = clamp(1 - damage / 10, 0, 1);
    fill.style.width = (hp * 100) + '%';
    fill.style.background = hp > 0.6 ? 'linear-gradient(90deg,#3ee08a,#8ef0c0)'
      : hp > 0.3 ? 'linear-gradient(90deg,#ffb62e,#ffe57a)' : 'linear-gradient(90deg,#e5342a,#ff7a5e)';
  }

  // ---------------- input ----------------
  function bindHold(el, on, off) {
    var active = false;
    function start(e) { e.preventDefault(); if (active) return; active = true; el.classList.add('act'); on(); }
    function end(e) { if (!active) return; active = false; el.classList.remove('act'); if (off) off(); }
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end, { passive: false });
    el.addEventListener('mousedown', start);
    el.addEventListener('mouseup', end);
    el.addEventListener('mouseleave', end);
  }

  bindHold(document.getElementById('bLeft'), function () { steer = -1; }, function () { if (steer === -1) steer = 0; });
  bindHold(document.getElementById('bRight'), function () { steer = 1; }, function () { if (steer === 1) steer = 0; });
  bindHold(document.getElementById('bBrake'), function () { braking = true; }, function () { braking = false; });
  bindHold(document.getElementById('bHorn'), function () { horn(); }, null);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a') steer = -1;
    if (e.key === 'ArrowRight' || e.key === 'd') steer = 1;
    if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 's') { braking = true; e.preventDefault(); }
    if (e.key === 'h') horn();
  });
  document.addEventListener('keyup', function (e) {
    if ((e.key === 'ArrowLeft' || e.key === 'a') && steer === -1) steer = 0;
    if ((e.key === 'ArrowRight' || e.key === 'd') && steer === 1) steer = 0;
    if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 's') braking = false;
  });

  // ---------------- rendering ----------------
  var SKY = null, SKY_FAR = null;
  var G = {};
  var COL_L = null, COL_D = null;

  // ---------------- lighting model ----------------
  var SHADOW = mk(128, 72, function (x, w, h) {
    var g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, 'rgba(0,0,0,0.66)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.30)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  function halo(c) {
    return mk(128, 128, function (x, w, h) {
      var g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(' + c + ',0.95)');
      g.addColorStop(0.22, 'rgba(' + c + ',0.40)');
      g.addColorStop(0.55, 'rgba(' + c + ',0.11)');
      g.addColorStop(1, 'rgba(' + c + ',0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  }
  var HALO_WARM = halo('255,214,132');
  var HALO_COOL = halo('168,204,255');
  var HALO_RED = halo('255,74,52');
  var HALO_GOLD = halo('255,176,58');
  var HALO_GREEN = halo('86,230,140');
  var HALO_WHITE = halo('255,255,255');
  function soft(c) {
    return mk(64, 64, function (x, w, h) {
      var g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(' + c + ',0.85)');
      g.addColorStop(0.45, 'rgba(' + c + ',0.42)');
      g.addColorStop(1, 'rgba(' + c + ',0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  }
  var SMOKE = soft('208,206,200');
  var SMOKE_N = soft('126,138,168');
  var SAND = soft('224,196,142');
  var SAND_N = soft('130,118,100');
  var SPARK = soft('255,210,140');
  // per-palette light character: sun side, shadow strength, halo power, wet reflection
  var LIGHT = [
    { side: 1, shadow: 0.30, halo: 0.30, wet: 0.05, grade: 0.12 },
    { side: 1, shadow: 0.40, halo: 0.62, wet: 0.13, grade: 0.20 },
    { side: -1, shadow: 0.14, halo: 1.00, wet: 0.12, grade: 0.24 }
  ];
  var LT = LIGHT[0];
  var lowFX = false;

  function rebuildTheme() {
    COL_L = { road: pal.road, grass: pal.grass, rumble: pal.rumbleA, lane: pal.lane, kerb: pal.kerb };
    COL_D = { road: pal.road2, grass: pal.grass2, rumble: pal.rumbleB, lane: null, kerb: pal.kerb2 };
    var g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    g.addColorStop(0, pal.skyTop); g.addColorStop(0.55, pal.skyMid); g.addColorStop(1, pal.skyLow);
    G.sky = g;
    var sx = W * 0.72, sy = H * 0.2, sr = W * 0.075;
    var gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 3.4);
    gg.addColorStop(0, pal.sunGlow); gg.addColorStop(1, 'rgba(0,0,0,0)');
    G.sun = gg;
    var hz = ctx.createLinearGradient(0, H * 0.42, 0, H * 0.62);
    hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(1, pal.haze);
    G.haze = hz;
    var vg = ctx.createRadialGradient(W / 2, H * 0.52, H * 0.3, W / 2, H * 0.52, H * 0.9);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
    G.vig = vg;
    var li = PALETTES.indexOf(pal);
    LT = LIGHT[li < 0 ? 0 : li];
  }

  function skyStrip(minH, maxH, color, minaretP, tanks) {
    return mk(1024, 200, function (x, w, h) {
      var i = 0;
      while (i < w) {
        var bw = 26 + Math.random() * 46;
        var bh = minH + Math.random() * (maxH - minH);
        x.fillStyle = color;
        x.fillRect(i, h - bh, bw, bh);
        if (Math.random() < minaretP) {
          x.fillStyle = color;
          x.fillRect(i + bw * 0.4, h - bh - 34, bw * 0.16, 34);
          x.beginPath();
          x.moveTo(i + bw * 0.48, h - bh - 48);
          x.lineTo(i + bw * 0.62, h - bh - 34);
          x.lineTo(i + bw * 0.34, h - bh - 34);
          x.closePath(); x.fill();
        }
        if (Math.random() < tanks) {
          x.fillStyle = color;
          x.beginPath(); x.arc(i + bw * 0.5, h - bh - 6, 6, 0, 6.3); x.fill();
        }
        i += bw + 4 + Math.random() * 14;
      }
    });
  }

  function buildSky() {
    SKY_FAR = skyStrip(14, 62, 'rgba(52,58,88,0.38)', 0.22, 0.12);
    SKY = mk(1024, 200, function (x, w, h) {
      // distant city skyline
      var i = 0;
      while (i < w) {
        var bw = 26 + Math.random() * 46;
        var bh = 30 + Math.random() * 90;
        x.fillStyle = 'rgba(30,34,52,0.55)';
        x.fillRect(i, h - bh, bw, bh);
        if (Math.random() < 0.3) { // minaret
          x.fillStyle = 'rgba(30,34,52,0.55)';
          x.fillRect(i + bw * 0.4, h - bh - 34, bw * 0.16, 34);
          x.beginPath();
          x.moveTo(i + bw * 0.48, h - bh - 48);
          x.lineTo(i + bw * 0.62, h - bh - 34);
          x.lineTo(i + bw * 0.34, h - bh - 34);
          x.closePath(); x.fill();
        }
        if (Math.random() < 0.18) { // water tank / dish
          x.fillStyle = 'rgba(30,34,52,0.5)';
          x.beginPath(); x.arc(i + bw * 0.5, h - bh - 6, 6, 0, 6.3); x.fill();
        }
        i += bw + 4 + Math.random() * 14;
      }
    });
  }

  function resize() {
    var el = document.getElementById('app');
    var vw = window.innerWidth, vh = window.innerHeight;
    var maxAspect = 0.66;
    var sw = vw, sh = vh;
    if (vw / vh > maxAspect) { sw = Math.round(vh * maxAspect); sh = vh; }
    el.style.width = sw + 'px';
    el.style.height = sh + 'px';
    var cw = sw, ch = sh;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var iw = Math.min(CFG.maxW, Math.round(cw * dpr));
    var scale = iw / cw;
    var ih = Math.round(ch * scale);
    cv.width = iw; cv.height = ih;
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    W = iw; H = ih;
    var aspect = W / H;
    var fov = aspect > 0.72 ? Math.min(142, 100 + (aspect - 0.72) * 62) : 100;
    cameraDepth = 1 / Math.tan((fov / 2) * Math.PI / 180);
    playerZ = CFG.cameraHeight * cameraDepth;
    buildSky();
    rebuildTheme();
  }

  function project(p, cameraX, cameraY, cameraZ) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = (p.world.y || 0) - cameraY;
    p.camera.z = (p.world.z || 0) - cameraZ;
    p.screen.scale = cameraDepth / p.camera.z;
    p.screen.x = Math.round((W / 2) + (p.screen.scale * p.camera.x * W / 2));
    p.screen.y = Math.round((H / 2) - (p.screen.scale * p.camera.y * H / 2));
    p.screen.w = Math.round(p.screen.scale * CFG.roadWidth * W / 2);
  }

  function poly(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath(); ctx.fill();
  }

  function segColors(seg) {
    return seg.color === COLORS.LIGHT ? COL_L : COL_D;
  }

  function renderSegment(x1, y1, w1, x2, y2, w2, fog, col, n, segNo) {
    var r1 = w1 / Math.max(10, 3 * CFG.lanes), r2 = w2 / Math.max(10, 3 * CFG.lanes);
    var l1 = w1 / Math.max(32, 8 * CFG.lanes), l2 = w2 / Math.max(32, 8 * CFG.lanes);

    // sand
    ctx.fillStyle = col.grass;
    ctx.fillRect(0, y2, W, y1 - y2 + 1);
    // rumble strips
    poly(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, col.rumble);
    poly(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, col.rumble);
    // kerb / sidewalk edge
    if (n < 58) {
      var k1 = w1 * 0.14, k2 = w2 * 0.14;
      poly(x1 - w1 - r1 - k1, y1, x1 - w1 - r1, y1, x2 - w2 - r2, y2, x2 - w2 - r2 - k2, y2, col.kerb);
      poly(x1 + w1 + r1, y1, x1 + w1 + r1 + k1, y1, x2 + w2 + r2 + k2, y2, x2 + w2 + r2, y2, col.kerb);
    }
    // asphalt
    poly(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, col.road);
    // sun sheen down the middle of the tarmac
    if (LT.wet > 0.01 && n < 40) {
      ctx.globalAlpha = LT.wet * (1 - n / 40);
      poly(x1 - w1 * 0.42, y1, x1 + w1 * 0.30, y1, x2 + w2 * 0.24, y2, x2 - w2 * 0.36, y2, '#d8e6ff');
      ctx.globalAlpha = LT.wet * 0.30 * (1 - n / 40);
      poly(x1 - w1 * 0.14, y1, x1 + w1 * 0.06, y1, x2 + w2 * 0.05, y2, x2 - w2 * 0.12, y2, '#ffffff');
      ctx.globalAlpha = 1;
    }
    // worn asphalt patches
    if (n < 40 && ((segNo % 29) < 3)) {
      ctx.globalAlpha = 0.22;
      poly(x1 - w1 * 0.55, y1, x1 + w1 * 0.2, y1, x2 + w2 * 0.2, y2, x2 - w2 * 0.55, y2, '#20202a');
      ctx.globalAlpha = 1;
    }

    // lane dashes
    if (col.lane && n < 60) {
      var lw1 = (w1 * 2) / CFG.lanes, lw2 = (w2 * 2) / CFG.lanes;
      var lx1 = x1 - w1 + lw1, lx2 = x2 - w2 + lw2;
      for (var lane = 1; lane < CFG.lanes; lane++) {
        poly(lx1 - l1 / 2, y1, lx1 + l1 / 2, y1, lx2 + l2 / 2, y2, lx2 - l2 / 2, y2, col.lane);
        lx1 += lw1; lx2 += lw2;
      }
    }

    // fog toward the horizon
    if (fog < 0.96) {
      ctx.globalAlpha = 1 - fog;
      ctx.fillStyle = pal.haze;
      ctx.fillRect(0, y2, W, y1 - y2 + 1);
      ctx.globalAlpha = 1;
    }
  }

  var STARS = null;
  function buildStars() {
    STARS = [];
    for (var i = 0; i < 90; i++) {
      STARS.push({ x: Math.random(), y: Math.random() * 0.42, r: 0.4 + Math.random() * 1.1, p: Math.random() * 6.3 });
    }
  }
  function drawStars() {
    if (!STARS) buildStars();
    for (var i = 0; i < STARS.length; i++) {
      var st2 = STARS[i];
      var tw = 0.45 + 0.55 * Math.sin(cloudT * 0.7 + st2.p);
      ctx.globalAlpha = tw * 0.85;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(st2.x * W, st2.y * H, st2.r, 0, 6.3);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSky() {
    ctx.fillStyle = G.sky;
    ctx.fillRect(0, 0, W, H * 0.62);
    if (pal.night) drawStars();

    // sun / moon
    var sx = W * 0.72, sy = H * 0.2, sr = W * 0.075;
    ctx.fillStyle = G.sun;
    ctx.fillRect(sx - sr * 3.4, sy - sr * 3.4, sr * 6.8, sr * 6.8);
    // god rays
    ctx.globalCompositeOperation = 'lighter';
    for (var ri = 0; ri < 11; ri++) {
      var ang = -0.5 + ri * 0.24;
      ctx.globalAlpha = pal.night ? 0.02 : 0.045;
      ctx.fillStyle = pal.sunGlow;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * W * 1.3, sy + Math.sin(ang) * W * 1.3);
      ctx.lineTo(sx + Math.cos(ang + 0.11) * W * 1.3, sy + Math.sin(ang + 0.11) * W * 1.3);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.3); ctx.fill();

    // birds drifting over the rooftops
    if (!pal.night) {
      ctx.strokeStyle = 'rgba(46,44,64,0.40)';
      ctx.lineWidth = Math.max(1.5, W * 0.004);
      for (var bi = 0; bi < 4; bi++) {
        var bx = ((cloudT * (5 + bi * 2.6) + bi * 210) % (W * 1.4)) - W * 0.2;
        var by = H * (0.15 + bi * 0.032) + Math.sin(cloudT * 0.5 + bi) * 7;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by); ctx.quadraticCurveTo(bx - 3, by - 6, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 6, bx + 8, by);
        ctx.stroke();
      }
    }

    // clouds
    var cl = [[0.08, 0.14, 0.62, 0.75], [0.55, 0.1, 0.44, 0.55], [0.3, 0.22, 0.34, 0.4]];
    var ca = pal.night ? 0.22 : (pal === PALETTES[1] ? 0.5 : 0.8);
    for (var ci = 0; ci < cl.length; ci++) {
      var cw2 = W * cl[ci][2];
      var cx2 = ((cl[ci][0] * W + cloudT * (0.4 + ci * 0.25)) % (W * 1.6)) - W * 0.3;
      ctx.globalAlpha = ca * cl[ci][3];
      ctx.drawImage(CLOUD, cx2, H * cl[ci][1], cw2, cw2 * (96 / 240));
    }
    ctx.globalAlpha = 1;

    // far skyline layer
    if (SKY_FAR) {
      var sw2 = W * 2.1, sh2 = sw2 * (200 / 1024);
      var off2 = ((skyOffset * 0.45) % 1) * sw2;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(SKY_FAR, -off2, H * 0.525 - sh2, sw2, sh2);
      ctx.drawImage(SKY_FAR, -off2 + sw2, H * 0.525 - sh2, sw2, sh2);
      ctx.globalAlpha = 1;
    }

    // skyline with parallax
    if (SKY) {
      var sw = W * 1.6, sh = sw * (200 / 1024);
      var off = (skyOffset % 1) * sw;
      var baseY = H * 0.545;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(SKY, -off, baseY - sh, sw, sh);
      ctx.drawImage(SKY, -off + sw, baseY - sh, sw, sh);
      if (-off + sw * 2 < W) ctx.drawImage(SKY, -off + sw * 2, baseY - sh, sw, sh);
      ctx.globalAlpha = 1;
    }

    // haze band at the horizon
    ctx.fillStyle = G.haze;
    ctx.fillRect(0, H * 0.42, W, H * 0.22);
  }

  var skyOffset = 0, cloudT = 0;

  function drawSprite(img, worldW, seg, offset, extraY, alpha, floatY, shadowAmt) {
    var sc = seg.p1.screen.scale;
    if (!sc || sc <= 0) return null;
    var roadPx = sc * CFG.roadWidth * W;       // full road width in px
    var destW = worldW * roadPx;
    if (destW < 1 || destW > W * 3) return null;
    var destH = destW * (img.height / img.width);
    var destX = seg.p1.screen.x + (offset * roadPx / 2) - destW / 2;
    var destY = seg.p1.screen.y - destH + (extraY || 0) - (floatY || 0) * roadPx;
    var clipY = seg.clip || 0;
    var clipH = clipY ? Math.max(0, destY + destH - clipY) : 0;
    if (clipH >= destH) return null;
    var a = (alpha !== undefined) ? alpha : 1;
    if (shadowAmt) {
      var shW = destW * 1.10, shH = Math.max(3, destW * 0.22);
      var shX = destX + destW * 0.5 - shW / 2 + LT.side * destW * 0.12;
      var shY = destY + destH - shH * 0.60;
      ctx.globalAlpha = a * shadowAmt * LT.shadow;
      ctx.drawImage(SHADOW, shX, shY, shW, shH);
    }
    ctx.globalAlpha = a;
    if (clipH > 0) {
      var srcH = img.height * (1 - clipH / destH);
      ctx.drawImage(img, 0, 0, img.width, srcH, destX, destY, destW, destH - clipH);
    } else {
      ctx.drawImage(img, destX, destY, destW, destH);
    }
    ctx.globalAlpha = 1;
    return { x: destX, y: destY, w: destW, h: destH };
  }

  // glow pass: lamps, shop lights, billboards at dusk / night
  function glowFor(img, rc, seg) {
    var a = seg.fog * LT.halo;
    if (a < 0.02) return;
    var r, gx, gy;
    ctx.globalCompositeOperation = 'lighter';
    if (img === LAMP) {
      gx = rc.x + rc.w * 0.90; gy = rc.y + rc.h * 0.19; r = rc.w * 2.3;
      ctx.globalAlpha = 0.95 * a;
      ctx.drawImage(HALO_WARM, gx - r, gy - r, r * 2, r * 2);
      // pool of light on the tarmac
      var py = rc.y + rc.h, px = rc.x + rc.w * 0.55;
      ctx.globalAlpha = 0.45 * a;
      ctx.drawImage(HALO_WARM, px - rc.w * 1.8, py - rc.w * 0.60, rc.w * 3.6, rc.w * 1.2);
      // wet reflection streak running down the asphalt
      if (pal.night) {
        ctx.globalAlpha = 0.30 * a;
        ctx.drawImage(HALO_WARM, px - rc.w * 0.55, py - rc.w * 0.30, rc.w * 1.1, rc.w * 3.4);
      }
    } else if (img === LIGHTS) {
      var lm = [[HALO_RED, 0.13], [HALO_GOLD, 0.22], [HALO_GREEN, 0.31]];
      for (var i = 0; i < 3; i++) {
        gx = rc.x + rc.w * 0.5; gy = rc.y + rc.h * lm[i][1]; r = rc.w * 1.5;
        ctx.globalAlpha = 0.85 * a;
        ctx.drawImage(lm[i][0], gx - r, gy - r, r * 2, r * 2);
      }
    } else if (img === STALL) {
      gx = rc.x + rc.w * 0.5; gy = rc.y + rc.h * 0.62; r = rc.w * 1.1;
      ctx.globalAlpha = 0.5 * a;
      ctx.drawImage(HALO_GOLD, gx - r, gy - r * 0.8, r * 2, r * 1.6);
    } else if (img === BILLBOARD) {
      gx = rc.x + rc.w * 0.5; gy = rc.y + rc.h * 0.45; r = rc.w * 0.95;
      ctx.globalAlpha = 0.55 * a;
      ctx.drawImage(HALO_WHITE, gx - r, gy - r * 0.75, r * 2, r * 1.5);
    } else if (img === PARKED) {
      gx = rc.x + rc.w * 0.5; gy = rc.y + rc.h * 0.72; r = rc.w * 0.55;
      ctx.globalAlpha = 0.45 * a;
      ctx.drawImage(HALO_RED, gx - r, gy - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = 1 - p.t / p.life;
      if (a <= 0) continue;
      var rad = (p.r0 || 3) + (1 - a) * (p.grow || 6);
      ctx.globalAlpha = Math.max(0, a * (p.a0 || 1));
      if (p.glow) { ctx.globalCompositeOperation = 'lighter'; }
      if (p.spr) {
        ctx.drawImage(p.spr, p.x - rad, p.y - rad, rad * 2, rad * 2);
      } else {
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, 6.3);
        ctx.fill();
      }
      if (p.glow) { ctx.globalCompositeOperation = 'source-over'; }
    }
    ctx.globalAlpha = 1;
  }

  var nearW = 200, nearY = 0;
  var dynMap = {};

  function render() {
    var baseSeg = findSegment(position);
    var basePercent = (position % CFG.segmentLength) / CFG.segmentLength;
    var playerSeg = findSegment(position + playerZ);
    var playerPercent = ((position + playerZ) % CFG.segmentLength) / CFG.segmentLength;
    var playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPercent;

    var maxy = H;
    var x = 0, dx = -(baseSeg.curve * basePercent);
    var n, seg, i;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawSky();

    var captured = false;

    for (n = 0; n < CFG.drawDistance; n++) {
      seg = segments[(baseSeg.index + n) % segments.length];
      seg.looped = seg.index < baseSeg.index;
      seg.fog = expFog(n / CFG.drawDistance, CFG.fogDensity);
      seg.clip = maxy;
      project(seg.p1, (playerX * CFG.roadWidth) - x, playerY + CFG.cameraHeight, position - (seg.looped ? trackLength : 0));
      project(seg.p2, (playerX * CFG.roadWidth) - x - dx, playerY + CFG.cameraHeight, position - (seg.looped ? trackLength : 0));
      x += dx; dx += seg.curve;

      if (seg.p1.camera.z <= cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;

      if (!captured) {
        captured = true;
        nearW = Math.max(60, Math.abs(seg.p1.screen.w));
        nearY = seg.p1.screen.y;
      }
      renderSegment(seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
                    seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w,
                    seg.fog, segColors(seg), n, seg.index);
      maxy = seg.p2.screen.y;
    }

    // ---- collect dynamic entities per segment ----
    dynMap = {};
    function addDyn(z, item) {
      var rel = relZ(z);
      if (rel < -CFG.segmentLength * 2 || rel > CFG.drawDistance * CFG.segmentLength) return;
      var idx = Math.floor(z / CFG.segmentLength) % segments.length;
      if (!dynMap[idx]) dynMap[idx] = [];
      dynMap[idx].push(item);
    }
    for (i = 0; i < traffic.length; i++) {
      var c = traffic[i];
      addDyn(c.z, { img: c.img, worldW: c.worldW, offset: c.offset, shadow: 1, lights: true });
    }
    var pulse = 0.55 + 0.45 * Math.sin(performance.now() / 260);
    for (i = 0; i < fares.length; i++) {
      var f = fares[i];
      if (f.state === 'wait' && !f.judged) {
        addDyn(f.z, { img: DEST, worldW: 0.26, offset: f.offset, alpha: 0.3 + pulse * 0.3 });
        addDyn(f.z + 20, { img: PASSENGER, worldW: 0.062, offset: f.offset, shadow: 1 });
        addDyn(f.z + 20, { img: BUBBLE, worldW: 0.11, offset: f.offset, floatY: 0.15 });
      } else if (f.state === 'carry') {
        addDyn(f.destZ, { img: DEST, worldW: 0.26, offset: f.offset, alpha: 0.45 + pulse * 0.45 });
      }
    }

    // ---- draw sprites far -> near ----
    for (n = CFG.drawDistance - 1; n > 0; n--) {
      seg = segments[(baseSeg.index + n) % segments.length];
      if (!seg.p1.screen.scale) continue;
      var d = dynMap[seg.index];
      if (d) {
        for (i = 0; i < d.length; i++) {
          var rc2 = drawSprite(d[i].img, d[i].worldW, seg, d[i].offset, 0,
                               d[i].alpha !== undefined ? d[i].alpha * seg.fog : seg.fog, d[i].floatY, d[i].shadow);
          if (rc2 && d[i].lights && pal.night && !lowFX) {
            var rr2 = Math.max(2, rc2.w * 0.26);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.85 * seg.fog;
            ctx.drawImage(HALO_RED, rc2.x + rc2.w * 0.22 - rr2, rc2.y + rc2.h * 0.66 - rr2, rr2 * 2, rr2 * 2);
            ctx.drawImage(HALO_RED, rc2.x + rc2.w * 0.78 - rr2, rc2.y + rc2.h * 0.66 - rr2, rr2 * 2, rr2 * 2);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
          }
        }
      }
      var st = n < 3 ? [] : seg.sprites;
      for (i = st.length - 1; i >= 0; i--) {
        var sp = st[i];
        var rc = drawSprite((sp.night && pal.night) ? sp.night : sp.img, sp.worldW, seg, sp.offset, 0, seg.fog, 0, 1);
        if (rc && !lowFX) glowFor(sp.img, rc, seg);
      }
    }

    drawPlayer();
    drawParticles();

    // ---- colour grade: warm/cool cast, contrast, light falloff ----
    if (LT.grade > 0.01) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = LT.grade;
      ctx.fillStyle = pal.tint;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = pal.skyLow;
    ctx.fillRect(0, 0, W, H * 0.42);
    ctx.globalAlpha = 1;

    if (flashT > 0) {
      ctx.globalAlpha = flashT * 1.6;
      ctx.fillStyle = '#ff5a3d';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }

  function drawPlayer() {
    var pw = Math.min(W * 0.32, H * 0.42);
    var ph = pw * (TUK.height / TUK.width);
    var cx = W / 2;
    var bottom = H * 0.915 + Math.sin(bounce) * 1.6;
    var tilt = steer * 0.022 + clamp(playerX, -1, 1) * 0.02;

    // contact shadow on the tarmac
    ctx.globalAlpha = LT.shadow * 0.85;
    ctx.drawImage(SHADOW, cx - pw * 0.66 + LT.side * pw * 0.10, bottom - ph * 0.13, pw * 1.32, ph * 0.20);
    ctx.globalAlpha = 1;

    // night headlights
    if (pal.night) {
      var bx = cx, by = bottom - ph * 0.42;
      var bg = ctx.createRadialGradient(bx, by, 0, bx, by, H * 0.55);
      bg.addColorStop(0, 'rgba(255,238,196,0.22)');
      bg.addColorStop(0.35, 'rgba(255,232,180,0.09)');
      bg.addColorStop(0.70, 'rgba(255,226,170,0.025)');
      bg.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(cx - pw * 0.20, by);
      ctx.quadraticCurveTo(cx - pw * 1.2, H * 0.66, cx - pw * 1.6, H * 0.38);
      ctx.lineTo(cx + pw * 1.6, H * 0.38);
      ctx.quadraticCurveTo(cx + pw * 1.2, H * 0.66, cx + pw * 0.20, by);
      ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.save();
    ctx.translate(cx, bottom);
    ctx.rotate(tilt);
    ctx.drawImage(TUK, -pw / 2, -ph, pw, ph);
    ctx.restore();

    // tail lights bloom + red pool on the road behind
    var tw = pal.night ? 1 : (pal === PALETTES[1] ? 0.45 : 0.18);
    if (tw > 0.05 && !lowFX) {
      var tr = pw * 0.15;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.8 * tw;
      ctx.drawImage(HALO_RED, cx - pw * 0.31 - tr, bottom - ph * 0.30 - tr, tr * 2, tr * 2);
      ctx.drawImage(HALO_RED, cx + pw * 0.31 - tr, bottom - ph * 0.30 - tr, tr * 2, tr * 2);
      ctx.globalAlpha = 0.35 * tw;
      ctx.drawImage(HALO_RED, cx - pw * 0.55, bottom - ph * 0.10, pw * 1.1, ph * 0.14);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // speed streaks
    var sp = speed / CFG.maxSpeed;
    if (sp > 0.72) {
      ctx.strokeStyle = 'rgba(255,255,255,' + ((sp - 0.72) * 0.5) + ')';
      ctx.lineWidth = 2;
      for (var i = 0; i < 7; i++) {
        var yy = H * (0.5 + i * 0.055);
        var ww = W * (0.12 + i * 0.06);
        ctx.beginPath();
        ctx.moveTo(W / 2 - ww, yy); ctx.lineTo(W / 2 - ww * 0.55, yy + 3);
        ctx.moveTo(W / 2 + ww * 0.55, yy); ctx.lineTo(W / 2 + ww, yy + 3);
        ctx.stroke();
      }
    }

    // vignette
    ctx.fillStyle = G.vig;
    ctx.fillRect(0, 0, W, H);
  }

  // ---------------- loop ----------------
  var last = 0, frameAcc = 0, frameN = 0, quality = 2;
  var DRAWD = [62, 84, 108];
  function frame(t) {
    if (!last) last = t;
    var raw = (t - last) / 1000;
    var dt = Math.min(0.05, raw);
    last = t;
    if (state === 'play') {
      frameAcc += raw; frameN++;
      if (frameN >= 90) {
        var avg = frameAcc / frameN;
        if (avg > 0.028 && quality > 0) {
          quality--;
          CFG.drawDistance = DRAWD[quality];
          if (quality === 0) lowFX = true;
        }
        frameAcc = 0; frameN = 0;
      }
    }
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  function startGame(lv) {
    audioInit();
    if (AC && AC.state === 'suspended') AC.resume();
    if (lv && lv >= 1) selLevel = Math.min(LVLS.length, lv);
    store.set('lvl', selLevel);
    level = selLevel;
    reset();
    pal = PALETTES[(level - 1) % PALETTES.length];
    rebuildTheme();
    show('');
    document.getElementById('ctrl').classList.add('on');
    document.getElementById('hud').classList.add('on');
    document.getElementById('objective').classList.add('hide');
    document.getElementById('lvlV').textContent = level;
    state = 'play';
    last = 0;
  }

  function pauseGame() {
    if (state !== 'play') return;
    state = 'pause';
    braking = false; steer = 0;
    document.getElementById('pStats').textContent = 'النقاط ' + Math.floor(score) + ' · الفلوس ' + Math.floor(money) + ' ج';
    show('pause');
  }
  function resumeGame() {
    if (state !== 'pause') return;
    state = 'play';
    last = 0;
    show('');
  }
  function toMenu() {
    state = 'menu';
    speed = 0;
    document.getElementById('ctrl').classList.remove('on');
    document.getElementById('hud').classList.remove('on');
    document.getElementById('bestLine').textContent = best > 0 ? 'أحسن نتيجة ليك: ' + best : '';
    buildLevels();
    show('start');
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
        b.innerHTML = '<b>' + i + '</b><span>' + LVLS[i - 1].name + '</span><i>' +
          (locked ? 'مقفول' : LVLS[i - 1].time) + '</i>';
        b.onclick = function () {
          if (locked) { return; }
          selLevel = i;
          startGame(i);
        };
        g.appendChild(b);
      })(i);
    }
  }

  function setSound(on) {
    sndOn = on; muted = !on;
    store.set('snd', on ? '1' : '0');
    if (masterGain) masterGain.gain.value = muted ? 0 : 0.9;
    var b = document.getElementById('tglSound');
    b.textContent = on ? 'شغال' : 'مقفول';
    b.classList.toggle('off', !on);
  }
  function setGfx(on) {
    gfxHigh = on;
    store.set('gfx', on ? '1' : '0');
    lowFX = !on;
    if (!on) { CFG.drawDistance = DRAWD[1]; }
    var b = document.getElementById('tglGfx');
    b.textContent = on ? 'عالي' : 'اقتصادي';
    b.classList.toggle('off', !on);
  }
  function setVib(on) {
    vibOn = on;
    store.set('vib', on ? '1' : '0');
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
  document.getElementById('tglGfx').addEventListener('click', function () { setGfx(!gfxHigh); });
  document.getElementById('tglVib').addEventListener('click', function () { setVib(!vibOn); });
  document.getElementById('bReset').addEventListener('click', function () {
    unlocked = 1; selLevel = 1; store.set('unlocked', 1); store.set('lvl', 1);
    buildLevels();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (state === 'play') pauseGame(); else if (state === 'pause') resumeGame();
    }
    if (e.key === ' ' && (state === 'menu' || state === 'over')) { e.preventDefault(); startGame(selLevel); }
  });

  window.addEventListener('resize', function () { resize(); });
  window.addEventListener('orientationchange', function () { setTimeout(resize, 250); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      braking = false; steer = 0; last = 0;
      if (state === 'play') pauseGame();
    }
  });

  resize();
  reset();
  if (/[?&]god=1/.test(location.search)) window.__god = 1;
  if (/[?&]auto=1/.test(location.search)) {
    var lm0 = /[?&]lv=(\d+)/.exec(location.search);
    startGame(lm0 ? parseInt(lm0[1], 10) : 1);
    var m = /[?&]sim=(\d+)/.exec(location.search);
    var secs = m ? parseInt(m[1], 10) : 0;
    for (var i = 0; i < secs * 60; i++) {
      var tx = 0;
      for (var q = 0; q < fares.length; q++) {
        if (fares[q].state === 'carry') tx = fares[q].offset;
        else if (fares[q].state === 'wait' && !fares[q].judged && relZ(fares[q].z) < 9000) tx = fares[q].offset;
      }
      steer = clamp((tx - playerX) * 2.2, -1, 1);
      braking = speed > 6900 && Math.abs(tx - playerX) > 0.5;
      update(1 / 60);
    }
  }
  var bm = /[?&]bench=(\d+)/.exec(location.search);
  if (bm) {
    var bn = parseInt(bm[1], 10), t0 = performance.now();
    for (var bi2 = 0; bi2 < bn; bi2++) { position += 60; update(1 / 60); render(); }
    document.title = 'BENCH ' + ((performance.now() - t0) / bn).toFixed(2) + ' ms';
  }
  if (best > 0) document.getElementById('bestLine').textContent = 'أحسن نتيجة ليك: ' + best;
  setSound(sndOn); setGfx(gfxHigh); setVib(vibOn);
  buildLevels();
  var uim = /[?&]ui=([a-z]+)/.exec(location.search);
  if (uim) {
    if (uim[1] === 'levels') { buildLevels(); show('levels'); }
    else if (uim[1] === 'settings') show('settings');
    else if (uim[1] === 'pause') { startGame(selLevel); score = 1240; money = 88; faresDone = 7; distanceM = 1450; pauseGame(); }
    else if (uim[1] === 'over') { startGame(selLevel); score = 2480; money = 164; faresDone = 11; distanceM = 2130; endGame('التوك توك خرب — محتاج ورشة'); }
  }
  requestAnimationFrame(frame);

})();
