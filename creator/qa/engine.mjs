import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'

// 可显式指定本地引擎，默认从已导入工程的 Creator 配置定位。
const config=new URL('../temp/tsconfig.cocos.json',import.meta.url)
export const engine=process.env.COCOS_ENGINE||resolve(
  JSON.parse(readFileSync(config,'utf8')).compilerOptions.paths['db://internal/*'][0],'../../..')
