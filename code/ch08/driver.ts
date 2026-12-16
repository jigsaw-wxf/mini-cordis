import type { Context } from 'cordis'
import type {} from './tools.ts'

export const name = 'driver'
export const inject = ['tools']

export function apply(ctx: Context) {
  // 模拟一次模型调用：走真实执行管线
  // 放在单独的驱动插件里，确保 tools 服务和工具都已就绪
  void (async () => {
    const result = await ctx.tools.execute('greet', { name: 'Cordis' })
    console.log('tool replied:', JSON.stringify(result))
  })()
}