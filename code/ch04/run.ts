import { Context, Service } from 'cordis'

const ctx = new Context()

// ---- 声明事件类型（声明合并）----
declare module 'cordis' {
  interface Context {
    stats: StatsService
  }
  interface Events {
    'stats/report'(name: string, count: number): void
    'demo/transform'(input: string, next: () => Promise<string>): Promise<string>
  }
}

// ---- 一个发事件的服务 ----
class StatsService extends Service {
  private counts = new Map<string, number>()

  constructor(ctx: Context) {
    super(ctx, 'stats')
  }

  bump(name: string) {
    const next = (this.counts.get(name) ?? 0) + 1
    this.counts.set(name, next)
    this.ctx.emit('stats/report', name, next)
  }
}

ctx.plugin({
  name: 'stats-plugin',
  apply(ctx) {
    ctx.plugin(StatsService)
  },
})

// ---- 监听事件 ----
ctx.plugin({
  name: 'reporter',
  inject: ['stats'],
  apply(ctx) {
    ctx.on('stats/report', (name, count) => {
      console.log(`[reporter] ${name} -> ${count}`)
    })
    ctx.stats.bump('tool_call')
    ctx.stats.bump('tool_call')
    ctx.stats.bump('prompt')
  },
})

// ---- waterfall：中间件链 ----
ctx.plugin({
  name: 'waterfall-demo',
  apply(ctx) {
    // 监听器 1：包装下游结果
    ctx.on('demo/transform', async (input, next) => {
      const downstream = await next()
      return downstream.toUpperCase()
    })
    // 监听器 2：拥有决策权时短路
    ctx.on('demo/transform', async (input, next) => {
      if (input.includes('blocked')) {
        return '** blocked **'
      }
      return next()
    })

    void (async () => {
      const r1 = await ctx.waterfall('demo/transform', 'hello', async () => 'hello')
      console.log('[waterfall] result 1:', r1)
      const r2 = await ctx.waterfall('demo/transform', 'blocked words', async () => 'blocked words')
      console.log('[waterfall] result 2:', r2)
    })()
  },
})