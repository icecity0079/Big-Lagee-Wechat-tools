App({
  globalData: {
    blinkWarned: false
  },
  onLaunch() {
    this.globalData.blinkWarned = !!wx.getStorageSync('blinkWarned')
  }
})
