<div align="center">

# 群星 · Codex 龙娘主题

**一只群星，54 个动作。** 她会自己换动作。你写代码时，她也许正敲着小键盘，过一会儿又跑去抱着星星打盹。

[**下载 Windows x64**][win]　·　[**Windows ARM64**][winarm]　·　[**龙娘壁纸**][wall]　·　[**离线互动图鉴**][room]　·　[**启动台主题包**][full]

[![月上群星，银发龙娘坐在月牙上的启动台](docs/showcase/bridge.webp)][full]

</div>

## 在 Windows 上使用一只群星

1. 普通 Intel 或 AMD 电脑下载 [Windows x64 便携包][win]。骁龙等 Windows on Arm 设备下载 [ARM64 便携包][winarm]。升级前退出旧版，**全部解压到新文件夹**，双击 `Qunxing.exe`。
2. 首次运行默认开启「精绘 54」和「随机动作」。若 Codex 已显示旧的内置桌宠，输入一次 `/pet` 隐藏它即可。升级会保留原有设置。如果之前选过九幅立绘，右键群星，在「桌宠画风」里选「精绘 54」，勾选「随机动作」。
3. 点一下 Codex 主窗口，右侧会显示抱着星星的龙娘。右键群星 → **Codex 龙娘背景**，可选「淡雅」「标准」「鲜明」或「关闭」。右键的「复制 Codex 配色」可复制主题码，再通过「打开 Codex 设置」到「外观」里导入。

<div align="center">

<img src="docs/showcase/shuffle.webp" width="240" alt="同一只群星依次挥手、摸头、喝奶茶、乘星板、抱心、打字和打盹">

*单只桌宠的十个动作节选。演示每个动作只播一遍，实际空闲时约 6–9 秒换一个。*

</div>

**随机规则**　六组动作一起打乱，每轮 54 个全部播完再洗牌，前后两轮交界也不会连着出现同一个动作。摸头、手动点播、散步和任务提醒会优先响应，结束后继续随机。如果她一直趴在屏幕边缘，拖回桌面就能恢复随机动作。系统开启「减少动态效果」或桌宠暂停时，动画可能静止。

**背景怎么显示**　上图是随主题包提供的独立启动台，默认使用[月上群星宽屏壁纸][wall]。Codex 原生主题码负责颜色和字体。Windows 便携版会另外在前台 Codex 主窗口右侧叠加一幅[透明龙娘立绘][moon]，默认不透明度 20%，鼠标可以穿过。切到其他应用、最小化或窗口太小时自动隐藏。退出群星即可撤掉立绘。详见[背景说明及窗口匹配条件](desktop/README.md#windows-上的龙娘背景)。

![淡雅、标准、鲜明三档龙娘随窗背景的实际渲染对比](docs/showcase/backdrop.png)

从左到右为**淡雅 11% · 标准 20% · 鲜明 32%**。图中是 Wine 里同一个深色空白测试窗口的右侧截图，尚未在真实 Windows 版 Codex 上实测。

便携包未进行应用代码签名。请保留系统安全设置。程序不会替换 Codex 文件，也不会截屏或读取对话。

## 更多用法

| 我想要 | 下载 | 打开方式 |
| --- | --- | --- |
| 和上图一样的启动台 | [完整主题包][full] | 完整解压，双击 `Qunxing/index.html`。内含配色、桌宠、壁纸与安装说明。 |
| 使用 Codex 原生九状态桌宠 | [星航][star] · [七套合集][moe] | 把选好的桌宠目录放进 `.codex/pets/`。 |
| 先摸摸她，试试全部动作 | [单文件图鉴][room] | 下载后用浏览器打开。可随机连播全部 54 个动作、混搭、导出透明贴纸和打开小窗。 |
| 让她在其他窗口上走动 | [Windows x64][win] · [ARM64][winarm] · [Linux x64][linux] · [源码包][source] | 按[独立桌宠](#独立桌宠)说明启动。 |
| 只想换终端配色或收藏立绘 | [终端包][cli] · [九张透明原画][art] | 终端有四套配色。立绘为 1086 × 1448 原始 PNG。 |

[观看动作演示][movie] · [桌宠和背景说明](desktop/README.md) · [下载全部发行文件][release]

## 54 个精绘动作和 9 幅原画

<div align="center">

![群星挥手、摸头和打字的实际动作](docs/showcase/companion.gif)

</div>

- **精绘**是默认模式。每个动作都画了四张不同的关键帧，六套共 216 张。摸摸头时，她会抬眼、闭眼、歪头蹭手，再眨眼回应。把她拖到屏幕边缘，还会从云朵后面探头。
- **原画**保留最初的九幅完整立绘，配有星光、爱心、泪滴等动态效果。两种模式都能在[离线图鉴][room]预览。
- **素材**可下载 [54 张透明四格原图][frames]，每张按左上、右上、左下、右下排列。封面等九张独立原画见[立绘包][art]。
- **混搭**可以从 63 项里自选 9 个任务动作。例如待机时托腮，工作时敲键盘，审查时举起放大镜。在图鉴里选择「混搭动作」并导出，或直接下载[推荐混搭][mix]。

| 原画图鉴 | 精绘图鉴 |
| --- | --- |
| ![原画九种状态](docs/showcase/original.webp) | ![夜空下的精绘动作图鉴](docs/showcase/album.webp) |

<details>
<summary>七套可同时安装的桌宠与单包下载</summary>

| 名称 | 目录 | 代表动作 |
| --- | --- | --- |
| [原画][pet] | `qunxing-art` | 星瞳托腮、挥手亮卡、寻找小虫 |
| [星航][star] | `qunxing-star` | 星尾轻摇、展翼掠过、星舰终端 |
| [贴贴][hug] | `qunxing-hug` | 害羞捧脸、蹭蹭手心、咬额度卡 |
| [摸摸][momo] | `qunxing-momo` | 摸摸头、扑翅滑翔、放大镜探案 |
| [甜点][sweet] | `qunxing-sweet` | 草莓蛋糕、喝珍珠奶茶、接甜甜圈 |
| [晚安][dream] | `qunxing-dream` | 抱星打盹、躲进被窝、贴贴小兔 |
| [巡航][orbit] | `qunxing-orbit` | 耳机听歌、星板冲浪、埋头写码 |

[完整动作清单](pet/README.txt) · [摸头透明动图][pat] · [混搭界面](docs/showcase/mixer.webp)

</details>

### 把桌宠装进 Codex

如果只想用 Codex 自带的桌宠功能，可以安装以下原生包。每款由 Codex 根据九种任务状态驱动。想要一只自动随机播放全部动作，请使用上方的 Windows 便携版。

<details>
<summary>Windows 原生桌宠安装页和可回退安装器</summary>

**只选一只**可以下载[桌宠安装页][links]，用浏览器打开，选择一款并在 Codex 确认导入。此功能需要客户端支持桌宠安装链接，并能访问 GitHub 下载精灵图。

[![Windows 版群星桌宠安装页，可预览八种选择](docs/showcase/install.webp)][links]

**一次安装八只**可以使用[本地安装器](installer/README.md)。

1. 下载 [群星安装包][install]，**全部解压**。双击 `安装群星.cmd`，看清目标目录后确认。安装器支持 x64 和 ARM64，不需要管理员权限。
2. 打开 Codex 的「设置 → 桌宠」，刷新列表或重启，选择 **群星 · 星航**。输入 `/pet` 可以显示或隐藏桌宠。
3. 想同时换配色，先留存原来的主题。在「设置 → 外观 → 深色主题 → 导入」粘贴安装器复制的星夜紫主题码。需要重复制或切换其他配色时，打开 `切换配色.html`。

安装器包含六套精绘、原画和推荐混搭，共八款原生桌宠。安装时会先备份需要替换的文件。若要撤销，请先在 Codex 切回其他桌宠，再运行 `恢复原状.cmd`。恢复只涉及安装器管理的桌宠文件，配色请在「外观」里切回。此安装器没有代码签名，也可以选择[手动安装](#把桌宠装进-codex)。

</details>

**手动安装**

1. 解压单包，找到 `qunxing-star` 等目录。合集和完整主题包在 `Qunxing/pet/` 里。若本机已有同名目录，先备份。
2. 将角色目录整体复制到 Windows 的 `%USERPROFILE%\.codex\pets\` 或 macOS、Linux 的 `~/.codex/pets/`。设置过 `CODEX_HOME` 的用户请使用其下的 `pets/`。最终的文件位置应当是 `pets/qunxing-star/pet.json`，旁边就是 `spritesheet.webp`。
3. 在支持桌宠的 Codex 里打开「设置 → 桌宠（Pets）」，刷新或重启，选择「群星 · 星航」。桌面端可用 `/pet` 显示或隐藏，支持终端图形的 Codex CLI 可用 `/pets qunxing-star` 与 `/pets off`。

Codex 一次使用一套九种任务状态。每张精灵图是 1536 × 1872 的透明 WebP，8 列 9 行，57 格动画，15 格留空。全部 63 项可在图鉴里自由挑选。要移除时先切换角色，再移走已安装的对应目录。

## 配色、壁纸与启动台

![四套配色，依次为星夜紫、蔷薇粉、极光青、月光白](docs/showcase/palette.webp)

| 星夜紫 | 蔷薇粉 | 极光青 | 月光白 |
| --- | --- | --- | --- |
| 深色 · Tokyo Night | 深色 · Tokyo Night | 深色 · Nord | 浅色 · GitHub Light |

在启动台的「主题配色」里选择平台并复制主题码。也可以直接复制 `theme/Windows/` 或 `theme/macOS/` 里以 `codex-theme-v1:` 开头的整行。先保存原来的配色，再打开 Codex「设置 → 外观」，在对应的深色或浅色主题里选择「导入」。如果当前版本没有导入入口，可以在启动台点击色块复制颜色。

- **壁纸与光影**可选择月上群星、舰桥星空、纯星海或七张透明立绘，也可在本地选择图片和视频。支持调节背景、玻璃效果和动效，保留在浏览器里的自选副本可以随时移除。
- **工作台**提供九条快捷指令、草稿、专注计时和项目路径。`Ctrl / ⌘ + K` 打开指令库，`Ctrl / ⌘ + S` 保存草稿，`Ctrl / ⌘ + Enter` 通过 `codex://threads/new` 预填本机 Codex 窗口，发送前仍由你确认。
- **终端**将 `terminal/themes/` 内的 `.tmTheme` 复制到 `~/.codex/themes/`，重开 CLI 后用 `/theme` 选择。还附有 Windows Terminal 和 iTerm2 方案。
- **第三方换肤**可选用 `skins/` 中的两种素材包。[Skin Switcher 包][skin]内含月上群星背景。详细路径和恢复方法见[主题使用说明](theme/使用说明.txt)。

启动台不读取账号、额度或项目内容。额度卡和台词是角色设定。项目路径和提示词可以包含私人信息，请在唤起本机客户端前检查内容，避免把密钥写入链接。浏览器可能限制本地文件存储、画中画和协议跳转。

## 独立桌宠

<div align="center">
<img src="docs/showcase/desktop-3.png" width="29%" alt="挥手报到">
<img src="docs/showcase/desktop-7.png" width="29%" alt="操作星舰终端">
<img src="docs/showcase/desktop-4.png" width="29%" alt="抱心庆祝">
</div>

- **[Windows x64][win] / [ARM64][winarm]** 完整解压后双击 `Qunxing.exe`。请保留同文件夹的运行时文件。
- **[Linux x64][linux]** 完整解压后进入目录，运行 `./Qunxing`。原生 Wayland 环境对窗口定位和置顶可能有限制。
- **[macOS 与其他受支持平台][source]** 下载桌宠源码包，安装 Node.js 22.12+ 后，在解压目录中运行 `npm ci` 和 `npm start`。首次安装需要网络。

右键点群星可开关随机动作、切换画风和动作、缩放、开启散步、控制置顶与音效。按 `Esc` 退出。便携包未另做应用签名，请保留系统安全设置。

可选的 [Codex 本地联动](desktop/README.md#可选的本地-codex-联动) 会根据工作、等待确认、结束等事件切换动作。首次运行保持关闭。启用前可以预览命令，安装后需自行在 Codex 审核。处理程序只转交固定状态词，不解析提示词、工程内容或会话记录。

## 从源码构建

使用 Node.js 22.12+、npm 和 Python 3。构建产物位于 `dist/site/`。

```sh
npm ci
npm run build
npm run preview
```

浏览器打开 `http://localhost:3000/`。测试使用系统 Chromium，也可以设置 `CHROMIUM_PATH` 或先执行 `npx playwright install chromium`。

```sh
npm test
npm run test:poses
npm run build:art
node tools/desktop.cjs source
```

- `npm test` 验证 216 张关键帧、342 个精绘播放帧、主题码、压缩包、精灵图、图鉴混搭、离线启动台和桌宠。`npm run test:poses` 对动画循环和不同采样率进行边界检查。
- 标准构建使用 `artwork/moves/` 中的透明 WebP。若需从原始四格 PNG 重新切片，可解压[原图包][frames]，用 `node tools/cels.cjs 解压目录` 导入。解压目录应包含 `Qunxing/`。用 `npm run build:frames -- 解压目录` 可重新打包。
- 用 `node tools/pet-links.cjs` 构建八款桌宠的安装页，用 `node tests/pet-links.cjs` 核验安装链接和主题码。
- Windows 随窗背景使用 Go 1.25+。运行 `npm run build:backdrop` 构建 x64 和 ARM64，用 `npm run test:backdrop` 验证。
- Windows 安装器在 `npm run build` 后用 `npm run build:installer` 构建，需要 Go 1.25+。可用 `npm run test:installer` 进行隔离测试。
- Linux 下可用 `python3 tests/cli.py` 对实际 Codex CLI 做隔离验证。依赖 Python 3.11+、`pexpect` 和支持桌宠的 CLI。便携版构建和宿主验证见[桌宠文档](desktop/README.md)。
- `npm run demo` 生成 MP4 演示，需要 FFmpeg、ffprobe 和 Noto CJK 字体。`npm run demo:postcard` 生成预览 GIF 与透明摸头 WebP。单只桌宠连播预览用 `node tools/shuffle-preview.cjs` 生成。

发行文件在 [GitHub Releases][release]，可用 [SHA256SUMS.txt][sums] 核对。启动台、动画、原画素材和桌宠宿主均可独立查看。

## 参考与致谢

界面与桌宠交互参考 [Antigravity Hakimi Theme](https://github.com/hillarybeasley8876-dot/antigravity-hakimi-theme)。群星的角色图、动画和宿主为本项目独立制作，角色立绘使用 AI 辅助绘制。图标来自 [Lucide](https://lucide.dev/)，浏览器导出使用 [JSZip](https://stuk.github.io/jszip/)。许可证随对应页面和运行时保留。

[Codex 外观说明](https://learn.chatgpt.com/docs/reference/settings#appearance) · [桌宠说明](https://learn.chatgpt.com/docs/pets) · [命令钩子](https://learn.chatgpt.com/docs/hooks) · [Codex Skin Switcher](https://github.com/bytefer/codex-skin-switcher) · [Codex Themes Desktop](https://github.com/NBchitu/CodexThemes-App)

本项目是独立的非官方主题，与 OpenAI 和第三方换肤工具没有隶属关系。

[links]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Pets.html
[install]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Codex-Install.zip
[frames]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Keyframes.zip
[full]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Codex.zip
[pet]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/qunxing-art.zip
[moe]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Moe.zip
[room]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/qunxing.html
[movie]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Showcase.mp4
[mix]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Mix.zip
[star]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/qunxing-star.zip
[hug]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/qunxing-hug.zip
[momo]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/qunxing-momo.zip
[sweet]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/qunxing-sweet.zip
[dream]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/qunxing-dream.zip
[orbit]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/qunxing-orbit.zip
[cli]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-CLI.zip
[art]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Illustrations.zip
[win]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Windows-x64.zip
[linux]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Linux-x64.zip
[source]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Desktop-Source.zip
[pat]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Headpat.webp
[sums]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/SHA256SUMS.txt
[release]: https://github.com/shrikayuki/astra_codex_theme/releases/tag/v4.1.0
[winarm]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Windows-arm64.zip
[wall]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/moonrise.png
[moon]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/astral.png
[skin]: https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.1.0/Qunxing-Skin-Switcher.zip
