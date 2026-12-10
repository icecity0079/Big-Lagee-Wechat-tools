/**
 * 摩斯码 WAV 编解码工具
 * 生成端：按摩斯时间线合成 16bit PCM 单声道 WAV，供微信会话转发。
 * 分析端：只解析本工具生成的 WAV（固定 8000Hz / 16bit / 单声道），
 *         通过能量包络还原点划，再解码为文字。
 */

const SAMPLE_RATE = 8000   // 固定采样率：人声蜂鸣 400~1000Hz 足够，文件体积小
const BIT_DEPTH = 16
const AMPLITUDE = 0.35     // 正弦波幅度，避免削波

/**
 * 由摩斯码字符串生成 WAV（ArrayBuffer）。
 * @param {string} code  摩斯码，如 '... --- ...'
 * @param {object} opts  { wpm, freq }
 * @returns {ArrayBuffer}
 */
function encodeWav(code, opts) {
  opts = opts || {}
  const wpm = Math.max(1, Number(opts.wpm) || 20)
  const freq = Math.max(200, Number(opts.freq) || 600)
  const unit = 1200 / wpm                     // 一个点的时间（ms），标准 PARIS 公式
  const timeline = envelope(code, unit)
  const totalMs = timeline.reduce((s, step) => s + step.ms, 0)
  const total = Math.ceil(totalMs * SAMPLE_RATE / 1000)
  const pcm = new Int16Array(total)

  let pos = 0
  for (const step of timeline) {
    const n = Math.round(step.ms * SAMPLE_RATE / 1000)
    if (step.on) {
      for (let i = 0; i < n && pos < total; i++) {
        const t = i / SAMPLE_RATE
        // 5ms 淡入淡出，避免爆音
        const fade = Math.min(1, i / 40, (n - 1 - i) / 40)
        const sample = Math.sin(2 * Math.PI * freq * t) * AMPLITUDE * fade
        pcm[pos++] = Math.round(sample * 32767)
      }
    } else {
      pos += n
    }
  }
  return pcmToWav(pcm)
}

/** 摩斯码 → 时间线 [{on, ms}]，与 utils/morse.js 的 morseToTimeline 同规则 */
function envelope(code, unit) {
  const steps = []
  const tokens = String(code || '').trim().split(/\s+/).filter(Boolean)
  tokens.forEach((token, i) => {
    if (token === '/') { steps.push({ on: false, ms: 7 * unit }); return }
    token.split('').forEach((sym, j) => {
      steps.push({ on: true, ms: sym === '-' ? 3 * unit : unit })
      if (j < token.length - 1) steps.push({ on: false, ms: unit })
    })
    if (i < tokens.length - 1 && token !== '/') steps.push({ on: false, ms: 3 * unit })
  })
  if (!steps.length) steps.push({ on: false, ms: 200 })
  return steps
}

/** PCM16 单声道 → WAV ArrayBuffer（标准 44 字节头） */
function pcmToWav(pcm) {
  const dataBytes = pcm.length * (BIT_DEPTH / 8)
  const buf = new ArrayBuffer(44 + dataBytes)
  const dv = new DataView(buf)
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) dv.setUint8(offset + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  dv.setUint32(4, 36 + dataBytes, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  dv.setUint32(16, 16, true)          // fmt chunk 长度
  dv.setUint16(20, 1, true)           // PCM 格式
  dv.setUint16(22, 1, true)           // 单声道
  dv.setUint32(24, SAMPLE_RATE, true)
  dv.setUint32(28, SAMPLE_RATE * 1 * (BIT_DEPTH / 8), true)  // byte rate
  dv.setUint16(32, 1 * (BIT_DEPTH / 8), true)                // block align
  dv.setUint16(34, BIT_DEPTH, true)
  writeStr(36, 'data')
  dv.setUint32(40, dataBytes, true)
  let off = 44
  for (let i = 0; i < pcm.length; i++) {
    dv.setInt16(off, pcm[i], true)
    off += 2
  }
  return buf
}

/**
 * 解析本工具生成的 WAV：校验格式 + 提取 PCM。
 * @throws Error 当格式不符（非 8000Hz / 16bit / 单声道 / 非 PCM）
 */
function decodeWav(buffer) {
  if (!buffer || buffer.byteLength < 44) throw new Error('文件过小，不是有效的 WAV')
  const dv = new DataView(buffer)
  const tag = offset => String.fromCharCode(
    dv.getUint8(offset), dv.getUint8(offset + 1),
    dv.getUint8(offset + 2), dv.getUint8(offset + 3)
  )
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('不是有效的 WAV 文件')

  let offset = 12
  let pcmOffset = -1
  let pcmBytes = 0
  let fmt = null
  while (offset + 8 <= dv.byteLength) {
    const id = tag(offset)
    const size = dv.getUint32(offset + 4, true)
    if (id === 'fmt ') {
      fmt = {
        format: dv.getUint16(offset + 8, true),
        channels: dv.getUint16(offset + 10, true),
        sampleRate: dv.getUint32(offset + 12, true),
        bits: dv.getUint16(offset + 22, true)
      }
    } else if (id === 'data') {
      pcmOffset = offset + 8
      pcmBytes = size
    }
    offset += 8 + size + (size % 2)
    if (fmt && pcmOffset >= 0) break
  }
  if (!fmt || pcmOffset < 0) throw new Error('WAV 缺少音频数据')
  if (fmt.format !== 1 || fmt.channels !== 1 || fmt.bits !== 16 || fmt.sampleRate !== SAMPLE_RATE) {
    throw new Error('仅支持本工具生成的 8kHz / 16bit / 单声道 WAV')
  }

  const samples = Math.floor(pcmBytes / 2)
  const pcm = new Int16Array(samples)
  for (let i = 0; i < samples; i++) pcm[i] = dv.getInt16(pcmOffset + i * 2, true)
  return pcm
}

/**
 * 从 PCM 还原摩斯码。
 * 通过短时能量包络切出「有声/静音」段，用最短有声段标定点长 unit，
 * 再按点(1u)/划(3u)、符号间隔(1u)/字母间隔(3u)/单词间隔(7u)判定。
 * @returns { code, text }
 */
function pcmToMorse(pcm) {
  const win = Math.max(1, Math.round(SAMPLE_RATE * 0.004)) // 4ms 窗口
  const peaks = []
  for (let i = 0; i < pcm.length; i += win) {
    let max = 0
    for (let j = i; j < Math.min(i + win, pcm.length); j++) {
      const v = Math.abs(pcm[j])
      if (v > max) max = v
    }
    peaks.push(max)
  }
  const peakMax = peaks.reduce((m, v) => Math.max(m, v), 0)
  if (peakMax < 1000) return { code: '', text: '' }

  const threshold = peakMax * 0.3
  const states = peaks.map(p => p >= threshold)

  // 合并连续段
  const segs = []
  let cur = states[0]
  let start = 0
  for (let i = 1; i < states.length; i++) {
    if (states[i] !== cur) {
      segs.push({ on: cur, start, end: i })
      cur = states[i]
      start = i
    }
  }
  segs.push({ on: cur, start, end: states.length })

  const msOf = seg => (seg.end - seg.start) * win * 1000 / SAMPLE_RATE
  const onSegs = segs.filter(s => s.on && msOf(s) >= 15)
  if (!onSegs.length) return { code: '', text: '' }

  // 标定 unit：取最短有声段，向上取到常见的整数毫秒（减小包络误差影响）
  const rawUnit = Math.min.apply(null, onSegs.map(msOf))
  const unit = Math.max(20, Math.round(rawUnit))

  // 过滤极短的毛刺段（< 0.35 unit）
  const clean = segs.filter(s => msOf(s) >= unit * 0.35)

  let code = ''
  clean.forEach(seg => {
    const d = msOf(seg)
    if (seg.on) {
      code += d >= unit * 2 ? '-' : '.'
    } else {
      if (d >= unit * 6) code += ' / '
      else if (d >= unit * 2.3) code += ' '
    }
  })
  code = code.replace(/\s+/g, ' ').trim()

  // 用与解码端一致的码表
  const REVERSE = require('./morse.js').REVERSE
  const text = code.split(/\s+/).filter(Boolean).map(token => {
    if (token === '/') return ' '
    return REVERSE[token] || '?'
  }).join('')
  return { code, text }
}

/** 一步分析：ArrayBuffer → { code, text } */
function analyze(buffer) {
  return pcmToMorse(decodeWav(buffer))
}

module.exports = { encodeWav, decodeWav, pcmToMorse, analyze, SAMPLE_RATE }
