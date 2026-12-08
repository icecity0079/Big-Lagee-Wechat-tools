Page({
  data: {
    cameraMounted: false,
    flash: 'off',
    isStarting: false,
    isOn: false,
    permissionDenied: false,
    screenOn: false
  },

  onLoad() {
    this._fallbackTimer = null
    wx.getSetting({
      success: res => {
        if (res.authSetting['scope.camera'] === false) {
          this.setData({ permissionDenied: true })
        }
      }
    })
  },

  onHide() {
    this.turnOff()
  },

  onUnload() {
    this.turnOff()
    wx.setKeepScreenOn({ keepScreenOn: false })
  },

  toggle() {
    if (this.data.screenOn) return

    if (this.data.permissionDenied) {
      wx.openSetting({
        success: res => {
          const granted = !!res.authSetting['scope.camera']
          this.setData({ permissionDenied: !granted })
          if (granted) this.turnOn()
        }
      })
      return
    }

    if (this.data.isOn) {
      this.turnOff()
      return
    }

    wx.getSetting({
      success: res => {
        if (res.authSetting['scope.camera'] === false) {
          this.setData({ permissionDenied: true })
          return
        }
        if (res.authSetting['scope.camera']) {
          this.turnOn()
          return
        }
        wx.authorize({
          scope: 'scope.camera',
          success: () => this.turnOn(),
          fail: () => this.setData({ permissionDenied: true })
        })
      }
    })
  },

  turnOn() {
    this.setData({ cameraMounted: true, flash: 'torch', isStarting: true, isOn: false })
    clearTimeout(this._fallbackTimer)
    this._fallbackTimer = setTimeout(() => {
      if (this.data.isStarting) {
        this.setData({ isStarting: false, isOn: true })
      }
    }, 900)
  },

  turnOff() {
    clearTimeout(this._fallbackTimer)
    if (this.data.cameraMounted) {
      this.setData({ flash: 'off', isOn: false, isStarting: false })
    }
  },

  onInitDone() {
    clearTimeout(this._fallbackTimer)
    this.setData({ isStarting: false, isOn: true })
  },

  onCameraError() {
    clearTimeout(this._fallbackTimer)
    this.setData({ isStarting: false, isOn: false })
    wx.showToast({ title: '闪光灯不可用，请用屏幕光', icon: 'none' })
  },

  toggleScreen() {
    const screenOn = !this.data.screenOn
    if (screenOn) this.turnOff()
    this.setData({ screenOn })
    wx.setKeepScreenOn({ keepScreenOn: screenOn })
  }
})
