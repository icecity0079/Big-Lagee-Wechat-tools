const morse = require('../../utils/morse.js')
const morseWav = require('../../utils/morse-wav.js')
const app = getApp()

const QUICK = ['SOS', 'HELLO', 'CQ', 'MAYDAY', '73', 'OK']

// 电键发报题库：取自指定名言的单词（去重、纯字母）
const TX_WORDS = (function () {
  const quote = 'To laugh often and much; to win the respect of intelligent people and the affection of children to leave the world a bit better to know even one life has breathed easier because you have lived This is to have succeeded'
  const words = quote.toUpperCase().match(/[A-Z]+/g) || []
  return Array.from(new Set(words))
})()

const pretty = code => String(code || '').replace(/\./g, '•').replace(/-/g, '—')
const normCode = s => String(s || '').replace(/·/g, '.').replace(/[—−–]/g, '-')

/** 由摩斯码生成声波柱：点=1单位脉冲、划=3单位脉冲、符号间1单位静音、字母间3单位静音。
    每个脉冲切成若干细柱并给随机高度，模拟示波器的真实波形。 */
function buildWave(code) {
  const bars = []
  const push = (on, units) => {
    const n = Math.max(1, Math.round(units * 4))
    for (let i = 0; i < n; i++) {
      bars.push({ on, h: on ? 26 + Math.round(Math.random() * 64) : 3 + Math.round(Math.random() * 5) })
    }
  }
  String(code || '').trim().split(/\s+/).filter(Boolean).forEach((token, ti, arr) => {
    if (token === '/') { push(false, 7); return }
    token.split('').forEach((sym, si) => {
      push(true, sym === '-' ? 3 : 1)
      if (si < token.length - 1) push(false, 1)
    })
    if (ti < arr.length - 1 && token !== '/') push(false, 3)
  })
  return bars
}

const TABS = [
  { key: 'convert', label: '转换', icon: '⇄', title: '摩斯电码转换', sub: 'TACTICAL MORSE TRANSCEIVER' },
  { key: 'learn', label: '学习', icon: '📖', title: '摩斯密码学习', sub: 'MORSE CODE DICTIONARY' },
  { key: 'tree', label: '码树', icon: '🌲', title: '摩斯码树', sub: 'TACTICAL MORSE TELEMETRY // CODE TREE' },
  { key: 'practice', label: '练习', icon: '🎯', title: '译码发报练习', sub: 'TACTICAL MORSE TRAINING' }
]

/**
 * 摩斯码树：布局参考经典 Morse Code Tree 卡片照片，手工标定 26 个字母坐标。
 * 规律：顶部是 O-M-T（划链）与 E-I-S-H（点链）两条水平主干；
 * 左侧主干 T→N→D→B 向下、右侧主干 E→A→W→J 向下；同向延伸的节点横向排列，
 * 转向的节点向下生长。矩形=划结尾(-)，圆形=点结尾(.)。
 * 坐标经校验：所有父子连线（水平/竖直/两段折线）互不交叉。
 */
const TREE_POS = {
  // 划侧（左半）：顶部 O-M-T 水平，T→N→D→B 主干垂直，Y-K-N 与 A-R-L 中部同高
  '-': [34, 14], '--': [20, 14], '---': [7, 14],
  '--.': [20, 27], '--.-': [8, 27], '--..': [20, 38],
  '-.': [34, 44], '-.-': [24, 44], '-.--': [12, 44], '-.-.': [24, 57],
  '-..': [34, 62], '-..-': [22, 62], '-...': [34, 78],
  // 点侧（右半）：顶部 E-I-S-H 水平，E→A→W→J 主干垂直
  '.': [56, 14], '..': [68, 14], '...': [80, 14], '....': [92, 14],
  '..-': [68, 27], '..-.': [68, 38], '...-': [80, 25],
  '.-': [56, 44], '.-.': [70, 44], '.-..': [84, 44],
  '.--': [56, 62], '.--.': [70, 62], '.---': [56, 78]
}

function buildTreeData() {
  const REVERSE = morse.REVERSE
  // 摩斯码树只含 26 个字母（数字/标点是码表延伸，不属经典树形图）
  const codes = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c => morse.TABLE[c])
  const nodes = codes.map(code => {
    const pos = TREE_POS[code] || [50, 50]
    return {
      c: REVERSE[code], code, x: pos[0], y: pos[1],
      shape: code[code.length - 1] === '-' ? 'rect' : 'circle',
      state: ''
    }
  })
  const byCode = {}
  nodes.forEach(n => { byCode[n.code] = n })

  // 连线：同 y=水平一段，同 x=竖直一段，否则按 bend 两段折线
  const edges = []
  codes.forEach(code => {
    const p = code.slice(0, -1)
    const pn = byCode[p], cn = byCode[code]
    if (!pn || !cn) return
    const segs = []
    if (Math.abs(pn.y - cn.y) < 1) {
      segs.push([Math.min(pn.x, cn.x), pn.y, Math.max(pn.x, cn.x), pn.y])
    } else if (Math.abs(pn.x - cn.x) < 1) {
      segs.push([pn.x, Math.min(pn.y, cn.y), pn.x, Math.max(pn.y, cn.y)])
    } else {
      // 兜底两段折线（当前坐标下所有边均为纯水平/竖直，不会走到此处）
      segs.push([pn.x, pn.y, pn.x, cn.y])   // 先竖到子 y
      segs.push([pn.x, cn.y, cn.x, cn.y])   // 再横到子
    }
    edges.push({ child: code, parent: p, segs })
  })
  return { nodes, edges }
}
const TREE = buildTreeData()

Page({
  data: {
    tab: 'convert',
    tabIndex: 0,
    tabs: TABS,
    pageTitle: TABS[0].title,
    pageSub: TABS[0].sub,

    // 转换
    convertMode: 't2m',
    text: '', code: '', result: '', cards: [],
    quick: QUICK, wpm: 25, pitch: 600,
    playing: false, flashing: false, flashOn: false, signalOn: false,
    // 闪光灯（硬件）：torch = 驱动相机闪光灯；screen = 屏幕光闪（原战术闪光）
    torching: false, torchOn: false, torchReady: false, torchError: '',
    analyzing: false, analysis: null,

    // 学习
    cat: 'letters',
    cats: [
      { key: 'letters', label: '字母 A-Z' },
      { key: 'numbers', label: '数字 0-9' },
      { key: 'symbols', label: '标点 / 缩写' }
    ],
    chars: [], tapChar: '',

    // 树形
    treeNodes: [], treeEdges: [], treeSegs: [], treePath: '', treePretty: '', treePathText: '', treeResult: '', keyPressed: false,

    // 练习
    quiz: '', quizPretty: '', quizAnswer: '', quizOptions: [], quizFeedback: '', quizBad: false,
    waveBars: [], accuracy: 94, streak: 12,
    // 练习模式：decode 听音译码 / transmit 电键发报
    quizMode: 'decode',
    txWord: '', txBuffer: '', txBufferPretty: '', txDecoded: '', txResult: '', txBad: false, txPressed: false,
    statusBarH: 0
  },

  onLoad() {
    this._stop = false
    let sbh = 0
    try {
      const info = (wx.getWindowInfo && wx.getWindowInfo()) || (wx.getSystemInfoSync && wx.getSystemInfoSync()) || {}
      sbh = Number(info.statusBarHeight) || 0
    } catch (e) { sbh = 0 }
    this.setData({
      chars: this._decorate(morse.charsByCategory('letters')),
      treeNodes: TREE.nodes.map(n => Object.assign({}, n)),
      treeEdges: TREE.edges.map(e => Object.assign({}, e, { on: false })),
      statusBarH: sbh
    })
    this._syncTitle()
    this._refreshTree('')
    this.newQuiz()
  },
  onShow() {
    this.setData({ theme: app.getTheme() })
    this._syncTitle()
  },
  _syncTitle() {
    const idx = TABS.findIndex(t => t.key === this.data.tab)
    const t = TABS[idx < 0 ? 0 : idx]
    if (this.data.pageTitle !== t.title || this.data.pageSub !== t.sub) {
      this.setData({ tabIndex: idx < 0 ? 0 : idx, pageTitle: t.title, pageSub: t.sub })
    }
  },
  onHide() { this.stop() },
  onUnload() { this.stop() },

  _decorate(list) {
    return list.map(x => Object.assign({}, x, { pretty: pretty(x.m) }))
  },

  // ---------- 导航 ----------
  switchTab(e) {
    this.stop()
    const key = e.currentTarget.dataset.key
    const idx = TABS.findIndex(t => t.key === key)
    this.setData({ tab: key, tabIndex: idx < 0 ? 0 : idx, pageTitle: TABS[idx].title, pageSub: TABS[idx].sub })
    this._syncTitle()
  },
  goHome() {
    this.stop()
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  },

  // ---------- 转换 ----------
  setMode(e) {
    const mode = e.currentTarget.dataset.mode
    this.setData({ convertMode: mode, text: '', code: '', result: '', cards: [], tapChar: '' })
  },
  onTextInput(e) {
    const text = e.detail.value
    const result = morse.textToMorse(text)
    const cards = []
    String(text || '').toUpperCase().split('').forEach(c => {
      if (c === ' ' || !morse.TABLE[c]) return
      cards.push({ c, m: pretty(morse.TABLE[c]) })
    })
    this.setData({ text, result, cards })
  },
  onCodeInput(e) {
    const code = e.detail.value
    this.setData({ code, result: morse.morseToText(normCode(code)) })
  },
  clearIO() { this.setData({ text: '', code: '', result: '', cards: [] }) },
  quickFill(e) {
    const v = e.currentTarget.dataset.v
    if (this.data.convertMode === 't2m') {
      const result = morse.textToMorse(v)
      const cards = v.split('').map(c => ({ c, m: pretty(morse.TABLE[c] || '') }))
      this.setData({ text: v, result, cards })
    } else {
      const code = morse.textToMorse(v)
      this.setData({ code, result: morse.morseToText(code) })
    }
  },
  copyResult() {
    wx.setClipboardData({ data: this.data.result || (this.data.convertMode === 't2m' ? this.data.code : this.data.text) })
  },
  onWpm(e) { this.setData({ wpm: Number(e.detail.value) }) },
  onPitch(e) { this.setData({ pitch: Number(e.detail.value) }) },

  // ---------- 蜂鸣发声（WebAudio 正弦振荡器） ----------
  _ensureAudio() {
    if (this._actx) return this._actx
    try {
      if (typeof wx.createWebAudioContext === 'function') {
        const ctx = wx.createWebAudioContext()
        const master = ctx.createGain()
        master.connect(ctx.destination)
        this._actx = ctx
        this._master = master
      }
    } catch (e) { this._actx = null }
    return this._actx
  },
  _beep(ms, freq) {
    const ctx = this._actx
    if (!ctx || !this._master) return false
    try {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const t = ctx.currentTime
      const dur = ms / 1000
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      osc.connect(g)
      g.connect(this._master)
      osc.start(t)
      osc.stop(t + dur + 0.02)
      return true
    } catch (e) { return false }
  },
  /** 按摩斯时间线输出；audio=蜂鸣，flash=屏幕光闪，torch=硬件闪光灯。三者互不绑定。 */
  async _runSequence(code, opts) {
    const steps = morse.morseToTimeline(normCode(code), opts.wpm || this.data.wpm)
    if (!steps.length) {
      wx.showToast({ title: '请先输入内容', icon: 'none' })
      return false
    }
    this._stop = false
    this._seqActive = true
    let sounded = false
    if (opts.audio) {
      this._ensureAudio()
      if (this._master) { try { this._master.gain.value = 1 } catch (e) {} }
    }
    wx.setKeepScreenOn && wx.setKeepScreenOn({ keepScreenOn: true })
    // 关键：只在信号状态真正翻转时才下发 setData。
    // 空格（词间隔 "/"）及字母间会产生连续多个 off step，若每步都 setData 重复的
    // torchOn:false，会让 camera 的 flash 属性被高频重设，部分机型 torch 熄灭后
    // 不再恢复，表现为"遇到空格就中断"。合并连续同态可彻底避免该问题。
    let curOn = null
    try {
      for (const step of steps) {
        if (this._stop) break
        const on = !!step.on
        if (on !== curOn) {
          curOn = on
          const patch = { signalOn: on }
          if (opts.flash) patch.flashOn = on
          if (opts.torch) patch.torchOn = on
          this.setData(patch)
          if (on && opts.audio) sounded = this._beep(step.ms, opts.freq || this.data.pitch) || sounded
        }
        await morse.sleep(step.ms)
      }
    } finally {
      this._end()
      this._seqActive = false
    }
    if (opts.audio && !sounded) wx.showToast({ title: '当前环境不支持发声', icon: 'none' })
    return true
  },
  _end() {
    this._stop = true
    if (this._master) { try { this._master.gain.value = 0 } catch (e) {} }
    this.setData({ signalOn: false, flashOn: false, torchOn: false })
    wx.setKeepScreenOn && wx.setKeepScreenOn({ keepScreenOn: false })
  },
  stop() { this._end(); this.setData({ playing: false, flashing: false, torching: false }) },

  // ---------- 硬件闪光灯（camera torch 常亮） ----------
  onTorchReady() { this.setData({ torchReady: true, torchError: '' }) },
  onTorchError() {
    this.setData({ torchReady: false, torchError: '相机初始化失败' })
    // 仅在"等待相机就绪"阶段报错才终止；发码途中（_seqActive）忽略瞬时错误，
    // 否则会误卸载 camera 导致闪光灯中途熄灭，表现为"空格后中断"。
    if (this.data.torching && !this._seqActive) {
      this.setData({ torching: false })
      wx.showToast({ title: '闪光灯不可用，请用屏幕闪光', icon: 'none' })
    }
  },
  /** 确保相机权限：先查授权，未授权则引导 authorize → openSetting */
  _ensureCameraAuth() {
    return new Promise(resolve => {
      if (typeof wx.getSetting !== 'function') return resolve(true)
      wx.getSetting({
        success: res => {
          if (res.authSetting && res.authSetting['scope.camera']) return resolve(true)
          if (typeof wx.authorize === 'function') {
            wx.authorize({
              scope: 'scope.camera',
              success: () => resolve(true),
              fail: () => {
                wx.showModal({
                  title: '需要相机权限',
                  content: '手电筒模式需要调用后置闪光灯，请在设置中允许使用相机',
                  confirmText: '去设置',
                  success: r => {
                    if (r.confirm && typeof wx.openSetting === 'function') {
                      wx.openSetting({ success: s => resolve(!!(s.authSetting && s.authSetting['scope.camera'])) })
                    } else resolve(false)
                  },
                  fail: () => resolve(false)
                })
              }
            })
          } else resolve(false)
        },
        fail: () => resolve(false)
      })
    })
  },
  async torchMorse() {
    if (this.data.playing || this.data.flashing || this.data.torching) return
    const src = this.data.convertMode === 't2m' ? this.data.result : this.data.code
    if (!src) { wx.showToast({ title: '请先输入内容', icon: 'none' }); return }
    const granted = await this._ensureCameraAuth()
    if (!granted) { wx.showToast({ title: '未获得相机权限，无法使用闪光灯', icon: 'none' }); return }
    // 挂载隐藏 camera 组件（wx:if 控制，结束即卸载避免常驻耗电），等待初始化完成
    this.setData({ torching: true, torchOn: false, torchReady: false })
    let ready = this.data.torchReady
    for (let i = 0; i < 30 && !ready; i++) {
      await morse.sleep(100)
      ready = this.data.torchReady
    }
    if (!ready) {
      this.setData({ torching: false })
      wx.showToast({ title: '闪光灯启动失败，请用屏幕闪光', icon: 'none' })
      return
    }
    await this._runSequence(src, { audio: false, flash: false, torch: true })
    this.setData({ torching: false, torchOn: false, torchReady: false })
  },
  /** 屏幕闪光（原战术闪光能力，独立保留） */
  async screenFlashMorse() {
    if (this.data.playing || this.data.flashing || this.data.torching) return
    const src = this.data.convertMode === 't2m' ? this.data.result : this.data.code
    this.setData({ flashing: true, flashOn: false })
    await this._runSequence(src, { audio: false, flash: true, torch: false })
    this.setData({ flashing: false, flashOn: false })
  },
  // 兼容旧入口：flashMorse 现指向屏幕闪光
  flashMorse() { return this.screenFlashMorse() },

  async playAudio() {
    if (this.data.playing || this.data.flashing) return
    const src = this.data.convertMode === 't2m' ? this.data.result : this.data.code
    this.setData({ playing: true })
    await this._runSequence(src, { audio: true, flash: false, freq: this.data.pitch })
    this.setData({ playing: false })
  },
  // ---------- 转发蜂鸣：文字 → 摩斯 WAV → 转发微信会话 ----------
  /** 生成 WAV 到本地临时文件，返回 { tempFilePath, fileName, code } */
  _buildWavFile() {
    const text = String(this.data.text || '').trim()
    if (!text) { wx.showToast({ title: '请先输入文字', icon: 'none' }); return null }
    const code = morse.textToMorse(text)
    if (!code) { wx.showToast({ title: '未识别到可转换的字符', icon: 'none' }); return null }
    const ab = morseWav.encodeWav(code, { wpm: this.data.wpm, freq: this.data.pitch })
    const fs = wx.getFileSystemManager()
    const safe = text.replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'MORSE'
    const fileName = `摩斯电码_${safe}_${this.data.wpm}WPM.wav`
    const tempFilePath = `${wx.env.USER_DATA_PATH}/${Date.now()}_${fileName}`
    fs.writeFileSync(tempFilePath, ab)
    return { tempFilePath, fileName, code, text }
  },
  /** 转发蜂鸣：点击后生成 WAV 并拉起微信会话选择 */
  shareBeep() {
    let info
    try { info = this._buildWavFile() } catch (e) {
      wx.showToast({ title: '生成音频失败', icon: 'none' })
      return
    }
    if (!info) return
    if (typeof wx.shareFileMessage !== 'function') {
      wx.showToast({ title: '当前微信版本不支持转发文件', icon: 'none' })
      return
    }
    wx.shareFileMessage({
      filePath: info.tempFilePath,
      fileName: info.fileName,
      success: () => wx.showToast({ title: '已转发，可发送到微信会话', icon: 'success' }),
      fail: err => {
        // 取消选择不算失败
        if (err && /cancel/i.test(err.errMsg || '')) return
        wx.showToast({ title: '转发失败，请重试', icon: 'none' })
      }
    })
  },

  // ---------- 文件分析：选择自己生成的 WAV → 解码为文字 ----------
  analyzeWavFile() {
    if (this.data.analyzing) return
    if (typeof wx.chooseMessageFile !== 'function') {
      wx.showToast({ title: '当前微信版本不支持选择文件', icon: 'none' })
      return
    }
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['wav'],
      success: res => {
        const file = (res.tempFiles && res.tempFiles[0]) || null
        if (!file) return
        this.setData({ analyzing: true, analysis: null })
        try {
          const fs = wx.getFileSystemManager()
          const buffer = fs.readFileSync(file.path)
          const result = morseWav.analyze(buffer)
          if (!result.code) {
            this.setData({ analyzing: false, analysis: { ok: false, msg: '未识别到摩斯信号，请确认是本工具生成的 WAV' } })
            return
          }
          this.setData({
            analyzing: false,
            code: result.code,
            result: result.text,
            analysis: {
              ok: true,
              code: result.code,
              text: result.text,
              name: file.name || '摩斯音频.wav',
              msg: '分析完成：' + result.text
            }
          })
          wx.showToast({ title: '分析完成', icon: 'success' })
        } catch (e) {
          const msg = (e && e.message) || '文件解析失败'
          this.setData({ analyzing: false, analysis: { ok: false, msg: msg + '（仅支持本工具生成的 WAV）' } })
          wx.showToast({ title: '文件格式不支持', icon: 'none' })
        }
      },
      fail: err => {
        this.setData({ analyzing: false })
        if (err && /cancel/i.test(err.errMsg || '')) return
        wx.showToast({ title: '选择文件失败', icon: 'none' })
      }
    })
  },

  // ---------- 学习 ----------
  switchCat(e) {
    const cat = e.currentTarget.dataset.key
    this.setData({ cat, chars: this._decorate(morse.charsByCategory(cat)) })
  },
  async tapChar(e) {
    const code = e.currentTarget.dataset.m
    const p = e.currentTarget.dataset.p || pretty(code)
    this.setData({ tapChar: p })
    await this._runSequence(code, { audio: true, flash: false, wpm: 15, freq: this.data.pitch })
  },

  // ---------- 树形 ----------
  _refreshTree(path) {
    const result = morse.REVERSE[path] || ''
    const nodes = this.data.treeNodes.map(n => {
      let state = ''
      if (n.code === path && path) state = 'current'
      else if (path && path.indexOf(n.code) === 0) state = 'visited'
      return Object.assign({}, n, { state })
    })
    // 边点亮：子节点码是输入路径的前缀（即输入经过了该节点），则父→子整条边点亮
    const edges = this.data.treeEdges.map(e => Object.assign({}, e, {
      on: !!(path && path.indexOf(e.child) === 0)
    }))
    // 展开为扁平线段（一层 wx:for），每段算出 left/top/width/height 百分比
    const segs = []
    edges.forEach(e => {
      e.segs.forEach(s => {
        const vertical = s[0] === s[2]
        const x0 = vertical ? s[0] : Math.min(s[0], s[2])
        const y0 = vertical ? Math.min(s[1], s[3]) : s[1]
        const len = vertical ? Math.abs(s[3] - s[1]) : Math.abs(s[2] - s[0])
        segs.push({
          child: e.child, on: e.on, vertical,
          style: vertical
            ? `left:${x0}%;top:${y0}%;height:${len}%`
            : `left:${x0}%;top:${y0}%;width:${len}%`
        })
      })
    })
    this.setData({
      treePath: path,
      treeResult: result ? String(result) : '',
      treePretty: path ? pretty(path) : '',
      treePathText: path ? pretty(path) + (result ? ' ➔ ' + result : '') : '等待输入',
      treeNodes: nodes,
      treeEdges: edges,
      treeSegs: segs
    })
  },
  tapTreeNode(e) {
    const code = e.currentTarget.dataset.code
    this._refreshTree(code)
    this._runSequence(code, { audio: true, flash: false, wpm: 20, freq: 800 })
  },
  onKeyStart() { this._pressAt = Date.now(); this.setData({ keyPressed: true }) },
  onKeyEnd() {
    if (!this._pressAt) return
    const dur = Date.now() - this._pressAt
    this._pressAt = 0
    this.setData({ keyPressed: false })
    let path = this.data.treePath + (dur < 220 ? '.' : '-')
    if (path.length >= 5) path = dur < 220 ? '.' : '-'
    this._refreshTree(path)
    const beepMs = dur < 220 ? 90 : 240
    this._runSequence(dur < 220 ? '.' : '-', { audio: true, flash: false, wpm: 20, freq: 800 })
  },
  treeBack() { this._refreshTree(this.data.treePath.slice(0, -1)) },
  treeClear() { this._refreshTree('') },

  // ---------- 练习 ----------
  newQuiz() {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
    const ans = letters[Math.floor(Math.random() * letters.length)]
    const pool = letters.filter(x => x !== ans)
    const opts = [ans]
    while (opts.length < 4) {
      const c = pool[Math.floor(Math.random() * pool.length)]
      if (opts.indexOf(c) < 0) opts.push(c)
    }
    opts.sort(() => Math.random() - 0.5)
    this.setData({
      quiz: morse.TABLE[ans], quizPretty: pretty(morse.TABLE[ans]),
      quizAnswer: ans, quizOptions: opts, quizFeedback: '', quizBad: false,
      waveBars: buildWave(morse.TABLE[ans])
    })
  },
  replayQuiz() { this._runSequence(this.data.quiz, { audio: true, flash: false, wpm: 18, freq: this.data.pitch }) },

  // ---------- 练习：电键发报 ----------
  setQuizMode(e) {
    const mode = e.currentTarget.dataset.mode
    this.setData({ quizMode: mode })
    if (mode === 'transmit' && !this.data.txWord) this.newTxWord()
  },
  newTxWord() {
    const word = TX_WORDS[Math.floor(Math.random() * TX_WORDS.length)]
    this.setData({ txWord: word, txBuffer: '', txBufferPretty: '', txDecoded: '', txResult: '', txBad: false })
  },
  txKeyStart() { this._txAt = Date.now(); this.setData({ txPressed: true }) },
  txKeyEnd() {
    if (!this._txAt) return
    const dur = Date.now() - this._txAt
    this._txAt = 0
    this.setData({ txPressed: false })
    const sym = dur < 220 ? '.' : '-'
    const buf = this.data.txBuffer + sym
    this.setData({ txBuffer: buf, txBufferPretty: pretty(buf) })
    this._beepDirect(dur < 220 ? 90 : 240, 800)
  },
  _beepDirect(ms, freq) {
    this._ensureAudio()
    if (this._master) { try { this._master.gain.value = 1 } catch (e) {} }
    this._beep(ms, freq)
  },
  txBackspace() {
    const buf = this.data.txBuffer.slice(0, -1)
    this.setData({ txBuffer: buf, txBufferPretty: pretty(buf) })
  },
  txCommitLetter() {
    const buf = this.data.txBuffer
    if (!buf) return
    const ch = morse.REVERSE[buf]
    if (!ch) {
      this.setData({ txResult: '✖ 无效电码：' + pretty(buf), txBad: true, txBuffer: '', txBufferPretty: '' })
      return
    }
    this.setData({
      txDecoded: this.data.txDecoded + ch,
      txBuffer: '', txBufferPretty: '', txResult: '', txBad: false
    })
  },
  txSubmit() {
    // 若缓冲区还有未提交的电码，先尝试提交
    let decoded = this.data.txDecoded
    const buf = this.data.txBuffer
    if (buf) {
      const ch = morse.REVERSE[buf]
      if (ch) decoded += ch
    }
    const ok = decoded === this.data.txWord
    this.setData({
      txDecoded: decoded, txBuffer: '', txBufferPretty: '',
      txResult: ok ? '✔ 发报正确！' : '✖ 错误：应为 ' + this.data.txWord,
      txBad: !ok
    })
    if (ok) wx.vibrateShort && wx.vibrateShort({ type: 'light' })
  },
  txClear() { this.setData({ txBuffer: '', txBufferPretty: '', txDecoded: '', txResult: '', txBad: false }) },
  checkQuiz(e) {
    const c = e.currentTarget.dataset.c
    if (c === this.data.quizAnswer) {
      this.setData({
        quizBad: false, quizFeedback: '✔ 译码正确！输入内容: [' + c + ']',
        streak: this.data.streak + 1, accuracy: Math.min(100, this.data.accuracy + 1)
      })
      wx.vibrateShort && wx.vibrateShort({ type: 'light' })
      setTimeout(() => this.newQuiz(), 900)
    } else {
      this.setData({ quizBad: true, quizFeedback: '✖ 信号不匹配，请重试', streak: 0 })
    }
  }
})
