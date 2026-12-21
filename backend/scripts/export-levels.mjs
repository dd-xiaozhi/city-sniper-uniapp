import {writeFileSync} from 'node:fs'
import {levels} from '../../frontend/game/levels.js'

const catalog=levels.map(({name,seconds,targets,par,accuracy,reward},index)=>
  ({index,name,seconds,count:targets.length,par,accuracy,reward}))
writeFileSync(new URL('../levels.json',import.meta.url),JSON.stringify(catalog,null,2)+'\n')
