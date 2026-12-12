/**
 * bloub 帧 → 小程序 Canvas 2D。
 *
 * 上游 Vue 组件用 SVG <mask> 把眼睛挖成身体上的洞；小程序没有内联 SVG，
 * 这里等效实现：先用 paper 色画出身体底色，再把绘制裁剪到身体轮廓内，
 * 用 ink 填满后用 paper 色画眼睛。边缘自动被 clip 裁掉，与 mask 行为一致。
 *
 * 绘制顺序严格照 BloubBot.vue：后半环 → 后层粒子 → 身体 → 前层粒子 →
 * 通知点 → 前半环。任何顺序变化都会破坏"环从球后面绕过去"的立体感。
 */
var c2d = require('./canvas2d.js');
var svgpath = require('./svgpath.js');

var VB = 158; // 与上游 repere.ts 的 DEMI_VIEWBOX 一致
var NOTIF_BLUE = '#2496e8';

function paintFrame(ctx, canvas, frame, size, dpr, ink, paper, scaleRadius) {
  if (!ctx || !frame) return;
  var px = size * (dpr || 1);
  var s = px / (2 * VB);
  var R = scaleRadius || 100;
  ctx.setTransform(s, 0, 0, s, px / 2, px / 2);
  ctx.clearRect(-VB, -VB, VB * 2, VB * 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  function drawDot(dot) {
    var fill = dot.color || (dot.depth === undefined ? ink : c2d.mixHex(paper, ink, dot.depth));
    ctx.globalAlpha = dot.opacity === undefined ? 1 : dot.opacity;
    ctx.fillStyle = fill;
    if (dot.d) {
      ctx.save();
      ctx.translate(dot.x, dot.y);
      ctx.rotate((dot.rot || 0) * Math.PI / 180);
      ctx.scale(R, R);
      svgpath.draw(ctx, dot.d);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function arcsOf(which) {
    var list = frame.arcs || [];
    for (var i = 0; i < list.length; i++) {
      var arc = list[i];
      var d = arc[which];
      if (!d) continue;
      ctx.globalAlpha = arc.opacity === undefined ? 1 : arc.opacity;
      ctx.lineWidth = arc.width;
      ctx.strokeStyle = c2d.linearGradient(ctx, arc.grad);
      svgpath.draw(ctx, d);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // 1. 后半环（被身体遮挡）
  arcsOf('back');

  // 2. 后层粒子
  if (frame.dotsBehind) {
    var dots = frame.dots || [];
    for (var d0 = 0; d0 < dots.length; d0++) drawDot(dots[d0]);
  }

  // 3. 身体：paper 底 + clip 内 ink 填充 + paper 色眼睛
  ctx.save();
  ctx.globalAlpha = frame.bodyAlpha === undefined ? 1 : frame.bodyAlpha;
  svgpath.draw(ctx, frame.bodyPath);
  ctx.fillStyle = paper;
  ctx.fill();

  ctx.save();
  svgpath.draw(ctx, frame.bodyPath);
  ctx.clip();
  ctx.fillStyle = ink;
  ctx.fillRect(-VB, -VB, VB * 2, VB * 2);
  ctx.fillStyle = paper;
  var eyes = frame.eyes || [];
  for (var e = 0; e < eyes.length; e++) {
    var eye = eyes[e];
    ctx.save();
    ctx.globalAlpha = (eye.alpha === undefined ? 1 : eye.alpha) * (frame.bodyAlpha === undefined ? 1 : frame.bodyAlpha);
    var m = c2d.parseTransform(eye.matrix);
    ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    svgpath.draw(ctx, eye.d);
    ctx.fill();
    ctx.restore();
  }
  if (frame.notch) {
    ctx.globalAlpha = frame.bodyAlpha === undefined ? 1 : frame.bodyAlpha;
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.arc(frame.notch.x, frame.notch.y, frame.notch.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore(); // 解除 clip
  ctx.restore(); // 恢复 bodyAlpha

  // 4. 前层粒子
  if (!frame.dotsBehind) {
    var dots2 = frame.dots || [];
    for (var d1 = 0; d1 < dots2.length; d1++) drawDot(dots2[d1]);
  }

  // 5. 通知点
  if (frame.notif) {
    ctx.fillStyle = NOTIF_BLUE;
    ctx.beginPath();
    ctx.arc(frame.notif.x, frame.notif.y, frame.notif.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. 前半环
  arcsOf('front');

  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

module.exports = { paintFrame: paintFrame, VIEWBOX_HALF: VB };
