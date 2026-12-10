const WEEK = ['日', '一', '二', '三', '四', '五', '六']
const app = getApp()
const lunar = require('../../utils/lunar.js')
const palette = require('../../utils/palette.js')

// 时间颜色（只作用于时间/日期文字，背景保持纯黑便于当夜灯）
// 时间颜色沿用全局统一的 8 色主题
const TIME_COLORS = palette.LIGHT_THEMES

// 星座分界（每月起始日，1 月 1–19 日归摩羯）
const SIGN_START = [
  [1, 20, '水瓶座'], [2, 19, '双鱼座'], [3, 21, '白羊座'], [4, 20, '金牛座'],
  [5, 21, '双子座'], [6, 22, '巨蟹座'], [7, 23, '狮子座'], [8, 23, '处女座'],
  [9, 23, '天秤座'], [10, 24, '天蝎座'], [11, 23, '射手座'], [12, 22, '摩羯座']
]

// 快捷倒计时档位：sec 预计算，模板里直接比较，避免在 WXML 内做乘法
const PRESETS = [
  { min: 1, sec: 60, label: '1 分钟' },
  { min: 5, sec: 300, label: '5 分钟' },
  { min: 10, sec: 600, label: '10 分钟' },
  { min: 30, sec: 1800, label: '30 分钟' }
]

const pad = n => String(n).padStart(2, '0')

// 时间行目标宽度占屏宽的比例。此前用固定 rpx 按「8 字符 ≈ 4.1 倍字号」估算，
// 但真机系统字体的数字宽度差异很大，实际渲染常常明显小于目标，看起来就偏小。
// 现在改为运行时实测文本宽度再反算字号，任何字体下都能精确撑到目标比例。
const TIME_RATIO = 0.90
const TIME_RATIO_SHIFT = 0.72   // 竖屏打开设置面板时收一档，避免压住下方日期块
const TIME_BASE_RPX = 175       // WXSS 静态兜底字号，用于首帧换算基准

// 秒 → 时:分:秒；时位不设上限，长计时也能显示
function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec))
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`
}

// ISO 周数（周一起始，跨年按 ISO 规则归属）
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  return Math.ceil(((t - yearStart) / 86400000 + 1) / 7)
}

function zodiacSign(m, d) {
  let name = '摩羯座'
  for (let i = 0; i < SIGN_START.length; i++) {
    const s = SIGN_START[i]
    if (m > s[0] || (m === s[0] && d >= s[1])) name = s[2]
  }
  return name
}

Page({
  data: {
    time: '',
    ampm: '',        // 12 小时制的「上午 / 下午」标识，24 小时制为空
    dateText: '',
    weekDay: '',
    weekNo: 1,
    signText: '',
    lunarText: '',
    yearText: '',
    termText: '',
    format: 24,
    appTheme: 'dark',

    segTab: 'clock', // clock | timer
    showControl: false,

    timeColors: TIME_COLORS,
    timeColor: '#ffffff',
    timeColorName: '正白',

    landscape: false,   // 默认竖屏
    showBar: true,      // 横屏时可点屏幕隐藏控件
    timeSizeStyle: '',  // 自适应算出的 font-size 内联样式（横屏留空，交给 vh 规则）

    // 计时器
    presets: PRESETS,
    timerValue: 0,          // 当前值：倒计时递减 / 正向计时递增
    timerTotal: 0,          // 起始设定值，重置时回到这里
    timerRunning: false,
    timerPaused: false,
    timerEnded: false,
    timerCountUp: false,    // 设定为 0 时改为正向计时
    timerDisplay: '00:00:00',
    timerLabel: '倒计时',
    timerStatus: '待开始',
    setH: '', setM: '', setS: ''
  },

  onLoad() {
    this._dayKey = ''
    this.tick()
    this._timer = setInterval(() => this.tick(), 1000)
    this._countdown = null
    wx.setKeepScreenOn({ keepScreenOn: true })
  },

  onReady() { this.fitTime() },

  onShow() { this.setData({ appTheme: app.getTheme() }, () => this.fitTime()) },

  /**
   * 首帧标定一次「字号 → 文本宽度」的比例系数，之后所有状态切换纯计算，
   * 不再重复测量 DOM：避免 setData 渲染异步导致字号逐次漂移，也避免闪烁。
   * 真机数字字体偏窄时系数更小，算出的字号会自动放大，视觉不再偏小。
   * 横屏整页旋转后 SelectorQuery 坐标受 transform 影响，交给 WXSS 的 vh 档位。
   */
  fitTime() {
    if (this.data.landscape) {
      if (this.data.timeSizeStyle) this.setData({ timeSizeStyle: '' })
      return
    }

    let info = {}
    try {
      info = (wx.getWindowInfo && wx.getWindowInfo()) ||
        (wx.getSystemInfoSync && wx.getSystemInfoSync()) || {}
    } catch (e) { info = {} }
    const w = Number(info.windowWidth) || Number(info.screenWidth) || 375

    const apply = () => {
      const shift = this.data.showControl && this.data.segTab === 'clock'
      const target = w * (shift ? TIME_RATIO_SHIFT : TIME_RATIO)
      let next = target / this._timeK
      // 异常测量兜底：字号不低于 30px、不超过屏宽 35%，防止撑爆布局
      next = Math.min(Math.max(next, 30), w * 0.35)
      this.setData({ timeSizeStyle: `font-size:${Math.round(next * 10) / 10}px` })
    }

    if (this._timeK) { apply(); return }
    if (typeof wx.createSelectorQuery !== 'function') return
    const q = wx.createSelectorQuery()
    if (!q || typeof q.select !== 'function') return

    // 标定时 timeSizeStyle 为空，节点用的是 WXSS 静态 175rpx
    const baseFont = TIME_BASE_RPX * w / 750
    q.in(this).select('.big-time').boundingClientRect(rect => {
      if (!rect || !rect.width || !baseFont) return
      this._timeK = rect.width / baseFont
      apply()
    }).exec()
  },

  onHide() { wx.setKeepScreenOn({ keepScreenOn: false }) },

  onUnload() {
    clearInterval(this._timer)
    clearInterval(this._countdown)
    wx.setKeepScreenOn({ keepScreenOn: false })
  },

  tick() {
    const now = new Date()
    const pad2 = n => String(n).padStart(2, '0')
    let h = now.getHours()
    // 12 小时制：小时取模并单独算出「上午 AM / 下午 PM」标识
    const ampm = this.data.format === 12 ? (h < 12 ? '上午 AM' : '下午 PM') : ''
    if (this.data.format === 12) h = h % 12 || 12
    const time = `${pad2(h)}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`

    // 农历/节气/周数/星座每天只需要算一次
    const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
    if (dayKey !== this._dayKey) {
      this._dayKey = dayKey
      const labels = lunar.todayLabels(now)
      this.setData({
        time,
        ampm,
        dateText: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`,
        weekDay: WEEK[now.getDay()],
        weekNo: isoWeek(now),
        signText: zodiacSign(now.getMonth() + 1, now.getDate()),
        lunarText: labels.lunar ? `农历${labels.lunar.monthName}${labels.lunar.dayName}` : '',
        yearText: labels.yearText,
        termText: labels.termText
      })
      return
    }
    this.setData({ time, ampm })
  },

  switchSeg(e) {
    const segTab = e.currentTarget.dataset.key
    this.setData({ segTab, showControl: false }, () => this.fitTime())
  },
  toggleFormat() {
    this.setData({ format: this.data.format === 24 ? 12 : 24 }, () => this.tick())
    this.fitTime()
  },
  toggleControl() {
    this.setData({ showControl: !this.data.showControl }, () => this.fitTime())
  },

  // 时间颜色
  pickColor(e) {
    const value = e.currentTarget.dataset.value
    const item = TIME_COLORS.find(c => c.value === value)
    this.setData({ timeColor: value, timeColorName: item ? item.name : '' })
  },

  // 横屏显示
  pickOrientation(e) {
    this.setData({ landscape: e.currentTarget.dataset.v === 'landscape' }, () => this.fitTime())
  },
  toggleLandscape() {
    const landscape = !this.data.landscape
    this.setData({ landscape, showBar: true }, () => this.fitTime())
  },
  toggleBar() { this.setData({ showBar: !this.data.showBar }) },
  keepBar() {},

  /* ============ 计时器 ============ */
  // 统一出口：写状态时顺带刷新 HH:MM:SS 与文案，避免各处漏写
  setTimer(patch, cb) {
    const next = Object.assign({}, patch)
    const d = Object.assign({}, this.data, patch)
    next.timerDisplay = fmtClock(d.timerValue)
    next.timerCountUp = d.timerTotal <= 0
    next.timerLabel = next.timerCountUp ? '正向计时' : '倒计时'
    next.timerStatus = d.timerRunning
      ? '运行中'
      : d.timerPaused
        ? '已暂停'
        : d.timerEnded ? '已结束' : '待开始'
    this.setData(next, cb)
  },

  // 选定一个时长：只装载数值，不自动开始
  loadDuration(sec) {
    clearInterval(this._countdown)
    this.setTimer({
      timerTotal: sec,
      timerValue: sec,
      timerRunning: false,
      timerPaused: false,
      timerEnded: false,
      segTab: 'timer',
      showControl: false
    }, () => this.fitTime())
  },

  setCountdown(e) { this.loadDuration(Number(e.currentTarget.dataset.sec)) },

  // 自定义 时/分/秒；三格全为 0 时进入正向计时
  startCustomTimer() {
    const h = Math.min(99, parseInt(this.data.setH, 10) || 0)
    const m = Math.min(59, parseInt(this.data.setM, 10) || 0)
    const s = Math.min(59, parseInt(this.data.setS, 10) || 0)
    this.loadDuration(h * 3600 + m * 60 + s)
  },

  startTimer() {
    if (this.data.timerRunning) return
    const countUp = this.data.timerTotal <= 0
    // 暂停后继续接着走；否则从设定值（或 0）重新开始
    const from = this.data.timerPaused
      ? this.data.timerValue
      : (countUp ? 0 : this.data.timerTotal)
    this.setTimer({
      timerValue: from,
      timerRunning: true,
      timerPaused: false,
      timerEnded: false,
      showControl: false
    })
    this.runTimer()
  },

  pauseTimer() {
    if (!this.data.timerRunning) return
    clearInterval(this._countdown)
    this.setTimer({ timerRunning: false, timerPaused: true })
  },

  resetTimer() {
    clearInterval(this._countdown)
    // 回到最初设定的时间值（正向计时即 00:00:00）
    this.setTimer({
      timerValue: Math.max(0, this.data.timerTotal),
      timerRunning: false,
      timerPaused: false,
      timerEnded: false
    })
  },

  runTimer() {
    clearInterval(this._countdown)
    this._countdown = setInterval(() => {
      const up = this.data.timerCountUp
      const next = up ? this.data.timerValue + 1 : this.data.timerValue - 1
      if (!up && next <= 0) {
        clearInterval(this._countdown)
        this.setTimer({ timerValue: 0, timerRunning: false, timerPaused: false, timerEnded: true })
        wx.vibrateLong()
        wx.showToast({ title: '计时结束', icon: 'none' })
        return
      }
      this.setTimer({ timerValue: next })
    }, 1000)
  },

  onHInput(e) { this.setData({ setH: e.detail.value }) },
  onMInput(e) { this.setData({ setM: e.detail.value }) },
  onSInput(e) { this.setData({ setS: e.detail.value }) },

  goHome() {
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  }
})
