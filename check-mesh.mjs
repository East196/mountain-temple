// 离线网格完整性检查：直接用 src/ 里的几何代码构建一遍，检查
//   (1) begin() 的顶点/索引预留是否与实际写入一致（预留不足会靠自动扩容兜底，但应当精确）
//   (2) 是否出现超过 16 位范围的索引、越界索引
//   (3) 退化（零面积）三角形来自哪些函数
// 用法：node check-mesh.mjs [--sites]
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src');
const files = ['10_math.js', '20_builder.js', '30_world.js', '40_roof.js', '45_build.js', '50_trees.js'];
const code = files.map(f => readFileSync(join(src, f), 'utf8')).join('\n');

const api = new Function(code + `
  var blocks = [], cur = null, maxIdx = 0, degen = {}, degenN = 0, b, zeroN = [];
  function site() { return new Error().stack.split('\\n')[3].trim().replace(/\\(.*\\)/, '').replace(/^at /, ''); }
  function site2() { return new Error().stack.split('\\n')[4].trim().replace(/\\(.*\\)/, '').replace(/^at /, ''); }
  var _begin = MeshBuilder.prototype.begin, _tri = MeshBuilder.prototype.tri, _flatQuad = MeshBuilder.prototype.flatQuad, _flatTri = MeshBuilder.prototype.flatTri;
  MeshBuilder.prototype.flatQuad = function (a, b2, c, d) {
    var ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (!(Math.hypot(nx, ny, nz) > 1e-9)) zeroN.push({ fn: 'flatQuad', from: site(), caller: site2(), a: a.map(function (v) { return +v.toFixed(2); }), b: b2.map(function (v) { return +v.toFixed(2); }), c: c.map(function (v) { return +v.toFixed(2); }), d: d.map(function (v) { return +v.toFixed(2); }) });
    return _flatQuad.apply(this, arguments);
  };
  MeshBuilder.prototype.flatTri = function (a, b2, c) {
    var ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (!(Math.hypot(nx, ny, nz) > 1e-9)) zeroN.push({ fn: 'flatTri', from: site(), caller: site2(), a: a.map(function (v) { return +v.toFixed(2); }), b: b2.map(function (v) { return +v.toFixed(2); }), c: c.map(function (v) { return +v.toFixed(2); }) });
    return _flatTri.apply(this, arguments);
  };
  MeshBuilder.prototype.begin = function (nv, ni) {
    var c0 = this.cur, bi = this.batches.length - 1, base = _begin.call(this, nv, ni), c1 = this.cur;
    if (cur && cur.batch === bi) { cur.n1 = c0.n; cur.ni1 = c0.ni; }
    cur = { site: site(), nv: nv, ni: ni, n0: c0.n, ni0: c0.ni, n1: -1, ni1: -1, batch: bi, base: base, same: bi === this.batches.length - 1 };
    blocks.push(cur);
    return base;
  };
  MeshBuilder.prototype.tri = function (i, j, k) {
    var c = this.cur;
    maxIdx = Math.max(maxIdx, i, j, k);
    var p = c.pos, a = i * 3, b2 = j * 3, c2 = k * 3;
    var ux = p[b2] - p[a], uy = p[b2 + 1] - p[a + 1], uz = p[b2 + 2] - p[a + 2];
    var vx = p[c2] - p[a], vy = p[c2 + 1] - p[a + 1], vz = p[c2 + 2] - p[a + 2];
    var ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    if (!(ar > 1e-9)) { var s = site(); degen[s] = (degen[s] || 0) + 1; degenN++; }
    return _tri.call(this, i, j, k);
  };
  b = new MeshBuilder();
  buildTerrain(b); buildMountains(b); buildArchitecture(b);
  var forest = buildForest(b);
  if (cur) { cur.n1 = b.cur.n; cur.ni1 = b.cur.ni; }
  var batches = b.finalize();
  return { batches: batches, forest: forest, blocks: blocks, maxIdx: maxIdx, degen: degen, degenN: degenN, zeroN: zeroN };
`)();

const { batches, forest, blocks } = api;
const underV = {}, underI = {};
let underVN = 0, underIN = 0;
for (const k of blocks) {
  if (k.n1 < 0) continue;                     // 批次切换后无法结算
  const dv = k.n1 - k.n0 - k.nv, di = k.ni1 - k.ni0 - k.ni;
  if (dv > 0) { underV[k.site] = (underV[k.site] || 0) + dv; underVN += dv; }
  if (di > 0) { underI[k.site] = (underI[k.site] || 0) + di; underIN += di; }
}
let verts = 0, tris = 0, oob = 0, zeroNormals = 0;
const zeroByKind = {};
for (const bt of batches) {
  verts += bt.n; tris += bt.tris;
  for (let t = 0; t < bt.idx.length; t++) if (bt.idx[t] >= bt.n) oob++;
  if (bt.idx.length % 3) oob += 1000;
  for (let v = 0; v < bt.n; v++) {
    if (bt.nrm[v * 4] === 0 && bt.nrm[v * 4 + 1] === 0 && bt.nrm[v * 4 + 2] === 0) { zeroNormals++; const k = bt.ca[v * 4 + 3]; zeroByKind[k] = (zeroByKind[k] || 0) + 1; }
  }
}
const res = {
  batches: batches.length, verts, tris, trees: forest.trees.length, decid: forest.decid.length,
  underReservedVerts: underVN, underReservedVertsBySite: underV,
  underReservedIdx: underIN, underReservedIdxBySite: underI,
  maxIndex: api.maxIdx, outOfRangeIdx: oob, zeroNormalVerts: zeroNormals, zeroNormalByKind: zeroByKind, degenerateTris: api.degenN
};
if (process.argv.includes('--sites')) res.degenerateBySite = api.degen;
if (process.argv.includes('--zeron')) res.zeroNormalFaces = api.zeroN;
console.log(JSON.stringify(res, null, 1));
const bad = underVN || underIN || oob || api.maxIdx > 65535 || zeroNormals;
if (bad) { console.error('MESH CHECK FAILED'); process.exit(1); }
console.log('MESH CHECK OK');
