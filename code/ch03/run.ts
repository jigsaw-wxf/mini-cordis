import { Context, Service } from 'cordis'

const ctx = new Context()

// 声明服务类型（编译期）：把 greeter 加进 Context 接口
declare module 'cordis' {
  interface Context {
    greeter: GreeterService
  }
}

// 服务实现（运行期）：类形态插件，占用 ctx.greeter 这个 key
class GreeterService extends Service {
  constructor(ctx: Context) {
    super(ctx, 'greeter')
  }

  greet(who: string) {
    return `Hello, ${who}!`
  }
}

// 挂载服务提供者
ctx.plugin({
  name: 'greeter-plugin',
  apply(ctx) {
    ctx.plugin(GreeterService)
  },
})

// 消费者：声明依赖 'greeter'，Cordis 会等它就绪才执行 apply
ctx.plugin({
  name: 'consumer',
  inject: ['greeter'],
  apply(ctx) {
    console.log('[consumer]', ctx.greeter.greet('Cordis'))
  },
})

// 可选依赖：不声明 inject，用 ctx.get 探测
// 注意：没有 inject 的插件会立即执行，此时服务可能还没就绪
ctx.plugin({
  name: 'optional-user',
  apply(ctx) {
    const greeter = ctx.get('greeter')
    console.log('[optional-user]', greeter ? 'greeter available' : 'no greeter yet')
  },
})