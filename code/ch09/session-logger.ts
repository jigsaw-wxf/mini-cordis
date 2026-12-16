import type { Context } from 'cordis'
import type {} from './session.ts'

export const name = 'session-logger'
export const inject = ['session']

export function apply(ctx: Context) {
  // 观察型插件：每条消息落盘时打印出来（模拟持久化/审计）
  // 它和 session 服务本身解耦——删掉这个插件，系统照样跑（效果可逆）
  ctx.on('session/message', (message, next) => {
    const tag = message.toolName ? `tool:${message.toolName}` : message.role
    console.log(`[session-log] ${tag}: ${message.content}`)
    // 铁律（第 4 章）：观察型监听器必须调 next()，否则下游拿不到消息
    return next(message)
  })
}