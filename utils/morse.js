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

function textToMorse(text) {
  return String(text || '')
    .toUpperCase()
    .split('')
    .map(ch => (ch === ' ' ? '/' : TABLE[ch] || ''))
    .filter(Boolean)
    .join(' ')
}

function morseToTimeline(morse, wpm) {
  const unit = 1200 / Math.max(1, wpm)
  const steps = []
  const tokens = String(morse || '').trim().split(/\s+/).filter(Boolean)

  tokens.forEach((token, i) => {
    if (token === '/') {
      steps.push({ on: false, ms: 7 * unit })
      return
    }
    token.split('').forEach((symbol, j) => {
      steps.push({ on: true, ms: symbol === '-' ? 3 * unit : unit })
      if (j < token.length - 1) steps.push({ on: false, ms: unit })
    })
    if (i < tokens.length - 1 && token !== '/') {
      steps.push({ on: false, ms: 3 * unit })
    }
  })

  return steps
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

module.exports = { textToMorse, morseToTimeline, sleep }
