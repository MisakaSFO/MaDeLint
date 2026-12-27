**代码是 AI 写的，脏话是你说的。**

### 新增土耳其语 / Turkish support

- 在语言菜单中选择 **Türkçe**，或使用首选语言为土耳其语的浏览器。界面、报告和 PNG 分享图现在支持九种语言。
- 增加 1,036 个土耳其语词条，词库共 3,648 条。支持常见的全大写和省略变音符号的写法，修复了大写 `İ` 导致的漏检。单独出现的 `LAN` 和 `AMQ` 不计入统计。

Choose **Türkçe** in the language menu or set Turkish as your browser’s preferred language. The interface, reports and share cards now support nine languages. The 1,036 new Turkish entries include common ASCII and all-caps variants. Matching now handles dotted `İ` correctly.

感谢 @lasombraz 贡献 [PR #1](https://github.com/MisakaSFO/MaDeLint/pull/1) · [完整变更 / Full changelog](https://github.com/MisakaSFO/MaDeLint/compare/v1.0.0...v1.1.0)

### 下载 / Downloads

**完整解压，运行启动器，在浏览器中点击「开始扫描」。** 各平台的便携包都包含 Node.js 和编译好的 React 界面，可以离线运行。对话留在本机。

**Extract the whole archive, run the launcher and click Start scan.** The portable builds include Node.js and the React app. Your conversations stay on your device.

| 系统 / OS | Intel 或 AMD · x64 | ARM64 | 启动器 / Launcher |
| --- | --- | --- | --- |
| Windows | [x64 ZIP](https://github.com/MisakaSFO/MaDeLint/releases/download/v1.1.0/madelint-1.1.0-windows-x64.zip) | [ARM64 ZIP](https://github.com/MisakaSFO/MaDeLint/releases/download/v1.1.0/madelint-1.1.0-windows-arm64.zip) | `MaDeLint.cmd` |
| macOS | [Intel](https://github.com/MisakaSFO/MaDeLint/releases/download/v1.1.0/madelint-1.1.0-macos-x64.tar.gz) | [Apple Silicon](https://github.com/MisakaSFO/MaDeLint/releases/download/v1.1.0/madelint-1.1.0-macos-arm64.tar.gz) | `MaDeLint.command` |
| Linux · glibc | [x64](https://github.com/MisakaSFO/MaDeLint/releases/download/v1.1.0/madelint-1.1.0-linux-x64.tar.gz) | [ARM64](https://github.com/MisakaSFO/MaDeLint/releases/download/v1.1.0/madelint-1.1.0-linux-arm64.tar.gz) | `./madelint` |

- macOS 的 M 系列芯片请下载 Apple Silicon。Windows 和 Linux 的常见 Intel、AMD 电脑请选择 x64。
- 如浏览器没有自动打开，请复制终端显示的完整本机网址。按 `Ctrl+C` 停止服务。加 `--demo` 可体验虚构数据。
- 启动脚本未经代码签名，系统可能提示确认。可用 [SHA256SUMS.txt](https://github.com/MisakaSFO/MaDeLint/releases/download/v1.1.0/SHA256SUMS.txt) 核对下载文件。

The M series uses Apple Silicon. If the browser does not open, follow the local URL in your terminal. Use `--demo` for sample data and `Ctrl+C` to stop. Launch scripts are unsigned. Check downloads against SHA256SUMS.txt.

### Node.js 用户 / Node.js users

单独的 [madelint-1.1.0.tgz](https://github.com/MisakaSFO/MaDeLint/releases/download/v1.1.0/madelint-1.1.0.tgz) 是通用 npm 安装包，需要 Node.js 22.15+ 和联网安装依赖。下载后可从文件安装。

```sh
npm install -g ./madelint-1.1.0.tgz
madelint
```

[项目说明 / Documentation](https://github.com/MisakaSFO/MaDeLint#readme) · [反馈问题 / Report an issue](https://github.com/MisakaSFO/MaDeLint/issues)
