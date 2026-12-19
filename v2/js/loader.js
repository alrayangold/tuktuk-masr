/* v2 loader: pulls every asset as a real file with a real progress bar,
   keeps them in the Cache API so the second visit opens instantly,
   then boots the game. */
(function () {
  var CACHE = 'rayan-v2-1';
  var elFill = document.getElementById('lsFill');
  var elPct = document.getElementById('lsPct');
  var elBytes = document.getElementById('lsBytes');
  var elStage = document.getElementById('lsStage');
  var screen = document.getElementById('loadScreen');

  function mb(n) { return (n / 1048576).toFixed(1); }
  function stage(t) { if (elStage) elStage.textContent = t; }
  function progress(done, total) {
    var p = total ? Math.min(1, done / total) : 0;
    if (elFill) elFill.style.width = (p * 100).toFixed(1) + '%';
    if (elPct) elPct.textContent = Math.round(p * 100) + '%';
    if (elBytes) elBytes.textContent = mb(done) + ' / ' + mb(total) + ' ميجا';
  }

  function openCache() {
    if (!('caches' in window)) return Promise.resolve(null);
    return caches.open(CACHE).catch(function () { return null; });
  }

  var SYNC = /[?&]sync=1/.test(location.search);
  var _hdCache = null;

  function fetchOne(url, cache) {
    if (SYNC) {
      var x = new XMLHttpRequest();
      x.open('GET', url, false);
      x.overrideMimeType('text/plain; charset=x-user-defined');
      try { x.send(null); } catch (e) { throw e; }
      if (x.status !== 200) throw new Error(url + ' ' + x.status);
      var txt = x.responseText, n = txt.length, u = new Uint8Array(n);
      for (var i = 0; i < n; i++) u[i] = txt.charCodeAt(i) & 0xff;
      return Promise.resolve(u.buffer);
    }
    var key = new Request(url, { mode: 'same-origin' });
    if (cache) {
      return cache.match(key).then(function (hit) {
        if (hit) return hit.arrayBuffer();
        return fetch(url).then(function (r) {
          if (!r.ok) throw new Error(url + ' ' + r.status);
          var copy = r.clone();
          cache.put(key, copy).catch(function () {});
          return r.arrayBuffer();
        });
      });
    }
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.arrayBuffer();
    });
  }

  function boot(ver) {
    var s = document.createElement('script');
    s.src = 'js/game.js' + (ver ? '?v=' + ver : '');
    s.onload = function () {
      if (screen) {
        screen.classList.add('off');
        setTimeout(function () { screen.style.display = 'none'; }, 600);
      }
    };
    document.body.appendChild(s);
  }

  var _audioJobs = [], _runJob = null;
  function run() {
    stage('بقرأ قائمة الملفات');
    fetch('manifest.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (m) {
      var jobs = [];
      function add(url, kind, key) { jobs.push({ url: url, kind: kind, key: key }); }
      Object.keys(m.tex || {}).forEach(function (k) { add(m.tex[k], 'tex', k); });
      Object.keys(m.models || {}).forEach(function (k) { add(m.models[k], 'model', k); });
      (m.img && m.img.shops || []).forEach(function (u, i) { add(u, 'shop', i); });
      if (m.img && m.img.driver) add(m.img.driver, 'driver', 'driver');
      Object.keys(m.json || {}).forEach(function (k) { add(m.json[k], 'json', k); });
      window.AUDIO_MANIFEST = m.audio || {};
      Object.keys(m.audio || {}).forEach(function (k) {
        if (/^st\d+$/.test(k)) return;   // radio music stations stream on demand (see audFetch)
        if (/^v_/.test(k)) return;        // voices/radio talk/jibes load on first use (see audFetch)
        add(m.audio[k], 'audio', k);
      });
      var hdm = m.hdmodels || {};
      window.HD_MANIFEST = hdm;   // HD props load on demand (see hdFetch below), not before play

      // audio never blocks the first play: it loads in the background right after boot
      var audioJobs = jobs.filter(function (j) { return j.kind === 'audio'; });
      jobs = jobs.filter(function (j) { return j.kind !== 'audio'; });
      _audioJobs = audioJobs;
      var total = 0, done = 0;
      var out = { tex: {}, models: {}, shops: [], audio: {}, json: {}, hdmodels: {} };
      var known = m.sizes || {};
      jobs.forEach(function (j) { total += known[j.url] || 0; });

      try { console.log('V2 jobs=' + jobs.length + ' total=' + total + ' known=' + Object.keys(known).length + ' first=' + (jobs[0] && jobs[0].url) + ' size0=' + (jobs[0] && known[jobs[0].url])); } catch (e) {}
      stage('بنزّل ' + jobs.length + ' ملف');
      openCache().then(function (cache) {
        progress(0, total);
        return cache;
      }).then(function (cache) {
        _hdCache = cache;
        // parallel fetch (6 at a time) so a phone on a slow line is not latency-bound;
        // sync mode (screenshots / APK) stays sequential
        var CONC = SYNC ? 1 : 6, nextJob = 0;
        function runJob(j) {
          stage(j.kind === 'model' ? 'بجهز الموديلات' : (j.kind === 'tex' ? 'بجهز الصور' : (j.kind === 'audio' ? 'بجهز الصوت' : 'بجهز المدينة')));
          return fetchOne(j.url, cache).then(function (buf) {
            if (j.kind === 'tex') {
              out.tex[j.key] = URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }));
            } else if (j.kind === 'model') {
              out.models[j.key] = buf;
            } else if (j.kind === 'shop') {
              out.shops[j.key] = URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }));
            } else if (j.kind === 'driver') {
              out.shops.driver = URL.createObjectURL(new Blob([buf], { type: 'image/png' }));
            } else if (j.kind === 'json') {
              out.json[j.key] = JSON.parse(new TextDecoder().decode(buf));
            } else if (j.kind === 'audio') {
              out.audio[j.key] = URL.createObjectURL(new Blob([buf]));
            } else if (j.kind === 'hdmodel') {
              var sp = j.key.split('|');
              if (!out.hdmodels[sp[0]]) out.hdmodels[sp[0]] = {};
              var mm = /[.](jpg|jpeg|png)$/i.exec(sp[1]);
              out.hdmodels[sp[0]][sp[1]] = URL.createObjectURL(new Blob([buf], { type: mm ? (mm[1].toLowerCase() === 'png' ? 'image/png' : 'image/jpeg') : 'application/octet-stream' }));
            }
            done += buf.byteLength || 0;
            progress(done, total);
          }).catch(function (e) {
            done += 1;
            progress(done, total);
            try { console.warn('asset failed', j.url, e && e.message); } catch (x) {}
          });

        }
        _runJob = runJob;
        function worker() {
          if (nextJob >= jobs.length) return Promise.resolve();
          var j = jobs[nextJob++];
          return runJob(j).then(worker, worker);
        }
        var _ws = [];
        for (var _w = 0; _w < CONC; _w++) _ws.push(worker());
        return Promise.all(_ws);
      }).then(function () {
        stage('بجهز العالم');
        var TEXB64 = {}, TEX2 = {}, GLB3 = {}, GLB4 = {}, GLB5 = {};
        Object.keys(out.tex).forEach(function (k) {
          var parts = k.split(':');
          if (parts[0] === 'TEXB64') TEXB64[parts[1]] = out.tex[k];
          else if (parts[0] === 'TEX2') TEX2[parts[1]] = out.tex[k];
        });
        Object.keys(out.models).forEach(function (k) {
          var parts = k.split(':');
          if (parts[0] === 'GLB3') GLB3[parts[1]] = out.models[k];
          else if (parts[0] === 'GLB4') GLB4[parts[1]] = out.models[k];
          else if (parts[0] === 'GLB5') GLB5[parts[1]] = out.models[k];
          else if (parts[0] === 'TUKGLB') window.TUKGLB = out.models[k];
        });
        window.TEXB64 = TEXB64;
        window.TEX2 = TEX2;
        window.GLB3 = GLB3;
        window.GLB4 = GLB4;
        window.GLB5 = GLB5;
        window.DRVPNG = out.shops.driver || '';
        window.SHOPIMG = out.shops.filter(function (x) { return typeof x === 'string'; });
        window.CITIES_DATA = out.json.cities || [];
        window.PLACES_DATA = out.json.places || {};
        window.AUDIO_V2 = out.audio;
        window.HD_MODELS = out.hdmodels;
        var _audPend = {};
        window.audFetch = function (key) {
          if (out.audio[key]) return Promise.resolve(out.audio[key]);
          if (_audPend[key]) return _audPend[key];
          var url = (m.audio || {})[key];
          if (!url) return Promise.resolve(null);
          var pr = fetchOne(url, _hdCache).then(function (buf) {
            out.audio[key] = URL.createObjectURL(new Blob([buf]));
            window.__audFetched = (window.__audFetched || 0) + (buf.byteLength || 0);
            delete _audPend[key];
            return out.audio[key];
          });
          _audPend[key] = pr;
          return pr;
        };
        // on-demand HD prop loading: fetch a model's files the first time the game needs it
        var _hdPend = {};
        window.hdFetch = function (name) {
          if (out.hdmodels[name]) return Promise.resolve(out.hdmodels[name]);
          if (_hdPend[name]) return _hdPend[name];
          var set = hdm[name];
          if (!set) return Promise.resolve(null);
          var res = {}, chain2 = Promise.resolve();
          Object.keys(set).forEach(function (rel) {
            chain2 = chain2.then(function () {
              return fetchOne(set[rel], _hdCache).then(function (buf) {
                var mm = /[.](jpg|jpeg|png)$/i.exec(rel);
                res[rel] = URL.createObjectURL(new Blob([buf], { type: mm ? (mm[1].toLowerCase() === 'png' ? 'image/png' : 'image/jpeg') : 'application/octet-stream' }));
                window.__hdFetched = (window.__hdFetched || 0) + (buf.byteLength || 0);
              }).catch(function () {});
            });
          });
          var pr = chain2.then(function () { out.hdmodels[name] = res; delete _hdPend[name]; return res; });
          _hdPend[name] = pr;
          return pr;
        };
        progress(total, total);
        fetch('build-stamp.txt', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
          boot((t || '').trim().replace(/[^A-Za-z0-9._-]/g, ''));
        }).catch(function () { boot(''); });
        // background audio: 3 workers, starts once the game is booting
        setTimeout(function () {
          if (!_runJob) return;
          var ai = 0;
          function aw() {
            if (ai >= _audioJobs.length) return;
            var j = _audioJobs[ai++];
            _runJob(j).then(aw, aw);
          }
          for (var w2 = 0; w2 < 3; w2++) aw();
        }, 1200);
      });
    }).catch(function (e) {
      stage('حصلت مشكلة في التحميل: ' + (e && e.message));
    });
  }

  run();
})();
