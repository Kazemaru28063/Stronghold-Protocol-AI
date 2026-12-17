import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath, pathToFileURL} from 'node:url';

const addonRoot = path.dirname(fileURLToPath(import.meta.url));
const readJSON = async file => JSON.parse(await readFile(file, 'utf8'));

async function main() {
  const {release, disabled} = await readJSON(path.join(addonRoot, 'current.json'));
  if (disabled) {
    console.log('AI 插件已停用。请用游戏原入口启动，或用 install.py 的 --enable 恢复。');
    return;
  }
  if (!/^[a-f0-9]{12}$/.test(release)) throw new Error('当前版本标识无效。');
  const root = path.join(addonRoot, 'releases', release);
  const manifest = await readJSON(path.join(root, 'manifest.json'));
  if (manifest.release !== release) throw new Error('版本清单不匹配。');
  const config = await readJSON(path.join(addonRoot, 'config.json'));
  const gameRoot = path.join(root, 'Stronghold-Protocol-v0.2.4', 'Stronghold-Protocol');
  const {start} = await import(pathToFileURL(path.join(root, 'plugin', 'bootstrap.mjs')).href);
  const {values} = parseArgs({options:{
    lan:{type:'boolean'}, local:{type:'boolean'}, host:{type:'string'}, port:{type:'string'}
  }});
  if ([values.lan, values.local, values.host != null].filter(Boolean).length > 1)
    throw Error('只可选择 --lan、--local 或 --host 其中一项。');
  // Leave unset options to the original 0.2.4 listener (including IPv4 fallback).
  const {printBanner} = await import(pathToFileURL(path.join(gameRoot, 'server/http/boot.js')));
  const host = values.lan ? '::' : values.local ? '127.0.0.1'
    : values.host?.trim() || process.env.HOST?.trim() || config.host;
  const port = values.port ?? (process.env.PORT || config.port);
  const server = await start(gameRoot, addonRoot, {...config, ...manifest.features, host,
    port: port == null ? undefined : Number(port)});
  printBanner(server);
}

main().catch(error => {
  if (error.code === 'EADDRINUSE') console.error('端口已占用，请关闭原服务或指定其他端口。');
  else console.error('[AI v1]', error.stack ?? error);
  process.exitCode = 1;
});
