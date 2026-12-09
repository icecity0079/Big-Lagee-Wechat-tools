# 日常工具箱小程序（MVP）

原生微信小程序项目，包含 7 个工具：手电筒、闪烁灯、莫斯码、指南针、警示灯、全屏时钟、语音莫斯（二期入口）。

## 本地运行

1. 打开**微信开发者工具** → 导入项目 → 选择本目录。
2. `project.config.json` 中已配置真实 AppID：`wx7787ed32fade5251`；如需用测试号可自行改为 `touristappid`。
3. 编译后即可在模拟器/真机预览。

> 真机功能说明：手电筒需要相机权限；指南针需要设备支持；闪烁类工具请注意用眼安全。

## 目录结构

```text
app.js / app.json / app.wxss     全局配置
pages/index                    首页宫格
pages/flashlight               手电筒（真实闪光 + 屏幕光备用）
pages/blink                    闪烁灯
pages/morse                    莫斯码编解码 + 闪光/震动输出
pages/compass                  指南针
pages/alarm                    警示灯
pages/clock                    全屏时钟
utils/morse.js                 莫斯码工具
scripts/validate.js            本地校验脚本
scripts/upload.template.js     上传脚本模板（无密钥，可安全入库）
SUBMISSION_GUIDE.md            上传/提审全流程交接说明（含踩坑记录）
```

## 本地校验

```bash
node scripts/validate.js
```

该脚本会检查所有必需页面文件是否存在、JSON 是否合法、JS 语法是否通过。

## 上传与提审

完整流程见 **[SUBMISSION_GUIDE.md](./SUBMISSION_GUIDE.md)**。要点：

- 代码上传用 `miniprogram-ci`（模板见 `scripts/upload.template.js`），上传为开发版并生成预览二维码。
- **自主注册的小程序无法通过 API 提审**：`wxa/submit_audit` 返回 `86000`，隐私配置接口也只对第三方代开发有效；这两件事必须在 mp 后台手动完成。
- 仓库中**不含任何密钥、AppSecret 或密码**；接手者需向用户另行索取。

## 待接入（二期）

- 莫斯语音识别：微信同声传译插件 `WechatSI.speechToText` 或后端 ASR。
- 警示灯音效：放入合法来源的 mp3 后用 `InnerAudioContext` 播放。
