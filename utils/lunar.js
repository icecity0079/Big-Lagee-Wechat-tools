// 农历 / 节气 计算工具
// 农历数据来源：按真实历法逐一核算的 2020–2045 年逐月天数表（0=29 天，1=30 天）
// 每行：[农历年, 正月初一的公历月, 日, 闰月月份(0=无闰月), 月长串(含闰月)]

const TABLE = [
  [2017, 1, 28, 6, '0101001010111'],
  [2018, 2, 16, 0, '010100101011'],
  [2019, 2, 5, 0, '101010010011'],
  [2020, 1, 25, 4, '0111010010101'],
  [2021, 2, 12, 0, '011010101010'],
  [2022, 2, 1, 0, '101011010101'],
  [2023, 1, 22, 2, '0100110110101'],
  [2024, 2, 10, 0, '010010110110'],
  [2025, 1, 29, 6, '1010010101110'],
  [2026, 2, 17, 0, '101001001110'],
  [2027, 2, 6, 0, '110100100110'],
  [2028, 1, 26, 5, '1110100100110'],
  [2029, 2, 13, 0, '110101010011'],
  [2030, 2, 3, 0, '010110101010'],
  [2031, 1, 23, 3, '0110101101010'],
  [2032, 2, 11, 0, '100101101101'],
  [2033, 1, 31, 11, '0100101011101'],
  [2034, 2, 19, 0, '010010101101'],
  [2035, 2, 8, 0, '101001001101'],
  [2036, 1, 28, 6, '1101001001011'],
  [2037, 2, 15, 0, '110100100101'],
  [2038, 2, 4, 0, '110101010010'],
  [2039, 1, 24, 5, '1101101010100'],
  [2040, 2, 12, 0, '101101011010'],
  [2041, 2, 1, 0, '010101101101'],
  [2042, 1, 22, 2, '0100101011011'],
  [2043, 2, 10, 0, '010010011011'],
  [2044, 1, 30, 7, '1010010010111'],
  [2045, 2, 17, 0, '101001001011']
]

const MONTH_NAMES = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊']
const DAY_NAMES = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'
]
const ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪']
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

// 24 节气（顺序：小寒 → 冬至）
const TERM_NAMES = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑',
  '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'
]
// 精确节气日期表：每年 24 个节气在当月的「日」，两位一组，顺序同上（2020–2045）
const TERM_TABLE = [
  [2020, '062004190520041905200521062207220722082307220721'],
  [2021, '052003180520042005210521072207230723082307220721'],
  [2022, '052004190520052005210621072307230723082307220722'],
  [2023, '052004190621052006210621072308230823082408220722'],
  [2024, '062004190520041905200521062207220722082307220621'],
  [2025, '052003180520042005210521072207230723082307220721'],
  [2026, '052004180520052005210521072307230723082307220722'],
  [2027, '052004190621052006210621072308230823082307220722'],
  [2028, '062004190520041905200521062207220722082307220621'],
  [2029, '052003180520042005210521072207230723082307220721'],
  [2030, '052004180520052005210521072307230723082307220722'],
  [2031, '052004190621052006210621072308230823082307220722'],
  [2032, '062004190520041905200521062207220722082307220621'],
  [2033, '052003180520042005210521072207230723082307220721'],
  [2034, '052004180520052005210521072307230723082307220722'],
  [2035, '052004190621052005210621072307230823082307220722'],
  [2036, '062004190520041905200521062207220722082307220621'],
  [2037, '052003180520042005210521072207230723082307220721'],
  [2038, '052004180520052005210521072307230723082307220722'],
  [2039, '052004190621052005210621072308230823082307220722'],
  [2040, '062004190520041905200521062207220722082307220621'],
  [2041, '052003180520042005200521072207230722082307220721'],
  [2042, '052004180520042005210521072307230723082307220722'],
  [2043, '052004190621052005210621072308230823082307220722'],
  [2044, '062004190520041905200521062207220722072307220621'],
  [2045, '052003180520041905200521072207230722082307220721']
]

// 超出上表年份时通过近似公式回退
const TERM_MINUTES = [
  0, 21208, 42467, 63836, 85337, 107014, 128867, 150921,
  173149, 195551, 218072, 240693, 263343, 285989, 308563, 331033,
  353350, 375494, 397447, 419210, 440795, 462224, 483532, 504758
]

const DAY_MS = 86400000

function utcDay(y, m, d) {
  return Date.UTC(y, m - 1, d)
}

function rowOf(year) {
  for (let i = 0; i < TABLE.length; i++) if (TABLE[i][0] === year) return TABLE[i]
  return null
}

// 展开为 [{ month, leap, days }]
function monthSeq(row) {
  const leapMonth = row[3]
  const digits = row[4].split('').map(c => 29 + Number(c))
  const seq = []
  let i = 0
  for (let m = 1; m <= 12; m++) {
    seq.push({ month: m, leap: false, days: digits[i++] })
    if (leapMonth === m) seq.push({ month: m, leap: true, days: digits[i++] })
  }
  return seq
}

const seqCache = {}

function getSeq(year) {
  if (!seqCache[year]) {
    const row = rowOf(year)
    seqCache[year] = row ? { start: utcDay(year, row[1], row[2]), seq: monthSeq(row) } : null
  }
  return seqCache[year]
}

/**
 * 公历 → 农历
 * @param {Date} date
 * @returns {object|null} { year, month, day, isLeap, monthName, dayName, zodiac, ganZhi, text }
 */
function solarToLunar(date) {
  let lunarYear = date.getFullYear()
  let info = getSeq(lunarYear)
  const today = utcDay(date.getFullYear(), date.getMonth() + 1, date.getDate())
  if (!info) return null
  if (today < info.start) {
    lunarYear -= 1
    info = getSeq(lunarYear)
    if (!info) return null
  }
  let offset = Math.round((today - info.start) / DAY_MS)
  let hit = null
  for (let i = 0; i < info.seq.length; i++) {
    const item = info.seq[i]
    if (offset < item.days) { hit = item; break }
    offset -= item.days
  }
  if (!hit) return null
  const monthName = (hit.leap ? '闰' : '') + MONTH_NAMES[hit.month - 1] + '月'
  const dayName = DAY_NAMES[offset]
  const gz = GAN[(lunarYear - 4) % 10] + ZHI[(lunarYear - 4) % 12]
  return {
    year: lunarYear,
    month: hit.month,
    day: offset + 1,
    isLeap: hit.leap,
    monthName,
    dayName,
    zodiac: ZODIAC[(lunarYear - 4) % 12],
    ganZhi: gz,
    text: monthName + dayName
  }
}

// 某年第 n 个节气（n: 0-23，0 为小寒）落在几号
function termDay(year, n) {
  for (let i = 0; i < TERM_TABLE.length; i++) {
    if (TERM_TABLE[i][0] === year) {
      return Number(TERM_TABLE[i][1].substr(n * 2, 2))
    }
  }
  const base = Date.UTC(1900, 0, 5, 18, 5)
  const ms = 31556925974.7 * (year - 1900) + TERM_MINUTES[n] * 60000
  return new Date(base + ms + 8 * 3600000).getUTCDate()
}

/**
 * 当前节气 + 下一个节气
 * @param {Date} date
 */
function getSolarTerm(date) {
  const y = date.getFullYear()
  const list = []
  const push = yy => {
    for (let n = 0; n < 24; n++) {
      const month = Math.floor(n / 2) + 1
      const day = termDay(yy, n)
      list.push({ name: TERM_NAMES[n], year: yy, month, day, time: utcDay(yy, month, day) })
    }
  }
  push(y - 1)
  push(y)
  push(y + 1)
  list.sort((a, b) => a.time - b.time)
  const today = utcDay(y, date.getMonth() + 1, date.getDate())
  let current = list[0]
  let next = list[list.length - 1]
  for (let i = 0; i < list.length; i++) {
    if (list[i].time <= today) {
      current = list[i]
      next = list[i + 1] || list[i]
    }
  }
  const daysToNext = Math.round((next.time - today) / DAY_MS)
  return {
    current: current.name,
    currentDate: current.month + '月' + current.day + '日',
    next: next.name,
    nextDate: next.month + '月' + next.day + '日',
    daysToNext,
    isToday: current.time === today
  }
}

/**
 * 供页面直接使用的文案
 */
function todayLabels(date) {
  const d = date || new Date()
  const lunar = solarToLunar(d)
  const term = getSolarTerm(d)
  return {
    lunar,
    term,
    lunarText: lunar ? `农历 ${lunar.monthName}${lunar.dayName}` : '',
    yearText: lunar ? `${lunar.ganZhi}${lunar.zodiac}年` : '',
    termText: term.isToday
      ? `今日${term.current}`
      : `${term.current} · 距${term.next} ${term.daysToNext} 天`
  }
}

module.exports = {
  solarToLunar,
  getSolarTerm,
  todayLabels,
  TERM_NAMES
}
