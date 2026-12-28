// ---------- 屋顶（庑殿/攒尖）：曲面屋面、瓦垄、屋脊、椽子、积雪层 ----------
// side: 0 前(+z) 1 后(-z) 2 右(+x) 3 左(-x)；s∈[-1,1] 沿檐口，t∈[0,1] 檐口→屋脊
function roofP(o, side, s, t) {
  var w = o.hw + (o.r - o.hw) * t, dd = o.hd * (1 - t);
  var y = o.eaveY + (o.ridgeY - o.eaveY) * (o.curve * t + (1 - o.curve) * t * t) + o.up * Math.pow(Math.abs(s), 3) * (1 - t) * (1 - t);
  if (side === 0) return [s * w, y, dd];
  if (side === 1) return [-s * w, y, -dd];
  if (side === 2) return [w, y, -s * dd];
  return [-w, y, s * dd];
}
function roofN(o, side, s, t) {
  var e = 0.012;
  function cross(t0) {
    var a = roofP(o, side, Math.min(s + e, 1), t0), b = roofP(o, side, Math.max(s - e, -1), t0);
    var c = roofP(o, side, s, Math.min(t0 + e, 1)), d = roofP(o, side, s, Math.max(t0 - e, 0));
    var ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  }
  var n = cross(t), l = Math.hypot(n[0], n[1], n[2]);
  if (!(l > 1e-9)) {
    // 三角面在 t=1 处整行收拢成一点，切向量为零：改用稍低处的切向量求法线
    n = cross(Math.max(0, t - 0.03)); l = Math.hypot(n[0], n[1], n[2]);
    if (!(l > 1e-9)) return [0, 1, 0];
  }
  n[0] /= l; n[1] /= l; n[2] /= l;
  if (n[1] < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
  return n;
}
function roofSValues(ns) {
  var sv = [];
  for (var i = 0; i <= ns; i++) { var u = i / ns * 2 - 1; sv.push(u < 0 ? -Math.pow(-u, 0.8) : Math.pow(u, 0.8)); }
  return sv;
}
function tileRow(b, o, side, c0, tmax, nr) {
  var base = b.begin(5 * (nr + 1) + 12, nr * 24 + 12);
  var rowR = o.rowR || 0.09, st = o.stTileRow, j, q;
  var ax = side === 0 ? 1 : side === 1 ? -1 : 0, az = side === 0 ? 0 : side === 1 ? 0 : side === 2 ? -1 : 1;
  var sgn = side === 0 ? 1 : side === 1 ? -1 : side === 2 ? -1 : 1;
  function sAt(t) { return side < 2 ? sgn * c0 / (o.hw + (o.r - o.hw) * t) : sgn * c0 / (o.hd * (1 - t)); }
  var p0 = null, n0 = null;
  for (j = 0; j <= nr; j++) {
    var t = tmax * j / nr, s = sAt(t), p = roofP(o, side, s, t), n = roofN(o, side, s, t);
    if (j === 0) { p0 = p; n0 = n; }
    for (q = 0; q < 5; q++) {
      var ph = q / 4 * PI, c = Math.cos(ph), sn = Math.sin(ph);
      b.v(p[0] + ax * c * rowR + n[0] * sn * rowR * 1.2, p[1] + n[1] * sn * rowR * 1.2, p[2] + az * c * rowR + n[2] * sn * rowR * 1.2,
        ax * c + n[0] * sn, n[1] * sn, az * c + n[2] * sn, st);
    }
  }
  for (j = 0; j < nr; j++) for (q = 0; q < 4; q++) {
    var a = base + j * 5 + q, c2 = a + 5;
    b.tri(a, c2 + 1, a + 1); b.tri(a, c2, c2 + 1);
  }
  // 檐口瓦当
  var pu = roofP(o, side, sAt(0.05), 0.05), hx = p0[0] - pu[0], hy = p0[1] - pu[1], hz = p0[2] - pu[2];
  function pt(q) {
    var ph = q / 4 * PI, c = Math.cos(ph), sn = Math.sin(ph);
    return [p0[0] + ax * c * rowR + n0[0] * sn * rowR * 1.2, p0[1] + n0[1] * sn * rowR * 1.2, p0[2] + az * c * rowR + n0[2] * sn * rowR * 1.2];
  }
  for (q = 0; q < 4; q++) b.flatTri(p0, pt(q), pt(q + 1), st, hx, hy, hz);
}
function hipRoof(b, o) {
  var ns = o.ns || 14, nt = o.nt || 7, thick = o.thick || 0.28, sv = roofSValues(ns), i, j, k, side;
  var nside = (o.hw - o.r) > 0.05 ? 4 : 2;
  for (side = 0; side < nside; side++) {
    var half = side < 2 ? o.hw : o.hd, tile = o.tile || 0, nrow = 0;
    if (tile > 0) nrow = 2 * Math.floor((half - 0.3) / tile) + 1;
    var nv = (ns + 1) * (nt + 1) * 2 + ns * 4 + nrow * (5 * (nt + 1) + 12), ni = ns * nt * 12 + ns * 6 + nrow * (nt * 24 + 12);
    var base = b.begin(nv, ni), p, n;
    for (j = 0; j <= nt; j++) for (i = 0; i <= ns; i++) {
      p = roofP(o, side, sv[i], j / nt); n = roofN(o, side, sv[i], j / nt);
      b.v(p[0], p[1], p[2], n[0], n[1], n[2], o.stTile);
    }
    var ub = base + (ns + 1) * (nt + 1);
    for (j = 0; j <= nt; j++) for (i = 0; i <= ns; i++) {
      p = roofP(o, side, sv[i], j / nt); n = roofN(o, side, sv[i], j / nt);
      b.v(p[0], p[1] - thick, p[2], -n[0], -n[1], -n[2], o.stUnder);
    }
    for (j = 0; j < nt; j++) for (i = 0; i < ns; i++) {
      var a = base + j * (ns + 1) + i, c = a + ns + 1;
      b.tri(a, a + 1, c + 1); b.tri(a, c + 1, c);
      a = ub + j * (ns + 1) + i; c = a + ns + 1;
      b.tri(a, c + 1, a + 1); b.tri(a, c, c + 1);
    }
    var hx = side === 2 ? 1 : side === 3 ? -1 : 0, hz = side === 0 ? 1 : side === 1 ? -1 : 0;
    for (i = 0; i < ns; i++) {
      var p0 = roofP(o, side, sv[i], 0), p1 = roofP(o, side, sv[i + 1], 0);
      b.flatQuad(p0, p1, [p1[0], p1[1] - thick, p1[2]], [p0[0], p0[1] - thick, p0[2]], o.stFascia, hx, 0, hz);
    }
    if (tile > 0) {
      var n2 = Math.floor((half - 0.3) / tile);
      for (k = -n2; k <= n2; k++) {
        var c0 = k * tile, tmax = side < 2 ? ((o.hw - o.r) > 0.05 ? (o.hw - Math.abs(c0)) / (o.hw - o.r) : 1) : 1 - Math.abs(c0) / o.hd;
        tmax = Math.min(tmax, 0.97);
        if (tmax < 0.08) continue;
        tileRow(b, o, side, c0, tmax, nt);
      }
    }
  }
}
// 屋面积雪层：非雪季沿法线下沉并收成一点
function roofSnow(b, o) {
  var ns = o.ns || 14, nt = o.nt || 7, off = o.snowOff || 0.075, sv = roofSValues(ns), i, j, side;
  var st = mkStyle(0.96, 0.97, 1.0, K_SNOWCAP, 1, 0, 0, 0, off);
  var nside = (o.hw - o.r) > 0.05 ? 4 : 2;
  for (side = 0; side < nside; side++) {
    var base = b.begin((ns + 1) * (nt + 1) + ns * 4, ns * nt * 6 + ns * 6), p, n;
    for (j = 0; j <= nt; j++) for (i = 0; i <= ns; i++) {
      p = roofP(o, side, sv[i], j / nt); n = roofN(o, side, sv[i], j / nt);
      b.v(p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off, n[0], n[1], n[2], st);
    }
    for (j = 0; j < nt; j++) for (i = 0; i < ns; i++) {
      var a = base + j * (ns + 1) + i, c = a + ns + 1;
      b.tri(a, a + 1, c + 1); b.tri(a, c + 1, c);
    }
    var hx = side === 2 ? 1 : side === 3 ? -1 : 0, hz = side === 0 ? 1 : side === 1 ? -1 : 0;
    for (i = 0; i < ns; i++) {
      var p0 = roofP(o, side, sv[i], 0), p1 = roofP(o, side, sv[i + 1], 0), n0 = roofN(o, side, sv[i], 0), n1 = roofN(o, side, sv[i + 1], 0);
      b.flatQuad([p0[0] + n0[0] * off, p0[1] + n0[1] * off, p0[2] + n0[2] * off], [p1[0] + n1[0] * off, p1[1] + n1[1] * off, p1[2] + n1[2] * off], p1, p0, st, hx, 0.3, hz);
    }
  }
}
function roofRidges(b, o) {
  var st = o.stRidge, nseg = 8, i, k;
  if (o.r > 0.4 && !o.noMain) {
    var nr = Math.max(2, Math.round(o.r * 2 / 1.6)), xa, xb, ya, yb, span = o.r + 0.25;
    for (i = 0; i < nr; i++) {
      xa = -span + 2 * span * i / nr; xb = -span + 2 * span * (i + 1) / nr;
      ya = o.ridgeY + 0.06 + 0.42 * Math.pow(Math.abs(xa) / span, 3); yb = o.ridgeY + 0.06 + 0.42 * Math.pow(Math.abs(xb) / span, 3);
      b.beam(xa, ya, 0, xb, yb, 0, 0.42, 0.6, st, i === 0, i === nr - 1);
    }
    for (k = -1; k <= 1; k += 2) {   // 鸱吻
      var xe = k * (o.r + 0.12), ye = o.ridgeY + 0.45;
      b.obox(xe, ye + 0.38, 0, 0.27, 0.46, 0.2, 0, st);
      b.obox(xe - k * 0.2, ye + 0.98, 0, 0.2, 0.3, 0.16, 0, st);
      b.obox(xe - k * 0.44, ye + 1.27, 0, 0.17, 0.13, 0.13, 0, st);
    }
  }
  if ((o.hw - o.r) > 0.05) for (k = 0; k < 4; k++) {   // 垂脊
    var side = k < 2 ? 0 : 1, sgn = (k % 2 === 0) ? 1 : -1, prev = null;
    for (i = nseg; i >= 0; i--) {
      var p = roofP(o, side, sgn, i / nseg), pt = [p[0], p[1] + 0.12, p[2]];
      if (prev) b.beam(prev[0], prev[1], prev[2], pt[0], pt[1], pt[2], 0.34, 0.4, st, false, false);
      prev = pt;
    }
    var c = roofP(o, side, sgn, 0), c2 = roofP(o, side, sgn, 0.12);
    var dx = c[0] - c2[0], dz = c[2] - c2[2], dl = Math.hypot(dx, dz) || 1;
    dx /= dl; dz /= dl;
    b.beam(c[0], c[1] + 0.12, c[2], c[0] + dx * 0.55, c[1] + 0.62, c[2] + dz * 0.55, 0.26, 0.3, st, false, true);
    for (i = 1; i <= 3; i++) { var pb = roofP(o, side, sgn, 0.06 + i * 0.07); b.obox(pb[0], pb[1] + 0.5, pb[2], 0.1, 0.16, 0.1, 0, st); }
  }
}
function roofRafters(b, o) {
  var sp = o.rafter || 0.5, thick = o.thick || 0.28, st = o.stRafter, side, k;
  var nside = (o.hw - o.r) > 0.05 ? 4 : 2;
  for (side = 0; side < nside; side++) {
    var half = side < 2 ? o.hw : o.hd, n = Math.floor((half - 0.25) / sp);
    var sgn = side === 0 ? 1 : side === 1 ? -1 : side === 2 ? -1 : 1;
    var tA = 0.02, tB = side < 2 ? o.tw : o.tz;
    if (!(tB > tA)) continue;
    for (k = -n; k <= n; k++) {
      var c0 = k * sp;
      var sA = side < 2 ? sgn * c0 / (o.hw + (o.r - o.hw) * tA) : sgn * c0 / (o.hd * (1 - tA));
      var sB = side < 2 ? sgn * c0 / (o.hw + (o.r - o.hw) * tB) : sgn * c0 / (o.hd * (1 - tB));
      sA = clamp(sA, -1, 1); sB = clamp(sB, -1, 1);
      var pA = roofP(o, side, sA, tA), pB = roofP(o, side, sB, tB);
      b.beam(pA[0], pA[1] - thick - 0.07, pA[2], pB[0], pB[1] - thick - 0.07, pB[2], 0.11, 0.12, st, true, false);
    }
  }
}
function roofOpts(hw, hd, r, eaveY, RH, up, tile) {
  return {
    hw: hw, hd: hd, r: r, eaveY: eaveY, ridgeY: eaveY + RH, up: up, curve: 0.5, thick: 0.28, tile: tile, rowR: 0.09,
    ns: 14, nt: 7, stTile: ST.tile, stTileRow: ST.tileRow, stUnder: ST.roofUnder, stFascia: ST.woodDark, stRidge: ST.ridge, stRafter: ST.woodDark
  };
}

// ---------- 木构与石作小件 ----------
function column(b, x, y0, z, H, R) {
  b.cyl(x, y0, z, x, y0 + 0.2, z, R * 1.5, R * 1.35, 10, ST.stone, false, true);
  b.cyl(x, y0 + 0.2, z, x, y0 + H, z, R, R * 0.94, 10, ST.woodRed, false, false);
}
// 斗拱：ang 为出挑方向（0=+z, π/2=+x），s 为尺度；顶面约在 y+1.01s
function bracket(b, x, y, z, ang, s) {
  var ca = Math.cos(ang), sa = Math.sin(ang), q;
  function P(lx, ly, lz) { return [x + (lx * ca + lz * sa) * s, y + ly * s, z + (-lx * sa + lz * ca) * s]; }
  var A = ST.beamTeal, B = ST.beamBlue, G = ST.gold, k;
  q = P(0, 0.14, 0); b.obox(q[0], q[1], q[2], 0.25 * s, 0.14 * s, 0.25 * s, ang, B, null, 1);
  q = P(0, 0.39, 0); b.obox(q[0], q[1], q[2], 0.62 * s, 0.11 * s, 0.11 * s, ang, A, null, 1);
  q = P(0, 0.39, 0.1); b.obox(q[0], q[1], q[2], 0.11 * s, 0.11 * s, 0.66 * s, ang, A, null, 1);
  for (k = -1; k <= 1; k += 2) { q = P(k * 0.5, 0.57, 0); b.obox(q[0], q[1], q[2], 0.13 * s, 0.08 * s, 0.13 * s, ang, G, null, 1); }
  q = P(0, 0.57, 0.62); b.obox(q[0], q[1], q[2], 0.13 * s, 0.08 * s, 0.13 * s, ang, G, null, 1);
  q = P(0, 0.75, 0); b.obox(q[0], q[1], q[2], 0.9 * s, 0.1 * s, 0.1 * s, ang, A, null, 1);
  q = P(0, 0.75, 0.3); b.obox(q[0], q[1], q[2], 0.1 * s, 0.1 * s, 0.56 * s, ang, A, null, 1);
  q = P(0, 0.93, 0.86); b.obox(q[0], q[1], q[2], 0.13 * s, 0.08 * s, 0.13 * s, ang, G, null, 1);
}
// 踏跺：dir 0:+z 1:+x 2:-z 3:-x，从 vTop（台沿）向外下行
function stairsDir(b, dir, w, vTop, h, n, st, stTop) {
  var run = 0.36, rise = h / n, i, k;
  function X(u, v) { return dir === 0 ? u : dir === 1 ? v : dir === 2 ? -u : -v; }
  function Z(u, v) { return dir === 0 ? v : dir === 1 ? -u : dir === 2 ? -v : u; }
  function bx(u0, v0, u1, v1, y0, y1, s, ts) {
    var xa = X(u0, v0), xb = X(u1, v1), za = Z(u0, v0), zb = Z(u1, v1);
    b.box(Math.min(xa, xb), y0, Math.min(za, zb), Math.max(xa, xb), y1, Math.max(za, zb), s, ts, 1);
  }
  for (i = 0; i < n - 1; i++) bx(-w / 2, vTop + i * run, w / 2, vTop + (i + 1) * run, -0.3, h - (i + 1) * rise, st, stTop);
  for (k = -1; k <= 1; k += 2) {
    var u = k * (w / 2 + 0.2), v1 = vTop + (n - 1) * run + 0.15;
    b.beam(X(u, vTop - 0.05), h + 0.1, Z(u, vTop - 0.05), X(u, v1), 0.08, Z(u, v1), 0.36, 0.3, st, true, true);
  }
}
function rail(b, x0, z0, x1, z1, y, st) {
  var L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.7)), i;
  for (i = 0; i <= n; i++) {
    var t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t);
    b.box(x - 0.1, y, z - 0.1, x + 0.1, y + 1.0, z + 0.1, st, null, 1);
    b.cbox(x, y + 1.1, z, 0.24, 0.2, 0.24, ST.stoneTop, ST.stoneTop, 1);
  }
  b.beam(x0, y + 0.42, z0, x1, y + 0.42, z1, 0.08, 0.52, st, false, false);
  b.beam(x0, y + 0.84, z0, x1, y + 0.84, z1, 0.14, 0.12, ST.stoneTop, false, false);
}
// 棂格：位于 z 平面、朝 dir 方向
function lattice(b, xa, xb, ya, yb, z, dir, stBar, stBack, cell) {
  var zb = z - dir * 0.03, zf = z + dir * 0.02, zf2 = z + dir * 0.028;
  b.flatQuad([xa, ya, zb], [xb, ya, zb], [xb, yb, zb], [xa, yb, zb], stBack, 0, 0, dir);
  var nx = Math.max(1, Math.round((xb - xa) / cell)), ny = Math.max(1, Math.round((yb - ya) / (cell * 1.15)));
  var i, x, y, w = 0.02, skipBack = dir > 0 ? 16 : 32;
  for (i = 1; i < nx; i++) { x = lerp(xa, xb, i / nx); b.box(x - w, ya, Math.min(zb, zf), x + w, yb, Math.max(zb, zf), stBar, null, 1 | 2 | skipBack); }
  for (i = 1; i < ny; i++) { y = lerp(ya, yb, i / ny); b.box(xa, y - w, Math.min(zb, zf2), xb, y + w, Math.max(zb, zf2), stBar, null, 1 | 2 | 4 | 8); }
}
function doorLeaf(b, xa, xb, y0, y1, z, dir) {
  var R = ST.woodRed, z0 = Math.min(z - dir * 0.05, z + dir * 0.05), z1 = Math.max(z - dir * 0.05, z + dir * 0.05);
  b.box(xa, y0, z0, xa + 0.07, y1, z1, R, null, 1 | 2);
  b.box(xb - 0.07, y0, z0, xb, y1, z1, R, null, 1 | 2);
  b.box(xa + 0.07, y0, z0 + 0.01, xb - 0.07, y0 + 0.1, z1 - 0.01, R, null, 1 | 4 | 8);
  b.box(xa + 0.07, y1 - 0.08, z0 + 0.01, xb - 0.07, y1, z1 - 0.01, R, null, 2 | 4 | 8);
  var ym = y0 + (y1 - y0) * 0.33;
  b.box(xa + 0.07, y0 + 0.1, Math.min(z - dir * 0.02, z + dir * 0.02), xb - 0.07, ym, Math.max(z - dir * 0.02, z + dir * 0.02), ST.woodPanel, null, 1 | 2 | 4 | 8);
  b.box(xa + 0.07, ym, z0 + 0.01, xb - 0.07, ym + 0.09, z1 - 0.01, R, null, 4 | 8);
  lattice(b, xa + 0.07, xb - 0.07, ym + 0.09, y1 - 0.08, z, dir, R, ST.paper, 0.21);
}
// 立面：bays[i] = 'door' | 'window' | 'wall' | 'open'
function facade(b, o, xs, z, y0, yl, R, dir) {
  var yDoor = y0 + (o.doorH || 3.1), k, i;
  for (i = 0; i < xs.length - 1; i++) {
    var xa = xs[i] + R * 0.7, xb = xs[i + 1] - R * 0.7, type = o.bays[i], w = xb - xa;
    var zA = Math.min(z - dir * 0.09, z + dir * 0.09), zB = Math.max(z - dir * 0.09, z + dir * 0.09);
    var zC = Math.min(z - dir * 0.16, z + dir * 0.16), zD = Math.max(z - dir * 0.16, z + dir * 0.16);
    if (type === 'door') {
      b.box(xa, y0, zA, xb, y0 + 0.16, zB, ST.woodDark, null, 1);
      b.box(xa, yDoor, zA, xb, yDoor + 0.14, zB, ST.woodRed, null, 2 | 4 | 8);
      var n = Math.max(2, Math.round(w / 0.98)), lw = w / n;
      for (k = 0; k < n; k++) doorLeaf(b, xa + k * lw + 0.01, xa + (k + 1) * lw - 0.01, y0 + 0.16, yDoor, z, dir);
    } else if (type === 'window') {
      b.box(xa, y0, zC, xb, y0 + 1.05, zD, ST.brick, null, 1 | 2);
      b.box(xa, y0 + 1.05, Math.min(z - dir * 0.2, z + dir * 0.2), xb, y0 + 1.15, Math.max(z - dir * 0.2, z + dir * 0.2), ST.stone, ST.stoneTop);
      b.box(xa, yDoor, zA, xb, yDoor + 0.14, zB, ST.woodRed, null, 2 | 4 | 8);
      var n2 = Math.max(2, Math.round(w / 1.05)), lw2 = w / n2;
      for (k = 0; k < n2; k++) {
        var l0 = xa + k * lw2, l1 = l0 + lw2;
        b.box(l0, y0 + 1.15, zA, l0 + 0.06, yDoor, zB, ST.woodRed, null, 1 | 2);
        if (k === n2 - 1) b.box(l1 - 0.06, y0 + 1.15, zA, l1, yDoor, zB, ST.woodRed, null, 1 | 2);
        lattice(b, l0 + 0.06, (k === n2 - 1 ? l1 - 0.06 : l1), y0 + 1.15, yDoor, z, dir, ST.woodRed, ST.paper, 0.22);
      }
    } else if (type === 'wall') {
      b.box(xa, y0, Math.min(z - dir * 0.15, z + dir * 0.15), xb, yl, Math.max(z - dir * 0.15, z + dir * 0.15), o.stWall || ST.wallRed, null, 1 | 2);
    } else if (type === 'open') {   // 敞开的门洞：两扇门向内开启
      var leafW = w / 2 - 0.04, r, c2;
      for (k = -1; k <= 1; k += 2) {
        var xe = k < 0 ? xa : xb, xi = xe - k * 0.09;
        b.box(Math.min(xe, xi), y0 + 0.04, Math.min(z - dir * leafW, z), Math.max(xe, xi), yDoor, Math.max(z - dir * leafW, z), ST.woodRed, null, 1 | 2);
        for (r = 0; r < 4; r++) for (c2 = 0; c2 < 4; c2++) {
          var yy = y0 + 0.5 + r * (yDoor - y0 - 0.9) / 3, zz = z - dir * (0.3 + c2 * (leafW - 0.6) / 3);
          if (k < 0) b.box(xi, yy - 0.05, zz - 0.05, xi + 0.035, yy + 0.05, zz + 0.05, ST.gold, null, 4);
          else b.box(xi - 0.035, yy - 0.05, zz - 0.05, xi, yy + 0.05, zz + 0.05, ST.gold, null, 8);
        }
      }
    }
    if (type === 'door' || type === 'window') lattice(b, xa, xb, yDoor + 0.14, yl, z, dir, ST.woodRed, ST.paper, 0.27);
  }
}
