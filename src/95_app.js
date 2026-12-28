// ---------- 应用：季节、相机、交互、主循环、诊断接口 ----------
var canvas = document.getElementById('gl');
function $(id) { return document.getElementById(id); }
var SEASON_NAMES = ['雪景', '樱花', '秋日红枫'];
var SEASON_DUR = 2.2, FOV = 40 * PI / 180, STRIKE_T = 0.12;
function dirv(x, y, z) { var l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }
var SEASONS = [
  { skyTop: [0.46, 0.57, 0.72], skyHor: [0.84, 0.88, 0.93], fog: [0.80, 0.85, 0.91], fogD: 0.0040, sun: [1.05, 0.95, 0.82], sunDir: dirv(-0.72, 0.50, 0.48),
    skyAmb: [0.50, 0.58, 0.72], gndAmb: [0.40, 0.43, 0.50], snowCol: [0.93, 0.96, 1.0], cloud: [0.95, 0.96, 0.98], cloudAmt: 0.55, glow: 1.0, wind: [0.9, 0.35] },
  { skyTop: [0.33, 0.58, 0.88], skyHor: [0.90, 0.90, 0.93], fog: [0.86, 0.90, 0.93], fogD: 0.0030, sun: [1.12, 1.06, 0.96], sunDir: dirv(-0.45, 0.80, 0.40),
    skyAmb: [0.50, 0.58, 0.70], gndAmb: [0.36, 0.40, 0.30], snowCol: [0.93, 0.96, 1.0], cloud: [1.0, 0.98, 0.97], cloudAmt: 0.42, glow: 0.35, wind: [0.45, 0.25] },
  { skyTop: [0.38, 0.52, 0.76], skyHor: [0.98, 0.80, 0.60], fog: [0.94, 0.80, 0.64], fogD: 0.0034, sun: [1.22, 0.92, 0.60], sunDir: dirv(-0.80, 0.46, 0.38),
    skyAmb: [0.52, 0.50, 0.56], gndAmb: [0.44, 0.34, 0.24], snowCol: [0.93, 0.96, 1.0], cloud: [1.0, 0.90, 0.80], cloudAmt: 0.38, glow: 0.7, wind: [0.7, 0.4] }
];
SEASONS.forEach(function (s) {
  ['skyTop', 'skyHor', 'fog', 'cloud', 'snowCol'].forEach(function (k) { s[k] = s[k].map(function (v) { return Math.pow(v, 2.2); }); });
});

var App = {
  time: 0, frozen: false, season: 0, w: [1, 0, 0], from: [1, 0, 0], tr: 1,
  bellT0: -1e9, lastRing: -1e9, wave: [0, 0, 0, 0], showFall: true, autoRotate: true,
  frames: 0, ms: 0, errors: 0, ctxLost: false, ready: false, intro: 0, maxDpr: 2, shadowQ: 2,
  tagOn: true, tagUntil: 8, meshStats: null, batches: null, bellBatches: null, strikerBatches: null, fallSeed: null
};
var cam = { az: 0.42, pol: 0.45, dist: 50, gaz: 0.42, gpol: 0.45, gdist: 50, tx: 0, ty: 4.5, tz: 0.5, idle: 0, dragging: false };
var U = {
  time: 0, season: App.w, wave: App.wave, bell: [BELL.x, BELL.cy, BELL.z],
  sunDir: [0, 1, 0], sunCol: [1, 1, 1], skyAmb: [0, 0, 0], gndAmb: [0, 0, 0], cam: [0, 0, 0], fogD: 0.004, glow: 1,
  fogCol: [0, 0, 0], snowCol: [0, 0, 0], skyTop: [0, 0, 0], skyHor: [0, 0, 0], skySun: [1, 1, 1], cloudCol: [0, 0, 0], cloudAmt: 0.5,
  wind: [0, 0], proj: M4.create(), view: M4.create(), lv: M4.create(), lp: M4.create(),
  vp: M4.create(), ivp: M4.create(), shadowVP: M4.create(), shadowKey: '',
  bellModel: M4.create(), strikerModel: M4.create(), meshes: null, bellMesh: null, strikerMesh: null,
  birdPos: null, birdCol: null, birdN: 0, puffData: null, puffN: 0, rings: [], showFall: true,
  fallC: [0, 16, 0], fallBox: [90, 46, 90], pxScale: 500, shadowQ: 2
};
var R = null, birds = null, puffs = null, forestRef = null;

function fatal(msg) {
  var el = $('fatal');
  el.textContent = msg; el.hidden = false;
  $('loading').classList.add('hide');
}
function toast(text) {
  var el = $('toast');
  el.textContent = text; el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(function () { el.classList.remove('show'); }, 1800);
}
function blend3(key, out) {
  var a = SEASONS[0][key], b = SEASONS[1][key], c = SEASONS[2][key], w = App.w;
  out[0] = a[0] * w[0] + b[0] * w[1] + c[0] * w[2];
  out[1] = a[1] * w[0] + b[1] * w[1] + c[1] * w[2];
  out[2] = a[2] * w[0] + b[2] * w[1] + c[2] * w[2];
  return out;
}
function blend1(key) { return SEASONS[0][key] * App.w[0] + SEASONS[1][key] * App.w[1] + SEASONS[2][key] * App.w[2]; }

function setSeason(i, instant) {
  i = clamp(i | 0, 0, 2);
  App.season = i;
  if (instant) { App.w = [0, 0, 0]; App.w[i] = 1; App.from = App.w.slice(); App.tr = 1; }
  else { App.from = App.w.slice(); App.tr = 0; }
  var btns = document.querySelectorAll('[data-season]');
  for (var k = 0; k < btns.length; k++) btns[k].classList.toggle('on', +btns[k].getAttribute('data-season') === i);
  toast(SEASON_NAMES[i]);
  App.tagOn = true; App.tagUntil = App.time + 6;
}
function ring() {
  var t = App.time;
  if (t - App.lastRing < 0.5) return false;
  App.lastRing = t; App.bellT0 = t;
  App.tagOn = false; App.tagUntil = 0;
  var rep = birds.ring(t);
  if (forestRef) forestRef.trees.forEach(function (tr) { tr.hit = false; });
  audio.bell(STRIKE_T, 1);
  audio.flutterFor(rep.takeoff, birds.list);
  return true;
}
function toggleMute() {
  audio.setMuted(!audio.muted);
  var b = $('muteBtn');
  b.textContent = audio.muted ? '声音 关' : '声音 开';
  b.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
}

function resize() {
  var w = canvas.clientWidth | 0, h = canvas.clientHeight | 0;
  if (w < 1 || h < 1) return;
  var dpr = Math.min(window.devicePixelRatio || 1, App.maxDpr);
  var W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
}
function camEye(o) {
  var cp = Math.cos(cam.pol), ex = cam.tx + cam.dist * cp * Math.sin(cam.az), ez = cam.tz + cam.dist * cp * Math.cos(cam.az);
  var ey = cam.ty + cam.dist * Math.sin(cam.pol), minY = terrainH(ex, ez) + 2.5;
  o[0] = ex; o[1] = ey < minY ? minY : ey; o[2] = ez;
}
function updateU() {
  U.time = App.time; U.season = App.w; U.wave = App.wave;
  blend3('sunDir', U.sunDir);
  var l = Math.hypot(U.sunDir[0], U.sunDir[1], U.sunDir[2]) || 1;
  U.sunDir[0] /= l; U.sunDir[1] /= l; U.sunDir[2] /= l;
  blend3('sun', U.sunCol); blend3('skyAmb', U.skyAmb); blend3('gndAmb', U.gndAmb);
  blend3('fog', U.fogCol); blend3('snowCol', U.snowCol); blend3('skyTop', U.skyTop); blend3('skyHor', U.skyHor); blend3('cloud', U.cloudCol);
  blend3('wind', U.wind);
  U.skySun[0] = U.sunCol[0] * 0.9; U.skySun[1] = U.sunCol[1] * 0.9; U.skySun[2] = U.sunCol[2] * 0.9;
  U.fogD = blend1('fogD'); U.cloudAmt = blend1('cloudAmt'); U.glow = blend1('glow');
  U.shadowQ = App.shadowQ; U.showFall = App.showFall;
  U.shadowKey = App.w[0].toFixed(6) + ',' + App.w[1].toFixed(6) + ',' + App.w[2].toFixed(6);   // 过渡期间每帧重绘阴影，避免阴影滞后一帧
}
function updateCamera() {
  var W = canvas.width, H = canvas.height;
  if (W < 2 || H < 2) return;
  M4.persp(U.proj, FOV, W / H, 0.5, 1700);
  camEye(U.cam);
  M4.lookAt(U.view, U.cam[0], U.cam[1], U.cam[2], cam.tx, cam.ty, cam.tz, 0, 1, 0);
  M4.mul(U.vp, U.proj, U.view);
  M4.invert(U.ivp, U.vp);
  var fx = cam.tx - U.cam[0], fz = cam.tz - U.cam[2], fl = Math.hypot(fx, fz) || 1;
  U.fallC[0] = U.cam[0] + fx / fl * 32; U.fallC[1] = 16; U.fallC[2] = U.cam[2] + fz / fl * 32;
  U.pxScale = H / (2 * Math.tan(FOV / 2));
}
function updateLight() {
  var d = U.sunDir, D = 170;
  M4.lookAt(U.lv, d[0] * D, 6 + d[1] * D, d[2] * D, 0, 6, 0, 0, 1, 0);
  M4.ortho(U.lp, -86, 86, -86, 86, 1, D + 110);
  M4.mul(U.shadowVP, U.lp, U.lv);
}
function updateBell() {
  var dt = App.time - App.bellT0, st = 0, bl = 0;
  if (dt >= 0 && dt < 40) {
    st = dt < STRIKE_T ? BELL.hit * Math.pow(dt / STRIKE_T, 2) : BELL.hit * Math.exp(-(dt - STRIKE_T) * 1.7) * Math.cos(TAU * 0.85 * (dt - STRIKE_T));
    bl = dt < STRIKE_T ? 0 : 0.075 * Math.exp(-(dt - STRIKE_T) / 4.5) * Math.sin(TAU * 0.42 * (dt - STRIKE_T));
  }
  M4.rotAt(U.strikerModel, BELL.x + BELL.ux * BELL.logDist, BELL.pivotY, BELL.z + BELL.uz * BELL.logDist, BELL.uz, 0, -BELL.ux, st);
  M4.rotAt(U.bellModel, BELL.x, BELL.y, BELL.z, BELL.uz, 0, -BELL.ux, bl);
}
function updateWave() {
  var dt = App.time - App.bellT0 - STRIKE_T, v = WORLD.waveSpeed, w = App.wave, rg = U.rings, i;
  rg.length = 0;
  if (dt < 0 || dt > 12) { w[0] = w[1] = w[2] = w[3] = 0; return; }
  var R1 = dt * v, I1 = Math.pow(clamp(1 - R1 / 150, 0, 1), 1.3);
  var d2 = dt - 1.25, R2 = d2 > 0 ? d2 * v : 0, I2 = d2 > 0 ? 0.34 * Math.pow(clamp(1 - R2 / 120, 0, 1), 1.3) : 0;
  w[0] = R1; w[1] = I1; w[2] = R2; w[3] = I2;
  if (R1 > 0.5) { var wd = 0.45 + 0.012 * R1; rg.push([R1, wd, 0.42 * I1], [R1 - 4, wd, 0.24 * I1], [R1 - 8, wd, 0.13 * I1]); }
  if (R2 > 0.5) rg.push([R2, 0.4 + 0.012 * R2, 0.16 * I2]);
  // 余波：雪松枝头的积雪被震落少许
  if (forestRef && App.w[0] > 0.5) {
    var tr = forestRef.trees;
    for (i = 0; i < tr.length; i += 2) {
      var t = tr[i];
      if (t.zone !== 0 || t.hit || !t.perches) continue;
      var d = Math.hypot(t.x - BELL.x, t.z - BELL.z);
      if (R1 >= d && R1 < d + v * 0.05 && I1 > 0.12) {
        t.hit = true;
        var q = t.perches[(Math.random() * t.perches.length) | 0];
        puffs.spawn(q[0] + (Math.random() - 0.5) * 2.4, q[1] - 0.4, q[2] + (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 0.5, -0.3, (Math.random() - 0.5) * 0.5, 1.6 + Math.random(), 0.3 + Math.random() * 0.25, 1, 1, 1, 0.55, 0, 0.8);
      }
    }
  }
}
function onTakeoff(b) {
  var w = App.w, n = w[0] > 0.5 ? 4 : 2, i, h;
  for (i = 0; i < n; i++) {
    var x = b.px + (Math.random() - 0.5) * 1.3, y = b.py - 0.15 + Math.random() * 0.3, z = b.pz + (Math.random() - 0.5) * 1.3;
    var vx = (Math.random() - 0.5) * 1.4, vz = (Math.random() - 0.5) * 1.4;
    if (w[0] > 0.5) puffs.spawn(x, y, z, vx * 0.6, -0.2 - Math.random() * 0.5, vz * 0.6, 1.4 + Math.random() * 1.2, 0.22 + Math.random() * 0.2, 1, 1, 1, 0.7, 0, 0.9);
    else if (w[1] > 0.5) puffs.spawn(x, y, z, vx, 0.2 + Math.random() * 0.6, vz, 2.2 + Math.random() * 1.5, 0.16 + Math.random() * 0.08, 1.0, 0.76 + Math.random() * 0.1, 0.86, 0.95, 1, 0.5);
    else { h = Math.random(); puffs.spawn(x, y, z, vx, 0.2 + Math.random() * 0.6, vz, 2.4 + Math.random() * 1.5, 0.2, h < 0.4 ? 0.84 : 0.93, h < 0.4 ? 0.24 : 0.55, h < 0.4 ? 0.12 : 0.15, 0.95, 2, 0.7); }
  }
}

function step(dt) {
  if (!App.frozen) App.time += dt;
  if (App.tr < 1) {
    App.tr = Math.min(1, App.tr + dt / SEASON_DUR);
    var e = App.tr < 0.5 ? 4 * App.tr * App.tr * App.tr : 1 - Math.pow(-2 * App.tr + 2, 3) / 2;
    for (var k = 0; k < 3; k++) App.w[k] = lerp(App.from[k], k === App.season ? 1 : 0, e);
  }
  var a = 1 - Math.exp(-dt * (App.intro > 0 ? 1.5 : 5));
  cam.az += (cam.gaz - cam.az) * a; cam.pol += (cam.gpol - cam.pol) * a; cam.dist += (cam.gdist - cam.dist) * a;
  if (App.intro > 0) App.intro -= dt;
  cam.idle += dt;
  if (!App.frozen && App.autoRotate && cam.idle > 14 && !cam.dragging) cam.gaz += dt * 0.018;
  updateU(); updateWave(); updateBell(); updateCamera(); updateLight();
  birds.update(App.time, onTakeoff);
  puffs.update(App.frozen ? 0 : dt);
  U.birdPos = birds.pos; U.birdCol = birds.col; U.birdN = birds.n; U.puffData = puffs.data; U.puffN = puffs.n;
  // 钟旁提示
  var tag = $('bellTag');
  if (!App.tagOn && App.time - App.lastRing > 30) { App.tagOn = true; App.tagUntil = App.time + 6; }
  var show = App.tagOn && App.time < App.tagUntil && !App.frozen && canvas.clientWidth > 0;
  if (show) {
    var c = M4.xform(U.vp, BELL.x, BELL.cy + 1.5, BELL.z);
    if (c[3] > 0.1) {
      var sx = (c[0] / c[3] * 0.5 + 0.5) * canvas.clientWidth, sy = (1 - (c[1] / c[3] * 0.5 + 0.5)) * canvas.clientHeight;
      tag.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-130%)';
      tag.classList.add('show');
    } else tag.classList.remove('show');
  } else tag.classList.remove('show');
}
function draw() {
  if (App.ctxLost || canvas.width < 2 || canvas.height < 2) return false;
  R.render(U);
  return true;
}
var lastNow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  var dt = lastNow ? Math.min((now - lastNow) / 1000, 0.05) : 0.016;
  lastNow = now;
  resize();
  try { step(dt); draw(); App.errors = 0; }
  catch (err) {
    App.errors++;
    if (App.errors === 1) console.error(err);
    if (App.errors === 3) fatal('渲染出错：' + (err && err.message ? err.message : err));
  }
  App.frames++;
  var ms = now - (App.lastT || now);
  App.lastT = now;
  App.ms = App.ms ? App.ms * 0.92 + ms * 0.08 : ms;
  if (!App.ready && App.frames >= 2) { App.ready = true; $('loading').classList.add('hide'); }
  if (App.frames === 120 && App.ms > 42 && !App.adapted) { App.adapted = true; App.maxDpr = 1; App.shadowQ = App.shadowQ > 1 ? 1 : 0; }
}

// ---------- 拾取 ----------
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  var lx = ox - cx, ly = oy - cy, lz = oz - cz, b = lx * dx + ly * dy + lz * dz, c = lx * lx + ly * ly + lz * lz - r * r, disc = b * b - c;
  if (disc < 0) return -1;
  var t = -b - Math.sqrt(disc);
  return t > 0 ? t : -1;
}
// 点钟判定：射线与钟身包围球相交，或点击位置落在钟身屏幕投影的邻域内
//（俯视时钟被亭顶遮住，仍可对着钟的位置点钟）
function pickBell(clientX, clientY) {
  if (!R) return false;
  var r = canvas.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  var c = M4.xform(U.vp, BELL.x, BELL.cy, BELL.z);
  if (c[3] > 0.1) {
    var sx = (c[0] / c[3] * 0.5 + 0.5) * r.width + r.left, sy = (1 - (c[1] / c[3] * 0.5 + 0.5)) * r.height + r.top;
    var pr = 1.05 * U.pxScale / c[3] / (canvas.width / r.width);     // 钟身在屏幕上的半径（CSS 像素）
    if (Math.hypot(clientX - sx, clientY - sy) < Math.max(26, pr * 1.7)) return true;
  }
  var nx = (clientX - r.left) / r.width * 2 - 1, ny = 1 - (clientY - r.top) / r.height * 2;
  var a = M4.xform(U.ivp, nx, ny, -1), b = M4.xform(U.ivp, nx, ny, 1);
  var ox = a[0] / a[3], oy = a[1] / a[3], oz = a[2] / a[3];
  var dx = b[0] / b[3] - ox, dy = b[1] / b[3] - oy, dz = b[2] / b[3] - oz, l = Math.hypot(dx, dy, dz) || 1;
  dx /= l; dy /= l; dz /= l;
  return raySphere(ox, oy, oz, dx, dy, dz, BELL.x, BELL.cy, BELL.z, 1.15) >= 0;
}

// ---------- 输入 ----------
var ptrs = {}, nptr = 0, drag = null, pinch = 0;
function pinchDist() {
  var k = Object.keys(ptrs);
  if (k.length < 2) return 0;
  return Math.hypot(ptrs[k[0]].x - ptrs[k[1]].x, ptrs[k[0]].y - ptrs[k[1]].y);
}
function bindUI() {
  var btns = document.querySelectorAll('[data-season]'), i;
  for (i = 0; i < btns.length; i++) btns[i].addEventListener('click', function () { setSeason(+this.getAttribute('data-season')); });
  $('bellBtn').addEventListener('click', function () { ring(); });
  $('muteBtn').addEventListener('click', toggleMute);

  canvas.addEventListener('pointerdown', function (e) {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件无捕获 */ }
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    nptr = Object.keys(ptrs).length;
    if (nptr === 1) { drag = { x: e.clientX, y: e.clientY, moved: 0 }; cam.dragging = true; canvas.classList.add('dragging'); }
    else { drag = null; pinch = pinchDist(); }
    cam.idle = 0; App.intro = 0;
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (ptrs[e.pointerId]) { ptrs[e.pointerId].x = e.clientX; ptrs[e.pointerId].y = e.clientY; }
    if (nptr >= 2) {
      var d = pinchDist();
      if (pinch > 0 && d > 0) cam.gdist = clamp(cam.gdist * pinch / d, 18, 135);
      pinch = d; cam.idle = 0;
      return;
    }
    if (drag && ptrs[e.pointerId]) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 6) { cam.gaz -= dx * 0.0055; cam.gpol = clamp(cam.gpol + dy * 0.0045, 0.09, 1.32); }
      cam.idle = 0;
    } else if (e.pointerType === 'mouse') {
      canvas.classList.toggle('hot', pickBell(e.clientX, e.clientY));
    }
  });
  function up(e) {
    var had = !!ptrs[e.pointerId], wasDrag = drag;
    delete ptrs[e.pointerId];
    nptr = Object.keys(ptrs).length;
    if (nptr === 0) { drag = null; cam.dragging = false; canvas.classList.remove('dragging'); }
    if (had && wasDrag && e.type === 'pointerup' && wasDrag.moved <= 6 && nptr === 0 && pickBell(e.clientX, e.clientY)) ring();
  }
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', function () { canvas.classList.remove('hot'); });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    var dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    cam.gdist = clamp(cam.gdist * Math.exp(dy * 0.0012), 18, 135);
    cam.idle = 0; App.intro = 0;
  }, { passive: false });
  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var onBtn = e.target && e.target.tagName === 'BUTTON';
    if ((e.key === ' ' || e.key === 'Enter') && !onBtn) { ring(); e.preventDefault(); }
    else if (e.key === 'b' || e.key === 'B') ring();
    else if (e.key === '1' || e.key === '2' || e.key === '3') setSeason(+e.key - 1);
    else if (e.key === 'ArrowLeft') { cam.gaz += 0.12; cam.idle = 0; App.intro = 0; }
    else if (e.key === 'ArrowRight') { cam.gaz -= 0.12; cam.idle = 0; App.intro = 0; }
    else if (e.key === 'ArrowUp') { cam.gpol = clamp(cam.gpol + 0.06, 0.09, 1.32); cam.idle = 0; App.intro = 0; }
    else if (e.key === 'ArrowDown') { cam.gpol = clamp(cam.gpol - 0.06, 0.09, 1.32); cam.idle = 0; App.intro = 0; }
    else if (e.key === '+' || e.key === '=') { cam.gdist = clamp(cam.gdist * 0.88, 18, 135); cam.idle = 0; App.intro = 0; }
    else if (e.key === '-' || e.key === '_') { cam.gdist = clamp(cam.gdist * 1.14, 18, 135); cam.idle = 0; App.intro = 0; }
    else if (e.key === 'm' || e.key === 'M') toggleMute();
  });
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) { try { new ResizeObserver(resize).observe(canvas); } catch (err) { /* 忽略 */ } }
  document.addEventListener('visibilitychange', function () { lastNow = 0; });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); App.ctxLost = true; toast('图形环境恢复中…'); });
  canvas.addEventListener('webglcontextrestored', function () {
    try {
      R.init();
      U.meshes = R.uploadMesh(App.batches); U.bellMesh = R.uploadMesh(App.bellBatches)[0]; U.strikerMesh = R.uploadMesh(App.strikerBatches)[0];
      R.uploadFall(App.fallSeed.length / 5, App.fallSeed);
      App.ctxLost = false;
    } catch (err) { fatal('图形环境恢复失败：' + (err && err.message ? err.message : err)); }
  });
}

// ---------- 初始化 ----------
function initBirds(forest) {
  var cand = [], i, j, t, p, tot = 0;
  for (i = 0; i < forest.trees.length; i++) {
    t = forest.trees[i];
    if (t.zone === 2 || !t.perches) continue;
    var dB = Math.hypot(t.x - BELL.x, t.z - BELL.z);
    if (dB > 112 || dB < 12) continue;
    for (j = 0; j < t.perches.length; j++) { p = t.perches[j]; cand.push({ p: p, w: t.zone === 0 ? 1 : 0.5 }); }
  }
  forest.pines.forEach(function (ps) { ps.forEach(function (q) { cand.push({ p: q, w: 0.5 }); }); });
  var rnd = mkRng(90210), N = Math.min(190, cand.length);
  for (i = 0; i < cand.length; i++) tot += cand[i].w;
  for (i = 0; i < N; i++) {
    var r = rnd() * tot, k = 0;
    while (k < cand.length - 1 && r > cand[k].w) { r -= cand[k].w; k++; }
    var c = cand[k];
    tot -= c.w; c.w = 0;
    birds.add(c.p[0], c.p[1], c.p[2], rnd);
  }
}
function initFall() {
  var nS = 2200, nP = 560, nL = 380, n = nS + nP + nL, d = new Float32Array(n * 5), rnd = mkRng(99), i;
  for (i = 0; i < n; i++) {
    d[i * 5] = rnd(); d[i * 5 + 1] = rnd(); d[i * 5 + 2] = rnd(); d[i * 5 + 3] = rnd();
    d[i * 5 + 4] = i < nS ? 0 : (i < nS + nP ? 1 : 2);
  }
  App.fallSeed = d;
  R.uploadFall(n, d);
}
function start() {
  try { R = new Renderer(canvas); }
  catch (e) {
    fatal('当前浏览器或设备未能启用 WebGL，三维场景无法显示。请换用较新的 Chrome、Edge、Safari 或 Firefox，并确认已开启硬件加速。');
    return;
  }
  try {
    App.maxDpr = R.soft ? 1 : 2; App.shadowQ = R.soft ? 1 : 2;
    var b = new MeshBuilder(), i, tris = 0, verts = 0, snowV = 0, leafV = 0;
    buildTerrain(b); buildMountains(b); buildArchitecture(b);
    forestRef = buildForest(b);
    App.batches = b.finalize();
    for (i = 0; i < App.batches.length; i++) {
      var bt = App.batches[i];
      tris += bt.tris; verts += bt.n;
      for (var k = 3; k < bt.ca.length; k += 4) { if (bt.ca[k] === K_SNOWCAP) snowV++; else if (bt.ca[k] === K_DECID) leafV++; }
    }
    U.meshes = R.uploadMesh(App.batches);
    App.bellBatches = buildBellMesh(); App.strikerBatches = buildStrikerMesh();
    U.bellMesh = R.uploadMesh(App.bellBatches)[0]; U.strikerMesh = R.uploadMesh(App.strikerBatches)[0];
    birds = new Birds(200); puffs = new Puffs(700);
    initBirds(forestRef); initFall();
    App.meshStats = { tris: tris, verts: verts, batches: App.batches.length, snowCapVerts: snowV, leafVerts: leafV, trees: forestRef.trees.length, decid: forestRef.decid.length };
  } catch (e) {
    fatal('场景构建失败：' + (e && e.message ? e.message : e));
    return;
  }
  bindUI();
  resize();
  cam.az = -0.55; cam.pol = 0.5; cam.dist = 104; App.intro = 3.2;
  requestAnimationFrame(frame);
}
var audio = new BellAudio();
var kicked = false;
function kick() { if (kicked) return; kicked = true; start(); }
requestAnimationFrame(function () { setTimeout(kick, 20); });
setTimeout(kick, 400);

// ---------- 诊断接口（供自动化检查使用） ----------
function r3(v) { return +v.toFixed(3); }
window.__temple = {
  state: function () {
    var lr = birds ? birds.lastRing : null;
    return {
      ready: App.ready, season: App.season, weights: App.w.map(r3), transition: r3(App.tr), time: +App.time.toFixed(2), frames: App.frames,
      frameMs: +App.ms.toFixed(1), canvas: { w: canvas.width, h: canvas.height, dpr: App.maxDpr },
      gl: R ? (R.isGL2 ? 'webgl2' : 'webgl1') : null, renderer: R ? R.rendererName : null, soft: R ? R.soft : null, shadow: R ? R.shadowOk : null,
      birds: { total: birds ? birds.list.length : 0, flying: birds ? birds.flying : 0 }, wave: App.wave.map(r3),
      bell: { x: BELL.x, y: BELL.cy, z: BELL.z }, startleRadius: WORLD.startleR, waveSpeed: WORLD.waveSpeed,
      lastRing: lr ? { t: +lr.t.toFixed(2), startled: lr.startled, stayed: lr.stayed, flyingAlready: lr.flyingAlready, minDist: +lr.minDist.toFixed(1), maxDist: +lr.maxDist.toFixed(1) } : null,
      cam: { az: r3(cam.az), pol: r3(cam.pol), dist: r3(cam.dist) }, errors: App.errors, ctxLost: App.ctxLost, mesh: App.meshStats
    };
  },
  birds: function () {
    return birds.list.map(function (b, i) {
      return { id: i, dist: +b.dist.toFixed(1), T0: +b.T0.toFixed(2), dur: +b.dur.toFixed(1), flying: b.T0 >= 0 && App.time >= b.T0 && App.time < b.T0 + b.dur };
    });
  },
  setSeason: function (i, instant) { setSeason(i, instant); },
  ring: function () { return ring(); },
  setCamera: function (az, pol, dist, snap, tx, ty, tz) {
    if (az !== undefined && az !== null) cam.gaz = az;
    if (pol !== undefined && pol !== null) cam.gpol = clamp(pol, 0.09, 1.32);
    if (dist !== undefined && dist !== null) cam.gdist = clamp(dist, 4, 135);
    if (tx !== undefined && tx !== null) cam.tx = tx;
    if (ty !== undefined && ty !== null) cam.ty = ty;
    if (tz !== undefined && tz !== null) cam.tz = tz;
    if (snap) { cam.az = cam.gaz; cam.pol = cam.gpol; cam.dist = cam.gdist; }
    cam.idle = 0; App.intro = 0;
  },
  set: function (o) {
    if (o.frozen !== undefined) App.frozen = !!o.frozen;
    if (o.fall !== undefined) App.showFall = !!o.fall;
    if (o.autoRotate !== undefined) App.autoRotate = !!o.autoRotate;
  },
  // 连续渲染 n 帧并读回像素，返回每帧亮度均值、与上一帧的平均/最大差值、极暗像素占比
  probe: function (n, opts) {
    opts = opts || {};
    var gl = R.gl, w = canvas.width, h = canvas.height, buf = new Uint8Array(w * h * 4);
    var len = Math.ceil(w * h / 7), prev = new Float32Array(len), cur = new Float32Array(len), out = [], i, k, j;
    var of = App.frozen, ofl = App.showFall;
    if (opts.frozen !== undefined) App.frozen = !!opts.frozen;
    if (opts.fall !== undefined) App.showFall = !!opts.fall;
    try {
      for (i = 0; i < n; i++) {
        step(opts.dt === undefined ? 0.016 : opts.dt); draw();
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        var sum = 0, diff = 0, dark = 0, cnt = 0, mx = 0;
        for (k = 0, j = 0; k < buf.length; k += 28, j++) {
          var l = buf[k] * 0.299 + buf[k + 1] * 0.587 + buf[k + 2] * 0.114;
          cur[j] = l; sum += l;
          if (l < 10) dark++;
          if (i > 0) { var dd = Math.abs(l - prev[j]); diff += dd; if (dd > mx) mx = dd; }
          cnt++;
        }
        out.push({ mean: +(sum / cnt).toFixed(3), diff: i > 0 ? +(diff / cnt).toFixed(4) : 0, maxDiff: i > 0 ? +mx.toFixed(1) : 0, dark: +(dark / cnt).toFixed(4) });
        var tmp = prev; prev = cur; cur = tmp;
      }
    } finally { App.frozen = of; App.showFall = ofl; }
    return out;
  }
};
