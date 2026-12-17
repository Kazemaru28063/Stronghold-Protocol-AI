# V1 发布说明

适配 [sganggs/Stronghold-Protocol](https://github.com/sganggs/Stronghold-Protocol) 的 0.2.4 发布版。2026-12-17 整理独立分发版。修改包括大厅与房间的 AI 配置、重布面板、服务端任务调度、推理接入、可选记录器及两项可选机制修正。`patches-024.json` 保存按原文件哈希匹配的文本增量和预期结果哈希。修改仅写入插件专用副本。安装前校验原版清单、运行文件及 ws 依赖。

## 组成和边界

- `plugin/` 提供房间配置、选路、可见信息快照、限时执行和偏好设置。`launcher.mjs` 读取插件相对路径。`runtime/` 沿用推理代码的模块目录，保留直接依赖、历史兼容模块、技能预设、评分参数和必要权重。目录名 training 和 research 沿用原引用关系。
- 运行时按原版游戏目录的干员记录生成技能配置。技能与模组预设不含玩家账号、导出时间或历史数据。没有附带对局、采样索引、调参记录和训练集。
- 运营采用规则与学生早期补位，选人保留骨架约束与候选竞争。布阵使用模型提出候选、规则修正及限时本地评估。真人重布锁定名单。只通过公开开局信息、己方信息及规则允许的队友信息对接。
- 封版标识 `b4073440348e160db02852bb305eb463305c7ff9188c9b3715bf1f78d6b2ef82`。主权重 `current.pt` 的 SHA-256 为 `0090b10571e51626d3de7e55c72604561f39499d503db83f0ebee72004c0d3bb`。基础校验权重为 `placement-network/model.pt`。`runtime/runtime.json` 记录部署后的文件校验值。仅使用可信来源的安装包和权重，请勿替换为来源不明的模型。
- 本次验收用于核对接入、加载和迁移。有限样本不能估计独立胜率。模型不保证覆盖全部禁用组合或所有玩家自选阵容。

## 构建

在本仓库根目录使用 Python 3.10。仅构建小包不需要模型推理环境。构建前请确认检出的文件保持原始换行。`install.py` 的占位符由构建过程填充，使用生成的安装器。

```powershell
python -B -X utf8 package_release.py dist/SP-AI-v1-thin.zip
```

免配置包在 Windows x64 构建。先安装 [Node.js 24.19.0](https://nodejs.org/dist/v24.19.0/) 并下载[对应许可文本](https://raw.githubusercontent.com/nodejs/node/v24.19.0/LICENSE)到仓库外。使用独立的官方 CPython 3.10.11 x64，按 `versions.json` 准备列出的包和 PyTorch CPU 版，确保安装记录和文件哈希完整。构建机应使用干净的解释器目录。脚本校验 Python 包内的安装记录，筛出运行文件和许可声明。首次收集时输出目录下不能已有 tools 文件夹。

```powershell
python -B -X utf8 collect_runtime.py ..\NODE-LICENSE.txt --output dist
python -B -X utf8 package_release.py dist/SP-AI-v1-win64.zip --tools dist/tools
```

两种安装包均不包含游戏文件树。`solo-v1.zip` 内含插件代码、权重和增量。推理环境独立校验。对外分发时应同时提供对应版本完整插件源码、许可和声明。不要提交个人游戏、整合目录、安装后的 ai-v1、原版数据或日志。

## 测试

将安装包解压后安装到单独的测试游戏目录。按默认选项安装，保留两项机制修正并关闭真人记录。测试会验证当前安装的记录模块和开关一致。仅在专用采集环境安装时显式传入 `--recorder`。请勿指向日常使用的游戏。测试会创建独立对局和本地日志。以下示例使用免配置版安装后的 Node.js。

```powershell
$env:AI_TEST_GAME = (Resolve-Path "..\test-game").Path
$node = Join-Path $env:AI_TEST_GAME "ai-v1\bin\node.exe"
& $node tests/test-server.mjs
& $node tests/test-network.mjs
& $node tests/test-mechanics.mjs
& $node tests/test-draft.mjs
& $node tests/test-live.mjs
$env:TEST_SEED = "143303764"
& $node tests/test-game.mjs emperor
$env:TEST_SEED = "30048"
$env:STOP_AT = "3"
& $node tests/test-game.mjs duyaoye pith emperor auto
```

服务测试使用临时本机端口。需要验证原版默认监听时，可在可信网络清空 HOST 变量后，指定 AI_TEST_IP 为本机的局域网或组网 IPv4 地址，再运行 tests/test-network.mjs --lan。它会让两个客户端通过 HTTP 和 WebSocket 完成握手、建房和加入同一房间。实战受 CPU 性能、可用内存和限时搜索影响，对局结果可能变化。固定玩法遇到禁用时可能自动改选，实际选路以日志为准。

## 许可与来源

插件源代码和代码增量按 GPL-3.0-or-later 提供。参见 [LICENSE](LICENSE)、[原项目声明](NOTICE.md)及其第 7 条附加许可。原作名称、角色、数据与美术素材由相应权利人保留权利。涉及这些内容请遵守原项目的非商业使用说明。第三方依赖保持各自许可。

免配置包保留 `tools/NODE-LICENSE.txt`、`tools/python/LICENSE.txt` 及 `tools/python/Lib/site-packages` 中各软件包的许可文件和第三方声明。运行环境包括 [Python](https://www.python.org/)、[Node.js](https://nodejs.org/)、[PyTorch](https://pytorch.org/)、[NumPy](https://numpy.org/) 和 [SciPy](https://scipy.org/)。上游游戏第三方组件见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
