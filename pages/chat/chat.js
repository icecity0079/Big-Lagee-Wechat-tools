/**
 * 吉伊通信 // JIYI COMMS — 动态循环头像
 *
 * 单头像循环播放：
 *   1. 默认圆形头像（bloub shape = cercle）
 *   2. 每 5 秒切换一个表情（16 种），表情全部循环完
 *   3. 继续每 5 秒切换一个状态（17 种），状态全部循环完
 *   4. 回到表情，如此无限循环
 *   5. 点击屏幕只切换「头像类型」（8 种形状），不打断上面的循环进度，
 *      下一格继续用新形状按当前顺序播放
 *   6. 头像尺寸 = min(屏宽, 屏高) * 0.8（px）
 */
const CYAN = '#22d3ee'        // 赛博青（身体/描边）
const PAPER = '#0b1020'       // 深色底（眼睛/背景）
const INTERVAL = 5000         // 每格 5 秒

// 头像类型（形状）——点击屏幕循环切换，默认圆形
const SHAPES = [
  { id: 'cercle', name: '圆形' },
  { id: 'galet', name: '鹅卵石' },
  { id: 'squircle', name: '圆角方' },
  { id: 'capsule', name: '胶囊' },
  { id: 'triangle', name: '三角' },
  { id: 'hexagone', name: '六边形' },
  { id: 'nuage', name: '云朵' },
  { id: 'goutte', name: '水滴' }
]

// 16 种表情（bloub expression，友好别名）
const EXPRESSIONS = [
  { id: 'neutral', name: '平静' }, { id: 'attentive', name: '专注' },
  { id: 'surprised', name: '惊讶' }, { id: 'excited', name: '兴奋' },
  { id: 'happy', name: '开心' }, { id: 'grin', name: '咧嘴' },
  { id: 'angry', name: '愤怒' }, { id: 'sad', name: '悲伤' },
  { id: 'scared', name: '害怕' }, { id: 'suspicious', name: '怀疑' },
  { id: 'confused', name: '困惑' }, { id: 'curious', name: '好奇' },
  { id: 'proud', name: '骄傲' }, { id: 'shy', name: '害羞' },
  { id: 'bored', name: '无聊' }, { id: 'sleepy', name: '困倦' }
]

// 17 种统一状态
const STATES = [
  { id: 'idle', name: '空闲' }, { id: 'thinking', name: '思考' },
  { id: 'working', name: '执行' }, { id: 'waiting', name: '等待' },
  { id: 'blocked', name: '受阻' }, { id: 'done', name: '完成' },
  { id: 'happy', name: '开心' }, { id: 'error', name: '出错' },
  { id: 'listening', name: '聆听' }, { id: 'wink', name: '眨眼' },
  { id: 'sleep', name: '休眠' }, { id: 'alert', name: '提醒' },
  { id: 'notify', name: '通知' }, { id: 'orbit', name: '环绕' },
  { id: 'swirl', name: '旋涡' }, { id: 'burst', name: '绽放' },
  { id: 'comet', name: '彗星' }
]

// 完整循环序列：表情段（表情变化、状态保持 idle）→ 状态段（状态变化、表情保持 neutral）
const CYCLE = []
EXPRESSIONS.forEach(e => CYCLE.push({ phase: 'expr', ...e }))
STATES.forEach(s => CYCLE.push({ phase: 'state', ...s }))

function pad2(n) { return n < 10 ? '0' + n : '' + n }

Page({
  data: {
    ink: CYAN,
    paper: PAPER,
    shape: 'cercle',
    shapeName: '圆形',
    expression: 'neutral',
    state: 'idle',
    avatarSize: 300,
    phaseText: 'EXPRESSION // 表情',
    currentName: '平静',
    progress: '01 / ' + CYCLE.length,
    hint: '点击屏幕切换头像类型'
  },

  onLoad() {
    // 头像尺寸 = min(屏宽, 屏高) * 0.8
    let w = 375, h = 812
    try {
      const info = (wx.getWindowInfo && wx.getWindowInfo()) ||
        (wx.getSystemInfoSync && wx.getSystemInfoSync()) || {}
      w = info.windowWidth || w
      h = info.windowHeight || h
    } catch (e) {}
    const size = Math.round(Math.min(w, h) * 0.8)
    this.setData({ avatarSize: size })

    this._cycleIdx = 0
    this._shapeIdx = 0
    this._applyCycle()
  },

  onShow() { this._start() },
  onHide() { this._stop() },
  onUnload() { this._stop() },

  _start() {
    this._stop()
    this._timer = setInterval(() => this._next(), INTERVAL)
  },

  _stop() {
    if (this._timer) { clearInterval(this._timer); this._timer = null }
  },

  // 每 5 秒推进一格，走完整个序列后回到起点
  _next() {
    this._cycleIdx = (this._cycleIdx + 1) % CYCLE.length
    this._applyCycle()
  },

  // 把当前序列项应用到组件属性（只下发真正变化的字段，避免无谓重绘）
  _applyCycle() {
    const item = CYCLE[this._cycleIdx]
    const isExpr = item.phase === 'expr'
    const expr = isExpr ? item.id : 'neutral'
    const state = isExpr ? 'idle' : item.id
    const patch = {
      phaseText: isExpr ? 'EXPRESSION // 表情' : 'STATE // 状态',
      currentName: item.name,
      progress: pad2(this._cycleIdx + 1) + ' / ' + CYCLE.length
    }
    if (expr !== this.data.expression) patch.expression = expr
    if (state !== this.data.state) patch.state = state
    this.setData(patch)
  },

  // 点击屏幕：只切换形状，不动 _cycleIdx / 定时器 —— 循环进度与顺序完全保留
  onTap() {
    this._shapeIdx = (this._shapeIdx + 1) % SHAPES.length
    const sh = SHAPES[this._shapeIdx]
    this.setData({ shape: sh.id, shapeName: sh.name })
  }
})
