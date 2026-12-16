import { Context, Service } from 'cordis'

const ctx = new Context()

declare module 'cordis' {
  interface Context {
    tool: ToolService
  }
}

class ToolService extends Service {
  id: string

  constructor(ctx: Context, config: { id?: string } = {}) {
    super(ctx, 'tool')
    this.id = config.id ?? 'default'
  }

  describe() {
    return `tool@${this.id}`
  }
}

// 根级服务提供者
const rootFiber = ctx.plugin(ToolService, { id: 'root' })

// isolate：为 'tool' 开一个独立作用域
// 在这个作用域下，读写 ctx.tool 解析到新作用域，不回退到父级
const scoped = ctx.isolate('tool')

// extend：创建子上下文，继承父级所有属性，可叠加自己的 meta
const child = ctx.extend({ sessionId: 'session-1' })

setTimeout(async () => {
  console.log('root tool:', ctx.get('tool').describe())
  console.log('scoped before provider (no fallback):', scoped.get('tool'))

  // 在隔离作用域里提供不同的实现
  scoped.plugin(ToolService, { id: 'scoped' })
  await new Promise(r => setTimeout(r, 50))

  console.log('scoped tool:', scoped.get('tool').describe())
  console.log('root tool unchanged:', ctx.get('tool').describe())
  console.log('child sees root tool:', child.get('tool').describe())
  console.log('child meta:', (child as any).sessionId)
}, 100)