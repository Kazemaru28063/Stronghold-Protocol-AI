import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
export async function start(gameRoot,addonRoot,config={}) {
  const root=fileURLToPath(new URL('../',import.meta.url));
  const spec=JSON.parse(readFileSync(path.join(root,'runtime.json'),'utf8'));
  for(const [rel,sha] of Object.entries(spec.files)){
    if(createHash('sha256').update(readFileSync(path.join(root,rel))).digest('hex')!==sha)
      throw Error('AI 文件校验失败，请重新安装 '+rel);
  }
  const [{createPluginMatch},{startServer},{Match},{validateC2S}]=await Promise.all([
    import('./host.mjs'),...['server/index.js','server/match/Match.js','shared/protocol.js']
      .map(f=>import(pathToFileURL(path.join(gameRoot,f))))]);
  const app=await startServer({
    MatchClass:createPluginMatch(Match,addonRoot,{validateC2S}),
    port:config.port,host:config.host,
    packsDir:path.resolve(addonRoot,'../packs'),
    humanRecording:config.recorder!==false,humanRecordingDir:path.join(addonRoot,'records')
  });
  console.log('卫戍协议 AI V1 '+spec.version.slice(0,12)+' · '+app.url);
  const shutdown=async()=>{await app.close();process.exit(0)};
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,shutdown);
  app.server.once('close',()=>{for(const s of ['SIGINT','SIGTERM'])process.off(s,shutdown)});
  return app;
}
