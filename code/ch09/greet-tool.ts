import type { Context } from 'cordis'
import type {} from './tools.ts'

export const name = 'greet-tool'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register({
    name: 'greet',
    description: 'Greet the named person.',
    parameters: {
      type: 'object',
      properties: { name: { type: 'string' } },
      required: ['name'],
    },
    async execute(args: { name: string }) {
      return `Hello, ${args.name}!`
    },
  })
}