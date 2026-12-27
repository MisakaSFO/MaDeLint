# 码德 MaDe

**代码是 AI 写的，脏话是你说的。**

「码德」既是写代码的职业道德，也谐音「妈的」。项目名为 `madelint`。码德分和称号只是给自己看的玩笑，不评判职业素养。

在你自己的电脑上打开网页，点一次 **开始扫描**，就能看到跨助手的年度码德报告。支持按助手和日期筛选、比较命中率、查看时段分布、隐藏敏感词和生成社交分享图。灵感来自 [Yeuoly/maleme](https://github.com/Yeuoly/maleme)。

## [下载 v1.1.0 便携版](https://github.com/MisakaSFO/MaDeLint/releases/tag/v1.1.0)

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

## 通过 npm 启动

需要 Node.js 22.15 或以上版本，推荐 Node.js 24。请先确认 [npm 上的 madelint](https://www.npmjs.com/package/madelint) 指向本仓库。若尚未发布，请[从源码启动](#从源码启动)。发布后任选一条命令即可。

```sh
npx madelint
pnpm dlx madelint
npm exec -- madelint
```

加上 `--demo` 可以先试用虚构数据，例如 `npx madelint --demo`。npm 上架相应版本后，可固定版本运行 `npx madelint@1.1.0` 或 `pnpm dlx madelint@1.1.0`。也可以[从源码启动](#从源码启动)。

## 九种界面语言，一次扫描

简体中文 · 繁體中文 · English · 한국어 · Español · 日本語 · Deutsch · Русский · Türkçe

首次打开时会按浏览器的语言偏好选择界面。可在页头切换语言，首页、报告、统计说明和导出的 PNG 一起切换，保留当前筛选条件。浏览器允许时，只在当前本机网址保存语言偏好。重启服务后端口可能改变。

每次扫描会同时匹配全部语言，混写也能识别。词频显示词库里的原词，切换界面不会翻译命中词，也不会重新读取聊天。词库和翻译文件随项目一起安装，不调用在线翻译或模型服务。

**Quick start** · With Node.js 22.15 or later, run `npm ci`, then `npm start`. Pick your language in the header and click **Start scan**. The report stays on your computer. Use **Export image** to share a scorecard without personal messages, word lists or assistant names. The optional caption comes from a built-in list. Run `npm run demo` for fictional data.

[预览八种语言的分享图](docs/languages.png)

## 从源码启动

在终端运行以下命令。

```sh
git clone https://github.com/MisakaSFO/MaDeLint.git
cd MaDeLint
npm ci
npm start
```

也可以在安装 Node.js 后，双击 macOS 的 `生成报告.command` 或 Windows 的 `start-windows.cmd`。首次安装依赖需要访问 npm。之后应用和扫描均可离线运行。

1. 浏览器自动打开本机网页。如果没有打开，请复制终端里的完整网址到同一台电脑的浏览器。
2. 点击 **开始扫描**。首页不会预读聊天记录。文件较多时可能需要几十秒，可以在页面上查看当前正在处理的来源。
3. 有当年数据时优先显示当年的码德报告，统计到扫描当天。可切换到有记录的往年、全部时间或自定日期，选择单个助手，或打开 **只看骂人和粗口** 排除普通吐槽。展开「数据来源与读取情况」可以核对哪些来源实际读到了消息。
4. 点击 **导出分享图**，选择尺寸，保存 PNG。设备支持时也可复制图片或调用系统分享。重新扫描会替换上次的报告。
5. 在运行服务的终端按 `Ctrl+C` 停止服务，并关闭浏览器标签页。

只想体验界面时，运行 `npm run demo`，然后点击 **查看示例报告**。演示使用虚构记录。

## 你的码德分

每条消息只取最高权重，单纯吐槽计 0，含粗口且没有骂人计 1，轻度、中度、重度骂人分别计 2、4、8。没有分组的自定义词单独命中不扣分。骂人消息数按条计算，无法确定骂的对象。筛掉吐槽不影响分数。

设总消息数为 N，权重之和为 W。分数按 `max(0, round(100 × (1 − W / (N + 10))))` 计算。分母加 10 是为了减少小样本的波动。没有消息时不打分。

| 码德分 | 称号 |
| --- | --- |
| 90–100 | 赛博圣人 |
| 70–89 | 情绪稳定 |
| 50–69 | 略失码德 |
| 30–49 | 码德败坏 |
| 10–29 | 祖安工程师 |
| 0–9 | 不讲码德 |

同一筛选范围内至少有 3 个活跃月份时，用当前分数与自己各月的分数比较。只算严格低于当前分数的月份，除以有消息的月份数。没有全国排名，也不上传数据建立排行榜。

**Token 用量**只统计可读取的用量字段。例如 Codex 的 `token_count` 累计量取增量，Claude 风格的助手响应读取 `usage`，Gemini 和 OpenCode 的部分记录读取 `tokens`。可识别的重复快照只计一次。按用量事件的本地日期筛选，无法确定时间的用量仅计入全部时间。缺少可识别记录时显示「无记录」。即便有数字也可能只覆盖部分会话，不能作为账单。点开数字可核对各助手的记录。

**高频短句**只比较当前范围里至少出现两次的单行命中消息。限定 3 到 80 个 UTF-16 代码单元，合并大小写、全半角和结尾标点差异，跳过部分疑似路径、链接、邮箱和长数字。并列时显示先读到的一句。原句默认不显示，主动点击「查看原句」才会从本机服务取回。此过滤无法保证去除所有隐私内容。

## 分享图

分享图包含当前范围、分数、称号、统计和趣味文案，默认不带任何聊天原句、词表、文件路径或助手名。如果高频短句与[内置公开句式](src/sayings.js)一致，可勾选加入预设金句。绘图代码只接收句式编号，不能接收用户自写的句子。下图是虚构数据，已勾选预设金句。

| [方形 1:1](docs/square.png) | [竖版 4:5](docs/portrait.png) | [长图 9:16](docs/story.png) |
| --- | --- | --- |
| ![方形示例](docs/square.png) | ![竖版示例](docs/portrait.png) | ![长图示例](docs/story.png) |
| 1080 × 1080 | 1080 × 1350 | 1080 × 1920 |

## 数据留在哪里

React 页面和扫描进程运行在同一台电脑。Node 服务只监听 `127.0.0.1`，每次启动分配随机端口和访问路径。请勿转发本机网址或把服务暴露到公网。浏览器只能发出无参数的扫描请求，无法指定任意文件路径。无需登录、上传文件或粘贴对话。

扫描进程按已知路径只读会话，逐条聚合用户输入。报告接口只返回汇总、命中词频、短句计数和读取情况。重复的短句暂存在本机服务内存里，通过随机编号按需取回。重新扫描或停止服务会清除服务内存中的旧短句。报告和短句均不会自动写入仓库。分享前请预览 PNG，避免直接截取包含命中词的分析页面。

## 自动读取范围

共 **33 个可读取来源**。首页和报告的[来源图标](docs/sources.png)随应用离线加载，[图标来源和许可说明](ui/brands/README.md)随包附带。同一品牌的不同客户端可能共用图标。

以下状态区分本次开发时读到过真实数据的来源，以及用构造的样例验证过的来源。不同版本、定制安装位置、聊天清理、云端同步和数据库变更都会影响覆盖率。Windows 和 Linux 使用了模拟目录测试。运行 `node src/cli.js --list` 可查看当前系统的具体路径。

| 来源和命令行 ID | 识别的本地记录 | 验证 |
| --- | --- | --- |
| Codex · codex | `.codex/sessions` 和 `archived_sessions` 下的 JSONL、JSONL.ZST，补读未保留会话的 history.jsonl | macOS 实测 |
| Claude Code · claude | `.claude/projects`、transcripts 和缺失会话的 history.jsonl | macOS 实测 |
| Claude Cowork · cowork | Claude 的 local-agent-mode-sessions 审计 JSONL | macOS 实测 |
| OpenCode · opencode | opencode.db 里的 message 和 part | macOS 实测 |
| Gemini CLI · gemini | `.gemini/tmp/*/chats/session-*.json` 和 JSONL | macOS 实测 JSON |
| Pi · pi | `.pi/agent/sessions` 主会话 | macOS 实测 |
| Cline · cline | CLI 和编辑器扩展的 ui_messages.json | macOS 实测 CLI |
| Cursor · cursor | state.vscdb 的 cursorDiskKV，agent-transcripts 下的 JSONL 或 TXT | 样例 |
| Cursor CLI · cursorcli | `.cursor/chats` 的 store.db 中可读的用户 JSON 块 | 样例 |
| Copilot CLI · copilot | `.copilot/session-state` 的用户事件 | 样例 |
| VS Code Copilot · vscode | chatSessions 和 emptyWindowChatSessions，含 JSONL 增量更新 | 样例 |
| Kilo Code · kilo | kilo.db 和扩展的 ui_messages.json | 样例 |
| Roo Code · roo | 扩展任务的 ui_messages.json | 样例 |
| Qwen Code · qwen | `.qwen/projects` 聊天 JSONL 和 tmp 下的聊天 JSON | 样例 |
| Qoder CLI · qoder | `.qoder/projects` 的 JSONL | 样例 |
| Qoder CLI CN · qodercn | `.qoder-cn/projects` 的 JSONL | 样例 |
| DeepSeek Harness · dsh | `.dsh/sessions` 的 session 文件，含版本号、连续 Zstandard 压缩帧及 `.segments/sessions.sqlite` 的内联记录 | 公开快照及样例 |
| WorkBuddy · workbuddy | `.workbuddy/projects/*/*.jsonl` 及压缩副本 | 样例 |
| CodeBuddy Code · codebuddy | `.codebuddy/projects/*/*.jsonl` 及压缩副本 | 样例 |
| GLM Code · glmcode | `.glmcode/sessions.json` 和 `.glmcode/sessions` 下的 JSON 或 JSONL | 样例 |
| ZCode · zcode | `.zcode/cli/db/db.sqlite` 中用户输入的文本片段 | 样例 |
| iFlow CLI · iflow | `.iflow/projects/*/session-*.jsonl` 历史记录 | 样例 |
| Kiro · kiro | `.kiro/sessions` 的 messages.jsonl 和 kiro-cli 的 conversations_v2 | 样例 |
| Mistral Vibe · vibe | `.vibe/logs/session` 的 messages.jsonl | 样例 |
| Zed · zed | threads.db 的 JSON 或 Zstandard 线程 | 样例 |
| OpenClaw · openclaw | `.openclaw/agents/*/sessions` 和旧版 clawdbot 目录 | 样例 |
| Hermes Agent · hermes | state.db 和独立配置的 state.db | 样例 |
| Goose · goose | sessions.db 的用户消息 | 样例 |
| Kimi Code · kimi | `.kimi/sessions` 的 context.jsonl | 样例 |
| Amp · amp | amp/threads 中的 JSON | 样例 |
| Factory Droid · factory | `.factory/sessions` 的 JSONL | 样例 |
| Continue · continue | `.continue/sessions` 的 history | 样例 |
| Antigravity · antigravity | brain 下的 transcript_full.jsonl 或 transcript.jsonl | 样例，仅限明文日志 |

来源按保存会话的工具区分。例如在 Claude Code 里使用 GLM 模型时，消息会归到 Claude Code。GLM Code 对应 `glmcode` 的本地会话，使用 GLM 系列图标。没有逐条时间戳的历史只能在「全部时间」查看。DeepSeek Harness 选择同一目录里能读到消息的最高版本日志，SQLite 的外部冷归档暂不展开。

另有 2 个仅识别文件存在的来源。Windsurf 的 Cascade 文件、Trae 和 Trae CN 的专用数据库都不解析内容。Antigravity 的 .pb 同样只做提示。只有云端历史、没有可读取本地记录的聊天不会参与统计。没有读到记录不等于零次命中。

## 可选设置

```sh
npm start -- --only codex,claude,cursor
npm start -- --only dsh,workbuddy,codebuddy,glmcode,zcode,qodercn,iflow
npm start -- --dict .local/extra.txt --ignore .local/ignore.txt
npm start -- --no-open
npm start -- --list
```

- `--only` 限制可扫描的助手。页面筛选只改变报告视图，不改变扫描范围。
- `--home` 指定用户根目录，并忽略默认环境变量路径。常规扫描支持 CODEX_HOME、CLAUDE_CONFIG_DIR、DSH_HOME、WORKBUDDY_HOME、CODEBUDDY_CONFIG_DIR、QODERCN_CONFIG_DIR、XDG_DATA_HOME、XDG_CONFIG_HOME、APPDATA 和 LOCALAPPDATA。
- 自定义词表和排除词表使用 UTF-8，每行一个词，以 # 开头的行是注释。请将个人配置放在 Git 已忽略的 `.local/` 中。内置词表见 [src/lexicon.txt](src/lexicon.txt)。
- `--no-open` 只打印网址。`--list` 只显示已知路径，不启动服务。部分 Node 版本会打印原生 SQLite 的实验特性提示。

## 骂人、粗口与吐槽

[内置词库](src/lexicon.txt) 收录 3,648 个去重词条，包含短语、常见变体和地区用语。简繁写法相同或跨语言共用的词只收录一次。下表是默认分级的例子，具体级别按词条设定。

| 类型 | 判断依据 | 例子 |
| --- | --- | --- |
| 骂人 · 轻度 | 轻微贬低或挖苦 | 笨蛋、바보 |
| 骂人 · 中度 | 直接羞辱或贬低能力 | 蠢猪、蠢豬、idiot、Arschloch |
| 骂人 · 重度 | 强烈人身攻击、辱及家人或恶毒诅咒 | 操你妈、幹你娘、fuck you、hijo de puta、死ね、пошёл нахуй |
| 粗口 | 爆粗或感叹，词语本身没有明确攻击对象 | 卧槽、靠北、holy shit、Scheiße |
| 吐槽 | 抱怨、质疑、表达不满 | 又改错了、qué desastre、時間の無駄 |

**骂人强度按消息计，表达类型按词频计。** 例如同一条消息写了「蠢猪，操你妈，操你妈」，命中消息为 1 条，骂人词频为 3 次，强度只记重度 1 条。单独的粗口或吐槽不分级。界面里的每个命中词都标有类型，骂人词另标强度。

词表从左往右扫描，在同一位置取最长匹配。例如「操你妈」只算一次重度骂人，不再拆出「操」和「妈」。扫描会归一化全半角、大小写、常见空白和弯引号，检查拉丁与西里尔字母的词边界，并排除部分常见歧义。强度是根据措辞做的粗略估计，地区习惯、朋友间的玩笑和未收录的拼写都可能影响准确性。

若想按自己的习惯调整分级，可在 `.local/extra.txt` 中使用 `[骂人·轻度]`、`[骂人·中度]`、`[骂人·重度]`、`[粗口]`、`[吐槽]` 分组，每行一个词，配合 `--dict` 启动。同名词会覆盖默认分类。旧分组 `[骂人]` 默认按中度统计，未分组的新增词归入自定义。`--ignore` 用于跳过匹配到的完整词条。

## 统计口径和隐私

每条用户消息只计一次命中，词频保留每次出现。同一句里既有粗口又有吐槽，开启「只看骂人和粗口」后仍计一条，吐槽词不计入词频。自定义词默认归入严格统计。切换命中率时，分母是对应助手的非空用户文字消息数。命中率低、消息数少时，请结合样本量判断。

尽量跳过工具调用、系统上下文、子代理、代码块、链接和引用。不同客户端可能把自动上下文记成用户输入。Codex 在同一文件内优先选取完成事件，其次是 user_message，最后使用 response_item 兜底。不同版本混写、缺失 ID、会话分支或导出副本都可能造成漏计或重复。词表无法判断引用、反讽、语气和指向对象，统计只代表词语命中。

## 开发与测试

- React 19 渲染首页、报告和分享图预览。文案在 [ui/locales](ui/locales)，语言选择逻辑在 [ui/i18n.js](ui/i18n.js)。TanStack Query 负责手动启动扫描及查询进度，TanStack Table 负责来源表排序。
- [本机服务](src/server.js) 使用工作线程扫描，页面仅访问同源接口。`npm run build` 用 esbuild 验证前端编译并输出 JS、CSS 到 dist。正常启动时在内存中打包，无需预构建。
- 新增助手时，在 [来源配置](src/sources.js) 中限定目录和文件名，再在 [文本解析器](src/formats.js) 或 [数据库读取器](src/database.js) 中只提取用户输入。在 [图标映射](ui/brands.js) 里注册本地资源，在 [扫描测试](test/sources.test.js) 补充虚构样例，避免提交真实聊天记录。
- `npm test` 覆盖路径识别、角色过滤、去重、词表、报告筛选、接口限制和 React 交互。[多语言测试](test/languages.test.js) 会检查每个内置词条、混合语言、强度计数和翻译占位符。测试使用临时目录及合成记录。限制监听回环端口的环境会跳过端口测试。

## 格式参考

- Codex 的输入历史字段见 [OpenAI 消息历史源码](https://github.com/openai/codex/blob/main/codex-rs/message-history/src/lib.rs)，Claude Code 的 history 与会话文件差异见 [Claude Code issue 24704](https://github.com/anthropics/claude-code/issues/24704)。
- Gemini CLI 的记录类型见 [chatRecordingTypes.ts](https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/services/chatRecordingTypes.ts)，VS Code 的增量记录见 [objectMutationLog.ts](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/chat/common/model/objectMutationLog.ts)。
- Zed 的存储结构见 [Agent 数据库实现](https://github.com/zed-industries/zed/blob/main/crates/agent/src/db.rs)，Kimi Code 的目录见 [数据位置文档](https://github.com/MoonshotAI/kimi-cli/blob/main/docs/en/configuration/data-locations.md)。

- DeepSeek Harness 的[官方样例](https://github.com/deepseek-ai/deepseek-harness/blob/master/snapshots/session/dynamic-tool-updates/session.v4.jsonl)和 [SQLite 存储说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/session/session-persistence-sqlite/README.md)用于核对用户事件、用量和会话分支。压缩帧边界按 [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878.html#section-3.1.1) 读取。
- WorkBuddy 与 CodeBuddy Code 的字段见[社区样本分析](https://github.com/Javis603/token-monitor/issues/744)。GLM Code 的记录见 [glmcode 版本差异](https://my.diffend.io/npm/glmcode/0.1.3/0.1.6)，ZCode 的路径见[官方会话说明](https://github.com/zai-org/ZCode/blob/main/apps/zcode-cli/docs/usage/06-sessions.md)。
- Qoder 国内版见[会话管理](https://docs.qoder.cn/cli/sessions)，iFlow CLI 见 [cc-connect 的本地会话读取实现](https://github.com/chenhg5/cc-connect/blob/main/agent/iflow/iflow.go)。
