// ---------- 树木：雪松（分层枝盘 + 枝头积雪）、古松、樱/枫/银杏 ----------
// 雪松的一根枝：菱形枝盘（上表面 + 龙骨底）+ 上方缩进的雪盖
function frond(b, bx, by, bz, dx, dz, L, wr, th, droop, sway, phase, rnd) {
  var w = L * wr, px = -dz, pz = dx, i;
  var stT = deriveStyle(ST.cedarTop, sway, phase), stB = deriveStyle(ST.cedarBot, sway, phase), stS = deriveStyle(ST.snow, sway, phase, 0, 0.1);
  b.begin(15, 36);
  var rim = [
    [bx, by, bz],
    [bx + dx * L * 0.42 + px * w, by - droop * 0.3, bz + dz * L * 0.42 + pz * w],
    [bx + dx * L, by - droop, bz + dz * L],
    [bx + dx * L * 0.42 - px * w, by - droop * 0.3, bz + dz * L * 0.42 - pz * w]
  ];
  var ct = [bx + dx * L * 0.4, by + th - droop * 0.2, bz + dz * L * 0.4];
  var cb = [bx + dx * L * 0.45, by - th * 0.8 - droop * 0.25, bz + dz * L * 0.45];
  var it = b.v(ct[0], ct[1], ct[2], 0, 1, 0, stT), ib = b.v(cb[0], cb[1], cb[2], 0, -1, 0, stB), ti = [], bi = [], ki = [];
  var kc = b.v(ct[0], ct[1] + 0.17, ct[2], 0, 1, 0, stS), s = 0.6;
  for (i = 0; i < 4; i++) {
    var q = rim[i], ox = q[0] - ct[0], oz = q[2] - ct[2], ol = Math.hypot(ox, oz) || 1;
    ti.push(b.v(q[0], q[1], q[2], ox / ol * 0.8, 0.6, oz / ol * 0.8, stT));
    bi.push(b.v(q[0], q[1], q[2], ox / ol * 0.8, -0.6, oz / ol * 0.8, stB));
    ki.push(b.v(ct[0] + ox * s, ct[1] + (q[1] - ct[1]) * s + 0.06, ct[2] + oz * s, ox / ol * 0.5, 0.86, oz / ol * 0.5, stS));
  }
  for (i = 0; i < 4; i++) {
    var j = (i + 1) % 4;
    b.tri(it, ti[i], ti[j]); b.tri(ib, bi[j], bi[i]); b.tri(kc, ki[i], ki[j]);
  }
}
// 一层星形枝盘：n 根枝向外下垂，中心微拱；capN>0 时带雪盖（capN=m 星形 / capN=n 圆盖）
function starSkirt(b, x, y, z, R, n, sway, phase, rnd, capN) {
  var stT = deriveStyle(ST.cedarTop, sway, phase), stB = deriveStyle(ST.cedarBot, sway, phase), stS = deriveStyle(ST.snow, sway, phase, 0, 0.09);
  var a0 = rnd() * TAU, m = n * 2, i, a, rr, px, py, pz, nx, nz;
  b.begin(m * 2 + 2 + (capN ? capN + 1 : 0), m * 6 + (capN ? capN * 3 : 0));
  var droop = R * 0.3;
  var top = b.v(x, y + R * 0.1, z, 0, 1, 0, stT), bot = b.v(x, y - R * 0.28, z, 0, -1, 0, stB), rimT = [], rimB = [];
  for (i = 0; i < m; i++) {
    a = a0 + i * TAU / m;
    var outer = (i % 2 === 0);
    rr = outer ? R * (0.92 + rnd() * 0.16) : R * (0.42 + rnd() * 0.1);
    px = x + Math.cos(a) * rr; pz = z + Math.sin(a) * rr; py = y - droop * (outer ? 1 : 0.35) * (0.8 + rnd() * 0.4);
    nx = Math.cos(a); nz = Math.sin(a);
    rimT.push(b.v(px, py, pz, nx * 0.8, 0.6, nz * 0.8, stT));
    rimB.push(b.v(px, py, pz, nx * 0.8, -0.6, nz * 0.8, stB));
  }
  for (i = 0; i < m; i++) { var j = (i + 1) % m; b.tri(top, rimT[j], rimT[i]); b.tri(bot, rimB[i], rimB[j]); }
  if (capN) {
    var cc = b.v(x, y + R * 0.1 + 0.13, z, 0, 1, 0, stS), cr = [];
    for (i = 0; i < capN; i++) {
      a = a0 + i * TAU / capN;
      if (capN === m) {
        var o2 = (i % 2 === 0), s2 = 0.64;
        rr = (o2 ? R * 0.95 : R * 0.46) * s2; py = y + R * 0.1 + (o2 ? -(droop + R * 0.1) : -(droop * 0.35 + R * 0.1)) * s2 + 0.06;
      } else { rr = R * 0.5; py = y + R * 0.1 - (droop * 0.35 + R * 0.1) * 0.5 + 0.06; }
      cr.push(b.v(x + Math.cos(a) * rr, py, z + Math.sin(a) * rr, Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5, stS));
    }
    for (i = 0; i < capN; i++) b.tri(cc, cr[(i + 1) % capN], cr[i]);
  }
}
function coneSkirt(b, x, y, z, R, hh, n, phase, f) {
  var stT = deriveStyle(ST.cedarFar, 0.1 + 0.4 * f, phase), stB = deriveStyle(ST.cedarBot, 0.1 + 0.4 * f, phase), i;
  b.begin(n * 2 + 2, n * 6);
  var top = b.v(x, y + hh, z, 0, 1, 0, stT), bot = b.v(x, y - hh * 0.12, z, 0, -1, 0, stB), rim = [];
  for (i = 0; i < n; i++) {
    var a = i * TAU / n + phase * TAU;
    rim.push(b.v(x + Math.cos(a) * R, y, z + Math.sin(a) * R, Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8, stT));
  }
  for (i = 0; i < n; i++) { var j = (i + 1) % n; b.tri(top, rim[j], rim[i]); b.tri(bot, rim[i], rim[j]); }
}
// 雪松：返回若干可停鸟的枝头位置
function cedarTree(b, t) {
  var rnd = mkRng(t.seed), h = t.h, x = t.x, z = t.z, y0 = t.y - 0.4, phase = rnd();
  var r0 = h * 0.02 + 0.1, perches = [], k, j, m;
  b.setXf(0, 0, 0, 0);
  b.cyl(x, y0, z, x, y0 + h * 0.96, z, r0, r0 * 0.12, t.zone === 2 ? 4 : 6, deriveStyle(ST.bark, 0, phase), false, false);
  var crownR = h * (0.19 + rnd() * 0.05), yb = y0 + h * (0.18 + rnd() * 0.06);
  if (t.zone === 2) {
    for (k = 0; k < 5; k++) {
      var f2 = k / 5, yk2 = lerp(yb, y0 + h * 0.95, f2), Rk = crownR * (1.15 - f2 * 0.95);
      coneSkirt(b, x, yk2, z, Rk, h * 0.3 * (1 - f2 * 0.35), 6, phase + k * 0.37, f2);
    }
    perches.push([x + crownR * 0.5, yb + h * 0.1, z]);
    return perches;
  }
  var near = t.zone === 0, tiers = near ? 7 : 5;
  for (k = 0; k < tiers; k++) {
    var f = k / (tiers - 1), yk = lerp(yb, y0 + h * 0.92, Math.pow(f, 0.92)), Rk = crownR * (1.02 - f * 0.9) * (0.9 + rnd() * 0.2);
    var sway = 0.08 + 0.5 * f, a0 = rnd() * TAU;
    if (near && t.d < 9) {
      var nb = f < 0.7 ? 6 : 5;
      for (j = 0; j < nb; j++) {
        var a = a0 + j * TAU / nb + (rnd() - 0.5) * 0.25, L = Rk * (0.9 + rnd() * 0.25), dx = Math.cos(a), dz = Math.sin(a);
        frond(b, x, yk, z, dx, dz, L, 0.36, 0.16, L * 0.3, sway, phase, rnd);
        for (m = -1; m <= 1; m += 2) {
          var a2 = a + m * (0.55 + rnd() * 0.2), L2 = L * (0.5 + rnd() * 0.15);
          frond(b, x + dx * L * 0.28, yk - L * 0.04, z + dz * L * 0.28, Math.cos(a2), Math.sin(a2), L2, 0.36, 0.14, L2 * 0.3, sway, phase, rnd);
        }
        if (f > 0.3) perches.push([x + dx * L * 0.6, yk - L * 0.3 * 0.42 + 0.22, z + dz * L * 0.6]);
      }
    } else {
      starSkirt(b, x, yk, z, Rk, near ? 6 : 5, sway, phase, rnd, near ? 12 : 5);
      var pa = a0 + (Math.floor(rnd() * 6)) * TAU / 6;
      if (f > 0.3) perches.push([x + Math.cos(pa) * Rk * 0.66, yk - Rk * 0.2 + 0.22, z + Math.sin(pa) * Rk * 0.66]);
    }
  }
  b.cyl(x, y0 + h * 0.9, z, x, y0 + h * 1.02, z, crownR * 0.16, 0.02, 5, deriveStyle(ST.cedarTip, 0.5, phase), false, false);
  return perches;
}
// 古松的针叶层：扁平七边形叶盘 + 雪盖
function pinePad(b, cx, cy, cz, rx, rz, th, sway, phase, rnd) {
  var stT = deriveStyle(ST.pineTop, sway, phase), stB = deriveStyle(ST.pineBot, sway, phase), stS = deriveStyle(ST.snow, sway, phase, 0, 0.09);
  var n = 7, a0 = rnd() * TAU, cs = 0.62, i, a, jr;
  b.begin(n * 3 + 3, n * 9);
  var top = b.v(cx, cy + th, cz, 0, 1, 0, stT), bot = b.v(cx, cy - th * 0.45, cz, 0, -1, 0, stB), cc = b.v(cx, cy + th + 0.12, cz, 0, 1, 0, stS);
  var rimT = [], rimB = [], cr = [];
  for (i = 0; i < n; i++) {
    a = a0 + i * TAU / n; jr = 0.82 + rnd() * 0.36;
    var px = cx + Math.cos(a) * rx * jr, pz = cz + Math.sin(a) * rz * jr, py = cy + (rnd() - 0.5) * 0.08;
    rimT.push(b.v(px, py, pz, Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8, stT));
    rimB.push(b.v(px, py - 0.04, pz, Math.cos(a) * 0.8, -0.6, Math.sin(a) * 0.8, stB));
    cr.push(b.v(cx + (px - cx) * cs, cy + (py - cy) * cs + th * (1 - cs) + 0.06, cz + (pz - cz) * cs, Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5, stS));
  }
  for (i = 0; i < n; i++) { var j = (i + 1) % n; b.tri(top, rimT[j], rimT[i]); b.tri(bot, rimB[i], rimB[j]); b.tri(cc, cr[j], cr[i]); }
}
function pineTree(b, x, y, z, h, seed) {
  var rnd = mkRng(seed), phase = rnd(), perches = [], i, k, q;
  b.setXf(0, 0, 0, 0);
  var pts = [], px = x, pz = z, py = y - 0.3, lx = (rnd() - 0.5) * 0.3, lz = (rnd() - 0.5) * 0.3, nseg = 5;
  for (i = 0; i <= nseg; i++) { pts.push([px, py, pz]); var f0 = i / nseg; py += h / nseg; px += lx * h / nseg * (0.4 + f0); pz += lz * h / nseg * (0.4 + f0); }
  for (i = 0; i < nseg; i++) {
    var r0 = (0.3 - 0.2 * i / nseg) * (h / 8), r1 = (0.3 - 0.2 * (i + 1) / nseg) * (h / 8);
    b.cyl(pts[i][0], pts[i][1], pts[i][2], pts[i + 1][0], pts[i + 1][1], pts[i + 1][2], r0, r1, 7, deriveStyle(ST.pineBark, 0.04 * i, phase), false, i === nseg - 1);
  }
  var nlimb = 7;
  for (k = 0; k < nlimb; k++) {
    var f = 0.36 + 0.6 * (k + rnd() * 0.5) / nlimb, idx = Math.min(nseg - 1, Math.floor(f * nseg)), ft = f * nseg - idx;
    var o = [lerp(pts[idx][0], pts[idx + 1][0], ft), lerp(pts[idx][1], pts[idx + 1][1], ft), lerp(pts[idx][2], pts[idx + 1][2], ft)];
    var a = k * 2.4 + rnd() * 0.7, L = (2.3 + rnd() * 2.0) * (1.15 - f * 0.5) * (h / 8), dx = Math.cos(a), dz = Math.sin(a);
    var m1 = [o[0] + dx * L * 0.5, o[1] + L * 0.13, o[2] + dz * L * 0.5], m2 = [o[0] + dx * L, o[1] + L * 0.1, o[2] + dz * L];
    var stL = deriveStyle(ST.pineBark, 0.25, phase), rr = 0.1 * (1.2 - f * 0.5) * (h / 8);
    b.cyl(o[0], o[1], o[2], m1[0], m1[1], m1[2], rr, rr * 0.62, 5, stL, false, false);
    b.cyl(m1[0], m1[1], m1[2], m2[0], m2[1], m2[2], rr * 0.62, rr * 0.3, 5, stL, false, false);
    var np = 3 + (rnd() * 2 | 0), sway = 0.15 + 0.4 * f;
    for (q = 0; q < np; q++) {
      var t = 0.3 + 0.7 * q / (np - 1), c = t < 0.5 ? [lerp(o[0], m1[0], t * 2), lerp(o[1], m1[1], t * 2), lerp(o[2], m1[2], t * 2)] : [lerp(m1[0], m2[0], t * 2 - 1), lerp(m1[1], m2[1], t * 2 - 1), lerp(m1[2], m2[2], t * 2 - 1)];
      var side = q === np - 1 ? 0 : (q % 2 === 0 ? 1 : -1) * L * 0.2;
      var pr = (0.8 + rnd() * 0.5) * (1.1 - 0.3 * t) * L * 0.36;
      pinePad(b, c[0] - dz * side, c[1] + 0.14, c[2] + dx * side, pr, pr * (0.62 + rnd() * 0.22), 0.2, sway, phase, rnd);
      if (q === np - 1) perches.push([c[0], c[1] + 0.42, c[2]]);
    }
  }
  pinePad(b, pts[nseg][0], pts[nseg][1], pts[nseg][2], 1.15 * (h / 8), 0.95 * (h / 8), 0.28, 0.55, phase, rnd);
  return perches;
}
// 落叶树：枝干 + 叶团（K_DECID，A=秋色 B=春色；冬季叶团沿法线收拢消失，枝干积雪）
function decidTree(b, x, y, z, h, seed, colA, colB, lod) {
  var rnd = mkRng(seed), phase = rnd();
  var stB0 = deriveStyle(ST.bark, 0.03, phase), stB1 = deriveStyle(ST.bark, 0.2, phase), stB2 = deriveStyle(ST.bark, 0.45, phase);
  var base = { A: [colA[0], colA[1], colA[2], K_DECID], B: [colB[0], colB[1], colB[2], 0.5], P: [0, 0, 0, 0] };
  b.setXf(0, 0, 0, 0);
  var th = h * 0.4, la = rnd() * TAU, lean = (rnd() - 0.5) * 0.3;
  var tx = x + Math.cos(la) * lean * th, tz = z + Math.sin(la) * lean * th, ty = y + th, r0 = h * 0.032 + 0.07;
  b.cyl(x, y - 0.3, z, tx, ty, tz, r0, r0 * 0.7, lod ? 5 : 7, stB0, false, false);
  function blobAt(px, py, pz, r) {
    var st = deriveStyle(base, 0.2 + 0.5 * clamp((py - y) / h, 0, 1), phase, r / 4, 0);
    b.blob(px, py, pz, r * (0.9 + rnd() * 0.25), r * (0.68 + rnd() * 0.2), r * (0.9 + rnd() * 0.25), st, lod ? 0 : 1, rnd, 0.16, 0.74, 1.08, true);
  }
  function limb(ox, oy, oz, a, el, L, r, depth) {
    var ce = Math.cos(el), ex = ox + Math.cos(a) * ce * L, ey = oy + Math.sin(el) * L, ez = oz + Math.sin(a) * ce * L;
    b.cyl(ox, oy, oz, ex, ey, ez, r, r * 0.62, depth === 0 ? 5 : 4, depth === 0 ? stB1 : stB2, false, false);
    if (depth >= 2) { blobAt(ex, ey + r * 2, ez, h * (0.13 + rnd() * 0.05)); return; }
    var n = depth === 0 ? 3 : 2 + (rnd() < 0.5 ? 1 : 0);
    for (var i = 0; i < n; i++) limb(ex, ey, ez, a + (i - (n - 1) / 2) * (1.0 + rnd() * 0.35) + (rnd() - 0.5) * 0.5, el + (rnd() - 0.3) * 0.75, L * (0.62 + rnd() * 0.22), r * 0.62, depth + 1);
    if (depth === 1 && rnd() < 0.5) blobAt(ex, ey + 0.3, ez, h * 0.12);
  }
  var nb = 4 + (rnd() * 2 | 0);
  for (var k = 0; k < nb; k++) limb(tx, ty, tz, k * TAU / nb + rnd() * 0.8, 0.55 + rnd() * 0.5, h * 0.3 * (0.85 + rnd() * 0.4), r0 * 0.6, 0);
  blobAt(tx, ty + h * 0.12, tz, h * 0.17);
}
var LEAF = {
  cherry: { A: [0.80, 0.42, 0.16], B: [0.98, 0.74, 0.82] },
  maple: { A: [0.82, 0.16, 0.09], B: [0.45, 0.62, 0.25] },
  ginkgo: { A: [0.93, 0.72, 0.16], B: [0.50, 0.66, 0.28] }
};
function buildForest(b) {
  var rnd = mkRng(20241212), trees = [], tries = 0, i, t;
  b.setXf(0, 0, 0, 0);
  while (tries++ < 40000 && trees.length < 760) {
    var x = (rnd() * 2 - 1) * 132, z = (rnd() * 2 - 1) * 132, d = outsideDist(x, z);
    if (d < 4.5) continue;
    if (Math.abs(x) < 12 && z > 24) continue;
    var dp = Math.hypot(x - WORLD.pagX, z - WORLD.pagZ);
    if (dp < 9) continue;
    var zone = d < 18 ? 0 : d < 60 ? 1 : 2;
    if (zone === 2 && dp < 16) continue;
    var minD = zone === 0 ? 5.4 : zone === 1 ? 7.6 : 10.5, ok = true;
    for (i = 0; i < trees.length; i++) { t = trees[i]; var dx = t.x - x, dz = t.z - z; if (dx * dx + dz * dz < minD * minD) { ok = false; break; } }
    if (!ok) continue;
    var dens = 0.62 + 0.38 * vnoise2(x * 0.035, z * 0.035, 77);
    if (zone === 2 && dp < 26) dens *= 0.4;
    if (rnd() > dens) continue;
    trees.push({ x: x, z: z, y: terrainH(x, z), d: d, zone: zone, h: 13 + rnd() * 9 + (zone === 2 ? 3 : 0), seed: (rnd() * 1e9) | 0 });
  }
  for (i = 0; i < trees.length; i++) trees[i].perches = cedarTree(b, trees[i]);
  // 庭院与林缘的落叶树
  var DEC = [[10.5, 12.5, 7.2, 'cherry', 0], [-6.5, 20, 6.6, 'cherry', 0], [-18.5, -9.5, 7.0, 'cherry', 0],
    [6.5, 19, 7.6, 'maple', 0], [18.5, -10, 7.8, 'maple', 0], [-17.5, 15.5, 7.2, 'maple', 0], [16.5, 11, 9.0, 'ginkgo', 0]];
  var kinds = ['cherry', 'maple', 'maple', 'ginkgo', 'cherry'], n = 0, guard = 0;
  while (n < 16 && guard++ < 4000) {
    var sx = (rnd() * 2 - 1) * 60, sz = (rnd() * 2 - 1) * 60, sd = outsideDist(sx, sz);
    if (sd < 2.5 || sd > 17) continue;
    if (Math.abs(sx) < 13 && sz > 24) continue;
    if (Math.hypot(sx - WORLD.pagX, sz - WORLD.pagZ) < 14) continue;
    var good = true;
    for (i = 0; i < trees.length; i++) { t = trees[i]; var ex = t.x - sx, ez = t.z - sz; if (ex * ex + ez * ez < 20) { good = false; break; } }
    if (!good) continue;
    DEC.push([sx, sz, 6.5 + rnd() * 3.5, kinds[n % kinds.length], 1]); n++;
  }
  for (i = 0; i < DEC.length; i++) {
    var dd = DEC[i], yy = dd[4] ? terrainH(dd[0], dd[1]) : 0.04, lc = LEAF[dd[3]];
    decidTree(b, dd[0], yy, dd[1], dd[2], 7000 + i * 131, lc.A, lc.B, dd[4]);
  }
  // 庭院古松
  var pines = [pineTree(b, 17.6, 0.04, 19.4, 8.6, 911), pineTree(b, -17.4, 0.04, 20.2, 7.4, 977)];
  // 散石
  for (i = 0; i < 70; i++) {
    var rx = (rnd() * 2 - 1) * 110, rz = (rnd() * 2 - 1) * 110, rd = outsideDist(rx, rz);
    if (rd < 1.5 || (Math.abs(rx) < 4.5 && rz > 24)) continue;
    var rs = 0.4 + rnd() * 1.1;
    b.blob(rx, terrainH(rx, rz) + rs * 0.15, rz, rs * (0.8 + rnd() * 0.6), rs * (0.5 + rnd() * 0.4), rs * (0.8 + rnd() * 0.6), ST.rock, 0, rnd, 0.22, 0.8, 1.05);
  }
  return { trees: trees, decid: DEC, pines: pines };
}
