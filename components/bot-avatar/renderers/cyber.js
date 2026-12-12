/**
 * 赛博眼头像渲染器 —— definition="cyber"（oba 家族的一个头像，不是独立引擎）。
 *
 * 定位：与其它头像共用 oba 的状态 / 眨眼 / 视线驱动，只是渲染成"反色"外观——
 * 正常头像是「亮身 + 黑眼」，赛博眼是「黑屏 + 亮眼」：整屏黑底，两只放大的
 * 赛博青（默认 #00F0FF）立体胶囊眼，带辉光。
 *
 * 立体眼算法移植自 bloub 的球面眼模型（src/bot/face.ts，MIT，Jérémy Perret）：
 * 两只眼放在单位球面 ±EYE_SPLIT 处，经 yaw/pitch/roll 旋转后取各自切平面基，
 * 靠球缘的那只眼会被自然压缩、倾斜，从而有体积感。眨动/视线数据来自
 * Open Bot Avatar 的 eye mark.height 与 dx/dy（MIT，Dominik Scholz）。
 */
var c2d = require('./canvas2d.js');

var EYE_SPLIT = 15.46;      // bloub：两眼在球面上的半张角（度）
var REST_YAW = 28.49;       // bloub REST_GAZE：默认头朝向，制造立体观感
var REST_PITCH = 28.62;
var REST_ROLL = -13;
var OBA_EYE_REST_RATIO = 2.75; // oba pill 眼静止时的 h/w（所有头像定义通用），作为睁眼比例基准

function deg(d) { return d * Math.PI / 180; }
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

/** 在两向量张成的平面内旋转一个角度（移植自 bloub face.ts spin） */
function spin(u, v, ang) {
  var c = Math.cos(ang), s = Math.sin(ang);
  return [
    [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s],
    [v[0] * c - u[0] * s, v[1] * c - u[1] * s, v[2] * c - u[2] * s]
  ];
}

/** 球面眼位姿：yaw/pitch/roll 旋转后，两只眼的投影中心 + 切平面矩阵 + 深度 */
function eyePoses(yaw, pitch, roll, R, split) {
  var f = [0, 0, 1], right = [1, 0, 0], down = [0, 1, 0], r;
  r = spin(f, right, deg(yaw)); f = r[0]; right = r[1];
  r = spin(down, f, deg(pitch)); down = r[0]; f = r[1];
  r = spin(right, down, deg(roll)); right = r[0]; down = r[1];
  function build(side) {
    var e = spin(f, right, deg(split * side)), ef = e[0], er = e[1];
    return { x: ef[0] * R, y: ef[1] * R, a: er[0], b: er[1], c: down[0], d: down[1], depth: ef[2] };
  }
  return [build(-1), build(1)];
}

/**
 * paintFrame
 * @param opts { dpr, eyeColor, bg, eyeScale, spread, glow, tilt, kind, time }
 */
function paintFrame(ctx, canvas, frame, size, opts) {
  if (!ctx || !frame) return;
  opts = opts || {};
  var dpr = opts.dpr || 1;
  var px = size * dpr;
  var eyeColor = opts.eyeColor || '#00F0FF';
  var bg = opts.bg || '#05070A';
  var eyeScale = opts.eyeScale === undefined ? 0.78 : opts.eyeScale;
  var spread = opts.spread === undefined ? 0.5 : opts.spread;
  var glow = opts.glow === undefined ? 1 : opts.glow;
  var tilt = opts.tilt || 0;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, px, px);

  var eyes = collectEyes(frame, opts.kind, opts.time || 0);
  if (!eyes.length) { ctx.setTransform(1, 0, 0, 1, 0, 0); return; }

  // 视线取两眼平均（来自 oba 的 dx/dy），驱动头朝向；两眼在同一球面上一起转
  var gx = ((eyes[0].gazeX || 0) + (eyes[1].gazeX || 0)) / 2;
  var gy = ((eyes[0].gazeY || 0) + (eyes[1].gazeY || 0)) / 2;
  var yaw = REST_YAW + gx * 42;
  var pitch = REST_PITCH - gy * 30;
  var roll = REST_ROLL + tilt;

  var poses = eyePoses(yaw, pitch, roll, 1, EYE_SPLIT);
  var w = px * eyeScale * 0.31;
  var h = w * 1.8;
  var cx = px / 2, cy = px * 0.5;
  // 以两眼球面坐标的中点为锚，把相对差异映射到画布：避免 REST_PITCH 抬头
  // 带来的大幅 y 偏移把眼睛顶出画布；同时保留两眼的分离与立体压缩。
  var midX = (poses[0].x + poses[1].x) / 2;
  var midY = (poses[0].y + poses[1].y) / 2;
  var sep = clamp(spread, 0, 1) * 0.44; // 两眼分离尺度

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (var i = 0; i < 2 && i < poses.length; i++) {
    var p = poses[i];
    var e = eyes[i] || eyes[0];
    if (p.depth <= 0.02) continue;            // 转到球背面的眼睛不画
    var open = e.open === undefined ? 1 : e.open;
    var k = 0.06 + 0.94 * clamp(open, 0, 1);  // 眨眼 = 切平面内的纵向压缩
    var ex = cx + (p.x - midX) * px * sep * 2.2;
    var ey = cy + (p.y - midY) * px * 0.08 + (e.shiftY || 0) * h;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.transform(p.a, p.b * k, p.c, p.d * k, 0, 0);
    ctx.shadowColor = eyeColor;
    ctx.shadowBlur = glow ? Math.max(2, w * 0.3 * glow) : 0;
    ctx.fillStyle = eyeColor;
    c2d.roundRectPath(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) / 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** 从 oba 帧抽取两眼 { open, gazeX, gazeY, shiftY }；空帧用确定性眨眼兜底 */
function collectEyes(frame, kind, time) {
  var list = [];
  var surface = frame.surface || {};
  var se = surface.eyes || [];
  for (var k = 0; k < se.length && k < 2; k++) {
    var item = se[k];
    var mark = item.mark || {};
    // 用 h/w 归一（睁眼恒为 2.75），与具体头像定义的绝对尺寸无关
    var ratio = (mark.width && mark.height) ? (mark.height / mark.width) : OBA_EYE_REST_RATIO;
    var open = clamp(ratio / OBA_EYE_REST_RATIO, 0.04, 1);
    list.push({
      open: open,
      gazeX: clamp(item.dx || 0, -1, 1),
      gazeY: clamp(item.dy || 0, -1, 1),
      shiftY: (1 - open) * 0.12 // 眨眼时轻微下压，避免依赖绝对坐标
    });
  }
  if (!list.length) {
    var o = syntheticBlink(time || 0);
    list = [{ open: o, gazeX: 0, gazeY: 0, shiftY: 0 }, { open: o, gazeX: 0, gazeY: 0, shiftY: 0 }];
  }
  return list;
}

var syntheticBlink = function (t) {
  var slot = 3.8, phase = t % slot;
  if (phase < 0.18) return Math.max(0.06, 1 - Math.sin(Math.PI * (phase / 0.18)));
  return 1;
};

module.exports = { paintFrame: paintFrame, collectEyes: collectEyes, eyePoses: eyePoses };
