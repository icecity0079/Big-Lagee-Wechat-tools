const app = getApp()

Page({
  data: {
    theme: 'dark',
    themeMode: 'auto',
    modes: [
      { key: 'light', label: '浅色' },
      { key: 'dark', label: '深色' },
      { key: 'auto', label: '跟随' }
    ],
    tools: [
      { name: '手电筒', icon: '光', desc: '闪光灯照明', from: '#22d3ee', to: '#3b82f6', url: '/pages/flashlight/flashlight' },
      { name: '屏幕光', icon: '亮', desc: '全屏常亮·可换色', from: '#fbbf24', to: '#f97316', url: '/pages/screenlight/screenlight' },
      { name: '光线工具', icon: '闪', desc: '闪烁·SOS·蹦迪·警示', from: '#fb7185', to: '#ef4444', url: '/pages/light/light' },
      { name: '指南针', icon: '南', desc: '方位与真北补偿', from: '#c084fc', to: '#818cf8', url: '/pages/compass/compass' },
      { name: 'LED弹幕', icon: '幕', desc: '滚动字幕·可横屏', from: '#38bdf8', to: '#0ea5e9', url: '/pages/danmu/danmu' },
      { name: '水平仪', icon: '平', desc: '坡度校准', from: '#34d399', to: '#10b981', url: '/pages/level/level' },
      { name: '全屏时钟', icon: '钟', desc: '农历节气·可横屏', from: '#64748b', to: '#1e293b', url: '/pages/clock/clock' },
      { name: '摩斯码', icon: '码', desc: '文字·电码·闪光', from: '#2dd4bf', to: '#0d9488', url: '/pages/morse/morse' },
      { name: '吉伊通信', icon: '伊', desc: '全表情·赛博青', from: '#22d3ee', to: '#0891b2', url: '/pages/chat/chat' }
    ]
  },

  onShow() {
    this.setData({ theme: app.getTheme(), themeMode: app.globalData.themeMode })
  },

  // 三态胶囊：点击即切换，无需进入二屏
  selectTheme(e) {
    const mode = e.currentTarget.dataset.key
    app.setThemeMode(mode)
    this.setData({ themeMode: mode, theme: app.globalData.theme })
  },

  go(e) { wx.navigateTo({ url: e.currentTarget.dataset.url }) }
})
