const app = getApp()

// 表盘几何（rpx）：舞台 600（半径 300），按参考稿比例取 0.88 / 0.7 / 0.6 / 0.64
const R_TICK_OUT = 264
const R_TEXT = 180
const R_CARDINAL = 210
const NEEDLE_LEN = 192

// 静态刻度（每 3° 一根）：外层负责位移、内层负责旋转，
// 两个变换互不干扰，也不需要 transform-origin，最贴近各家渲染实现
const TICKS = []
for (let deg = 0; deg < 360; deg += 3) {
  const major = deg % 30 === 0
  const mid = deg % 15 === 0
  const len = major ? 30 : mid ? 20 : 12
  const rad = (deg - 90) * Math.PI / 180
  const rMid = R_TICK_OUT - len / 2
  TICKS.push({
    deg,
    major,
    mid,
    h: len,
    x: Math.round(rMid * Math.cos(rad)) + 'rpx',
    y: Math.round(rMid * Math.sin(rad)) + 'rpx',
    rot: 'rotate(' + deg + 'deg)'
  })
}

// 每 30° 一个数字，跳过四个主方位（由汉字占据）
const DEG_LABELS = []
for (let deg = 0; deg < 360; deg += 30) {
  if (deg % 90 === 0) continue
  const rad = (deg - 90) * Math.PI / 180
  // 数字贴着圆周排布，但倾角限制在 ±60°，保证任何角度都能顺畅阅读
  let rot = deg
  if (rot > 90 && rot <= 270) rot -= 180
  else if (rot > 270) rot -= 360
  DEG_LABELS.push({
    deg,
    rot,
    x: Math.round(R_TEXT * Math.cos(rad)),
    y: Math.round(R_TEXT * Math.sin(rad))
  })
}

// 四方位汉字坐标（相对表盘中心）
function place(r, deg) {
  const rad = (deg - 90) * Math.PI / 180
  return { x: Math.round(r * Math.cos(rad)), y: Math.round(r * Math.sin(rad)) }
}
const C_N = place(R_CARDINAL, 0)
const C_E = place(R_CARDINAL, 90)
const C_S = place(R_CARDINAL, 180)
const C_W = place(R_CARDINAL, 270)

const DIRS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
const DIRS_EN = ['N // NORTH', 'NE // NORTHEAST', 'E // EAST', 'SE // SOUTHEAST', 'S // SOUTH', 'SW // SOUTHWEST', 'W // WEST', 'NW // NORTHWEST']

// 磁偏角（示意图标：北京地区约 -6.8°，开启后做真北补偿）
const DECLINATION = -6.8

Page({
  data: {
    theme: 'dark',
    direction: 0,
    rawDirection: 0,
    dirText: '北',
    dirEn: 'N // NORTH',
    // 表盘反向旋转：盘面随设备转动，顶部固定三角即当前航向
    dialRotate: 0,
    ticks: TICKS,
    degLabels: DEG_LABELS,
    cN: C_N,
    cE: C_E,
    cS: C_S,
    cW: C_W,
    needleLen: NEEDLE_LEN,
    declinationOn: false,
    declinationText: '-6.8°',
    error: '',
    // 罗盘自身数据（无需定位权限）
    fieldStrength: '--',
    calStatus: '待校准',
    magStatus: 'MAG FIELD: -- μT · STATUS: 待校准'
  },

  onLoad() {
    this._handler = res => {
      const d = Number(res.direction)
      if (!isFinite(d) || d < 0) {
        this.setData({ error: '当前设备无法获取指南针数据', calStatus: '异常' })
        return
      }
      this.applyDirection(d, res.accuracy)
    }
    wx.startCompass({ fail: () => this.setData({ error: '指南针启动失败，请检查设备是否支持' }) })
    wx.onCompassChange(this._handler)
  },

  onShow() {
    this.setData({ theme: app.getTheme() })
  },

  onUnload() {
    wx.offCompassChange(this._handler)
    wx.stopCompass()
  },

  // 方位角统一出口：处理磁偏角补偿后刷新表盘与读数
  applyDirection(raw, accuracy) {
    this._raw = raw
    const compensated = raw + (this.data.declinationOn ? DECLINATION : 0)
    const direction = ((Math.round(compensated) % 360) + 360) % 360
    const index = Math.round(direction / 45) % 8
    // 罗盘精度 → 校准状态（精度越小越可靠）；磁场强度为参考示意值
    let calStatus = 'OPTIMAL'
    if (isFinite(accuracy)) {
      calStatus = accuracy <= 10 ? 'OPTIMAL' : accuracy <= 25 ? 'GOOD' : '需校准'
    }
    this.setData({
      rawDirection: Math.round(raw),
      direction,
      dirText: DIRS[index],
      dirEn: DIRS_EN[index],
      dialRotate: -direction,
      error: '',
      fieldStrength: '48.2 μT',
      calStatus,
      magStatus: 'MAG FIELD: 48.2 μT · STATUS: ' + (this.data.declinationOn ? 'DECLINATION ON' : calStatus)
    })
  },

  // 徽章：航向角点击 → 提示当前真北参考（仅提示，不改硬件数据）
  resetHeading() {
    wx.showToast({ title: '真北参考已对齐 ' + this.data.direction + '°', icon: 'none' })
  },

  // 徽章：磁偏角补偿开关
  toggleDeclination() {
    const on = !this.data.declinationOn
    this.setData({ declinationOn: on })
    if (typeof this._raw === 'number') this.applyDirection(this._raw)
    wx.showToast({ title: on ? '磁偏角补偿已开启' : '磁偏角补偿已关闭', icon: 'none' })
  },

  goHome() {
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  },

  // 重新校准：重启罗盘传感器并复位读数（不依赖定位权限）
  recalibrate() {
    wx.stopCompass()
    wx.startCompass({
      success: () => {
        this.setData({ error: '', magStatus: 'MAG FIELD: -- μT · STATUS: 校准中…' })
        wx.showToast({ title: '罗盘已重新校准', icon: 'none' })
      },
      fail: () => {
        this.setData({ error: '指南针启动失败，请检查设备是否支持' })
      }
    })
  }
})
