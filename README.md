# mini-cordis

用 DeepSeek Harness 的 Cordis 框架，从零构建一个完整的 Agent 运行时。

## 这个项目是什么

[Cordis](https://github.com/cordiverse/cordis) 是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）底层的插件框架，
核心主张是「时空可组合性」——插件不仅能自由组合（空间），还能在运行时随时挂载/卸载/热替换（时间），且不留残迹。

dsh 的「一切皆插件」不是营销话术：模型适配器、工具注册表、会话日志、甚至 agent loop 本身，
都是跑在 Cordis 上的普通插件，全部可以从配置替换。

本教程以理解 Agent 运行时原理为目的，入口不是概念也不是 API 列表，
而是用 Cordis 一步步做出一个完整的最小 Agent 运行时（mini-dsh）。

## 前置知识

- 会写 TypeScript / JavaScript（函数、类、`async/await`、ESM import）
- 了解 JavaScript Proxy 的基本概念（不要求写过）
- 有大模型的基本使用经验（发过 API 请求、知道 token 是什么）
- 不需要 Cordis 或 dsh 的任何先验知识

## 运行环境

| 项 | 要求 |
|---|---|
| Node.js | 22.x 及以上（推荐 24.x） |
| 包管理 | npm 或 pnpm 均可 |
| TypeScript | 由 `tsx` 直接运行，无需手动编译 |
| 模型 API Key | 不需要。第 9 章内置 mock Provider，无需任何 API key 即可跑通完整 agent loop；接真实模型见第 9.5 节 |

## 内容导航

| 章 | 标题 | 关键内容 | 代码 |
|---|---|---|---|
| 01 | [先跑起来](docs/01-first-plugin.md) | 环境搭建；Loader；第一个插件 | `code/ch01` |
| 02 | [生命周期与效果](docs/02-lifecycle-and-effects.md) | Fiber；`ctx.effect()`；卸载回滚 | `code/ch02` |
| 03 | [服务与依赖](docs/03-services.md) | `Service` 子类；`ctx.provide`；`inject` | `code/ch03` |
| 04 | [事件系统](docs/04-events.md) | 声明合并；五种派发模式；waterfall | `code/ch04` |
| 05 | [配置与校验](docs/05-config.md) | `cordis.yml` 配置行；Schema 校验 | `code/ch05` |
| 06 | [组合与热重载](docs/06-composition-and-hmr.md) | 插件树；HMR；诊断不加载的插件 | `code/ch06` |
| 07 | [作用域与隔离](docs/07-scope-and-isolate.md) | `extend` / `isolate`；per-agent 能力集 | `code/ch07` |
| 08 | [对接 harness 服务](docs/08-into-the-harness.md) | 工具注册；执行管线；观察事件 | `code/ch08` |
| 09 | [完整的 mini-dsh](docs/09-full-runtime.md) | LLM 适配器；agent loop；会话持久化 | `code/ch09` |
| 10 | [毕业设计与延伸](docs/10-graduation.md) | 对照 dsh 源码；插件市场思路；升级路线 | （纯文档章，练习基于 ch09 代码） |

## 目录结构

```
mini-cordis/
├── docs/                  # 教程正文，一章一个 Markdown
│   ├── 01-…10-*.md
│   ├── index.md           # 文档站首页
│   └── .vitepress/        # VitePress 配置（侧边栏/搜索/主题）
├── code/                  # 逐章代码，每章目录独立可跑
│   ├── ch01/ … ch09/      # ch01-ch09 全部经过实际运行验证
│   └── package.json       # npm install 后逐章运行（npm run ch01 等）
├── package.json           # 文档站脚本（npm run docs:dev 等）
└── README.md
```

## 在线文档站（推荐）

**[https://jigsaw-wxf.github.io/mini-cordis/](https://jigsaw-wxf.github.io/mini-cordis/)** —— 无需安装任何环境，直接在线访问。

如果想本地跑：

```bash
npm install          # 仓库根目录，安装 VitePress
npm run docs:dev     # http://localhost:5173/
npm run docs:build   # 构建静态站点，产物在 docs/.vitepress/dist
```

左侧是章节导航（按三篇组织），右侧是正文，每章开头有「本章代码」直达链接，
文档站内置全文搜索。

## 怎么学

每章的流程都一样：

1. 在文档站读章节，理解这一章解决的问题
2. 通过章首的「本章代码」链接对照 `code/NN/` 看代码
3. 在 `code/` 目录下运行 `npm run chNN`（或 `node --import tsx chNN/run.ts`）
4. 完成章末的「动手练习」，改一改、破坏一下、观察行为

每章代码都是独立可运行的，不依赖前一章的产物（除了第 9 章会组装前面所有概念）。

## 参考资源

- [Cordis 官方仓库](https://github.com/cordiverse/cordis)（10.3k stars，MIT）
- [DeepSeek Harness 仓库](https://github.com/deepseek-ai/deepseek-harness)
- [dsh 内置 Cordis 教程](https://github.com/deepseek-ai/deepseek-harness/tree/master/docs/cordis-tutorial)（本教程的重要参照）
- 论文：*A Programming Paradigm for Spatiotemporal Composability*（arXiv:2608.25512）

## 许可

教程正文采用 CC BY-NC-SA 4.0；`code/` 下的示例代码可自由用于学习与商业项目。