const TABLE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
  5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--',
  '/': '-..-.', '@': '.--.-.', '-': '-....-', '(': '-.--.', ')': '-.--.-'
}
const REVERSE = {}
Object.keys(TABLE).forEach(k => { REVERSE[TABLE[k]] = k })

function textToMorse(text) {
  return String(text || '')
    .toUpperCase()
    .split('')
    .map(ch => (ch === ' ' ? '/' : TABLE[ch] || ''))
    .filter(Boolean)
    .join(' ')
}

function morseToText(morse) {
  return String(morse || '').trim().split(/\s+/).filter(Boolean).map(token => {
    if (token === '/') return ' '
    return REVERSE[token] || '?'
  }).join('')
}

function morseToTimeline(morse, wpm) {
  const unit = 1200 / Math.max(1, wpm)
  const steps = []
  const tokens = String(morse || '').trim().split(/\s+/).filter(Boolean)
  tokens.forEach((token, i) => {
    if (token === '/') { steps.push({ on: false, ms: 7 * unit }); return }
    token.split('').forEach((symbol, j) => {
      steps.push({ on: true, ms: symbol === '-' ? 3 * unit : unit })
      if (j < token.length - 1) steps.push({ on: false, ms: unit })
    })
    if (i < tokens.length - 1 && token !== '/') steps.push({ on: false, ms: 3 * unit })
  })
  return steps
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

// 供学习 tab：按类别返回字符表
function charsByCategory(cat) {
  if (cat === 'letters') return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c => ({ c, m: TABLE[c] }))
  if (cat === 'numbers') return '0123456789'.split('').map(c => ({ c, m: TABLE[c] }))
  if (cat === 'symbols') return ['.', ',', '?', '!', '/', '@', '-'].map(c => ({ c, m: TABLE[c] }))
  return []
}

// 供树形 tab：按莫斯码前缀构建节点
function treeChildren(prefix) {
  const types = ['letters', 'numbers', 'symbols']
  const result = []
  types.forEach(t => {
    charsByCategory(t).forEach(({ c, m }) => {
      if (m.indexOf(prefix) === 0 && m.length > prefix.length) {
        result.push({ c, code: m, next: m[prefix.length] })
      }
    })
  })
  return result
}

module.exports = {
  TABLE, REVERSE, textToMorse, morseToText, morseToTimeline,
  sleep, charsByCategory, treeChildren
}
