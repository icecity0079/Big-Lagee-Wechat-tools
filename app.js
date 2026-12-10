// 全局主题：light / dark / auto（跟随系统）
const THEME_KEY = 'appThemeMode'

App({
  globalData: {
    blinkWarned: false,
    themeMode: 'auto', // light | dark | auto
    theme: 'dark'      // 实际生效主题：light | dark
  },

  onLaunch() {
    this.globalData.blinkWarned = !!wx.getStorageSync('blinkWarned')
    const saved = wx.getStorageSync(THEME_KEY)
    this.globalData.themeMode = ['light', 'dark', 'auto'].indexOf(saved) >= 0 ? saved : 'auto'
    this.resolveTheme()

    if (wx.onThemeChange) {
      wx.onThemeChange((res) => {
        if (this.globalData.themeMode === 'auto') {
          this.globalData.theme = res.theme === 'dark' ? 'dark' : 'light'
        }
      })
    }
  },

  resolveTheme() {
    const mode = this.globalData.themeMode
    let theme = mode
    if (mode === 'auto') {
      try {
        const info = wx.getSystemInfoSync()
        theme = info.theme === 'dark' ? 'dark' : 'light'
      } catch (e) {
        theme = 'dark'
      }
    }
    this.globalData.theme = theme
    return theme
  },

  setThemeMode(mode) {
    if (['light', 'dark', 'auto'].indexOf(mode) < 0) return
    this.globalData.themeMode = mode
    wx.setStorageSync(THEME_KEY, mode)
    this.resolveTheme()
  },

  getTheme() {
    this.resolveTheme()
    return this.globalData.theme
  }
})
