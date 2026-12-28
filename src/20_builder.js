// 顶点种类：着色器按种类做季节变化
var K_STATIC = 0, K_EVER = 1, K_DECID = 2, K_SNOWCAP = 3, K_GROUND = 4, K_ROOF = 5, K_EMIT = 6, K_MOUNT = 8;

// 样式：A=[r,g,b,kind]  B=[r,g,b,积雪掩码]  P=[摇摆权重, 相位, 收缩距离/4m, 雪盖厚度/m]
function mkStyle(r, g, b, kind, mask, sway, phase, shrink, cap) {
  return { A: [r, g, b, kind], B: [r, g, b, mask || 0], P: [sway || 0, phase || 0, shrink || 0, cap || 0] };
}
function deriveStyle(base, sway, phase, shrink, cap) {
  return { A: base.A, B: base.B, P: [sway, phase, shrink || 0, cap || 0] };
}
function clampByte(v) { v = Math.round(v); return v < 0 ? 0 : (v > 255 ? 255 : v); }

// 单位二十面体（sub=0）与一次细分（sub=1）
var ICO = (function () {
  var t = (1 + Math.sqrt(5)) / 2;
  var v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  var f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  function norm(p) { var l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; }
  v = v.map(norm);
  function sub(verts, faces) {
    var cache = {}, nf = [];
    function mid(a, b) {
      var k = a < b ? a + '_' + b : b + '_' + a;
      if (cache[k] === undefined) {
        cache[k] = verts.length;
        verts.push(norm([verts[a][0] + verts[b][0], verts[a][1] + verts[b][1], verts[a][2] + verts[b][2]]));
      }
      return cache[k];
    }
    faces.forEach(function (q) {
      var a = mid(q[0], q[1]), b = mid(q[1], q[2]), c = mid(q[2], q[0]);
      nf.push([q[0], a, c], [q[1], b, a], [q[2], c, b], [a, b, c]);
    });
    return { v: verts, f: nf };
  }
  return [{ v: v, f: f }, sub(v.slice(), f)];
})();

function MeshBuilder() {
  this.batches = []; this.ox = 0; this.oy = 0; this.oz = 0; this.cr = 1; this.sr = 0;
  this._nb();
}
MeshBuilder.prototype._nb = function () {
  var cap = 16384;
  this.cur = {
    n: 0, cap: cap, pos: new Float32Array(cap * 3), nrm: new Float32Array(cap * 3),
    ca: new Uint8Array(cap * 4), cb: new Uint8Array(cap * 4), par: new Uint8Array(cap * 4),
    ni: 0, icap: 32768, idx: new Uint16Array(32768)
  };
  this.batches.push(this.cur);
};
// 顶点数组扩容到当前容量的两倍
MeshBuilder.prototype._growVerts = function () {
  var c = this.cur, nc = c.cap * 2, p, q;
  p = new Float32Array(nc * 3); p.set(c.pos.subarray(0, c.n * 3)); c.pos = p;
  q = new Float32Array(nc * 3); q.set(c.nrm.subarray(0, c.n * 3)); c.nrm = q;
  q = new Uint8Array(nc * 4); q.set(c.ca.subarray(0, c.n * 4)); c.ca = q;
  q = new Uint8Array(nc * 4); q.set(c.cb.subarray(0, c.n * 4)); c.cb = q;
  q = new Uint8Array(nc * 4); q.set(c.par.subarray(0, c.n * 4)); c.par = q;
  c.cap = nc;
};
// 预留 nv 个顶点、ni 个索引（保证落在同一个 16 位索引批次内），返回起始索引
MeshBuilder.prototype.begin = function (nv, ni) {
  var c = this.cur;
  if (c.n + nv > 65535) { this._nb(); c = this.cur; }
  while (c.n + nv > c.cap) this._growVerts();
  if (c.ni + ni > c.icap) {
    var ni2 = Math.max(c.icap * 2, c.ni + ni), ix = new Uint16Array(ni2);
    ix.set(c.idx.subarray(0, c.ni)); c.idx = ix; c.icap = ni2;
  }
  return c.n;
};
MeshBuilder.prototype.setXf = function (ox, oy, oz, rot) {
  this.ox = ox; this.oy = oy; this.oz = oz; this.cr = Math.cos(rot || 0); this.sr = Math.sin(rot || 0);
};
// 局部坐标 → 世界坐标（绕 Y 旋转 + 平移）
MeshBuilder.prototype.v = function (x, y, z, nx, ny, nz, st, tint) {
  var c = this.cur, i = c.n++, j = i * 3, k = i * 4, cr = this.cr, sr = this.sr;
  if (i >= c.cap) this._growVerts();   // 防御：begin 预留不足时自动扩容
  c.pos[j] = x * cr + z * sr + this.ox; c.pos[j + 1] = y + this.oy; c.pos[j + 2] = -x * sr + z * cr + this.oz;
  c.nrm[j] = nx * cr + nz * sr; c.nrm[j + 1] = ny; c.nrm[j + 2] = -nx * sr + nz * cr;
  var A = st.A, B = st.B, P = st.P, t = tint === undefined ? 1 : tint;
  c.ca[k] = clampByte(A[0] * t * 255); c.ca[k + 1] = clampByte(A[1] * t * 255); c.ca[k + 2] = clampByte(A[2] * t * 255); c.ca[k + 3] = clampByte(A[3]);
  c.cb[k] = clampByte(B[0] * t * 255); c.cb[k + 1] = clampByte(B[1] * t * 255); c.cb[k + 2] = clampByte(B[2] * t * 255); c.cb[k + 3] = clampByte(B[3] * 255);
  c.par[k] = clampByte(P[0] * 255); c.par[k + 1] = clampByte(P[1] * 255); c.par[k + 2] = clampByte(P[2] * 255); c.par[k + 3] = clampByte(P[3] * 255);
  return i;
};
MeshBuilder.prototype.tri = function (i, j, k) {
  var c = this.cur;
  if (i > 65535 || j > 65535 || k > 65535) throw new Error('index out of 16-bit range');
  if (c.ni + 3 > c.idx.length) {     // 防御：begin 预留不足时自动扩容，绝不静默丢索引
    var ix = new Uint16Array(Math.max(c.idx.length * 2, c.ni + 3));
    ix.set(c.idx); c.idx = ix; c.icap = ix.length;
  }
  c.idx[c.ni++] = i; c.idx[c.ni++] = j; c.idx[c.ni++] = k;
};
// 平面着色三角形；给定外法线提示时自动纠正绕序；面积为零时跳过（避免零法线）
MeshBuilder.prototype.flatTri = function (a, b, c, st, hx, hy, hz, tint) {
  var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
  if (!(l > 1e-9)) return;
  nx /= l; ny /= l; nz /= l;
  if (hx !== undefined && nx * hx + ny * hy + nz * hz < 0) { var t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
  this.begin(3, 3);
  var i = this.v(a[0], a[1], a[2], nx, ny, nz, st, tint);
  this.v(b[0], b[1], b[2], nx, ny, nz, st, tint); this.v(c[0], c[1], c[2], nx, ny, nz, st, tint);
  this.tri(i, i + 1, i + 2);
};
MeshBuilder.prototype.flatQuad = function (a, b, c, d, st, hx, hy, hz, tint) {
  var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
  if (!(l > 1e-9)) {   // a、b、c 共线：改用 (c-a)×(d-a)
    var wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    nx = vy * wz - vz * wy; ny = vz * wx - vx * wz; nz = vx * wy - vy * wx; l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-9)) return;
  }
  nx /= l; ny /= l; nz /= l;
  if (hx !== undefined && nx * hx + ny * hy + nz * hz < 0) { var t = b; b = d; d = t; nx = -nx; ny = -ny; nz = -nz; }
  this.begin(4, 6);
  var i = this.v(a[0], a[1], a[2], nx, ny, nz, st, tint);
  this.v(b[0], b[1], b[2], nx, ny, nz, st, tint); this.v(c[0], c[1], c[2], nx, ny, nz, st, tint); this.v(d[0], d[1], d[2], nx, ny, nz, st, tint);
  this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
};
// 轴对齐盒；skip 位：1 底 2 顶 4 -x 8 +x 16 -z 32 +z
MeshBuilder.prototype.box = function (x0, y0, z0, x1, y1, z1, st, topSt, skip) {
  var s = skip || 0;
  if (!(s & 1)) this.flatQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], st, 0, -1, 0);
  if (!(s & 2)) this.flatQuad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], topSt || st, 0, 1, 0);
  if (!(s & 4)) this.flatQuad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], st, -1, 0, 0);
  if (!(s & 8)) this.flatQuad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], st, 1, 0, 0);
  if (!(s & 16)) this.flatQuad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], st, 0, 0, -1);
  if (!(s & 32)) this.flatQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], st, 0, 0, 1);
};
MeshBuilder.prototype.cbox = function (cx, cy, cz, sx, sy, sz, st, topSt, skip) {
  this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, st, topSt, skip);
};
// 绕 Y 旋转的盒（半尺寸）
MeshBuilder.prototype.obox = function (cx, cy, cz, hx, hy, hz, ang, st, topSt, skip) {
  var ca = Math.cos(ang), sa = Math.sin(ang), s = skip || 0;
  function P(lx, ly, lz) { return [cx + lx * ca + lz * sa, cy + ly, cz - lx * sa + lz * ca]; }
  var p000 = P(-hx, -hy, -hz), p100 = P(hx, -hy, -hz), p010 = P(-hx, hy, -hz), p110 = P(hx, hy, -hz),
    p001 = P(-hx, -hy, hz), p101 = P(hx, -hy, hz), p011 = P(-hx, hy, hz), p111 = P(hx, hy, hz);
  if (!(s & 1)) this.flatQuad(p000, p100, p101, p001, st, 0, -1, 0);
  if (!(s & 2)) this.flatQuad(p010, p110, p111, p011, topSt || st, 0, 1, 0);
  if (!(s & 4)) this.flatQuad(p000, p010, p011, p001, st, -ca, 0, sa);
  if (!(s & 8)) this.flatQuad(p100, p110, p111, p101, st, ca, 0, -sa);
  if (!(s & 16)) this.flatQuad(p000, p100, p110, p010, st, -sa, 0, -ca);
  if (!(s & 32)) this.flatQuad(p001, p101, p111, p011, st, sa, 0, ca);
};
// 两点间的圆台（平滑法线）
MeshBuilder.prototype.cyl = function (ax, ay, az, bx, by, bz, r0, r1, sides, st, capA, capB, tint) {
  var dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 1;
  dx /= L; dy /= L; dz /= L;
  var ux, uy, uz, wx, wy, wz;
  if (Math.abs(dy) < 0.999) { ux = -dz; uy = 0; uz = dx; } else { ux = 1; uy = 0; uz = 0; }
  var ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
  wx = dy * uz - dz * uy; wy = dz * ux - dx * uz; wz = dx * uy - dy * ux;
  var base = this.begin((sides + 1) * 2 + (capA ? sides + 1 : 0) + (capB ? sides + 1 : 0), sides * 6 + (capA ? sides * 3 : 0) + (capB ? sides * 3 : 0));
  var i, a, c, s;
  for (i = 0; i <= sides; i++) {
    a = i / sides * TAU; c = Math.cos(a); s = Math.sin(a);
    var nx = ux * c + wx * s, ny = uy * c + wy * s, nz = uz * c + wz * s;
    this.v(ax + nx * r0, ay + ny * r0, az + nz * r0, nx, ny, nz, st, tint);
    this.v(bx + nx * r1, by + ny * r1, bz + nz * r1, nx, ny, nz, st, tint);
  }
  for (i = 0; i < sides; i++) {
    var a0 = base + i * 2, b0 = a0 + 1, a1 = a0 + 2, b1 = a0 + 3;
    this.tri(a0, a1, b1); this.tri(a0, b1, b0);
  }
  var k;
  if (capA) {
    k = this.v(ax, ay, az, -dx, -dy, -dz, st, tint);
    for (i = 0; i < sides; i++) { a = i / sides * TAU; c = Math.cos(a); s = Math.sin(a);
      this.v(ax + (ux * c + wx * s) * r0, ay + (uy * c + wy * s) * r0, az + (uz * c + wz * s) * r0, -dx, -dy, -dz, st, tint); }
    for (i = 0; i < sides; i++) this.tri(k, k + 1 + ((i + 1) % sides), k + 1 + i);
  }
  if (capB) {
    k = this.v(bx, by, bz, dx, dy, dz, st, tint);
    for (i = 0; i < sides; i++) { a = i / sides * TAU; c = Math.cos(a); s = Math.sin(a);
      this.v(bx + (ux * c + wx * s) * r1, by + (uy * c + wy * s) * r1, bz + (uz * c + wz * s) * r1, dx, dy, dz, st, tint); }
    for (i = 0; i < sides; i++) this.tri(k, k + 1 + i, k + 1 + ((i + 1) % sides));
  }
};
// 旋转体；prof=[[r,y],...]，沿行进方向右侧为外法线；inward=true 时法线与绕序反向
MeshBuilder.prototype.lathe = function (cx, cy, cz, prof, sides, st, inward, tint) {
  var np = prof.length, n = np * (sides + 1), i, j, sgn = inward ? -1 : 1;
  var base = this.begin(n, (np - 1) * sides * 6);
  for (j = 0; j < np; j++) {
    var r = prof[j][0], y = prof[j][1], p0 = prof[Math.max(0, j - 1)], p1 = prof[Math.min(np - 1, j + 1)];
    var dr = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dr, dy) || 1;
    var nr = dy / l * sgn, ny = -dr / l * sgn;
    for (i = 0; i <= sides; i++) {
      var a = i / sides * TAU, c = Math.cos(a), s = Math.sin(a);
      this.v(cx + r * c, cy + y, cz + r * s, nr * c, ny, nr * s, st, tint);
    }
  }
  for (j = 0; j < np - 1; j++) for (i = 0; i < sides; i++) {
    var a0 = base + j * (sides + 1) + i, a1 = a0 + 1, b0 = a0 + sides + 1, b1 = b0 + 1;
    if (!inward) { this.tri(a0, b0, b1); this.tri(a0, b1, a1); } else { this.tri(a0, b1, b0); this.tri(a0, a1, b1); }
  }
};
// 沿 A→B 的方梁（w 宽、h 高）
MeshBuilder.prototype.beam = function (ax, ay, az, bx, by, bz, w, h, st, capA, capB, topSt) {
  var dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
  if (L < 1e-6) return;
  dx /= L; dy /= L; dz /= L;
  var sx = -dz, sy = 0, sz = dx, sl = Math.hypot(sx, sz);
  if (sl < 1e-4) { sx = 1; sz = 0; sl = 1; }
  sx /= sl; sz /= sl;
  var ux = sy * dz - sz * dy, uy = sz * dx - sx * dz, uz = sx * dy - sy * dx;
  var hw = w / 2, hh = h / 2;
  function P(e, a, b) { return [e[0] + sx * a * hw + ux * b * hh, e[1] + sy * a * hw + uy * b * hh, e[2] + sz * a * hw + uz * b * hh]; }
  var A = [ax, ay, az], B = [bx, by, bz];
  var a00 = P(A, -1, -1), a10 = P(A, 1, -1), a11 = P(A, 1, 1), a01 = P(A, -1, 1);
  var b00 = P(B, -1, -1), b10 = P(B, 1, -1), b11 = P(B, 1, 1), b01 = P(B, -1, 1);
  this.flatQuad(a01, a11, b11, b01, topSt || st, ux, uy, uz);
  this.flatQuad(a00, a10, b10, b00, st, -ux, -uy, -uz);
  this.flatQuad(a00, a01, b01, b00, st, -sx, -sy, -sz);
  this.flatQuad(a10, a11, b11, b10, st, sx, sy, sz);
  if (capA) this.flatQuad(a00, a10, a11, a01, st, -dx, -dy, -dz);
  if (capB) this.flatQuad(b00, b10, b11, b01, st, dx, dy, dz);
};
// 椭球叶团（平滑法线，顶亮底暗）；radial=true 时法线取"中心→顶点"的径向、par.z 存该顶点到中心的距离/4，
// 着色器据此把叶团精确缩向中心（沿法线等距收缩会让顶点翻到另一侧，残余反而变大）
MeshBuilder.prototype.blob = function (cx, cy, cz, rx, ry, rz, st, sub, rnd, jit, tBot, tTop, radial) {
  var ico = ICO[sub], nv = ico.v.length, nf = ico.f.length, base = this.begin(nv, nf * 3), i, p;
  for (i = 0; i < nv; i++) {
    p = ico.v[i];
    var k = 1 + jit * (rnd() * 2 - 1);
    var tint = lerp(tBot, tTop, p[1] * 0.5 + 0.5) * (0.93 + rnd() * 0.14);
    if (radial) {
      var ex = p[0] * rx * k, ey = p[1] * ry * k, ez = p[2] * rz * k, el = Math.hypot(ex, ey, ez) || 1;
      this.v(cx + ex, cy + ey, cz + ez, ex / el, ey / el, ez / el, { A: st.A, B: st.B, P: [st.P[0], st.P[1], el / 4, st.P[3]] }, tint);
    } else this.v(cx + p[0] * rx * k, cy + p[1] * ry * k, cz + p[2] * rz * k, p[0], p[1], p[2], st, tint);
  }
  for (i = 0; i < nf; i++) { var f = ico.f[i]; this.tri(base + f[0], base + f[1], base + f[2]); }
};
MeshBuilder.prototype.finalize = function () {
  return this.batches.map(function (c) {
    var n = c.n, nrm = new Int8Array(n * 4), i;
    for (i = 0; i < n; i++) {
      nrm[i * 4] = clamp(Math.round(c.nrm[i * 3] * 127), -127, 127);
      nrm[i * 4 + 1] = clamp(Math.round(c.nrm[i * 3 + 1] * 127), -127, 127);
      nrm[i * 4 + 2] = clamp(Math.round(c.nrm[i * 3 + 2] * 127), -127, 127);
    }
    var idx = c.idx.slice(0, c.ni);
    return { n: n, pos: c.pos.slice(0, n * 3), nrm: nrm, ca: c.ca.slice(0, n * 4), cb: c.cb.slice(0, n * 4), par: c.par.slice(0, n * 4), idx: idx, tris: idx.length / 3 };
  });
};
