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
ctx.plugin(Include, { path: path.join(dir, 'cordis.yml'), watch: false })