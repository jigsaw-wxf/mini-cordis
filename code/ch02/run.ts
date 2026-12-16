import { Context } from 'cordis'

const ctx = new Context()

// 插件 A：注册一个 effect，卸载时会回滚
const fiberA = ctx.plugin({
  name: 'resource-holder',
  apply(ctx) {
    ctx.effect(() => {
      console.log('[A] effect registered: opening resource')
      return () => {
        console.log('[A] effect disposed: closing resource')
      }
    })
    ctx.on('demo/ping', (msg: string) => {
      console.log(`[A] heard ping: ${msg}`)
    })
  },
})

// 插件 B：发事件
ctx.plugin({
  name: 'event-user',
  apply(ctx) {
    ctx.emit('demo/ping', 'hello')
  },
})

// 卸载是异步的：dispose() 返回 promise，等它完成后再发事件
setTimeout(async () => {
  console.log('--- disposing plugin A (await) ---')
  await fiberA.dispose()
  console.log('--- A fully disposed; emitting again (A listener should be gone) ---')
  ctx.emit('demo/ping', 'anyone?')
}, 100)