const app = getApp()

// 雷达盘几何（rpx）：舞台 600（半径 300），主盘半径 252
const R_TICK_OUT = 252
const R_MAJOR_IN = 222
const R_MINOR_IN = 236
// 气泡可移动半径：留出气泡自身半径，保证不越出内圈
const TRAVEL = 208
// 倾角刻度圈：10° / 20° / 30° / 40° 对应的屏幕半径
const RINGS = [
  { deg: 10, r: 56,  bright: true },
  { deg: 20, r: 112, bright: false },
  { deg: 30, r: 168, bright: false }
]

// 静态刻度（每 5° 一根）：外层位移 + 中层零尺寸旋转 + 内层刻度线
const TICKS = []
for (let deg = 0; deg < 360; deg += 5) {
  const major = deg % 30 === 0
  const h = major ? (R_TICK_OUT - R_MAJOR_IN) : (R_TICK_OUT - R_MINOR_IN)
  const rad = (deg - 90) * Math.PI / 180
  const rMid = R_TICK_OUT - h / 2
  TICKS.push({
    deg,
    h,
    major,
    x: Math.round(rMid * Math.cos(rad)) + 'rpx',
    y: Math.round(rMid * Math.sin(rad)) + 'rpx',
    rot: 'rotate(' + deg + 'deg)'
  })
}

// 倾角刻度文字：放在圆环右上与右下 45° 处，避免压住中央气泡
const RING_TEXTS = []
RINGS.forEach(g => {
  if (g.deg < 20) return  // 最内圈太贴近气泡，不标字
  const d = Math.round(g.r * 0.7071)
  RING_TEXTS.push({ key: 't' + g.deg, deg: g.deg, x: d + 6, y: -d })
  RING_TEXTS.push({ key: 'b' + g.deg, deg: g.deg, x: d + 6, y: d })
})

// 方位参考字（参考稿映射：上=南、下=北、左=东、右=西）
const R_CARDINAL = 192
const CDIR = [
  { k: 's', t: '南', x: 0, y: -R_CARDINAL },
  { k: 'e', t: '东', x: -R_CARDINAL, y: 0 },
  { k: 'w', t: '西', x: R_CARDINAL, y: 0 },
  { k: 'n', t: '北', x: 0, y: R_CARDINAL }
]

Page({
  data: {
    theme: 'dark',
    ticks: TICKS,
    rings: RINGS,
    ringTexts: RING_TEXTS,
    cdir: CDIR,
    travel: TRAVEL,
    // 气泡相对圆心的偏移（rpx）
    bx: 0,
    by: 0,
    tiltLR: 0,
    tiltFB: 0,
    offset: 0,
    isLevel: false,
    levelText: '调整中',
    gForce: '1.00G',
    drift: '< 0.1°',
    // 三张数值卡片的游标位置（百分比 0-100）
    posRoll: 50,
    posPitch: 50,
    posTotal: 0,
    arrowRoll: '·',
    arrowPitch: '·',
    calibrated: false
  },

  onLoad() {
    this._baseX = 0
    this._baseY = 0
    this._handler = res => {
      const ax = res.x || 0
      const ay = res.y || 0
      const az = res.z || 0

      const rx = ax - this._baseX
      const ry = ay - this._baseY
      const tiltLR = Math.round(Math.asin(Math.max(-1, Math.min(1, rx))) * 180 / Math.PI)
      const tiltFB = Math.round(Math.asin(Math.max(-1, Math.min(1, ry))) * 180 / Math.PI)
      const offset = Math.round(Math.sqrt(tiltLR * tiltLR + tiltFB * tiltFB))

      // 加速度分量直接映射为气泡位置：±1g 对应满量程
      let bx = Math.max(-1, Math.min(1, rx)) * TRAVEL
      let by = Math.max(-1, Math.min(1, ry)) * TRAVEL
      const dist = Math.sqrt(bx * bx + by * by)
      if (dist > TRAVEL) { bx = bx / dist * TRAVEL; by = by / dist * TRAVEL }

      // 三张卡片游标：±45° 满量程
      const pct = v => Math.max(0, Math.min(100, 50 + v / 45 * 50))
      const g = Math.sqrt(ax * ax + ay * ay + az * az)

      const isLevel = offset <= 2
      this.setData({
        bx: Math.round(bx),
        by: Math.round(by),
        tiltLR,
        tiltFB,
        offset,
        isLevel,
        levelText: isLevel ? '已水平' : '调整中',
        gForce: (g || 1).toFixed(2) + 'G',
        drift: offset <= 1 ? '< 0.1°' : '< ' + offset + '°',
        posRoll: pct(tiltLR),
        posPitch: pct(tiltFB),
        posTotal: Math.min(100, offset / 45 * 100),
        arrowRoll: tiltLR > 0 ? '→' : tiltLR < 0 ? '←' : '·',
        arrowPitch: tiltFB > 0 ? '↑' : tiltFB < 0 ? '↓' : '·'
      })
    }
    if (wx.enableAccelerometer) wx.enableAccelerometer({})
    try { wx.startAccelerometer({ interval: 'ui' }) } catch (e) {}
    wx.onAccelerometerChange(this._handler)
  },

  onShow() { this.setData({ theme: app.getTheme() }) },
  onHide() { wx.stopAccelerometer && wx.stopAccelerometer() },
  onUnload() {
    wx.offAccelerometerChange && wx.offAccelerometerChange(this._handler)
    wx.stopAccelerometer && wx.stopAccelerometer()
  },

  goHome() {
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  },

  // 以当前姿态为零点
  calibrate() {
    this._baseX = Math.sin(this.data.tiltLR * Math.PI / 180)
    this._baseY = Math.sin(this.data.tiltFB * Math.PI / 180)
    this.setData({ calibrated: true })
    wx.showToast({ title: '已校准', icon: 'success' })
  }
})
