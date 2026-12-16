# 第 2 章 · 生命周期与效果

> 📂 本章代码：[code/ch02/](../code/ch02/) · 运行：`npm run ch02`

> 目标：理解 Fiber、`ctx.effect()`、卸载回滚——这是 Cordis 支持热重载的根基。

## 2.1 问题：插件卸载时，它注册的东西去哪了？

大多数插件框架的痛点：插件卸载后，它注册的事件监听器、打开的资源、
注入的配置往往留在原地，造成泄漏或悬挂引用。

Cordis 的答案：**所有注册都是可逆效果（reversible effects）**。
插件卸载时，Cordis 按注册的逆序执行所有清理逻辑，回到挂载前的状态。

## 2.2 Fiber：插件的生命周期单元

每个被挂载的插件对应一个 **Fiber** 对象。`ctx.plugin()` 返回它：

```ts
const fiber = ctx.plugin(myPlugin)
// fiber.state: 0=PENDING 1=LOADING 2=ACTIVE 3=FAILED 4=DISPOSED 5=UNLOADING 6=UPDATING
// fiber.isReady: state 为 ACTIVE 或 UPDATING 时 true
```

Fiber 的关键方法：

| 方法 | 作用 |
|---|---|
| `fiber.dispose()` | 卸载插件，返回 Promise（异步回滚所有效果） |
| `fiber.isReady` | 依赖是否就绪、插件是否激活 |
| `fiber.state` | 当前状态枚举 |

**重要**：`dispose()` 是异步的。要等它完成，监听器才真正消失：

```ts
await fiber.dispose()  // 等这一步，效果才全部回滚
```

Fiber 的状态机如下——注意 FAILED 也是正常状态之一（第 5 章的配置校验失败就走这里）：

```mermaid
stateDiagram-v2
    [*] --> PENDING: ctx.plugin()
    PENDING --> LOADING: 依赖就绪
    LOADING --> ACTIVE: apply() 成功
    LOADING --> FAILED: apply() 抛错 / 配置校验失败
    ACTIVE --> UNLOADING: dispose()
    UNLOADING --> DISPOSED: 效果全部回滚
    ACTIVE --> UPDATING: 配置更新
    UPDATING --> ACTIVE: 更新完成
    FAILED --> [*]
    DISPOSED --> [*]
```

| state | 名称 | 含义 |
|---|---|---|
| 0 | PENDING | 等待依赖（inject 的服务未就绪） |
| 1 | LOADING | 正在执行 apply |
| 2 | ACTIVE | 运行中 |
| 3 | FAILED | 加载失败（错误在 `_failure.error`） |
| 4 | DISPOSED | 已卸载，效果已回滚 |
| 5 | UNLOADING | 正在回滚效果 |
| 6 | UPDATING | 配置更新中 |

## 2.3 ctx.effect()：注册一个可逆效果

```ts
export function apply(ctx: Context) {
  ctx.effect(() => {
    // 注册逻辑：打开资源、注册工具、注入段落……
    console.log('effect registered')

    // 返回 disposer：卸载时执行
    return () => {
      console.log('effect disposed')
    }
  })
}
```

`ctx.effect()` 的回调**必须返回一个 disposer 函数**（同步或异步均可）。
插件卸载时，Cordis 按注册的逆序调用所有 disposer。

```mermaid
flowchart LR
    subgraph 挂载["挂载时（顺序注册）"]
        direction LR
        E1["effect 1<br/>打开资源"] --> E2["effect 2<br/>注册监听器"] --> E3["effect 3<br/>注册工具"]
    end
    subgraph 卸载["卸载时（逆序回滚）"]
        direction LR
        D3["disposer 3<br/>注销工具"] --> D2["disposer 2<br/>移除监听器"] --> D1["disposer 1<br/>关闭资源"]
    end
    挂载 -.->|"await fiber.dispose()"| 卸载
```

## 2.4 ctx.on()：监听器也是效果

事件监听器通过 `ctx.on()` 注册，它自动是效果的：

```ts
ctx.on('demo/ping', (msg) => {
  console.log(`heard: ${msg}`)
})
// 插件卸载时，这个监听器自动移除，无需手动 removeListener
```

这是「注册即可逆」原则的直接体现——你不需要任何 `removeListener` 簿记。

## 2.5 完整示例

见 `code/ch02/run.ts`。核心流程：

1. 插件 A 注册一个 effect + 一个事件监听器
2. 插件 B 发事件，A 收到
3. `await fiberA.dispose()` 卸载 A
4. A 的 effect disposer 执行（打印「closing resource」）
5. 再发事件，A 的监听器已经消失（没有任何输出）

运行：

```sh
cd code
node --import tsx ch02/run.ts
```

预期输出：

```
[A] effect registered: opening resource
[A] heard ping: hello
--- disposing plugin A (await) ---
[A] effect disposed: closing resource
--- A fully disposed; emitting again (A listener should be gone) ---
```

## 2.6 为什么这很重要：热重载的基础

因为卸载能精确回滚，Cordis 才能实现：

- **配置热重载**：改 `cordis.yml` 一行，旧插件卸载、新插件挂载，不留残迹
- **插件安装/卸载**：dsh 的 Plugin Manager 能失败自动恢复，靠的就是这套机制
- **依赖消失时的连锁卸载**：某服务被卸载时，等待它的插件也会被卸载（第 3 章）

## 2.7 动手练习

1. **注册多个 effect**：在插件 A 里注册 3 个 effect，观察卸载时的执行顺序（提示：逆序）
2. **异步 disposer**：让 disposer 返回一个 Promise，观察 `await dispose()` 会等待它
3. **嵌套效果**：在 effect 回调里再调用 `ctx.effect()`，观察行为

## 下一章

第 3 章讲「服务与依赖」——插件如何在 `ctx` 上暴露能力，
以及 `inject` 如何声明依赖、让加载顺序不再重要。