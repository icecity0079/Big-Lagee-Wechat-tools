// 全局配色：手电筒灯光主题与屏幕光色板共用同一套命名，避免两处不一致
const LIGHT_THEMES = [
  { name: '雪亮白', value: '#FFFFFF' },
  { name: '耀日金', value: '#FFD700' },
  { name: '赛博青', value: '#06B6D4' },
  { name: '幽灵绿', value: '#22C55E' },
  { name: '警报红', value: '#EF4444' },
  { name: '幻境紫', value: '#A855F7' },
  { name: '落日橙', value: '#F97316' },
  { name: '霓虹粉', value: '#EC4899' }
]

// 反色：白字 -> 黑字，黑字 -> 白字
function invertColor(hex) {
  const h = String(hex || '#000000').replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const num = parseInt(full.slice(0, 6), 16)
  if (isNaN(num)) return '#000000'
  const r = (255 - (num >> 16 & 255)).toString(16).padStart(2, '0')
  const g = (255 - (num >> 8 & 255)).toString(16).padStart(2, '0')
  const b = (255 - (num & 255)).toString(16).padStart(2, '0')
  return '#' + r + g + b
}

// 是否为亮色（用于判断色块上的文字用黑还是白）
function isLight(hex) {
  const h = String(hex || '#000000').replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const num = parseInt(full.slice(0, 6), 16)
  if (isNaN(num)) return false
  const r = num >> 16 & 255
  const g = num >> 8 & 255
  const b = num & 255
  return (r * 299 + g * 587 + b * 114) / 1000 > 150
}

function findTheme(value) {
  return LIGHT_THEMES.find(t => t.value.toUpperCase() === String(value || '').toUpperCase()) || LIGHT_THEMES[0]
}

module.exports = { LIGHT_THEMES, invertColor, isLight, findTheme }
