import type { Context } from 'cordis'
import type {} from './tools.ts'

export const name = 'tool-logger'
export const inject = ['tools']

export function apply(ctx: Context) {
  // 观察型插件：通过事件解耦地收到每个工具调用的结果
  // 它和 greet-tool 互不认识，靠事件连接（第 4 章）
  ctx.on('tools/result', (name: string, result: unknown) => {
    console.log(`[tool-logger] ${name} -> ${JSON.stringify(result)}`)
  })
}