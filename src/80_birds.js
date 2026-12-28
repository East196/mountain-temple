// ---------- 飞鸟：栖息在雪松枝头；钟声波前到达时依次惊起，盘旋后归巢 ----------
function Birds(max) {
  this.list = [];
  this.pos = new Float32Array(max * 48 * 3);
  this.col = new Uint8Array(max * 48 * 4);
  this.n = 0; this.flying = 0; this.lastRing = null;
  this.rnd = mkRng(4242);
}
Birds.prototype.add = function (px, py, pz, rnd) {
  var dir = Math.atan2(pz - BELL.z, px - BELL.x), white = rnd() < 0.1, sh = 0.9 + rnd() * 0.5;
  this.list.push({
    px: px, py: py, pz: pz, dist: Math.hypot(px - BELL.x, pz - BELL.z),
    hx: Math.cos(dir), hz: Math.sin(dir), ox: Math.cos(dir), oz: Math.sin(dir),
    O: 5 + rnd() * 13, Rc: 5 + rnd() * 10, turn: (rnd() < 0.5 ? -1 : 1) * (0.7 + rnd() * 0.9), rise: 6 + rnd() * 10,
    flapF: 5 + rnd() * 3, glide: 0.4 + rnd() * 0.6, size: 1.0 + rnd() * 0.5, seed: rnd(),
    body: white ? [0.9 * sh, 0.9 * sh, 0.88 * sh] : [0.13 * sh, 0.13 * sh, 0.16 * sh],
    wing: white ? [0.84 * sh, 0.84 * sh, 0.82 * sh] : [0.2 * sh, 0.2 * sh, 0.24 * sh],
    T0: -1, dur: 12, air: false
  });
};
// 飞行轨迹：先向外上方冲出，再绕偏移点盘旋，最后回到枝头
Birds.prototype._path = function (b, u, o) {
  var e1 = 1 - Math.exp(-u * 9), e2 = sstep(0.04, 0.42, u), ret = 1 - sstep(0.7, 1, u);
  var out = b.O * e1 * ret, rc = b.Rc * e2 * ret;
  var ang = b.dir0 + b.turn * TAU * (u * u * (3 - 2 * u) * 0.85 + u * 0.15);
  var h = b.rise * (1 - Math.exp(-u * 13)) * (1 - sstep(0.76, 1, u)) + 0.3 * Math.sin(u * 55 + b.seed * 7) * e2 * ret;
  o[0] = b.px + b.ox * out + Math.cos(ang) * rc;
  o[1] = b.py + h;
  o[2] = b.pz + b.oz * out + Math.sin(ang) * rc;
};
Birds.prototype.ring = function (tRing) {
  var L = this.list, v = WORLD.waveSpeed, R = WORLD.startleR, rnd = this.rnd, i, b;
  var st = { t: tRing, startled: 0, stayed: 0, flyingAlready: 0, maxDist: 0, minDist: 1e9, takeoff: [] };
  for (i = 0; i < L.length; i++) {
    b = L[i];
    if (b.T0 >= 0 && tRing < b.T0 + b.dur) { st.flyingAlready++; continue; }
    b.T0 = -1;
    if (b.dist > R) { st.stayed++; continue; }
    if (rnd() > 1 - 0.8 * sstep(R * 0.55, R, b.dist)) { st.stayed++; continue; }
    var delay = 0.12 + b.dist / v + rnd() * 0.3;
    if (rnd() < 0.07 && b.dist < 60) delay += 1.25 + b.dist / v * 0.25;   // 余波里迟起的几只
    b.T0 = tRing + delay; b.dur = 11 + rnd() * 6; b.air = false;
    b.dir0 = Math.atan2(b.oz, b.ox);
    st.startled++; st.maxDist = Math.max(st.maxDist, b.dist); st.minDist = Math.min(st.minDist, b.dist);
    st.takeoff.push({ id: i, dist: +b.dist.toFixed(1), delay: +delay.toFixed(2) });
  }
  this.lastRing = st;
  return st;
};
Birds.prototype.update = function (t, onTakeoff) {
  var L = this.list, P = this.pos, C = this.col, o = 0, flying = 0, i, b;
  var p1 = [0, 0, 0], p2 = [0, 0, 0];
  function T(ax, ay, az, bx, by, bz, cx, cy, cz, col, lum) {
    P[o] = ax; P[o + 1] = ay; P[o + 2] = az; P[o + 3] = bx; P[o + 4] = by; P[o + 5] = bz; P[o + 6] = cx; P[o + 7] = cy; P[o + 8] = cz;
    var q = o / 3 * 4, r = col[0] * 255, g = col[1] * 255, bl = col[2] * 255, a = clamp(lum, 0, 1) * 255;
    for (var k = 0; k < 3; k++) { C[q + k * 4] = r; C[q + k * 4 + 1] = g; C[q + k * 4 + 2] = bl; C[q + k * 4 + 3] = a; }
    o += 9;
  }
  for (i = 0; i < L.length; i++) {
    b = L[i];
    var cx = b.px, cy = b.py, cz = b.pz, fx = b.hx, fy = 0, fz = b.hz, flap = -0.25, span = 0.16, fl = false, u = 0;
    if (b.T0 >= 0 && t >= b.T0) {
      if (t >= b.T0 + b.dur) { b.T0 = -1; b.air = false; }
      else {
        fl = true; u = (t - b.T0) / b.dur;
        this._path(b, u, p1); this._path(b, Math.min(1, u + 0.004), p2);
        cx = p1[0]; cy = p1[1]; cz = p1[2];
        fx = p2[0] - p1[0]; fy = p2[1] - p1[1]; fz = p2[2] - p1[2];
        var l = Math.hypot(fx, fy, fz);
        if (l < 1e-5) { fx = b.hx; fy = 0; fz = b.hz; } else { fx /= l; fy /= l; fz /= l; }
        var glide = sstep(0.25, 0.5, u) * (1 - sstep(0.85, 0.97, u));
        flap = Math.sin(t * b.flapF * TAU + b.seed * 9) * (0.95 - 0.62 * glide * b.glide) + 0.12;
        span = 1;
        if (!b.air) { b.air = true; if (onTakeoff) onTakeoff(b); }
      }
    }
    if (fl) flying++;
    var rx = -fz, rz = fx, rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    var ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy, s = b.size;
    // 身体（八面体）
    var nx = cx + fx * 0.27 * s, ny = cy + fy * 0.27 * s, nz = cz + fz * 0.27 * s;
    var tx = cx - fx * 0.27 * s, ty = cy - fy * 0.27 * s, tz = cz - fz * 0.27 * s;
    var ux2 = cx + ux * 0.075 * s, uy2 = cy + uy * 0.075 * s, uz2 = cz + uz * 0.075 * s;
    var dx2 = cx - ux * 0.06 * s, dy2 = cy - uy * 0.06 * s, dz2 = cz - uz * 0.06 * s;
    var lx = cx - rx * 0.07 * s, ly = cy, lz = cz - rz * 0.07 * s, qx = cx + rx * 0.07 * s, qy = cy, qz = cz + rz * 0.07 * s;
    var B = b.body;
    T(nx, ny, nz, qx, qy, qz, ux2, uy2, uz2, B, 1); T(nx, ny, nz, ux2, uy2, uz2, lx, ly, lz, B, 1);
    T(nx, ny, nz, lx, ly, lz, dx2, dy2, dz2, B, 0.7); T(nx, ny, nz, dx2, dy2, dz2, qx, qy, qz, B, 0.7);
    T(tx, ty, tz, ux2, uy2, uz2, qx, qy, qz, B, 0.95); T(tx, ty, tz, lx, ly, lz, ux2, uy2, uz2, B, 0.95);
    T(tx, ty, tz, dx2, dy2, dz2, lx, ly, lz, B, 0.65); T(tx, ty, tz, qx, qy, qz, dx2, dy2, dz2, B, 0.65);
    // 双翼：内段 + 外段，扇动时外段滞后
    var a2 = flap * 1.25 - 0.3, ca = Math.cos(flap), sa = Math.sin(flap), cb = Math.cos(a2), sb = Math.sin(a2), side;
    var wl = 0.74 + 0.26 * sa;
    for (side = -1; side <= 1; side += 2) {
      var w1x = rx * side * ca + ux * sa, w1y = uy * sa, w1z = rz * side * ca + uz * sa;
      var w2x = rx * side * cb + ux * sb, w2y = uy * sb, w2z = rz * side * cb + uz * sb;
      var rfx = cx + rx * side * 0.05 * s + fx * 0.10 * s, rfy = cy + fy * 0.10 * s, rfz = cz + rz * side * 0.05 * s + fz * 0.10 * s;
      var rbx = cx + rx * side * 0.05 * s - fx * 0.12 * s, rby = cy - fy * 0.12 * s, rbz = cz + rz * side * 0.05 * s - fz * 0.12 * s;
      var li = 0.34 * s * span, lo = 0.38 * s * span;
      var mfx = rfx + w1x * li - fx * 0.02 * s, mfy = rfy + w1y * li - fy * 0.02 * s, mfz = rfz + w1z * li - fz * 0.02 * s;
      var mbx = rbx + w1x * li - fx * 0.01 * s, mby = rby + w1y * li - fy * 0.01 * s, mbz = rbz + w1z * li - fz * 0.01 * s;
      var tfx = mfx + w2x * lo - fx * 0.07 * s, tfy = mfy + w2y * lo - fy * 0.07 * s, tfz = mfz + w2z * lo - fz * 0.07 * s;
      var tbx = mbx + w2x * lo + fx * 0.07 * s, tby = mby + w2y * lo + fy * 0.07 * s, tbz = mbz + w2z * lo + fz * 0.07 * s;
      var W = b.wing;
      T(rfx, rfy, rfz, rbx, rby, rbz, mbx, mby, mbz, W, wl); T(rfx, rfy, rfz, mbx, mby, mbz, mfx, mfy, mfz, W, wl);
      T(mfx, mfy, mfz, mbx, mby, mbz, tbx, tby, tbz, W, wl * 0.92); T(mfx, mfy, mfz, tbx, tby, tbz, tfx, tfy, tfz, W, wl * 0.92);
    }
  }
  this.n = o / 3; this.flying = flying;
};

// ---------- 枝头抖落物（雪沫 / 花瓣 / 落叶） ----------
function Puffs(max) {
  this.max = max; this.n = 0;
  this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
  this.life = new Float32Array(max); this.ml = new Float32Array(max); this.size = new Float32Array(max);
  this.col = new Float32Array(max * 4); this.kind = new Float32Array(max); this.grav = new Float32Array(max);
  this.data = new Float32Array(max * 9);
}
Puffs.prototype.spawn = function (x, y, z, vx, vy, vz, life, size, r, g, b, a, kind, grav) {
  if (this.n >= this.max) return;
  var i = this.n++;
  this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
  this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
  this.life[i] = 0; this.ml[i] = life; this.size[i] = size;
  this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a;
  this.kind[i] = kind; this.grav[i] = grav;
};
Puffs.prototype.update = function (dt) {
  var p = this.p, v = this.v, i, j, k, d = this.data;
  for (i = 0; i < this.n;) {
    this.life[i] += dt;
    if (this.life[i] >= this.ml[i]) {
      j = --this.n;
      if (i !== j) {
        for (k = 0; k < 3; k++) { p[i * 3 + k] = p[j * 3 + k]; v[i * 3 + k] = v[j * 3 + k]; }
        for (k = 0; k < 4; k++) this.col[i * 4 + k] = this.col[j * 4 + k];
        this.life[i] = this.life[j]; this.ml[i] = this.ml[j]; this.size[i] = this.size[j]; this.kind[i] = this.kind[j]; this.grav[i] = this.grav[j];
      }
      continue;
    }
    var dr = 1 - Math.min(1, (this.kind[i] < 0.5 ? 1.6 : 0.9) * dt);
    v[i * 3] *= dr; v[i * 3 + 2] *= dr; v[i * 3 + 1] = v[i * 3 + 1] * dr - this.grav[i] * dt;
    p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
    i++;
  }
  for (i = 0; i < this.n; i++) {
    var f = this.life[i] / this.ml[i], q = i * 9, kd = this.kind[i];
    d[q] = p[i * 3]; d[q + 1] = p[i * 3 + 1]; d[q + 2] = p[i * 3 + 2];
    d[q + 3] = this.size[i] * (kd < 0.5 ? 1 + 0.9 * f : 1);
    d[q + 4] = this.col[i * 4]; d[q + 5] = this.col[i * 4 + 1]; d[q + 6] = this.col[i * 4 + 2];
    d[q + 7] = this.col[i * 4 + 3] * Math.pow(1 - f, 0.8);
    d[q + 8] = kd;
  }
};
