# 小程序上传与提审 · Agent 交接操作说明

> 适用对象：接手本项目的 AI Agent / 开发者
> 目标：仅凭本仓库 + 用户提供的凭据，完成「代码上传 → 真机验证 → 隐私配置 → 提交审核 → 发布」全流程
> 最后更新：2026-12-09

---

## 0. 当前状态快照（接手时先读这里）

| 项目 | 值 |
|---|---|
| 小程序名称 | 吉伊工具箱 |
| AppID | `wx7787ed32fade5251`（可公开，非密钥） |
| GitHub 仓库 | `icecity0079/Big-Lagee-Wechat-tools`，`main` 分支 |
| 已提审版本 | `1.0.0` |
| 提审时间 | 2026-12-09 09:09:30 |
| 当前状态 | **审核中**（预计 1–7 天） |
| 审核类目 | 工具 / 信息查询（`first_id=287`, `second_id=612`） |
| 隐私接口声明 | `Camera`、`Compass` |
| 收集方联系方式 | `38552482@qq.com` |

**待办（按优先级）：**

1. 等待审核结果；审核通过后到 mp 后台「版本管理 → 审核通过 → 发布」。
2. 若审核被驳回，根据驳回理由修改代码，**递增版本号**后重新上传并提审。
3. 二期功能：莫斯语音识别、警示灯音效。

---

## 1. 🔴 安全红线：绝对不要提交到 GitHub 的内容

> 这一节优先级最高。违反会导致微信账号被盗用、恶意代码上传。

| 禁止提交的内容 | 正确处理方式 |
|---|---|
| `private.<appid>.key`（代码上传密钥） | 由用户在 mp 后台生成，通过**附件**临时提供；用完从沙箱删除；**绝不写入仓库** |
| `AppSecret` | 用户通过附件提供；只在本地脚本读取，**绝不写入代码/文档/提交信息** |
| mp 后台登录态 / `token` / Cookie | 仅存在于浏览器会话中，不落盘到仓库 |
| GitHub Token、任何 API Key | 同上 |
| 用户本地绝对路径（如 `E:\WQWork\...`） | 文档中一律用占位符 `<KEY_PATH>` 代替 |

**本仓库已遵守上述规范：** 仓库内只有小程序源码、`README.md`、本文档和校验/上传模板脚本，不含任何密钥或密码。`scripts/upload.template.js` 中的密钥路径和 AppSecret 均为占位符。

---

## 2. 凭据清单：接手后需要向用户索取什么

按顺序向用户索取，并说明用途：

| 凭据 | 用途 | 获取方式 | 是否可入库 |
|---|---|---|---|
| AppID | 上传代码必需 | 已知：`wx7787ed32fade5251` | ✅ 可公开 |
| 代码上传密钥 `.key` | `miniprogram-ci` 上传/预览必需 | mp 后台 →「开发管理」→「开发设置」→「代码上传密钥」→ 生成/重置，下载 `.key` 文件 | ❌ 禁止 |
| AppSecret | 查询类目等只读接口（可选，提审不需要） | mp 后台 →「开发管理」→「开发设置」→ AppSecret | ❌ 禁止 |
| mp 后台扫码登录 | 配置隐私指引 + 提交审核必需 | 用户在手机微信扫码确认 | — |

**IP 白名单：** 若用户开启了「代码上传 IP 白名单」，需让用户**关闭白名单**，或把沙箱出口 IP 加入白名单。沙箱内可用 `curl ifconfig.me` 获取出口 IP（若网络不通，直接让用户关白名单最省事）。

---

## 3. 环境准备

```bash
# Node 环境（沙箱自带 Node 22）
node -v

# 安装 miniprogram-ci（注意：npm 默认内部镜像可能不可用，需指定官方源）
npm install miniprogram-ci --registry=https://registry.npmjs.org
```

> 踩坑记录：沙箱 npm 默认指向内部镜像且关闭了外网，直接 `npm install` 会失败；加 `--registry=https://registry.npmjs.org` 可正常安装。

---

## 4. 上传代码（miniprogram-ci）

### 4.1 使用模板脚本

仓库中 `scripts/upload.template.js` 是无密钥模板。复制到工作目录并填写占位符：

```js
const ci = require('miniprogram-ci')

const APPID   = '<你的 AppID>'                  // 本项目：wx7787ed32fade5251
const KEY     = '<你的 .key 文件绝对路径>'        // 用户附件提供，不要提交
const PROJECT_PATH = '<小程序项目根目录>'         // 例如 /workspace/daily-toolkit
const VERSION = '1.0.0'                          // 每次提审递增
const DESC    = '版本说明文字'
const QR      = '<预览二维码输出路径>.png'

const project = new ci.Project({
  appid: APPID,
  type: 'miniProgram',
  projectPath: PROJECT_PATH,
  privateKeyPath: KEY,
  ignores: ['node_modules/**/*']
})

async function main() {
  // 1) 上传开发版
  const r = await ci.upload({
    project, version: VERSION, desc: DESC, robot: 1,
    setting: { es6: true, minify: true, autoAudits: false }
  })
  console.log('上传成功:', JSON.stringify(r))

  // 2) 生成真机预览二维码
  await ci.preview({
    project, version: VERSION, desc: DESC, robot: 1,
    setting: { es6: true, minify: true },
    qrcodeFormat: 'image',
    qrcodeOutputDest: QR,
    pagePath: 'pages/index/index',
    scene: 1
  })
  console.log('二维码已生成:', QR)
}

main().catch(err => { console.error(err); process.exit(1) })
```

### 4.2 执行上传

```bash
NODE_PATH=<miniprogram-ci 安装目录>/node_modules node upload.js
```

成功后会得到：
- 微信后台「开发版本」里多出一个版本（状态：开发版）
- 本地生成预览二维码 PNG，交给用户用微信扫码做真机验证

### 4.3 上传阶段注意事项

- `project.config.json` 里的 `appid` 要与 `ci.Project` 的 `appid` 一致；本项目 GitHub 上已是真实 AppID（`wx7787ed32fade5251`），本地若还是 `touristappid` 需同步修改。
- `robot: 1` 是 CI 机器人编号，固定用 1 即可。
- `ci.upload` 只上传为**开发版**，不会提审；提审必须走 mp 后台（见第 6 节）。
- 用户真机测试通过后，才进入正式提审。

---

## 5. 配置用户隐私保护指引（关键，极易踩坑）

> **为什么必须做：** 代码使用了 `Camera`（手电筒）和 `Compass`（指南针）两个隐私接口。若不声明，微信会认为「未采集用户隐私」，**发布后这两个权限会被回收，手电筒和指南针直接失效**。

### 5.1 结论：自主注册小程序只能用 mp 后台，API 不生效

| 尝试过的接口 | 结果 |
|---|---|
| `cgi-bin/component/setprivacysetting` | 返回 `ok` 但**不持久化**，回查仍为空 —— 假成功 |
| `wxa/setprivacysetting` / `cgi-bin/component/getprivacysetting` | 第三方代开发专用，自主小程序不生效 |

**不要在这些 API 上浪费时间，直接走 mp 后台。**

### 5.2 mp 后台操作步骤

1. 用户扫码登录 [mp.weixin.qq.com](https://mp.weixin.qq.com)。
2. 进入「**设置 → 功能设置 → 用户隐私保护指引**」。
3. 选择「**采集用户隐私**」（不要选「未采集用户隐私」）。
4. 声明两个隐私接口：

| 隐私 Key | 显示名称 | 用途说明 |
|---|---|---|
| `Camera` | 摄像头 | 用于开启手电筒闪光灯 |
| `Compass` | 磁场传感器 | 用于指南针方向判断 |

5. 收集方联系方式填写：`38552482@qq.com`；通知方式选「**弹窗**」。
6. 提交并等待生效（通常即时）。

### 5.3 直接打开隐私页的正确 URL

```
https://mp.weixin.qq.com/wxamp/wadevelopcode/privacy?ver=2&id=<version_openid>&token=<token>&lang=zh_CN
```

- `id` 必须是**开发版本对应的 version_openid**，从「版本管理 → 开发版本」列表获取。
- 常见错误：用 `id=`（空）打开会显示「连接异常」或页面内容不对。**必须带真实 `version_openid`**。
- `token` 从当前登录会话的 URL 中取。

---

## 6. 提交审核（同样必须走 mp 后台）

### 6.1 结论：自主小程序不能用 API 提审

- `POST https://api.weixin.qq.com/wxa/submit_audit` 返回 **`86000 should be called only from third party`**。
- 该接口是第三方代开发平台专用；自主注册的小程序**只能在 mp 后台手动提交**。
- `miniprogram-ci` 只有 `upload` / `preview`，没有提审能力。

### 6.2 mp 后台操作步骤

1. 进入「**管理 → 版本管理 → 开发版本**」。
2. 找到刚上传的版本，点击「**提交审核**」。
   - ⚠️ 踩坑：开发版本列表里「提交审核」和「删除」按钮相邻，**务必看清按钮文字**，不要误点删除（会弹确认框，取消即可）。
3. 填写提审表单：

| 字段 | 填写值 |
|---|---|
| 类目 | 工具 / 信息查询（`first_id=287`, `second_id=612`） |
| 版本描述 | 简要说明本次更新内容 |
| 测试账号 | 选「**无需登录**」 |
| 用户隐私保护指引 | 选「**采集用户隐私**」（前提是第 5 节已配置好） |

4. 提交后弹窗「已提交审核」即成功；状态变为「审核中」。

### 6.3 类目的获取方式（如需核对）

用 AppSecret 换取 `access_token` 后调用：

```
GET https://api.weixin.qq.com/wxa/get_category?access_token=<ACCESS_TOKEN>
```

本项目返回：`工具 / 信息查询`，`first_id=287`, `second_id=612`, `audit_status=3`（已通过）。

> 注意：AppSecret 只用于这类只读查询，**不要写入任何文件或提交记录**。

---

## 7. 审核通过后发布

1. mp 后台 →「版本管理 → 审核通过」。
2. 点击「**发布**」，按指引确认。
3. 发布后用户可在微信搜索「吉伊工具箱」使用。

---

## 8. 后续版本迭代规则

- 修改代码 → 递增 `VERSION` → 重新 `ci.upload` → 真机验证 → mp 后台提审。
- **只要不新增隐私接口，无需重复配置隐私指引。**
- 若新增隐私接口（麦克风、相册、位置等），**必须先回第 5 节补声明，再提审**，否则会被驳回或权限回收。

---

## 9. 踩坑速查表

| 现象 | 原因 | 解决 |
|---|---|---|
| 误以为微信小程序不能调用闪光灯 | 没有 `wx.turnOnTorch` 这种 API | 用 `<camera flash="torch">`，需 `scope.camera` 授权，等待 `bind:initdone` |
| `npm install miniprogram-ci` 失败 | npm 指向内部镜像且外网关闭 | 加 `--registry=https://registry.npmjs.org` |
| 上传时 AppID 冲突 | `project.config.json` 与 `ci.Project` 的 appid 不一致 | 两者统一为真实 AppID |
| 隐私 API 返回 ok 但回查为空 | component 接口对自主小程序是假成功 | 放弃 API，走 mp 后台 |
| 隐私页显示「连接异常」 | `privacy?ver=2&id=` 的 id 为空 | 填真实 `version_openid`，从开发版本列表获取 |
| 选了「未采集用户隐私」 | 与代码实际使用的 Camera/Compass 不符 | 改选「采集用户隐私」并声明两项，否则发布后权限被回收 |
| `submit_audit` 报 86000 | 自主小程序不能用该接口 | 走 mp 后台手动提审 |
| 点「提交审核」却弹出删除确认 | 按钮相邻误点 | 取消，刷新页面，看清文字再点 |
| 开发版真机测试正常但发布后功能失效 | 隐私未声明导致权限回收 | 回到第 5 节重新配置并重新提审 |

---

## 10. 快速检查清单（提审前逐项确认）

- [ ] `project.config.json` 中 `appid` 为真实 AppID
- [ ] `node scripts/validate.js` 校验通过
- [ ] `ci.upload` 成功，开发版本列表可见新版本
- [ ] 预览二维码已由用户扫码，真机测试通过
- [ ] mp 后台隐私指引已声明 `Camera` + `Compass`，联系方式已填
- [ ] 提审表单选「采集用户隐私」「无需登录」，类目正确
- [ ] 仓库中**没有**任何 `.key`、`AppSecret`、token、密码（提交前用 `git status` / 全文搜索确认）
