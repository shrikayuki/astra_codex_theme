<div align="center">

# 群星 · Codex 龙娘主题

v4.6.0　·　星轨启航　·　桌宠快捷设置　·　54 个精绘动作　·　8 种互动音效

**[下载 Windows x64][win]**　·　[Windows ARM64][arm]　·　**[下载星轨试听页][listen]**　·　[更新记录][release]

</div>

![星轨启航 · 龙娘手中的金星和流动的星轨](docs/showcase/launch.webp)

双击 `Qunxing.exe` 打开 Windows 设置面板，或点桌面「Codex · 群星」新开 Codex，龙娘会托起一颗金星。**单击就能跳过**约 1.8 秒的启动画面。主面板可关闭或重播，群星会记住开关。切回已运行的内嵌会话、仅在托盘等待时都不会播放。

### 点一下龙娘脚下的「设置」

<img src="docs/showcase/pet-chip.webp" width="37%" alt="收起时，龙娘脚下只有一枚设置按钮">　<img src="docs/showcase/pet-dock.webp" width="37%" alt="展开后，可随机播放、暂停、调节音量与大小、打开更多设置或收起">

从左到右可以**随机换动作、暂停或继续、调音量、改大小、打开更多设置、收起**。音量从静音到响亮共四档，大小从 75% 到 200% 共五档。拖动龙娘时按钮会跟着走。Windows 的随窗和内嵌两种模式都能用。

## 星轨聊天界面

![星轨内嵌模式的模拟对话，侧栏星图、选中会话的金星、发光输入框和右侧龙娘](docs/showcase/wallpaper-chat.webp)

<sub>内嵌效果来自 Electron 模拟聊天页。壁纸位于聊天文字下方，侧栏以金星标出当前会话，消息、代码块、输入框和发送按钮使用独立的星轨样式。[浅色外观](docs/showcase/orbit-light.webp) · [输入框聚焦](docs/showcase/orbit-focus.webp)</sub>

## 设置一次，以后直接打开

1. 下载一份 **[Windows x64][win]**（大多数 Intel / AMD 电脑）或 [Windows ARM64][arm]。保存工作，从菜单完全退出 Microsoft Store 版 Codex，再从托盘退出旧版群星。
2. 完整解压到固定的新文件夹，例如「文档\群星」。双击 `Qunxing.exe`，选 **鲜明 → 固定完整星轨…**。
3. 想继续点原来的 Codex 图标，选 **登录预开并打开 Codex**。现在和以后每次登录 Windows，群星都会打开带完整主题的原版 Codex。只要这个进程还在，点原图标就能切回，聊天页刷新或重开窗口后也会重新加载样式。

<img src="docs/showcase/follow-panel.png" width="46%" alt="第一步，在设置面板选择鲜明和固定完整星轨">　<img src="docs/showcase/start-choice.png" width="46%" alt="第二步，选择登录预开或只建桌面入口">

**彻底退出 Codex 后，要点桌面「Codex · 群星」重新打开完整主题。** 两种选择都会创建这个入口。它会启动本机的原版 Codex、加载星轨与龙娘壁纸，并显示同一只桌宠，无须每次再进托盘。群星不修改商店包或原图标。用原图标从零启动时，原版不会自行载入内嵌样式。

| 希望怎样用 | 在群星里选 | 以后怎么打开 |
| --- | --- | --- |
| 登录后随时能用完整星轨 | 固定完整星轨 → **登录预开并打开 Codex** | 登录时预开。原进程仍在，用原图标切回。 |
| 用时再开完整星轨 | 固定完整星轨 → **只建桌面入口并打开** | 点「Codex · 群星」。不新增登录启动项。 |
| 只要随窗壁纸和桌宠 | 主面板 → **开启自动陪伴** | 登录时只有群星在托盘等待，用原图标照常启动。 |

内嵌模式使用权限较高的本机 Electron 私有调试管道。**请先保存工作并正常退出 Codex，再退出群星。** 不支持内嵌的客户端可用随窗模式。[内嵌权限与兼容性](#内嵌模式)

### 只用随窗壁纸

![自动陪伴模式的窗口装饰、月上群星与龙娘脚下的设置条](docs/showcase/follow.webp)

独立半透明图层覆盖前台窗口，鼠标点击和滚轮可穿透。右侧龙娘清晰，正文区较淡，上下沿有紫晶光轨，宽窗口左侧显示星盘。切走或最小化时默认收起。两种模式共用「星轨界面」开关，关闭后可只留壁纸。原生配色码无需导入。

<sub>启动画面、桌宠、随窗图及设置截图来自 Wine 中的 Windows x64 程序。内嵌测试使用离线 Electron 示例程序模拟聊天页，未连接真实账号，尚未在实体 Windows 的商店版 Codex 上验证。</sub>

## 八种声音，只有互动时才会响

**[下载星轨试听页][listen]**，用浏览器打开。点龙娘、选择动作，或点「依次试听」。页面只在本地演示，不会安装或更改 Codex。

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

点托盘图标打开群星面板，检查状态和「星轨界面」开关。完整样式生效后会显示「已核对内嵌样式」及浓度。

| 看到的情况 | 怎么处理 |
| --- | --- |
| 只有星盘和边框，消息没变 | 如果是从原图标全新启动的普通会话，请保存工作、正常退出，然后点「Codex · 群星」。群星不会强制重启或关闭现有任务。 |
| 提示等待聊天区 | 切换到对话页。登录、选项目或加载慢时会先显示随窗壁纸，聊天区出现后自动重试。 |
| 登录时没能预开 | 确认面板中「登录预开 Codex」为开，查看 Windows「设置 → 应用 → 启动」。若另有入口也在登录时启动 Codex，请避免两者抢先打开。 |
| 移动过文件夹或升级版本 | 退出旧版，从新位置运行 `Qunxing.exe`，点「修复内嵌入口」并重新选择打开方式。群星会保护同名的无关快捷方式。 |
| 随窗壁纸太淡或没看到 | 放大桌面版主窗口，调至「鲜明」后切回前台。浏览器、终端、普通 ChatGPT 和过小的浮窗都不会触发。 |
| 找不到桌宠 | 右键托盘 → 召回桌宠。 |

### 关闭和撤销

- 点面板的 **登录预开 Codex**，关掉预开，保留桌面入口。之前单独开的自动陪伴也会保留。
- **更多设置 → 取消固定内嵌** 会移除群星创建的桌面入口，并撤销为预开新建的登录启动项。**关闭自动陪伴** 会移除群星的登录启动项。
- 登录功能共用当前用户「启动」目录下的 `群星 · Codex 自动陪伴.lnk`。卸载时先退出 Codex、取消固定并关闭自动陪伴，再退出群星，删除解压目录。外观、音量和启动偏好保存在 `%APPDATA%\Qunxing-Codex\appearance.json`。

## 内嵌模式

只在选择了内嵌时，群星才会通过 Windows PowerShell 核对当前用户的商店签名包，并用本机私有调试管道启动原版 Codex。它只为本地聊天页面添加内置样式并核对计算样式，不开放网络调试端口。首次设置后，只有你选择的桌面入口和登录预开会复用这项选择。未固定时还可以在「更多设置」选「仅本次试用内嵌壁纸…」。

兼容性取决于应用版本及系统策略。若连接失败，会改用随窗模式。可以右键托盘选「重试内嵌壁纸」，或手动切到随窗。连接会保留至本次 Codex 进程退出。强制结束群星可能使 Codex 一起退出。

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

[win]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.6.0/Qunxing-Windows-x64.zip
[arm]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.6.0/Qunxing-Windows-arm64.zip
[full]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.6.0/Qunxing-Codex.zip
[linux]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.6.0/Qunxing-Linux-x64.zip
[sums]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.6.0/SHA256SUMS.txt
[listen]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.6.0/Qunxing-Star-Preview.html
[release]: https://github.com/shrikayuki/astra_codex_theme/releases/tag/v4.6.0
