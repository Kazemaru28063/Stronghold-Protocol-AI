import fs from 'node:fs';import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
if(!process.env.AI_TEST_GAME)throw Error('请将 AI_TEST_GAME 设为已安装插件的测试游戏目录');
const plugins=path.resolve(process.env.AI_TEST_GAME,'ai-v1');
const rel=path.join(plugins,'releases',JSON.parse(fs.readFileSync(path.join(plugins,'current.json'))).release);
const load=f=>import(pathToFileURL(path.join(rel,f)));
const stage=path.join(rel,'Stronghold-Protocol-v0.2.4/Stronghold-Protocol');
const [{Match},{loadData},{validateC2S},{createPluginMatch},{scenario}]=await Promise.all([import(pathToFileURL(path.join(stage,'server/match/Match.js'))),import(pathToFileURL(path.join(stage,'server/data.js'))),import(pathToFileURL(path.join(stage,'shared/protocol.js'))),load('plugin/host.mjs'),load('plugin/snapshot.mjs')]);
const Plugin=createPluginMatch(Match,plugins,{validateC2S});
export {fs,path,assert,plugins,rel,load,stage,Match,loadData,validateC2S,Plugin,scenario,pathToFileURL};
