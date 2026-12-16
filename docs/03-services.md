# 第 3 章 · 服务与依赖

> 📂 本章代码：[code/ch03/](../code/ch03/) · 运行：`npm run ch03`

> 目标：理解服务注册与发现、`inject` 声明式依赖、可选依赖探测。

## 3.1 什么是服务

**服务（service）是一个插件提供、其他插件通过 `ctx` 消费的具名能力。**
在 dsh 里，`ctx.tools`、`ctx.llm`、`ctx.sessions` 都是服务。

消费者只声明能力名（如 `'tools'`），不 import 具体实现——
这样配置可以更换提供者，而不需要改消费者。

```mermaid
flowchart LR
    subgraph Provider["提供者插件"]
        GS["GreeterService<br/>super(ctx, 'greeter')"]
    end
    subgraph Ctx["Context（Proxy）"]
        G["ctx.greeter"]
    end
    subgraph Consumer["消费者插件"]
        INJ["inject: ['greeter']<br/>apply 里用 ctx.greeter"]
    end
    GS -->|"运行期注册"| G
    G -->|"属性读取（Proxy 解析）"| INJ
```

## 3.2 提供服务：类形态插件

服务通常用 `Service` 子类实现。见 `code/ch03/run.ts`：

```ts
import { Service, type Context } from 'cordis'

// 编译期：声明合并，把 greeter 加进 Context 接口
declare module 'cordis' {
  interface Context {
    greeter: GreeterService
  }
}

// 运行期：super(ctx, 'greeter') 把实例注册到 ctx.greeter
class GreeterService extends Service {
  constructor(ctx: Context) {
    super(ctx, 'greeter')
  }
  greet(who: string) {
    return `Hello, ${who}!`
  }
}

ctx.plugin(GreeterService)  // 挂载后，任何插件都能用 ctx.greeter
```

两件事配合工作：

- **运行期**：`super(ctx, 'greeter')` 注册服务。注册是效果——卸载提供者时服务消失
- **编译期**：`declare module` 是 TypeScript 声明合并，让 `ctx.greeter` 有类型。
  它不生成任何代码；没有它服务照样工作，只是消费者失去类型检查

## 3.3 消费服务：inject 声明依赖

```ts
ctx.plugin({
  name: 'consumer',
  inject: ['greeter'],       // 声明需要哪些服务
  apply(ctx) {
    // 执行到这里时，ctx.greeter 一定已就绪
    console.log(ctx.greeter.greet('Cordis'))
  },
})
```

`inject` 列出本插件需要的服务。Cordis 把插件保持在 PENDING 状态，
直到所有列出的服务都存在，才执行 `apply`。

**关键**：加载顺序由依赖决定，不由 `cordis.yml` 里的位置决定。
把消费者写在提供者前面，结果一样。

## 3.4 依赖是持续追踪的

`inject` 不是一次性的启动检查。如果运行中某个服务消失了
（提供者被卸载或热替换）：

1. 所有依赖它的插件也被卸载（它们的效果回滚，见第 2 章）
2. 服务恢复时，这些插件重新加载

这防止了运行中的消费者持有不可用服务的引用。
dsh 里「在配置中替换 shell 提供者，所有注入 `'shell'` 的插件干净地对着新实现重启」
靠的就是这个机制。

```mermaid
sequenceDiagram
    participant P as 提供者插件
    participant C as Context
    participant K as 依赖者插件（inject: 'greeter'）
    Note over K: inject 未满足 → PENDING，apply 不执行
    P->>C: 挂载，注册 greeter
    C->>K: 依赖满足 → 执行 apply
    Note over K: 正常运行
    P->>C: 提供者被卸载
    C->>K: 连锁卸载（效果回滚，第 2 章）
    Note over K: 不会持有失效引用
    P->>C: 新提供者挂载（可换实现）
    C->>K: 依赖再次满足 → 重新 apply
```

## 3.5 可选依赖

`inject` 用于硬需求。如果插件没有某能力也能活，不要声明 inject，
在使用处探测：

```ts
ctx.plugin({
  name: 'optional-user',
  apply(ctx) {
    // 没有提供者时是 undefined；插件照样运行
    const greeter = ctx.get('greeter')
    console.log(greeter?.greet('maybe') ?? 'no greeter available')
  },
})
```

注意：没有 `inject` 的插件会**立即执行**，此时服务可能还没就绪。
如果确实需要等服务，还是应该用 `inject`。

## 3.6 服务命名

服务名在一个应用的扁平命名空间里。dsh 占用了 `tools`、`llm` 这类朴素名字，
你自己的服务要加前缀或命名空间（如 `myapp/greeter`）。

## 3.7 运行

```sh
cd code
node --import tsx ch03/run.ts
```

预期输出（注意顺序——可选依赖插件先跑，因为它不等待）：

```
[optional-user] no greeter yet
[consumer] Hello, Cordis!
```

## 3.8 动手练习

1. **交换顺序**：把 consumer 的 `ctx.plugin()` 调用移到 greeter-plugin 之前，观察输出是否变化（答案：不变）
2. **移除提供者**：注释掉 greeter-plugin 的挂载，观察 consumer 永远不执行（PENDING），进程静默退出
3. **服务热替换**：挂载两个不同的服务提供者到同一个 key，观察会发生什么（提示：会抛错，因为同名服务不能重复注册）

## 下一章

第 4 章讲「事件系统」——插件之间如何不通过直接调用而通信，
以及五种派发模式（emit/parallel/serial/bail/waterfall）的区别。