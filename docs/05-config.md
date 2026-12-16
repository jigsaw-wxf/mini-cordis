# 第 5 章 · 配置与校验

> 📂 本章代码：[code/ch05/](../code/ch05/) · 运行：`npm run ch05`

> 目标：理解插件配置如何传递、Standard Schema 校验、坏输入如何大声失败。

## 5.1 配置从哪来

插件的配置有两个来源：

1. **代码内联**：`ctx.plugin(MyPlugin, { start: 42 })`
2. **配置文件**：`cordis.yml` 里条目的 `config` 字段（第 6 章详讲）

无论哪种，Cordis 都会在挂载前用插件声明的 `Config` schema 校验它。

## 5.2 声明 Config schema

cordis 4.x 通过 [Standard Schema 规范](https://github.com/standard-schema/spec)
与校验器对接——zod、valibot、effect Schema 等都兼容。
最简做法是直接实现 `~standard` 接口。见 `code/ch05/run.ts`：

```ts
class Counter extends Service {
  static Config = {
    '~standard': {
      version: 1,
      vendor: 'mini-cordis',
      validate: (value: unknown) => {
        const v = value as { start?: unknown }
        if (typeof v?.start !== 'number') {
          return { issues: [{ message: 'start must be a number' }] }
        }
        return { value: v as { start: number } }
      },
    },
  }

  constructor(ctx: Context, config: { start: number }) {
    super(ctx, 'counter')
    this.start = config.start
  }
}
```

`validate` 返回 `{ value }` 表示通过，返回 `{ issues }` 表示失败。

实际项目里推荐用 zod 等成熟校验库生成 `~standard` 接口，
而不是手写——手写仅用于理解原理。

## 5.3 坏配置大声失败

这是 Cordis 的设计意图（fail loud），不是 bug：

```ts
const badFiber = ctx.plugin(Counter, { start: 'not-a-number' })
// badFiber.state === 3 (FAILED)
// badFiber._failure.error.message:
//   invalid config:
//     - start must be a number
```

**注意**：校验失败不会同步抛异常，而是让 fiber 进入 FAILED 状态。
错误通过 fiber 状态、logger 或 Include 的 `ConfigFileError` 暴露。
在 dsh 里，这对应「misconfiguration fails loud」规则——
配置错误在加载时就失败，绝不静默跳过。

```mermaid
flowchart TD
    A["ctx.plugin(Plugin, config)"] --> B{"Config schema<br/>~standard.validate"}
    B -->|"返回 { value }"| C["fiber → ACTIVE<br/>apply(ctx, config)"]
    B -->|"返回 { issues }"| D["fiber → FAILED (state=3)<br/>不抛同步异常"]
    D --> E["错误在 fiber._failure.error<br/>或 logger / ConfigFileError"]
    E --> F["fail loud：<br/>加载时失败，绝不静默跳过"]
```

关键设计：校验失败**不阻塞进程**，只让那一个 fiber 失败——
其他插件照常运行，诊断信息集中在失败 fiber 上。

## 5.4 运行

```sh
cd code
node --import tsx ch05/run.ts
```

预期输出：

```
[counter] started with start = 42
bad fiber state: 3 (3 = FAILED)
bad fiber error: invalid config:
  - start must be a number
```

## 5.5 动手练习

1. **用 zod**：安装 zod，用 `z.object({ start: z.number() })` 生成 `~standard` 接口
2. **可选字段**：给 `start` 加默认值，观察 `config: {}` 时的行为
3. **嵌套校验**：校验一个嵌套对象配置，观察 issues 的路径信息

## 下一章

第 6 章讲「组合与热重载」——把 `cordis.yml` 当成插件树，
理解配置变更如何触发卸载/挂载，以及诊断不加载的插件。