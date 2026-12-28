ST.rope = mkStyle(0.62, 0.54, 0.38, K_STATIC, 0);

// ---------- 殿宇：台基、柱网、额枋、斗拱、屋面、墙身、立面 ----------
function buildHall(b, o) {
  b.setXf(o.x, 0, o.z, o.rot || 0);
  var xs = o.xs, zs = o.zs, nx = xs.length, nz = zs.length;
  var x0 = xs[0], x1 = xs[nx - 1], z0 = zs[0], z1 = zs[nz - 1];
  var ph = o.platH, H = o.colH, R = o.colR, yTop = ph + H, yl = yTop - 0.62;
  var i, j, x, z, k;
  // 台基与踏跺、栏杆
  b.box(-o.phx, -0.5, -o.phz, o.phx, ph - 0.14, o.phz, ST.stone, null, 1);
  b.box(-o.phx - 0.12, ph - 0.14, -o.phz - 0.12, o.phx + 0.12, ph, o.phz + 0.12, ST.stone, ST.stoneTop, 1);
  if (o.stairW) {
    stairsDir(b, 0, o.stairW, o.phz + 0.12, ph, o.stairN || 5, ST.stone, ST.stoneTop);
    if (o.stairsBack) stairsDir(b, 2, o.stairW, o.phz + 0.12, ph, o.stairN || 5, ST.stone, ST.stoneTop);
  }
  if (o.rail) {
    var rx = o.phx - 0.02, rz = o.phz - 0.02, sw = o.stairW / 2 + 0.42;
    rail(b, -rx, rz, -sw, rz, ph, ST.stone); rail(b, sw, rz, rx, rz, ph, ST.stone);
    rail(b, -rx, -rz, -rx, rz, ph, ST.stone); rail(b, rx, -rz, rx, rz, ph, ST.stone);
  }
  // 柱
  for (i = 0; i < nx; i++) { column(b, xs[i], ph, z0, H, R); column(b, xs[i], ph, z1, H, R); }
  for (j = 1; j < nz - 1; j++) { column(b, x0, ph, zs[j], H, R); column(b, x1, ph, zs[j], H, R); }
  // 额枋（青绿彩画 + 金线）与平板枋
  b.box(x0 - 0.2, yl, z1 - 0.17, x1 + 0.2, yl + 0.46, z1 + 0.17, ST.beamTeal, null, 1 | 2);
  b.box(x0 - 0.2, yl, z0 - 0.17, x1 + 0.2, yl + 0.46, z0 + 0.17, ST.beamTeal, null, 1 | 2);
  b.box(x0 - 0.17, yl, z0 - 0.2, x0 + 0.17, yl + 0.46, z1 + 0.2, ST.beamTeal, null, 1 | 2);
  b.box(x1 - 0.17, yl, z0 - 0.2, x1 + 0.17, yl + 0.46, z1 + 0.2, ST.beamTeal, null, 1 | 2);
  b.box(x0, yl + 0.19, z1 + 0.17, x1, yl + 0.27, z1 + 0.19, ST.gold, null, 16);
  b.box(x0, yl + 0.19, z0 - 0.19, x1, yl + 0.27, z0 - 0.17, ST.gold, null, 32);
  b.box(x1 + 0.17, yl + 0.19, z0, x1 + 0.19, yl + 0.27, z1, ST.gold, null, 4);
  b.box(x0 - 0.19, yl + 0.19, z0, x0 - 0.17, yl + 0.27, z1, ST.gold, null, 8);
  var yb = yl + 0.46, ybk = yb + 0.14;
  b.box(x0 - 0.3, yb, z1 - 0.26, x1 + 0.3, ybk, z1 + 0.26, ST.beamBlue, null, 1);
  b.box(x0 - 0.3, yb, z0 - 0.26, x1 + 0.3, ybk, z0 + 0.26, ST.beamBlue, null, 1);
  b.box(x0 - 0.26, yb, z0 - 0.3, x0 + 0.26, ybk, z1 + 0.3, ST.beamBlue, null, 1);
  b.box(x1 - 0.26, yb, z0 - 0.3, x1 + 0.26, ybk, z1 + 0.3, ST.beamBlue, null, 1);
  // 屋面参数：檐口高度由斗拱顶与屋面底在挑檐桁处的标高对齐求得
  // 挑檐桁位于柱中线外 dF 处，对应屋面参数 t=(ov-dF)/hd（hd=z1+ov，t=0 为檐口、t=1 为屋脊）
  var ov = o.ov, hw = x1 + ov, hd = z1 + ov, RH = o.roofH, thick = 0.28, sF = o.bs || 0.9;
  function f(t) { return 0.5 * t + 0.5 * t * t; }
  var dF = 0.86 * sF, tF = (ov - dF) / hd;
  var eaveY = ybk + 1.01 * sF + thick - RH * f(tF) + 0.02;
  // 山面（x 向）屋面更缓，挑檐桁出挑随之略大：不动点迭代求 sS
  var sS = sF, tS = 0, it;
  for (it = 0; it < 6; it++) {
    tS = (ov - 0.86 * sS) / (hw - o.r);
    sS = clamp((eaveY - thick + RH * f(tS) - 0.02 - ybk) / 1.01, 0.6, 1.25);
  }
  tS = (ov - 0.86 * sS) / (hw - o.r);
  var ro = roofOpts(hw, hd, o.r, eaveY, RH, o.up, o.tile);
  ro.tw = ov / hd; ro.tz = ov / (hw - o.r);
  // 斗拱
  function spread(arr, maxGap) {
    var out = [];
    for (var a = 0; a < arr.length - 1; a++) {
      var n = Math.max(1, Math.ceil((arr[a + 1] - arr[a]) / maxGap));
      for (var m = 0; m < n; m++) out.push(lerp(arr[a], arr[a + 1], m / n));
    }
    out.push(arr[arr.length - 1]);
    return out;
  }
  var fx = spread(xs, o.gap || 2.1), fz = spread(zs, o.gap || 2.1);
  fx.forEach(function (px) { bracket(b, px, ybk, z1, 0, sF); bracket(b, px, ybk, z0, PI, sF); });
  fz.forEach(function (pz) { bracket(b, x1, ybk, pz, PI / 2, sS); bracket(b, x0, ybk, pz, -PI / 2, sS); });
  // 挑檐桁与垫拱板
  var dS = 0.86 * sS;
  b.box(x0 - dF, ybk + 0.85 * sF, z1 + dF - 0.1, x1 + dF, ybk + 1.01 * sF, z1 + dF + 0.1, ST.beamBlue);
  b.box(x0 - dF, ybk + 0.85 * sF, z0 - dF - 0.1, x1 + dF, ybk + 1.01 * sF, z0 - dF + 0.1, ST.beamBlue);
  b.box(x1 + dS - 0.1, ybk + 0.85 * sS, z0 - dS, x1 + dS + 0.1, ybk + 1.01 * sS, z1 + dS, ST.beamBlue);
  b.box(x0 - dS - 0.1, ybk + 0.85 * sS, z0 - dS, x0 - dS + 0.1, ybk + 1.01 * sS, z1 + dS, ST.beamBlue);
  var uF = eaveY - thick + RH * f(ov / hd) + 0.05, uS = eaveY - thick + RH * f(ov / (hw - o.r)) + 0.05;
  b.box(x0, ybk, z1 - 0.05, x1, uF, z1 + 0.05, ST.wallRed, null, 1 | 2);
  b.box(x0, ybk, z0 - 0.05, x1, uF, z0 + 0.05, ST.wallRed, null, 1 | 2);
  b.box(x0 - 0.05, ybk, z0, x0 + 0.05, uS, z1, ST.wallRed, null, 1 | 2);
  b.box(x1 - 0.05, ybk, z0, x1 + 0.05, uS, z1, ST.wallRed, null, 1 | 2);
  // 屋面
  hipRoof(b, ro); roofSnow(b, ro); roofRidges(b, ro); roofRafters(b, ro);
  // 墙身与立面
  if (!o.noBackWall) b.box(x0, ph, z0 - 0.15, x1, yl, z0 + 0.15, ST.wallRed, null, 1 | 2);
  b.box(x0 - 0.15, ph, z0, x0 + 0.15, yl, z1, ST.wallRed, null, 1 | 2);
  b.box(x1 - 0.15, ph, z0, x1 + 0.15, yl, z1, ST.wallRed, null, 1 | 2);
  facade(b, o, xs, z1, ph, yl, R, 1);
  if (o.backBays) facade(b, { bays: o.backBays, doorH: o.doorH, stWall: o.stWall }, xs, z0, ph, yl, R, -1);
  if (o.plaque) {
    b.obox(0, yl + 0.3, z1 + 0.3, 1.25, 0.5, 0.04, 0, ST.gold);
    b.obox(0, yl + 0.3, z1 + 0.33, 1.1, 0.37, 0.04, 0, ST.plaque);
  }
}

// ---------- 钟亭（铜钟与撞木为动态网格，悬挂点见 BELL） ----------
var PAV = { platH: 1.0, c: 2.9, H: 4.6, strike: PI / 4, logHalf: 1.1, logR: 0.14, gap: 0.06 };
var BELL = (function () {
  var yBeam = PAV.platH + PAV.H - 0.12, lip = yBeam + 0.05 - 0.13 - 0.36 - 2.5;
  var d = 0.89 + PAV.gap + PAV.logHalf, u = Math.SQRT1_2;
  return {
    x: WORLD.bellX, z: WORLD.bellZ, y: yBeam + 0.05 - 0.13,               // 钟的悬挂点
    cy: lip + 1.25,                                                          // 钟身中心高度（声波原点）
    logDist: d, logY: lip + 0.9, pivotY: yBeam - 0.17, rope: yBeam - 0.17 - (lip + 0.9),
    ux: u, uz: u, hit: PAV.gap / (d - PAV.logHalf), roofY: 0
  };
})();
function buildBellPavilion(b, o) {
  b.setXf(o.x, 0, o.z, 0);
  var ph = PAV.platH, c = PAV.c, H = PAV.H, R = 0.26, k;
  b.box(-3.9, -0.5, -3.9, 3.9, ph - 0.14, 3.9, ST.stone, null, 1);
  b.box(-4.02, ph - 0.14, -4.02, 4.02, ph, 4.02, ST.stone, ST.stoneTop, 1);
  stairsDir(b, 0, 2.6, 4.02, ph, 4, ST.stone, ST.stoneTop);
  stairsDir(b, 1, 2.6, 4.02, ph, 4, ST.stone, ST.stoneTop);
  rail(b, -3.86, -3.86, 3.86, -3.86, ph, ST.stone); rail(b, -3.86, -3.86, -3.86, 3.86, ph, ST.stone);
  for (k = -1; k <= 1; k += 2) { column(b, k * c, ph, -c, H, R); column(b, k * c, ph, c, H, R); }
  var yTop = ph + H, yl = yTop - 0.62, ybk = yl + 0.6;
  b.box(-c - 0.2, yl, c - 0.17, c + 0.2, yl + 0.46, c + 0.17, ST.beamTeal, null, 1 | 2);
  b.box(-c - 0.2, yl, -c - 0.17, c + 0.2, yl + 0.46, -c + 0.17, ST.beamTeal, null, 1 | 2);
  b.box(-c - 0.17, yl, -c - 0.2, -c + 0.17, yl + 0.46, c + 0.2, ST.beamTeal, null, 1 | 2);
  b.box(c - 0.17, yl, -c - 0.2, c + 0.17, yl + 0.46, c + 0.2, ST.beamTeal, null, 1 | 2);
  b.box(-c - 0.3, yl + 0.46, c - 0.26, c + 0.3, ybk, c + 0.26, ST.beamBlue, null, 1);
  b.box(-c - 0.3, yl + 0.46, -c - 0.26, c + 0.3, ybk, -c + 0.26, ST.beamBlue, null, 1);
  b.box(-c - 0.26, yl + 0.46, -c - 0.3, -c + 0.26, ybk, c + 0.3, ST.beamBlue, null, 1);
  b.box(c - 0.26, yl + 0.46, -c - 0.3, c + 0.26, ybk, c + 0.3, ST.beamBlue, null, 1);
  var ov = 1.9, hw = c + ov, sF = 0.8, RH = 3.3, thick = 0.28;
  function f(t) { return 0.5 * t + 0.5 * t * t; }
  // 挑檐桁位于柱中线外 0.86·sF 处，对应屋面参数 t=(ov-0.86·sF)/hw
  var eaveY = ybk + 1.01 * sF + thick - RH * f((ov - 0.86 * sF) / hw) + 0.02;
  var ro = roofOpts(hw, hw, 0.22, eaveY, RH, 1.25, 0.44);
  ro.tw = ov / hw; ro.tz = ov / hw;
  BELL.roofY = eaveY;
  [-c, 0, c].forEach(function (p) {
    bracket(b, p, ybk, c, 0, sF); bracket(b, p, ybk, -c, PI, sF);
    bracket(b, c, ybk, p, PI / 2, sF); bracket(b, -c, ybk, p, -PI / 2, sF);
  });
  var d = 0.86 * sF, u = eaveY - thick + RH * f(ov / hw) + 0.05;
  b.box(-c - d, ybk + 0.85 * sF, c + d - 0.1, c + d, ybk + 1.01 * sF, c + d + 0.1, ST.beamBlue);
  b.box(-c - d, ybk + 0.85 * sF, -c - d - 0.1, c + d, ybk + 1.01 * sF, -c - d + 0.1, ST.beamBlue);
  b.box(c + d - 0.1, ybk + 0.85 * sF, -c - d, c + d + 0.1, ybk + 1.01 * sF, c + d, ST.beamBlue);
  b.box(-c - d - 0.1, ybk + 0.85 * sF, -c - d, -c - d + 0.1, ybk + 1.01 * sF, c + d, ST.beamBlue);
  b.box(-c, ybk, c - 0.05, c, u, c + 0.05, ST.wallRed, null, 1 | 2);
  b.box(-c, ybk, -c - 0.05, c, u, -c + 0.05, ST.wallRed, null, 1 | 2);
  b.box(-c - 0.05, ybk, -c, -c + 0.05, u, c, ST.wallRed, null, 1 | 2);
  b.box(c - 0.05, ybk, -c, c + 0.05, u, c, ST.wallRed, null, 1 | 2);
  hipRoof(b, ro); roofSnow(b, ro); roofRidges(b, ro); roofRafters(b, ro);
  b.lathe(0, eaveY + RH - 0.05, 0, [[0.0, 0.0], [0.36, 0.0], [0.4, 0.12], [0.22, 0.26], [0.44, 0.52], [0.52, 0.78], [0.42, 1.05], [0.15, 1.25], [0.11, 1.5], [0.0, 1.8]], 12, ST.gold);
  // 悬挂铜钟与撞木的梁
  var yBeam = yTop - 0.12;
  b.beam(-c, yBeam, -0.8, c, yBeam, -0.8, 0.3, 0.34, ST.woodDark, false, false);
  b.beam(-c, yBeam, 0.8, c, yBeam, 0.8, 0.3, 0.34, ST.woodDark, false, false);
  b.beam(0, yBeam + 0.05, -0.95, 0, yBeam + 0.05, 0.95, 0.26, 0.26, ST.woodBrown, true, true);
  b.beam(-BELL.ux * 3.2, yBeam - 0.02, -BELL.uz * 3.2, BELL.ux * 3.2, yBeam - 0.02, BELL.uz * 3.2, 0.24, 0.3, ST.woodDark, false, false);
}
// 铜钟：局部坐标原点为悬挂点，钟体向下
function buildBellMesh() {
  var b = new MeshBuilder(), top = -0.36, y0 = top - 2.5, i, k;
  b.setXf(0, 0, 0, 0);
  b.lathe(0, 0, 0, [[0.95, y0], [1.02, y0], [1.0, y0 + 0.06], [0.95, y0 + 0.28], [0.92, y0 + 0.42], [0.935, y0 + 0.45], [0.92, y0 + 0.48],
    [0.9, y0 + 0.85], [0.915, y0 + 0.88], [0.9, y0 + 0.91], [0.88, y0 + 1.4], [0.895, y0 + 1.43], [0.88, y0 + 1.46],
    [0.86, y0 + 1.95], [0.83, y0 + 2.2], [0.76, y0 + 2.36], [0.55, y0 + 2.46], [0.0, top]], 20, ST.bronze);
  b.lathe(0, 0, 0, [[0.0, top - 0.1], [0.5, y0 + 2.4], [0.76, y0 + 2.1], [0.84, y0 + 1.2], [0.9, y0 + 0.3], [0.95, y0]], 16, ST.bronzeDark);
  for (i = 0; i < 6; i++) {
    var a0 = i / 6 * PI, a1 = (i + 1) / 6 * PI;
    b.cyl(0.2 * Math.cos(a0), -0.42 + 0.42 * Math.sin(a0), 0, 0.2 * Math.cos(a1), -0.42 + 0.42 * Math.sin(a1), 0, 0.06, 0.06, 6, ST.bronze, false, false);
  }
  for (k = -1; k <= 1; k += 2) b.cyl(k * BELL.ux * 0.86, y0 + 0.9, k * BELL.uz * 0.86, k * BELL.ux * 0.96, y0 + 0.9, k * BELL.uz * 0.96, 0.2, 0.17, 10, ST.gold, false, true);
  b.lathe(0, 0.05, 0, [[0.0, top], [0.3, top - 0.03], [0.56, top - 0.1], [0.74, top - 0.2]], 12, mkStyle(0.96, 0.97, 1.0, K_SNOWCAP, 1, 0, 0, 0, 0.07));
  return b.finalize();
}
// 撞木：原点为绳顶悬挂点，悬绳长 rope，木头沿 (ux,uz) 方向
function buildStrikerMesh() {
  var b = new MeshBuilder(), Lr = BELL.rope, hl = PAV.logHalf, k;
  b.setXf(0, 0, 0, 0);
  b.cyl(-BELL.ux * hl, -Lr, -BELL.uz * hl, BELL.ux * hl, -Lr, BELL.uz * hl, PAV.logR, PAV.logR, 10, ST.woodBrown, true, true);
  for (k = -1; k <= 1; k += 2) {
    b.cyl(k * BELL.ux * 0.6, 0, k * BELL.uz * 0.6, k * BELL.ux * 0.6, -Lr + 0.1, k * BELL.uz * 0.6, 0.022, 0.022, 5, ST.rope, false, false);
    b.cyl(k * BELL.ux * 0.93, -Lr, k * BELL.uz * 0.93, k * BELL.ux * 1.0, -Lr, k * BELL.uz * 1.0, PAV.logR + 0.012, PAV.logR + 0.012, 10, ST.bronzeDark, false, false);
  }
  return b.finalize();
}

// ---------- 塔 ----------
function buildPagoda(b, x, y, z) {
  b.setXf(x, y, z, 0);
  var tiers = 5, hy = 4.0, y0 = 0.9, k, side;
  b.box(-5.4, -4, -5.4, 5.4, y0 - 0.14, 5.4, ST.stone, null, 1);
  b.box(-5.52, y0 - 0.14, -5.52, 5.52, y0, 5.52, ST.stone, ST.stoneTop, 1);
  stairsDir(b, 0, 2.4, 5.52, y0, 4, ST.stone, ST.stoneTop);
  for (k = 0; k < tiers; k++) {
    var bodyH = k === 0 ? 3.6 : 2.7, top = y0 + bodyH;
    b.box(-hy + 0.2, y0, -hy + 0.2, hy - 0.2, top, hy - 0.2, ST.wallWhite, null, 1 | 2);
    [-hy, 0, hy].forEach(function (p) { [-hy, hy].forEach(function (q) { column(b, p, y0, q, bodyH, 0.19); }); });
    [-hy, hy].forEach(function (q) { column(b, q, y0, 0, bodyH, 0.19); });
    b.box(-hy - 0.12, top - 0.5, hy - 0.12, hy + 0.12, top - 0.1, hy + 0.12, ST.beamTeal, null, 1 | 2);
    b.box(-hy - 0.12, top - 0.5, -hy - 0.12, hy + 0.12, top - 0.1, -hy + 0.12, ST.beamTeal, null, 1 | 2);
    b.box(hy - 0.12, top - 0.5, -hy - 0.12, hy + 0.12, top - 0.1, hy + 0.12, ST.beamTeal, null, 1 | 2);
    b.box(-hy - 0.12, top - 0.5, -hy - 0.12, -hy + 0.12, top - 0.1, hy + 0.12, ST.beamTeal, null, 1 | 2);
    b.box(-0.7, y0 + 0.05, hy - 0.22, 0.7, y0 + bodyH - 0.75, hy - 0.17, ST.dark, null, 16);
    var ov = 1.75 - k * 0.08, RH = 1.4 - k * 0.04, eaveY = top - 0.02;
    var ro = roofOpts(hy + ov, hy + ov, hy - 0.75, eaveY, RH, 0.8, 0);
    ro.ns = 10; ro.nt = 5; ro.noMain = true; ro.snowOff = 0.09;
    hipRoof(b, ro); roofSnow(b, ro); roofRidges(b, ro);
    y0 = eaveY + RH * 0.55; hy -= 0.5;
  }
  var ro2 = roofOpts(hy + 1.6, hy + 1.6, 0.2, y0, 2.6, 0.85, 0);
  ro2.ns = 10; ro2.nt = 5; ro2.snowOff = 0.09;
  hipRoof(b, ro2); roofSnow(b, ro2); roofRidges(b, ro2);
  b.lathe(0, y0 + 2.55, 0, [[0.0, 0], [0.5, 0], [0.56, 0.16], [0.3, 0.38], [0.44, 0.62], [0.3, 0.9], [0.38, 1.1], [0.2, 1.4], [0.27, 1.6], [0.12, 1.9], [0.17, 2.1], [0.06, 2.5], [0.0, 3.1]], 10, ST.gold);
}

// ---------- 围墙（粉墙黛瓦） ----------
function wallRun(b, x0, z0, x1, z1, h) {
  var t = 0.26, o = 0.5, rise = 0.34, ye = h - 0.04, W = ST.wallWhite, D = ST.woodDark;
  var alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  // 局部坐标：a 沿墙，c 垂直于墙
  function P(a, y, c) { return alongX ? [a, y, z0 + c] : [x0 + c, y, a]; }
  var a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1), a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
  var pa = P(a0, 0, 0), pb = P(a1, 0, 0);
  b.box(Math.min(pa[0], pb[0]), -0.5, Math.min(pa[2], pb[2]), Math.max(pa[0], pb[0]), h, Math.max(pa[2], pb[2]), W, null, 1 | 2);
  var sx = alongX ? 0 : 1, sz = alongX ? 1 : 0;
  b.flatQuad(P(a0, ye, -o), P(a1, ye, -o), P(a1, h + rise, 0), P(a0, h + rise, 0), ST.tile, -sx * 0.4, 1, -sz * 0.4);
  b.flatQuad(P(a0, ye, o), P(a1, ye, o), P(a1, h + rise, 0), P(a0, h + rise, 0), ST.tile, sx * 0.4, 1, sz * 0.4);
  b.flatQuad(P(a0, ye, -o), P(a1, ye, -o), P(a1, ye, o), P(a0, ye, o), D, 0, -1, 0);
  b.flatQuad(P(a0, ye - 0.1, -o), P(a1, ye - 0.1, -o), P(a1, ye, -o), P(a0, ye, -o), D, -sx, 0, -sz);
  b.flatQuad(P(a0, ye - 0.1, o), P(a1, ye - 0.1, o), P(a1, ye, o), P(a0, ye, o), D, sx, 0, sz);
  b.flatTri(P(a0, ye, -o), P(a0, h + rise, 0), P(a0, ye, o), W, alongX ? -1 : 0, 0, alongX ? 0 : -1);
  b.flatTri(P(a1, ye, -o), P(a1, h + rise, 0), P(a1, ye, o), W, alongX ? 1 : 0, 0, alongX ? 0 : 1);
  var r0 = P(a0, h + rise + 0.03, 0), r1 = P(a1, h + rise + 0.03, 0);
  b.beam(r0[0], r0[1], r0[2], r1[0], r1[1], r1[2], 0.2, 0.16, ST.ridge, true, true);
}

// ---------- 石灯笼、香炉、铺地 ----------
function lantern(b, x, y, z) {
  b.setXf(x, y, z, 0);
  b.box(-0.36, 0, -0.36, 0.36, 0.16, 0.36, ST.stone, ST.stoneTop, 1);
  b.cyl(0, 0.16, 0, 0, 1.15, 0, 0.15, 0.13, 8, ST.stone, false, false);
  b.box(-0.34, 1.15, -0.34, 0.34, 1.28, 0.34, ST.stone, ST.stoneTop);
  b.box(-0.24, 1.28, -0.24, 0.24, 1.72, 0.24, ST.stone, null, 1 | 2);
  var e = 0.251, g = 0.15, y0 = 1.36, y1 = 1.64;
  b.flatQuad([-g, y0, e], [g, y0, e], [g, y1, e], [-g, y1, e], ST.glow, 0, 0, 1);
  b.flatQuad([-g, y0, -e], [g, y0, -e], [g, y1, -e], [-g, y1, -e], ST.glow, 0, 0, -1);
  b.flatQuad([e, y0, -g], [e, y0, g], [e, y1, g], [e, y1, -g], ST.glow, 1, 0, 0);
  b.flatQuad([-e, y0, -g], [-e, y0, g], [-e, y1, g], [-e, y1, -g], ST.glow, -1, 0, 0);
  var ro = roofOpts(0.54, 0.54, 0.05, 1.72, 0.34, 0.14, 0);
  ro.ns = 6; ro.nt = 3; ro.thick = 0.08; ro.stTile = ST.stone; ro.stUnder = ST.stoneDark; ro.stFascia = ST.stone; ro.stRidge = ST.stone; ro.snowOff = 0.07;
  hipRoof(b, ro); roofSnow(b, ro);
  b.lathe(0, 2.04, 0, [[0.0, 0], [0.1, 0], [0.12, 0.08], [0.05, 0.2], [0.0, 0.26]], 6, ST.stone);
}
function burner(b, x, y, z) {
  b.setXf(x, y, z, 0);
  var k, a;
  b.cyl(0, 0, 0, 0, 0.22, 0, 1.25, 1.2, 8, ST.stone, false, true);
  b.cyl(0, 0.22, 0, 0, 0.4, 0, 0.95, 0.9, 8, ST.stone, false, true);
  for (k = 0; k < 3; k++) { a = k * TAU / 3 + 0.5; b.cyl(Math.cos(a) * 0.5, 0.4, Math.sin(a) * 0.5, Math.cos(a) * 0.42, 0.98, Math.sin(a) * 0.42, 0.09, 0.07, 6, ST.bronze, false, false); }
  b.lathe(0, 0, 0, [[0.0, 0.9], [0.45, 0.92], [0.72, 1.1], [0.8, 1.4], [0.74, 1.62], [0.83, 1.68], [0.83, 1.75], [0.66, 1.75]], 14, ST.bronze);
  b.cyl(0, 1.7, 0, 0, 1.74, 0, 0.66, 0.66, 14, ST.ash, false, true);
  for (k = -1; k <= 1; k += 2) b.obox(k * 0.86, 1.72, 0, 0.05, 0.2, 0.16, 0, ST.bronze);
  for (k = 0; k < 3; k++) {
    a = k * 2.1 + 0.3;
    b.cyl(Math.cos(a) * 0.15, 1.74, Math.sin(a) * 0.15, Math.cos(a) * 0.17, 2.3, Math.sin(a) * 0.17, 0.012, 0.012, 4, ST.woodDark, false, false);
    b.cyl(Math.cos(a) * 0.17, 2.3, Math.sin(a) * 0.17, Math.cos(a) * 0.172, 2.34, Math.sin(a) * 0.172, 0.02, 0.02, 4, ST.glow, false, true);
  }
}
function buildCourtyard(b) {
  b.setXf(0, 0, 0, 0);
  var i, k, s;
  b.box(-22.4, -0.4, -24.9, 22.4, 0.04, 24.9, ST.paving, ST.paving, 1);
  for (i = 0; i < 17; i++) {
    var z = -2.6 + i * 1.38;
    b.box(-1.55, 0.04, z, 1.55, 0.075, z + 1.3, ST.path, ST.path, 1, 0.94 + 0.1 * hash2i(i, 3, 5));
  }
  b.cyl(0, 0.04, 0, 0, 0.085, 0, 3.4, 3.4, 16, ST.path, false, true);
  [[2.7, 0.2], [-2.7, 0.2], [2.7, 8.5], [-2.7, 8.5], [2.7, 16.5], [-2.7, 16.5], [5.2, -2.2], [-5.2, -2.2]].forEach(function (p) { lantern(b, p[0], 0.04, p[1]); });
  burner(b, 0, 0.085, 4);
  // 山门外的石阶，随地形下行
  var zc = 29.0, yPrev = 0.0;
  for (k = 0; k < 26; k++) {
    var z2 = zc + 0.9, yT = Math.min(yPrev, terrainH(0, z2) + 0.12);
    if (yPrev - yT < 0.015 && k > 2) break;
    b.box(-2.6, yT - 0.8, zc, 2.6, yT, z2, ST.stone, ST.stoneTop, 1 | 16);
    for (s = -1; s <= 1; s += 2) b.box(s < 0 ? -2.95 : 2.6, yT - 0.8, zc, s < 0 ? -2.6 : 2.95, yT + 0.32, z2, ST.stone, ST.stoneTop, 1);
    yPrev = yT; zc = z2;
  }
  lantern(b, 3.8, terrainH(3.8, 30.2), 30.2); lantern(b, -3.8, terrainH(-3.8, 30.2), 30.2);
}

function buildArchitecture(b) {
  buildCourtyard(b);
  buildHall(b, { x: 0, z: -13.5, rot: 0, xs: [-11, -6.6, -2.2, 2.2, 6.6, 11], zs: [-5.2, 5.2], platH: 1.5, phx: 14.5, phz: 9.0,
    colH: 4.4, colR: 0.3, ov: 2.6, roofH: 5.2, r: 7.0, up: 1.15, bs: 0.9, tile: 0.44,
    bays: ['window', 'door', 'door', 'door', 'window'], doorH: 3.15, stairW: 7, stairN: 6, rail: true, plaque: true });
  buildHall(b, { x: -16.5, z: 0, rot: PI / 2, xs: [-5.4, -1.8, 1.8, 5.4], zs: [-2.6, 2.6], platH: 0.7, phx: 6.6, phz: 3.9,
    colH: 3.6, colR: 0.24, ov: 1.8, roofH: 3.4, r: 2.2, up: 0.85, bs: 0.8, tile: 0.44,
    bays: ['window', 'door', 'window'], doorH: 2.7, stairW: 3.4, stairN: 3 });
  buildHall(b, { x: 16.5, z: 0, rot: -PI / 2, xs: [-5.4, -1.8, 1.8, 5.4], zs: [-2.6, 2.6], platH: 0.7, phx: 6.6, phz: 3.9,
    colH: 3.6, colR: 0.24, ov: 1.8, roofH: 3.4, r: 2.2, up: 0.85, bs: 0.8, tile: 0.44,
    bays: ['window', 'door', 'window'], doorH: 2.7, stairW: 3.4, stairN: 3 });
  buildHall(b, { x: 0, z: 24.5, rot: 0, xs: [-4.6, -1.6, 1.6, 4.6], zs: [-2.3, 2.3], platH: 0.5, phx: 6.2, phz: 3.6,
    colH: 3.8, colR: 0.26, ov: 1.8, roofH: 3.3, r: 2.6, up: 0.95, bs: 0.8, tile: 0.44,
    bays: ['wall', 'open', 'wall'], backBays: ['wall', 'open', 'wall'], noBackWall: true, doorH: 3.0, stairW: 4.2, stairN: 3, stairsBack: true });
  buildBellPavilion(b, { x: WORLD.bellX, z: WORLD.bellZ });
  buildPagoda(b, WORLD.pagX, PAG_H, WORLD.pagZ);
  wallRun(b, -22, 24.5, -6.3, 24.5, 2.5); wallRun(b, 6.3, 24.5, 22, 24.5, 2.5);
  wallRun(b, -22, -24.5, -22, 24.5, 2.5); wallRun(b, 22, -24.5, 22, 24.5, 2.5);
  wallRun(b, -22, -24.5, 22, -24.5, 2.5);
}
