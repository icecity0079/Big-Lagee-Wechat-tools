const DIRS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']

Page({
  data: {
    direction: 0,
    dirText: '北',
    error: ''
  },

  onLoad() {
    this._handler = res => {
      const d = Number(res.direction)
      if (!isFinite(d) || d < 0) {
        this.setData({ error: '当前设备无法获取指南针数据' })
        return
      }
      const direction = Math.round(d)
      const index = Math.round(direction / 45) % 8
      this.setData({ direction, dirText: DIRS[index] })
    }

    wx.startCompass({
      fail: () => {
        this.setData({ error: '指南针启动失败，请检查设备是否支持' })
      }
    })
    wx.onCompassChange(this._handler)
  },

  onUnload() {
    wx.offCompassChange(this._handler)
    wx.stopCompass()
  }
})
