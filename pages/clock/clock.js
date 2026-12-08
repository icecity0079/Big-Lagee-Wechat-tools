const WEEK = ['日', '一', '二', '三', '四', '五', '六']

Page({
  data: {
    time: '',
    date: '',
    format: 24,
    theme: 'dark',
    bg: '#000000',
    fg: '#ffffff'
  },

  onLoad() {
    this.tick()
    this._timer = setInterval(() => this.tick(), 1000)
    wx.setKeepScreenOn({ keepScreenOn: true })
  },

  onHide() {
    wx.setKeepScreenOn({ keepScreenOn: false })
  },

  onUnload() {
    clearInterval(this._timer)
    wx.setKeepScreenOn({ keepScreenOn: false })
  },

  tick() {
    const now = new Date()
    const pad = n => String(n).padStart(2, '0')
    let h = now.getHours()
    const ampm = h >= 12 ? '下午' : '上午'
    if (this.data.format === 12) {
      h = h % 12 || 12
    }
    const time = `${pad(h)}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    const date = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 星期${WEEK[now.getDay()]}${this.data.format === 12 ? ' ' + ampm : ''}`
    this.setData({ time, date })
  },

  toggleFormat() {
    this.setData({ format: this.data.format === 24 ? 12 : 24 })
    this.tick()
  },

  toggleTheme() {
    const dark = this.data.theme === 'dark'
    this.setData({
      theme: dark ? 'light' : 'dark',
      bg: dark ? '#ffffff' : '#000000',
      fg: dark ? '#111827' : '#ffffff'
    })
  },

  back() {
    wx.navigateBack()
  }
})
