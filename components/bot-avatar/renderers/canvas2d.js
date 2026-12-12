/**
 * 小程序 Canvas 2D 通用绘制工具。
 * 两套引擎的渲染器共用这里的矩阵、变换串解析、渐变与圆角矩形能力。
 */
var svgpath = require('./svgpath.js');

function multiply(a, b) {
  // a、b 均为 SVG 顺序的 6 元仿射矩阵 [a,b,c,d,e,f]，返回 a ∘ b
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5]
  ];
}

function applyTransform(ctx, m, scale, offsetX, offsetY) {
  ctx.setTransform(
    scale * m[0], scale * m[1], scale * m[2], scale * m[3],
    scale * m[4] - (offsetX || 0), scale * m[5] - (offsetY || 0)
  );
}

/** 解析 SVG transform 字符串（translate / rotate / scale / matrix），返回 6 元矩阵 */
function parseTransform(str) {
  var m = [1, 0, 0, 1, 0, 0];
  if (!str || typeof str !== 'string') return m;
  var re = /(translate|rotate|scale|matrix)\s*\(([^)]*)\)/g;
  var match;
  while ((match = re.exec(str))) {
    var name = match[1];
    var nums = (match[2].match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || []).map(Number);
    var local;
    if (name === 'translate') local = [1, 0, 0, 1, nums[0] || 0, nums[1] || 0];
    else if (name === 'scale') local = [nums[0] || 1, 0, 0, nums.length > 1 ? nums[1] : (nums[0] || 1), 0, 0];
    else if (name === 'rotate') {
      var ang = (nums[0] || 0) * Math.PI / 180;
      var c = Math.cos(ang), s = Math.sin(ang);
      local = [c, s, -s, c, 0, 0];
      // rotate(a cx cy) 等价于 translate(cx cy) rotate(a) translate(-cx -cy)
      if (nums.length >= 3) local = multiply([1, 0, 0, 1, nums[1], nums[2]], multiply(local, [1, 0, 0, 1, -nums[1], -nums[2]]));
    } else if (name === 'matrix') local = nums.slice(0, 6);
    else continue;
    m = multiply(m, local);
  }
  return m;
}

/** 圆角矩形（兼容没有 roundRect 的小程序 canvas） */
function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(Math.max(r || 0, 0), Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function linearGradient(ctx, g) {
  var grad = ctx.createLinearGradient(g.x1, g.y1, g.x2, g.y2);
  var stops = g.stops || [];
  for (var i = 0; i < stops.length; i++) {
    grad.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), stops[i]);
  }
  return grad;
}

/** 两段十六进制颜色插值，用于 bloub 粒子的景深雾化 */
function mixHex(a, b, t) {
  function parse(hex) {
    var h = (hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  var ca = parse(a), cb = parse(b);
  var out = [];
  for (var i = 0; i < 3; i++) {
    var v = Math.round(ca[i] + (cb[i] - ca[i]) * t);
    out.push(('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2));
  }
  return '#' + out.join('');
}

module.exports = {
  multiply: multiply,
  applyTransform: applyTransform,
  parseTransform: parseTransform,
  roundRectPath: roundRectPath,
  linearGradient: linearGradient,
  mixHex: mixHex,
  drawPath: svgpath.draw
};
