/**
 * 小程序上传 + 预览二维码生成模板（无密钥版，可安全入库）
 *
 * 使用方法：
 *   1. 复制本文件为 upload.js（upload.js 不要提交到仓库）
 *   2. 填写下方 4 个占位符
 *   3. npm install miniprogram-ci --registry=https://registry.npmjs.org
 *   4. NODE_PATH=<miniprogram-ci 所在目录>/node_modules node upload.js
 *
 * 安全提示：
 *   - KEY 指向的 .key 文件由用户在 mp 后台生成并通过附件提供，用完删除
 *   - 不要把真实密钥路径、AppSecret、token 写回本文件并提交
 */
const ci = require('miniprogram-ci')

// ====== 需要填写的占位符 ======
const APPID = '<你的 AppID>'            // 本项目：wx7787ed32fade5251
const KEY = '<你的 .key 文件绝对路径>'   // 例：/root/uploads/.../private.<appid>.key（不要提交）
const PROJECT_PATH = '<项目根目录>'      // 例：/workspace/daily-toolkit
const QR = '<二维码输出路径>.png'        // 例：/workspace/daily-toolkit_预览二维码.png

// 每次提审递增版本号（当前开发版 v1.5.27）
const VERSION = '1.5.27'
const DESC = '工具箱号 v1.5.27：吉伊通信赛博眼改为新表情（oba 头像 definition=cyber+立体眼，表情16+赛博眼6→状态17共39格，赛博青黑底·点击切形状·短边80%）+ 战术摩斯终端 + 无定位指南针 + 全屏时钟/LED弹幕'
// ==============================

const project = new ci.Project({
  appid: APPID,
  type: 'miniProgram',
  projectPath: PROJECT_PATH,
  privateKeyPath: KEY,
  ignores: ['node_modules/**/*']
})

async function main() {
  console.log('开始上传开发版...')
  const uploadResult = await ci.upload({
    project,
    version: VERSION,
    desc: DESC,
    robot: 1,
    setting: { es6: true, minify: true, autoAudits: false }
  })
  console.log('上传成功:', JSON.stringify(uploadResult))

  console.log('生成预览二维码...')
  await ci.preview({
    project,
    version: VERSION,
    desc: DESC,
    robot: 1,
    setting: { es6: true, minify: true },
    qrcodeFormat: 'image',
    qrcodeOutputDest: QR,
    pagePath: 'pages/index/index',
    scene: 1
  })
  console.log('二维码已生成:', QR)
}

main().catch(err => {
  console.error('上传/预览失败:', err && err.message ? err.message : err)
  process.exit(1)
})
