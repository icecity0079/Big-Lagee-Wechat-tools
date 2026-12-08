const app = getApp()

Page({
  data: {
    bg: '#000000',
    vibrate: true,
    running: false
  },

  onLoad() {
    this._timer = null
    this._red = true
    if (!app.globalData.blinkWarned) {
      wx.showModal({
        title: '安全提示',
        content: '警示灯会产生红蓝交替强光，光敏性癫痫人群请勿使用。',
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

  onVibrate(e) {
    this.setData({ vibrate: e.detail.value })
  },

  toggle() {
    this.data.running ? this.stop() : this.start()
  },

  start() {
    this.stop()
    this.setData({ running: true })
    wx.setKeepScreenOn({ keepScreenOn: true })
    this._timer = setInterval(() => {
      this._red = !this._red
      this.setData({ bg: this._red ? '#dc2626' : '#1d4ed8' })
      if (this.data.vibrate) wx.vibrateLong()
    }, 400)
  },

  stop() {
    clearInterval(this._timer)
    this._timer = null
    this._red = true
    this.setData({ running: false, bg: '#000000' })
    wx.setKeepScreenOn({ keepScreenOn: false })
  }
})
