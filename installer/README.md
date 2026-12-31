# 群星 Windows 安装器

下载 `Qunxing-Codex-Install.zip` 的用户请看[安装说明](安装说明.txt)。请使用资源管理器的「全部解压」，再双击「安装群星.cmd」。

本安装器用于 Codex 原生的九状态桌宠。需要一只群星持续随机播放全部 54 个动作，或想把龙娘壁纸铺满 Codex 原生聊天界面时，请使用 [Windows 独立桌宠](../desktop/README.md)。安装包内也附有两张宽屏壁纸和一张透明立绘。

## 从源码构建

使用 Node.js 22+ 和 Go 1.25+。Go 只在构建和源码测试时使用。发布包内的 x64 和 ARM64 程序使用 Go 标准库及 Windows 系统 API，不要求目标电脑安装 Node、Go 或额外运行库。

在仓库根目录执行以下命令。

```sh
npm ci
npm run build
node tools/installer.cjs
node tests/installer.cjs
```

构建工具读取 `dist/site` 的 Moe、Mix 两个压缩包和 Windows 主题码，输出 `dist/Qunxing-Codex-Install.zip`。使用本机 Go 编译器，可用 `QUNXING_GO` 指定其可执行文件。打包阶段不下载依赖或启动 Windows 程序。

- 加上 `--guide` 可用 Playwright 测试切换配色页面。测试直接提供本地文件内容，模拟剪贴板和设置链接。
- 在 Linux 上加上 `--codex` 可用 Python 3.11+、pexpect 和本地 Codex CLI 验收实际写入的八个桌宠。测试复用 `tests/cli.py` 里的受限会话，使用临时用户目录，不发送任务。
- 对其他系统交叉编译时，测试会检查 Windows PE 的目标架构、图形界面标记和素材摘要。Windows 对话框、剪贴板及客户端的协议接管仍需在 Windows 环境核验。

## 写入和恢复范围

`main_windows.go` 负责确认、复制主题码和请求打开 [Codex 设置](https://learn.chatgpt.com/docs/reference/commands#deep-links)。[官方桌宠文档](https://learn.chatgpt.com/docs/pets)要求用户在桌面客户端选择并唤醒宠物。安装器不写入 `config.toml`，也不使用私有客户端设置。

`assets.go` 核对目录、文件清单和打包时固化的摘要。`install.go` 只替换八个已知目录中的清单与精灵图。它先把同名旧文件写入 `CODEX_HOME/qunxing-backups/<UTC 时间>/`，再保存变更清单。发生写入错误时尝试回退。恢复前会检查备份和当前文件，避免覆盖安装后编辑的内容，并保留同目录其他文件。用户可以在每次恢复后查看该目录下的 `record.json`、`complete` 和 `restored` 记录。
