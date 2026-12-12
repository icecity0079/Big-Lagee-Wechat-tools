/**
 * 赛博眼渲染器 —— "整屏即头像"的反色模式。
 *
 * 设计：整个 canvas 作为一张黑色"脸"，不画身体轮廓；只把引擎产出的两只
 * 眼睛抽出来，放大到接近画布尺寸，用赛博青（默认 #00F0FF）着色并发光。
 * 引擎的睁眼/眨眼/笑眼/视线数据全部保留：
 *   - oba  : frame.shapes 里 kind==='eye' 的 mark（pill 用 height 表示睁眼程度，
 *            happy 时是 arc 路径），matrix 带视线方向；
 *   - bloub: frame.eyes[] 的 d + matrix（眨眼已编码进 matrix 的纵向压缩）。
 *
 * 该渲染器把"眼睛大小"当作整体尺寸的一个比例（eyeScale，默认 0.78），
 * 两只眼横向排布在画布中央，纵向居中；不依赖上游的 viewBox 位置，
 * 因此放大后不会跑出画布，也能适配 size 任意取值。
 */
var c2d = require('./canvas2d.js');
var svgpath = require('./svgpath.js');

/** oba pill 眼睛在静止时的 viewBox 高度，用作睁眼比例的基准 */
var OBA_EYE_REST_H = 18.3425;

/**
 * paintFrame
 * @param ctx       CanvasRenderingContext2D
 * @param canvas    canvas node
 * @param frame     引擎帧（oba frame 或 bloub frame）
 * @param opts      { dpr, eyeColor, bg, ink, paper, kind,
 *                     eyeScale, glow, spread, tilt }
 */
function paintFrame(ctx, canvas, frame, size, opts) {
  if (!ctx || !frame) return;
  opts = opts || {};
  var dpr = opts.dpr || 1;
  var px = size * dpr;
  var eyeColor = opts.eyeColor || '#00F0FF';
  var bg = opts.bg || '#05070A';
  var eyeScale = opts.eyeScale === undefined ? 0.78 : opts.eyeScale;
  var glow = opts.glow === undefined ? 1 : opts.glow;
  var spread = opts.spread === undefined ? 0.5 : opts.spread;
  var tilt = opts.tilt || 0;

  _fallbackTime = opts.time || 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // 黑底：整屏即"脸"
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, px, px);

  var eyes = collectEyes(frame, opts.kind);
  if (!eyes.length) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return;
  }

  // 两只眼在画布中的目标中心：以画布中心为基准，左右各偏移 spread 的一半
  var cx = px / 2;
  var cy = px / 2;
  // 单眼宽度 = 画布边长 * eyeScale * 0.5（两只合计接近 eyeScale）
  var eyeW = px * eyeScale * 0.5;
  var eyeH = eyeW * 2.05; // 竖长的赛博眼
  var gap = px * spread * 0.5;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (var i = 0; i < eyes.length && i < 2; i++) {
    var e = eyes[i];
    // 左右分布：第一只偏左、第二只偏右
    var side = eyes.length === 1 ? 0 : (i === 0 ? -1 : 1);
    var ex = cx + side * gap;
    var ey = cy + (e.shiftY || 0) * eyeH;
    var open = e.open === undefined ? 1 : e.open; // 0 闭 / 1 睁
    var h = Math.max(0.6, eyeH * open); // 闭眼留一条缝

    ctx.save();
    ctx.translate(ex, ey);
    // 视线方向：oba 的 matrix / bloub 的 gaze 都收敛到 [-1,1]
    var gx = e.gazeX || 0;
    var gy = e.gazeY || 0;
    ctx.transform(1, 0, gx * 0.16, 1, 0, 0);
    ctx.rotate((tilt + (e.roll || 0)) * Math.PI / 180);

    ctx.shadowColor = eyeColor;
    ctx.shadowBlur = (glow ? Math.max(2, eyeW * 0.28 * glow) : 0);
    ctx.fillStyle = eyeColor;
    ctx.strokeStyle = eyeColor;

    if (e.path) {
      // 笑眼 / 自定义路径：按目标宽度缩放后描边
      var bb = pathBounds(e.path);
      var sx = eyeW / Math.max(1e-6, bb.w);
      var sy = (h / Math.max(1e-6, bb.h));
      ctx.save();
      ctx.translate(-bb.cx * sx, -bb.cy * sy);
      ctx.transform(sx, 0, 0, sy, 0, 0);
      ctx.lineWidth = Math.max(2, eyeW * 0.16);
      svgpath.draw(ctx, e.path);
      ctx.stroke();
      ctx.restore();
    } else {
      // 胶囊眼：睁眼比例控制高度，底部固定（上眼睑下压的观感）
      var w = eyeW;
      var r = Math.min(w, h) / 2;
      c2d.roundRectPath(ctx, -w / 2, -h / 2, w, h, r);
      ctx.fill();

      // 赛博瞳孔：在视线允许范围内移动的一条亮缝，增强"电子眼"感
      if (open > 0.25) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = bg;
        var pw = w * 0.16;
        var ph = h * 0.62;
        var px2 = gx * w * 0.16;
        var py2 = gy * h * 0.18;
        c2d.roundRectPath(ctx, px2 - pw / 2, py2 - ph / 2, pw, ph, pw / 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** 从两种引擎的帧里抽取眼睛的统一描述：open / path / gazeX / gazeY / shiftY */
function collectEyes(frame, kind) {
  var out = [];
  if (kind === 'bloub' || (!kind && frame.eyes && frame.bodyPath)) {
    var be = frame.eyes || [];
    for (var i = 0; i < be.length && i < 2; i++) {
      var m = c2d.parseTransform(be[i].matrix || '');
      // matrix 的 d 分量（索引3）在正常时≈0.84，眨眼时缩小，映射成睁眼比例
      var open = Math.max(0.04, Math.min(1, (m[3] || 0) / 0.84));
      out.push({
        path: be[i].d,
        open: open,
        gazeX: (m[4] || 0) / 60, gazeY: (m[5] || 0) / 60,
        shiftY: 0,
        alpha: be[i].alpha
      });
    }
    if (out.length) return out;
  } else {
    // oba：surface.eyes 比 shapes 更完整（含 waiting 的细缝 path 眼），
    // 且带 dx/dy 视线偏移；shapes 在 thinking/blocked 时会故意不带 eye。
    var surface = frame.surface || {};
    var list = surface.eyes || [];
    for (var k = 0; k < list.length && k < 2; k++) {
      var item = list[k];
      var mark = item.mark || {};
      var e = { gazeX: item.dx || 0, gazeY: item.dy || 0, roll: 0 };
      if (mark.shape === 'pill' && mark.width && mark.height) {
        e.open = Math.max(0.04, Math.min(1, mark.height / OBA_EYE_REST_H));
        // 眨眼时 mark.y 从 39.8 下移到 49.8；这里只取一小部分做"眼睑下压"观感
        e.shiftY = Math.max(0, (mark.y - 39.92) / OBA_EYE_REST_H) * 0.3;
      } else if (mark.d) {
        // arc（笑眼）/ path（细缝眼）
        e.path = mark.d;
        e.open = 1;
      }
      out.push(e);
    }
    if (out.length) return out;
  }
  // 兜底：上游在 thinking/blocked 隐藏了眼睛。cyber 模式的灵魂就是眼睛，
  // 不能因为没有 mark 就黑屏——给一对默认睁眼，并用确定性眨眼让它保持灵动。
  return [
    { open: syntheticBlink(_fallbackTime), gazeX: 0, gazeY: 0, shiftY: 0 },
    { open: syntheticBlink(_fallbackTime), gazeX: 0, gazeY: 0, shiftY: 0 }
  ];
}

/** 兜底眨眼的确定性相位（仅当上游不提供眼睛 mark 时使用） */
var _fallbackTime = 0;
function syntheticBlink(t) {
  var slot = 3.8;
  var phase = t % slot;
  if (phase < 0.18) {
    var u = phase / 0.18;
    return Math.max(0.06, 1 - Math.sin(Math.PI * u));
  }
  return 1;
}

/** 粗略求 SVG 路径的包围盒（用于把笑眼路径缩放定位到目标尺寸） */
function pathBounds(d) {
  var nums = [];
  var re = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;
  var m;
  while ((m = re.exec(d || ''))) nums.push(parseFloat(m[0]));
  var xs = [], ys = [];
  // 路径命令的坐标是成对出现的（M/L/Q/T/C 等），简单成对收集即可覆盖
  for (var i = 0; i + 1 < nums.length; i += 2) {
    xs.push(nums[i]);
    ys.push(nums[i + 1]);
  }
  if (!xs.length) return { cx: 0, cy: 0, w: 1, h: 1 };
  var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
  var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    w: Math.max(1e-6, maxX - minX),
    h: Math.max(1e-6, maxY - minY)
  };
}

module.exports = { paintFrame: paintFrame, collectEyes: collectEyes };
