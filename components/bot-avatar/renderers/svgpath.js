/**
 * SVG path 字符串 → Canvas 2D 绘制命令。
 *
 * 微信小程序虽然提供 Path2D，但真机长期不支持把 SVG `d` 字符串直接传给构造函数
 * （开发者工具正常、真机黑屏），因此这里把 path 解析成显式的 moveTo / lineTo /
 * bezierCurveTo 调用。只实现两套上游引擎实际用到的命令集，保持小巧可预测。
 *
 * 支持：M m L l H h V v C c S s Q q T t A a Z z
 * 椭圆弧转换为三次贝塞尔，避免依赖小程序 canvas 对 ellipse/rotate 的差异支持。
 */

var NUM_RE = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;
var CMD_RE = /[a-zA-Z]/;

function tokenize(d) {
  var out = [];
  var i = 0;
  var buf = d || '';
  while (i < buf.length) {
    var ch = buf.charAt(i);
    if (/\s|,/.test(ch)) { i++; continue; }
    if (CMD_RE.test(ch)) {
      // 命令与数字必须分成独立 token，否则 parse 会把数字误判成新命令
      out.push({ cmd: ch });
      i++;
      continue;
    }
    NUM_RE.lastIndex = i;
    var m = NUM_RE.exec(buf);
    if (!m) { i++; continue; }
    out.push({ value: parseFloat(m[0]) });
    i = NUM_RE.lastIndex;
  }
  return out;
}

var ARGS = {
  M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0
};

function parse(d) {
  var tokens = tokenize(d);
  var cmds = [];
  var idx = 0;
  var cur = null; // 当前命令字母（大写绝对 / 小写相对）
  var vals = [];
  var n = 0;
  function flush() {
    if (!cur) return;
    var upper = cur.toUpperCase();
    var need = ARGS[upper];
    if (need === 0) {
      cmds.push({ cmd: upper, rel: false, args: [] });
    } else if (vals.length >= need) {
      cmds.push({ cmd: upper, rel: cur !== upper, args: vals.slice(0, need) });
      vals = vals.slice(need);
    }
  }
  while (idx < tokens.length) {
    var t = tokens[idx++];
    if (t.cmd !== undefined) {
      flush();
      cur = t.cmd;
      vals = [];
      if (t.value === undefined && ARGS[cur.toUpperCase()] === 0) {
        // Z/z 没有参数，直接记录
        cmds.push({ cmd: cur.toUpperCase(), rel: false, args: [] });
        cur = null;
      }
    } else {
      vals.push(t.value);
      // 参数个数已知，凑够就立即成一条命令，支持 "M10 10 20 20" 的隐式重复
      var upper2 = cur && cur.toUpperCase();
      if (cur && ARGS[upper2] > 0 && vals.length >= ARGS[upper2]) flush();
    }
  }
  flush();
  return cmds;
}

/** 椭圆弧 → 若干段三次贝塞尔（标准 SVG 转换），输出绝对端点数组 */
function arcSegments(x1, y1, rx, ry, phiDeg, largeArc, sweep, x2, y2) {
  if (x1 === x2 && y1 === y2) return [];
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (rx < 1e-9 || ry < 1e-9) return [[x2, y2]];
  var phi = phiDeg * Math.PI / 180;
  var cosP = Math.cos(phi), sinP = Math.sin(phi);
  var dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  var x1p = cosP * dx + sinP * dy;
  var y1p = -sinP * dx + cosP * dy;
  var rx2 = rx * rx, ry2 = ry * ry;
  var lam = x1p * x1p / rx2 + y1p * y1p / ry2;
  if (lam > 1) { var s = Math.sqrt(lam); rx *= s; ry *= s; rx2 = rx * rx; ry2 = ry * ry; }
  var num = rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p;
  var den = rx2 * y1p * y1p + ry2 * x1p * x1p;
  var co = Math.sqrt(Math.max(0, num / Math.max(den, 1e-12)));
  if (!isFinite(co)) co = 0;
  if (largeArc === sweep) co = -co;
  var cxp = co * rx * y1p / ry;
  var cyp = -co * ry * x1p / rx;
  var cx = cosP * cxp - sinP * cyp + (x1 + x2) / 2;
  var cy = sinP * cxp + cosP * cyp + (y1 + y2) / 2;
  function angle(ux, uy, vx, vy) {
    var dot = ux * vx + uy * vy;
    var len = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    var c = Math.max(-1, Math.min(1, len ? dot / len : 1));
    var a = Math.acos(c);
    return (ux * vy - uy * vx) < 0 ? -a : a;
  }
  var theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  var dtheta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dtheta > 0) dtheta -= 2 * Math.PI;
  if (sweep && dtheta < 0) dtheta += 2 * Math.PI;
  var count = Math.max(1, Math.ceil(Math.abs(dtheta) / (Math.PI / 2)));
  var step = dtheta / count;
  var kappa = 4 / 3 * Math.tan(step / 4);
  var segs = [];
  var t1 = theta1;
  for (var i = 0; i < count; i++) {
    var t2 = t1 + step;
    var c1c = Math.cos(t1), c1s = Math.sin(t1), c2c = Math.cos(t2), c2s = Math.sin(t2);
    var p1x = cx + rx * cosP * c1c - ry * sinP * c1s;
    var p1y = cy + rx * sinP * c1c + ry * cosP * c1s;
    var p2x = cx + rx * cosP * c2c - ry * sinP * c2s;
    var p2y = cy + rx * sinP * c2c + ry * cosP * c2s;
    var d1x = -rx * cosP * c1s - ry * sinP * c1c;
    var d1y = -rx * sinP * c1s + ry * cosP * c1c;
    var d2x = -rx * cosP * c2s - ry * sinP * c2c;
    var d2y = -rx * sinP * c2s + ry * cosP * c2c;
    segs.push([
      p1x + kappa * d1x, p1y + kappa * d1y,
      p2x - kappa * d2x, p2y - kappa * d2y,
      p2x, p2y
    ]);
    t1 = t2;
  }
  return segs;
}

/**
 * 把 path 绘制到 ctx（不负责 beginPath / fill / stroke）。
 * 返回绘制结束时的当前点，供调用方组合使用。
 */
function draw(ctx, d) {
  var cmds = typeof d === 'string' ? parse(d) : (d || []);
  var x = 0, y = 0, sx = 0, sy = 0;
  var lx = 0, ly = 0; // 上一个控制点（S/T 的反射用）
  var lastCubic = null, lastQuad = null;
  ctx.beginPath();
  for (var i = 0; i < cmds.length; i++) {
    var c = cmds[i];
    var a = c.args;
    var rel = c.rel;
    var upper = c.cmd;
    if (upper === 'Z') {
      ctx.closePath();
      x = sx; y = sy;
      continue;
    }
    if (upper === 'M') {
      var mx = rel ? x + a[0] : a[0], my = rel ? y + a[1] : a[1];
      ctx.moveTo(mx, my); x = mx; y = my; sx = mx; sy = my;
      lastCubic = null; lastQuad = null;
    } else if (upper === 'L') {
      x = rel ? x + a[0] : a[0]; y = rel ? y + a[1] : a[1];
      ctx.lineTo(x, y); lastCubic = null; lastQuad = null;
    } else if (upper === 'H') {
      x = rel ? x + a[0] : a[0];
      ctx.lineTo(x, y); lastCubic = null; lastQuad = null;
    } else if (upper === 'V') {
      y = rel ? y + a[0] : a[0];
      ctx.lineTo(x, y); lastCubic = null; lastQuad = null;
    } else if (upper === 'C') {
      var c1x = rel ? x + a[0] : a[0], c1y = rel ? y + a[1] : a[1];
      var c2x = rel ? x + a[2] : a[2], c2y = rel ? y + a[3] : a[3];
      var ex = rel ? x + a[4] : a[4], ey = rel ? y + a[5] : a[5];
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
      lastCubic = [c2x, c2y]; lastQuad = null;
      x = ex; y = ey;
    } else if (upper === 'S') {
      var rc2x = rel ? x + a[0] : a[0], rc2y = rel ? y + a[1] : a[1];
      var rex = rel ? x + a[2] : a[2], rey = rel ? y + a[3] : a[3];
      var sc1x = lastCubic ? 2 * x - lastCubic[0] : x;
      var sc1y = lastCubic ? 2 * y - lastCubic[1] : y;
      ctx.bezierCurveTo(sc1x, sc1y, rc2x, rc2y, rex, rey);
      lastCubic = [rc2x, rc2y]; lastQuad = null;
      x = rex; y = rey;
    } else if (upper === 'Q') {
      var qcx = rel ? x + a[0] : a[0], qcy = rel ? y + a[1] : a[1];
      var qex = rel ? x + a[2] : a[2], qey = rel ? y + a[3] : a[3];
      ctx.quadraticCurveTo(qcx, qcy, qex, qey);
      lastQuad = [qcx, qcy]; lastCubic = null;
      x = qex; y = qey;
    } else if (upper === 'T') {
      var tex = rel ? x + a[0] : a[0], tey = rel ? y + a[1] : a[1];
      var tcx = lastQuad ? 2 * x - lastQuad[0] : x;
      var tcy = lastQuad ? 2 * y - lastQuad[1] : y;
      ctx.quadraticCurveTo(tcx, tcy, tex, tey);
      lastQuad = [tcx, tcy]; lastCubic = null;
      x = tex; y = tey;
    } else if (upper === 'A') {
      var aex = rel ? x + a[5] : a[5], aey = rel ? y + a[6] : a[6];
      var segs = arcSegments(x, y, a[0], a[1], a[2], a[3] ? 1 : 0, a[4] ? 1 : 0, aex, aey);
      for (var k = 0; k < segs.length; k++) {
        var s = segs[k];
        ctx.bezierCurveTo(s[0], s[1], s[2], s[3], s[4], s[5]);
      }
      x = aex; y = aey; lastCubic = null; lastQuad = null;
    }
  }
  return { x: x, y: y };
}

module.exports = { parse: parse, draw: draw, tokenize: tokenize };
