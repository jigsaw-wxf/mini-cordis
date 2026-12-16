import { Context } from 'cordis'
import Fs from '@cordisjs/fs'
import FsNode from '@cordisjs/fs-node'
import Include from '@cordisjs/include'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const dir = path.dirname(fileURLToPath(import.meta.url))

const ctx = new Context()
ctx.plugin(Fs)
ctx.plugin(FsNode, { mount: 'file:' })

// watch: true 让 Include 监听配置文件变化，自动卸载/挂载插件
ctx.plugin(Include, {
  path: path.join(dir, 'cordis.yml'),
  watch: true,
})

console.log('--- 试试修改 cordis.yml：')
console.log('---   加 "disabled: true" 看卸载，删掉看重新挂载 ---')