/**
 * bot-avatar —— 面向大模型机器人的统一表情控制组件
 *
 * 对外只用 state / mood 两个属性即可驱动两套引擎；也支持通过
 * selectComponent('#...').setState('thinking') 命令式控制。
 */
var api = require('./api.js');
var obaRenderer = require('./renderers/oba.js');
var bloubRenderer = require('./renderers/bloub.js');
var cyberRenderer = require('./renderers/cyber.js');

var seq = 0;

Component({
  options: { multipleSlots: false },
  properties: {
    /** 'oba' / 'bloub'；cyber 为旧兼容别名，赛博眼请用 definition="cyber" */
    engine: { type: String, value: 'oba' },
    /** 统一状态：idle / thinking / working / waiting / blocked / done / happy / error ... */
    state: { type: String, value: 'idle' },
    /** 'neutral' 或 'happy' */
    mood: { type: String, value: 'neutral' },
    /** oba：头像 id 或完整定义对象（含反色赛博眼 "cyber"） */
    definition: { type: null, value: null },
    /** bloub：形状 id，支持 circle/pebble/hexagon 等友好别名 */
    shape: { type: String, value: 'circle' },
    /** bloub：表情 id，支持 neutral/happy/curious 等友好别名 */
    expression: { type: String, value: 'neutral' },
    color: { type: String, value: '#ff6a1a' },
    /** 眼睛着色。赛博眼头像下默认为赛博青 */
    eyeColor: { type: String, value: '#151515' },
    ink: { type: String, value: '#0a0a0c' },
    paper: { type: String, value: '#ffffff' },
    size: { type: Number, value: 96 },
    /* ---- 赛博眼头像（definition="cyber"）专属 ---- */
    /** 整屏背景色（默认近黑） */
    bg: { type: String, value: '#05070A' },
    /** 两眼合计宽度占画布比例，0..1，默认近全屏 */
    eyeScale: { type: Number, value: 0.78 },
    /** 两眼横向间距比例 */
    spread: { type: Number, value: 0.5 },
    /** 辉光强度，0 关闭 */
    glow: { type: Number, value: 1 },
    /** 整体倾斜角（度） */
    tilt: { type: Number, value: 0 },
    /** 手指在头像上移动时视线跟随 */
    follow: { type: Boolean, value: false },
    /** 静态帧：不跑动画循环，仅在属性变化时重绘 */
    still: { type: Boolean, value: false },
    reducedMotion: { type: Boolean, value: false },
    /** oba 体积深度 0..14 */
    depth: { type: Number, value: 6 },
    /** 活动帧率上限，列表场景建议 24 */
    fps: { type: Number, value: 30 }
  },

  data: {
    canvasId: ''
  },

  lifetimes: {
    created: function () {
      seq += 1;
      this._uid = 'botavatar' + seq;
      this.setData({ canvasId: this._uid });
      this._controller = null;
      this._canvas = null;
      this._ctx = null;
      this._dpr = 1;
      this._elapsed = 0;
      this._lastTs = 0;
      this._lastDraw = 0;
      this._running = false;
      this._sequence = null;
      this._seqIndex = -1;
      this._seqEnd = 0;
      this._playing = false;
      this._rect = null;
    },
    ready: function () {
      this._init();
    },
    detached: function () {
      this._running = false;
      this._controller = null;
      this._canvas = null;
      this._ctx = null;
    }
  },

  observers: {
    'engine, definition, shape, expression, color, eyeColor, ink, paper, depth': function () {
      this._rebuild();
    },
    'state, mood, still, reducedMotion': function () {
      this._applyProps();
    },
    'size': function (size) {
      this._resize(size);
    },
    'bg, eyeScale, spread, glow, tilt': function () {
      if (this.data.still) this._draw();
    },
    'follow': function (follow) {
      if (!follow && this._controller) this._controller.setLook(null, null);
    }
  },

  methods: {
    _init: function () {
      var self = this;
      var query = this.createSelectorQuery().in(this);
      query.select('#' + this._uid).fields({ node: true, size: true }).exec(function (res) {
        if (!res || !res[0] || !res[0].node) {
          self.triggerEvent('error', { message: 'canvas node not available' });
          return;
        }
        var canvas = res[0].node;
        var ctx = canvas.getContext('2d');
        var dpr = (wx.getSystemInfoSync().pixelRatio || 1);
        self._canvas = canvas;
        self._ctx = ctx;
        self._dpr = dpr;
        self._resize(self.data.size);
        self._rebuild();
        self.triggerEvent('ready', { engine: self.data.engine });
        if (!self.data.still) self._start();
        else self._draw();
      });
      // 触摸跟随需要组件在屏幕上的位置；位置变化不频繁，缓存即可
      this.createSelectorQuery().in(this).select('#' + this._uid).boundingClientRect().exec(function (r) {
        if (r && r[0]) self._rect = r[0];
      });
    },

    _resize: function (size) {
      if (!this._canvas || !size) return;
      var px = Math.floor(size * this._dpr);
      if (this._canvas.width !== px) {
        this._canvas.width = px;
        this._canvas.height = px;
      }
      this._draw();
    },

    _rebuild: function () {
      if (!this._canvas) return;
      var d = this.data;
      this._controller = api.createController(d.engine, {
        definition: d.definition, state: d.state, mood: d.mood,
        shape: d.shape, expression: d.expression,
        color: d.color, eyeColor: d.eyeColor,
        ink: d.ink, paper: d.paper, depth: d.depth,
        still: d.still, reducedMotion: d.reducedMotion
      });
      this._draw();
    },

    _applyProps: function () {
      if (!this._controller) return;
      var d = this.data;
      this._controller.setState(d.state);
      this._controller.setMood(d.mood);
      if (d.engine === 'bloub') {
        this._controller.setShape(d.shape);
        this._controller.setExpression(d.expression);
        this._controller.setInk(d.ink);
        this._controller.setPaper(d.paper);
      } else {
        this._controller.setDefinition(d.definition);
        this._controller.setColor(d.color);
        this._controller.setDepth(d.depth);
        this._controller.setStill(!!d.still);
        this._controller.setReducedMotion(!!d.reducedMotion);
      }
      if (d.still) this._draw();
    },

    _start: function () {
      if (this._running || !this._canvas) return;
      var self = this;
      this._running = true;
      this._lastTs = 0;
      var tick = function (ts) {
        if (!self._running || !self._canvas) return;
        if (!self._lastTs) self._lastTs = ts;
        // 后台切回来时避免大跳帧
        var dt = Math.min((ts - self._lastTs) / 1000, 0.064);
        self._lastTs = ts;
        self._elapsed += dt;
        if (self._sequence && self._playing && self._elapsed >= self._seqEnd) {
          self._nextBlock();
        }
        var interval = 1000 / Math.max(1, self.data.fps || 30);
        if (ts - self._lastDraw >= interval) {
          self._draw();
          self._lastDraw = ts;
        }
        self._canvas.requestAnimationFrame(tick);
      };
      this._canvas.requestAnimationFrame(tick);
    },

    _nextBlock: function () {
      this._seqIndex += 1;
      if (this._seqIndex >= this._sequence.length) this._seqIndex = 0;
      var block = this._sequence[this._seqIndex];
      if (!block) return;
      var s = api.normalizeState(block.state);
      this._controller.setState(s);
      this.setData({ state: s });
      this._seqEnd = this._elapsed + Math.max(0.1, block.duration || 1);
      this.triggerEvent('statechange', {
        state: s, index: this._seqIndex, label: api.STATE_LABELS[s]
      });
    },

    _draw: function () {
      if (!this._controller || !this._ctx || !this._canvas) return;
      var out = this._controller.sample(this._elapsed);
      var size = this.data.size || 96;
      var cyberOn = (this.data.engine === 'cyber') ||
        (this.data.engine === 'oba' && String(this.data.definition) === 'cyber') ||
        out.avatarStyle === 'cyber';
      if (cyberOn) {
        var d = this.data;
        cyberRenderer.paintFrame(this._ctx, this._canvas, out.frame, size, {
          dpr: this._dpr,
          time: this._elapsed,
          eyeColor: d.eyeColor === '#151515' ? '#00F0FF' : d.eyeColor,
          bg: d.bg,
          eyeScale: d.eyeScale,
          spread: d.spread,
          glow: d.glow,
          tilt: d.tilt
        });
      } else if (out.kind === 'oba') {
        obaRenderer.paintFrame(this._ctx, this._canvas, out.frame, size, this._dpr);
      } else {
        bloubRenderer.paintFrame(
          this._ctx, this._canvas, out.frame, size, this._dpr,
          out.ink, out.paper, out.scaleRadius
        );
      }
    },

    onTouchMove: function (e) {
      if (!this.data.follow || !this._controller || !e.touches || !e.touches[0]) return;
      var rect = this._rect;
      if (!rect || !rect.width) return;
      var p = e.touches[0];
      var x = ((p.clientX - rect.left) / rect.width) * 2 - 1;
      var y = ((p.clientY - rect.top) / rect.height) * 2 - 1;
      this._controller.setLook(
        Math.max(-1, Math.min(1, x)),
        Math.max(-1, Math.min(1, y))
      );
    },

    onTouchEnd: function () {
      if (this._controller) this._controller.setLook(null, null);
    },

    /* ---------------- 对外命令式 API ---------------- */

    setState: function (state) {
      var s = api.normalizeState(state);
      this.setData({ state: s });
      if (this._controller) {
        this._controller.setState(s);
        this._draw();
      }
      this.triggerEvent('statechange', { state: s, label: api.STATE_LABELS[s] });
    },

    setMood: function (mood) {
      this.setData({ mood: mood === 'happy' ? 'happy' : 'neutral' });
      if (this._controller) {
        this._controller.setMood(this.data.mood);
        this._draw();
      }
    },

    setExpression: function (expr) {
      this.setData({ expression: expr });
      if (this._controller && this.data.engine === 'bloub') {
        this._controller.setExpression(expr);
        this._draw();
      }
    },

    setShape: function (shape) {
      this.setData({ shape: shape });
      if (this._controller && this.data.engine === 'bloub') {
        this._controller.setShape(shape);
        this._draw();
      }
    },

    setDefinition: function (def) {
      this.setData({ definition: def });
      if (this._controller && this.data.engine === 'oba') {
        this._controller.setDefinition(def);
        this._draw();
      }
    },

    /** x/y 取值 -1..1；不传则释放视线 */
    setLook: function (x, y) {
      if (this._controller) {
        this._controller.setLook(x, y);
        this._draw();
      }
    },

    /** 播放状态时间线：[{ state: 'thinking', duration: 1.2 }, ...] */
    playSequence: function (blocks) {
      if (!Array.isArray(blocks) || !blocks.length) return false;
      this._sequence = blocks;
      this._seqIndex = -1;
      this._playing = true;
      this._nextBlock();
      if (!this._running) this._start();
      return true;
    },

    stopSequence: function () {
      this._playing = false;
      this._sequence = null;
      this._seqIndex = -1;
    },

    pause: function () { this._playing = false; },
    resume: function () { if (this._sequence) this._playing = true; },

    getStatus: function () {
      return {
        engine: this.data.engine,
        state: this.data.state,
        mood: this.data.mood,
        elapsed: this._elapsed,
        playing: this._playing,
        availableStates: api.availableStates()
      };
    }
  }
});
