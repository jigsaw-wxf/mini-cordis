# 第 1 章 · 先跑起来

> 📂 本章代码：[code/ch01/](../code/ch01/) · 运行：`npm run ch01`

> 目标：搭好环境，理解 Cordis 的定位，写出并运行第一个插件。

## 1.1 Cordis 是什么

[Cordis](https://github.com/cordiverse/cordis) 是一个 Node.js 插件框架，
核心主张是「时空可组合性」（Spatiotemporal Composability）：

- **空间可组合**：插件之间通过共享上下文（Context）自由组合，没有特权核心
- **时间可组合**：插件可以在运行时随时挂载、卸载、热替换，且不留残迹

它是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）的底层框架。
dsh 的「一切皆插件」不是口号——模型适配器、工具注册表、会话日志、甚至 agent loop 本身，
都是跑在 Cordis 上的普通插件。

一句话总结 Cordis 的五个核心概念（后面每章展开一个）：

| 概念 | 一句话 | 章节 |
|---|---|---|
| 插件 | 一个实现了 `apply(ctx)` 的对象 | 本章 |
| 效果 | 所有注册都可逆，卸载时自动回滚 | 第 2 章 |
| 服务 | 在 `ctx` 上按 key 提供/发现能力 | 第 3 章 |
| 事件 | 类型化的通信，五种派发模式 | 第 4 章 |
| 配置 | `cordis.yml` 声明插件树，支持热重载 | 第 5-6 章 |

```mermaid
flowchart TB
    CFG["cordis.yml<br/>配置声明插件树（第 5-6 章）"]
    CFG -->|"Include 加载"| PLG["插件<br/>apply(ctx)（第 1 章）"]
    PLG -->|"ctx.effect / ctx.on<br/>注册即可逆（第 2 章）"| EFF["效果回滚<br/>卸载零残迹"]
    PLG -->|"Service 提供能力（第 3 章）"| SVC["ctx 上的服务"]
    PLG -->|"事件通信（第 4 章）"| EVT["类型化事件"]
    SVC -.->|"inject 依赖"| PLG
    EVT -.->|"解耦通知"| PLG
```

## 1.2 环境准备

需要 Node.js 22 及以上。在 `code/` 目录安装依赖：

```sh
cd code
npm install
```

依赖清单（`code/package.json`）：

| 包 | 版本 | 作用 |
|---|---|---|
| `cordis` | 4.0.0-rc.15 | 框架核心 |
| `@cordisjs/fs` | 2.0.0-rc.2 | 文件系统服务定义 |
| `@cordisjs/fs-node` | 1.0.0-rc.0 | Node 文件系统实现 |
| `@cordisjs/include` | 2.0.0-rc.2 | 从配置文件加载插件 |
| `@cordisjs/spec` | 1.0.0-rc.0 | 配置声明规范 |
| `tsx` | ^4.19 | 直接运行 TypeScript，无需编译 |

## 1.3 第一个插件

Cordis 插件就是一个带 `apply(ctx)` 函数的对象。在 `code/ch01/` 创建 `hello.ts`：

```ts
import type { Context } from 'cordis'

export const name = 'hello'

export function apply(ctx: Context) {
  console.log('hello from my first plugin')
}
```

`name` 是可选的展示元数据，用于诊断时标识插件。

## 1.4 用配置组装应用

Cordis 应用不是代码 bootstrap 出来的，而是**配置组合**出来的。
创建 `code/ch01/cordis.yml`：

```yaml
- id: hello
  name: './hello.ts'
```

这是一个插件条目列表。`id` 是条目的唯一标识（必填），`name` 是模块说明符
（相对路径或 npm 包名）。

## 1.5 运行

创建 `code/ch01/run.ts`，它做三件事：创建根上下文、挂载文件系统服务、
用 Include 加载配置文件：

```ts
import { Context } from 'cordis'
import Fs from '@cordisjs/fs'
import FsNode from '@cordisjs/fs-node'
import Include from '@cordisjs/include'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const dir = path.dirname(fileURLToPath(import.meta.url))

const ctx = new Context()
ctx.plugin(Fs)
ctx.plugin(FsNode, { mount: 'file:' })
ctx.plugin(Include, { path: path.join(dir, 'cordis.yml'), watch: false })
```

运行：

```sh
cd code
node --import tsx ch01/run.ts
```

预期输出：

```
hello from my first plugin
```

## 1.6 发生了什么

1. `new Context()` 创建根上下文，自带 logger、registry、events 等内置服务
2. `ctx.plugin(Fs)` 挂载文件系统服务定义（提供 `ctx.std.fs`）
3. `ctx.plugin(FsNode, ...)` 挂载 Node 实现（mount 到 `file:` 前缀）
4. `ctx.plugin(Include, ...)` 读取 `cordis.yml`，把每个条目挂载成子插件
5. Cordis 调用你 `hello.ts` 里的 `apply(ctx)`

注意：**你的插件文件里没有任何框架 bootstrap 代码**。
插件只描述它贡献什么，`cordis.yml` 负责组装应用。

```mermaid
flowchart TD
    A["run.ts 启动"] --> B["new Context()<br/>根上下文"]
    B --> C["挂载 Fs / FsNode<br/>文件系统服务"]
    C --> D["Include 插件<br/>读取 cordis.yml"]
    D --> E{"解析每个条目"}
    E -->|"id: hello"| F["加载 hello.ts"]
    F --> G["调用 apply(ctx)"]
    G --> H["输出 hello from my first plugin"]
```

## 1.7 插件的三种形态

函数形态最常见，但 Cordis 接受三种：

```ts
import { Service, type Context } from 'cordis'

// 1. 函数插件（本章用的）
export function apply(ctx: Context) {}

// 2. 对象插件
export const objectPlugin = {
  name: 'object-plugin',
  apply(ctx: Context) {},
}

// 3. 类插件（Service 子类，第 3 章详讲）
export class MyService extends Service {
  constructor(ctx: Context) {
    super(ctx, 'myService')
  }
}
```

需要暴露服务或管理生命周期时才用类形态；平时用函数形态就够了。

```mermaid
flowchart LR
    P["插件"] --> F["函数形态<br/>export function apply(ctx)"]
    P --> O["对象形态<br/>{ name, apply(ctx) }"]
    P --> C["类形态<br/>extends Service"]
    F --> U1["只做事，不暴露能力<br/>（最常用）"]
    O --> U1
    C --> U2["暴露服务 / 管理生命周期<br/>（第 3 章详讲）"]
```

## 1.8 动手练习

1. **破坏它**：让 `apply` 抛错，观察进程行为（提示：加载失败的插件是大声报错，不是静默跳过）
2. **拼写错误**：把 `cordis.yml` 里的 `./hello.ts` 改成 `./helo.ts`，观察会发生什么
3. **加一个插件**：写第二个插件 `world.ts`，在 yml 里加一行，看两个插件的输出顺序

## 下一章

第 2 章讲「生命周期与效果」——当插件卸载时，它注册的东西去了哪里。
这是 Cordis 支持热重载的关键，也是它和大多数插件框架最大的区别。