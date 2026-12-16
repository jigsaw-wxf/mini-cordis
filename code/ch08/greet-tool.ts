import type { Context } from 'cordis'
import type {} from './tools.ts'

export const name = 'greet-tool'
export const inject = ['tools']

export function apply(ctx: Context) {
  // 注册工具：register 返回 disposer，卸载时自动注销（第 2 章）
  ctx.tools.register({
    name: 'greet',
    description: 'Greet the named person.',
    async execute(args: { name: string }) {
      return `Hello, ${args.name}!`
    },
  })
}