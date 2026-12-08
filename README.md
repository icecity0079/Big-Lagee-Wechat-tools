# 日常工具箱小程序（MVP）

原生微信小程序项目，包含 7 个工具：手电筒、闪烁灯、莫斯码、指南针、警示灯、全屏时钟、语音莫斯（二期入口）。

## 本地运行

1. 打开**微信开发者工具** → 导入项目 → 选择本目录。
2. AppID 可选择「测试号」（当前 `project.config.json` 中为 `touristappid`），或替换为你自己的 AppID。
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
```

## 本地校验

```bash
node scripts/validate.js
```

该脚本会检查所有必需页面文件是否存在、JSON 是否合法、JS 语法是否通过。

## 待接入（二期）

- 莫斯语音识别：微信同声传译插件 `WechatSI.speechToText` 或后端 ASR。
- 警示灯音效：放入合法来源的 mp3 后用 `InnerAudioContext` 播放。
- 代码上传与提审：使用 `miniprogram-ci` 上传 + 微信开放接口 `wxa/submit_audit` 提审。
