var WORLD = { bellX: -9.5, bellZ: 13, pagX: 36, pagZ: -62, waveSpeed: 26, startleR: 92 };

var ST = {
  stone: mkStyle(0.58, 0.57, 0.54, K_STATIC, 0.5),
  stoneTop: mkStyle(0.64, 0.63, 0.60, K_STATIC, 0.85),
  stoneDark: mkStyle(0.40, 0.40, 0.39, K_STATIC, 0.5),
  paving: mkStyle(0.55, 0.54, 0.51, K_STATIC, 0.3),
  path: mkStyle(0.62, 0.60, 0.56, K_STATIC, 0.06),
  brick: mkStyle(0.46, 0.46, 0.45, K_STATIC, 0.2),
  rock: mkStyle(0.44, 0.43, 0.41, K_STATIC, 0.8),
  woodRed: mkStyle(0.50, 0.13, 0.10, K_STATIC, 0),
  woodPanel: mkStyle(0.40, 0.11, 0.09, K_STATIC, 0),
  woodDark: mkStyle(0.27, 0.16, 0.11, K_STATIC, 0),
  woodBrown: mkStyle(0.38, 0.24, 0.15, K_STATIC, 0),
  wallRed: mkStyle(0.60, 0.17, 0.12, K_STATIC, 0),
  wallWhite: mkStyle(0.90, 0.88, 0.83, K_STATIC, 0),
  beamTeal: mkStyle(0.12, 0.35, 0.36, K_STATIC, 0),
  beamBlue: mkStyle(0.14, 0.24, 0.46, K_STATIC, 0),
  gold: mkStyle(0.83, 0.64, 0.24, K_STATIC, 0),
  plaque: mkStyle(0.09, 0.14, 0.32, K_STATIC, 0),
  tile: mkStyle(0.21, 0.23, 0.26, K_ROOF, 0.55),
  tileRow: mkStyle(0.28, 0.30, 0.33, K_ROOF, 0.15),
  ridge: mkStyle(0.17, 0.19, 0.22, K_ROOF, 0.75),
  roofUnder: mkStyle(0.34, 0.19, 0.13, K_STATIC, 0),
  paper: mkStyle(0.80, 0.68, 0.46, K_STATIC, 0),
  dark: mkStyle(0.07, 0.06, 0.06, K_STATIC, 0),
  bronze: mkStyle(0.36, 0.31, 0.18, K_STATIC, 0.25),
  bronzeDark: mkStyle(0.15, 0.14, 0.10, K_STATIC, 0),
  ash: mkStyle(0.62, 0.60, 0.56, K_STATIC, 0.3),
  glow: mkStyle(1.0, 0.74, 0.38, K_EMIT, 0),
  bark: mkStyle(0.28, 0.21, 0.16, K_STATIC, 0.3),
  pineBark: mkStyle(0.38, 0.24, 0.17, K_STATIC, 0.35),
  cedarTop: mkStyle(0.15, 0.33, 0.22, K_EVER, 0.2),
  cedarBot: mkStyle(0.09, 0.21, 0.14, K_EVER, 0),
  cedarFar: mkStyle(0.13, 0.29, 0.20, K_EVER, 0.5),   // 远景雪松：无雪盖几何，靠掩码泛白
  cedarTip: mkStyle(0.15, 0.33, 0.22, K_EVER, 0.78),  // 树顶主梢：冬季挂雪
  pineTop: mkStyle(0.18, 0.36, 0.19, K_EVER, 0.2),
  pineBot: mkStyle(0.09, 0.21, 0.12, K_EVER, 0),
  snow: mkStyle(0.96, 0.97, 1.0, K_SNOWCAP, 1),
  // 地面：A=秋色 B=春色，B.a=1 表示冬季全积雪
  ground: { A: [0.56, 0.47, 0.25, K_GROUND], B: [0.38, 0.52, 0.25, 1.0], P: [0, 0, 0, 0] }
};

// ---------- 地形 ----------
function terrainBase(x, z) {
  var dx = Math.max(Math.abs(x) - 23.5, 0), dz = Math.max(Math.abs(z) - 25.5, 0), d = Math.hypot(dx, dz);
  if (d <= 0) return 0;
  var m = sstep(0, 22, d), h = 0;
  var nz = clamp((-z - 26) / 130, 0, 1);
  h += 62 * Math.pow(nz, 1.25) * (0.8 + 0.4 * vnoise2(x * 0.012, z * 0.012, 5));
  var sz = clamp((z - 26) / 85, 0, 1);
  h -= 22 * sstep(0, 1, sz);
  var ew = sstep(0, 1, clamp((Math.abs(x) - 24) / 90, 0, 1));
  h += ew * (10 + 14 * vnoise2(x * 0.018 + 3.1, z * 0.018 - 1.7, 9));
  h += 3.2 * fbm2(x * 0.045, z * 0.045, 3, 21) * sstep(0, 14, d);
  return h * m;
}
var PAG_H = terrainBase(WORLD.pagX, WORLD.pagZ) + 8;
function terrainH(x, z) {
  var h = terrainBase(x, z);
  var r2 = (x - WORLD.pagX) * (x - WORLD.pagX) + (z - WORLD.pagZ) * (z - WORLD.pagZ);
  if (r2 < 1200) h = lerp(h, PAG_H, Math.exp(-r2 / 242));
  return h;
}
function outsideDist(x, z) {
  return Math.hypot(Math.max(Math.abs(x) - 23.5, 0), Math.max(Math.abs(z) - 25.5, 0));
}

function buildTerrain(b) {
  var N = 128, S = 168, i, j;
  b.setXf(0, 0, 0, 0);
  var base = b.begin((N + 1) * (N + 1), N * N * 6);
  for (j = 0; j <= N; j++) for (i = 0; i <= N; i++) {
    var x = (i / N * 2 - 1) * S, z = (j / N * 2 - 1) * S, e = 1.2;
    var h = terrainH(x, z);
    var hx = terrainH(x + e, z) - terrainH(x - e, z), hz = terrainH(x, z + e) - terrainH(x, z - e);
    var nx = -hx, ny = 2 * e, nz = -hz, l = Math.hypot(nx, ny, nz);
    nx /= l; ny /= l; nz /= l;
    h -= 6 * sstep(150, 168, Math.max(Math.abs(x), Math.abs(z)));
    var tint = 0.88 + 0.2 * (0.5 + 0.5 * vnoise2(x * 0.07, z * 0.07, 3)) + 0.08 * vnoise2(x * 0.3, z * 0.3, 4);
    b.v(x, h, z, nx, ny, nz, (1 - ny) > 0.24 ? ST.rock : ST.ground, tint);
  }
  for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
    var a = base + j * (N + 1) + i, c = a + N + 1;
    b.tri(a, c, a + 1); b.tri(a + 1, c, c + 1);
  }
}

// 远山：环绕的低模山脊，高处终年积雪
function buildMountains(b) {
  var nA = 120, nR = 8, r0 = 150, r1 = 640, i, j;
  b.setXf(0, 0, 0, 0);
  function P(a, r) {
    var x = Math.cos(a) * r, z = Math.sin(a) * r;
    var ridge = 0.6 * (0.5 + 0.5 * vnoise2(a * 2.6, 0.5, 41)) + 0.4 * (0.5 + 0.5 * vnoise2(a * 6.3, 2.5, 43));
    var prof = sstep(160, 400, r) * (1 - 0.3 * sstep(480, 640, r));
    var pk = (60 + 210 * ridge) * prof * (0.75 + 0.25 * vnoise2(a * 9.1, r * 0.006, 47));
    return [x, terrainH(x, z) + pk - 5 * (1 - sstep(150, 176, r)), z];
  }
  function tri(p, q, s) {
    var ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = s[0] - p[0], vy = s[1] - p[1], vz = s[2] - p[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    ny /= l;
    var y = (p[1] + q[1] + s[1]) / 3;
    var fw = sstep(0.5, 0.8, ny) * (1 - sstep(60, 140, y));
    var st = { A: [0.42, 0.44, 0.49, K_MOUNT], B: [0.20, 0.30, 0.20, fw], P: [0, hash2i(i, j, 7), 0, 0] };
    b.flatTri(p, q, s, st, 0, 1, 0, 0.9 + 0.2 * hash2i(i, j, 9));
  }
  for (j = 0; j < nR; j++) for (i = 0; i < nA; i++) {
    var ra = r0 * Math.pow(r1 / r0, j / nR), rb = r0 * Math.pow(r1 / r0, (j + 1) / nR);
    var a0 = i / nA * TAU, a1 = (i + 1) / nA * TAU;
    var p00 = P(a0, ra), p10 = P(a1, ra), p01 = P(a0, rb), p11 = P(a1, rb);
    tri(p00, p01, p10); tri(p10, p01, p11);
  }
}
