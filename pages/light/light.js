const app = getApp()
const palette = require('../../utils/palette')

const THEME_KEY = 'flashlightTheme'
// 主题色板与手电筒 / 屏幕光完全一致
const THEMES = palette.LIGHT_THEMES
// 十六进制转 rgba，供双色分界的柔化渐变使用
function rgba(hex, a) {
  if (!hex || String(hex).toLowerCase() === 'transparent') return 'transparent'
  const h = String(hex || '#000000').replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const n = parseInt(full.slice(0, 6), 16)
  if (isNaN(n)) return 'rgba(0,0,0,' + a + ')'
  return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'
}

Page({
  data: {
    theme: 'dark',
    tab: 'blink',
    // 合并后仅三类灯光，SOS 归入警示灯
    tabs: [
      { key: 'blink', label: '闪烁灯' },
      { key: 'alarm', label: '警示灯' },
      { key: 'disco', label: '蹦迪灯' }
    ],
    palette: THEMES,
    alarmMode: 'sos',
    softLayers: false,
    // 双层光层：普通场景两层同色，仅双色告警模式下上下不同
    layerTop: '#000000',
    layerBottom: '#000000',
    overlayOpacity: 1,
    running: false,
    showPanel: true,
    freq: 2,
    alarmFreq: 50,
    dualAlarm: true,
    discoColor: '#06B6D4',
    speed: 50,
    // 震动反馈默认关闭
    vibrate: false,
    brightness: 100,
    themeColor: '#FFFFFF',
    blinkColor: '#FFFFFF',
    sosColor: '#FFFFFF'
  },

  onLoad(query) {
    const tab = ['blink', 'alarm', 'disco'].indexOf(query.tab) >= 0 ? query.tab : 'blink'
    // 主题色默认取手电筒当前灯光主题
    const item = palette.findTheme(wx.getStorageSync(THEME_KEY) || '#FFFFFF')
    this.setData({
      tab,
      themeColor: item.value,
      blinkColor: item.value,
      sosColor: item.value
    })
    this._timer = null
    this._tick = 0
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

  onShow() { this.setData({ theme: app.getTheme() }) },
  onHide() { this.stopAll() },
  onUnload() { this.stopAll() },

  // 唯一返回入口
  goHome() {
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  },

  switchTab(e) {
    this.stopAll()
    this.setData({ tab: e.currentTarget.dataset.key, showPanel: true })
  },
  setAlarmMode(e) {
    this.stopAll()
    this.setData({ alarmMode: e.currentTarget.dataset.mode })
  },
  togglePanel() { this.setData({ showPanel: !this.data.showPanel }) },
  keepPanel() {},

  onFreq(e) { this.setData({ freq: Number(e.detail.value) }); if (this.data.running) this.startBlink() },
  onAlarmFreq(e) { this.setData({ alarmFreq: Number(e.detail.value) }); if (this.data.running) this.startAlarm() },
  onSpeed(e) { this.setData({ speed: Number(e.detail.value) }) },
  onVibrate(e) { this.setData({ vibrate: e.detail.value }) },
  onDualAlarm(e) {
    this.setData({ dualAlarm: e.detail.value })
    if (this.data.running && this.data.tab === 'alarm' && this.data.alarmMode === 'police') this.startAlarm()
  },
  onBrightness(e) { this.setData({ brightness: Number(e.detail.value) }) },
  // 主题色选择：闪烁灯 / SOS / 蹦迪灯各存一份，同时记住为全局灯光主题
  pickThemeColor(e) {
    const { target, color } = e.currentTarget.dataset
    const item = palette.findTheme(color)
    const patch = { themeColor: item.value }
    if (target === 'blink') patch.blinkColor = item.value
    if (target === 'sos') patch.sosColor = item.value
    if (target === 'disco') patch.discoColor = item.value
    wx.setStorageSync(THEME_KEY, item.value)
    this.setData(patch)
    if (this.data.running) {
      if (this.data.tab === 'blink') this.startBlink()
      else if (this.data.tab === 'alarm' && this.data.alarmMode === 'sos') this.startAlarm()
    }
  },

  toggle() {
    if (this.data.running) { this.stopAll(); return }
    if (this.data.tab === 'blink') this.startBlink()
    else if (this.data.tab === 'alarm') this.startAlarm()
    else this.startDisco()
  },

  // 双层光层统一入口：on=true 时按亮度显示，否则熄灭
  // soft=true 时把上下两层的交界做成长渐变，避免出现生硬的红黑切线
  paint(top, bottom, on) {
    if (!on) {
      this.setData({ layerTop: '#000000', layerBottom: '#000000', overlayOpacity: 1, softLayers: false })
      return
    }
    const soft = this.data.tab === 'alarm' && this.data.alarmMode === 'police' && this.data.dualAlarm
    this.setData({
      layerTop: soft ? 'linear-gradient(to bottom, ' + top + ' 0%, ' + top + ' 50%, ' + rgba(top, 0.52) + ' 74%, ' + rgba(top, 0) + ' 100%)' : top,
      layerBottom: soft ? 'linear-gradient(to top, ' + bottom + ' 0%, ' + bottom + ' 50%, ' + rgba(bottom, 0.52) + ' 74%, ' + rgba(bottom, 0) + ' 100%)' : bottom,
      overlayOpacity: this.data.brightness / 100,
      softLayers: soft
    })
  },

  startBlink() {
    this.stopAll()
    this.setData({ running: true })
    wx.setKeepScreenOn({ keepScreenOn: true })
    const color = this.data.blinkColor
    const half = 1000 / (2 * this.data.freq)
    this._timer = setInterval(() => {
      this._tick++
      const on = this._tick % 2 === 1
      this.paint(color, color, on)
      if (this.data.vibrate && on) wx.vibrateShort({ type: 'light' })
    }, half)
  },

  startAlarm() {
    this.stopAll()
    this.setData({ running: true })
    wx.setKeepScreenOn({ keepScreenOn: true })
    if (this.data.alarmMode === 'sos') {
      const color = this.data.sosColor
      const pattern = [1, 1, 1, 0, 3, 3, 3, 0, 1, 1, 1, 0, 0]
      let i = 0
      const step = () => {
        if (i >= pattern.length) i = 0
        const v = pattern[i++]
        const on = v > 0
        this.paint(color, color, on)
        if (on && this.data.vibrate) wx.vibrateShort({ type: 'light' })
        this._timer = setTimeout(step, v === 3 ? 600 : 200)
      }
      step()
    } else {
      const interval = Math.max(120, 700 - this.data.alarmFreq * 6)
      const dual = this.data.dualAlarm
      this._timer = setInterval(() => {
        this._tick++
        const red = this._tick % 2 === 1
        if (dual) {
          // 双色告警：红场=上半红下半黑，蓝场=上半黑下半蓝
          // 用 transparent 而不是黑色，让另一半直接露出黑底，避免不透明色块压住渐变
          this.paint(red ? '#dc2626' : 'transparent', red ? 'transparent' : '#1d4ed8', true)
        } else {
          // 整屏红蓝切换
          this.paint(red ? '#dc2626' : '#1d4ed8', red ? '#dc2626' : '#1d4ed8', true)
        }
        if (this.data.vibrate) wx.vibrateLong()
      }, interval)
    }
  },

  startDisco() {
    this.stopAll()
    this.setData({ running: true })
    wx.setKeepScreenOn({ keepScreenOn: true })
    const interval = Math.max(80, 600 - this.data.speed * 5)
    this._timer = setInterval(() => {
      const pool = this.data.palette
      const c = Math.random() > 0.5 ? this.data.discoColor : pool[Math.floor(Math.random() * pool.length)].value
      this.paint(c, c, true)
      if (this.data.vibrate) wx.vibrateShort({ type: 'light' })
    }, interval)
  },

  stopAll() {
    clearInterval(this._timer)
    clearTimeout(this._timer)
    this._timer = null
    this._tick = 0
    this.setData({ running: false, layerTop: '#000000', layerBottom: '#000000', overlayOpacity: 1, softLayers: false })
    wx.setKeepScreenOn({ keepScreenOn: false })
  }
})
