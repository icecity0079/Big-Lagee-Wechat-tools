const app = getApp()

Page({
  data: {
    bg: '#000000',
    freq: 2,
    vibrate: false,
    running: false
  },

  onLoad() {
    this._timer = null
    this._light = false
    if (!app.globalData.blinkWarned) {
      wx.showModal({
        title: '安全提示',
        content: '本工具会产生闪烁强光，光敏性癫痫人群请勿使用。使用中如感不适请立即停止。',
        showCancel: false,
        confirmText: '我知道了',
        success: () => {
          app.globalData.blinkWarned = true
          wx.setStorageSync('blinkWarned', true)
        }
      })
    }
  },

  onHide() {
    this.stop()
  },

  onUnload() {
    this.stop()
  },

  onFreq(e) {
    this.setData({ freq: Number(e.detail.value) })
    if (this.data.running) {
      this.stop()
      this.start()
    }
  },

  onVibrate(e) {
    this.setData({ vibrate: e.detail.value })
  },

  toggle() {
    this.data.running ? this.stop() : this.start()
  },

  start() {
    this.stop()
    const half = 1000 / (2 * this.data.freq)
    this.setData({ running: true })
    wx.setKeepScreenOn({ keepScreenOn: true })
    this._timer = setInterval(() => {
      this._light = !this._light
      this.setData({ bg: this._light ? '#ffffff' : '#000000' })
      if (this._light && this.data.vibrate) {
        wx.vibrateShort({ type: 'light' })
      }
    }, half)
  },

  stop() {
    clearInterval(this._timer)
    this._timer = null
    this._light = false
    this.setData({ running: false, bg: '#000000' })
    wx.setKeepScreenOn({ keepScreenOn: false })
  }
})
