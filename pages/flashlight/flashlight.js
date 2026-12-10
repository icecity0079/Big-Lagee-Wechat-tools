const app = getApp()
const palette = require('../../utils/palette')

const THEME_KEY = 'flashlightTheme'
// 浅色主题（雪亮白 / 耀日金）上白字看不清，标记后改用深色字
const UI_THEMES = palette.LIGHT_THEMES.map(t => ({ ...t, light: palette.isLight(t.value) }))

function pad(n) { return n < 10 ? '0' + n : '' + n }

Page({
  data: {
    theme: 'dark',
    cameraMounted: false,
    flash: 'off',
    isStarting: false,
    isOn: false,
    permissionDenied: false,
    screenOn: false,
    uiThemes: UI_THEMES,
    uiColor: '#FFFFFF',
    uiColorName: '雪亮白',
    screenColor: '#FFFFFF',
    screenColorText: '#FFFFFF',
    showTheme: false,
    showTimer: false,
    brightness: 100,
    timerOptions: [1, 5, 10, 30],
    timerLabel: '',
    timerRemain: '',
    timerRunning: false,
    timerInput: ''
  },

  onLoad() {
    this._fallbackTimer = null
    this._ticker = null
    this._deadline = 0
    const saved = wx.getStorageSync(THEME_KEY)
    const picked = palette.findTheme(saved || '#FFFFFF')
    this.setData({ uiColor: picked.value, uiColorName: picked.name, screenColor: picked.value, screenColorText: picked.value })
    wx.getSetting({
      success: res => {
        if (res.authSetting['scope.camera'] === false) this.setData({ permissionDenied: true })
      }
    })
  },
  onShow() { this.setData({ theme: app.getTheme() }) },
  onHide() { this.turnOff(); this.clearCountdown() },
  onUnload() { this.turnOff(); this.clearCountdown(); wx.setKeepScreenOn({ keepScreenOn: false }) },

  toggle() {
    if (this.data.screenOn) return
    if (this.data.permissionDenied) {
      wx.openSetting({
        success: res => {
          const granted = !!res.authSetting['scope.camera']
          this.setData({ permissionDenied: !granted })
          if (granted) this.turnOn()
        }
      })
      return
    }
    if (this.data.isOn) { this.turnOff(); return }
    wx.getSetting({
      success: res => {
        if (res.authSetting['scope.camera'] === false) { this.setData({ permissionDenied: true }); return }
        if (res.authSetting['scope.camera']) { this.turnOn(); return }
        wx.authorize({ scope: 'scope.camera', success: () => this.turnOn(), fail: () => this.setData({ permissionDenied: true }) })
      }
    })
  },

  turnOn() {
    this.setData({ cameraMounted: true, flash: 'torch', isStarting: true, isOn: false })
    clearTimeout(this._fallbackTimer)
    this._fallbackTimer = setTimeout(() => {
      if (this.data.isStarting) this.setData({ isStarting: false, isOn: true })
    }, 900)
  },
  turnOff() {
    clearTimeout(this._fallbackTimer)
    if (this.data.cameraMounted) this.setData({ flash: 'off', isOn: false, isStarting: false })
  },
  onInitDone() { clearTimeout(this._fallbackTimer); this.setData({ isStarting: false, isOn: true }) },
  onCameraError() {
    clearTimeout(this._fallbackTimer)
    this.setData({ isStarting: false, isOn: false })
    wx.showToast({ title: '闪光灯不可用，请用屏幕光', icon: 'none' })
  },

  // 屏幕光：底色取当前灯光主题色，倒计时文字用反色
  toggleScreen() {
    const screenOn = !this.data.screenOn
    if (screenOn) this.turnOff()
    this.applyScreenColor()
    this.setData({ screenOn })
    wx.setKeepScreenOn({ keepScreenOn: screenOn })
    if (screenOn) wx.setScreenBrightness({ value: this.data.brightness / 100, fail: () => {} })
  },
  applyScreenColor() {
    const color = this.data.uiColor
    this.setData({ screenColor: color, screenColorText: palette.invertColor(color) })
  },

  // 亮度：调节灯头光晕强度；屏幕光开启时同步系统屏幕亮度
  onBrightness(e) {
    const value = Number(e.detail.value)
    this.setData({ brightness: value })
    if (this.data.screenOn) wx.setScreenBrightness({ value: value / 100, fail: () => {} })
  },
  toggleTheme() { this.setData({ showTheme: !this.data.showTheme, showTimer: false }) },
  toggleTimer() { this.setData({ showTimer: !this.data.showTimer, showTheme: false }) },
  // 点遮罩关闭；面板内点击不冒泡
  closeTimer() { this.setData({ showTimer: false }) },
  keepPanel() {},

  pickTheme(e) {
    const value = e.currentTarget.dataset.color
    const item = palette.findTheme(value)
    wx.setStorageSync(THEME_KEY, item.value)
    this.setData({ uiColor: item.value, uiColorName: item.name })
    this.applyScreenColor()
  },

  onTimerInput(e) { this.setData({ timerInput: e.detail.value }) },
  setCustomTimer() {
    const min = parseInt(this.data.timerInput, 10)
    if (!min || min <= 0) { wx.showToast({ title: '请输入分钟数', icon: 'none' }); return }
    this.applyTimer(min)
  },
  setTimer(e) {
    const min = Number(e.currentTarget.dataset.min)
    if (!min || min <= 0) { this.cancelTimer(); return }
    this.applyTimer(min)
  },

  // 定时：以截止时间戳为准做倒计时，避免 setInterval 漂移
  applyTimer(min) {
    this.clearCountdown()
    this._deadline = Date.now() + min * 60 * 1000
    this.setData({
      showTimer: false,
      timerRunning: true,
      timerLabel: `${min} 分钟`,
      timerRemain: this.formatRemain(this._deadline - Date.now())
    })
    wx.showToast({ title: `${min} 分钟后自动关闭`, icon: 'none' })
    this._ticker = setInterval(() => this.tickTimer(), 1000)
  },
  tickTimer() {
    const left = this._deadline - Date.now()
    if (left <= 0) {
      this.clearCountdown()
      this.turnOff()
      if (this.data.screenOn) this.setData({ screenOn: false })
      this.setData({ timerLabel: '', timerRemain: '', timerRunning: false })
      wx.showToast({ title: '定时结束已关闭', icon: 'none' })
      return
    }
    this.setData({ timerRemain: this.formatRemain(left) })
  },
  formatRemain(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000))
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
  },
  cancelTimer() {
    this.clearCountdown()
    this.setData({ timerLabel: '', timerRemain: '', timerRunning: false })
  },
  clearCountdown() {
    clearInterval(this._ticker)
    this._ticker = null
    this._deadline = 0
  },

  goHome() {
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  }
})
