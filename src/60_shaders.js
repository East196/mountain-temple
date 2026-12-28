var GLSL_PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';

// 顶点形变：风摆、钟声余波引起的枝叶轻颤、落叶收拢、雪盖生长/消隐
var SH_DEFORM = [
  'uniform vec3 uSeason;',   // x 雪 y 春 z 秋
  'uniform vec4 uTW;',       // x 时间 y 主波半径 z 余波半径
  'uniform vec4 uWI;',       // x 主波强度 y 余波强度
  'uniform vec3 uBell;',
  'vec3 deform(vec3 p, vec3 n, float kind, vec4 par, out float leaf) {',
  '  float sw = uSeason.x, sway = par.x, ph = par.y * 6.2831, t = uTW.x;',
  '  float w = sway * (sin(t * 1.15 + ph + p.y * 0.23) * 0.09 + sin(t * 2.6 + ph * 3.0 + p.x * 0.35) * 0.035);',
  '  p.x += w;',
  '  p.z += w * 0.6 * cos(ph * 1.7 + t * 0.7);',
  '  float db = length(p.xz - uBell.xz), tr = 0.0;',
  '  if (db < uTW.y) tr += uWI.x * exp(-(uTW.y - db) / 14.0);',
  '  if (db < uTW.z) tr += uWI.y * exp(-(uTW.z - db) / 10.0);',
  '  p.x += sway * tr * sin(t * 21.0 + ph * 7.0 + p.y) * 0.16;',
  '  p.z += sway * tr * cos(t * 18.0 + ph * 5.0 + p.y) * 0.16;',
  '  leaf = 1.0;',
  '  if (kind == 2.0) {',
  '    leaf = smoothstep(0.05, 0.95, 1.0 - sw);',
  '    p -= n * (par.z * 4.0) * (1.0 - leaf);',   // 叶团法线为径向、par.z 为顶点到中心的距离：精确缩向中心
  '    if (leaf < 0.03) p = vec3(0.0, -500.0, 0.0);',
  '  } else if (kind == 3.0) {',
  '    float g = smoothstep(0.0, 1.0, sw);',
  '    leaf = g;',                                   // 雪盖生长系数：片元里按噪声逐片溶解，避免整层同时出现或消失
  '    p -= n * (par.w - max(par.w * g, 0.016));',   // 厚度连续生长；保留最小离面高度，避免与屋面共面闪烁
  '  }',
  '  return p;',
  '}'
].join('\n');

var SH = {};
SH.mainVS = [
  'attribute vec3 aPos; attribute vec4 aNrm; attribute vec4 aColA; attribute vec4 aColB; attribute vec4 aPar;',
  'uniform mat4 uModel, uVP, uShadowVP;',
  'uniform vec3 uSunDir, uSunCol, uSkyAmb, uGndAmb, uCam;',
  'uniform vec3 uFogP;',
  'varying vec3 vCol; varying vec3 vLA; varying vec3 vLS; varying vec3 vSh; varying vec3 vW; varying vec3 vMisc; varying float vCap;',
  SH_DEFORM,
  'void main() {',
  '  vec3 n = aNrm.xyz; float nl = dot(n, n); n = nl > 1e-6 ? n * inversesqrt(nl) : vec3(0.0, 1.0, 0.0);',
  '  float kind = floor(aColA.a * 255.0 + 0.5), leaf;',
  '  vec3 p = deform(aPos, n, kind, aPar, leaf);',
  '  vCap = kind == 3.0 ? leaf : 1.0;',   // 雪盖按生长系数逐片溶解
  '  p = (uModel * vec4(p, 1.0)).xyz;',
  '  n = normalize(mat3(uModel) * n);',
  '  float sw = uSeason.x, sp = uSeason.y, au = uSeason.z;',
  '  float w = sp / max(sp + au, 0.0001);',
  '  vec3 col = aColA.rgb;',
  '  float snowAmt = 0.0, noiseW = 0.0;',
  '  if (kind == 2.0 || kind == 4.0) col = mix(aColA.rgb, aColB.rgb, w);',
  '  if (kind == 1.0) col = mix(col, col * vec3(0.80, 0.88, 0.92), sw * 0.6);',
  '  if (kind == 0.0 || kind == 1.0 || kind == 4.0 || kind == 5.0) {',
  '    float m = aColB.a, up = max(n.y, 0.0);',
  '    snowAmt = clamp(sw * (m * 1.6 + up * 0.5 - 0.5), 0.0, 1.0);',
  '    noiseW = (kind == 4.0) ? 0.35 : (kind == 0.0 ? (1.0 - m) * 0.8 : 0.0);',
  '  } else if (kind == 3.0) { col = vec3(1.0); snowAmt = 1.0; }',
  '  else if (kind == 8.0) {',
  '    vec3 forest = mix(aColB.rgb, vec3(0.50, 0.27, 0.14), au * 0.55);',
  '    forest = mix(forest, vec3(0.70, 0.76, 0.82), sw * 0.7);',
  '    col = mix(aColA.rgb, forest, aColB.a * (1.0 - smoothstep(60.0, 140.0, p.y)));',
  '    snowAmt = smoothstep(105.0, 165.0, p.y + (aPar.y - 0.5) * 40.0);',
  '  }',
  '  vCol = pow(col, vec3(2.2));',
  '  float ndl = max(dot(n, uSunDir), 0.0);',
  '  vLA = mix(uGndAmb, uSkyAmb, n.y * 0.5 + 0.5);',
  '  vLS = uSunCol * ndl;',
  '  if (kind == 6.0) { vLA = vec3(uFogP.y); vLS = vec3(0.0); }',
  '  vec4 sc = uShadowVP * vec4(p + n * 0.1, 1.0);',
  '  vSh = sc.xyz * 0.5 + 0.5;',
  '  vW = p;',
  '  vMisc = vec3(snowAmt, noiseW, 1.0 - exp(-length(p - uCam) * uFogP.x));',
  '  gl_Position = uVP * vec4(p, 1.0);',
  '}'
].join('\n');

SH.mainFS = GLSL_PREC + [
  'uniform sampler2D uShadowMap; uniform vec3 uShadowP;',
  'uniform vec3 uSnowCol, uFogCol, uBell; uniform vec4 uTW, uWI;',
  'varying vec3 vCol; varying vec3 vLA; varying vec3 vLS; varying vec3 vSh; varying vec3 vW; varying vec3 vMisc; varying float vCap;',
  'float unpack(vec4 c) { return dot(c, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)); }',
  'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }',
  'float shadowAt(vec3 sc) {',
  '  if (uShadowP.y < 0.5) return 1.0;',
  '  if (sc.x <= 0.003 || sc.x >= 0.997 || sc.y <= 0.003 || sc.y >= 0.997 || sc.z >= 1.0) return 1.0;',
  '  float z = sc.z - 0.0005, t = uShadowP.x, s = 0.0;',
  '  if (uShadowP.z < 0.5) return step(z, unpack(texture2D(uShadowMap, sc.xy)));',
  '  if (uShadowP.z < 1.5) {',
  '    s += step(z, unpack(texture2D(uShadowMap, sc.xy + vec2(-0.5, -0.5) * t)));',
  '    s += step(z, unpack(texture2D(uShadowMap, sc.xy + vec2(0.5, -0.5) * t)));',
  '    s += step(z, unpack(texture2D(uShadowMap, sc.xy + vec2(-0.5, 0.5) * t)));',
  '    s += step(z, unpack(texture2D(uShadowMap, sc.xy + vec2(0.5, 0.5) * t)));',
  '    return s * 0.25;',
  '  }',
  '  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += step(z, unpack(texture2D(uShadowMap, sc.xy + vec2(float(i), float(j)) * t)));',
  '  return s / 9.0;',
  '}',
  'void main() {',
  '  if (vCap < 0.999) {',   // 雪盖按世界坐标噪声逐片长出/消融：覆盖面积随季节权重连续变化
  '    vec2 q = vec2(vW.x + vW.y * 0.37, vW.z - vW.y * 0.21);',
  '    float nz = vnoise(q * 0.6) * 0.6 + vnoise(q * 2.4 + 7.0) * 0.4;',
  '    float k = 0.03 + 0.97 * smoothstep(0.0, 1.0, nz);',   // 恒大于 0：生长系数为 0 时雪盖彻底消失，不留残片；噪声窗口取满，两端无质量堆积
  '    if (k > vCap) discard;',   // 单调连续映射，不截断：覆盖面积随生长系数平滑变化
  '  }',
  '  float cov = vMisc.x;',
  '  float nw = vMisc.y * smoothstep(0.01, 0.14, cov) * (1.0 - smoothstep(0.86, 0.99, cov));',   // 噪声在覆盖度两端渐入渐出
  '  if (nw > 0.001) {',
  '    float nz = vnoise(vW.xz * 0.45) * 0.65 + vnoise(vW.xz * 1.7) * 0.35;',
  '    cov = clamp(cov + (nz - 0.5) * nw, 0.0, 1.0);',
  '  }',
  '  vec3 base = mix(vCol, uSnowCol, cov);',
  '  float sh = shadowAt(vSh);',
  '  vec3 lit = base * (vLA + vLS * sh);',
  '  float d = length(vW.xz - uBell.xz);',
  '  float q1 = (d - uTW.y) / (3.0 + 0.06 * uTW.y), q2 = (d - uTW.z) / (3.0 + 0.06 * uTW.z);',
  '  float band = exp(-q1 * q1) * uWI.x + exp(-q2 * q2) * uWI.y;',
  '  lit += band * vec3(0.16, 0.19, 0.24) * (0.3 + 0.7 * base);',
  '  lit = mix(lit, uFogCol, vMisc.z);',
  '  gl_FragColor = vec4(pow(max(lit, 0.0), vec3(0.4545)), 1.0);',
  '}'
].join('\n');

SH.shadowVS = [
  'attribute vec3 aPos; attribute vec4 aNrm; attribute vec4 aColA; attribute vec4 aPar;',
  'uniform mat4 uModel, uShadowVP;',
  SH_DEFORM,
  'void main() {',
  '  float kind = floor(aColA.a * 255.0 + 0.5), leaf;',
  '  vec3 n = aNrm.xyz; float nl = dot(n, n); n = nl > 1e-6 ? n * inversesqrt(nl) : vec3(0.0, 1.0, 0.0);',
  '  vec3 p = deform(aPos, n, kind, aPar, leaf);',
  '  gl_Position = uShadowVP * (uModel * vec4(p, 1.0));',
  '}'
].join('\n');
SH.shadowFS = GLSL_PREC + [
  'vec4 pack(float v) { vec4 r = fract(v * vec4(1.0, 255.0, 65025.0, 16581375.0)); r -= r.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0); return r; }',
  'void main() { gl_FragColor = pack(gl_FragCoord.z); }'
].join('\n');

SH.skyVS = [
  'attribute vec2 aPos; uniform mat4 uInvVP; varying vec3 vDir;',
  'void main() {',
  '  gl_Position = vec4(aPos, 0.0, 1.0);',
  '  vec4 a = uInvVP * vec4(aPos, 1.0, 1.0), b = uInvVP * vec4(aPos, -1.0, 1.0);',
  '  vDir = a.xyz / a.w - b.xyz / b.w;',
  '}'
].join('\n');
SH.skyFS = GLSL_PREC + [
  'uniform vec3 uTop, uHor, uSunCol, uSunDir, uCloud; uniform float uCloudAmt, uTime;',
  'varying vec3 vDir;',
  'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }',
  'float fbm(vec2 p) { float a = 0.0, w = 0.5; for (int i = 0; i < 4; i++) { a += w * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); w *= 0.5; } return a; }',
  'void main() {',
  '  vec3 d = normalize(vDir);',
  '  float g = pow(1.0 - clamp(d.y, 0.0, 1.0), 3.2);',
  '  vec3 c = mix(uTop, uHor, g);',
  '  float sd = max(dot(d, uSunDir), 0.0);',
  '  c += uSunCol * (pow(sd, 700.0) * 1.2 + pow(sd, 14.0) * 0.16 + pow(sd, 3.0) * 0.05);',
  '  if (d.y > 0.015) {',
  '    vec2 uv = d.xz / (d.y + 0.14) * 0.8 + vec2(uTime * 0.0035, 0.0);',
  '    float cl = smoothstep(1.0 - uCloudAmt, 1.0 - uCloudAmt + 0.3, fbm(uv) * 1.25) * smoothstep(0.015, 0.22, d.y);',
  '    c = mix(c, uCloud, cl * 0.8);',
  '  }',
  '  gl_FragColor = vec4(pow(max(c, 0.0), vec3(0.4545)), 1.0);',
  '}'
].join('\n');

SH.birdVS = [
  'attribute vec3 aPos; attribute vec4 aCol;',
  'uniform mat4 uVP; uniform vec3 uCam; uniform float uFogD;',
  'varying vec4 vCol; varying float vFog;',
  'void main() {',
  '  vCol = aCol;',
  '  vFog = 1.0 - exp(-length(aPos - uCam) * uFogD * 0.7);',
  '  gl_Position = uVP * vec4(aPos, 1.0);',
  '}'
].join('\n');
SH.birdFS = GLSL_PREC + [
  'uniform vec3 uFogCol; varying vec4 vCol; varying float vFog;',
  'void main() {',
  '  vec3 c = mix(pow(vCol.rgb, vec3(2.2)) * vCol.a, uFogCol, vFog);',
  '  gl_FragColor = vec4(pow(max(c, 0.0), vec3(0.4545)), 1.0);',
  '}'
].join('\n');

// 飘落物：aSeed.xyz 为盒内随机位置，w 为随机数；aKind 0 雪 1 花瓣 2 落叶
SH.fallVS = [
  'attribute vec4 aSeed; attribute float aKind;',
  'uniform mat4 uVP; uniform vec3 uC, uBox3, uCam, uSeason; uniform vec4 uTF;',
  'varying vec4 vCol; varying float vKind; varying float vRot;',
  'void main() {',
  '  float k = aKind, w = k < 0.5 ? uSeason.x : (k < 1.5 ? uSeason.y : uSeason.z);',
  '  float vis = smoothstep(aSeed.w * 0.75, aSeed.w * 0.75 + 0.25, w);',
  '  float fall = k < 0.5 ? 1.5 : (k < 1.5 ? 0.85 : 1.25);',
  '  float sway = k < 0.5 ? 0.5 : 1.3;',
  '  float t = uTF.x;',
  '  vec3 p = aSeed.xyz * uBox3;',
  '  p.y -= t * fall * (0.7 + 0.6 * aSeed.w);',
  '  p.x += sin(t * 0.7 + aSeed.w * 40.0) * sway + t * uTF.z;',
  '  p.z += cos(t * 0.55 + aSeed.w * 23.0) * sway + t * uTF.w;',
  '  p = mod(p, uBox3) - 0.5 * uBox3;',
  '  vec3 q = abs(p) / (0.5 * uBox3);',
  '  float ef = smoothstep(0.0, 0.12, 1.0 - max(max(q.x, q.y), q.z));',
  '  p += uC;',
  '  float d = length(p - uCam);',
  '  float size = (k < 0.5 ? 0.11 : (k < 1.5 ? 0.16 : 0.2)) * (0.7 + 0.6 * fract(aSeed.w * 7.3));',
  '  float px = size * uTF.y / d;',
  '  gl_PointSize = vis * ef * max(px, 1.3);',
  '  if (vis * ef < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); else gl_Position = uVP * vec4(p, 1.0);',
  '  vec3 c = vec3(1.0);',
  '  if (k > 0.5 && k < 1.5) c = mix(vec3(1.0, 0.82, 0.88), vec3(0.97, 0.62, 0.75), fract(aSeed.w * 13.7));',
  '  else if (k > 1.5) { float h = fract(aSeed.w * 5.1); c = h < 0.4 ? vec3(0.84, 0.24, 0.12) : (h < 0.75 ? vec3(0.93, 0.55, 0.15) : vec3(0.93, 0.76, 0.22)); }',
  '  vCol = vec4(c, (k < 0.5 ? 0.85 : 0.95) * min(1.0, px / 1.3));',
  '  vKind = k; vRot = aSeed.w * 6.28 + t * (k < 0.5 ? 0.0 : 1.6);',
  '}'
].join('\n');
// 枝头抖落的雪沫/花瓣/落叶（CPU 粒子）
SH.puffVS = [
  'attribute vec4 aP; attribute vec4 aC; attribute float aK;',
  'uniform mat4 uVP; uniform vec3 uCam; uniform float uPx;',
  'varying vec4 vCol; varying float vKind; varying float vRot;',
  'void main() {',
  '  gl_PointSize = max(aP.w * uPx / length(aP.xyz - uCam), 1.0);',
  '  gl_Position = uVP * vec4(aP.xyz, 1.0);',
  '  vCol = aC; vKind = aK; vRot = aP.x * 3.1 + aP.z * 1.7;',
  '}'
].join('\n');
SH.pointFS = GLSL_PREC + [
  'varying vec4 vCol; varying float vKind; varying float vRot;',
  'void main() {',
  '  vec2 q = gl_PointCoord * 2.0 - 1.0;',
  '  float a;',
  '  if (vKind < 0.5) a = smoothstep(1.0, 0.25, length(q));',
  '  else {',
  '    float c = cos(vRot), s = sin(vRot);',
  '    q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);',
  '    a = smoothstep(1.0, 0.8, length(q * vec2(1.0, vKind < 1.5 ? 2.0 : 1.6)));',
  '  }',
  '  a *= vCol.a;',
  '  if (a < 0.02) discard;',
  '  gl_FragColor = vec4(vCol.rgb, a);',
  '}'
].join('\n');
// 空中声波环
SH.ringVS = [
  'attribute vec2 aRing; uniform mat4 uVP; uniform vec3 uC; uniform float uR, uW; varying float vS;',
  'void main() {',
  '  float r = uR + aRing.y * uW;',
  '  vS = aRing.y;',
  '  gl_Position = uVP * vec4(uC + vec3(cos(aRing.x) * r, 0.0, sin(aRing.x) * r), 1.0);',
  '}'
].join('\n');
SH.ringFS = GLSL_PREC + [
  'uniform float uI; varying float vS;',
  'void main() { gl_FragColor = vec4(1.0, 0.97, 0.9, uI * (1.0 - vS * vS)); }'
].join('\n');
