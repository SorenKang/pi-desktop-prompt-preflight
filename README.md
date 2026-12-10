# 需求整理 · Prompt Preflight

PI-Desktop 输入框的独立插件。它只整理当前草稿，不发送消息、不启动 Agent，也不更改原生发送按钮或快捷键。

## 安装

需要 PI-Desktop **0.24.0 或更新版本**。在 [GitHub Releases](https://github.com/SorenKang/pi-desktop-prompt-preflight/releases) 下载 `.piplug`，到 PI-Desktop 的 **插件**页选择从文件安装并确认权限。从源码开发时，可在同一页面加载本目录。

## 使用

1. 写完草稿后，点击输入框工具栏的 **整理需求**。插件使用 PI-Desktop 中已就绪的默认模型（默认不可用时，使用列表中首个已就绪的模型）。
2. 对比原稿与候选。短需求可能只返回一版；如果存在会改变交付的歧义，插件展示一个澄清问题，关闭窗口后可补充原稿再整理。
3. 点击 **回填草稿**，继续编辑或用原生按钮发送。点击 **保留原文**、关闭窗口、整理失败或草稿已变化时，插件不会覆盖原稿。

## 数据与权限

- 整理时只把当前草稿的文字交给模型。附件、文件引用和其他插件的输入标记以无内容、无名称的占位符保留；改写破坏占位符的候选不能回填。
- 插件不读取会话历史或工作区文件，不保存草稿，也不处理发送事件。
- `renderer.extension` 用于输入框按钮、对比窗口和回填；`agent.complete` 用于一次无工具模型请求；`models.list` 用于寻找已就绪的模型。

## 开发验证

```powershell
node --test ./tests/preflight.test.mjs
```

用 `PluginCheck` 校验，再用 `PluginPack` 生成安装包。

## 许可证

[MIT](LICENSE)。
