const app = getApp()
const palette = require('../../utils/palette')

// 字号档位：按「可见屏幕高度」的百分比换算
// 竖屏可见高度 = 屏幕高；横屏（内容旋转 90°）可见高度 = 屏幕宽
const RATIOS = [10, 30, 55, 85]

// 变量关键字：输入框里写 {{date}} / {{time}}，滚动时实时替换
const KEY_DATE = '{{ date }}'
const KEY_TIME = '{{ time }}'
const KEY_WEEK = '{{ week }}'

// 默认文案：日期 + 时间，直接体验变量效果
const DEFAULT_TEXT = '{{ date }} {{ week }} {{ time }}'

function screenSize() {
  let info = {}
  try {
    info = (wx.getWindowInfo && wx.getWindowInfo()) || wx.getSystemInfoSync() || {}
  } catch (e) {
    info = {}
  }
  return { w: info.windowWidth || 375, h: info.windowHeight || 667 }
}

function sizeOf(ratio, landscape) {
  const { w, h } = screenSize()
  const base = landscape ? w : h
  return Math.max(12, Math.round(base * ratio / 100))
}

const pad = n => String(n).padStart(2, '0')

// 变量替换：同一秒内多次调用结果一致，避免动画过程中文字跳动
function renderText(src, now) {
  const d = now || new Date()
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  const week = '周' + '日一二三四五六'[d.getDay()]
  return String(src || '')
    .replace(/\{\{\s*date\s*\}\}/gi, date)
    .replace(/\{\{\s*time\s*\}\}/gi, time)
    .replace(/\{\{\s*week\s*\}\}/gi, week)
}

Page({
  data: {
    theme: 'dark',
    text: DEFAULT_TEXT,
    palette: palette.LIGHT_THEMES,
    color: '#06B6D4',
    speed: 50,
    ratios: RATIOS,
    fontRatio: 30,
    fontSizePx: 113,
    landscape: true,      // 默认横屏显示
    running: false,
    paused: false,       // 滚动暂停中（动画冻结，时间变量继续走）
    showTools: true,
    duration: 16,
    // 滚动中的实时文案（变量已替换）
    liveText: '',
    previewText: '',
    // 变量关键字：整串字符串放在 JS 侧，WXML 只做插值，不在模板里写花括号
    keyDate: KEY_DATE,
    keyWeek: KEY_WEEK,
    keyTime: KEY_TIME,
    // 预览用示例值，避免设置页出现花括号
    sampleDate: '',
    sampleTime: '',
    sampleWeek: ''
  },

  onLoad() {
    this.syncSample()
    this.setData({
      theme: app.getTheme(),
      fontSizePx: sizeOf(this.data.fontRatio, this.data.landscape)
    })
  },

  onShow() { this.setData({ theme: app.getTheme() }) },

  onHide() { clearInterval(this._clock) },
  onUnload() { clearInterval(this._clock) },

  // 设置页的示例值：用固定时刻演示变量样式
  syncSample() {
    const now = new Date()
    this.setData({
      sampleDate: renderText(KEY_DATE, now),
      sampleTime: renderText(KEY_TIME, now),
      sampleWeek: renderText(KEY_WEEK, now),
      previewText: renderText(this.data.text, now)
    })
  },

  // 输入时同步预览（含变量替换）
  onText(e) {
    const text = e.detail.value
    this.setData({ text, previewText: renderText(text) })
  },

  // 一键插入变量关键字
  insertKey(e) {
    const key = e.currentTarget.dataset.key
    const text = (this.data.text || '') + key
    this.setData({ text, previewText: renderText(text) })
  },

  // 主题色：与手电筒 / 屏幕光 / 光线工具共用同一套色板与选中样式
  pickThemeColor(e) { this.setData({ color: e.currentTarget.dataset.color }) },

  onSpeed(e) {
    const speed = Number(e.detail.value)
    // 滚动周期整体拉长约一倍（速度减半）：默认 speed=50 → 16s，最快档 6s。
    // 同时让滑块计算与上面的默认值对齐，避免一动滑块速度突然再降。
    const duration = Math.max(6, 23 - speed / 7)
    this.setData({ speed, duration })
  },

  // 字号按屏幕百分比取值，切换方向后基准边也跟着换
  pickFontSize(e) {
    const fontRatio = Number(e.currentTarget.dataset.ratio)
    this.setData({ fontRatio, fontSizePx: sizeOf(fontRatio, this.data.landscape) })
  },

  // 显示方向：竖屏设置 / 横屏显示
  pickOrientation(e) { this.applyOrientation(e.currentTarget.dataset.v === 'landscape') },
  toggleLandscape() { this.applyOrientation(!this.data.landscape) },
  applyOrientation(landscape) {
    this.setData({ landscape, fontSizePx: sizeOf(this.data.fontRatio, landscape) })
  },

  // 暂停 / 继续滚动：只冻结动画，不清空当前内容
  togglePause() { this.setData({ paused: !this.data.paused, showTools: true }) },

  // 一键清空文案
  clearText() {
    this.setData({ text: '', previewText: '' })
  },

  start() {
    if (!this.data.text.trim()) { wx.showToast({ title: '请输入文字', icon: 'none' }); return }
    this.setData({ running: true, paused: false, showTools: true, liveText: renderText(this.data.text) })
    wx.setKeepScreenOn({ keepScreenOn: true })
    // 文案里带时间变量时每秒刷新；纯静态文案不额外起定时器
    clearInterval(this._clock)
    if (/\{\{\s*time\s*\}\}/i.test(this.data.text)) {
      this._clock = setInterval(() => {
        this.setData({ liveText: renderText(this.data.text) })
      }, 1000)
    }
  },
  stop() {
    clearInterval(this._clock)
    this.setData({ running: false, paused: false })
    wx.setKeepScreenOn({ keepScreenOn: false })
  },
  toggleTools() { this.setData({ showTools: !this.data.showTools }) },
  keepTools() {},

  goHome() {
    clearInterval(this._clock)
    wx.setKeepScreenOn({ keepScreenOn: false })
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  }
})
