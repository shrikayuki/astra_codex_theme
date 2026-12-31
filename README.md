<div align="center">

# 群星 · Codex 龙娘主题

v4.4.0　·　星轨界面　·　8 种互动音效　·　54 个精绘动作

**[下载 Windows x64][win]**　·　[Windows ARM64][arm]　·　**[下载星轨试听页][listen]**　·　[更新记录][release]

</div>

![星轨内嵌模式的模拟对话，侧栏星图、选中会话的金星、发光输入框和右侧龙娘](docs/showcase/wallpaper-chat.webp)

<sub>上图为可选内嵌模式在 Electron 示例页中的渲染。日常自动模式使用独立随窗图层，实测效果见下图。两者都未连接真实账户。</sub>

**先摸摸她的龙角。** 保存[星轨试听页][listen]，用浏览器打开即可。选左侧八种声音，试试龙娘的不同动作，或切换深浅外观。页面只在本地演示，不会安装或更改 Codex。

| 星轨界面 | 在哪里开启 | 能看到什么 |
| --- | --- | --- |
| **随窗** | 首次开启自动陪伴，之后直接打开原版 Codex | 窗口上下的紫晶光轨、左侧星盘和桌宠。窄窗口自动收起星盘，文字区的壁纸淡化。 |
| **内嵌** | 先保存工作并退出商店版 Codex，再从[托盘手动开启](#内嵌模式) | 侧栏选中行亮起金星，用户消息、回复和代码块分层显示。输入框聚焦时亮起蓝紫光边，发送按钮带渐变。 |

两种模式共用 **星轨界面** 开关，关闭后只保留壁纸。内嵌样式会跟随 Codex 深浅配色。[浅色预览](docs/showcase/orbit-light.webp) · [输入框聚焦](docs/showcase/orbit-focus.webp)

![自动陪伴模式的实际窗口装饰、月上群星与左下角的摸头动作](docs/showcase/follow.webp)

<sub>随窗效果来自 Wine 中运行的 Windows x64 程序，底层为模拟对话窗口。未在实体 Windows 客户端上验证。实际效果会随窗口尺寸、配色和 Codex 版本变化。</sub>

## 第一次设置，之后照常打开 Codex

大多数 Intel 或 AMD 电脑选 **[Windows x64][win]**，Windows on Arm 选 **[ARM64][arm]**。只需下载一份，壁纸和桌宠都在里面。

1. **退出旧版群星。** 若之前用旧版壁纸启动器打开过 Codex，先保存工作、正常退出 Codex，再退出旧版群星。
2. **完整解压到固定的新文件夹**，例如「文档\群星」。双击 `Qunxing.exe`，选 **鲜明 → 开启自动陪伴**。只想先试一下可点「仅本次」。
3. **点原来的 Codex 图标**，已经打开就直接切回主窗口。右侧出现月亮上的龙娘，桌宠在窗口一角活动。切到其他应用、最小化或退出 Codex 时，两者默认收起。

<img src="docs/showcase/follow-panel.png" width="490" alt="群星设置面板，选择鲜明和开启自动陪伴">

「开启自动陪伴」在当前用户的「启动」文件夹创建 `群星 · Codex 自动陪伴.lnk`。之后每次登录 Windows，群星会在托盘等待，不会替你打开 Codex。请保留解压目录。仅本次不会添加启动项。

**壁纸怎样显示？** Codex 的原生配色码不包含背景图。日常模式用独立的半透明图层覆盖前台 Codex 窗口，鼠标能穿透壁纸。右侧的龙娘最清晰，正文和输入区上方较淡。无需管理员权限或调试连接，不改 Codex 安装文件和快捷方式，不截屏，也不读取聊天内容。

## 八种声音，只有互动时才会响

| 动作 | 听到的声音 |
| --- | --- |
| 轻点龙娘 | 水滴轻啾、双泡泡、小颤音三种反馈轮换 |
| 拖起和放下 | 一阵轻轻的扑翅声，落地时弹一下 |
| 点播、切换画风、召回 | 短促按键音、星屑铃或三音招呼 |

Windows 版默认为 **轻柔**。点击面板里的「互动音效」循环切换，或右键桌宠 → **互动音效** 直接选择「静音、轻柔、标准、响亮」。非静音档会试听一次，设置自动保存，不改变系统音量。打字、启动、切换窗口和随机轮播时保持安静。Linux 桌宠和离线启动台保留原来的音效开关，默认静音。

## 一只龙娘，54 个动作

<img align="right" width="180" alt="同一只群星挥手、摸头、喝奶茶、抱心和打盹" src="docs/showcase/shuffle.webp">

- **不用切换动作。** 一轮随机播完 54 个动作，再打乱下一轮，轮次交界也会避开重复。共 216 张精绘关键帧。
- **轻点头部**摸摸她，按住拖动挪位置。右键可以点播、暂停、缩放或召回。点播结束会接着原来的轮次播放。
- **右键 → 桌宠画风**可以在「精绘 · 54 个随机动作」和「原画 · 9 幅立绘」之间切换。需要她常驻桌面时选「切到其他应用时也保留桌宠」。
- 若同时出现两只，在 Codex 中输入 `/pet` 隐藏之前启用的内置桌宠。

[动作清单](pet/README.txt) · [精绘图鉴](docs/showcase/album.webp) · [原画图鉴](docs/showcase/original.webp) · [透明立绘](artwork/astral.png) · [壁纸原图](artwork/moonrise.png)

<br clear="all">

## 壁纸没出现时

先将 **Windows 桌面版 Codex 主窗口**放大并切到前台，稍等片刻，然后左键点托盘里的龙娘图标，查看上次识别时间和显示状态。

| 看到的情况 | 怎么处理 |
| --- | --- |
| 一直显示等待 Codex | 使用原版桌面主窗口。网页、终端、普通 ChatGPT 窗口和过小的浮窗都不会触发。 |
| 已识别 Codex，壁纸很淡或关闭 | 右键托盘 → 壁纸浓度 → **鲜明**，再切回 Codex 看右侧。深色外观更适合这张壁纸。 |
| 壁纸可见，找不到桌宠 | 右键托盘 → **召回桌宠**。 |
| 重新登录后没有托盘图标 | 检查托盘折叠区和 Windows「设置 → 应用 → 启动」。若移动过文件夹，在新位置重新开启自动陪伴。 |
| 想停用或卸载 | 选 **关闭自动陪伴** 移除登录启动项，然后关闭面板并删除解压目录。「退出群星」只退出本次。 |

音量、界面与桌宠偏好在 `%APPDATA%\Qunxing-Codex\appearance.json`。如需反馈，提供群星面板状态、Windows 与 Codex 版本即可，无须发送聊天记录。

## 内嵌模式

先保存工作，等任务结束并正常退出 Microsoft Store 版 Codex。右键群星托盘图标，选「试用内嵌壁纸（需重开 Codex）」，阅读提示后确认。该模式仅本次生效，通过权限较高的本机 Electron 私有调试管道启动 Codex，添加内置样式，不开放网络调试端口。

新版会核对聊天容器的实际背景样式，无法确认时回到随窗模式。兼容性取决于客户端版本和系统策略。若已核对却仍看不到，可选「切换到随窗壁纸」。调试连接会保留到此次 Codex 退出。

**请先正常退出 Codex，再退出群星。** 在内嵌模式下强制结束群星可能使 Codex 一同退出。

[Windows 完整说明](wallpaper/使用说明.txt)

## 其他下载

| 想用的内容 | 下载与用法 |
| --- | --- |
| 四套配色、壁纸原图和互动页 | [离线素材包][full] · 整包解压后打开 `Qunxing/index.html`，双击 `qunxing.html` 可翻看动作、摸头、导出贴纸和[混搭动作](docs/showcase/mixer.webp)。两个页面共用 `media`，请保留目录结构。 |
| Codex 内置九状态桌宠 | 同一份[素材包][full]内的 `pet` 包含七套可选图集。将 `qunxing-star` 整个文件夹复制到 `~/.codex/pets/`，在 Codex 设置 → 桌宠刷新选择。自定义过 `CODEX_HOME` 时改用其下的 `pets`。内置桌宠按九种状态触发，54 动作连播使用自动陪伴版。 |
| Linux x64 独立桌宠 | [Linux x64][linux] · 完整解压后运行 `./Qunxing`。这是独立桌宠，随窗壁纸仅适用于 Windows。[运行环境和可选联动](desktop/README.md) |
| 文件校验 | [SHA-256 校验表][sums] · 在下载目录用 PowerShell 运行 `Get-FileHash .\Qunxing-Windows-x64.zip`。程序未签名，请保留系统安全设置。 |

Windows 包附有「星夜紫」可选配色码。在 Codex 设置 → 外观 → 深色主题 → 导入，粘贴整行即可。[其他配色](docs/showcase/palette.webp)与[独立启动台](docs/showcase/bridge.webp)在离线素材包中。[完整素材说明](theme/使用说明.txt)

## 构建与验证

使用 Node.js 22.12+。网页测试需要 Chromium，可用 `CHROMIUM_PATH` 指定。Windows 构建需要 Go 1.26+，可用 `QUNXING_GO` 指定。

```sh
npm ci
npm run build
npm test
npm run build:wallpaper
npm run test:wallpaper
node tools/orbit-preview.cjs
node tests/orbit-preview.cjs
```

- Windows 的 x64、ARM64 产物位于 `dist/`，离线包位于 `dist/site/`。Windows 测试会重新编译并核对两套归档、程序图标和内置素材。
- Linux 下用 `QUNXING_ELECTRON` 指定解压后的 Electron 可执行文件，运行 `npm run test:wallpaper -- --electron`，在模拟聊天布局上检查壁纸、遮挡和输入行为。
- 按[构建说明](desktop/README.md#从项目仓库构建)准备 Electron 运行包后，可运行 `npm run build:desktop -- source linux-x64` 和 `node tests/desktop.cjs --archives`。

## 致谢

界面与桌宠交互参考 [Antigravity Hakimi Theme](https://github.com/hillarybeasley8876-dot/antigravity-hakimi-theme)。角色立绘使用 AI 辅助绘制。互动音效由 Sound 生成素材，经剪辑、混音和音量匹配，随应用离线播放。图标来自 [Lucide](https://lucide.dev/)，浏览器导出使用 [JSZip](https://stuk.github.io/jszip/)，Windows 端使用 [Go Image](https://pkg.go.dev/golang.org/x/image/webp) 解码插画。

[Codex 外观说明](https://learn.chatgpt.com/docs/reference/settings#appearance) · [Codex 桌宠说明](https://learn.chatgpt.com/docs/pets) · [命令钩子](https://learn.chatgpt.com/docs/hooks) · [Codex Skin Switcher](https://github.com/bytefer/codex-skin-switcher) · [Codex Themes Desktop](https://github.com/NBchitu/CodexThemes-App)

群星是独立的非官方主题，与 OpenAI 和第三方换肤工具没有隶属关系。

[win]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.4.0/Qunxing-Windows-x64.zip
[arm]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.4.0/Qunxing-Windows-arm64.zip
[full]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.4.0/Qunxing-Codex.zip
[linux]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.4.0/Qunxing-Linux-x64.zip
[sums]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.4.0/SHA256SUMS.txt
[listen]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.4.0/Qunxing-Star-Preview.html
[release]: https://github.com/shrikayuki/astra_codex_theme/releases/tag/v4.4.0
