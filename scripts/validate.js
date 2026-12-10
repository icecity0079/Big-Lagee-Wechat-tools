const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const root = path.resolve(__dirname, '..')
const required = [
  'project.config.json',
  'app.json',
  'app.js',
  'app.wxss',
  'sitemap.json',
  'pages/index/index.js',
  'pages/index/index.json',
  'pages/index/index.wxml',
  'pages/index/index.wxss',
  'utils/morse.js',
  'utils/lunar.js',
  'utils/palette.js',
  'images/torch-body.png'
]
const pages = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).pages
pages.forEach(p => {
  ;['js', 'json', 'wxml', 'wxss'].forEach(ext => required.push(`${p}.${ext}`))
})

let failed = 0
for (const rel of required) {
  const abs = path.join(root, rel)
  if (!fs.existsSync(abs)) {
    console.error(`[缺失] ${rel}`)
    failed++
  }
}

for (const rel of ['project.config.json', 'app.json', 'sitemap.json']) {
  try {
    JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'))
    console.log(`[OK] JSON ${rel}`)
  } catch (e) {
    console.error(`[JSON错误] ${rel}: ${e.message}`)
    failed++
  }
}

const jsFiles = []
function walk(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(entry => {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(abs)
    else if (entry.name.endsWith('.js')) jsFiles.push(abs)
  })
}
walk(root)

for (const abs of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' })
    console.log(`[OK] JS ${path.relative(root, abs)}`)
  } catch (e) {
    console.error(`[JS错误] ${path.relative(root, abs)}: ${e.stderr ? e.stderr.toString() : e.message}`)
    failed++
  }
}

if (failed) {
  console.error(`\n校验失败：${failed} 项`)
  process.exit(1)
}
console.log(`\n校验通过：${required.length} 个必需文件，${jsFiles.length} 个 JS 文件`)
