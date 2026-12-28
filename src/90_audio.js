// ---------- 钟声：WebAudio 合成；近处撞击声明亮，远处回声渐闷渐远 ----------
function BellAudio() { this.ctx = null; this.muted = false; this.out = null; this.bus = null; this.rev = null; this.noise = null; }
BellAudio.prototype.ensure = function () {
  if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try { this.ctx = new AC(); } catch (e) { this.ctx = null; return false; }
  var c = this.ctx, i, n = Math.floor(c.sampleRate * 1.5), nb = c.createBuffer(1, n, c.sampleRate), d = nb.getChannelData(0);
  for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  this.noise = nb;
  this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.85;
  var comp = c.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3;
  this.out.connect(comp); comp.connect(c.destination);
  this.rev = c.createConvolver(); this.rev.buffer = this._impulse(3.8, 2.2);
  var rg = c.createGain(); rg.gain.value = 0.3;
  this.rev.connect(rg); rg.connect(this.out);
  this.bus = c.createGain(); this.bus.connect(this.out); this.bus.connect(this.rev);
  this._echo(0.58, 0.30, 1300, -0.55); this._echo(1.37, 0.19, 800, 0.6); this._echo(2.45, 0.11, 520, -0.25); this._echo(3.7, 0.06, 380, 0.3);
  return true;
};
BellAudio.prototype._impulse = function (sec, decay) {
  var c = this.ctx, n = Math.floor(c.sampleRate * sec), buf = c.createBuffer(2, n, c.sampleRate), ch, i;
  for (ch = 0; ch < 2; ch++) {
    var d = buf.getChannelData(ch), lp = 0;
    for (i = 0; i < n; i++) {
      var t = i / n, x = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      lp += (x - lp) * (1 - (0.25 + 0.6 * t));
      d[i] = lp;
    }
  }
  return buf;
};
BellAudio.prototype._echo = function (delay, gain, cutoff, pan) {
  var c = this.ctx, d = c.createDelay(5), g = c.createGain(), f = c.createBiquadFilter();
  d.delayTime.value = delay; g.gain.value = gain; f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.3;
  this.bus.connect(d); d.connect(f); f.connect(g);
  var s = c.createGain(); s.gain.value = 0.35;
  g.connect(s); s.connect(this.rev);
  if (c.createStereoPanner) { var p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out); } else g.connect(this.out);
};
BellAudio.prototype.setMuted = function (m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.85; };
BellAudio.prototype.bell = function (delay, vol) {
  if (!this.ensure()) return false;
  var c = this.ctx, t0 = c.currentTime + delay, f0 = 104, i;
  var parts = [[1, 0.5, 10], [2.02, 0.34, 7.5], [2.74, 0.24, 5.5], [3.76, 0.16, 4], [5.1, 0.1, 2.8], [6.6, 0.06, 1.9], [8.4, 0.035, 1.3]];
  for (i = 0; i < parts.length; i++) {
    var f = f0 * parts[i][0], g = c.createGain(), o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.frequency.value = f; o2.frequency.value = f + 0.5 + i * 0.33;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(parts[i][1] * vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + parts[i][2]);
    o1.connect(g); o2.connect(g); g.connect(this.bus);
    o1.start(t0); o2.start(t0); o1.stop(t0 + parts[i][2] + 0.1); o2.stop(t0 + parts[i][2] + 0.1);
  }
  var ns = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain();
  ns.buffer = this.noise; bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 0.8;
  ng.gain.setValueAtTime(0.5 * vol, t0); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
  ns.connect(bp); bp.connect(ng); ng.connect(this.bus); ns.start(t0); ns.stop(t0 + 0.15);
  var th = c.createOscillator(), tg = c.createGain();
  th.frequency.setValueAtTime(82, t0); th.frequency.exponentialRampToValueAtTime(52, t0 + 0.2);
  tg.gain.setValueAtTime(0.45 * vol, t0); tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
  th.connect(tg); tg.connect(this.bus); th.start(t0); th.stop(t0 + 0.32);
  return true;
};
// 群鸟振翅：按起飞时刻分组，音量随数量，声像随方位
BellAudio.prototype.flutter = function (delay, vol, pan) {
  if (vol <= 0.002 || !this.ensure()) return;
  var c = this.ctx, t0 = c.currentTime + delay, dur = 1.6;
  var ns = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  ns.buffer = this.noise; ns.loop = true;
  bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 0.6;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.12); g.gain.setTargetAtTime(0, t0 + 0.45, 0.3);
  lfo.frequency.value = 11 + Math.random() * 6; lg.gain.value = vol * 0.7;
  lfo.connect(lg); lg.connect(g.gain);
  ns.connect(bp); bp.connect(g);
  if (c.createStereoPanner) { var p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(this.rev); p.connect(this.out); }
  else { g.connect(this.rev); g.connect(this.out); }
  ns.start(t0); lfo.start(t0); ns.stop(t0 + dur); lfo.stop(t0 + dur);
};
BellAudio.prototype.flutterFor = function (takeoff, list) {
  if (!this.ensure()) return;
  var bins = {}, i, b;
  for (i = 0; i < takeoff.length; i++) {
    b = takeoff[i]; var k = Math.floor(b.delay / 0.3);
    if (!bins[k]) bins[k] = { n: 0, pan: 0, d: b.delay };
    bins[k].n++; bins[k].pan += list[b.id].ox * 0 + (list[b.id].px - BELL.x) / Math.max(1, list[b.id].dist);
  }
  for (var key in bins) {
    var q = bins[key];
    this.flutter(q.d, Math.min(0.07, 0.014 * q.n), q.pan / q.n * 0.8);
  }
};
