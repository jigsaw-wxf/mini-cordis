---
layout: home

hero:
  name: mini-cordis
  text: 从零构建一个 Agent 运行时
  tagline: 用 DeepSeek Harness 的 Cordis 插件框架，一章一章跑通一个完整的 mini-dsh
  actions:
    - theme: brand
      text: 开始学习 · 第 1 章
      link: /01-first-plugin
    - theme: alt
      text: 直接看成品 mini-dsh
      link: /09-full-runtime

features:
  - icon: 🧩
    title: 一切皆插件
    details: 模型适配器、工具注册表、会话日志、agent loop 本身，全是 Cordis 上的普通插件，全部可从配置替换。
  - icon: ⏱️
    title: 时空可组合性
    details: 插件不仅自由组合（空间），还能运行时随时挂载、卸载、热替换（时间），且不留残迹。
  - icon: 🤖
    title: 终点是真东西
    details: 十章之后你手里是一个能跑完整 Turn/Step 循环的 mini Agent 运行时，不是 TODO 列表。
---

## 这个项目是什么

[Cordis](https://github.com/cordiverse/cordis) 是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）底层的插件框架。
dsh 的「一切皆插件」不是营销话术——本教程的目标就是让你亲手验证这句话。

入口不是概念，也不是 API 列表，而是：**用 Cordis 一步步做出一个完整的最小 Agent 运行时**。

## 怎么学

每章的流程都一样：

1. 读左侧导航里的章节文档，理解这一章解决的问题
2. 对照文档打开 `code/chNN/` 看代码（文档里有指向代码的链接）
3. 运行：`npm run chNN`（在 `code/` 目录下）
4. 完成章末的「动手练习」——改一改、破坏一下、观察行为

## 前置知识

- 会写 TypeScript / JavaScript（函数、类、`async/await`、ESM import）
- 了解 JavaScript Proxy 的基本概念（不要求写过）
- 有大模型的基本使用经验
- **不需要** Cordis 或 dsh 的任何先验知识，也**不需要**模型 API Key（第 9 章内置 mock Provider）