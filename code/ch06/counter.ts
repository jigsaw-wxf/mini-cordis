import type { Context } from 'cordis'

export const name = 'counter'

export function apply(ctx: Context) {
  let n = 0
  console.log('[counter] mounted')

  // 卸载时打印最终计数：effect 的 disposer 在卸载时执行
  ctx.effect(() => () => {
    console.log(`[counter] unmounting, final count = ${n}`)
  })

  const timer = setInterval(() => {
    n++
    console.log(`[counter] tick ${n}`)
  }, 300)

  // 定时器也要用 effect 注册，卸载时清理
  ctx.effect(() => () => {
    clearInterval(timer)
  })
}