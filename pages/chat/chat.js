/**
 * 吉伊通信 // JIYI COMMS
 * 调用 bot-avatar 双引擎组件，以赛博青色在黑底上陈列「所有表情」。
 * - oba 引擎：16 个官方头像定义（book / brain / ... / witch-hat）
 * - bloub 引擎：16 种表情（neutre / attentif / ... / somnolent）
 * 全部使用 still 静态帧模式，避免几十个 canvas 同时跑动画导致卡顿。
 */
const CYAN = '#22d3ee'       // 赛博青（身体）
const CYAN_EYE = '#0b1020'   // 深色眼睛/背景

// oba 头像定义 → 中文名
const OBA_DEFS = [
  { id: 'book', name: '书' }, { id: 'brain', name: '大脑' },
  { id: 'bull', name: '牛' }, { id: 'bunny', name: '兔' },
  { id: 'camera', name: '相机' }, { id: 'cat', name: '猫' },
  { id: 'cloud', name: '云' }, { id: 'egg', name: '蛋' },
  { id: 'ghost', name: '幽灵' }, { id: 'magnifier', name: '放大镜' },
  { id: 'paint-brush', name: '画笔' }, { id: 'palette', name: '调色盘' },
  { id: 'rocket', name: '火箭' }, { id: 'shield', name: '护盾' },
  { id: 'star', name: '星' }, { id: 'witch-hat', name: '女巫帽' }
]

// bloub 16 种表情 → 友好别名（api.js 支持）与中文名
const BLOUB_EXPR = [
  { id: 'neutral', name: '平静' }, { id: 'attentive', name: '专注' },
  { id: 'surprised', name: '惊讶' }, { id: 'excited', name: '兴奋' },
  { id: 'happy', name: '开心' }, { id: 'grin', name: '咧嘴' },
  { id: 'angry', name: '愤怒' }, { id: 'sad', name: '悲伤' },
  { id: 'scared', name: '害怕' }, { id: 'suspicious', name: '怀疑' },
  { id: 'confused', name: '困惑' }, { id: 'curious', name: '好奇' },
  { id: 'proud', name: '骄傲' }, { id: 'shy', name: '害羞' },
  { id: 'bored', name: '无聊' }, { id: 'sleepy', name: '困倦' }
]

// oba 17 种统一状态 → 中文名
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

Page({
  data: {
    color: CYAN,
    eyeColor: CYAN_EYE,
    ink: CYAN,
    paper: CYAN_EYE,
    size: 92,
    obaDefs: OBA_DEFS.map(d => ({ ...d, color: CYAN, eyeColor: CYAN_EYE, size: 92 })),
    bloubExprs: BLOUB_EXPR.map(e => ({ ...e, ink: CYAN, paper: CYAN_EYE, size: 92 })),
    states: STATES.map(s => ({ ...s, color: CYAN, eyeColor: CYAN_EYE, size: 88 })),
    activeSection: 'oba',
    sections: [
      { key: 'oba', label: '头像库' },
      { key: 'bloub', label: '表情' },
      { key: 'state', label: '状态' }
    ],
    status: 'SYSTEM ONLINE · 全表情已加载'
  },

  switchSection(e) {
    this.setData({ activeSection: e.currentTarget.dataset.key })
  },

  onReady() {
    // 静态帧组件在 ready 时自绘；此处仅更新状态文字。
    this.setData({ status: 'SYSTEM ONLINE · 共 ' +
      (this.data.obaDefs.length + this.data.bloubExprs.length + this.data.states.length) + ' 个表情单元' })
  }
})
