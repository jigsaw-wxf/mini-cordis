import type { Context } from 'cordis'
import type {} from './agent.ts'
import type {} from './llm.ts'
import type {} from './session.ts'
import type {} from './tools.ts'

export const name = 'driver'
export const inject = ['agent', 'llm', 'session', 'tools']

export function apply(ctx: Context) {
  // 单独一个驱动插件：确保 agent/llm/session/tools 全部就绪后再启动
  void (async () => {
    console.log('--- mini-dsh 启动，跑两个 Turn ---')

    // Turn 1：消息以 tool:greet 开头（显式工具名约定），mock 模型会调 greet 工具，
    // 工具结果喂回模型后，模型直接回复 → 一次 Turn 内两个 Step
    const reply1 = await ctx.agent.runTurn('tool:greet Cordis')
    console.log('Turn 1 回复:', reply1)

    // Turn 2：普通消息，mock 模型直接回复，零工具调用
    const reply2 = await ctx.agent.runTurn('你好，Cordis 教程')
    console.log('Turn 2 回复:', reply2)

    console.log('--- 会话共', ctx.session.history().length, '条记录 ---')
  })()
}