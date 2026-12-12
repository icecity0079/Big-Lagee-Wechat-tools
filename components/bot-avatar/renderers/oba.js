/**
 * Open Bot Avatar 帧 → 小程序 Canvas 2D。
 * 上游 avatarFrame() 已经是纯数据（截面 path + 眼睛 mark + 丝带），
 * 这里只负责按 back-to-front 顺序绘制，并把 SVG d 解析成显式路径命令。
 */
var c2d = require('./canvas2d.js');
var svgpath = require('./svgpath.js');

var pathCache = Object.create(null);
var CACHE_MAX = 512;

function cachedParse(d) {
  if (!d) return [];
  var hit = pathCache[d];
  if (hit) return hit;
  var parsed = svgpath.parse(d);
  if (Object.keys(pathCache).length > CACHE_MAX) pathCache = Object.create(null);
  pathCache[d] = parsed;
  return parsed;
}

function paintFrame(ctx, canvas, frame, size, dpr) {
  if (!ctx || !frame) return;
  var scale = size / 100 * (dpr || 1);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  var paths = Object.create(null);
  for (var i = 0; i < frame.paths.length; i++) {
    var p = frame.paths[i];
    paths[p.id] = { d: cachedParse(p.d), evenOdd: !!p.evenOdd };
  }

  var root = frame.root || [1, 0, 0, 1, 0, 0];
  for (var j = 0; j < frame.shapes.length; j++) {
    var shape = frame.shapes[j];
    var m = c2d.multiply(root, shape.matrix || [1, 0, 0, 1, 0, 0]);
    c2d.applyTransform(ctx, m, scale, 0, 0);

    if (shape.kind === 'slice') {
      var sec = paths[shape.path];
      if (!sec) continue;
      ctx.fillStyle = frame.color;
      svgpath.draw(ctx, sec.d);
      ctx.fill(sec.evenOdd ? 'evenodd' : 'nonzero');
    } else if (shape.kind === 'eye') {
      var mark = shape.mark || {};
      ctx.fillStyle = frame.ink;
      ctx.strokeStyle = frame.ink;
      if (mark.shape === 'pill') {
        c2d.roundRectPath(ctx, mark.x, mark.y, mark.width, mark.height, mark.radius);
        ctx.fill();
      } else if (mark.shape === 'arc') {
        ctx.lineWidth = mark.strokeWidth || 2;
        svgpath.draw(ctx, cachedParse(mark.d));
        ctx.stroke();
      } else if (mark.d) {
        svgpath.draw(ctx, cachedParse(mark.d));
        ctx.fill();
      }
    } else if (shape.kind === 'ribbon') {
      ctx.fillStyle = c2d.linearGradient(ctx, shape.gradient);
      svgpath.draw(ctx, cachedParse(shape.d));
      ctx.fill('nonzero');
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

module.exports = { paintFrame: paintFrame };
