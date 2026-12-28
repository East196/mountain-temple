// ---------- WebGL 渲染器 ----------
function GLProgram(gl, vsSrc, fsSrc, attribs) {
  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
    return s;
  }
  var p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vsSrc)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fsSrc));
  for (var name in attribs) gl.bindAttribLocation(p, attribs[name], name);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (var i = 0; i < n; i++) {
    var info = gl.getActiveUniform(p, i), nm = info.name.replace(/\[0\]$/, '');
    u[nm] = gl.getUniformLocation(p, info.name);
  }
  this.p = p; this.u = u;
}
var IDENT = M4.create();

function Renderer(canvas) {
  this.canvas = canvas;
  var opts = { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
  var gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
  if (!gl) throw new Error('WebGL unavailable');
  this.gl = gl;
  this.isGL2 = (typeof WebGL2RenderingContext !== 'undefined') && gl instanceof WebGL2RenderingContext;
  var dbg = gl.getExtension('WEBGL_debug_renderer_info');
  this.rendererName = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  this.soft = /swiftshader|llvmpipe|software|basic render/i.test(this.rendererName);
  this.init();
}
Renderer.prototype.init = function () {
  var gl = this.gl, i, n = 96;
  this.progMain = new GLProgram(gl, SH.mainVS, SH.mainFS, { aPos: 0, aNrm: 1, aColA: 2, aColB: 3, aPar: 4 });
  this.progShadow = new GLProgram(gl, SH.shadowVS, SH.shadowFS, { aPos: 0, aNrm: 1, aColA: 2, aPar: 4 });
  this.progSky = new GLProgram(gl, SH.skyVS, SH.skyFS, { aPos: 0 });
  this.progBird = new GLProgram(gl, SH.birdVS, SH.birdFS, { aPos: 0, aCol: 1 });
  this.progFall = new GLProgram(gl, SH.fallVS, SH.pointFS, { aSeed: 0, aKind: 1 });
  this.progPuff = new GLProgram(gl, SH.puffVS, SH.pointFS, { aP: 0, aC: 1, aK: 2 });
  this.progRing = new GLProgram(gl, SH.ringVS, SH.ringFS, { aRing: 0 });
  this.skyBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var rd = new Float32Array((n + 1) * 4);
  for (i = 0; i <= n; i++) { var a = i / n * TAU; rd[i * 4] = a; rd[i * 4 + 1] = -1; rd[i * 4 + 2] = a; rd[i * 4 + 3] = 1; }
  this.ringBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, this.ringBuf);
  gl.bufferData(gl.ARRAY_BUFFER, rd, gl.STATIC_DRAW);
  this.ringN = (n + 1) * 2;
  this.birdPos = null; this.birdCol = null; this.puffBuf = null; this.fallBuf = null; this.fallN = 0;
  this.whiteTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  this._shadowKey = null;
  this.initShadow();
};
Renderer.prototype.initShadow = function () {
  var gl = this.gl, size = this.soft ? 1024 : 2048;
  this.shadowSize = size;
  var tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  var rb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
  var fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  this.shadowOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  this.shadowTex = tex; this.shadowFb = fb;
};
Renderer.prototype._buf = function (data, target, usage) {
  var gl = this.gl, b = gl.createBuffer();
  gl.bindBuffer(target, b); gl.bufferData(target, data, usage);
  return b;
};
Renderer.prototype.uploadMesh = function (batches) {
  var self = this;
  return batches.map(function (bt) {
    return {
      n: bt.tris * 3,
      pos: self._buf(bt.pos, self.gl.ARRAY_BUFFER, self.gl.STATIC_DRAW), nrm: self._buf(bt.nrm, self.gl.ARRAY_BUFFER, self.gl.STATIC_DRAW),
      ca: self._buf(bt.ca, self.gl.ARRAY_BUFFER, self.gl.STATIC_DRAW), cb: self._buf(bt.cb, self.gl.ARRAY_BUFFER, self.gl.STATIC_DRAW),
      par: self._buf(bt.par, self.gl.ARRAY_BUFFER, self.gl.STATIC_DRAW), idx: self._buf(bt.idx, self.gl.ELEMENT_ARRAY_BUFFER, self.gl.STATIC_DRAW)
    };
  });
};
Renderer.prototype.bindMesh = function (m) {
  var gl = this.gl;
  gl.bindBuffer(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nrm); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.ca); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.cb); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.par); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
};
Renderer.prototype.setDeform = function (p, U) {
  var gl = this.gl;
  gl.uniform3fv(p.u.uSeason, U.season);
  gl.uniform4f(p.u.uTW, U.time, U.wave[0], U.wave[2], 0);
  gl.uniform4f(p.u.uWI, U.wave[1], U.wave[3], 0, 0);
  gl.uniform3fv(p.u.uBell, U.bell);
};
Renderer.prototype.renderShadow = function (U) {
  var gl = this.gl, p = this.progShadow, i;
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb);
  gl.viewport(0, 0, this.shadowSize, this.shadowSize);
  gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
  gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3.0);
  gl.useProgram(p.p);
  gl.uniformMatrix4fv(p.u.uShadowVP, false, U.shadowVP);
  this.setDeform(p, U);
  gl.uniformMatrix4fv(p.u.uModel, false, IDENT);
  for (i = 0; i < U.meshes.length; i++) { this.bindMesh(U.meshes[i]); gl.drawElements(gl.TRIANGLES, U.meshes[i].n, gl.UNSIGNED_SHORT, 0); }
  gl.uniformMatrix4fv(p.u.uModel, false, U.bellModel); this.bindMesh(U.bellMesh); gl.drawElements(gl.TRIANGLES, U.bellMesh.n, gl.UNSIGNED_SHORT, 0);
  gl.uniformMatrix4fv(p.u.uModel, false, U.strikerModel); this.bindMesh(U.strikerMesh); gl.drawElements(gl.TRIANGLES, U.strikerMesh.n, gl.UNSIGNED_SHORT, 0);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
};
Renderer.prototype.render = function (U) {
  var gl = this.gl, c = this.canvas, W = c.width, H = c.height, p, i;
  if (this.shadowOk && this._shadowKey !== U.shadowKey) { this.renderShadow(U); this._shadowKey = U.shadowKey; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, H);
  gl.depthMask(true); gl.disable(gl.BLEND);
  gl.clearColor(Math.pow(U.fogCol[0], 0.4545), Math.pow(U.fogCol[1], 0.4545), Math.pow(U.fogCol[2], 0.4545), 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // 天空
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  p = this.progSky; gl.useProgram(p.p);
  gl.uniformMatrix4fv(p.u.uInvVP, false, U.ivp);
  gl.uniform3fv(p.u.uTop, U.skyTop); gl.uniform3fv(p.u.uHor, U.skyHor); gl.uniform3fv(p.u.uSunCol, U.skySun);
  gl.uniform3fv(p.u.uSunDir, U.sunDir); gl.uniform3fv(p.u.uCloud, U.cloudCol);
  gl.uniform1f(p.u.uCloudAmt, U.cloudAmt); gl.uniform1f(p.u.uTime, U.time);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // 场景
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  p = this.progMain; gl.useProgram(p.p);
  gl.uniformMatrix4fv(p.u.uVP, false, U.vp); gl.uniformMatrix4fv(p.u.uShadowVP, false, U.shadowVP);
  this.setDeform(p, U);
  gl.uniform3fv(p.u.uSunDir, U.sunDir); gl.uniform3fv(p.u.uSunCol, U.sunCol);
  gl.uniform3fv(p.u.uSkyAmb, U.skyAmb); gl.uniform3fv(p.u.uGndAmb, U.gndAmb); gl.uniform3fv(p.u.uCam, U.cam);
  gl.uniform3f(p.u.uFogP, U.fogD, U.glow, 0);
  gl.uniform3fv(p.u.uSnowCol, U.snowCol); gl.uniform3fv(p.u.uFogCol, U.fogCol);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowOk ? this.shadowTex : this.whiteTex);
  gl.uniform1i(p.u.uShadowMap, 0);
  gl.uniform3f(p.u.uShadowP, 1 / this.shadowSize, this.shadowOk ? 1 : 0, U.shadowQ);
  gl.uniformMatrix4fv(p.u.uModel, false, IDENT);
  for (i = 0; i < U.meshes.length; i++) { this.bindMesh(U.meshes[i]); gl.drawElements(gl.TRIANGLES, U.meshes[i].n, gl.UNSIGNED_SHORT, 0); }
  gl.uniformMatrix4fv(p.u.uModel, false, U.bellModel); this.bindMesh(U.bellMesh); gl.drawElements(gl.TRIANGLES, U.bellMesh.n, gl.UNSIGNED_SHORT, 0);
  gl.uniformMatrix4fv(p.u.uModel, false, U.strikerModel); this.bindMesh(U.strikerMesh); gl.drawElements(gl.TRIANGLES, U.strikerMesh.n, gl.UNSIGNED_SHORT, 0);
  // 飞鸟
  gl.disable(gl.CULL_FACE);
  if (U.birdN > 0) {
    p = this.progBird; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uVP, false, U.vp); gl.uniform3fv(p.u.uCam, U.cam);
    gl.uniform1f(p.u.uFogD, U.fogD); gl.uniform3fv(p.u.uFogCol, U.fogCol);
    if (!this.birdPos) { this.birdPos = gl.createBuffer(); this.birdCol = gl.createBuffer(); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.birdPos); gl.bufferData(gl.ARRAY_BUFFER, U.birdPos.subarray(0, U.birdN * 3), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.birdCol); gl.bufferData(gl.ARRAY_BUFFER, U.birdCol.subarray(0, U.birdN * 4), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, U.birdN);
  }
  // 飘落物与枝头抖落物
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
  if (U.showFall && this.fallN > 0) {
    p = this.progFall; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uVP, false, U.vp); gl.uniform3fv(p.u.uC, U.fallC); gl.uniform3fv(p.u.uBox3, U.fallBox);
    gl.uniform3fv(p.u.uCam, U.cam); gl.uniform3fv(p.u.uSeason, U.season);
    gl.uniform4f(p.u.uTF, U.time, U.pxScale, U.wind[0], U.wind[1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fallBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    gl.drawArrays(gl.POINTS, 0, this.fallN);
  }
  if (U.puffN > 0) {
    p = this.progPuff; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uVP, false, U.vp); gl.uniform3fv(p.u.uCam, U.cam); gl.uniform1f(p.u.uPx, U.pxScale);
    if (!this.puffBuf) this.puffBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.puffBuf); gl.bufferData(gl.ARRAY_BUFFER, U.puffData.subarray(0, U.puffN * 9), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 36, 16);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 36, 32);
    gl.drawArrays(gl.POINTS, 0, U.puffN);
  }
  // 空中声波环（叠加混合）
  if (U.rings.length) {
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    p = this.progRing; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uVP, false, U.vp); gl.uniform3fv(p.u.uC, U.bell);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (i = 0; i < U.rings.length; i++) {
      var rg = U.rings[i];
      if (rg[2] <= 0.003) continue;
      gl.uniform1f(p.u.uR, rg[0]); gl.uniform1f(p.u.uW, rg[1]); gl.uniform1f(p.u.uI, rg[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.ringN);
    }
  }
  gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
};
// 飘落物静态缓冲：每粒子 5 个 float（seed.xyz, seed.w, kind）
Renderer.prototype.uploadFall = function (n, seed) {
  var gl = this.gl;
  this.fallN = n;
  this.fallBuf = this._buf(seed, gl.ARRAY_BUFFER, gl.STATIC_DRAW);
};
