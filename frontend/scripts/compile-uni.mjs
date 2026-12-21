// 调用 HBuilderX 内置 Vue 3 编译器。只使用本地编译命令，不启动上传或发布。
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const [target='mp-toutiao',mode='build']=process.argv.slice(2)
if(!['mp-toutiao','h5','mp-weixin'].includes(target)||!['build','dev'].includes(mode)||mode==='dev'&&target==='h5'){
  throw Error('仓库根目录用法：node frontend/scripts/compile-uni.mjs [mp-toutiao|mp-weixin|h5] [build|dev]，H5 仅支持 build')
}
const root=fileURLToPath(new URL('../',import.meta.url))
if(!process.env.HBUILDERX_HOME)throw Error('请将 HBUILDERX_HOME 指向包含 plugins 的 HBuilderX 目录')
const plugins=join(process.env.HBUILDERX_HOME,'plugins')
const context=join(plugins,'uniapp-cli-vite')
const node=join(plugins,'node','node.exe')
const cli=join(context,'node_modules/@dcloudio/vite-plugin-uni/bin/uni.js')
if(!existsSync(node)||!existsSync(cli))throw Error('请检查 HBUILDERX_HOME 及内置 node 和 uniapp-cli-vite 路径')
const output=join(root,'unpackage','dist',mode,target)
console.log('输出目录',output)
const args=mode==='build'?['build','-p',target]:['-p',target]
const child=spawn(node,[cli,...args],{cwd:context,stdio:'inherit',env:{
  ...process.env,UNI_INPUT_DIR:root,UNI_CLI_CONTEXT:context,UNI_OUTPUT_DIR:output
}})
child.on('exit',code=>{process.exitCode=code??1})
