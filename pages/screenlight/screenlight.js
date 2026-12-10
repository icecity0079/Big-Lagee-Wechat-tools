const app = getApp()
const palette = require('../../utils/palette')

// 色板与手电筒「灯光主题」共用同一套颜色与命名
const COLORS = palette.LIGHT_THEMES
const STORAGE_KEY = 'flashlightTheme'

Page({
  data: {
    theme: 'dark',
    colors: COLORS,
    color: '#FFFFFF',
    colorName: '雪亮白',
    brightness: 100,
    running: true,
    showPanel: false,
    // 由 running / brightness / colorName 推导，模板直接引用
    layerOpacity: 1,
    statusText: '屏幕光 · 雪亮白'
  },

  onLoad() {
    this._oldBrightness = null
    wx.getScreenBrightness({
      success: res => { this._oldBrightness = res.value }
    })
    this.syncThemeColor()
    // 进入时默认为开启状态
    this.start()
  },

  onShow() {
    this.setData({ theme: app.getTheme() })
    this.syncThemeColor()
  },

  onHide() { this.releaseScreen() },
  onUnload() { this.releaseScreen() },

  // 统一刷新推导字段，避免模板里写复杂表达式
  apply(patch) {
    const next = Object.assign({}, this.data, patch)
    this.setData(Object.assign({}, patch, {
      layerOpacity: next.running ? next.brightness / 100 : 0,
      statusText: next.running ? '屏幕光 · ' + next.colorName : '已关闭'
    }))
  },

  // 读取手电筒页保存的灯光主题色
  syncThemeColor() {
    const saved = wx.getStorageSync(STORAGE_KEY)
    const item = palette.findTheme(saved || '#FFFFFF')
    this.apply({ color: item.value, colorName: item.name })
  },

  start() {
    this.apply({ running: true })
    wx.setKeepScreenOn({ keepScreenOn: true })
    wx.setScreenBrightness({ value: 1, fail: () => {} })
  },

  stop() {
    this.apply({ running: false })
    wx.setKeepScreenOn({ keepScreenOn: false })
    this.restoreBrightness()
  },

  toggleRun() {
    if (this.data.running) this.stop()
    else this.start()
  },

  releaseScreen() {
    wx.setKeepScreenOn({ keepScreenOn: false })
    this.restoreBrightness()
  },

  restoreBrightness() {
    if (this._oldBrightness == null) return
    wx.setScreenBrightness({ value: this._oldBrightness, fail: () => {} })
  },

  // 点击屏幕切换配置面板；点面板内部（catchtap）不关闭
  togglePanel() { this.setData({ showPanel: !this.data.showPanel }) },
  keepPanel() {},

  pickColor(e) {
    const value = e.currentTarget.dataset.color
    const item = palette.findTheme(value)
    // 同步回灯光主题，两处颜色始终一致
    wx.setStorageSync(STORAGE_KEY, item.value)
    this.apply({ color: item.value, colorName: item.name })
  },

  onBrightness(e) {
    this.apply({ brightness: Number(e.detail.value) })
  },

  goHome() {
    this.releaseScreen()
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  }
})
