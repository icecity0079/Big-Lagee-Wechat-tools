const morse = require('../../utils/morse.js')

Page({
  data: {
    text: '',
    morse: '',
    wpm: 12,
    vibrate: true,
    playing: false,
    overlay: false,
    on: false
  },

  onLoad(query) {
    this._stop = false
    if (query && query.voice === '1') {
      wx.showToast({ title: '语音识别二期开放', icon: 'none' })
    }
  },

  onHide() {
    this.stop()
  },

  onUnload() {
    this.stop()
  },

  onInput(e) {
    this.setData({ text: e.detail.value })
  },

  convert() {
    this.setData({ morse: morse.textToMorse(this.data.text) })
  },

  onWpm(e) {
    this.setData({ wpm: Number(e.detail.value) })
  },

  onMode(e) {
    this.setData({ vibrate: e.detail.value })
  },

  async play() {
    const steps = morse.morseToTimeline(this.data.morse, this.data.wpm)
    if (!steps.length) return

    this._stop = false
    this.setData({ playing: true, overlay: !this.data.vibrate, on: false })
    wx.setKeepScreenOn({ keepScreenOn: true })

    for (const step of steps) {
      if (this._stop) break
      this.setData({ on: step.on })
      if (step.on && this.data.vibrate) {
        wx.vibrateShort({ type: 'light' })
      }
      await morse.sleep(step.ms)
    }

    this.stop()
  },

  stop() {
    this._stop = true
    this.setData({ playing: false, overlay: false, on: false })
    wx.setKeepScreenOn({ keepScreenOn: false })
  }
})
