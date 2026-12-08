Page({
  data: {
    tools: [
      { name: '手电筒', icon: '光', color: '#fbbf24', desc: '真实闪光 / 屏幕光', url: '/pages/flashlight/flashlight' },
      { name: '闪烁灯', icon: '闪', color: '#f472b6', desc: '可控频率闪烁', url: '/pages/blink/blink' },
      { name: '莫斯码', icon: '码', color: '#a78bfa', desc: '文本转闪光/震动', url: '/pages/morse/morse' },
      { name: '指南针', icon: '南', color: '#60a5fa', desc: '实时方位读数', url: '/pages/compass/compass' },
      { name: '警示灯', icon: '警', color: '#f87171', desc: '红蓝闪烁 + 震动', url: '/pages/alarm/alarm' },
      { name: '全屏时钟', icon: '钟', color: '#34d399', desc: '沉浸式大屏时间', url: '/pages/clock/clock' },
      { name: '语音莫斯', icon: '语', color: '#22d3ee', desc: '语音识别二期', url: '/pages/morse/morse?voice=1' }
    ]
  },
  go(e) {
    wx.navigateTo({ url: e.currentTarget.dataset.url })
  }
})
