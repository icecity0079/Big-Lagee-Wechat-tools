/**
 * bot-avatar 统一 API 层。
 *
 * 对外只暴露一套状态名、一套控制器方法；内部把 Open Bot Avatar 与 bloub
 * 两套引擎的差异全部隐藏。大模型/业务侧只需 setState('thinking') 这类调用，
 * 不必关心当前用的是哪套引擎。
 *
 * 两套上游项目均为 MIT，详见 THIRD_PARTY_NOTICES.md。
 */
var obaCore = require('./engines/oba.js');
var obaDefs = require('./defs/oba-defs.js');
var bloubBundle = require('./engines/bloub.js');
var bloubEngineMod = { BotEngine: bloubBundle.BotEngine };
var bloubSkins = bloubBundle.skins;
var bloubExpr = bloubBundle.expressions;
var bloubRepere = bloubBundle.repere;

/** 统一状态：前 6 个直接对应大模型对话生命周期，其余为表现力扩展 */
var STATES = [
  'idle', 'thinking', 'working', 'waiting', 'blocked', 'done',
  'happy', 'error', 'listening', 'wink', 'sleep', 'alert', 'notify',
  'orbit', 'swirl', 'burst', 'comet'
];

var STATE_LABELS = {
  idle: '空闲', thinking: '思考中', working: '执行中', waiting: '等待中',
  blocked: '受阻', done: '完成', happy: '开心', error: '出错',
  listening: '聆听中', wink: '眨眼', sleep: '休眠', alert: '提醒',
  notify: '通知', orbit: '环绕', swirl: '旋涡', burst: '绽放', comet: '彗星'
};

/** 统一状态 → Open Bot Avatar 的 state（不支持的表现型状态降级到最接近的语义） */
var TO_OBA_STATE = {
  idle: 'idle', thinking: 'thinking', working: 'working', waiting: 'waiting',
  blocked: 'blocked', done: 'done', happy: 'done', error: 'blocked',
  listening: 'waiting', wink: 'idle', sleep: 'idle', alert: 'thinking',
  notify: 'thinking', orbit: 'idle', swirl: 'idle', burst: 'done', comet: 'working'
};

/** 统一状态 → bloub 的 state id */
var TO_BLOUB_STATE = {
  idle: 'idle', thinking: 'thinking', working: 'play', waiting: 'sleep',
  blocked: 'alert', done: 'wink', happy: 'wink', error: 'exclaim',
  listening: 'wide', wink: 'wink', sleep: 'sleep', alert: 'alert',
  notify: 'notify', orbit: 'orbit', swirl: 'swirl', burst: 'burst', comet: 'comet'
};

/** 友好别名 → bloub 的法语 shape id */
var SHAPE_ALIAS = {
  circle: 'cercle', cercle: 'cercle', pebble: 'galet', galet: 'galet',
  squircle: 'squircle', capsule: 'capsule', triangle: 'triangle',
  hexagon: 'hexagone', hexagone: 'hexagone', cloud: 'nuage', nuage: 'nuage',
  droplet: 'goutte', goutte: 'goutte'
};

/** 友好别名 → bloub 的法语 expression id */
var EXPR_ALIAS = {
  neutral: 'neutre', neutre: 'neutre', attentive: 'attentif', attentif: 'attentif',
  surprised: 'surpris', surpris: 'surpris', excited: 'excite', excite: 'excite',
  happy: 'heureux', heureux: 'heureux', grin: 'hilare', hilare: 'hilare',
  angry: 'colere', colere: 'colere', sad: 'triste', triste: 'triste',
  scared: 'effraye', effraye: 'effraye', suspicious: 'mefiant', mefiant: 'mefiant',
  confused: 'confus', confus: 'confus', curious: 'curieux', curieux: 'curieux',
  proud: 'fier', fier: 'fier', shy: 'timide', timide: 'timide',
  bored: 'blase', blase: 'blase', sleepy: 'somnolent', somnolent: 'somnolent'
};

/** 友好别名 → bloub 的法语 color id */
var COLOR_ALIAS = {
  ink: 'encre', encre: 'encre', brown: 'brun', brun: 'brun', red: 'rouge', rouge: 'rouge',
  orange: 'orange', amber: 'ambre', ambre: 'ambre', green: 'vert', vert: 'vert',
  teal: 'turquoise', turquoise: 'turquoise', blue: 'bleu', bleu: 'bleu',
  purple: 'violet', violet: 'violet', pink: 'rose', rose: 'rose',
  gray: 'gris', grey: 'gris', gris: 'gris', cream: 'creme', creme: 'creme'
};

function normalizeState(s) {
  if (!s) return 'idle';
  var key = String(s).toLowerCase();
  // 兼容上游原生名（如法语表情名、bloub 原生状态）直接用
  return STATES.indexOf(key) >= 0 ? key : 'idle';
}

function resolveDefinition(input) {
  if (!input) return obaDefs.get('mug') || obaCore.getExample('mug');
  if (typeof input === 'string') {
    return obaDefs.get(input) || obaCore.getExample(input) || obaDefs.get('mug') || obaCore.getExample('mug');
  }
  var check = obaCore.validateAvatar(input);
  return check.ok ? check.value : (obaDefs.get('mug') || obaCore.getExample('mug'));
}

/** Open Bot Avatar 控制器 */
function createOba(options) {
  var opts = options || {};
  var def = resolveDefinition(opts.definition);
  var state = normalizeState(opts.state);
  var mood = opts.mood === 'happy' ? 'happy' : 'neutral';
  var target = null; // {x,y} -1..1，来自触点
  var hold = !!opts.still;
  var reduced = !!opts.reducedMotion;
  var color = opts.color || '#ff6a1a';
  var eyeColor = opts.eyeColor || '#151515';
  var depth = opts.depth === undefined ? 6 : opts.depth;
  var animator = obaCore.createAnimator();
  var lastMs = null;

  function isCyber() { return !!(def && def.id === 'cyber'); }

  return {
    kind: 'oba',
    sample: function (timeSec) {
      var timeMs = timeSec * 1000;
      if (lastMs === null) lastMs = timeMs;
      var step = animator.step({
        now: timeMs, target: target, state: TO_OBA_STATE[state], mood: mood,
        hold: hold, reducedMotion: reduced
      });
      var frame = obaCore.avatarFrame(def, {
        color: color, eyeColor: eyeColor, depth: depth,
        time: timeMs / 1000, state: TO_OBA_STATE[state], mood: mood,
        gaze: step.gaze, motionBlend: step.motionBlend,
        stateAge: step.stateAge, reducedMotion: reduced
      });
      return { kind: 'oba', avatarStyle: isCyber() ? 'cyber' : 'normal', frame: frame };
    },
    setState: function (s) { state = normalizeState(s); },
    setMood: function (m) { mood = m === 'happy' ? 'happy' : 'neutral'; },
    setLook: function (x, y) { target = (x === null || x === undefined) ? null : { x: x, y: y }; },
    setDefinition: function (d) { def = resolveDefinition(d); },
    setColor: function (c) { if (c) color = c; },
    setStill: function (v) { hold = !!v; animator.reset(); lastMs = null; },
    setReducedMotion: function (v) { reduced = !!v; },
    setDepth: function (v) { depth = v; },
    getState: function () { return state; },
    getDefinitionIds: function () { return obaDefs.ids(); }
  };
}

/** bloub 控制器 */
function createBloub(options) {
  var opts = options || {};
  var state = normalizeState(opts.state);
  var shapeId = SHAPE_ALIAS[opts.shape] || bloubSkins.DEFAULT_SHAPE;
  var exprId = EXPR_ALIAS[opts.expression] || bloubExpr.DEFAULT_EXPRESSION;
  var shapeRadii = (bloubSkins.SHAPE_BY_ID.get(shapeId) || {}).radii || null;
  var expression = bloubExpr.EXPRESSION_BY_ID.get(exprId) || null;
  var ink = opts.ink || '#0a0a0c';
  var paper = opts.paper || '#ffffff';
  var clock = 0; // 秒，与上游 engine 的时间单位一致
  var engine = new bloubEngineMod.BotEngine(bloubRepere.RAYON, TO_BLOUB_STATE[state], shapeRadii, expression);

  return {
    kind: 'bloub',
    sample: function (timeSec) {
      clock = timeSec;
      return {
        kind: 'bloub',
        frame: engine.sample(clock),
        ink: ink,
        paper: paper,
        scaleRadius: bloubRepere.RAYON
      };
    },
    setState: function (s) { state = normalizeState(s); engine.setState(TO_BLOUB_STATE[state], clock); },
    setMood: function (m) {
      // bloub 没有独立的 mood 轴，happy 落在 wink 上，其余回到当前状态
      engine.setState(m === 'happy' ? 'wink' : TO_BLOUB_STATE[state], clock);
    },
    setLook: function (x, y) {
      if (x === null || x === undefined) { engine.setLook(null, clock); return; }
      var nx = Math.max(-1, Math.min(1, x || 0));
      var ny = Math.max(-1, Math.min(1, y || 0));
      engine.setLook({
        yaw: nx * 0.42, pitch: ny * 0.28,
        mix: 1, spin: 0, wander: 0
      }, clock);
    },
    setShape: function (id) {
      shapeId = SHAPE_ALIAS[id] || bloubSkins.DEFAULT_SHAPE;
      engine.setShape((bloubSkins.SHAPE_BY_ID.get(shapeId) || {}).radii || null, clock);
    },
    setExpression: function (id) {
      exprId = EXPR_ALIAS[id] || bloubExpr.DEFAULT_EXPRESSION;
      engine.setExpression(bloubExpr.EXPRESSION_BY_ID.get(exprId) || null, clock);
    },
    setInk: function (v) { if (v) ink = v; },
    setPaper: function (v) { if (v) paper = v; },
    reset: function (s) { engine.reset(TO_BLOUB_STATE[normalizeState(s || state)], clock); },
    getState: function () { return state; },
    getShapeIds: function () { return bloubSkins.SHAPES.map(function (s) { return s.id; }); },
    getExpressionIds: function () { return bloubExpr.EXPRESSIONS.map(function (e) { return e.id; }); }
  };
}

function createController(engine, options) {
  if (engine === 'bloub') return createBloub(options);
  // 赛博眼是 oba 家族的一个头像（definition="cyber"），不是独立引擎。
  // engine="cyber" 仅作为旧用法兼容别名：默认把头像设为 cyber。
  var opts = options || {};
  if (engine === 'cyber' && !opts.definition) {
    opts = Object.assign({}, opts, { definition: 'cyber' });
  }
  return createOba(opts);
}

function availableDefinitions() { return obaDefs.ids(); }
function availableStates() { return STATES.slice(); }
function availableShapes() { return bloubSkins.SHAPES.map(function (s) { return s.id; }); }
function availableExpressions() { return bloubExpr.EXPRESSIONS.map(function (e) { return e.id; }); }

module.exports = {
  STATES: STATES,
  STATE_LABELS: STATE_LABELS,
  createController: createController,
  normalizeState: normalizeState,
  resolveDefinition: resolveDefinition,
  availableDefinitions: availableDefinitions,
  availableStates: availableStates,
  availableShapes: availableShapes,
  availableExpressions: availableExpressions,
  TO_OBA_STATE: TO_OBA_STATE,
  TO_BLOUB_STATE: TO_BLOUB_STATE
};
