import { Context, Service } from 'cordis'

const ctx = new Context()

// 带 Config schema 的服务：用 Standard Schema 规范校验配置
// cordis 4.x 通过 @standard-schema/spec 与校验器对接（zod/valibot/effect 等皆兼容）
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

  start: number

  constructor(ctx: Context, config: { start: number }) {
    super(ctx, 'counter')
    this.start = config.start
    console.log('[counter] started with start =', this.start)
  }
}

// 正常配置
ctx.plugin(Counter, { start: 42 })

// 坏配置：fiber 会进入 FAILED 状态，错误信息明确
const badFiber = ctx.plugin(Counter, { start: 'not-a-number' as never })

setTimeout(() => {
  console.log('bad fiber state:', badFiber.state, '(3 = FAILED)')
  console.log('bad fiber error:', badFiber._failure?.error?.message)
}, 200)