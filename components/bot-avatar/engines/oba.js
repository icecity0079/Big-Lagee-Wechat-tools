/* Auto-bundled from upstream TypeScript sources. See THIRD_PARTY_NOTICES.md. */
module.exports = (function () {
"use strict";
var __mods = Object.create(null);
function __req(k) { var m = __mods[k]; return m ? m.exports : undefined; }
__mods["path.js"] = { exports: {} };
__mods["validate.js"] = { exports: {} };
__mods["color.js"] = { exports: {} };
__mods["marks.js"] = { exports: {} };
__mods["motion.js"] = { exports: {} };
__mods["effects.js"] = { exports: {} };
__mods["eyes.js"] = { exports: {} };
__mods["contour.js"] = { exports: {} };
__mods["distance.js"] = { exports: {} };
__mods["volume.js"] = { exports: {} };
__mods["render.js"] = { exports: {} };
__mods["mood.js"] = { exports: {} };
__mods["follow.js"] = { exports: {} };
__mods["animator.js"] = { exports: {} };
__mods["examples.js"] = { exports: {} };
__mods["index.js"] = { exports: {} };
(function (module, exports, require) {
"use strict";
/**
 * Restricted SVG path geometry: parser, normalizer and flattener.
 *
 * Accepts the path command set M L H V C S Q T A Z (absolute and relative)
 * and nothing else. The parsed result is re-serialized from numbers, so the
 * renderer never echoes model-written text into markup.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.EdgeBands = exports.FLATNESS = exports.PathError = exports.PATH_LIMITS = void 0;
exports.parsePath = parsePath;
exports.serializePath = serializePath;
exports.flattenPath = flattenPath;
exports.winding = winding;
exports.isInside = isInside;
exports.insideRow = insideRow;
exports.edgeBands = edgeBands;
exports.bounds = bounds;
exports.filledArea = filledArea;
exports.splitSubpaths = splitSubpaths;
exports.PATH_LIMITS = {
    maxChars: 6000,
    maxSegments: 400,
    maxSubpaths: 16,
    coordMin: -20,
    coordMax: 120,
};
const ARG_COUNT = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
class PathError extends Error {
}
exports.PathError = PathError;
function tokenize(d) {
    if (/[^MmLlHhVvCcSsQqTtAaZz0-9.,eE+\-\s]/.test(d)) {
        const bad = d.match(/[^MmLlHhVvCcSsQqTtAaZz0-9.,eE+\-\s]/)[0];
        throw new PathError(`unsupported character ${JSON.stringify(bad)} (allowed commands: M L H V C S Q T A Z)`);
    }
    const tokens = [];
    const re = /([MmLlHhVvCcSsQqTtAaZz])|([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([\s,]+)/y;
    let i = 0;
    while (i < d.length) {
        re.lastIndex = i;
        const m = re.exec(d);
        if (!m)
            throw new PathError(`cannot parse path near ${JSON.stringify(d.slice(i, i + 12))}`);
        if (m[1])
            tokens.push(m[1]);
        else if (m[2])
            tokens.push(Number(m[2]));
        i = re.lastIndex;
    }
    return tokens;
}
/**
 * Parse and convert to absolute M/L/C/Q/A/Z segments. Throws PathError. `bounded` (the default)
 * rejects coordinates far outside the 0..100 viewBox; a mark's outline, drawn about its own centre,
 * is parsed without.
 */
function parsePath(d, bounded = true) {
    if (typeof d !== 'string' || d.trim() === '')
        throw new PathError('path is empty');
    if (d.length > exports.PATH_LIMITS.maxChars)
        throw new PathError(`path longer than ${exports.PATH_LIMITS.maxChars} characters`);
    const tokens = tokenize(d);
    const out = [];
    let i = 0;
    let cx = 0, cy = 0, sx = 0, sy = 0;
    let prevC = null;
    let prevQ = null;
    let cmd = '';
    let subpaths = 0;
    let open = false;
    while (i < tokens.length) {
        const t = tokens[i];
        if (typeof t === 'string') {
            cmd = t;
            i++;
            if (cmd === 'Z' || cmd === 'z') {
                if (!open)
                    throw new PathError('Z without an open subpath');
                out.push({ c: 'Z' });
                cx = sx;
                cy = sy;
                prevC = prevQ = null;
                open = false;
                continue;
            }
        }
        else if (!cmd) {
            throw new PathError('path must start with M');
        }
        else if (cmd === 'Z' || cmd === 'z') {
            throw new PathError('numbers after Z');
        }
        const up = cmd.toUpperCase();
        const rel = cmd !== up;
        if (out.length === 0 && up !== 'M')
            throw new PathError('path must start with M');
        const n = ARG_COUNT[up];
        const args = [];
        for (let k = 0; k < n; k++) {
            const v = tokens[i + k];
            if (typeof v !== 'number')
                throw new PathError(`command ${cmd} expects ${n} numbers`);
            if (!Number.isFinite(v))
                throw new PathError('non-finite number');
            args.push(v);
        }
        i += n;
        const ox = rel ? cx : 0, oy = rel ? cy : 0;
        let nextC = null;
        let nextQ = null;
        switch (up) {
            case 'M': {
                if (open)
                    out.push({ c: 'Z' }); // implicit close keeps fill semantics explicit
                cx = args[0] + ox;
                cy = args[1] + oy;
                sx = cx;
                sy = cy;
                out.push({ c: 'M', x: cx, y: cy });
                subpaths++;
                open = true;
                cmd = rel ? 'l' : 'L'; // subsequent pairs are implicit lineto
                break;
            }
            case 'L':
                cx = args[0] + ox;
                cy = args[1] + oy;
                out.push({ c: 'L', x: cx, y: cy });
                break;
            case 'H':
                cx = args[0] + ox;
                out.push({ c: 'L', x: cx, y: cy });
                break;
            case 'V':
                cy = args[0] + oy;
                out.push({ c: 'L', x: cx, y: cy });
                break;
            case 'C': {
                const s = { c: 'C', x1: args[0] + ox, y1: args[1] + oy, x2: args[2] + ox, y2: args[3] + oy, x: args[4] + ox, y: args[5] + oy };
                out.push(s);
                nextC = [s.x2, s.y2];
                cx = s.x;
                cy = s.y;
                break;
            }
            case 'S': {
                const x1 = prevC ? 2 * cx - prevC[0] : cx, y1 = prevC ? 2 * cy - prevC[1] : cy;
                const s = { c: 'C', x1, y1, x2: args[0] + ox, y2: args[1] + oy, x: args[2] + ox, y: args[3] + oy };
                out.push(s);
                nextC = [s.x2, s.y2];
                cx = s.x;
                cy = s.y;
                break;
            }
            case 'Q': {
                const s = { c: 'Q', x1: args[0] + ox, y1: args[1] + oy, x: args[2] + ox, y: args[3] + oy };
                out.push(s);
                nextQ = [s.x1, s.y1];
                cx = s.x;
                cy = s.y;
                break;
            }
            case 'T': {
                const x1 = prevQ ? 2 * cx - prevQ[0] : cx, y1 = prevQ ? 2 * cy - prevQ[1] : cy;
                const s = { c: 'Q', x1, y1, x: args[0] + ox, y: args[1] + oy };
                out.push(s);
                nextQ = [x1, y1];
                cx = s.x;
                cy = s.y;
                break;
            }
            case 'A': {
                const [rx, ry, rot, la, sw] = args;
                if (rx < 0 || ry < 0)
                    throw new PathError('arc radii must be non-negative');
                if ((la !== 0 && la !== 1) || (sw !== 0 && sw !== 1))
                    throw new PathError('arc flags must be 0 or 1, written as separate numbers');
                cx = args[5] + ox;
                cy = args[6] + oy;
                out.push({ c: 'A', rx, ry, rot, large: la, sweep: sw, x: cx, y: cy });
                break;
            }
            default:
                throw new PathError(`unsupported command ${cmd}`);
        }
        prevC = nextC;
        prevQ = nextQ;
        if (out.length > exports.PATH_LIMITS.maxSegments)
            throw new PathError(`more than ${exports.PATH_LIMITS.maxSegments} segments`);
    }
    if (open)
        out.push({ c: 'Z' });
    if (subpaths > exports.PATH_LIMITS.maxSubpaths)
        throw new PathError(`more than ${exports.PATH_LIMITS.maxSubpaths} subpaths`);
    for (const s of bounded ? out : []) {
        for (const [k, v] of Object.entries(s)) {
            if (k === 'c' || typeof v !== 'number')
                continue;
            if (k === 'rot' || k === 'large' || k === 'sweep')
                continue;
            if (v < exports.PATH_LIMITS.coordMin || v > exports.PATH_LIMITS.coordMax)
                throw new PathError(`coordinate ${v} far outside the 0..100 viewBox`);
        }
    }
    return out;
}
function fmt(n) {
    const r = Math.round(n * 100) / 100;
    return (Object.is(r, -0) ? 0 : r).toString();
}
/** Compact absolute serialization built only from parsed numbers. */
function serializePath(segs) {
    const parts = [];
    for (const s of segs) {
        switch (s.c) {
            case 'M':
                parts.push(`M${fmt(s.x)} ${fmt(s.y)}`);
                break;
            case 'L':
                parts.push(`L${fmt(s.x)} ${fmt(s.y)}`);
                break;
            case 'C':
                parts.push(`C${fmt(s.x1)} ${fmt(s.y1)} ${fmt(s.x2)} ${fmt(s.y2)} ${fmt(s.x)} ${fmt(s.y)}`);
                break;
            case 'Q':
                parts.push(`Q${fmt(s.x1)} ${fmt(s.y1)} ${fmt(s.x)} ${fmt(s.y)}`);
                break;
            case 'A':
                parts.push(`A${fmt(s.rx)} ${fmt(s.ry)} ${fmt(s.rot)} ${s.large} ${s.sweep} ${fmt(s.x)} ${fmt(s.y)}`);
                break;
            case 'Z':
                parts.push('Z');
                break;
        }
    }
    return parts.join('');
}
/** Endpoint arc → sampled points (SVG implementation notes, F.6.5). */
function sampleArc(x0, y0, s, out) {
    let { rx, ry } = s;
    const { x, y } = s;
    if (rx === 0 || ry === 0 || (x0 === x && y0 === y)) {
        out.push([x, y]);
        return;
    }
    const phi = (s.rot * Math.PI) / 180;
    const cos = Math.cos(phi), sin = Math.sin(phi);
    const dx = (x0 - x) / 2, dy = (y0 - y) / 2;
    const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lambda > 1) {
        const k = Math.sqrt(lambda);
        rx *= k;
        ry *= k;
    }
    const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    let coef = Math.sqrt(Math.max(0, num / den));
    if (s.large === s.sweep)
        coef = -coef;
    const cxp = (coef * rx * y1p) / ry, cyp = (-coef * ry * x1p) / rx;
    const cx = cos * cxp - sin * cyp + (x0 + x) / 2;
    const cy = sin * cxp + cos * cyp + (y0 + y) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!s.sweep && dt > 0)
        dt -= 2 * Math.PI;
    if (s.sweep && dt < 0)
        dt += 2 * Math.PI;
    // Chords within FLATNESS of the arc: a chord over angle θ sags r(1 - cos(θ/2)).
    const step = 2 * Math.acos(Math.max(-1, 1 - exports.FLATNESS / Math.max(rx, ry)));
    const steps = Math.min(256, Math.max(4, Math.ceil(Math.abs(dt) / step)));
    for (let k = 1; k <= steps; k++) {
        const t = t1 + (dt * k) / steps;
        const ex = rx * Math.cos(t), ey = ry * Math.sin(t);
        out.push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
    }
}
/**
 * Largest gap, viewBox units, between a curve and the polygon that stands for it. Volume slices
 * follow that polygon while the flat core draws the real curve, so coarser chords show as facets
 * and teeth along the rim of large avatars.
 */
exports.FLATNESS = 0.02;
/** Flatten into closed polygons, one per subpath. */
function flattenPath(segs) {
    const polys = [];
    let cur = [];
    let px = 0, py = 0;
    for (const s of segs) {
        switch (s.c) {
            case 'M':
                if (cur.length)
                    polys.push(cur);
                cur = [[s.x, s.y]];
                px = s.x;
                py = s.y;
                break;
            case 'L':
                cur.push([s.x, s.y]);
                px = s.x;
                py = s.y;
                break;
            case 'C': {
                // Wang's bound: this many chords keep within FLATNESS of the curve.
                const m = Math.max(Math.hypot(px - 2 * s.x1 + s.x2, py - 2 * s.y1 + s.y2), Math.hypot(s.x1 - 2 * s.x2 + s.x, s.y1 - 2 * s.y2 + s.y));
                const n = Math.min(128, Math.max(2, Math.ceil(Math.sqrt((0.75 * m) / exports.FLATNESS))));
                for (let k = 1; k <= n; k++) {
                    const t = k / n, u = 1 - t;
                    cur.push([
                        u * u * u * px + 3 * u * u * t * s.x1 + 3 * u * t * t * s.x2 + t * t * t * s.x,
                        u * u * u * py + 3 * u * u * t * s.y1 + 3 * u * t * t * s.y2 + t * t * t * s.y,
                    ]);
                }
                px = s.x;
                py = s.y;
                break;
            }
            case 'Q': {
                const n = Math.min(128, Math.max(2, Math.ceil(Math.sqrt((0.25 * Math.hypot(px - 2 * s.x1 + s.x, py - 2 * s.y1 + s.y)) / exports.FLATNESS))));
                for (let k = 1; k <= n; k++) {
                    const t = k / n, u = 1 - t;
                    cur.push([u * u * px + 2 * u * t * s.x1 + t * t * s.x, u * u * py + 2 * u * t * s.y1 + t * t * s.y]);
                }
                px = s.x;
                py = s.y;
                break;
            }
            case 'A':
                sampleArc(px, py, s, cur);
                px = s.x;
                py = s.y;
                break;
            case 'Z':
                if (cur.length) {
                    polys.push(cur);
                    px = cur[0][0];
                    py = cur[0][1];
                }
                cur = [];
                break;
        }
    }
    if (cur.length)
        polys.push(cur);
    return polys.filter((p) => p.length >= 3);
}
/** Nonzero winding number of a point against all subpaths (SVG default fill rule). */
function winding(polys, x, y) {
    let w = 0;
    for (const poly of polys) {
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xi, yi] = poly[i];
            const [xj, yj] = poly[j];
            if (yj <= y) {
                if (yi > y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) > 0)
                    w++;
            }
            else if (yi <= y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) < 0)
                w--;
        }
    }
    return w;
}
function isInside(polys, x, y) {
    return winding(polys, x, y) !== 0;
}
/**
 * Nonzero inside flags for many points on one row (xs ascending), from a
 * single pass over the edges instead of one winding test per point.
 */
function insideRow(polys, y, xs, out) {
    const hits = [];
    for (const poly of polys) {
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xj, yj] = poly[j], [xi, yi] = poly[i];
            if (yj <= y && yi > y)
                hits.push([xj + ((y - yj) * (xi - xj)) / (yi - yj), 1]);
            else if (yi <= y && yj > y)
                hits.push([xj + ((y - yj) * (xi - xj)) / (yi - yj), -1]);
        }
    }
    hits.sort((a, b) => a[0] - b[0]);
    let w = 0, h = 0;
    for (let k = 0; k < xs.length; k++) {
        while (h < hits.length && hits[h][0] < xs[k])
            w += hits[h++][1];
        out[k] = w !== 0 ? 1 : 0;
    }
}
/**
 * The edges of a set of polygons, listed by the horizontal bands they cross, for many point and
 * row tests against one outline. A query runs the arithmetic of `winding` or `insideRow` on the
 * edges of its band only. An edge outside the band cannot straddle the query's y, so it adds
 * nothing in the full pass either: the answers are the same, bit for bit.
 */
class EdgeBands {
    constructor(polys) {
        this.hitX = new Float64Array(16);
        this.hitDir = new Int8Array(16);
        let count = 0;
        for (const poly of polys)
            count += poly.length;
        const e = this.e = new Float64Array(4 * count);
        let k = 0, lo = Infinity, hi = -Infinity, climb = 0;
        for (const poly of polys) {
            for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                const yj = poly[j][1], yi = poly[i][1];
                e[k] = poly[j][0];
                e[k + 1] = yj;
                e[k + 2] = poly[i][0];
                e[k + 3] = yi;
                k += 4;
                if (yj < lo)
                    lo = yj;
                if (yj > hi)
                    hi = yj;
                climb += Math.abs(yi - yj);
            }
        }
        // About four edges to a band, but fewer bands where the edges are tall: an edge is listed in
        // every band it crosses, and the lists should not outgrow the outline (a few entries an edge).
        const tall = climb > 0 ? Math.floor((3 * count * (hi - lo)) / climb) : Infinity;
        const n = this.n = Math.max(1, Math.min(512, Math.ceil(count / 4), tall));
        this.y0 = count ? lo : 0;
        this.inv = hi > lo ? n / (hi - lo) : 0;
        // Counting sort of the edges into every band their y range touches.
        const start = this.start = new Int32Array(n + 1);
        for (k = 0; k < e.length; k += 4) {
            const a = this.band(Math.min(e[k + 1], e[k + 3])), b = this.band(Math.max(e[k + 1], e[k + 3]));
            for (let q = a; q <= b; q++)
                start[q + 1]++;
        }
        for (let q = 0; q < n; q++)
            start[q + 1] += start[q];
        const items = this.items = new Int32Array(start[n]);
        const next = start.slice(0, n);
        for (k = 0; k < e.length; k += 4) {
            const a = this.band(Math.min(e[k + 1], e[k + 3])), b = this.band(Math.max(e[k + 1], e[k + 3]));
            for (let q = a; q <= b; q++)
                items[next[q]++] = k;
        }
    }
    /** Monotonic in y, so an edge is listed in the band of every y between its ends. */
    band(y) {
        const q = Math.floor((y - this.y0) * this.inv);
        return q >= this.n ? this.n - 1 : q > 0 ? q : 0;
    }
    /** Same as `winding(polys, x, y)`. */
    winding(x, y) {
        const { e, items } = this;
        const b = this.band(y);
        let w = 0;
        for (let q = this.start[b], end = this.start[b + 1]; q < end; q++) {
            const k = items[q];
            const xj = e[k], yj = e[k + 1], xi = e[k + 2], yi = e[k + 3];
            if (yj <= y) {
                if (yi > y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) > 0)
                    w++;
            }
            else if (yi <= y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) < 0)
                w--;
        }
        return w;
    }
    /** The row's crossings, sorted by x, left in hitX and hitDir. Returns how many. */
    crossings(y) {
        const { e, items } = this;
        const b = this.band(y);
        const end = this.start[b + 1];
        if (end - this.start[b] > this.hitX.length) {
            this.hitX = new Float64Array(2 * (end - this.start[b]));
            this.hitDir = new Int8Array(this.hitX.length);
        }
        const hx = this.hitX, hd = this.hitDir;
        let n = 0;
        for (let q = this.start[b]; q < end; q++) {
            const k = items[q];
            const xj = e[k], yj = e[k + 1], xi = e[k + 2], yi = e[k + 3];
            let dir = 0;
            if (yj <= y && yi > y)
                dir = 1;
            else if (yi <= y && yj > y)
                dir = -1;
            else
                continue;
            const x = xj + ((y - yj) * (xi - xj)) / (yi - yj);
            // Insertion sort: a row has a handful of crossings. Ties may land in any order, since
            // crossings at one x are always counted together.
            let m = n++;
            for (; m > 0 && hx[m - 1] > x; m--) {
                hx[m] = hx[m - 1];
                hd[m] = hd[m - 1];
            }
            hx[m] = x;
            hd[m] = dir;
        }
        return n;
    }
    /** Same as `insideRow(polys, y, xs, out)`. */
    insideRow(y, xs, out) {
        const n = this.crossings(y);
        const hx = this.hitX, hd = this.hitDir;
        let w = 0, h = 0;
        for (let k = 0; k < xs.length; k++) {
            while (h < n && hx[h] < xs[k])
                w += hd[h++];
            out[k] = w !== 0 ? 1 : 0;
        }
    }
    /** One flag of `insideRow`: what it reports for a row at `y` with `x` among its points. */
    insideRowAt(x, y) {
        const n = this.crossings(y);
        let w = 0;
        for (let h = 0; h < n && this.hitX[h] < x; h++)
            w += this.hitDir[h];
        return w !== 0;
    }
}
exports.EdgeBands = EdgeBands;
const bands = new WeakMap();
/** The band index of these polygons, built once per array. They must not change afterwards. */
function edgeBands(polys) {
    let index = bands.get(polys);
    if (!index)
        bands.set(polys, index = new EdgeBands(polys));
    return index;
}
function bounds(polys) {
    const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    for (const p of polys)
        for (let k = 0; k < p.length; k++) {
            const x = p[k][0], y = p[k][1];
            if (x < b.minX)
                b.minX = x;
            if (y < b.minY)
                b.minY = y;
            if (x > b.maxX)
                b.maxX = x;
            if (y > b.maxY)
                b.maxY = y;
        }
    return b;
}
/** Filled area estimated on a 1-unit sample grid (nonzero rule). */
function filledArea(polys, b = bounds(polys)) {
    let n = 0;
    const xs = [];
    for (let x = Math.floor(b.minX) + 0.5; x < b.maxX; x += 1)
        xs.push(x);
    const row = new Uint8Array(xs.length);
    const index = edgeBands(polys);
    for (let y = Math.floor(b.minY) + 0.5; y < b.maxY; y += 1) {
        index.insideRow(y, xs, row);
        for (const v of row)
            n += v;
    }
    return n;
}
/** Split normalized segments into one segment list per subpath. */
function splitSubpaths(segs) {
    var _a;
    const out = [];
    for (const s of segs) {
        if (s.c === 'M')
            out.push([]);
        (_a = out[out.length - 1]) === null || _a === void 0 ? void 0 : _a.push(s);
    }
    return out;
}

})(__mods["path.js"], __mods["path.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECESS_MAX_AREA = exports.EYE_CLEARANCE = exports.HAPPY_ARC = exports.GAZE_Y = exports.GAZE_X = exports.BODY_MAX = exports.BODY_MIN = exports.EYE_H = exports.EYE_W = void 0;
exports.eyeCenters = eyeCenters;
exports.eyesFit = eyesFit;
exports.drawnEyesFit = drawnEyesFit;
exports.eyeClearance = eyeClearance;
exports.gazeRange = gazeRange;
exports.analyzeBody = analyzeBody;
exports.validateAvatar = validateAvatar;
const path_ts_1 = __req("path.js");
/** Neutral eye size at scale 1, viewBox units. */
exports.EYE_W = 4;
exports.EYE_H = 11;
/** Hard limits; the contract's soft target for the body is 8..92. */
exports.BODY_MIN = 6;
exports.BODY_MAX = 94;
const EYE_MARGIN = 1.2;
/**
 * Max gaze travel of the eyes inside the face at scale 1. Deliberately small:
 * a subtle shift reads as looking around, and the enlarged eyes stay well
 * inside the face instead of sliding toward its edge.
 */
exports.GAZE_X = 1.5;
exports.GAZE_Y = 1.1;
/**
 * Happy-eye arc, as fractions of the drawn eye size (w = width, h = height):
 * a quadratic from (x ∓ halfWidth·w, y + base·h) through the control point
 * (x, y − peak·h), stroked `stroke`·w wide with round caps.
 */
exports.HAPPY_ARC = { halfWidth: 0.72, base: 0.1, peak: 0.42, stroke: 0.6 };
/** Gap the renderer keeps between every drawn eye shape and the outline while the eyes look around. */
exports.EYE_CLEARANCE = 1.5;
const TOP_KEYS = ['version', 'id', 'name', 'body', 'eyes'];
const EYE_KEYS = ['x', 'y', 'spacing', 'scale'];
/** Holes up to this area count as small details (buttons, sockets). The renderer cuts every hole through. */
exports.RECESS_MAX_AREA = 110;
function isRecord(v) {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function num(v) {
    return typeof v === 'number' && Number.isFinite(v);
}
/** Points on the outline of an eye pill expanded by `margin`. */
function eyeOutline(cx, cy, scale, margin) {
    const hw = (exports.EYE_W * scale) / 2 + margin;
    const hh = (exports.EYE_H * scale) / 2 + margin;
    const pts = [];
    const straight = hh - hw; // half-length of the straight flank
    for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = Math.cos(a) * hw;
        const y = Math.sin(a) * hw + Math.sign(Math.sin(a)) * Math.max(0, straight);
        pts.push([cx + x, cy + y]);
    }
    for (const f of [-0.5, 0, 0.5]) {
        pts.push([cx - hw, cy + f * straight], [cx + hw, cy + f * straight]);
    }
    pts.push([cx, cy]);
    return pts;
}
/** Outline points of every shape the renderer may draw for one eye (pill and happy arc), expanded by `margin`. */
function drawnEyeOutline(cx, cy, scale, margin) {
    const pts = eyeOutline(cx, cy, scale, margin);
    const w = exports.EYE_W * scale, h = exports.EYE_H * scale;
    const x0 = cx - exports.HAPPY_ARC.halfWidth * w, x1 = cx + exports.HAPPY_ARC.halfWidth * w;
    const yb = cy + exports.HAPPY_ARC.base * h, yc = cy - exports.HAPPY_ARC.peak * h;
    const r = (exports.HAPPY_ARC.stroke * w) / 2 + margin;
    for (let i = 0; i <= 8; i++) {
        const t = i / 8, m = 1 - t;
        const x = m * m * x0 + 2 * m * t * cx + t * t * x1;
        const y = (m * m + t * t) * yb + 2 * m * t * yc;
        for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
        }
    }
    return pts;
}
function eyeCenters(eyes) {
    return [[eyes.x - eyes.spacing / 2, eyes.y], [eyes.x + eyes.spacing / 2, eyes.y]];
}
function eyesFit(polys, eyes, dx, dy, margin) {
    const index = (0, path_ts_1.edgeBands)(polys);
    for (const [cx, cy] of eyeCenters(eyes)) {
        for (const [x, y] of eyeOutline(cx + dx, cy + dy, eyes.scale, margin)) {
            if (index.winding(x, y) === 0)
                return [x, y];
        }
    }
    return null;
}
/** Like eyesFit, but for everything the renderer draws: the pill and the wider happy arc. */
function drawnEyesFit(polys, eyes, dx, dy, margin) {
    const index = (0, path_ts_1.edgeBands)(polys);
    for (const [cx, cy] of eyeCenters(eyes)) {
        for (const [x, y] of drawnEyeOutline(cx + dx, cy + dy, eyes.scale, margin)) {
            if (index.winding(x, y) === 0)
                return [x, y];
        }
    }
    return null;
}
/** Largest gap (viewBox units, to 0.1) between the drawn eyes at rest and the outline; 0 when they touch it. */
function eyeClearance(polys, eyes) {
    if (drawnEyesFit(polys, eyes, 0, 0, 0))
        return 0;
    let lo = 0, hi = 20;
    while (hi - lo > 0.05) {
        const mid = (lo + hi) / 2;
        if (drawnEyesFit(polys, eyes, 0, 0, mid))
            hi = mid;
        else
            lo = mid;
    }
    return Math.floor(lo * 10) / 10;
}
/**
 * How far (0..1 of GAZE_X/GAZE_Y) the drawn eyes can travel each way and keep
 * EYE_CLEARANCE from the outline.
 */
function gazeRange(polys, eyes) {
    const reach = (ux, uy) => {
        for (const k of [1, 0.8, 0.6, 0.4, 0.2]) {
            if (!drawnEyesFit(polys, eyes, ux * k * exports.GAZE_X * eyes.scale, uy * k * exports.GAZE_Y * eyes.scale, exports.EYE_CLEARANCE))
                return k;
        }
        return 0;
    };
    return { left: reach(-1, 0), right: reach(1, 0), up: reach(0, -1), down: reach(0, 1) };
}
function analyzeBody(path, bounded = true) {
    const segs = (0, path_ts_1.parsePath)(path, bounded);
    const polys = (0, path_ts_1.flattenPath)(segs);
    const b = (0, path_ts_1.bounds)(polys);
    const whole = (0, path_ts_1.edgeBands)(polys);
    const holes = [];
    const subpaths = [];
    for (const sub of (0, path_ts_1.splitSubpaths)(segs)) {
        const own = (0, path_ts_1.flattenPath)(sub);
        if (!own.length)
            continue;
        const ob = (0, path_ts_1.bounds)(own);
        let inside = 0, cut = 0;
        let probe = null, cutProbe = null;
        // Small subpaths (buttons, sockets) need a fine grid; big ones classify fine on a coarser one.
        const step = (ob.maxX - ob.minX) * (ob.maxY - ob.minY) < 900 ? 0.5 : 1;
        const alone = own.length === polys.length;
        const xs = [];
        for (let x = Math.floor(ob.minX) + step / 2; x < ob.maxX; x += step)
            xs.push(x);
        const mine = new Uint8Array(xs.length), all = new Uint8Array(xs.length);
        const self = (0, path_ts_1.edgeBands)(own);
        for (let y = Math.floor(ob.minY) + step / 2; y < ob.maxY; y += step) {
            self.insideRow(y, xs, mine);
            if (!alone)
                whole.insideRow(y, xs, all);
            for (let k = 0; k < xs.length; k++) {
                if (!mine[k])
                    continue;
                inside++;
                probe !== null && probe !== void 0 ? probe : (probe = [xs[k], y]);
                if (!alone && !all[k]) {
                    cut++;
                    cutProbe !== null && cutProbe !== void 0 ? cutProbe : (cutProbe = [xs[k], y]);
                }
            }
        }
        cut *= step * step * 4;
        inside *= step * step * 4;
        const d = (0, path_ts_1.serializePath)(sub);
        // A subpath that is mostly empty under the full fill rule is a cut-out.
        const hole = inside > 0 && cut / inside > 0.6;
        if (hole)
            holes.push({ d, area: Math.round(cut / 4) });
        subpaths.push({ d, polys: own, hole, probe: hole ? cutProbe : probe });
    }
    return { polys, bounds: b, area: (0, path_ts_1.filledArea)(polys, b), holes, subpaths };
}
const r1 = (n) => Math.round(n * 10) / 10;
function validateAvatar(input) {
    const errors = [];
    if (!isRecord(input))
        return { ok: false, errors: ['definition must be a JSON object'] };
    for (const k of Object.keys(input))
        if (!TOP_KEYS.includes(k))
            errors.push(`unknown field "${k}" (allowed: ${TOP_KEYS.join(', ')})`);
    if (input.version !== 1)
        errors.push('version must be 1');
    const id = input.id;
    if (typeof id !== 'string' || !/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(id)) {
        errors.push('id must be a lowercase slug of 1-40 chars [a-z0-9-]');
    }
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 40 || /[\u0000-\u001f<>]/.test(name)) {
        errors.push('name must be 1-40 printable characters without < or >');
    }
    let path = null;
    if (!isRecord(input.body))
        errors.push('body must be an object { "path": "..." }');
    else {
        for (const k of Object.keys(input.body))
            if (k !== 'path')
                errors.push(`unknown field "body.${k}" (only "path" is allowed)`);
        if (typeof input.body.path !== 'string')
            errors.push('body.path must be a string');
        else
            path = input.body.path;
    }
    let eyes = null;
    if (!isRecord(input.eyes))
        errors.push('eyes must be an object { x, y, spacing, scale }');
    else {
        const e = input.eyes;
        for (const k of Object.keys(e))
            if (!EYE_KEYS.includes(k))
                errors.push(`unknown field "eyes.${k}" (allowed: ${EYE_KEYS.join(', ')})`);
        const bad = EYE_KEYS.filter((k) => !num(e[k]));
        if (bad.length)
            errors.push(`eyes.${bad.join(', eyes.')} must be finite numbers`);
        else {
            eyes = { x: e.x, y: e.y, spacing: e.spacing, scale: e.scale };
            if (eyes.scale < 0.6 || eyes.scale > 1.8)
                errors.push(`eyes.scale ${eyes.scale} out of range 0.6..1.8`);
            const minSpacing = exports.EYE_W * eyes.scale * 1.75;
            if (eyes.spacing < minSpacing || eyes.spacing > 40) {
                errors.push(`eyes.spacing ${eyes.spacing} out of range ${r1(minSpacing)}..40 for scale ${eyes.scale}`);
            }
        }
    }
    let normalized = '';
    let body = null;
    if (path !== null) {
        try {
            const segs = (0, path_ts_1.parsePath)(path);
            normalized = (0, path_ts_1.serializePath)(segs);
            body = analyzeBody(normalized);
        }
        catch (err) {
            if (err instanceof path_ts_1.PathError)
                errors.push(`body.path: ${err.message}`);
            else
                throw err;
        }
    }
    if (body) {
        const b = body.bounds;
        const out = [];
        if (b.minX < exports.BODY_MIN)
            out.push(`left edge x=${r1(b.minX)}`);
        if (b.minY < exports.BODY_MIN)
            out.push(`top edge y=${r1(b.minY)}`);
        if (b.maxX > exports.BODY_MAX)
            out.push(`right edge x=${r1(b.maxX)}`);
        if (b.maxY > exports.BODY_MAX)
            out.push(`bottom edge y=${r1(b.maxY)}`);
        if (out.length)
            errors.push(`body.path leaves the safe area (${out.join(', ')}); keep geometry within 8..92`);
        const w = b.maxX - b.minX, h = b.maxY - b.minY;
        if (Math.max(w, h) < 40 || Math.min(w, h) < 14) {
            errors.push(`body is too small (${r1(w)}x${r1(h)}); use at least 40 units on the long side and 14 on the short side`);
        }
        if (body.area < 600)
            errors.push(`body fill area ${body.area} is too thin to carry eyes; must be at least 600 units²`);
        if (eyes) {
            const miss = eyesFit(body.polys, eyes, 0, 0, EYE_MARGIN);
            if (miss) {
                errors.push(`eyes must sit inside the body with ${EYE_MARGIN} units margin; point (${r1(miss[0])}, ${r1(miss[1])}) is outside or in a hole. ` +
                    'Move eyes.x/y toward the widest solid area, reduce spacing or scale.');
            }
        }
    }
    if (errors.length || !eyes)
        return { ok: false, errors };
    return {
        ok: true,
        value: { version: 1, id: id, name, body: { path: normalized }, eyes: { ...eyes } },
    };
}

})(__mods["validate.js"], __mods["validate.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
/** Minimal hex color handling for the renderer. Only #rgb / #rrggbb are accepted. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.LIGHT_INK = exports.DARK_INK = void 0;
exports.parseHex = parseHex;
exports.toHex = toHex;
exports.mix = mix;
exports.shade = shade;
exports.tint = tint;
exports.luminance = luminance;
exports.contrast = contrast;
exports.autoEyeColor = autoEyeColor;
exports.toOklch = toOklch;
exports.oklch = oklch;
function parseHex(input) {
    if (typeof input !== 'string')
        return null;
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input.trim());
    if (!m)
        return null;
    let h = m[1];
    if (h.length === 3)
        h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function toHex([r, g, b]) {
    const c = (v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
    return `#${c(r)}${c(g)}${c(b)}`;
}
function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
/**
 * Darken while keeping the hue rich: blend toward a deeper, slightly
 * saturated version of the color rather than toward gray-black.
 */
function shade(c, t) {
    const max = Math.max(...c);
    const deep = [c[0] * 0.35 - (max - c[0]) * 0.1, c[1] * 0.35 - (max - c[1]) * 0.1, c[2] * 0.35 - (max - c[2]) * 0.1];
    return mix(c, deep, t);
}
function tint(c, t) {
    return mix(c, [255, 255, 255], t);
}
/** WCAG relative luminance. */
function luminance([r, g, b]) {
    const ch = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}
function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
exports.DARK_INK = [20, 22, 34];
exports.LIGHT_INK = [250, 250, 255];
/** Pick the eye ink with the best contrast against the body color. */
function autoEyeColor(body) {
    return contrast(body, exports.DARK_INK) >= contrast(body, exports.LIGHT_INK) ? exports.DARK_INK : exports.LIGHT_INK;
}
// OKLCH, for colors that look equally bright whatever their hue.
const toLinear = (v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
/** A color as OKLCH: lightness 0..1, chroma, hue in degrees. */
function toOklch(c) {
    const [r, g, b] = c.map(toLinear);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const h = (Math.atan2(B, A) * 180) / Math.PI;
    return [L, Math.hypot(A, B), h < 0 ? h + 360 : h];
}
function oklchLinear(L, C, h) {
    const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
}
/** An OKLCH color in sRGB, its chroma lowered as far as it takes to fit (lightness and hue are kept). */
function oklch(L, C, h) {
    const fits = (c) => oklchLinear(L, c, h).every((v) => v >= -1e-4 && v <= 1 + 1e-4);
    let lo = 0, hi = C;
    if (!fits(hi)) {
        for (let i = 0; i < 20; i++) {
            const mid = (lo + hi) / 2;
            if (fits(mid))
                lo = mid;
            else
                hi = mid;
        }
        hi = lo;
    }
    return oklchLinear(L, hi, h).map(fromLinear);
}

})(__mods["color.js"], __mods["color.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
/**
 * Marks: what a body can give way to (the three dots of a thinking bot, the exclamation mark of
 * a blocked one). A mark is a value: an id and a function that lays its parts out about its own
 * centre. A pose names the marks it shows and how far the body has given way to each (see Pose
 * in motion.ts); effects.ts places them on the body and grows them in.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DOTS = exports.BANG = exports.capsule = exports.circle = void 0;
exports.blendMarks = blendMarks;
exports.poseMarks = poseMarks;
exports.markPartsOf = markPartsOf;
const TAU = Math.PI * 2;
const f = (n) => {
    const r = Math.round(n * 100) / 100;
    return (Object.is(r, -0) ? 0 : r).toString();
};
const circle = (r) => `M${f(r)} 0A${f(r)} ${f(r)} 0 1 1 ${f(-r)} 0A${f(r)} ${f(r)} 0 1 1 ${f(r)} 0Z`;
exports.circle = circle;
const capsule = (w, h) => {
    const r = w / 2, y = h / 2 - r;
    return `M${f(-r)} ${f(-y)}A${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-y)}L${f(r)} ${f(y)}A${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(y)}Z`;
};
exports.capsule = capsule;
/** The exclamation mark: it jumps and shakes every couple of seconds. */
exports.BANG = {
    id: 'bang',
    parts({ unit: u, time: t, still }) {
        const barW = 0.21 * u, barH = 0.5 * u, dot = 0.115 * u, gap = 0.1 * u;
        const total = barH + gap + 2 * dot;
        // One alarm every 2.6 s: a jump, with a shake that dies away as it lands.
        const p = still ? 1 : ((t % 2.6) + 2.6) % 2.6 / 2.6;
        const alarm = p < 0.3 ? p / 0.3 : 1;
        const jump = still ? 0 : Math.sin(Math.PI * alarm);
        const turn = still ? 0 : 0.2 * Math.sin(TAU * 3 * alarm) * (1 - alarm);
        const lift = -0.09 * u * jump;
        const barY = -total / 2 + barH / 2, dotY = total / 2 - dot;
        // The dot lags the bar on the way up, so the mark stretches as it jumps.
        return [
            { shape: 'bar', d: (0, exports.capsule)(barW, barH), box: { x: -barW / 2, y: -barH / 2, w: barW, h: barH }, x: 0, y: barY + lift, turn, scale: 1, round: true },
            { shape: 'dot', d: (0, exports.circle)(dot), box: { x: -dot, y: -dot, w: 2 * dot, h: 2 * dot }, x: 0, y: dotY + lift * 0.45, turn, scale: 1, round: true },
        ];
    },
};
/** The three dots: they take turns hopping. */
exports.DOTS = {
    id: 'dots',
    parts({ unit: u, time: t, still }) {
        const r = 0.1 * u, step = 0.31 * u;
        return [0, 1, 2].map((i) => {
            // Each dot hops in turn, a beat after the one before it.
            const p = still ? 0 : (((t - i * 0.17) % 1.25) + 1.25) % 1.25 / 1.25;
            const hop = p < 0.4 ? Math.sin(Math.PI * (p / 0.4)) : 0;
            return { shape: 'dot3', d: (0, exports.circle)(r), box: { x: -r, y: -r, w: 2 * r, h: 2 * r }, x: (i - 1) * step, y: -0.16 * u * hop, turn: 0, scale: 1 + 0.12 * hop, round: true };
        });
    },
};
/**
 * The marks of a pose part way between two, each weight mixed (a mark only one side shows counts
 * as 0 on the other), in the order of their ids so the result does not depend on which side came
 * first. A mark that has gone altogether is left out.
 */
function blendMarks(a, b, mix) {
    const weight = (list, id) => { var _a; var _b; return (_b = (_a = list.find((m) => m.mark.id === id)) === null || _a === void 0 ? void 0 : _a.weight) !== null && _b !== void 0 ? _b : 0; };
    // A mark both sides name is the one being changed to, should the two differ under one id.
    const marks = [...b, ...a.filter((m) => !b.some((n) => n.mark.id === m.mark.id))].map((m) => m.mark);
    return marks
        .map((mark) => ({ mark, weight: mix(weight(a, mark.id), weight(b, mark.id)) }))
        .filter((m) => m.weight > 0)
        .sort((m, n) => (m.mark.id < n.mark.id ? -1 : m.mark.id > n.mark.id ? 1 : 0));
}
/**
 * The marks a state's pose gave, as a pose holds them: one per id, in the order of their ids,
 * each weight within 0..1. An entry that is not a mark with a weight that counts is left out.
 */
function poseMarks(given) {
    if (!Array.isArray(given))
        return [];
    const marks = [];
    for (const entry of given) {
        const mark = entry === null || entry === void 0 ? void 0 : entry.mark, weight = entry === null || entry === void 0 ? void 0 : entry.weight;
        if (typeof (mark === null || mark === void 0 ? void 0 : mark.id) !== 'string' || typeof mark.parts !== 'function')
            continue;
        if (typeof weight !== 'number' || !(weight > 0) || marks.some((m) => m.mark.id === mark.id))
            continue;
        marks.push({ mark, weight: Math.min(1, weight) });
    }
    return marks.sort((m, n) => (m.mark.id < n.mark.id ? -1 : m.mark.id > n.mark.id ? 1 : 0));
}
/**
 * The parts a mark laid out, as the renderer can draw them. A mark is a host's code, as a state's
 * pose is: an entry that is no part (no name, no outline, no box of some size) is left out, and a
 * place, turn or scale that is not a finite number is that of a part at rest in the mark's centre
 * (0, 0, no turn, full size), so a slip in one field cannot put NaN into a frame or throw.
 */
function markPartsOf(given) {
    if (!Array.isArray(given))
        return [];
    const number = (v, or) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
    const parts = [];
    for (const part of given) {
        if (typeof part !== 'object' || part === null)
            continue;
        const { shape, d, box } = part;
        if (typeof shape !== 'string' || typeof d !== 'string' || d === '')
            continue;
        if (typeof box !== 'object' || box === null || ![box.x, box.y, box.w, box.h].every(Number.isFinite) || !(box.w > 0 && box.h > 0))
            continue;
        parts.push({ ...part, shape, d, box, x: number(part.x, 0), y: number(part.y, 0), turn: number(part.turn, 0), scale: number(part.scale, 1) });
    }
    return parts;
}

})(__mods["marks.js"], __mods["marks.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DONE_CYCLE_S = exports.DONE_TURN_S = exports.LOOK_EYES = exports.LOOK_PITCH = exports.LOOK_YAW = exports.BASE_PITCH = exports.BASE_YAW = exports.MOODS = exports.STATES = void 0;
exports.isState = isState;
exports.isMood = isMood;
exports.resolveLook = resolveLook;
exports.hashString = hashString;
exports.noise = noise;
exports.blinkAt = blinkAt;
exports.wanderAt = wanderAt;
exports.blendPoses = blendPoses;
exports.computePose = computePose;
exports.isStateDefinition = isStateDefinition;
exports.stateDefinition = stateDefinition;
exports.stateId = stateId;
exports.lookOf = lookOf;
/**
 * Deterministic pose model. A pose is a pure function of (seed, time, state,
 * mood, gaze, reducedMotion): no wall clock, no Math.random, so any frame can
 * be reproduced exactly (tests, SSR, scrubbing).
 */
const marks_ts_1 = __req("marks.js");
/** Every state and mood, in the order hosts list them. */
exports.STATES = ['idle', 'thinking', 'working', 'waiting', 'blocked', 'done'];
exports.MOODS = ['neutral', 'happy'];
function isState(value) {
    return exports.STATES.includes(value);
}
function isMood(value) {
    return exports.MOODS.includes(value);
}
/**
 * The state and mood to show, from values that may come from anywhere (a stored look, a link):
 * a state is one of the six by name, and anything else is `idle`. `motion` is the single option
 * that came before them: `thinking` is a state, `happy` a mood. An explicit `state` or `mood`
 * wins over it.
 */
function resolveLook(given) {
    return {
        state: isState(given.state) ? given.state : given.motion === 'thinking' ? 'thinking' : 'idle',
        mood: isMood(given.mood) ? given.mood : given.motion === 'happy' ? 'happy' : 'neutral',
    };
}
/** Resting view: turned a little and seen a little from above, so the volume reads without dominating. */
exports.BASE_YAW = -0.3;
exports.BASE_PITCH = 0.2;
/**
 * Following a look target: the body turns toward it by up to these angles
 * (radians, at full deflection) and the eyes use this share of their small
 * range, so the whole character looks rather than the eyes sliding alone.
 */
exports.LOOK_YAW = 0.32;
exports.LOOK_PITCH = 0.18;
exports.LOOK_EYES = 0.7;
const TAU = Math.PI * 2;
function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}
/** Stateless hash noise in [0, 1). */
function noise(seed, n) {
    let h = (seed ^ Math.imul(n | 0, 0x9e3779b1)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;
/** Blink closure 0..1: one blink per ~4.2 s slot at a seeded offset, sometimes a double blink. */
function blinkAt(seed, t) {
    const SLOT = 4.2, DUR = 0.19;
    const slot = Math.floor(t / SLOT);
    let closure = 0;
    for (const s of [slot - 1, slot]) {
        const start = s * SLOT + 0.5 + noise(seed, s * 2) * 2.9;
        const starts = noise(seed, s * 2 + 1) > 0.8 ? [start, start + 0.34] : [start];
        for (const b of starts) {
            const u = (t - b) / DUR;
            if (u > 0 && u < 1)
                closure = Math.max(closure, Math.sin(Math.PI * u));
        }
    }
    return closure;
}
/** Idle eye wander: short holds between quick saccades, centered more often than not. */
function wanderAt(seed, t) {
    const SLOT = 1.9;
    const s = Math.floor(t / SLOT);
    const target = (k) => {
        if (noise(seed, 1000 + k * 3) < 0.4)
            return [0, 0];
        return [(noise(seed, 1001 + k * 3) * 2 - 1) * 0.6, (noise(seed, 1002 + k * 3) * 2 - 1) * 0.35];
    };
    const a = target(s - 1), b = target(s);
    const e = smooth((t - s * SLOT) / 0.16);
    return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
}
/** Working: the eyes dart from one thing to the next, mostly down at the work. */
function dartAt(seed, t) {
    const SLOT = 0.62;
    const s = Math.floor(t / SLOT);
    const target = (k) => [(noise(seed, 2001 + k * 3) * 2 - 1) * 0.8, 0.1 + noise(seed, 2002 + k * 3) * 0.5];
    const a = target(s - 1), b = target(s);
    const e = smooth((t - s * SLOT) / 0.12);
    return [mix(a[0], b[0], e), mix(a[1], b[1], e)];
}
/**
 * Pose part way from `a` to `b`, both taken at the same moment so either side's motion keeps
 * running. Everything is a number, the eyes' look included, so eyes morph from one shape to the
 * next and a body gives way to a mark (and back) part by part.
 */
function blendPoses(a, b, t) {
    const k = clamp(t, 0, 1);
    const m = (x, y) => mix(x, y, k);
    // The ribbons stay where the side that shows them has carried them: mixing a celebration's many
    // turns with a pose that has none would wind them back round while they fade.
    const sweep = a.ribbons > 0 && b.ribbons > 0 ? m(a.sweep, b.sweep) : a.ribbons > 0 ? a.sweep : b.sweep;
    // Likewise their layout: a celebration fading out keeps its cage.
    const cage = a.ribbons > 0 && b.ribbons > 0 ? m(a.cage, b.cage) : a.ribbons > 0 ? a.cage : b.cage;
    return {
        yaw: m(a.yaw, b.yaw), pitch: m(a.pitch, b.pitch), roll: m(a.roll, b.roll), lift: m(a.lift, b.lift),
        sx: m(a.sx, b.sx), sy: m(a.sy, b.sy), gazeX: m(a.gazeX, b.gazeX), gazeY: m(a.gazeY, b.gazeY),
        blink: m(a.blink, b.blink), squintL: m(a.squintL, b.squintL), squintR: m(a.squintR, b.squintR),
        eyes: { arc: m(a.eyes.arc, b.eyes.arc), slit: m(a.eyes.slit, b.eyes.slit) },
        ribbons: m(a.ribbons, b.ribbons), cage, sweep, marks: (0, marks_ts_1.blendMarks)(a.marks, b.marks, m),
    };
}
function computePose(input) {
    const pose = statePose(input);
    const blend = input.blend;
    if (!blend || !(blend.t < 1))
        return pose;
    const from = typeof blend.from === 'string' ? { motion: blend.from } : blend.from;
    // A change of mood alone keeps the state's clock running on both sides, so a turn under way
    // stays one turn; a state that was left is held at the age it had.
    const stateAge = stateId(lookOf(from).state) === stateId(lookOf(input).state) ? input.stateAge : from.age;
    const before = computePose({ ...input, state: from.state, mood: from.mood, motion: from.motion, stateAge, blend: from.blend });
    return blendPoses(before, pose, Number.isFinite(blend.t) ? blend.t : 1);
}
/**
 * Done celebrates in cycles, timed as PR #14 measured the Grok Bot demo: the ribbons go round
 * DONE_SWEEPS times while the body turns DONE_SWEEPS / 3 times (see celebration), then they draw
 * back in and the bot rests. DONE_TURN_S covers the turn and the drawing in. A cycle lasts
 * DONE_CYCLE_S or up to a seventh longer, differently for each avatar, so several done bots on a
 * page drift apart instead of turning together.
 */
exports.DONE_TURN_S = 3.87;
exports.DONE_CYCLE_S = 6.2;
const DONE_SWEEPS = 9;
/**
 * How long the ribbons take to draw back in, seconds: they start once the turn has slowed below
 * about 0.9 rad/s, 3.37 s in, and are gone at DONE_TURN_S.
 */
const DONE_DRAW_IN_S = 0.5;
/**
 * A working bot gets on with it and every so often throws itself into the work: a band of
 * ribbons sweeps once round it, easing in like a spring settling, then draws back in. The first comes WORK_FIRST_S
 * (plus up to WORK_FIRST_JITTER_S) after the state begins, then one every WORK_GAP_S, each up to
 * WORK_JITTER_S late, so several working bots do not turn together. A turn takes WORK_TURN_S.
 */
const WORK_FIRST_S = 1.2;
const WORK_FIRST_JITTER_S = 1.2;
const WORK_GAP_S = 7.5;
const WORK_JITTER_S = 1.5;
const WORK_TURN_S = 1.5;
/** How quickly a working turn eases in to its full circle, per second: a critically damped spring's rate. */
const WORK_EASE = 6.2;
/**
 * Where a working bot is in its turns `age` seconds into the state: how far into the current
 * turn (seconds), or null between turns.
 */
function workTurn(seed, age) {
    const first = WORK_FIRST_S + WORK_FIRST_JITTER_S * noise(seed, 41);
    if (age < first)
        return null;
    const n = Math.floor((age - first) / WORK_GAP_S);
    // A turn may start up to WORK_JITTER_S late, so the one before may still be running.
    for (const k of [n, n - 1]) {
        if (k < 0)
            continue;
        const start = first + k * WORK_GAP_S + (k ? WORK_JITTER_S * noise(seed, 60 + k) : 0);
        if (age >= start && age < start + WORK_TURN_S)
            return age - start;
    }
    return null;
}
/** An angle as the nearest way round to it, -π..π, so a blend never unwinds whole turns. */
const near = (angle) => angle - TAU * Math.round(angle / TAU);
/**
 * How far a celebration's ribbons have gone round `t` seconds in, radians, on PR #14's curve: half
 * a radian of wind-up the other way over 0.24 s, a speed-up to a steady run, then from 2.54 s a
 * slow-down that lands, at 3.79 s, on DONE_SWEEPS whole turns.
 */
const CELEBRATION_END_S = 3.79;
const CELEBRATION_SPEED = (DONE_SWEEPS * TAU + 0.5) / 2.4625;
function celebration(t) {
    const v = CELEBRATION_SPEED;
    if (t <= 0)
        return 0;
    if (t < 0.24)
        return -0.25 * (1 - Math.cos((Math.PI * t) / 0.24));
    if (t < 0.54)
        return -0.5 + (v * (t - 0.24) ** 2) / 0.6;
    if (t < 2.54)
        return -0.5 + v * (t - 0.39);
    if (t < CELEBRATION_END_S)
        return -0.5 + v * 2.15 + (1.25 * v * (1 - (1 - (t - 2.54) / 1.25) ** 4)) / 4;
    return DONE_SWEEPS * TAU;
}
/** The calm pose of a bot with nothing to do: it breathes, sways, blinks and looks around. */
function rest({ seed, t, reducedMotion, sway, wave, base }, pace) {
    const pose = { ...base };
    pose.yaw += 0.07 * sway * wave(6.1 * pace);
    pose.pitch += 0.04 * sway * wave(4.7 * pace, 1);
    pose.roll = 1.6 * wave(5.3 * pace, 2);
    pose.lift = reducedMotion ? 0 : -0.45 * (1 - Math.cos((TAU * t) / (3.4 * pace)));
    const breath = wave(3.4 * pace, -Math.PI / 2);
    pose.sy = 1 + 0.012 * breath;
    pose.sx = 1 - 0.008 * breath;
    if (!reducedMotion) {
        pose.blink = blinkAt(seed, t);
        [pose.gazeX, pose.gazeY] = wanderAt(seed, t);
    }
    return pose;
}
const STATE_DEFINITIONS = {
    idle: {
        id: 'idle',
        pose(ctx) {
            if (ctx.mood !== 'happy')
                return ctx.rest();
            // With nothing to do, a happy bot hops.
            const { t, reducedMotion, live, wave } = ctx;
            const pose = { ...ctx.base };
            const period = 0.92;
            const p = reducedMotion ? 0.5 : ((t % period) + period) % period / period;
            const air = 4 * p * (1 - p);
            const land = reducedMotion ? 0 : clamp(1 - Math.min(p, 1 - p) / 0.12, 0, 1);
            pose.lift = reducedMotion ? 0 : -3.2 * air;
            pose.sy = 1 - 0.09 * land + 0.03 * air * live;
            pose.sx = 1 + 0.07 * land - 0.015 * air * live;
            pose.roll = 4.5 * wave(period * 2);
            pose.yaw += 0.1 * wave(period * 2, 0.6);
            return pose;
        },
    },
    thinking: {
        id: 'thinking',
        // Looks up and away while it gives way to the three dots.
        pose({ seed, t, reducedMotion, live, sway, wave, base }) {
            const pose = { ...base };
            pose.yaw += 0.12 + 0.05 * sway * wave(7.3);
            pose.pitch += 0.08;
            pose.roll = -5 + 1.4 * wave(4.1);
            pose.lift = -0.5 * (1 - Math.cos((TAU * t) / 5.2)) * live;
            pose.gazeX = 0.55 + 0.3 * wave(5.6);
            pose.gazeY = -0.8;
            pose.squintL = 0.22;
            pose.squintR = 0.32 + 0.1 * wave(3.1);
            if (!reducedMotion)
                pose.blink = blinkAt(seed, t * 0.7);
            pose.marks = [{ mark: marks_ts_1.DOTS, weight: 1 }];
            return pose;
        },
    },
    working: {
        id: 'working',
        // Bent over the work and busy: a quick steady bob and eyes darting across it, and every so
        // often a turn with a band of ribbons sweeping round it.
        pose({ seed, time, t, stateAge, reducedMotion, live, sway, wave, base }) {
            const pose = { ...base };
            const beat = wave(0.7);
            pose.yaw += 0.08 * sway * wave(2.3, 0.4);
            pose.pitch -= 0.05;
            pose.roll = 3 + 0.6 * beat;
            pose.lift = -0.3 * (0.5 + 0.5 * beat) * live;
            pose.sy = 0.99 - 0.008 * beat;
            pose.sx = 1.005 + 0.005 * beat;
            pose.squintL = 0.25;
            pose.squintR = 0.25;
            if (reducedMotion) {
                pose.gazeX = 0.15;
                pose.gazeY = 0.3;
            }
            else {
                [pose.gazeX, pose.gazeY] = dartAt(seed, t);
                pose.blink = blinkAt(seed, t * 1.3);
            }
            // Counted from when the state began; without an age, from the clock.
            const age = Number.isFinite(stateAge) ? Math.max(0, stateAge) : Math.max(0, time);
            const into = reducedMotion ? null : workTurn(seed, age);
            if (into !== null) {
                // A full circle that eases in like a spring settling. The band rides it round, out at the
                // start and back in at the end; the body keeps facing the work, leaning into the sweep, and
                // the eyes follow the band across.
                const e = WORK_EASE * into;
                const turn = TAU * (1 - (1 + e) * Math.exp(-e));
                const swell = Math.sin(turn / 2);
                pose.ribbons = clamp(into / 0.16, 0, 1) * clamp((WORK_TURN_S - into) / 0.5, 0, 1);
                pose.sweep = turn;
                pose.yaw += 0.22 * swell;
                pose.roll += 3 * swell;
                pose.lift -= 1.2 * swell;
                pose.gazeX = clamp(pose.gazeX * (1 - swell) - 0.85 * Math.sin(turn), -1, 1);
                pose.gazeY = pose.gazeY * (1 - swell) - 0.3 * swell;
            }
            return pose;
        },
    },
    waiting: {
        id: 'waiting',
        // Leans to one side, eyes flattened to slits, glancing off at whatever it is waiting on.
        // Now and then it sighs. A happy bot keeps its arcs.
        pose({ seed, t, reducedMotion, live, sway, wave, base }) {
            const pose = { ...base };
            const p = reducedMotion ? 0 : ((t % 6.5) + 6.5) % 6.5 / 6.5;
            // One breath in and out over the first third of the cycle.
            const sigh = Math.sin(TAU * clamp(p / 0.33, 0, 1));
            pose.yaw += 0.04 * sway * wave(7.4);
            pose.pitch += 0.02 + 0.03 * sigh;
            pose.roll = 7 + 1.2 * wave(6.4, 2);
            pose.lift = -0.3 * (1 - Math.cos((TAU * t) / 6.5)) * live;
            pose.sy = 1 + 0.025 * sigh;
            pose.sx = 1 - 0.012 * sigh;
            pose.gazeX = 0.5 + 0.15 * wave(8.2);
            pose.gazeY = 0.1;
            pose.eyes = { arc: base.eyes.arc, slit: 1 - base.eyes.arc };
            if (!reducedMotion)
                pose.blink = blinkAt(seed, t * 0.6);
            return pose;
        },
    },
    blocked: {
        id: 'blocked',
        // Stops still while it gives way to the exclamation mark.
        pose: () => ({ sy: 1.02, sx: 0.99, marks: [{ mark: marks_ts_1.BANG, weight: 1 }] }),
    },
    done: {
        id: 'done',
        startAge: exports.DONE_TURN_S,
        // Celebrates: a few turns with ribbons flying round it, then a rest, content and a little
        // slower than idle, and after a while again, the other way round.
        pose(ctx) {
            const { seed, stateAge, reducedMotion } = ctx;
            const pose = ctx.rest(1.25);
            // Counted from when the state began. Without an age it is at rest.
            const age = !reducedMotion && Number.isFinite(stateAge) ? Math.max(0, stateAge) : exports.DONE_TURN_S;
            const length = exports.DONE_CYCLE_S * (1 + 0.15 * noise(seed, 31));
            const cycle = Math.floor(age / length), since = age - cycle * length;
            if (since < exports.DONE_TURN_S) {
                const swell = Math.sin((Math.PI * since) / exports.DONE_TURN_S);
                const way = cycle % 2 ? -1 : 1;
                const sweep = celebration(since) * way;
                // The body turns a third as often as the ribbons go round.
                pose.yaw += near(sweep / 3);
                pose.lift -= 2.2 * swell;
                pose.sy += 0.04 * swell;
                // All the ribbons out at full strength while the turn is quick, drawn back in as it settles.
                pose.ribbons = clamp(since / 0.1, 0, 1) * clamp((exports.DONE_TURN_S - since) / DONE_DRAW_IN_S, 0, 1);
                pose.cage = 1;
                // The ribbons only set off once the turn goes forward: the wind-up does not carry them.
                pose.sweep = way * Math.max(0, celebration(since));
            }
            return pose;
        },
    },
};
function isStateDefinition(value) {
    const v = value;
    return typeof v === 'object' && v !== null && typeof v.id === 'string' && typeof v.pose === 'function';
}
/** The definition of a state: one of the six by name, or the host's own as it is. */
function stateDefinition(state) {
    return typeof state === 'string' ? STATE_DEFINITIONS[state] : state;
}
/** What names a state: two states with one id are the same state. */
function stateId(state) {
    return typeof state === 'string' ? state : state.id;
}
/**
 * The state and mood to show, where the state may be a definition of the host's own. Anything
 * else resolves as in resolveLook.
 */
function lookOf(given) {
    const named = resolveLook(given);
    return isStateDefinition(given.state) ? { state: given.state, mood: named.mood } : named;
}
const POSE_NUMBERS = ['yaw', 'pitch', 'roll', 'lift', 'sx', 'sy', 'gazeX', 'gazeY', 'blink', 'squintL', 'squintR', 'ribbons', 'cage', 'sweep'];
/**
 * What a state's pose returned, laid over the base pose. A definition is a host's code: a field it
 * leaves out, or gives no usable value for (not a finite number, not a list of marks), keeps the
 * base's, so a slip in one field cannot empty the frame.
 */
function laid(base, given) {
    var _a, _b;
    const pose = { ...base };
    if (typeof given !== 'object' || given === null)
        return pose;
    const number = (v, or) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
    for (const key of POSE_NUMBERS)
        pose[key] = number(given[key], base[key]);
    pose.eyes = { arc: number((_a = given.eyes) === null || _a === void 0 ? void 0 : _a.arc, base.eyes.arc), slit: number((_b = given.eyes) === null || _b === void 0 ? void 0 : _b.slit, base.eyes.slit) };
    if (given.marks !== undefined)
        pose.marks = (0, marks_ts_1.poseMarks)(given.marks);
    return pose;
}
function statePose(input) {
    const { seed, time, gaze, reducedMotion, view } = input;
    const { state, mood } = lookOf(input);
    // Per-avatar phase offset so several avatars on a page do not move in lockstep.
    const t = reducedMotion ? 0 : time + noise(seed, 7) * 10;
    const given = gaze && Number.isFinite(gaze.x) && Number.isFinite(gaze.y)
        ? [clamp(gaze.x, -1, 1), clamp(gaze.y, -1, 1)]
        : null;
    const weight = given ? (Number.isFinite(gaze === null || gaze === void 0 ? void 0 : gaze.weight) ? clamp(gaze === null || gaze === void 0 ? void 0 : gaze.weight, 0, 1) : 1) : 0;
    const base = {
        yaw: exports.BASE_YAW, pitch: exports.BASE_PITCH, roll: 0, lift: 0, sx: 1, sy: 1,
        gazeX: 0, gazeY: 0, blink: 0, squintL: 0, squintR: 0,
        eyes: { arc: mood === 'happy' ? 1 : 0, slit: 0 }, ribbons: 0, cage: 0, sweep: 0, marks: [],
    };
    const ctx = {
        seed, time, t, stateAge: input.stateAge, mood, reducedMotion,
        live: reducedMotion ? 0 : 1,
        // While it attends to a target the body holds its aim: idle sway of the turn settles to a trace.
        sway: 1 - 0.7 * weight,
        wave: (period, phase = 0) => (reducedMotion ? 0 : Math.sin((TAU * t) / period + phase)),
        base,
    };
    const pose = laid(base, stateDefinition(state).pose({ ...ctx, rest: (pace = 1) => rest(ctx, pace) }));
    if (given && weight > 0) {
        // A look target wins over idle wander. The body turns to face it: the resting
        // three-quarter turn gives way (so a target on either side turns the front that
        // way) and the eyes add a modest share on top. Reduced motion keeps the body
        // still, so the eyes alone use their full (still small) range. Happy arcs stay put.
        const share = reducedMotion ? 1 : exports.LOOK_EYES;
        const follow = weight * (1 - pose.eyes.arc);
        pose.gazeX = mix(pose.gazeX, given[0] * share, follow);
        pose.gazeY = mix(pose.gazeY, given[1] * share, follow);
        if (!reducedMotion) {
            // Positive yaw turns the front to the right, positive pitch tips it up.
            pose.yaw += weight * (given[0] * exports.LOOK_YAW - exports.BASE_YAW);
            pose.pitch += weight * (-given[1] * exports.LOOK_PITCH - exports.BASE_PITCH / 2);
        }
    }
    if (view && Number.isFinite(view.yaw) && Number.isFinite(view.pitch)) {
        pose.yaw += view.yaw;
        pose.pitch += view.pitch;
    }
    return pose;
}

})(__mods["motion.js"], __mods["motion.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HOOPS = exports.LANES = void 0;
exports.rimOf = rimOf;
exports.ribbonReach = ribbonReach;
exports.ribbonPieces = ribbonPieces;
exports.markParts = markParts;
exports.bodyScale = bodyScale;
/**
 * What a state draws besides the body: the ribbons that circle a working bot, and the marks a
 * thinking or blocked bot turns into (see marks.ts). Pure geometry in viewBox units, from the
 * body's bounds, a seed and the animation clock.
 */
const marks_ts_1 = __req("marks.js");
const motion_ts_1 = __req("motion.js");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
const f = (n) => {
    const r = Math.round(n * 100) / 100;
    return (Object.is(r, -0) ? 0 : r).toString();
};
/**
 * The ribbons ride hoops round the body's centre, laid out as PR #14 measured them from the
 * Grok Bot demo, at one size for every avatar. Lengths are in design units: the demo's
 * 228.541-unit space, which its bot fills; here that space is a body of the typical size,
 * BODY units across, so one design unit is BODY / DESIGN avatar units whatever the avatar.
 *
 * A hoop is a ring of radius RING tipped HOOP_TILT out of the screen, so it shows as a flat ellipse, and
 * rolled in the picture. Its near side is the top: a ribbon crosses in front of the body along
 * the top and behind it along the bottom. A working bot uses one hoop, rolled HOOP_ROLL; a
 * celebration three, each a third of a half turn further round, so they cross into a cage.
 *
 * Each hoop carries LANES ribbons on rings LADDER units apart in all, outward from its ring.
 * A ribbon starts at the top of its hoop and goes round with the body's turn (`sweep`), each at
 * its own share of it (FOLLOW) plus a drift of its own (DRIFT), so the ribbons on one hoop part
 * as they go; its ring widens as it goes (WIDEN), and its tail trails up to ARC behind its head.
 */
const DESIGN = 228.541;
/** The typical body across its larger side (the median of the starters and gallery). */
const BODY = 80;
const UNIT = BODY / DESIGN;
/**
 * A hoop's inner ring stands this far outside the body along the hoop's own direction: the hoop's
 * sides, where its ribbons pass behind the body, lie just off the outline (the inner ribbon's
 * edge included), whatever the shape. RING is the typical body's (half its widest row, 38.8,
 * the median of the starters and gallery, × 116/114.27), for callers that give no outline.
 */
const RIM_MARGIN = 2;
const RING = 38.8 * (116 / 114.2705);
/**
 * How far `outlines` (the body in each pose it takes) reach from (cx, cy): `at` along a direction
 * (radians), either way, worked out exactly each time it is asked (a hoop asks once a frame, along
 * its own roll); `max` the farthest over all directions, from RIM_STEPS samples over a half turn.
 */
const RIM_STEPS = 180;
/** Directions a half turn is cut into for finding the edges a line through the centre can cross. */
const RIM_FANS = 180;
/**
 * How far `outlines` reach from (cx, cy) along a direction (radians), either way, exactly.
 *
 * A line through the centre only crosses the edges that span its direction as seen from there, so
 * the edges are listed by the directions they span, with a fan to spare on either side, and a
 * line is tested against the edges of its own fan. An edge left out lies a whole fan off the
 * line, far more than the test's rounding, so it would not have counted: the answer is the same
 * as from testing every edge.
 */
function reachFinder(outlines, cx, cy) {
    let count = 0;
    for (const outline of outlines)
        for (const poly of outline)
            count += poly.length;
    // x1, y1 and the edge vector, per edge.
    const e = new Float64Array(4 * count);
    // The fans each edge spans: first and how many more. Edges at the centre span them all.
    const first = new Int32Array(count), more = new Int32Array(count);
    const start = new Int32Array(RIM_FANS + 1);
    let k = 0;
    for (const outline of outlines) {
        for (const poly of outline) {
            for (let i = 0; i < poly.length; i++, k++) {
                const p = poly[i], q = poly[(i + 1) % poly.length];
                e[4 * k] = p[0];
                e[4 * k + 1] = p[1];
                e[4 * k + 2] = q[0] - p[0];
                e[4 * k + 3] = q[1] - p[1];
                const px = p[0] - cx, py = p[1] - cy, qx = q[0] - cx, qy = q[1] - cy;
                // The turn from p to q about the centre, the short way round.
                const from = Math.atan2(py, px), turn = Math.atan2(px * qy - py * qx, px * qx + py * qy);
                const near = px * px + py * py < 1e-6 || qx * qx + qy * qy < 1e-6 || Math.abs(turn) > Math.PI - 0.1;
                const lo = Math.floor((Math.min(from, from + turn) / Math.PI) * RIM_FANS) - 1;
                const hi = Math.floor((Math.max(from, from + turn) / Math.PI) * RIM_FANS) + 1;
                first[k] = near ? 0 : ((lo % RIM_FANS) + RIM_FANS) % RIM_FANS;
                more[k] = near || !(hi - lo < RIM_FANS) ? RIM_FANS - 1 : hi - lo;
                for (let f = 0; f <= more[k]; f++)
                    start[((first[k] + f) % RIM_FANS) + 1]++;
            }
        }
    }
    for (let f = 0; f < RIM_FANS; f++)
        start[f + 1] += start[f];
    const items = new Int32Array(start[RIM_FANS]), next = start.slice(0, RIM_FANS);
    for (k = 0; k < count; k++)
        for (let f = 0; f <= more[k]; f++)
            items[next[(first[k] + f) % RIM_FANS]++] = 4 * k;
    return (a) => {
        const ux = Math.cos(a), uy = Math.sin(a);
        // The fan of the direction itself, so an angle of any size lands in the right one.
        const turns = Math.atan2(uy, ux) / Math.PI;
        const fan = Math.floor((turns - Math.floor(turns)) * RIM_FANS);
        // A direction that is in no fan (not a number) is tested against every edge.
        const known = fan >= 0 && fan < RIM_FANS;
        let far = 0;
        for (let n = known ? start[fan] : 0, end = known ? start[fan + 1] : count; n < end; n++) {
            const at = known ? items[n] : 4 * n;
            const x1 = e[at], y1 = e[at + 1], ex = e[at + 2], ey = e[at + 3], den = ux * ey - uy * ex;
            if (Math.abs(den) < 1e-12)
                continue;
            // Where the line through the centre crosses this edge: t along the line, s along the edge.
            const t = ((x1 - cx) * ey - (y1 - cy) * ex) / den, s = ((x1 - cx) * uy - (y1 - cy) * ux) / den;
            if (s >= 0 && s <= 1)
                far = Math.max(far, Math.abs(t));
        }
        return far;
    };
}
/** How each hoop is rolled in the picture, for an avatar's seed: hoop 0 is a working turn's. */
function hoopRolls(seed) {
    return Array.from({ length: exports.HOOPS }, (_, i) => HOOP_ROLL + (i * Math.PI) / exports.HOOPS + ((0, motion_ts_1.noise)(seed, 450 + i) - 0.5) * HOOP_JITTER);
}
function rimOf(outlines, cx, cy) {
    const at = reachFinder(outlines, cx, cy);
    const steps = Array.from({ length: RIM_STEPS }, (_, k) => at((k * Math.PI) / RIM_STEPS));
    // A spike between two samples can reach a little further than either: allow for a degree's sweep.
    return { cx, cy, at, max: Math.max(...steps) * 1.02 };
}
const HOOP_TILT = 0.386;
const HOOP_ROLL = 0.157;
/** A hoop's roll jitter (full range, radians). */
const HOOP_JITTER = 0.24;
/**
 * A hoop's tilt jitter. The ribbons on one hoop share its roll and tilt exactly: they overlap
 * side by side, and only on one plane do they all pass behind the body along the same line, so
 * which of them lies on top never flips where they do.
 */
const HOOP_TILT_JITTER = 0.08;
const LADDER = 38;
const ARC = [2.2, 3.4];
const FOLLOW = [0.74, 0.94];
/** Radians per second a ribbon drifts on by itself, and design units per second its ring widens. */
const DRIFT = [0.5, 1.1];
const WIDEN = 2.5;
/** How far behind the turn a ribbon starts, at most (radians). */
const START = 0.18;
/**
 * A ribbon's width: a size per ribbon (design units; wider when there are only three, narrower
 * among nine), times BRUSH. It narrows to FAR of that while its head is behind the body, is never
 * wider than a third of its own length on screen, and runs from half that width at its tail to
 * the full width at its head, round at both ends. It grows in over GROW_S and thins as it draws back in.
 */
const SIZE_FEW = [8, 10.5];
const SIZE_FOUR = [6.6, 8.6];
const SIZE_MANY = [5.6, 7.4];
/** A working turn lets out three to five ribbons on its one hoop (per avatar); a celebration three on each. */
const WORK_LANES = [3, 5];
const sizeFor = (count) => (count <= 3 ? SIZE_FEW : count === 4 ? SIZE_FOUR : SIZE_MANY);
const BRUSH = 1.7 * 1.98;
const FAR = 0.72;
const GROW_S = 0.34;
/** The ribbons on a turn are let out one after another, this long apart (seconds). */
const STAGGER = [0.055, 0.105];
/**
 * How fast the sweep goes on average (radians per second), working and celebrating: the drift
 * and widening are timed against it, so a ribbon is placed from the sweep alone.
 */
const SWEEP_RATE = [6.3, 15];
/** The longest a sweep lasts, seconds: the widening is bounded by it. */
const SWEEP_LONGEST = 4;
exports.LANES = 3;
exports.HOOPS = 3;
const SAMPLES = 24;
const uniformSamples = Array.from({ length: SAMPLES + 1 }, (_, j) => j / SAMPLES);
/** A ribbon is cut into stretches this many samples long, each with a gradient of its own, so its colour follows its length even where it curves round. */
const STRETCH = 6;
/** How far either side of a layer change a ribbon is sampled, radians: the piece behind runs this far on under the piece in front. */
const SLIVER = 0.02;
/** Points on each round end of a ribbon. */
const CAP = 7;
const mix = (range, u) => range[0] + (range[1] - range[0]) * u;
/**
 * The radius of the farthest ring a ribbon can ride round a body whose outline reaches `rimMax`
 * from its centre at most, the widest a ribbon gets, and how far a ribbon reaches out from its
 * ring (half that). Widths are the same for every avatar; the rings follow its outline.
 */
function ribbonReach(rimMax) {
    const width = SIZE_FEW[1] * BRUSH * UNIT;
    const ring = rimMax === undefined ? RING : rimMax + RIM_MARGIN;
    return { radius: ring + (LADDER + WIDEN * SWEEP_LONGEST) * UNIT, width, band: width / 2 };
}
/**
 * The ribbons at one moment, as filled outlines: round at both ends, a little narrower at the
 * tail than at the head and narrower behind the body, and split where a ribbon passes from
 * behind the body to in front of it. `presence` 0..1 draws them out and back in. `cage` picks
 * the layout: a working turn's 3 to 5 ribbons on one hoop (below 0.5), or a celebration's three
 * on each of three hoops. `sweep` (radians, signed) is how far the body's turn has carried
 * them; between turns they are not drawn. Each ribbon narrows where its hoop curves tighter than
 * half its width, so its outline never folds over itself. `rim` gives the hoops' centre (the
 * middle of the body's mass) and how far the body reaches from it along a direction: a working
 * turn's hoop stands just outside the body along its own direction; a celebration's three share
 * one radius, the largest any of them needs, so the cage stays round. Either way the ribbons pass
 * behind the body only off its outline.
 */
function ribbonPieces(b, presence, seed, _time, sweep = 0, cage = 0, rim, needPath = true) {
    const k = clamp(presence, 0, 1), more = cage >= 0.5 ? 1 : 0;
    if (k <= 0.01)
        return [];
    const cx = rim ? rim.cx : (b.minX + b.maxX) / 2, cy = rim ? rim.cy : (b.minY + b.maxY) / 2;
    const rolls = hoopRolls(seed), rollOf = (i) => rolls[i];
    const cageRing = more && rim ? Math.max(...rolls.map(angle => rim.at(angle))) + RIM_MARGIN : RING;
    const unit = UNIT;
    const dir = sweep < 0 ? -1 : 1;
    // How long the sweep has been going, from how far it has got.
    const since = Math.abs(sweep) / mix(SWEEP_RATE, more);
    const pieces = [];
    for (let i = 0; i < (more ? exports.HOOPS : 1); i++) {
        const hoopRoll = rollOf(i);
        const hoopTilt = HOOP_TILT + ((0, motion_ts_1.noise)(seed, 460 + i) - 0.5) * HOOP_TILT_JITTER;
        const ring = more ? cageRing : rim ? rim.at(hoopRoll) + RIM_MARGIN : RING;
        const lanes = i || more > 0 ? exports.LANES : Math.round(mix(WORK_LANES, (0, motion_ts_1.noise)(seed, 47)));
        for (let l = 0; l < lanes; l++) {
            const n = (m) => (0, motion_ts_1.noise)(seed, 500 + (i * exports.LANES + l) * 11 + m);
            // Let out in turn, lane by lane across the hoops: how long ago this one was, and how far
            // the turn had got by then.
            const order = more > 0 ? l * exports.HOOPS + i : l;
            const at = order * mix(STAGGER, n(7));
            const life = since - at;
            if (life <= 0)
                continue;
            const before = since > 0 ? Math.abs(sweep) * (at / since) : 0;
            const roll = hoopRoll;
            const tilt = hoopTilt;
            const flat = Math.sin(tilt), depth = Math.cos(tilt);
            const cr = Math.cos(roll), sr = Math.sin(roll);
            const r = ring + (l * LADDER * unit) / (lanes - 1) + mix([0, WIDEN], n(2)) * unit * life;
            // The orbit angle (0 = the top of the hoop) of the head: it starts where the turn was when
            // it was let out, a little behind, and goes its own share of the rest. Its tail trails it by
            // as far as it has gone, up to its arc; drawing back in shortens and thins it.
            const travel = (Math.abs(sweep) - before) * mix(FOLLOW, n(3)) + mix(DRIFT, n(4)) * life;
            const head = dir * (before + travel - START * n(5));
            const ret = 1 - clamp(k * 1.25, 0, 1);
            const length = Math.min(mix(ARC, n(6)), travel) * (1 - ret * ret * (3 - 2 * ret));
            if (length <= 0.02)
                continue;
            const size = mix(sizeFor(lanes), n(8)) * (1 - more) + mix(SIZE_MANY, n(8)) * more;
            const nearHead = clamp(Math.cos(head) * depth, 0, 1);
            let full = size * BRUSH * unit * (FAR + (1 - FAR) * nearHead) * smooth(life / GROW_S) * (1 - 0.72 * ret * ret);
            // A point of the ribbon is in front of the body on the near half of its hoop (depth above 0).
            const lamAt = (u) => head - dir * length * (1 - u);
            // Where along the ribbon (0 tail .. 1 head) to sample it: evenly, plus exactly where it
            // passes from one layer to the other (the hoop's sides, where its depth is 0) and a sliver
            // either side, so every ribbon on a hoop changes layer along the same line.
            const along = (lam) => 1 - (head - lam) / (dir * length);
            const sliver = SLIVER / length;
            let ss = uniformSamples;
            const lo = Math.min(head, head - dir * length), hi = Math.max(head, head - dir * length);
            for (let side = Math.ceil((lo - Math.PI / 2) / Math.PI); Math.PI / 2 + side * Math.PI < hi; side++) {
                const u = along(Math.PI / 2 + side * Math.PI);
                if (ss === uniformSamples)
                    ss = uniformSamples.slice();
                for (const d of [-sliver, 0, sliver])
                    if (u + d > 0 && u + d < 1)
                        ss.push(u + d);
            }
            if (ss !== uniformSamples)
                ss.sort((x, y) => x - y);
            // A sample exactly on a side belongs with the stretch after it.
            const near = ss.map((u) => Math.cos(lamAt(u) + dir * 1e-6) > 0);
            // Centre, half width, unit normal (on screen) at each sample, tail to head.
            const mid = [], halfs = [], norm = [], bend = [];
            for (const u of ss) {
                const lam = lamAt(u);
                // On the hoop before its roll: the ellipse's normal.
                const sn = Math.sin(lam), c = Math.cos(lam);
                const nx = sn * flat, ny = -c;
                const nl = Math.hypot(nx, ny) || 1;
                const ux = nx / nl, uy = ny / nl;
                const y = ny * flat;
                mid.push([cx + r * (sn * cr - y * sr), cy + r * (sn * sr + y * cr)]);
                norm.push([ux * cr - uy * sr, ux * sr + uy * cr]);
                halfs.push(0.5 + 0.5 * u);
                // How tightly the hoop curves here, as a radius: a ribbon wider than it would fold.
                bend.push((r * (c * c + flat * flat * sn * sn) ** 1.5) / flat);
            }
            const last = ss.length - 1;
            // Never wider than a third of its own length on screen.
            let onScreen = 0;
            for (let j = 1; j <= last; j++)
                onScreen += Math.hypot(mid[j][0] - mid[j - 1][0], mid[j][1] - mid[j - 1][1]);
            full = Math.min(full, 0.34 * onScreen);
            for (let j = 0; j <= last; j++)
                halfs[j] = Math.min(halfs[j] * (full / 2), 0.9 * bend[j]);
            const side = (j, sign) => [mid[j][0] + sign * norm[j][0] * halfs[j], mid[j][1] + sign * norm[j][1] * halfs[j]];
            // A half circle round an end, from one edge to the other through the point ahead of it (or behind).
            const cap = (j, ahead) => {
                const o = ahead ? mid[j - 1] : mid[j + 1];
                let tx = ahead ? mid[j][0] - o[0] : o[0] - mid[j][0], ty = ahead ? mid[j][1] - o[1] : o[1] - mid[j][1];
                const tl = Math.hypot(tx, ty) || 1;
                tx /= tl;
                ty /= tl;
                const [nx, ny] = norm[j], h = halfs[j], out = [];
                for (let c = 1; c < CAP; c++) {
                    const t = (Math.PI * c) / CAP;
                    // Ahead: from the + edge forward round to the - edge; behind: from the - edge back to the +.
                    const e = ahead ? Math.cos(t) : -Math.cos(t), g = ahead ? Math.sin(t) : -Math.sin(t);
                    out.push([mid[j][0] + (nx * e + tx * g) * h, mid[j][1] + (ny * e + ty * g) * h]);
                }
                return out;
            };
            // Runs of samples on one side, and at most a stretch long, each become a piece. Pieces overlap
            // by a sample where they meet, the one drawn first running on under the other, so no seam
            // shows: within a side the earlier piece runs on under the later; between sides the piece
            // behind the body (drawn before every piece in front) runs a sliver on under the piece in front.
            let from = 0;
            for (let j = 1; j <= last; j++) {
                const turns = j < last && near[j] !== near[from];
                if (j < last && !turns && j - from < STRETCH)
                    continue;
                const to = j;
                const behind = !near[from];
                const end = to < last && (!turns || behind) ? to + 1 : to;
                const start = from > 0 && behind && near[from - 1] ? from - 1 : from;
                const pts = [];
                for (let q = start; q <= end; q++)
                    pts.push(side(q, 1));
                if (end === last)
                    pts.push(...cap(last, true));
                for (let q = end; q >= start; q--)
                    pts.push(side(q, -1));
                if (start === 0)
                    pts.push(...cap(0, false));
                let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
                for (let q = 0; q < pts.length; q++) {
                    const px = pts[q][0], py = pts[q][1];
                    if (px < minX)
                        minX = px;
                    if (px > maxX)
                        maxX = px;
                    if (py < minY)
                        minY = py;
                    if (py > maxY)
                        maxY = py;
                }
                pieces.push({
                    d: needPath ? `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z` : '',
                    points: pts,
                    front: near[from],
                    box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
                    ribbon: i * exports.LANES + l,
                    along: [ss[from], ss[to]],
                    from: mid[from],
                    to: mid[to],
                });
                from = j;
            }
        }
    }
    return pieces;
}
// ---------------------------------------------------------------------------
// Marks
/** A mark starts to grow at this weight, just before the body is gone, so something is always on screen. */
const MARK_FROM = 0.45;
const grown = (weight) => smooth((clamp(weight, 0, 1) - MARK_FROM) / (1 - MARK_FROM));
/** The unit every mark is sized in: a share of the body's smaller side, within limits that read at any size. */
function markUnit(b) {
    return clamp(Math.min(b.maxX - b.minX, b.maxY - b.minY), 34, 78);
}
/**
 * The parts of a pose's marks at one moment, placed on the body. A mark's weight 0..1 is how far
 * the body has given way to it (see Pose): the mark grows in as the body goes, from the body's
 * centre.
 */
function markParts(b, marks, seed, time, still) {
    const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
    const ctx = { unit: markUnit(b), time: still ? 0 : time + (0, motion_ts_1.noise)(seed, 9) * 10, still };
    return marks.flatMap(({ mark, weight }) => {
        const g = grown(weight);
        if (!(g > 0))
            return [];
        return (0, marks_ts_1.markPartsOf)(mark.parts(ctx)).map((part) => ({ ...part, x: cx + part.x * g, y: cy + part.y * g, scale: part.scale * g }));
    });
}
/**
 * How much of its size the body keeps while it gives way to its marks: gone a little past half
 * way. Several marks that each weigh too little to show (three at a third each, when a change
 * between two is interrupted by a third) would leave nothing on screen: until one of them shows,
 * the body stays as small as it is when a mark first does.
 */
function bodyScale(marks) {
    const left = (weight) => 1 - smooth(clamp(weight, 0, 1) / 0.55);
    const scale = left(marks.reduce((sum, m) => sum + m.weight, 0));
    return marks.some((m) => grown(m.weight) > 0) ? scale : Math.max(scale, left(MARK_FROM));
}

})(__mods["effects.js"], __mods["effects.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plainLook = plainLook;
exports.eyeOutline = eyeOutline;
exports.outlinePath = outlinePath;
exports.eyePath = eyePath;
const validate_ts_1 = __req("validate.js");
/** Points per outline. */
const STEPS = 40;
/** The slit: as long as the happy arc is wide, this thick (both as shares of the eye's width), tipped this far. */
const SLIT = { length: 1.9, thick: 0.5, tip: 0.2 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** `count` points at even steps along a closed polyline, the first one at its first point. */
function resample(pts, count) {
    const n = pts.length;
    const at = [0];
    for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        at.push(at[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const total = at[n];
    const out = [];
    let i = 0;
    for (let k = 0; k < count; k++) {
        const s = (k / count) * total;
        while (i < n - 1 && at[i + 1] < s)
            i++;
        const a = pts[i], b = pts[(i + 1) % n];
        const u = at[i + 1] > at[i] ? (s - at[i]) / (at[i + 1] - at[i]) : 0;
        out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    }
    return out;
}
/** An arc of a circle as points, from angle `from` to `to` (radians, y down), ends included. */
function sweep(cx, cy, r, from, to, steps) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
        const a = from + ((to - from) * i) / steps;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
}
/** The pill: a stadium `w` wide and `h` tall about (cx, cy), from the top centre, clockwise. */
function pill(cx, cy, w, h) {
    const r = Math.min(w, h) / 2;
    const fx = w / 2 - r, fy = h / 2 - r;
    const q = Math.PI / 2;
    return [
        [cx, cy - h / 2],
        ...sweep(cx + fx, cy - fy, r, -q, 0, 6),
        ...sweep(cx + fx, cy + fy, r, 0, q, 6),
        ...sweep(cx - fx, cy + fy, r, q, 2 * q, 6),
        ...sweep(cx - fx, cy - fy, r, 2 * q, 3 * q, 6),
    ];
}
/** The happy arc as an outline: its stroke's two edges and round ends, from the top centre, clockwise. */
function arc(e) {
    const hw = e.w * validate_ts_1.HAPPY_ARC.halfWidth, base = e.y + e.h * validate_ts_1.HAPPY_ARC.base, peak = e.y - e.h * validate_ts_1.HAPPY_ARC.peak;
    const r = (e.w * validate_ts_1.HAPPY_ARC.stroke) / 2;
    // The centre line and its upward normal at s (0 = left end, 1 = right end).
    const at = (s) => {
        const m = 1 - s;
        const x = e.x + hw * (2 * s - 1), y = (m * m + s * s) * base + 2 * m * s * peak;
        const tx = 2 * hw, ty = 2 * (2 * s - 1) * (base - peak);
        const len = Math.hypot(tx, ty);
        return { p: [x, y], n: [ty / len, -tx / len] };
    };
    const edge = (from, to, side) => {
        const pts = [];
        for (let i = 0; i <= 8; i++) {
            const { p, n } = at(from + ((to - from) * i) / 8);
            pts.push([p[0] + n[0] * r * side, p[1] + n[1] * r * side]);
        }
        return pts;
    };
    const end = (s) => {
        const { p, n } = at(s);
        const up = Math.atan2(n[1], n[0]);
        // Round the end from the upper edge to the lower one, the long way round its tip.
        return s === 1 ? sweep(p[0], p[1], r, up, up + Math.PI, 8) : sweep(p[0], p[1], r, up + Math.PI, up + 2 * Math.PI, 8);
    };
    return [...edge(0.5, 1, 1), ...end(1), ...edge(1, 0, -1), ...end(0), ...edge(0, 0.5, 1)];
}
/** The slit: a thin capsule lying almost flat, both eyes tipped the same way; a blink thins it. */
function slit(e) {
    const length = e.w * SLIT.length, thick = e.w * SLIT.thick * clamp(e.open / e.h, 0.3, 1);
    const cos = Math.cos(SLIT.tip), sin = Math.sin(SLIT.tip);
    return pill(0, 0, length, thick).map(([x, y]) => [e.x + x * cos - y * sin, e.y + x * sin + y * cos]);
}
/** Whether a look is exactly the plain pill or exactly the happy arc: those are drawn as before. */
function plainLook(look) {
    if (look.arc >= 1)
        return 'arc';
    return look.arc <= 0 && look.slit <= 0 ? 'pill' : null;
}
/** The outline of one eye, closed, clockwise from the top: the pill, the arc and the slit mixed by the look. */
function eyeOutline(look, e) {
    const a = clamp(look.arc, 0, 1), s = clamp(look.slit, 0, 1 - a);
    const shapes = [[1 - a - s, pill(e.x, e.y + e.shift, e.w, e.open)], [a, arc(e)], [s, slit(e)]];
    const out = Array.from({ length: STEPS }, () => [0, 0]);
    for (const [weight, shape] of shapes) {
        if (weight <= 0)
            continue;
        resample(shape, STEPS).forEach(([x, y], i) => {
            out[i][0] += x * weight;
            out[i][1] += y * weight;
        });
    }
    return out;
}
const f = (n) => {
    const r = Math.round(n * 100) / 100;
    return (Object.is(r, -0) ? 0 : r).toString();
};
/** A smooth closed path through an outline: a quadratic per point, joined at the midpoints. Absolute M, Q and Z only. */
function outlinePath(pts) {
    const n = pts.length;
    const mid = (i) => {
        const a = pts[i % n], b = pts[(i + 1) % n];
        return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    const start = mid(n - 1);
    let d = `M${f(start[0])} ${f(start[1])}`;
    for (let i = 0; i < n; i++) {
        const m = mid(i);
        d += `Q${f(pts[i][0])} ${f(pts[i][1])} ${f(m[0])} ${f(m[1])}`;
    }
    return `${d}Z`;
}
/** The path of one eye for a look that is neither the plain pill nor the plain arc. */
function eyePath(look, e) {
    return outlinePath(eyeOutline(look, e));
}

})(__mods["eyes.js"], __mods["eyes.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runsOf = exports.RUN = void 0;
exports.runRange = runRange;
exports.contourLoops = contourLoops;
exports.contourOutlines = contourOutlines;
exports.simplifyLoop = simplifyLoop;
exports.simplifiedLoop = simplifiedLoop;
exports.loopsToPath = loopsToPath;
/** Cells per run of a row that a caller of contourLoops can rule out at once (see `runsOf`). */
exports.RUN = 8;
/** Runs in a row of cells of a field `nx` samples wide. */
const runsOf = (nx) => Math.ceil((nx - 1) / exports.RUN);
exports.runsOf = runsOf;
/**
 * Smallest and largest sample around each run of cells: over both rows of samples the run's cells
 * touch. A run whose values all lie on one side of a level has no crossing at that level.
 */
function runRange(values, nx, ny) {
    const runs = (0, exports.runsOf)(nx);
    const lo = new Float64Array(runs * ny), hi = new Float64Array(runs * ny);
    for (let j = 0; j < ny; j++) {
        for (let r = 0; r < runs; r++) {
            let a = Infinity, b = -Infinity;
            for (let k = j * nx + r * exports.RUN, end = j * nx + Math.min(nx - 1, (r + 1) * exports.RUN); k <= end; k++) {
                const v = values[k];
                if (v < a)
                    a = v;
                if (v > b)
                    b = v;
            }
            lo[j * runs + r] = a;
            hi[j * runs + r] = b;
        }
    }
    const min = new Float64Array(runs * Math.max(0, ny - 1)), max = new Float64Array(min.length);
    for (let k = 0; k < min.length; k++) {
        min[k] = Math.min(lo[k], lo[k + runs]);
        max[k] = Math.max(hi[k], hi[k + runs]);
    }
    return { min, max };
}
// Scratch for tracing, kept between calls: per cell edge its two links (-1: none) and whether a
// loop has passed it. Every call leaves them as it found them.
let linkA = new Int32Array(0), linkB = new Int32Array(0);
let passed = new Uint8Array(0);
let order = new Int32Array(256);
// The traced loops' points, x and y in turn, one loop after another, and where each loop ends.
let traced = new Float64Array(1024);
let ends = new Int32Array(16);
/**
 * Traces the loops where the field crosses `level` into `traced` and `ends`; returns how many.
 * A loop here may have fewer than three points.
 */
function trace(field, level, flat) {
    const { values, nx, ny, x0, y0, step } = field;
    // Edge keys: horizontal edge (i,j)-(i+1,j) = 2*(j*nx+i), vertical (i,j)-(i,j+1) = 2*(j*nx+i)+1.
    if (linkA.length < 2 * nx * ny) {
        linkA = new Int32Array(2 * nx * ny).fill(-1);
        linkB = new Int32Array(2 * nx * ny).fill(-1);
        passed = new Uint8Array(2 * nx * ny);
    }
    const a = linkA, b = linkB;
    // Linked edges in the order they were first linked; each has at most two links, one per cell.
    let count = 0;
    const join = (p, q) => {
        if (a[p] < 0) {
            if (count === order.length) {
                const grown = new Int32Array(2 * count);
                grown.set(order);
                order = grown;
            }
            order[count++] = p;
            a[p] = q;
        }
        else
            b[p] = q;
    };
    const link = (p, q) => { join(p, q); join(q, p); };
    const runs = (0, exports.runsOf)(nx);
    for (let j = 0; j < ny - 1; j++) {
        const row = j * nx;
        for (let r = 0; r < runs; r++) {
            if (flat && flat[j * runs + r])
                continue;
            let i = r * exports.RUN;
            const end = Math.min(nx - 1, i + exports.RUN);
            let tl = values[row + i] - level >= 0, bl = values[row + nx + i] - level >= 0;
            for (; i < end; i++) {
                const tr = values[row + i + 1] - level >= 0, br = values[row + nx + i + 1] - level >= 0;
                if (tl !== tr || tr !== br || br !== bl) {
                    const top = 2 * (row + i), bottom = 2 * (row + nx + i), left = top + 1, right = top + 3;
                    if (tl === br && tr === bl) {
                        const center = ((values[row + i] - level) + (values[row + i + 1] - level) + (values[row + nx + i + 1] - level) + (values[row + nx + i] - level)) / 4 >= 0;
                        // Diagonal corners: the center decides whether they connect through the cell.
                        if (tl === center) {
                            link(top, right);
                            link(bottom, left);
                        }
                        else {
                            link(left, top);
                            link(right, bottom);
                        }
                    }
                    else if (tl !== tr)
                        link(top, tr !== br ? right : br !== bl ? bottom : left);
                    else if (tr !== br)
                        link(right, br !== bl ? bottom : left);
                    else
                        link(bottom, left);
                }
                tl = tr;
                bl = br;
            }
        }
    }
    // Every linked edge is passed once, so its crossing is one point of one loop.
    if (traced.length < 2 * count)
        traced = new Float64Array(4 * count);
    const xy = traced;
    let n = 0, loops = 0;
    for (let k = 0; k < count; k++) {
        if (passed[order[k]])
            continue;
        let prev = -1, cur = order[k];
        while (!passed[cur]) {
            passed[cur] = 1;
            const idx = cur >> 1, i = idx % nx, j = (idx - i) / nx;
            const v = values[idx] - level;
            if (cur & 1) {
                const t = v / (v - (values[idx + nx] - level));
                xy[n++] = x0 + i * step;
                xy[n++] = y0 + (j + t) * step;
            }
            else {
                const t = v / (v - (values[idx + 1] - level));
                xy[n++] = x0 + (i + t) * step;
                xy[n++] = y0 + j * step;
            }
            // The first link that does not lead back.
            let next = a[cur];
            if (next === prev || passed[next]) {
                next = b[cur];
                if (next < 0 || next === prev || passed[next])
                    break;
            }
            prev = cur;
            cur = next;
        }
        if (loops === ends.length) {
            const grown = new Int32Array(2 * loops);
            grown.set(ends);
            ends = grown;
        }
        ends[loops++] = n;
    }
    for (let k = 0; k < count; k++) {
        a[order[k]] = b[order[k]] = -1;
        passed[order[k]] = 0;
    }
    return loops;
}
/** Points of `xy` (x and y in turn) from `start` to `end` as a loop; with `keep`, only the marked ones. */
function pointsOf(xy, start, end, keep) {
    const loop = [];
    for (let k = start; k < end; k += 2)
        if (!keep || keep[(k - start) >> 1])
            loop.push([xy[k], xy[k + 1]]);
    return loop;
}
/**
 * Closed loops where the field crosses `level` (inside = value ≥ level). `flat` marks runs of
 * cells (RUN per row, row-major) that are known not to cross it; their samples are not read.
 */
function contourLoops(field, level, flat) {
    const loops = [];
    for (let k = 0, n = trace(field, level, flat), start = 0; k < n; start = ends[k++]) {
        if (ends[k] - start >= 6)
            loops.push(pointsOf(traced, start, ends[k]));
    }
    return loops;
}
/** The loops of contourLoops, each simplified as by simplifyLoop, without those left with under three points. */
function contourOutlines(field, level, tolerance, flat) {
    const loops = [];
    for (let k = 0, n = trace(field, level, flat), start = 0; k < n; start = ends[k++]) {
        const points = (ends[k] - start) >> 1;
        if (points < 3)
            continue;
        if (points <= 8) {
            loops.push(pointsOf(traced, start, ends[k]));
            continue;
        }
        const keep = simplify(traced, start, points, tolerance);
        let kept = 0;
        for (let q = 0; q < points; q++)
            kept += keep[q];
        if (kept >= 3)
            loops.push(pointsOf(traced, start, ends[k], keep));
    }
    return loops;
}
/**
 * A comparison that plain products decide by more than this, relative, comes out the same through
 * Math.hypot or Math.atan2: both are accurate to many orders below it. Closer calls are left to
 * the function itself, so the decision is always the one it would have made. (Math.hypot is slow
 * and allocates, and nearly every call to it and to Math.atan2 here only feeds a comparison.)
 */
const CLEAR = 1e-9;
// Scratch for simplify: which points stay, and the chains still to split.
let kept = new Uint8Array(256);
let chains = new Int32Array(64);
/**
 * Ramer-Douglas-Peucker on a closed loop of `n` points at xy[start] (x and y in turn). Returns
 * which points stay, as flags that are valid until the next call.
 */
function simplify(xy, start, n, tolerance) {
    if (kept.length < n)
        kept = new Uint8Array(2 * n);
    const keep = kept.fill(0, 0, n);
    // Split at the point farthest from the first so the closed loop becomes two open chains: the
    // first point with the largest Math.hypot. A single clear winner by squares is that point.
    const x0 = xy[start], y0 = xy[start + 1];
    let far = 0, top = -1, next = -1;
    for (let k = 1; k < n; k++) {
        const dx = xy[start + 2 * k] - x0, dy = xy[start + 2 * k + 1] - y0, d = dx * dx + dy * dy;
        if (d > top) {
            next = top;
            top = d;
            far = k;
        }
        else if (d > next)
            next = d;
    }
    if (next >= top * (1 - CLEAR)) {
        let best = -1;
        far = 0;
        for (let k = 1; k < n; k++) {
            const d = Math.hypot(xy[start + 2 * k] - x0, xy[start + 2 * k + 1] - y0);
            if (d > best) {
                best = d;
                far = k;
            }
        }
    }
    keep[0] = keep[far] = 1;
    let open = 0;
    chains[open++] = 0;
    chains[open++] = far;
    chains[open++] = far;
    chains[open++] = n;
    while (open) {
        const e = chains[--open], s = chains[--open];
        // The first point between s and e that is farthest from the line through them (from s, if
        // they coincide), if that is over the tolerance. Each distance is a cross product over the
        // line's length (Math.hypot), so the largest product names the point, if it is clear of the
        // next largest and of the tolerance.
        const ax = xy[start + 2 * s], ay = xy[start + 2 * s + 1];
        const dx = xy[start + 2 * (e % n)] - ax, dy = xy[start + 2 * (e % n) + 1] - ay;
        let idx = -1, lead = -1, second = -1;
        for (let k = s + 1; k < e; k++) {
            const d = Math.abs(dx * (ay - xy[start + 2 * k + 1]) - dy * (ax - xy[start + 2 * k]));
            if (d > lead) {
                second = lead;
                lead = d;
                idx = k;
            }
            else if (d > second)
                second = d;
        }
        const bar = tolerance * Math.sqrt(dx * dx + dy * dy);
        if (lead <= bar * (1 - CLEAR) && bar > 0)
            idx = -1;
        else if (!(lead > bar * (1 + CLEAR) && second < lead * (1 - CLEAR))) {
            const len = Math.hypot(dx, dy);
            let max = tolerance;
            idx = -1;
            for (let k = s + 1; k < e; k++) {
                const px = xy[start + 2 * k], py = xy[start + 2 * k + 1];
                const d = len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dx * (ay - py) - dy * (ax - px)) / len;
                if (d > max) {
                    max = d;
                    idx = k;
                }
            }
        }
        if (idx >= 0) {
            keep[idx] = 1;
            if (open + 4 > chains.length) {
                const grown = new Int32Array(2 * chains.length);
                grown.set(chains);
                chains = grown;
            }
            chains[open++] = s;
            chains[open++] = idx;
            chains[open++] = idx;
            chains[open++] = e;
        }
    }
    return keep;
}
/** Ramer-Douglas-Peucker on a closed loop. */
function simplifyLoop(loop, tolerance) {
    if (loop.length <= 8)
        return loop;
    const xy = new Float64Array(2 * loop.length);
    for (let k = 0; k < loop.length; k++) {
        xy[2 * k] = loop[k][0];
        xy[2 * k + 1] = loop[k][1];
    }
    const keep = simplify(xy, 0, loop.length, tolerance);
    return loop.filter((_, k) => keep[k]);
}
/** simplifyLoop for a loop given as `n` points in `xy`, x and y in turn. */
function simplifiedLoop(xy, n, tolerance) {
    return n <= 8 ? pointsOf(xy, 0, 2 * n) : pointsOf(xy, 0, 2 * n, simplify(xy, 0, n, tolerance));
}
/** Path numbers are hundredths; vertices snap to even ones so edge midpoints land exactly on the grid. */
const UNIT = 100;
/** A grid value as a path number, as short as SVG allows: no leading zero, no `-0`. */
const write = (k) => {
    const a = Math.abs(k), whole = Math.floor(a / UNIT), frac = a % UNIT;
    const f = frac === 0 ? '' : frac % 10 === 0 ? `.${frac / 10}` : frac < 10 ? `.0${frac}` : `.${frac}`;
    return (k < 0 ? '-' : '') + (whole || !f ? whole : '') + f;
};
/** Path numbers are mostly small steps: the written form of each whole value within NEAR of 0 is kept. */
const NEAR = 4096;
const written = new Array(2 * NEAR + 1);
const num = (k) => { var _a; var _b; return (Number.isInteger(k) && k >= -NEAR && k <= NEAR ? ((_a = written[_b = k + NEAR]) !== null && _a !== void 0 ? _a : (written[_b] = write(k))) : write(k)); };
/** Turns sharper than this (radians) stay corners; gentler ones are drawn as curves. */
const CORNER = 0.6;
/**
 * A gentle turn between long edges is a corner of the outline too, not a facet of a traced curve:
 * it stays sharp once its curve would leave the traced loop by more than this (viewBox units).
 */
const SAG = 0.1;
const TAN_CORNER = Math.tan(CORNER);
// Scratch for loopsToPath, kept between calls.
let snapped = new Float64Array(512);
let corners = new Uint8Array(256);
/**
 * Compact closed path from loops (draw with fill-rule evenodd). Traced loops are polylines, so
 * gentle turns are drawn as quadratics between edge midpoints, which hides their facets at large
 * sizes; real corners stay sharp. Relative commands, smooth t segments and implicit repeats keep
 * the string short.
 */
function loopsToPath(loops) {
    let d = '', cmd = '', last = '';
    /** One command with a pair of numbers; a repeat of the last command goes without its letter. */
    const emit = (c, x, y) => {
        if (c !== cmd) {
            d += c;
            cmd = c;
            last = '';
        }
        for (let k = 0; k < 2; k++) {
            const t = num(k ? y : x);
            // A separator is only needed where the next number could be read as part of the last one.
            if (last && t[0] !== '-' && !(t[0] === '.' && last.includes('.')))
                d += ' ';
            d += t;
            last = t;
        }
    };
    for (const loop of loops) {
        const n = loop.length;
        if (snapped.length < 2 * n) {
            snapped = new Float64Array(4 * n);
            corners = new Uint8Array(2 * n);
        }
        // Vertices on the path grid (x and y in turn), and which of them are corners.
        const v = snapped, corner = corners;
        for (let k = 0; k < n; k++) {
            const p = loop[k], a = loop[(k + n - 1) % n], b = loop[(k + 1) % n];
            v[2 * k] = 2 * Math.round(p[0] * UNIT / 2);
            v[2 * k + 1] = 2 * Math.round(p[1] * UNIT / 2);
            const cross = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
            const dot = (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]);
            // Both tests below are decided from products where they are clear, and exactly as written otherwise.
            const turn = Math.abs(cross), steep = dot * TAN_CORNER;
            if (dot > 0 ? turn > steep * (1 + CLEAR) || (turn >= steep * (1 - CLEAR) && Math.abs(Math.atan2(cross, dot)) > CORNER) : Math.abs(Math.atan2(cross, dot)) > CORNER) {
                corner[k] = 1;
                continue;
            }
            // The curve passes a quarter of p's height over the chord a-b away from p.
            const chord = (4 * SAG) ** 2 * ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
            corner[k] = turn * turn > chord * (1 + CLEAR) || (turn * turn >= chord * (1 - CLEAR) && turn > 4 * SAG * Math.hypot(b[0] - a[0], b[1] - a[1])) ? 1 : 0;
        }
        // The path runs between the midpoints of the edges: from vertex k to the next one, (v[k] + v[k + 1]) / 2.
        let cx = (v[0] + v[2 * (1 % n)]) / 2, cy = (v[1] + v[2 * (1 % n) + 1]) / 2;
        emit('M', cx, cy);
        let smooth = false;
        for (let k = 1; k <= n; k++) {
            const at = 2 * (k % n), after = 2 * ((k + 1) % n);
            const px = v[at], py = v[at + 1];
            const mx = (px + v[after]) / 2, my = (py + v[after + 1]) / 2;
            if (corner[k % n]) {
                // A midpoint between two corners lies on their straight edge, so it is only kept to start a curve.
                emit('l', px - cx, py - cy);
                cx = px;
                cy = py;
                if (k < n && !corner[(k + 1) % n]) {
                    emit('l', mx - cx, my - cy);
                    cx = mx;
                    cy = my;
                }
                smooth = false;
            }
            else {
                // After a curve, the reflected control point is exactly this vertex (it mirrors the last one
                // across their shared midpoint), so t needs only the end point.
                if (smooth)
                    emit('t', mx - cx, my - cy);
                else {
                    emit('q', px - cx, py - cy);
                    emit('q', mx - cx, my - cy);
                }
                cx = mx;
                cy = my;
                smooth = true;
            }
        }
        d += 'Z';
        cmd = 'Z';
        last = '';
    }
    return d;
}

})(__mods["contour.js"], __mods["contour.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EdgeIndex = void 0;
exports.segDist2 = segDist2;
/** Margin on every bound that lets an edge be skipped, viewBox units. */
const SLACK = 1e-6;
/** Side of a bucket of the coarse edge grid, viewBox units. */
const CELL = 4;
/** Side, in samples, of the tiles a sample grid is cut into before each is halved down to samples. */
const TILE = 16;
function segDist2(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len = dx * dx + dy * dy;
    let t = len > 0 ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ax + t * dx - px, ey = ay + t * dy - py;
    return ex * ex + ey * ey;
}
// Scratch for walking a grid, shared by every index and kept between walks.
/** Per edge: the last `collect` that listed it, so an edge in several buckets is listed once. */
let stamp = new Int32Array(0);
let tags = 0;
/** Candidate lists of the tile in hand, one after another (see `narrow`). */
let lists = new Int32Array(0);
/** Per candidate of the last `survey`: squared distance from its point and the vector to the nearest point. */
let d2 = new Float64Array(0), vx = new Float64Array(0), vy = new Float64Array(0);
/**
 * Edges bucketed on a coarse grid, for nearest-edge queries that only visit edges that can matter.
 * The grid is dense and CELL units to a bucket: made for outlines in the 0..100 viewBox.
 */
class EdgeIndex {
    constructor(polys, b) {
        /** The last survey's vector to the nearest point of all. */
        this.bx = 0;
        this.by = 0;
        // The grid being walked.
        this.x0 = 0;
        this.y0 = 0;
        this.step = 0;
        this.nx = 0;
        let count = 0;
        for (const poly of polys)
            count += poly.length;
        this.count = count;
        const e = this.e = new Float64Array(5 * count);
        this.ox = b.minX - 4;
        this.oy = b.minY - 4;
        const span = this.span = Math.ceil((Math.max(b.maxX - b.minX, b.maxY - b.minY) + 8) / CELL) + 1;
        // Counting sort of the edges into every bucket they pass through: count, then place.
        const start = this.start = new Int32Array(span * span + 1);
        let items = this.items = new Int32Array(0), next = start;
        for (const place of [false, true]) {
            if (place) {
                for (let q = 0; q < span * span; q++)
                    start[q + 1] += start[q];
                items = this.items = new Int32Array(start[span * span]);
                next = start.slice(0, span * span);
            }
            let k = 0;
            for (const poly of polys) {
                for (let i = 0, j = poly.length - 1; i < poly.length; j = i++, k += 5) {
                    const ax = poly[j][0], ay = poly[j][1], bx = poly[i][0], by = poly[i][1];
                    const dx = bx - ax, dy = by - ay;
                    e[k] = ax;
                    e[k + 1] = ay;
                    e[k + 2] = dx;
                    e[k + 3] = dy;
                    e[k + 4] = dx * dx + dy * dy;
                    const cy0 = this.cy(Math.min(ay, by)), cy1 = this.cy(Math.max(ay, by));
                    for (let cy = cy0; cy <= cy1; cy++) {
                        // The stretch of the edge inside this row of buckets, a little generously, so a long
                        // slanted edge is not listed in every bucket of its box. The outermost rows also hold
                        // whatever lies beyond them, so there the whole edge counts.
                        let x0 = Math.min(ax, bx), x1 = Math.max(ax, bx);
                        if (cy0 < cy1 && cy > 0 && cy < span - 1) {
                            const t0 = Math.min(1, Math.max(0, (this.oy + cy * CELL - SLACK - ay) / dy));
                            const t1 = Math.min(1, Math.max(0, (this.oy + (cy + 1) * CELL + SLACK - ay) / dy));
                            x0 = Math.min(ax + t0 * dx, ax + t1 * dx) - SLACK;
                            x1 = Math.max(ax + t0 * dx, ax + t1 * dx) + SLACK;
                        }
                        for (let cx = this.cx(x0), end = this.cx(x1); cx <= end; cx++) {
                            if (place)
                                items[next[cy * span + cx]++] = k;
                            else
                                start[cy * span + cx + 1]++;
                        }
                    }
                }
            }
        }
    }
    /** Makes the shared scratch large enough for a walk over this index's edges. */
    ready() {
        if (stamp.length >= this.count)
            return;
        stamp = new Int32Array(2 * this.count);
        // A tile's own list, then one shorter list per halving on the way down to a sample.
        lists = new Int32Array((2 + Math.ceil(Math.log2(TILE))) * stamp.length);
        d2 = new Float64Array(stamp.length);
        vx = new Float64Array(stamp.length);
        vy = new Float64Array(stamp.length);
    }
    cx(x) { return Math.max(0, Math.min(this.span - 1, Math.floor((x - this.ox) / CELL))); }
    cy(y) { return Math.max(0, Math.min(this.span - 1, Math.floor((y - this.oy) / CELL))); }
    /** Distance to the nearest edge, searching rings of buckets outward until no closer edge can exist. */
    distance(x, y) {
        const { e, items, start, span } = this;
        const bx = this.cx(x), by = this.cy(y);
        let best = Infinity;
        for (let r = 0; r < span; r++) {
            for (let cy = by - r; cy <= by + r; cy++) {
                if (cy < 0 || cy >= span)
                    continue;
                const edgeRow = cy === by - r || cy === by + r;
                for (let cx = bx - r; cx <= bx + r; cx += edgeRow ? 1 : 2 * r || 1) {
                    if (cx < 0 || cx >= span)
                        continue;
                    const b = cy * span + cx;
                    for (let q = start[b], end = start[b + 1]; q < end; q++) {
                        // segDist2, written out here and in `nearest` and `survey`: all three must stay the same.
                        const k = items[q];
                        const ax = e[k], ay = e[k + 1], dx = e[k + 2], dy = e[k + 3], len = e[k + 4];
                        let t = len > 0 ? ((x - ax) * dx + (y - ay) * dy) / len : 0;
                        t = t < 0 ? 0 : t > 1 ? 1 : t;
                        const ex = ax + t * dx - x, ey = ay + t * dy - y;
                        const d = ex * ex + ey * ey;
                        if (d < best)
                            best = d;
                    }
                }
            }
            // Every edge not seen yet lies in a bucket more than r cells away (best is squared).
            const reach = r * CELL - SLACK;
            if (reach > 0 && best <= reach * reach)
                break;
        }
        return Math.sqrt(best);
    }
    /** Distance to the nearest edge at every sample of a grid, row-major. */
    distances(g) {
        const out = new Float64Array(g.nx * g.ny);
        this.ready();
        this.x0 = g.x0;
        this.y0 = g.y0;
        this.step = g.step;
        this.nx = g.nx;
        for (let j0 = 0; j0 < g.ny; j0 += TILE) {
            for (let i0 = 0; i0 < g.nx; i0 += TILE) {
                const i1 = Math.min(g.nx, i0 + TILE) - 1, j1 = Math.min(g.ny, j0 + TILE) - 1;
                const im = (i0 + i1) >> 1, jm = (j0 + j1) >> 1;
                const x = g.x0 + im * g.step, y = g.y0 + jm * g.step;
                this.fill(out, i0, i1, j0, j1, 0, this.collect(x, y, this.distance(x, y) + 2 * radiusOf(g.step, i0, i1, j0, j1) + SLACK));
            }
        }
        return out;
    }
    /**
     * The largest distance to the nearest edge over the grid's samples that are inside the fill
     * (`insideRow` of each sample's row), or 0 if none is. Same as the largest inside value of
     * `distances`, but most of the grid is ruled out without being measured.
     */
    widest(g, rows) {
        this.ready();
        this.x0 = g.x0;
        this.y0 = g.y0;
        this.step = g.step;
        this.nx = g.nx;
        const tiles = [];
        for (let j0 = 0; j0 < g.ny; j0 += TILE) {
            for (let i0 = 0; i0 < g.nx; i0 += TILE)
                tiles.push(i0, Math.min(g.nx, i0 + TILE) - 1, j0, Math.min(g.ny, j0 + TILE) - 1);
        }
        // Start from the best middle sample of a tile, so most tiles are ruled out before they are opened.
        const middles = new Float64Array(tiles.length / 4);
        let best = 0;
        for (let k = 0; k < tiles.length; k += 4) {
            const x = g.x0 + ((tiles[k] + tiles[k + 1]) >> 1) * g.step, y = g.y0 + ((tiles[k + 2] + tiles[k + 3]) >> 1) * g.step;
            const d = middles[k / 4] = this.distance(x, y);
            if (d > best && rows.insideRowAt(x, y))
                best = d;
        }
        for (let k = 0; k < tiles.length; k += 4) {
            const i0 = tiles[k], i1 = tiles[k + 1], j0 = tiles[k + 2], j1 = tiles[k + 3];
            const x = g.x0 + ((i0 + i1) >> 1) * g.step, y = g.y0 + ((j0 + j1) >> 1) * g.step;
            const d = middles[k / 4], radius = radiusOf(g.step, i0, i1, j0, j1);
            // No sample of the tile is farther from the outline than its middle plus its radius.
            if (d + radius + SLACK < best)
                continue;
            // If the outline does not reach into the tile, it is inside or outside as a whole.
            const whole = d > radius + SLACK;
            if (whole && !rows.insideRowAt(x, y))
                continue;
            best = this.peak(rows, best, whole, i0, i1, j0, j1, 0, this.collect(x, y, d + 2 * radius + SLACK));
        }
        return best;
    }
    /** Lists every edge with a point in the square of `reach` around (x, y) at the start of `lists`. */
    collect(x, y, reach) {
        const { items, start, span } = this;
        // Stamps are 32-bit: start over long before the count of collections could wrap.
        if (tags >= 0x7fffff00) {
            stamp.fill(0);
            tags = 0;
        }
        const tag = ++tags;
        let n = 0;
        const cx1 = this.cx(x + reach), cy1 = this.cy(y + reach);
        for (let cy = this.cy(y - reach); cy <= cy1; cy++) {
            for (let cx = this.cx(x - reach); cx <= cx1; cx++) {
                const b = cy * span + cx;
                for (let q = start[b], end = start[b + 1]; q < end; q++) {
                    const k = items[q];
                    if (stamp[k / 5] === tag)
                        continue;
                    stamp[k / 5] = tag;
                    lists[n++] = k;
                }
            }
        }
        return n;
    }
    /** Squared distance from (x, y) to the nearest of the edges `lists[lo..hi)`. */
    nearest(lo, hi, x, y) {
        const e = this.e;
        let best = Infinity;
        for (let q = lo; q < hi; q++) {
            const k = lists[q];
            const ax = e[k], ay = e[k + 1], dx = e[k + 2], dy = e[k + 3], len = e[k + 4];
            let t = len > 0 ? ((x - ax) * dx + (y - ay) * dy) / len : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const ex = ax + t * dx - x, ey = ay + t * dy - y;
            const d = ex * ex + ey * ey;
            if (d < best)
                best = d;
        }
        return best;
    }
    /** `nearest`, keeping for `narrow` each edge's squared distance and the vector to its nearest point. */
    survey(lo, hi, x, y) {
        const e = this.e;
        let best = Infinity;
        for (let q = lo; q < hi; q++) {
            const k = lists[q];
            const ax = e[k], ay = e[k + 1], dx = e[k + 2], dy = e[k + 3], len = e[k + 4];
            let t = len > 0 ? ((x - ax) * dx + (y - ay) * dy) / len : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const ex = ax + t * dx - x, ey = ay + t * dy - y;
            const d = ex * ex + ey * ey;
            d2[q - lo] = d;
            vx[q - lo] = ex;
            vy[q - lo] = ey;
            if (d < best) {
                best = d;
                this.bx = ex;
                this.by = ey;
            }
        }
        return best;
    }
    /**
     * After a survey of `lists[lo..hi)` from a point at distance `d` from the nearest edge: lists,
     * from `hi` on, the edges that can be nearest to some point within `radius` of it. Returns the
     * end of that list.
     *
     * An edge nearest to such a point p is no farther from p than the surveyed point's nearest point
     * n is. With u and w the unit directions from n and from the edge's nearest point to the
     * surveyed point m, and v = p - m, that gives D + w·v ≤ |p - n| ≤ d + u·v + |v|² / 2d. So the
     * edge's distance D from m exceeds d by at most |u - w| r + r² / 2d, and never by more than 2r.
     */
    narrow(lo, hi, d, radius) {
        const ball = d + 2 * radius + SLACK;
        const bend = d > 0 ? (radius * radius) / (2 * d) : Infinity;
        const ux = d > 0 ? this.bx / d : 0, uy = d > 0 ? this.by / d : 0;
        let end = hi;
        for (let q = lo; q < hi; q++) {
            const far2 = d2[q - lo];
            if (far2 > ball * ball)
                continue;
            if (bend < 2 * radius) {
                const far = Math.sqrt(far2);
                const wx = vx[q - lo] / far - ux, wy = vy[q - lo] / far - uy;
                if (far - d > Math.sqrt(wx * wx + wy * wy) * radius + bend + SLACK)
                    continue;
            }
            lists[end++] = lists[q];
        }
        return end;
    }
    /**
     * Measures the samples i0..i1 × j0..j1 into `out`. `lists[lo..hi)` holds every edge that is
     * nearest to some point of the block. The block's middle sample is measured against all of
     * them; that rules most of them out for the rest of the block, and each quarter goes on with
     * the shorter list.
     */
    fill(out, i0, i1, j0, j1, lo, hi) {
        const { x0, y0, step, nx } = this;
        if ((i1 - i0 < 2 && j1 - j0 < 2) || hi - lo < 2) {
            for (let j = j0; j <= j1; j++) {
                for (let i = i0; i <= i1; i++)
                    out[j * nx + i] = Math.sqrt(this.nearest(lo, hi, x0 + i * step, y0 + j * step));
            }
            return;
        }
        const im = (i0 + i1) >> 1, jm = (j0 + j1) >> 1;
        const d = out[jm * nx + im] = Math.sqrt(this.survey(lo, hi, x0 + im * step, y0 + jm * step));
        const end = this.narrow(lo, hi, d, radiusOf(step, i0, i1, j0, j1));
        this.fill(out, i0, im, j0, jm, hi, end);
        if (im < i1)
            this.fill(out, im + 1, i1, j0, jm, hi, end);
        if (jm < j1) {
            this.fill(out, i0, im, jm + 1, j1, hi, end);
            if (im < i1)
                this.fill(out, im + 1, i1, jm + 1, j1, hi, end);
        }
    }
    /**
     * `fill` for `widest`: returns the larger of `best` and the largest distance of an inside sample
     * of the block, skipping blocks that cannot hold one. `whole`: the block is known to be inside.
     */
    peak(rows, best, whole, i0, i1, j0, j1, lo, hi) {
        const { x0, y0, step } = this;
        if ((i1 - i0 < 2 && j1 - j0 < 2) || hi - lo < 2) {
            for (let j = j0; j <= j1; j++) {
                for (let i = i0; i <= i1; i++) {
                    const x = x0 + i * step, y = y0 + j * step;
                    const d = Math.sqrt(this.nearest(lo, hi, x, y));
                    if (d > best && (whole || rows.insideRowAt(x, y)))
                        best = d;
                }
            }
            return best;
        }
        const im = (i0 + i1) >> 1, jm = (j0 + j1) >> 1;
        const x = x0 + im * step, y = y0 + jm * step;
        const d = Math.sqrt(this.survey(lo, hi, x, y)), radius = radiusOf(step, i0, i1, j0, j1);
        // The same two ways out as for a tile (see widest).
        if (d + radius + SLACK < best)
            return best;
        if (!whole && d > radius + SLACK) {
            if (!rows.insideRowAt(x, y))
                return best;
            whole = true;
        }
        if (d > best && (whole || rows.insideRowAt(x, y)))
            best = d;
        const end = this.narrow(lo, hi, d, radius);
        best = this.peak(rows, best, whole, i0, im, j0, jm, hi, end);
        if (im < i1)
            best = this.peak(rows, best, whole, im + 1, i1, j0, jm, hi, end);
        if (jm < j1) {
            best = this.peak(rows, best, whole, i0, im, jm + 1, j1, hi, end);
            if (im < i1)
                best = this.peak(rows, best, whole, im + 1, i1, jm + 1, j1, hi, end);
        }
        return best;
    }
}
exports.EdgeIndex = EdgeIndex;
/** How far the samples i0..i1 × j0..j1 reach from the middle one, (i0 + i1) >> 1 and (j0 + j1) >> 1. */
function radiusOf(step, i0, i1, j0, j1) {
    const im = (i0 + i1) >> 1, jm = (j0 + j1) >> 1;
    return step * Math.hypot(Math.max(im - i0, i1 - im), Math.max(jm - j0, j1 - jm));
}

})(__mods["distance.js"], __mods["distance.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FACE_ROOM_TARGET = exports.EYE_BOOST_PAD = exports.EYE_BOOST = exports.MAX_PART_DEPTH = void 0;
exports.edgeDistance = edgeDistance;
exports.insideDistance = insideDistance;
exports.erosionAt = erosionAt;
exports.insetAt = insetAt;
exports.surfaceZ = surfaceZ;
exports.partDepth = partDepth;
exports.revolveAxis = revolveAxis;
exports.buildVolume = buildVolume;
exports.boostedEyeScale = boostedEyeScale;
exports.faceRoom = faceRoom;
/**
 * Implied volume for a flat silhouette.
 *
 * The definition stays a 2D path. Here every filled subpath becomes a "part"
 * with a front-surface height field h(x, y) (the back mirrors it about z = 0):
 *
 * - inflate: a rounded slab. Height follows an elliptical edge fillet of the
 *   distance to the outline, so sides curve and the face is flat.
 * - revolve-y: a solid of revolution about the part's vertical center line
 *   (mug body, pot, bulb), taken from exact scanline widths.
 * - revolve-x: a solid of revolution about a horizontal axis shared by the
 *   whole body (barbell: bar → cylinder, plates → discs).
 *
 * From the height field the part is cut, once, into two stacks of plain
 * cross-section paths: z-slices (planes facing the viewer, level sets of h)
 * and x-slices (planes facing sideways, column profiles of h). Rendered in a
 * single flat color, the union of a stack is the silhouette of the solid;
 * the renderer shows whichever stack faces the viewer more, so no plane is
 * ever seen edge-on. Everything here is pure and cached by the renderer.
 */
const contour_ts_1 = __req("contour.js");
const distance_ts_1 = __req("distance.js");
const path_ts_1 = __req("path.js");
const validate_ts_1 = __req("validate.js");
/** Largest depth an inflated part may take, viewBox units. */
exports.MAX_PART_DEPTH = 30;
/** Drawn eyes are up to this much larger than the contract's 4 × 11 pill when the body has room. */
exports.EYE_BOOST = 1.45;
/**
 * Gap every drawn eye shape (pill and happy arc) keeps from the outline at rest
 * before the renderer enlarges it, viewBox units. Below this the eyes stay at
 * the definition's own scale.
 */
exports.EYE_BOOST_PAD = 3;
/**
 * Design target for generated avatars: the enlarged eyes keep this much
 * clearance at rest, which also leaves full gaze travel with EYE_CLEARANCE.
 * Advisory (validate.sh --strict); v1 imports below it still render.
 */
exports.FACE_ROOM_TARGET = 4.5;
const MAX_X_SLICES = 40;
/**
 * Thin regions get refinement slices (see thinBoxes): where no inscribed circle
 * within THIN_REACH units has a radius of THIN or more. A thin, deep protrusion
 * seen at an angle shifts more between neighboring slices than it is wide, so
 * without them it fans out into separate copies.
 */
const THIN = 4;
const THIN_REACH = 5;
/** How far a refinement box reaches past its thin region into the body, units. */
const THIN_MARGIN = 2;
/** Depth spacing of refinement slices, units. */
const FINE_Z = 0.6;
/** Distance from a point to the nearest edge of the polygons. */
function edgeDistance(polys, x, y) {
    let best = Infinity;
    for (const poly of polys) {
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const d2 = (0, distance_ts_1.segDist2)(x, y, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
            if (d2 < best)
                best = d2;
        }
    }
    return Math.sqrt(best);
}
/** Inward distance to the outline, or 0 outside the fill. */
function insideDistance(polys, x, y) {
    return (0, path_ts_1.isInside)(polys, x, y) ? edgeDistance(polys, x, y) : 0;
}
/** Outline erosion of an inflated part at depth z (elliptical fillet). */
function erosionAt(part, z) {
    const half = part.depth / 2;
    if (part.rz <= 0)
        return 0;
    const u = (Math.abs(z) - (half - part.rz)) / part.rz;
    if (u <= 0)
        return 0;
    return part.rxy * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, u) ** 2)));
}
/** How far inside the outline an inflated part's surface reaches `level` (inverse of surfaceZ). */
function insetAt(part, level) {
    const half = part.depth / 2;
    if (part.rxy <= 0 || part.rz <= 0 || level <= half - part.rz)
        return 0;
    if (level >= half)
        return part.rxy;
    const s = (level - (half - part.rz)) / part.rz;
    return part.rxy * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
/** Front surface depth of an inflated part at a point `dist` units inside the outline. */
function surfaceZ(part, dist) {
    const half = part.depth / 2;
    if (part.rxy <= 0 || dist >= part.rxy)
        return half;
    const k = 1 - Math.max(0, dist) / part.rxy;
    return half - part.rz + Math.sqrt(Math.max(0, 1 - k * k)) * part.rz;
}
/**
 * Depth heuristic for inflated parts: as deep as the part is thick, but tall
 * slender parts get up to 2.4x their thickness so they read as discs.
 */
function partDepth(thickness, b, volume) {
    const long = Math.max(b.maxX - b.minX, b.maxY - b.minY);
    const raw = 0.8 * Math.max(thickness, Math.min(0.4 * long, 2.4 * thickness));
    return Math.min(exports.MAX_PART_DEPTH, Math.max(3, raw)) * volume;
}
/** Sorted crossings of the line (y = s if `rows`, else x = s) with the polygons. */
function crossings(polys, rows, s) {
    const out = [];
    const a = rows ? 1 : 0, b = rows ? 0 : 1;
    for (const poly of polys) {
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const p = poly[j], q = poly[i];
            if ((p[a] <= s && q[a] > s) || (q[a] <= s && p[a] > s))
                out.push(p[b] + ((s - p[a]) * (q[b] - p[b])) / (q[a] - p[a]));
        }
    }
    return out.sort((m, n) => m - n);
}
/**
 * Half-widths about `center` along rows (or columns) if every line crosses the
 * part as one interval centered on it; otherwise null (not a solid of revolution).
 */
function revolveProfile(polys, rows, lo, hi, center) {
    const step = 0.2;
    const n = Math.max(2, Math.ceil((hi - lo) / step) + 1);
    const r = new Float64Array(n);
    let span = 0;
    const mids = [];
    for (let k = 0; k < n; k++) {
        const s = Math.min(hi - 0.01, Math.max(lo + 0.01, lo + k * step));
        const xs = crossings(polys, rows, s);
        if (xs.length === 0)
            continue;
        if (xs.length !== 2)
            return null;
        r[k] = (xs[1] - xs[0]) / 2;
        span = Math.max(span, xs[1] - xs[0]);
        mids.push((xs[0] + xs[1]) / 2);
    }
    const tol = Math.max(0.8, 0.04 * span);
    if (!mids.length || mids.some((m) => Math.abs(m - center) > tol))
        return null;
    return { start: lo, step, r };
}
function radiusAt(p, s) {
    const t = (s - p.start) / p.step;
    if (t < 0 || t > p.r.length - 1)
        return 0;
    const k = Math.min(p.r.length - 2, Math.floor(t));
    return p.r[k] + (p.r[k + 1] - p.r[k]) * (t - k);
}
/** Front surface height at a point inside the part, `sd` from its outline (used by inflated parts only). */
function surfaceHeight(s, x, y, sd) {
    if (s.kind === 'inflate')
        return surfaceZ(s.fillet, sd);
    const p = s.profile;
    return s.kind === 'revolve-x'
        ? s.v * Math.sqrt(Math.max(0, radiusAt(p, x) ** 2 - (y - s.axis) ** 2))
        : s.v * Math.sqrt(Math.max(0, radiusAt(p, y) ** 2 - (x - s.axis) ** 2));
}
/**
 * Horizontal axis of revolution, if the body looks like a turned object seen
 * from the side: at least two parts, wider than tall, mirror-symmetric about
 * y = axis and with every part centered on it.
 */
function revolveAxis(body) {
    const b = body.bounds;
    const outlines = body.subpaths.filter((s) => !s.hole);
    if (outlines.length < 2 || b.maxX - b.minX < 1.1 * (b.maxY - b.minY))
        return null;
    const axis = (b.minY + b.maxY) / 2;
    for (const o of outlines) {
        const ob = (0, path_ts_1.bounds)(o.polys);
        if (Math.abs((ob.minY + ob.maxY) / 2 - axis) > 1.5)
            return null;
    }
    let filled = 0, off = 0;
    const xs = [];
    for (let x = b.minX + 0.5; x < b.maxX; x += 1)
        xs.push(x);
    const top = new Uint8Array(xs.length), bottom = new Uint8Array(xs.length);
    const index = (0, path_ts_1.edgeBands)(body.polys);
    for (let y = b.minY + 0.5; y < axis; y += 1) {
        index.insideRow(y, xs, top);
        index.insideRow(2 * axis - y, xs, bottom);
        for (let k = 0; k < xs.length; k++) {
            if (top[k] || bottom[k])
                filled++;
            if (top[k] !== bottom[k])
                off++;
        }
    }
    return filled > 0 && off / filled < 0.02 ? axis : null;
}
/** A part's sample grid with its signed distances, before any height is known. */
function sampleGrid(polys, b, step, index) {
    const pad = 1;
    const x0 = b.minX - pad, y0 = b.minY - pad;
    const nx = Math.ceil((b.maxX - b.minX + 2 * pad) / step) + 1;
    const ny = Math.ceil((b.maxY - b.minY + 2 * pad) / step) + 1;
    const sd = index.distances({ x0, y0, step, nx, ny }), inside = new Uint8Array(nx * ny);
    const xs = Array.from({ length: nx }, (_, i) => x0 + i * step);
    const row = new Uint8Array(nx);
    const rows = (0, path_ts_1.edgeBands)(polys);
    for (let j = 0; j < ny; j++) {
        rows.insideRow(y0 + j * step, xs, row);
        inside.set(row, j * nx);
        for (let i = 0; i < nx; i++)
            if (!row[i])
                sd[j * nx + i] = -sd[j * nx + i];
    }
    return { x0, y0, step, nx, ny, sd, h: new Float64Array(nx * ny), inside };
}
/** Twice the largest inward distance over the samples of a grid like sampleGrid's, at `step`. */
function gridThickness(polys, b, step, index) {
    const pad = 1;
    const nx = Math.ceil((b.maxX - b.minX + 2 * pad) / step) + 1;
    const ny = Math.ceil((b.maxY - b.minY + 2 * pad) / step) + 1;
    return 2 * index.widest({ x0: b.minX - pad, y0: b.minY - pad, step, nx, ny }, (0, path_ts_1.edgeBands)(polys));
}
/** Fill in the grid's heights: the surface at every sample inside the outline, 0 outside. */
function sampleHeights(g, surface) {
    for (let j = 0; j < g.ny; j++) {
        const y = g.y0 + j * g.step;
        for (let i = 0; i < g.nx; i++) {
            const k = j * g.nx + i;
            if (g.inside[k])
                g.h[k] = surfaceHeight(surface, g.x0 + i * g.step, y, g.sd[k]);
        }
    }
}
function loopBox(loops) {
    const b = (0, path_ts_1.bounds)(loops);
    return { x: b.minX, y: b.minY, w: b.maxX - b.minX, h: b.maxY - b.minY };
}
/**
 * Cross-sections of an inflated part. Height grows with distance from the outline, so a level is
 * reached at a fixed inset: the field is the signed distance less that inset, which is the
 * distance grid itself contoured at the inset.
 */
function insetCuts(g, fillet) {
    const whole = { values: g.sd, nx: g.nx, ny: g.ny, x0: g.x0, y0: g.y0, step: g.step };
    const range = (0, contour_ts_1.runRange)(g.sd, g.nx, g.ny);
    const flat = new Uint8Array(range.min.length);
    return (level, box) => {
        const drop = insetAt(fillet, level);
        if (!box) {
            // Subtracting keeps order, so a run whose extremes are on one side of the inset is all on it.
            for (let k = 0; k < flat.length; k++)
                flat[k] = range.min[k] - drop >= 0 || range.max[k] - drop < 0 ? 1 : 0;
            return (0, contour_ts_1.contourOutlines)(whole, drop, 0.04, flat);
        }
        // A box is contoured on its own samples plus one ring outside it, where the clip is negative.
        const i0 = Math.max(0, box.i0 - 1), i1 = Math.min(g.nx - 1, box.i1 + 1);
        const j0 = Math.max(0, box.j0 - 1), j1 = Math.min(g.ny - 1, box.j1 + 1);
        const nx = i1 - i0 + 1, ny = j1 - j0 + 1;
        const values = new Float64Array(nx * ny);
        for (let j = 0; j < ny; j++) {
            for (let i = 0; i < nx; i++) {
                const sd = g.sd[(j + j0) * g.nx + i + i0];
                const v = Math.min(sd - drop, sd);
                values[j * nx + i] = Math.min(v, g.step * Math.min(i + i0 - box.i0, box.i1 - i - i0, j + j0 - box.j0, box.j1 - j - j0));
            }
        }
        return (0, contour_ts_1.contourOutlines)({ values, nx, ny, x0: g.x0 + i0 * g.step, y0: g.y0 + j0 * g.step, step: g.step }, 0, 0.04);
    };
}
/**
 * Cross-sections of a revolved part. With r the radius at a sample and t its offset from the
 * axis, height ≥ level where t² ≤ r² - (level / v)²: that difference over twice the radius is
 * about a distance, and it is the field.
 */
function revolveCuts(g, surface) {
    const { nx, ny } = g;
    const { v, axis } = surface, p = surface.profile, alongX = surface.kind === 'revolve-x';
    // The field is (base - (level / v)²) / over: only the middle term changes with the level.
    const base = new Float64Array(nx * ny), over = new Float64Array(nx * ny);
    for (let j = 0; j < ny; j++) {
        const y = g.y0 + j * g.step;
        for (let i = 0; i < nx; i++) {
            const x = g.x0 + i * g.step;
            const r = radiusAt(p, alongX ? x : y), t = alongX ? y - axis : x - axis;
            base[j * nx + i] = r * r - t * t;
            over[j * nx + i] = 2 * Math.max(r, 0.5);
        }
    }
    const values = new Float64Array(nx * ny);
    const field = { values, nx, ny, x0: g.x0, y0: g.y0, step: g.step };
    const rise = (0, contour_ts_1.runRange)(base, nx, ny), edge = (0, contour_ts_1.runRange)(g.sd, nx, ny);
    const runs = (0, contour_ts_1.runsOf)(nx);
    const flat = new Uint8Array(rise.min.length);
    return (level) => {
        const drop = (level / Math.max(v, 1e-6)) ** 2;
        for (let k = 0; k < flat.length; k++) {
            // Subtracting keeps order and `over` is positive, so the extremes of a run tell its sign.
            const out = rise.max[k] - drop < 0 || edge.max[k] < 0, within = rise.min[k] - drop >= 0 && edge.min[k] >= 0;
            flat[k] = out || within ? 1 : 0;
            if (flat[k])
                continue;
            // Only runs the contour may cross are read, so only they are filled in.
            const r = k % runs, j = (k - r) / runs;
            for (let q = j * nx + r * contour_ts_1.RUN, end = j * nx + Math.min(nx - 1, (r + 1) * contour_ts_1.RUN); q <= end; q++) {
                values[q] = Math.min((base[q] - drop) / over[q], g.sd[q]);
                values[q + nx] = Math.min((base[q + nx] - drop) / over[q + nx], g.sd[q + nx]);
            }
        }
        return (0, contour_ts_1.contourOutlines)(field, 0, 0.04, flat);
    };
}
/**
 * Boxes around the thin parts of a part's outline, grown by THIN_MARGIN and
 * merged where they overlap, in grid samples. Thin means the widest inscribed
 * circle within THIN_REACH has a radius under THIN (a speech bubble's tail, a
 * leaf, a handle ring).
 */
function thinBoxes(g) {
    const { nx, ny } = g;
    const reach = Math.ceil(THIN_REACH / g.step);
    // Whether a sample THIN or more inside the outline lies within `reach` samples (a square
    // window, rows then columns): the largest inward distance there is THIN or more exactly then.
    const wide = new Uint8Array(nx * ny), near = new Uint8Array(nx * ny);
    const count = new Int32Array(Math.max(nx, ny) + 1);
    for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++)
            count[i + 1] = count[i] + (g.sd[j * nx + i] >= THIN ? 1 : 0);
        for (let i = 0; i < nx; i++)
            wide[j * nx + i] = count[Math.min(nx, i + reach + 1)] > count[Math.max(0, i - reach)] ? 1 : 0;
    }
    for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++)
            count[j + 1] = count[j] + wide[j * nx + i];
        for (let j = 0; j < ny; j++)
            near[j * nx + i] = count[Math.min(ny, j + reach + 1)] > count[Math.max(0, j - reach)] ? 1 : 0;
    }
    const thin = (k) => g.sd[k] > 0 && !near[k];
    const seen = new Uint8Array(nx * ny);
    const grow = Math.ceil(THIN_MARGIN / g.step);
    const boxes = [];
    for (let start = 0; start < nx * ny; start++) {
        if (seen[start] || !thin(start))
            continue;
        const box = { i0: nx, i1: -1, j0: ny, j1: -1, top: 0 };
        let cells = 0;
        const stack = [start];
        seen[start] = 1;
        while (stack.length) {
            const k = stack.pop();
            const i = k % nx, j = (k - i) / nx;
            cells++;
            box.top = Math.max(box.top, g.h[k]);
            box.i0 = Math.min(box.i0, i);
            box.i1 = Math.max(box.i1, i);
            box.j0 = Math.min(box.j0, j);
            box.j1 = Math.max(box.j1, j);
            for (const n of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, j > 0 ? k - nx : -1, j < ny - 1 ? k + nx : -1]) {
                if (n >= 0 && !seen[n] && thin(n)) {
                    seen[n] = 1;
                    stack.push(n);
                }
            }
        }
        // Specks are not worth a slice.
        if (cells * g.step * g.step < 2)
            continue;
        boxes.push({
            i0: Math.max(0, box.i0 - grow), i1: Math.min(nx - 1, box.i1 + grow),
            j0: Math.max(0, box.j0 - grow), j1: Math.min(ny - 1, box.j1 + grow), top: box.top,
        });
    }
    // Overlapping boxes become one, so no cross-section is drawn twice.
    for (let a = 0; a < boxes.length; a++) {
        for (let b = a + 1; b < boxes.length; b++) {
            const p = boxes[a], q = boxes[b];
            if (p.i0 > q.i1 || q.i0 > p.i1 || p.j0 > q.j1 || q.j0 > p.j1)
                continue;
            boxes[a] = { i0: Math.min(p.i0, q.i0), i1: Math.max(p.i1, q.i1), j0: Math.min(p.j0, q.j0), j1: Math.max(p.j1, q.j1), top: Math.max(p.top, q.top) };
            boxes.splice(b, 1);
            b = a;
        }
    }
    return boxes;
}
/**
 * Side profile for the slab of grid columns c0..c1, drawn as the plane at its
 * column `at`: loops in (u = -z, y), symmetric in u. Each row takes the largest
 * height across the slab, so a stack of these seen side-on adds up to the
 * solid's side silhouette instead of one tooth per column where the outline
 * slopes. Where a row run meets the outline the profile ends at the surface
 * height right there (the wall of an inflated part, the rim of a revolved
 * one), not at the last sample's.
 */
function columnLoops(g, c0, c1, surface) {
    const loops = [];
    const sd = new Float64Array(g.ny).fill(-Infinity), h = new Float64Array(g.ny);
    for (let j = 0; j < g.ny; j++) {
        for (let c = c0; c <= c1; c++) {
            const k = j * g.nx + c;
            if (g.sd[k] > sd[j])
                sd[j] = g.sd[k];
            if (g.sd[k] > 0 && g.h[k] > h[j])
                h[j] = g.h[k];
        }
    }
    // One run of rows at a time: its right side (u, y in turn) from top to bottom, then the mirror image back up.
    const xy = new Float64Array(4 * (g.ny + 2));
    let j = 0;
    while (j < g.ny) {
        if (sd[j] <= 0) {
            j++;
            continue;
        }
        const j0 = j;
        while (j < g.ny && sd[j] > 0)
            j++;
        const j1 = j - 1;
        let n = 0;
        if (j0 > 0)
            n = rimPoint(g, c0, c1, surface, sd, h, j0, j0 - 1, xy, n);
        else {
            xy[n++] = h[j0];
            xy[n++] = g.y0 + j0 * g.step;
        }
        for (let k = j0; k <= j1; k++) {
            xy[n++] = h[k];
            xy[n++] = g.y0 + k * g.step;
        }
        if (j1 < g.ny - 1)
            n = rimPoint(g, c0, c1, surface, sd, h, j1, j1 + 1, xy, n);
        else {
            xy[n++] = h[j1];
            xy[n++] = g.y0 + j1 * g.step;
        }
        let top = -Infinity;
        for (let k = 0; k < n; k += 2)
            top = Math.max(top, xy[k]);
        if (top < 0.05)
            continue;
        for (let k = n - 2, m = n; k >= 0; k -= 2) {
            xy[m++] = -xy[k];
            xy[m++] = xy[k + 1];
        }
        loops.push((0, contour_ts_1.simplifiedLoop)(xy, n, 0.04));
    }
    return loops;
}
/**
 * The end of a row run of columnLoops, written to xy[n]: where the outline crosses between the
 * run's last sample `inside` and its neighbor `outside`, and the surface height there, capped by
 * the sample's. Returns the next free slot.
 */
function rimPoint(g, c0, c1, surface, sd, h, inside, outside, xy, n) {
    const yIn = g.y0 + inside * g.step;
    const y = yIn + ((g.y0 + outside * g.step - yIn) * sd[inside]) / (sd[inside] - sd[outside]);
    let top = 0;
    for (let c = c0; c <= c1; c++)
        top = Math.max(top, surfaceHeight(surface, g.x0 + c * g.step, y, 0));
    xy[n] = Math.min(h[inside], top);
    xy[n + 1] = y;
    return n + 2;
}
/** Depth levels in (flat, flat + round): even in angle over the rounded part of the profile. */
function levels(flat, round, steps) {
    const out = [];
    for (let k = 1; k < steps; k++)
        out.push(flat + round * Math.sin((k / steps) * (Math.PI / 2)));
    return out;
}
/** Build the implied volume. `volume` scales every depth (0 = flat). Pass `body` to reuse an analysis. */
function buildVolume(def, volume = 1, body = (0, validate_ts_1.analyzeBody)(def.body.path)) {
    const outlines = body.subpaths.filter((s) => !s.hole);
    const holes = body.subpaths.filter((s) => s.hole);
    const v = Number.isFinite(volume) ? Math.max(0, volume) : 1;
    const xAxis = revolveAxis(body);
    const parts = outlines.map((o) => {
        const cuts = holes.filter((h) => h.probe && (0, path_ts_1.isInside)(o.polys, h.probe[0], h.probe[1]));
        const polys = [...o.polys, ...cuts.flatMap((h) => h.polys)];
        const b = (0, path_ts_1.bounds)(o.polys);
        const center = [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];
        const minDim = Math.min(b.maxX - b.minX, b.maxY - b.minY);
        const step = Math.max(0.25, Math.min(0.45, minDim / 24));
        // Classify: shared horizontal axis, own vertical axis (multi-part bodies only), or inflated.
        let kind = 'inflate';
        let profile = null;
        if (xAxis !== null) {
            profile = revolveProfile(polys, false, b.minX, b.maxX, xAxis);
            if (profile)
                kind = 'revolve-x';
        }
        else if (outlines.length > 1 && cuts.length === 0) {
            profile = revolveProfile(polys, true, b.minY, b.maxY, center[0]);
            if (profile)
                kind = 'revolve-y';
        }
        const index = new distance_ts_1.EdgeIndex(polys, b);
        let thickness, depth, rxy = 0, rz = 0, axis = 0;
        if (kind === 'inflate' || !profile) {
            thickness = gridThickness(polys, b, Math.max(step, 0.6), index);
            depth = partDepth(thickness, b, v);
            rxy = Math.min(thickness / 2, depth / 2) * 0.9;
            rz = (depth / 2) * 0.85;
        }
        else {
            axis = kind === 'revolve-x' ? xAxis : center[0];
            const radius = Math.max(...profile.r);
            thickness = 2 * radius;
            depth = 2 * radius * v;
        }
        const surface = { kind, fillet: { depth, rxy, rz }, profile, axis, v };
        const filled = (0, path_ts_1.edgeBands)(polys);
        const height = (x, y) => filled.winding(x, y) !== 0 ? surfaceHeight(surface, x, y, kind === 'inflate' ? index.distance(x, y) : 0) : 0;
        const core = {
            axis: 'z', at: 0, d: o.d + cuts.map((h) => h.d).join(''), loops: polys, evenOdd: false,
            box: { x: b.minX, y: b.minY, w: b.maxX - b.minX, h: b.maxY - b.minY }, inset: 0,
        };
        const zSlices = [core];
        const xSlices = [];
        const half = depth / 2;
        if (half > 0.05) {
            const g = sampleGrid(polys, b, step, index);
            sampleHeights(g, surface);
            const steps = kind === 'inflate'
                ? Math.max(4, Math.min(14, Math.round(rz / 0.8)))
                : Math.max(5, Math.min(18, Math.round(half / 1.1)));
            // Inflated parts keep a straight wall up to half - rz; one slice at its end carries it.
            const ls = kind === 'inflate' ? [half - rz, ...levels(half - rz, rz, steps)] : levels(0, half, steps);
            const cut = kind === 'inflate' ? insetCuts(g, surface.fillet) : revolveCuts(g, surface);
            const addLevel = (level, box) => {
                const loops = cut(level, box);
                if (!loops.length)
                    return false;
                // Every third point of the loops, counted across them.
                let inset = Infinity, k = 0;
                for (const loop of loops)
                    for (const p of loop)
                        if (k++ % 3 === 0)
                            inset = Math.min(inset, index.distance(p[0], p[1]));
                const slice = { axis: 'z', d: (0, contour_ts_1.loopsToPath)(loops), loops, evenOdd: true, box: loopBox(loops), inset };
                zSlices.push({ ...slice, at: level }, { ...slice, at: -level });
                return true;
            };
            const used = [0];
            for (const level of ls)
                if (level >= 0.02 && addLevel(level))
                    used.push(level);
            // Thin parts of an inflated outline (deep, narrow fins): more cross-sections between the levels,
            // the straight wall included, each clipped to its box. Revolved parts' slices span their thin side.
            const thin = kind === 'inflate' ? thinBoxes(g) : [];
            for (const box of thin) {
                for (let k = 1; k < used.length && used[k - 1] < box.top; k++) {
                    const a = used[k - 1], gap = used[k] - a, m = Math.ceil(gap / FINE_Z - 1e-9);
                    for (let q = 1; q < m && a + (gap * q) / m < box.top; q++)
                        addLevel(a + (gap * q) / m, box);
                }
            }
            zSlices.sort((m, n) => m.at - n.at);
            const width = b.maxX - b.minX;
            const every = Math.max(1, Math.round(Math.max(1.1, width / MAX_X_SLICES) / g.step));
            // One plane per `every` grid columns, standing for the whole slab around it.
            const before = Math.floor((every - 1) / 2);
            for (let i = 1; i < g.nx - 1; i += every) {
                const loops = columnLoops(g, Math.max(0, i - before), Math.min(g.nx - 1, i - before + every - 1), surface);
                if (loops.length)
                    xSlices.push({ axis: 'x', at: g.x0 + i * g.step, d: (0, contour_ts_1.loopsToPath)(loops), loops, evenOdd: true, box: loopBox(loops), inset: 0 });
            }
        }
        return {
            kind, d: core.d, polys, bounds: b, center, thickness, depth, rxy, rz,
            axis: kind === 'revolve-x' ? xAxis : kind === 'revolve-y' ? center[0] : undefined,
            zSlices, xSlices, height,
        };
    });
    const eyeScale = boostedEyeScale(body, def.eyes);
    // The eyes ride on whichever part is highest under their centers.
    const centers = (0, validate_ts_1.eyeCenters)(def.eyes);
    let eyePart = 0, bestZ = -Infinity;
    parts.forEach((part, i) => {
        const zs = centers.map(([x, y]) => part.height(x, y));
        if (zs.some((z) => z <= 0))
            return;
        const z = Math.min(...zs);
        if (z > bestZ) {
            bestZ = z;
            eyePart = i;
        }
    });
    const host = parts[eyePart];
    // Limit the socket to its host even when a taller part overlaps the face.
    const w = (validate_ts_1.EYE_W * eyeScale) / 2 + validate_ts_1.GAZE_X * eyeScale, hh = (validate_ts_1.EYE_H * eyeScale) / 2 + validate_ts_1.GAZE_Y * eyeScale;
    const eyeZ = centers.map(([x, y]) => {
        let top = 0;
        for (const fx of [-1, -0.5, 0, 0.5, 1])
            for (const fy of [-1, -0.5, 0, 0.5, 1])
                top = Math.max(top, host ? host.height(x + fx * w, y + fy * hh) : 0);
        return top;
    });
    const eyePlanes = centers.map(([x, y]) => {
        if (!host)
            return { x, y, z: 0, dzdx: 0, dzdy: 0 };
        const e = .75;
        const dzdx = (host.height(x + e, y) - host.height(x - e, y)) / (2 * e);
        const dzdy = (host.height(x, y + e) - host.height(x, y - e)) / (2 * e);
        return { x, y, z: host.height(x, y), dzdx, dzdy };
    });
    return { parts, bounds: body.bounds, eyePart, eyeZ, eyeScale, eyePlanes };
}
/** Largest eye scale up to EYE_BOOST × the definition's whose drawn eyes keep EYE_BOOST_PAD from the outline. */
function boostedEyeScale(body, eyes) {
    for (const k of [exports.EYE_BOOST, 1.38, 1.3, 1.22, 1.15, 1.08]) {
        if (!(0, validate_ts_1.drawnEyesFit)(body.polys, { ...eyes, scale: eyes.scale * k }, 0, 0, exports.EYE_BOOST_PAD))
            return eyes.scale * k;
    }
    return eyes.scale;
}
/** How much room the face has as the renderer will actually draw it. */
function faceRoom(def, body = (0, validate_ts_1.analyzeBody)(def.body.path)) {
    const scale = boostedEyeScale(body, def.eyes);
    const eyes = { ...def.eyes, scale };
    const clearance = (0, validate_ts_1.eyeClearance)(body.polys, eyes);
    const gaze = (0, validate_ts_1.gazeRange)(body.polys, eyes);
    const boost = Math.round((scale / def.eyes.scale) * 100) / 100;
    const ok = boost >= exports.EYE_BOOST - 1e-9 && clearance >= exports.FACE_ROOM_TARGET && Math.min(gaze.left, gaze.right, gaze.up, gaze.down) === 1;
    return { boost, clearance, gaze, ok };
}

})(__mods["volume.js"], __mods["volume.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_DEPTH = exports.DEFAULT_EYE_COLOR = exports.DEFAULT_COLOR = void 0;
exports.ribbonRims = ribbonRims;
exports.ribbonsFollow = ribbonsFollow;
exports.preparedVolume = preparedVolume;
exports.viewBasis = viewBasis;
exports.facingOf = facingOf;
exports.activeStack = activeStack;
exports.planeMatrix = planeMatrix;
exports.sidePlaneMatrix = sidePlaneMatrix;
exports.projectPoint = projectPoint;
exports.avatarExtent = avatarExtent;
exports.ribbonPointsOf = ribbonPointsOf;
exports.avatarFrame = avatarFrame;
exports.liveTransform = liveTransform;
exports.liveFrame = liveFrame;
exports.renderAvatarSvg = renderAvatarSvg;
exports.renderAvatarScene = renderAvatarScene;
exports.sceneFrame = sceneFrame;
/**
 * Renderers for a validated silhouette + eye placement with implied volume
 * (see volume.ts). One flat body color, two plain dark eyes; no gradients,
 * gloss, rim light or shadows. Output is built only from numbers and the
 * renderer's own markup.
 *
 * - avatarFrame: one frame flattened to plain data (paths, matrices, eyes),
 *   for any vector renderer.
 * - renderAvatarSvg: a standalone still, serialized from avatarFrame. Cross-sections of the stack that
 *   faces the viewer are projected orthographically and painted back to front.
 * - renderAvatarScene + sceneFrame: a CSS 3D scene. Every cross-section is its
 *   own small SVG placed once with a 3D transform; animating, turning and
 *   recoloring only change a few CSS transforms, and the browser's compositor
 *   does projection and occlusion. Each visible slice costs a compositor layer,
 *   so mountAvatar paints live avatars to one canvas by default and only uses
 *   the scene with `renderer: 'scene'`.
 *
 * A state can draw more than the body (see effects.ts): ribbons behind and in front of it, and
 * the marks a thinking or blocked bot turns into. Those stay where they are while the body hops
 * and rolls.
 */
const color_ts_1 = __req("color.js");
const effects_ts_1 = __req("effects.js");
const eyes_ts_1 = __req("eyes.js");
const motion_ts_1 = __req("motion.js");
const validate_ts_1 = __req("validate.js");
const volume_ts_1 = __req("volume.js");
exports.DEFAULT_COLOR = '#ff6a1a';
exports.DEFAULT_EYE_COLOR = '#151515';
/** `depth` option value that maps to the natural inferred volume. */
exports.DEFAULT_DEPTH = 6;
const MAX_DEPTH = 14;
/**
 * CSS eyes sit this far above the surface so they never touch the body planes. iOS WebKit treats planes
 * closer than about a pixel as one and may draw the body over an eye (0.3 did: a band of the
 * barbell's bar through one eye), so the gap is a few pixels at the stage's size. Turned, an eye
 * drifts lift × sin(angle) from its spot: under half a unit at rest, about one at 45°.
 */
const CSS_EYE_LIFT = 1.5;
const cache = new Map();
const f = (n) => {
    const r = Math.round(n * 100) / 100;
    return (Object.is(r, -0) ? 0 : r).toString();
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function depthOption(options) {
    const d = clamp(Number.isFinite(options.depth) ? options.depth : exports.DEFAULT_DEPTH, 0, MAX_DEPTH);
    return Math.round(d * 2) / 2;
}
const lazy = (make) => {
    let value;
    return () => (value !== null && value !== void 0 ? value : (value = make()));
};
/**
 * How far the body reaches from the middle of its box, for a working turn's hoop and for a
 * celebration's cage. The hoops' centre hops and stretches with the body (see ribbonsFollow) but
 * does not lean or sway with it, so each is measured over the leans its state takes, the body
 * stretched about the centre: a working bot leans 2.4° to 6.6° and squashes to 98%; a celebrating
 * one sways ±1.7° and stretches up to 5.5%. The hoops stand just outside that, so the body never
 * moves through a point where a ribbon passes behind it.
 */
function ribbonRims(polys, b) {
    const [cx, cy] = pivotOf(b);
    const bx = (b.minX + b.maxX) / 2, by = b.maxY;
    /** The body leaned by each of `rolls` (degrees, about its base) and stretched by each of `sys` about the centre. */
    const posed = (rolls, sys) => {
        const out = [];
        for (const roll of rolls) {
            const r = (roll * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r);
            for (const k of sys) {
                out.push(polys.map((poly) => poly.map(([x, y]) => {
                    const lx = bx + c * (x - bx) - sn * (y - by), ly = by + sn * (x - bx) + c * (y - by);
                    return [cx + 1.01 * (lx - cx), cy + k * (ly - cy)];
                })));
            }
        }
        return out;
    };
    return { work: (0, effects_ts_1.rimOf)(posed([2.4, 4.5, 6.6], [0.98, 1]), cx, cy), cage: (0, effects_ts_1.rimOf)(posed([-1.7, 0, 1.7], [0.99, 1.055]), cx, cy) };
}
/**
 * The rim moved to where the hoops' centre is in this pose: it hops and stretches with the body
 * (the root motion's lift and scale about the base) but does not lean or sway with it.
 */
function ribbonsFollow(rim, pose, b) {
    const bx = (b.minX + b.maxX) / 2, by = b.maxY;
    return { ...rim, cx: bx + pose.sx * (rim.cx - bx), cy: by + pose.sy * (rim.cy - by) + pose.lift };
}
let geometryHits = new WeakMap();
const emptyPrefix = '[null,null,null';
function prepare(definition, depth) {
    var _a;
    const id = definition === null || definition === void 0 ? void 0 : definition.id, name = definition === null || definition === void 0 ? void 0 : definition.name, path = (_a = definition === null || definition === void 0 ? void 0 : definition.body) === null || _a === void 0 ? void 0 : _a.path, eyes = definition === null || definition === void 0 ? void 0 : definition.eyes;
    if (typeof definition === 'object' && typeof id === 'string' && typeof name === 'string' &&
        typeof path === 'string' && !('toJSON' in Array.prototype)) {
        const tail = JSON.stringify([null, null, null, eyes, depth]);
        const hit = geometryHits.get(definition);
        if (hit && hit.id === id && hit.name === name && hit.path === path && hit.tail === tail)
            return hit.prepared;
        // Same key as the full serialization below, without reading the eye record a second time.
        const key = `[${JSON.stringify(id)},${JSON.stringify(name)},${JSON.stringify(path)}${tail.slice(emptyPrefix.length)}`;
        const prepared = prepareKey(definition, depth, key);
        geometryHits.set(definition, { id, name, path, tail, prepared });
        return prepared;
    }
    return prepareKey(definition, depth, JSON.stringify([id, name, path, eyes, depth]));
}
function prepareKey(definition, depth, key) {
    const hit = cache.get(key);
    if (hit)
        return hit;
    const res = (0, validate_ts_1.validateAvatar)(definition);
    if (!res.ok)
        throw new Error(`Invalid avatar definition: ${res.errors.join('; ')}`);
    const def = res.value;
    const body = (0, validate_ts_1.analyzeBody)(def.body.path);
    const vol = (0, volume_ts_1.buildVolume)(def, depth / exports.DEFAULT_DEPTH, body);
    const id = `oba-${(0, motion_ts_1.hashString)(`${def.id}|${def.body.path}|${depth}`).toString(36)}`;
    const ids = new Map();
    for (const part of vol.parts)
        for (const s of [...part.zSlices, ...part.xSlices])
            if (!ids.has(s.d))
                ids.set(s.d, `${id}-${ids.size}`);
    const prepared = {
        def,
        vol,
        range: (0, validate_ts_1.gazeRange)(body.polys, { ...def.eyes, scale: vol.eyeScale }),
        seed: (0, motion_ts_1.hashString)(def.id),
        id,
        ids,
        detail: new Map(),
        rims: lazy(() => ribbonRims(body.polys, vol.bounds)),
    };
    if (cache.size >= 64) {
        cache.delete(cache.keys().next().value);
        geometryHits = new WeakMap();
    }
    cache.set(key, prepared);
    return prepared;
}
/** The validated definition and its cached volume, exactly as the renderers use them. Throws if invalid. */
function preparedVolume(definition, depth) {
    const p = prepare(definition, depthOption({ depth }));
    return { def: p.def, vol: p.vol };
}
function poseOf(p, options) {
    return (0, motion_ts_1.computePose)({
        seed: p.seed,
        time: Number.isFinite(options.time) ? options.time : 0,
        state: options.state,
        mood: options.mood,
        motion: options.motion,
        stateAge: options.stateAge,
        gaze: options.gaze,
        reducedMotion: options.reducedMotion === true,
        view: options.view,
        blend: options.motionBlend,
    });
}
function esc(s) {
    return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
const mul = (m, n) => [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const translate = (x, y) => [1, 0, 0, 1, x, y];
const about = (x, y, m) => mul(translate(x, y), mul(m, translate(-x, -y)));
const invert = ([a, b, c, d, e, g]) => {
    const det = a * d - b * c;
    return [d / det, -b / det, -c / det, a / det, (c * g - d * e) / det, (b * e - a * g) / det];
};
const mat = (m) => `matrix(${m.map((v, i) => (i < 4 ? (Math.round(v * 10000) / 10000).toString() : f(v))).join(' ')})`;
function viewBasis(yaw, pitch) {
    const cY = Math.cos(yaw), cP = Math.cos(pitch);
    return { cY, sY: Math.sin(yaw), cP, sP: Math.sin(pitch), facing: cY * cP };
}
/** Toward-viewer component of a model-space direction under this view (1 = straight at the viewer). */
function facingOf(v, [x, y, z]) {
    return v.sP * y + v.cP * (-v.sY * x + v.cY * z);
}
/** The signed projected area of a unit of eye plane goes to zero at the limb. */
function eyeVisible(v, plane) {
    return facingOf(v, [-plane.dzdx, -plane.dzdy, 1]) > 1e-6;
}
function eyeMatrix(v, { x, y, z, dzdx, dzdy }, pivot) {
    const m = planeMatrix(v, z - x * dzdx - y * dzdy, pivot);
    m[0] += v.sY * dzdx;
    m[1] -= v.cY * v.sP * dzdx;
    m[2] += v.sY * dzdy;
    m[3] -= v.cY * v.sP * dzdy;
    return m;
}
/** Which slice stack faces the viewer more: front-facing z-planes or side-facing x-planes. */
function activeStack(v) {
    return Math.abs(v.cY) >= Math.abs(v.sY) ? 'z' : 'x';
}
/**
 * Orthographic projection of the plane at depth z, pivoting on `pivot` at z = 0.
 * Yaw turns about the vertical axis, then pitch tips about the horizontal axis.
 */
function planeMatrix(v, z, pivot) {
    const [cx, cy] = pivot;
    return [
        v.cY, v.sY * v.sP, 0, v.cP,
        cx - v.cY * cx + v.sY * z,
        cy - v.cP * cy - v.sY * v.sP * cx - v.cY * v.sP * z,
    ];
}
/** Projection of the side plane x = x0, whose local coordinates are (u = -z, y). */
function sidePlaneMatrix(v, x0, pivot) {
    const [cx, cy] = pivot;
    return [-v.sY, v.cY * v.sP, 0, v.cP, cx + v.cY * (x0 - cx), cy - v.cP * cy + v.sY * v.sP * (x0 - cx)];
}
/** Project a 3D point: screen x, screen y and depth toward the viewer. */
function projectPoint(v, [x, y, z], pivot) {
    const m = planeMatrix(v, z, pivot);
    const X = x - pivot[0], Y = y - pivot[1];
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], v.sP * Y + v.cP * (-v.sY * X + v.cY * z)];
}
function rootMatrix(pose, b) {
    const bx = (b.minX + b.maxX) / 2, by = b.maxY;
    const r = (pose.roll * Math.PI) / 180;
    const rot = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
    return mul(translate(0, pose.lift), about(bx, by, mul(rot, [pose.sx, 0, 0, pose.sy, 0, 0])));
}
const pivotOf = (b) => [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];
/** The hop and the share of a point's distance from the base that roll and squash can move it. */
const POSE_LIFT = 4;
const POSE_SWAY = 0.2;
/**
 * A square of viewBox units that holds the avatar at every view and pose. Throws if invalid. The
 * canvas renderer uses it only as an upper bound: it sizes each bitmap to what is actually painted.
 */
function avatarExtent(definition, depth) {
    const p = prepare(definition, depthOption({ depth }));
    const { vol } = p;
    const b = vol.bounds;
    const [cx, cy] = pivotOf(b);
    const radius = Math.hypot(b.maxX - b.minX, b.maxY - b.minY, Math.max(...vol.parts.map((part) => part.depth)) + 2 * CSS_EYE_LIFT) / 2;
    // Ribbons reach their hoop plus their band from the middle of the body's box, and keep the
    // canvas's antialiasing margin (FIT_PAD) inside.
    const { work, cage } = p.rims();
    // The hoops' centre also hops and stretches with the body: as far as the body's own pose moves it.
    const reach = (rim) => {
        const r = (0, effects_ts_1.ribbonReach)(rim.max);
        return Math.hypot(rim.cx - cx, rim.cy - cy) + POSE_LIFT + POSE_SWAY * Math.abs(b.maxY - rim.cy) + r.radius + r.band + 1.2;
    };
    const half = Math.max(radius + POSE_LIFT + POSE_SWAY * (radius + b.maxY - cy), reach(work), reach(cage));
    return { x: cx - half, y: cy - half, size: 2 * half };
}
/**
 * Every cross-section a view draws, with its projection: the stack facing the
 * viewer, minus z-slices hidden behind the core (they add nothing to the
 * silhouette or the paint). Their union is the silhouette on screen.
 */
/** Minimum projected screen shift (CSS px) between adjacent drawn z-slices on a live canvas. */
const SLICE_SCREEN_GAP_PX = 0.55;
function drawnSlices(p, v, size, visit) {
    const { vol } = p;
    const stack = activeStack(v);
    const pivot = pivotOf(vol.bounds);
    const drawn = sliceCull(v);
    const kept = sliceDetail(p, stack, size);
    // Skip intermediate z-slices whose projected screen shift from the previous drawn slice is sub-pixel.
    const px = Number.isFinite(size) && size > 0 ? size : 0;
    const sweep = stack === 'z' ? Math.hypot(v.sY, v.cY * v.sP) : 0;
    const minShift = px && stack === 'z' ? (sweep > 1e-4 ? (SLICE_SCREEN_GAP_PX * 100) / (px * sweep) : Infinity) : 0;
    let k = 0;
    vol.parts.forEach((part, i) => {
        const slices = stack === 'z' ? part.zSlices : part.xSlices;
        let lastAt = -Infinity;
        slices.forEach((s, j) => {
            if (!kept[k++] || !drawn(s))
                return;
            if (minShift > 0) {
                const essential = (s.at === 0 && s.inset === 0) || j === 0 || j === slices.length - 1;
                if (!essential && s.at - lastAt < minShift)
                    return;
                lastAt = s.at;
            }
            visit(s, stack === 'z' ? planeMatrix(v, s.at, pivot) : sidePlaneMatrix(v, s.at, pivot), i, j);
        });
    });
}
/** Whether a slice of the active stack shows: z-slices hidden behind the core are skipped. */
function sliceCull(v) {
    // Screen shift per unit of depth, and the smallest on-screen size of an in-plane inset.
    const sweep = Math.hypot(v.sY, v.cY * v.sP);
    const inset = Math.min(Math.abs(v.cY), Math.abs(v.cP));
    return (s) => s.axis !== 'z' || s.inset <= 0 || Math.abs(s.at) * sweep > s.inset * inset;
}
function eyeStates(p, pose) {
    const s = p.vol.eyeScale;
    const w = validate_ts_1.EYE_W * s, h = validate_ts_1.EYE_H * s;
    const r = p.range;
    const dx = pose.gazeX * (pose.gazeX >= 0 ? r.right : r.left) * validate_ts_1.GAZE_X * s;
    const dy = pose.gazeY * (pose.gazeY >= 0 ? r.down : r.up) * validate_ts_1.GAZE_Y * s;
    const centers = (0, validate_ts_1.eyeCenters)(p.def.eyes);
    const plain = (0, eyes_ts_1.plainLook)(pose.eyes);
    return [0, 1].map((i) => {
        const squint = i === 0 ? pose.squintL : pose.squintR;
        const open = Math.max(h * Math.max(0.09, (1 - pose.blink) * (1 - squint * 0.4)), w * 0.55);
        return { x: centers[i][0], y: centers[i][1], w, h, dx, dy, open, shift: (h - open) * 0.18, look: pose.eyes, plain };
    });
}
/** Where an eye is drawn: with its gaze offset, or without it where a transform applies the gaze. */
function eyeSpot(e, gaze) {
    return { x: e.x + (gaze ? e.dx : 0), y: e.y + (gaze ? e.dy : 0), w: e.w, h: e.h, open: e.open, shift: e.shift };
}
function happyArc(e) {
    const ex = e.x + e.dx, ey = e.y + e.dy;
    const hw = e.w * validate_ts_1.HAPPY_ARC.halfWidth, base = ey + e.h * validate_ts_1.HAPPY_ARC.base;
    return `M${f(ex - hw)} ${f(base)}Q${f(ex)} ${f(ey - e.h * validate_ts_1.HAPPY_ARC.peak)} ${f(ex + hw)} ${f(base)}`;
}
function eyeMark(e) {
    if (e.plain === 'arc')
        return { shape: 'arc', d: happyArc(e), strokeWidth: e.w * validate_ts_1.HAPPY_ARC.stroke };
    if (e.plain === null)
        return { shape: 'path', d: (0, eyes_ts_1.eyePath)(e.look, eyeSpot(e, true)) };
    const cx = e.x + e.dx, cy = e.y + e.dy + e.shift;
    return { shape: 'pill', x: cx - e.w / 2, y: cy - e.open / 2, width: e.w, height: e.open, radius: Math.min(e.w, e.open) / 2 };
}
// A mounted avatar usually keeps both colors across frames. Cache normalized hex only;
// CSS variables are still resolved against the host at paint time.
const normalized = new Map();
function normalizedColor(input, fallback) {
    if (!input)
        return fallback;
    const hit = normalized.get(input);
    if (hit !== undefined)
        return hit;
    const rgb = (0, color_ts_1.parseHex)(input);
    if (!rgb)
        return fallback;
    const hex = (0, color_ts_1.toHex)(rgb);
    if (normalized.size >= 64)
        normalized.clear();
    normalized.set(input, hex);
    return hex;
}
function colors(options) {
    return { color: normalizedColor(options.color, exports.DEFAULT_COLOR), ink: normalizedColor(options.eyeColor, exports.DEFAULT_EYE_COLOR) };
}
const ribbonPoints = new WeakMap();
/** Numeric vertices of a live ribbon shape, so the canvas painter avoids SVG path parsing. */
function ribbonPointsOf(shape) {
    return ribbonPoints.get(shape);
}
/** Compute one flat frame of a definition. Throws if the definition is invalid. */
function avatarFrame(definition, options = {}) {
    return flatFrame(definition, options, undefined);
}
function liveTransform(definition, options = {}) {
    const p = prepare(definition, depthOption(options));
    const pose = poseOf(p, options);
    const { color, ink } = colors(options);
    const v = viewBasis(pose.yaw, pose.pitch);
    const root = rootMatrix(pose, p.vol.bounds);
    const hasOverlay = pose.ribbons > 0.01 || pose.marks.length > 0;
    const states = eyeStates(p, pose);
    const eyes = states.map((e) => ({
        mark: eyeMark({ ...e, dx: 0, dy: 0 }),
        dx: e.dx,
        dy: e.dy,
    }));
    return {
        view: v,
        root,
        eyes,
        color,
        ink,
        hasOverlay,
        buildFrame: () => flatFrameFrom(p, pose, v, root, states, eyes, color, ink, options, options.size),
    };
}
/**
 * avatarFrame for a live avatar drawn `options.size` CSS pixels wide: like the scene, it skips
 * cross-sections that would sit less than a pixel apart. Internal to the live renderers, so
 * `size` never changes what avatarFrame returns to custom renderers.
 */
function liveFrame(definition, options = {}) {
    return flatFrame(definition, options, options.size);
}
/**
 * The ribbons are steps along a ramp of the body's own color, painter's style: each step is
 * RAMP_LIGHT lighter or darker in OKLCH and turns RAMP_HUE degrees with it, toward yellow as it
 * lightens and toward blue as it darkens. Steps run +1, -1, +2, -2 and so on, skipping any that
 * would leave RAMP_RANGE, so a working bot's three are one lighter, one darker and one lighter
 * still on most bodies. A body lighter or darker than the range steps from its edge instead, so
 * a white body's ribbons are all well darker than it, and a black one's well lighter.
 */
const RAMP_LIGHT = 0.09;
const RAMP_HUE = 14;
// Six steps wide: room for five besides the body's own, wherever it starts. Past it shades wash
// out toward white or sink toward black.
const RAMP_RANGE = [0.36, 0.9];
const WARM = 100;
const palettes = new Map();
/**
 * How far a ribbon's colour runs from its tail (its shade) to its head: further from the body's
 * lightness by GRADIENT_LIGHT, turning GRADIENT_HUE degrees with it (warmer as it lightens,
 * cooler as it darkens). GRADIENT_STOPS colours along the way.
 */
const GRADIENT_LIGHT = 0.13;
const GRADIENT_HUE = 25;
const GRADIENT_STOPS = 5;
/** Below this chroma a body counts as white, gray or black, and its ribbons are grays with this much tint. */
const NEUTRAL = 0.04;
const NEUTRAL_TINT = 0.025;
/**
 * Which shades (by their order along the ramp: +1, -1, +2, -2, +3 on most bodies) each band's lanes
 * take, a working bot's band first. A celebration's two bands lean to the lighter shades, so the
 * cage stays bright against a dark page.
 */
const BAND_SHADES = [[0, 1, 2], [2, 0, 3], [1, 2, 0]];
/** Turn hue `h` by up to `by` degrees toward hue `to`, never past it. */
function turnToward(h, to, by) {
    const d = ((to - h + 540) % 360) - 180;
    return (h + Math.sign(d) * Math.min(Math.abs(d), by) + 360) % 360;
}
/**
 * The colors of the ribbons on a body this color, one per band and lane (see BAND_SHADES): five
 * steps along its own ramp (see RAMP_LIGHT), at least as vivid as the body. A white, gray or
 * black body gets grays: lighter or darker than it, with just a hint of a hue its seed picks.
 * A piece behind the body is a shade deeper than one in front of it.
 */
/** The colour `t` (0..1) of the way along a colour run, in sRGB between its stops. */
function runAt(run, t) {
    const x = clamp(t, 0, 1) * (run.length - 1), n = Math.min(Math.floor(x), run.length - 2);
    return (0, color_ts_1.toHex)((0, color_ts_1.mix)(run[n], run[n + 1], x - n));
}
function ribbonPalette(color, seed) {
    var _a, _b;
    const key = `${color}|${seed}`;
    let palette = palettes.get(key);
    if (palette)
        return palette;
    const [light, chroma, hue] = (0, color_ts_1.toOklch)((_a = (0, color_ts_1.parseHex)(color)) !== null && _a !== void 0 ? _a : (0, color_ts_1.parseHex)(exports.DEFAULT_COLOR));
    // A seed's hue skips the yellows (80 to 130), whose darker steps turn olive.
    const neutral = chroma < NEUTRAL;
    const base = neutral ? (130 + (0, motion_ts_1.noise)(seed, 500) * 310) % 360 : hue;
    const c = neutral ? NEUTRAL_TINT : Math.max(chroma, 0.17);
    const from = Math.min(RAMP_RANGE[1], Math.max(RAMP_RANGE[0], light));
    const steps = [];
    for (let k = 1; steps.length < 5 && k < 10; k++) {
        for (const step of [k, -k]) {
            const l = from + step * RAMP_LIGHT;
            if (steps.length < 5 && l >= RAMP_RANGE[0] - 1e-9 && l <= RAMP_RANGE[1] + 1e-9)
                steps.push(step);
        }
    }
    while (steps.length < 5)
        steps.push((_b = steps[steps.length - 1]) !== null && _b !== void 0 ? _b : 1);
    const shades = steps.map((step) => {
        const l = from + step * RAMP_LIGHT;
        const h = turnToward(base, step > 0 ? WARM : WARM + 180, RAMP_HUE * Math.abs(step));
        // Tail to head, away from the body's lightness: lighter and warmer, or darker and cooler.
        const away = step > 0 ? 1 : -1;
        const run = Array.from({ length: GRADIENT_STOPS }, (_, n) => {
            const t = n / (GRADIENT_STOPS - 1);
            const hue = turnToward(h, away > 0 ? WARM : WARM + 180, GRADIENT_HUE * t);
            return (0, color_ts_1.oklch)(clamp(l + away * GRADIENT_LIGHT * t, 0.26, 0.9), c, hue);
        });
        return { step, run };
    });
    // Each band takes three of the shades, lightest on the inside lane to darkest on the outside.
    palette = BAND_SHADES.flatMap((pick) => pick.map((n) => shades[n]).sort((x, y) => y.step - x.step).map(({ run }) => run));
    if (palettes.size >= 64)
        palettes.clear();
    palettes.set(key, palette);
    return palette;
}
/**
 * A mark's part in a path id, after the avatar's own prefix. A body's slices are numbered, so a
 * part's name must not be a number, and it goes into markup, so it must be plain: a name of
 * letters and digits that starts with a letter is kept (the built-in parts' are), and any other
 * is replaced by a hash of it, set apart by a hyphen no kept name has.
 */
function markId(shape) {
    return /^[A-Za-z][A-Za-z0-9]*$/.test(shape) ? shape : `m-${(0, motion_ts_1.hashString)(String(shape)).toString(36)}`;
}
function effectsOf(p, pose, options, needRibbonPath = true) {
    const b = p.vol.bounds;
    const time = Number.isFinite(options.time) ? options.time : 0;
    const still = options.reducedMotion === true;
    const [cx, cy] = pivotOf(b);
    return {
        body: (0, effects_ts_1.bodyScale)(pose.marks),
        // No ribbons are out below a presence of 0.01 (see ribbonPieces), so their rims are not measured for it.
        ribbons: still || pose.ribbons <= 0.01 ? [] : (0, effects_ts_1.ribbonPieces)(b, pose.ribbons, p.seed, time, pose.sweep, pose.cage, ribbonsFollow(pose.cage >= 0.5 ? p.rims().cage : p.rims().work, pose, b), needRibbonPath).map((r) => {
            const hue = ribbonPalette(options.color, p.seed)[r.ribbon];
            // The piece's stretch of its ribbon's colour run, front and back alike.
            const [s0, s1] = r.along;
            const stops = [s0, (s0 + s1) / 2, s1].map((t) => runAt(hue, t));
            // A gradient needs some length; a piece too short to have one takes its middle colour.
            const long = Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1]) > 0.01;
            return {
                d: r.d, points: r.points, box: r.box, front: r.front, fill: stops[1],
                gradient: long ? { x1: r.from[0], y1: r.from[1], x2: r.to[0], y2: r.to[1], stops } : { x1: r.from[0], y1: r.from[1], x2: r.from[0] + 0.01, y2: r.from[1], stops: [stops[1], stops[1], stops[1]] },
            };
        }),
        marks: (0, effects_ts_1.markParts)(b, pose.marks, p.seed, time, still).map((part) => {
            const turn = [Math.cos(part.turn), Math.sin(part.turn), -Math.sin(part.turn), Math.cos(part.turn), 0, 0];
            return {
                id: `${p.id}-${markId(part.shape)}`,
                d: part.d,
                box: part.box,
                round: part.round === true,
                matrix: mul(about(cx, cy, turn), mul(translate(part.x, part.y), [part.scale, 0, 0, part.scale, 0, 0])),
            };
        }),
    };
}
function flatFrame(definition, options, size) {
    const p = prepare(definition, depthOption(options));
    const { color, ink } = colors(options);
    const pose = poseOf(p, options);
    const v = viewBasis(pose.yaw, pose.pitch);
    const root = rootMatrix(pose, p.vol.bounds);
    const states = eyeStates(p, pose);
    const eyes = states.map((e) => ({ mark: eyeMark({ ...e, dx: 0, dy: 0 }), dx: e.dx, dy: e.dy }));
    return flatFrameFrom(p, pose, v, root, states, eyes, color, ink, options, size);
}
function flatFrameFrom(p, pose, v, root, states, eyes, color, ink, options, size) {
    const { vol } = p;
    const b = vol.bounds;
    const pivot = pivotOf(b);
    const stack = activeStack(v);
    const fx = effectsOf(p, pose, options, size === undefined);
    // The body shrinks toward its center as it gives way to a mark.
    const shrinkMatrix = fx.body > 0 && fx.body < 1 ? about(pivot[0], pivot[1], [fx.body, 0, 0, fx.body, 0, 0]) : null;
    const shrink = (m) => shrinkMatrix ? mul(shrinkMatrix, m) : m;
    // Only the cross-sections this view draws are listed; ids are stable across frames.
    const paths = new Map();
    const items = [];
    if (fx.body > 0) {
        drawnSlices(p, v, size, (s, m, i, j) => {
            let path = paths.get(s.d);
            if (!path) {
                path = { id: p.ids.get(s.d), d: s.d, evenOdd: s.evenOdd, box: { ...s.box } };
                paths.set(s.d, path);
            }
            // Parallel slices have the same order along every viewing ray.
            const depth = stack === 'z' ? v.facing * s.at : -v.sY * v.cP * s.at;
            items.push({ depth, shape: { kind: 'slice', key: `${i}${stack}${j}`, path: path.id, matrix: shrink(m) } });
        });
        // Painted on the surface; each eye goes once the surface under it turns away.
        states.forEach((e, idx) => {
            const plane = vol.eyePlanes[idx];
            if (!eyeVisible(v, plane))
                return;
            // A slice through the middle of a mark must paint before the entire mark: sort at the near
            // edge of its footprint on the active stack.
            const halfW = e.w * (e.plain === 'pill' ? 0.5 : validate_ts_1.HAPPY_ARC.halfWidth + 0.5 * validate_ts_1.HAPPY_ARC.stroke);
            const xDepth = -v.sY * v.cP;
            const z = plane.z + e.dx * plane.dzdx + e.dy * plane.dzdy;
            const depth = stack === 'z'
                ? v.facing * z + Math.abs(v.facing) * (Math.abs(plane.dzdx) * halfW + (Math.abs(plane.dzdy) * e.h) / 2)
                : xDepth * (e.x + e.dx) + Math.abs(xDepth) * halfW;
            items.push({
                depth: depth + 1e-6,
                shape: { kind: 'eye', key: idx === 0 ? 'eye-0' : 'eye-1', matrix: shrink(eyeMatrix(v, plane, pivot)), mark: eyeMark(e) },
            });
        });
        items.sort((a, c) => a.depth - c.depth);
    }
    // Ribbons and marks stay put while the body moves: their matrices undo the root's motion.
    const fixed = fx.ribbons.length || fx.marks.length ? invert(root) : null;
    // Fill the final array in paint order: back ribbons, sorted body, front ribbons, marks.
    const shapes = new Array(items.length + fx.ribbons.length + fx.marks.length);
    let back = 0;
    for (const r of fx.ribbons)
        if (!r.front)
            back++;
    for (let i = 0; i < items.length; i++)
        shapes[back + i] = items[i].shape;
    let backAt = 0, frontAt = back + items.length;
    fx.ribbons.forEach((r, i) => {
        const shape = { kind: 'ribbon', key: `ribbon-${i}`, d: r.d, box: r.box, matrix: fixed, front: r.front, fill: r.fill, gradient: r.gradient };
        ribbonPoints.set(shape, r.points);
        shapes[r.front ? frontAt++ : backAt++] = shape;
    });
    fx.marks.forEach((mark, i) => {
        // Two parts of one name share a path; given different outlines, the later one gets a path of its own.
        const taken = paths.get(mark.id);
        const id = taken && taken.d !== mark.d ? `${mark.id}-${(0, motion_ts_1.hashString)(mark.d).toString(36)}` : mark.id;
        if (!paths.has(id))
            paths.set(id, { id, d: mark.d, evenOdd: false, box: mark.box, ...(mark.round ? { round: true } : {}) });
        shapes[frontAt++] = { kind: 'slice', key: `mark-${i}`, path: id, matrix: mul(fixed, mark.matrix) };
    });
    return {
        name: p.def.name, color, ink, paths: [...paths.values()], root,
        shapes,
        surface: { view: v, scale: fx.body, eyes: fx.body > 0 ? eyes : [] },
    };
}
// ---------------------------------------------------------------------------
// Standalone SVG still
function eyeSvg(mark, ink) {
    if (mark.shape === 'path')
        return `<path d="${mark.d}" fill="${ink}"/>`;
    if (mark.shape === 'arc') {
        return `<path d="${mark.d}" fill="none" stroke="${ink}" stroke-width="${f(mark.strokeWidth)}" stroke-linecap="round"/>`;
    }
    return `<rect x="${f(mark.x)}" y="${f(mark.y)}" width="${f(mark.width)}" height="${f(mark.height)}" rx="${f(mark.radius)}" fill="${ink}"/>`;
}
/**
 * A ribbon piece with its gradient alongside it. The id is taken from the gradient itself, so
 * repeats on a page (the same avatar at the same moment) share one harmlessly.
 */
function ribbonSvg(d, g) {
    const id = `oba-g${(0, motion_ts_1.hashString)(`${f(g.x1)},${f(g.y1)},${f(g.x2)},${f(g.y2)},${g.stops.join()}`).toString(36)}`;
    const stops = g.stops.map((c, i) => `<stop offset="${f(i / (g.stops.length - 1))}" stop-color="${c}"/>`).join('');
    return (`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(g.x1)}" y1="${f(g.y1)}" x2="${f(g.x2)}" y2="${f(g.y2)}">${stops}</linearGradient>` +
        `<path d="${d}" fill="url(#${id})"/>`);
}
/** Render a definition to a standalone SVG string. Throws if the definition is invalid. */
function renderAvatarSvg(definition, options = {}) {
    const frame = avatarFrame(definition, options);
    // A mark's outline is the host's own text: it is escaped. Every other path is serialized from numbers.
    const defsMarkup = frame.paths.map((d) => `<path id="${d.id}" d="${esc(d.d)}"${d.evenOdd ? ' fill-rule="evenodd"' : ''}/>`).join('');
    const body = frame.shapes
        .map((s) => s.kind === 'slice' ? `<use href="#${s.path}" transform="${mat(s.matrix)}"/>`
        : s.kind === 'eye' ? `<g transform="${mat(s.matrix)}">${eyeSvg(s.mark, frame.ink)}</g>`
            : `<g transform="${mat(s.matrix)}">${ribbonSvg(s.d, s.gradient)}</g>`)
        .join('');
    const size = Number.isFinite(options.size) && options.size > 0 ? f(clamp(options.size, 8, 4096)) : null;
    const dims = size ? ` width="${size}" height="${size}"` : '';
    const label = esc(frame.name);
    return (`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${dims} role="img" aria-label="${label}" overflow="visible">` +
        `<title>${label}</title>` +
        `<defs>${defsMarkup}</defs>` +
        `<g transform="${mat(frame.root)}" fill="${frame.color}">` +
        body +
        `</g></svg>`);
}
// ---------------------------------------------------------------------------
// Live CSS 3D scene
/** 1 viewBox unit = 1% of the scene's (square) container width. */
const u = (n) => `${f(n)}cqw`;
const eyePlaneCss = ({ z, dzdx, dzdy }) => `translateZ(${u(z + CSS_EYE_LIFT)}) matrix3d(1,0,${r4(dzdx)},0,0,1,${r4(dzdy)},0,0,0,1,0,0,0,0,1)`;
const FILL = 'position:absolute;left:0;top:0;width:100%;height:100%;';
function sliceMarkup(s) {
    const pad = 0.3;
    const x = s.box.x - pad, y = s.box.y - pad, w = s.box.w + 2 * pad, h = s.box.h + 2 * pad;
    const rule = s.evenOdd ? ' fill-rule="evenodd"' : '';
    const place = s.axis === 'z'
        ? `left:${u(x)};top:${u(y)};transform:translateZ(${u(s.at)})`
        : // The side plane's u = 0 line sits at x = s.at; turning it 90° about that line maps u to -z.
            `left:${u(s.at + x)};top:${u(y)};transform-origin:${u(-x)} 50%;transform:rotateY(90deg)`;
    return (`<svg viewBox="${f(x)} ${f(y)} ${f(w)} ${f(h)}" style="position:absolute;width:${u(w)};height:${u(h)};overflow:visible;${place}" aria-hidden="true">` +
        `<path d="${s.d}"${rule} fill="currentColor"/></svg>`);
}
const overlay = (side) => `<svg data-fx="${side}" viewBox="0 0 100 100" style="${FILL}overflow:visible;pointer-events:none" fill="currentColor" aria-hidden="true"></svg>`;
/**
 * Static markup of the live scene for a definition and depth. Mount it once,
 * then apply `sceneFrame` every frame. Body color comes from CSS `color` on
 * an ancestor, eye ink from `--avatar-ink`.
 */
function renderAvatarScene(definition, options = {}) {
    const p = prepare(definition, depthOption(options));
    const { vol } = p;
    const b = vol.bounds;
    const [cx, cy] = pivotOf(b);
    const ink = `var(--avatar-ink,${exports.DEFAULT_EYE_COLOR})`;
    const stack = (axis) => `<div data-stack="${axis}" style="${FILL}transform-style:preserve-3d">` +
        vol.parts.map((part) => (axis === 'z' ? part.zSlices : part.xSlices).map(sliceMarkup).join('')).join('') +
        `</div>`;
    const eyes = eyeStates(p, poseOf(p, { reducedMotion: true })).map((e, i) => {
        const box = `left:${u(e.x - e.w / 2)};top:${u(e.y - e.h / 2)};width:${u(e.w)};height:${u(e.h)}`;
        return (`<div data-eye="${i}" style="position:absolute;${box};backface-visibility:hidden;transform:${eyePlaneCss(vol.eyePlanes[i])}">` +
            `<i style="position:absolute;inset:0;border-radius:999px;background:${ink}"></i>` +
            `<svg viewBox="${f(e.x - e.w / 2)} ${f(e.y - e.h / 2)} ${f(e.w)} ${f(e.h)}" style="${FILL}overflow:visible;display:none" aria-hidden="true">` +
            `<path d="${happyArc(e)}" fill="none" stroke="${ink}" stroke-width="${f(e.w * validate_ts_1.HAPPY_ARC.stroke)}" stroke-linecap="round"/></svg>` +
            // Every look between the pill and the arc: its outline is written each frame it changes.
            `<svg data-morph viewBox="${f(e.x - e.w / 2)} ${f(e.y - e.h / 2)} ${f(e.w)} ${f(e.h)}" style="${FILL}overflow:visible;display:none" aria-hidden="true">` +
            `<path fill="${ink}"/></svg>` +
            `</div>`);
    });
    return (`<div data-avatar-scene="${p.id}" style="position:relative;width:100%;height:100%;container-type:size">` +
        // Ribbons behind the body; they and the marks are written each frame they show.
        overlay('back') +
        // will-change pins the slices' raster scale: without it every hop and squash re-rasterizes each slice.
        `<div data-motion style="${FILL}will-change:transform;transform-origin:${u((b.minX + b.maxX) / 2)} ${u(b.maxY)}">` +
        `<div data-view style="${FILL}transform-style:preserve-3d;transform-origin:${u(cx)} ${u(cy)}">` +
        stack('z') + stack('x') + eyes.join('') +
        `</div></div>` +
        overlay('front') +
        `</div>`);
}
const r4 = (n) => Math.round(n * 10000) / 10000;
/** Closest on-screen spacing, CSS px, between cross-sections a small live avatar keeps. */
const SLICE_GAP_PX = 0.75;
/**
 * Per slice of a stack, in markup order: whether it is kept at this rendered size. Within each part,
 * slices closer than SLICE_GAP_PX to the last kept one are dropped; the outermost always stay, and
 * so does the core, which sliceCull relies on to cover the inset slices it hides.
 */
function sliceDetail(p, stack, size) {
    const px = Number.isFinite(size) && size > 0 ? Math.round(size) : 0;
    const key = `${stack}${px}`;
    let keep = p.detail.get(key);
    if (keep)
        return keep;
    const gap = px ? (SLICE_GAP_PX * 100) / px : 0;
    keep = p.vol.parts.flatMap((part) => {
        const slices = stack === 'z' ? part.zSlices : part.xSlices;
        let last = -Infinity;
        return slices.map((s, j) => {
            const core = s.axis === 'z' && s.at === 0 && s.inset === 0;
            const kept = core || j === 0 || j === slices.length - 1 || s.at - last >= gap;
            if (kept)
                last = s.at;
            return kept;
        });
    });
    if (p.detail.size >= 32)
        p.detail.clear();
    p.detail.set(key, keep);
    return keep;
}
/** Per-frame CSS for a mounted scene. Pure and cheap: no geometry is rebuilt. */
function sceneFrame(definition, options = {}) {
    const p = prepare(definition, depthOption(options));
    const pose = poseOf(p, options);
    const v = viewBasis(pose.yaw, pose.pitch);
    const states = eyeStates(p, pose);
    const stack = activeStack(v);
    const drawn = sliceCull(v);
    const kept = sliceDetail(p, stack, options.size);
    const fx = effectsOf(p, pose, options);
    const piece = (front) => fx.ribbons.filter((r) => r.front === front).map((r) => ribbonSvg(r.d, r.gradient)).join('');
    let k = 0;
    return {
        scene: p.id,
        motion: `translate(0,${u(pose.lift)}) rotate(${f(pose.roll)}deg) scale(${r4(pose.sx)},${r4(pose.sy)})`,
        view: (fx.body < 1 ? `scale(${r4(fx.body)}) ` : '') + `rotateX(${r4(pose.pitch)}rad) rotateY(${r4(pose.yaw)}rad)`,
        body: fx.body,
        back: piece(false),
        front: piece(true) + fx.marks.map((mark) => `<path d="${esc(mark.d)}" transform="${mat(mark.matrix)}"/>`).join(''),
        stack,
        slices: p.vol.parts.flatMap((part) => (stack === 'z' ? part.zSlices : part.xSlices).map((s) => kept[k++] && drawn(s))),
        eyes: states.map((e, i) => ({
            visible: eyeVisible(v, p.vol.eyePlanes[i]),
            happy: e.plain === 'arc',
            transform: `${eyePlaneCss(p.vol.eyePlanes[i])} translate(${u(e.dx)},${u(e.dy)})`,
            pill: `translateY(${u(e.shift)}) scaleY(${r4(e.open / e.h)})`,
            d: e.plain === null ? (0, eyes_ts_1.eyePath)(e.look, eyeSpot(e, false)) : '',
        })),
    };
}

})(__mods["render.js"], __mods["render.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MOOD_MS = void 0;
exports.moodProgress = moodProgress;
exports.settleMood = settleMood;
/** Length of a mood change, ms. */
exports.MOOD_MS = 420;
const smooth = (t) => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
};
/** Eased progress of a mood change from elapsed time (smoothstep, clamped). */
function moodProgress(elapsedMs) {
    return smooth(elapsedMs / exports.MOOD_MS);
}
/**
 * What a new mood change eases in from: the mood on screen with any change
 * still under way frozen at its progress, so the pose continues from exactly
 * where it is. Older changes whose share has all but faded (or beyond a few
 * levels) are dropped, so rapid clicking never grows the chain.
 */
function settleMood(state, share = 1, depth = 0) {
    const b = state.blend;
    if (!b)
        return state;
    const { blend: _, ...settled } = state;
    const rest = share * (1 - b.t);
    if (rest < 0.02 || depth >= 3)
        return settled;
    return { ...settled, blend: { from: typeof b.from === 'string' ? b.from : settleMood(b.from, rest, depth + 1), t: b.t } };
}

})(__mods["mood.js"], __mods["mood.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
/**
 * Cursor following, as pure functions the frame loop steps once per frame.
 *
 * The pointer is mapped to a look direction from the avatar's eyes (not its
 * box center, so a pointer level with the eyes reads as level): radial
 * (diagonals are no stronger than straight lines) and soft, so it uses most of
 * the (small) range across the stage around the avatar and saturates gently
 * beyond it. `attention` fades the whole response in and out, so the eyes and
 * the body's turn hand over to idle motion without a jump.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.REST = void 0;
exports.pointerGaze = pointerGaze;
exports.followStep = followStep;
exports.followGaze = followGaze;
exports.REST = { x: 0, y: 0, attention: 0 };
/** Time constant of the look easing, seconds: quick enough to track a moving pointer. */
const TAU = 0.12;
/**
 * Attention fades in and out more slowly, so taking up a target, losing it
 * (pointer leaves, follow toggled off) or settling back into the resting turn
 * is an unhurried turn rather than a snap.
 */
const ATTEND_TAU = 0.3;
/** Pointer distance, in avatar sizes, at which the look is at tanh(1) ≈ 76% of full. */
const REACH = 1;
/** Small avatars still get a usable reach, CSS px. */
const MIN_SIZE = 160;
/**
 * Look direction (-1..1, x right, y down) toward a viewport point, from the
 * avatar's bounding box. `origin` is where the look starts, as a fraction of
 * the box (the eyes; default the center).
 */
function pointerGaze(pointer, box, origin = { x: 0.5, y: 0.5 }) {
    const reach = Math.max(box.width, box.height, MIN_SIZE) * REACH;
    const dx = (pointer.x - (box.left + box.width * origin.x)) / reach;
    const dy = (pointer.y - (box.top + box.height * origin.y)) / reach;
    const m = Math.hypot(dx, dy);
    if (!Number.isFinite(m) || m < 1e-9)
        return { x: 0, y: 0 };
    const k = Math.tanh(m) / m;
    return { x: dx * k, y: dy * k };
}
/**
 * One easing step toward `target` (null = not following: back to rest).
 * Frame-rate independent; reduced motion snaps. Returns the next state and
 * whether it still needs frames.
 */
function followStep(state, target, dt, reduced) {
    const goal = target ? { x: target.x, y: target.y, attention: 1 } : exports.REST;
    const step = Math.max(0, Math.min(dt, 0.1));
    const ease = (tau) => (reduced ? 1 : 1 - Math.exp(-step / tau));
    // Losing the target relaxes the look at the unhurried attention rate, as one movement.
    const k = ease(target ? TAU : ATTEND_TAU);
    const next = {
        x: state.x + (goal.x - state.x) * k,
        y: state.y + (goal.y - state.y) * k,
        attention: state.attention + (goal.attention - state.attention) * ease(ATTEND_TAU),
    };
    const moving = Math.abs(goal.x - next.x) > 0.002 || Math.abs(goal.y - next.y) > 0.002 || Math.abs(goal.attention - next.attention) > 0.002;
    return { state: moving ? next : goal, moving };
}
/**
 * The pose's look target for a follow state, nothing at all once at rest.
 * Attention eased through a smoothstep is the weight, so the turn starts and
 * ends gently rather than at full speed.
 */
function followGaze(state) {
    const a = Math.min(1, Math.max(0, state.attention));
    return a > 0 ? { x: state.x, y: state.y, weight: a * a * (3 - 2 * a) } : undefined;
}

})(__mods["follow.js"], __mods["follow.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAnimator = createAnimator;
/**
 * The per-avatar state a live renderer keeps between frames, independent of
 * any platform: the eased look toward a target (follow.ts) and the eased
 * change between states and moods (mood.ts). Feed it once per frame; it
 * returns the `gaze`, `motionBlend` and `stateAge` render options for that
 * frame and whether it is still easing.
 */
const follow_ts_1 = __req("follow.js");
const motion_ts_1 = __req("motion.js");
const mood_ts_1 = __req("mood.js");
function createAnimator() {
    let follow = follow_ts_1.REST;
    let last = null;
    // What is on screen, when its change began and when its state began.
    let shown = null;
    return {
        step({ now, target, hold = false, reducedMotion, ...given }) {
            const dt = last === null ? 0 : (now - last) / 1000;
            last = now;
            let moving = false;
            if (!hold)
                ({ state: follow, moving } = (0, follow_ts_1.followStep)(follow, target, dt, reducedMotion));
            // A new state or mood eases in from the pose on screen (a change under way included); reduced motion switches at once.
            const { state, mood } = (0, motion_ts_1.lookOf)(given);
            const same = shown !== null && (0, motion_ts_1.stateId)(state) === (0, motion_ts_1.stateId)(shown.state);
            // The same state given again may be a newer definition of it: that one is on screen from now on.
            if (shown && same)
                shown.state = state;
            if (shown && (!same || mood !== shown.mood)) {
                const before = {
                    state: shown.state,
                    mood: shown.mood,
                    age: (now - shown.began) / 1000,
                    blend: shown.blend && { from: shown.blend.from, t: (0, mood_ts_1.moodProgress)(now - shown.since) },
                };
                shown = {
                    state,
                    mood,
                    blend: reducedMotion ? undefined : { from: (0, mood_ts_1.settleMood)(before), t: 0 },
                    since: now,
                    began: same ? shown.began : now,
                };
            }
            // An avatar that mounts done starts it at rest, as if it had just finished celebrating; any
            // other state starts afresh (a working bot's first sweep comes a second or two in).
            const startAge = (0, motion_ts_1.stateDefinition)(state).startAge;
            shown !== null && shown !== void 0 ? shown : (shown = { state, mood, since: now, began: now - (Number.isFinite(startAge) ? Math.max(0, startAge) : 0) * 1000 });
            const t = reducedMotion ? 1 : (0, mood_ts_1.moodProgress)(now - shown.since);
            let motionBlend;
            if (shown.blend && t < 1)
                motionBlend = { from: shown.blend.from, t };
            else
                shown.blend = undefined;
            return { gaze: (0, follow_ts_1.followGaze)(follow), motionBlend, stateAge: (now - shown.began) / 1000, moving: moving || motionBlend !== undefined };
        },
        reset() {
            follow = follow_ts_1.REST;
            last = null;
            shown = null;
        },
    };
}

})(__mods["animator.js"], __mods["animator.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.examples = void 0;
exports.getExample = getExample;
/**
 * Starter avatars, produced with the generate-avatar design prompt. The
 * face-bearing part is always the dominant mass, so the enlarged runtime eyes
 * keep visible room (see faceRoom in volume.ts), and accessories stay small by
 * their outer extent, hollow loops included. Outlines wind clockwise;
 * holes (handles, loops) wind counter-clockwise so the nonzero fill rule cuts
 * them. Tests keep these equal to the skill's example run and the examples in
 * skills/generate-avatar/references/system-prompt.md.
 */
exports.examples = [
    // Front view: one squat body; the face sits on the wide center above the grips.
    {
        version: 1,
        id: 'controller',
        name: 'Controller',
        body: {
            path: 'M28 22C38 20 44 23 50 23C56 23 62 20 72 22C84 24 90 34 91 48C92 62 91 76 82 80C75 83 69 78 66 72C63 67 58 66 50 66C42 66 37 67 34 72C31 78 25 83 18 80C9 76 8 62 9 48C10 34 16 24 28 22Z',
        },
        eyes: { x: 50, y: 42, spacing: 16, scale: 1.05 },
    },
    // Side view, mirror-symmetric about y 50 so it turns as a bar with round plates: two weight tiers a side and a soft bar end.
    {
        version: 1,
        id: 'barbell',
        name: 'Barbell',
        body: {
            path: 'M12 41H12A4 4 0 0 1 16 45V55A4 4 0 0 1 12 59H12A4 4 0 0 1 8 55V45A4 4 0 0 1 12 41Z' +
                'M18 29H18A4 4 0 0 1 22 33V67A4 4 0 0 1 18 71H18A4 4 0 0 1 14 67V33A4 4 0 0 1 18 29Z' +
                'M26 17H26A5 5 0 0 1 31 22V78A5 5 0 0 1 26 83H26A5 5 0 0 1 21 78V22A5 5 0 0 1 26 17Z' +
                'M38 33H62A10 10 0 0 1 72 43V57A10 10 0 0 1 62 67H38A10 10 0 0 1 28 57V43A10 10 0 0 1 38 33Z' +
                'M74 17H74A5 5 0 0 1 79 22V78A5 5 0 0 1 74 83H74A5 5 0 0 1 69 78V22A5 5 0 0 1 74 17Z' +
                'M82 29H82A4 4 0 0 1 86 33V67A4 4 0 0 1 82 71H82A4 4 0 0 1 78 67V33A4 4 0 0 1 82 29Z' +
                'M88 41H88A4 4 0 0 1 92 45V55A4 4 0 0 1 88 59H88A4 4 0 0 1 84 55V45A4 4 0 0 1 88 41Z',
        },
        eyes: { x: 50, y: 50, spacing: 15, scale: 1.05 },
    },
    // Side view: the cup carries the face and dominates; a compact handle loop stays a see-through cut-out.
    {
        version: 1,
        id: 'mug',
        name: 'Mug',
        body: {
            path: 'M22 20H62C67 20 70 23 70 28V72C70 80 64 86 56 86H28C20 86 14 80 14 72V28C14 23 17 20 22 20Z' +
                'M68 36C80 34 87 42 87 53C87 64 80 72 68 70Z' +
                'M69 45L69 61C75.5 62 79 58.5 79 53C79 47.5 76 44 69 45Z',
        },
        eyes: { x: 42, y: 49, spacing: 16, scale: 1.15 },
    },
    // Front view: a big round globe for the face; its neck runs flush into a straight base (one smooth outline), then a clear step down to the contact cap.
    {
        version: 1,
        id: 'lightbulb',
        name: 'Lightbulb',
        body: {
            path: 'M36 72V66C36 60 18 55 18 40A32 32 0 0 1 82 40C82 55 64 60 64 66V72Z' +
                'M36 68H64V77A4 4 0 0 1 60 81H40A4 4 0 0 1 36 77Z' +
                'M43 78H57V84A4 4 0 0 1 53 88H47A4 4 0 0 1 43 84Z',
        },
        eyes: { x: 50, y: 40, spacing: 17, scale: 1.2 },
    },
    // A wide speech bubble with a small tail.
    {
        version: 1,
        id: 'chat',
        name: 'Chat',
        body: {
            path: 'M28 14H72C82 14 90 22 90 32V54C90 64 82 72 72 72H42L25 86C23.5 87.3 21.5 86 22.3 84L27 71.5C17 70 10 63 10 54V32C10 22 18 14 28 14Z',
        },
        eyes: { x: 50, y: 42, spacing: 18, scale: 1.25 },
    },
    // Side view: a big pot (rim + tapered body) hosts the face; a stem with a small bud and two curving leaf blades that taper to soft tips.
    {
        version: 1,
        id: 'sprout',
        name: 'Sprout',
        body: {
            path: 'M49.5 19H50.5A3 3 0 0 1 53.5 22V46H46.5V22A3 3 0 0 1 49.5 19Z' +
                'M49 38C36 41 22.5 36 17.6 23.4A1.4 1.4 0 0 1 18.4 21.6C29 17.5 41.5 21.5 49 34Z' +
                'M51 30C57 14.5 72 8.5 82.6 11.8A1.4 1.4 0 0 1 83.5 13.4C80.5 27.5 66 35.5 51 34Z' +
                'M24 44H76A4 4 0 0 1 80 48V54A4 4 0 0 1 76 58H24A4 4 0 0 1 20 54V48A4 4 0 0 1 24 44Z' +
                'M24 56H76L71 84C70.4 87.5 68 90 64.5 90H35.5C32 90 29.6 87.5 29 84Z',
        },
        eyes: { x: 50, y: 71, spacing: 16, scale: 1.05 },
    },
    // Side view: a big can body hosts the face; a small rear handle loop, joined to the body at both ends, and a short spout name it.
    {
        version: 1,
        id: 'watering-can',
        name: 'Watering Can',
        body: {
            path: 'M32 38H62C68 38 71 41 72 47L74 76C74.5 82 70 86 64 86H30C24 86 19.5 82 20 76L22 47C23 41 26 38 32 38Z' +
                'M23 63C14 63 8.5 57 8.5 48C8.5 37 13 30.5 19 30.5C25 30.5 28.5 34 30 39.5L26 52Z' +
                'M23.5 42C22 38 20 36 17.5 36C15 36 14 41 14 48C14 54 16 57.5 22 58L23.5 47Z' +
                'M69 66C75 61 78 55 80 46.5L88 49.5C85 62 80 73 72 81Z' +
                'M78.7 43A7 4.5 25 0 1 91.3 49A7 4.5 25 0 1 78.7 43Z',
        },
        eyes: { x: 47, y: 61, spacing: 16, scale: 1.15 },
    },
];
function getExample(id) {
    return exports.examples.find((e) => e.id === id);
}

})(__mods["examples.js"], __mods["examples.js"].exports, function (k) { return __req(k); });
(function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getExample = exports.examples = exports.createAnimator = exports.pointerGaze = exports.followStep = exports.followGaze = exports.REST = exports.settleMood = exports.moodProgress = exports.MOOD_MS = exports.stateDefinition = exports.resolveLook = exports.isState = exports.isMood = exports.computePose = exports.blendPoses = exports.STATES = exports.MOODS = exports.DONE_TURN_S = exports.DONE_CYCLE_S = exports.BASE_YAW = exports.BASE_PITCH = exports.DEFAULT_EYE_COLOR = exports.DEFAULT_DEPTH = exports.DEFAULT_COLOR = exports.sceneFrame = exports.renderAvatarScene = exports.renderAvatarSvg = exports.avatarFrame = exports.validateAvatar = void 0;
var validate_ts_1 = __req("validate.js");
Object.defineProperty(exports, "validateAvatar", { enumerable: true, get: function () { return validate_ts_1.validateAvatar; } });
var render_ts_1 = __req("render.js");
Object.defineProperty(exports, "avatarFrame", { enumerable: true, get: function () { return render_ts_1.avatarFrame; } });
Object.defineProperty(exports, "renderAvatarSvg", { enumerable: true, get: function () { return render_ts_1.renderAvatarSvg; } });
Object.defineProperty(exports, "renderAvatarScene", { enumerable: true, get: function () { return render_ts_1.renderAvatarScene; } });
Object.defineProperty(exports, "sceneFrame", { enumerable: true, get: function () { return render_ts_1.sceneFrame; } });
Object.defineProperty(exports, "DEFAULT_COLOR", { enumerable: true, get: function () { return render_ts_1.DEFAULT_COLOR; } });
Object.defineProperty(exports, "DEFAULT_DEPTH", { enumerable: true, get: function () { return render_ts_1.DEFAULT_DEPTH; } });
Object.defineProperty(exports, "DEFAULT_EYE_COLOR", { enumerable: true, get: function () { return render_ts_1.DEFAULT_EYE_COLOR; } });
var motion_ts_1 = __req("motion.js");
Object.defineProperty(exports, "BASE_PITCH", { enumerable: true, get: function () { return motion_ts_1.BASE_PITCH; } });
Object.defineProperty(exports, "BASE_YAW", { enumerable: true, get: function () { return motion_ts_1.BASE_YAW; } });
Object.defineProperty(exports, "DONE_CYCLE_S", { enumerable: true, get: function () { return motion_ts_1.DONE_CYCLE_S; } });
Object.defineProperty(exports, "DONE_TURN_S", { enumerable: true, get: function () { return motion_ts_1.DONE_TURN_S; } });
Object.defineProperty(exports, "MOODS", { enumerable: true, get: function () { return motion_ts_1.MOODS; } });
Object.defineProperty(exports, "STATES", { enumerable: true, get: function () { return motion_ts_1.STATES; } });
Object.defineProperty(exports, "blendPoses", { enumerable: true, get: function () { return motion_ts_1.blendPoses; } });
Object.defineProperty(exports, "computePose", { enumerable: true, get: function () { return motion_ts_1.computePose; } });
Object.defineProperty(exports, "isMood", { enumerable: true, get: function () { return motion_ts_1.isMood; } });
Object.defineProperty(exports, "isState", { enumerable: true, get: function () { return motion_ts_1.isState; } });
Object.defineProperty(exports, "resolveLook", { enumerable: true, get: function () { return motion_ts_1.resolveLook; } });
Object.defineProperty(exports, "stateDefinition", { enumerable: true, get: function () { return motion_ts_1.stateDefinition; } });
var mood_ts_1 = __req("mood.js");
Object.defineProperty(exports, "MOOD_MS", { enumerable: true, get: function () { return mood_ts_1.MOOD_MS; } });
Object.defineProperty(exports, "moodProgress", { enumerable: true, get: function () { return mood_ts_1.moodProgress; } });
Object.defineProperty(exports, "settleMood", { enumerable: true, get: function () { return mood_ts_1.settleMood; } });
var follow_ts_1 = __req("follow.js");
Object.defineProperty(exports, "REST", { enumerable: true, get: function () { return follow_ts_1.REST; } });
Object.defineProperty(exports, "followGaze", { enumerable: true, get: function () { return follow_ts_1.followGaze; } });
Object.defineProperty(exports, "followStep", { enumerable: true, get: function () { return follow_ts_1.followStep; } });
Object.defineProperty(exports, "pointerGaze", { enumerable: true, get: function () { return follow_ts_1.pointerGaze; } });
var animator_ts_1 = __req("animator.js");
Object.defineProperty(exports, "createAnimator", { enumerable: true, get: function () { return animator_ts_1.createAnimator; } });
var examples_ts_1 = __req("examples.js");
Object.defineProperty(exports, "examples", { enumerable: true, get: function () { return examples_ts_1.examples; } });
Object.defineProperty(exports, "getExample", { enumerable: true, get: function () { return examples_ts_1.getExample; } });

})(__mods["index.js"], __mods["index.js"].exports, function (k) { return __req(k); });
return __req("index.js");
})();