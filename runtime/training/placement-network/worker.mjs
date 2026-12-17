import path from 'node:path';import fs from 'node:fs';import {fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';import {createInterface} from 'node:readline';import {createHash} from 'node:crypto';
export const here=path.dirname(fileURLToPath(import.meta.url));
export const manifest=JSON.parse(fs.readFileSync(path.join(here,'model.json'),'utf8'));
export function modelFingerprint(){const actual=createHash('sha256').update(fs.readFileSync(path.join(here,'model.pt'))).digest('hex');if(actual!==manifest.sha256)throw Error('Pinned placement model checksum mismatch');return actual;}
export function extensionFingerprint(){const file=path.join(here,'../placement-selfselect/model.json');if(!fs.existsSync(file))return null;const m=JSON.parse(fs.readFileSync(file));const hash=createHash('sha256').update(fs.readFileSync(path.resolve(path.dirname(file),m.file))).digest('hex');if(hash!==m.sha256)throw Error('Self-select model checksum mismatch');return {version:m.version,sha256:hash,policy:m.policy};}
function packBank(b){
 const masks=new Float32Array(b.N*b.P*4*b.T),attrs=new Float32Array(b.N*b.P*32);let at=0;
 for(const unit of b.masks)for(const pos of unit)for(const ch of pos){masks.set(ch,at);at+=b.T;}
 at=0;for(const unit of b.attributes)for(const pos of unit){if(pos)attrs.set(pos,at);at+=32;}
 return{N:b.N,P:b.P,T:b.T,keys:b.keys,choices:b.choices,baselineY:b.baselineY,...(b.publicAnchorY?{publicAnchorY:b.publicAnchorY}:{}),masksF32:Buffer.from(masks.buffer).toString('base64'),attributesF32:Buffer.from(attrs.buffer).toString('base64')};
}
export function createWorker({python=process.env.RECONSTRUCTION_PYTHON||'python',startupTimeoutMs=15000,requestTimeoutMs=3000,modelPath=null,selfSelect=true}={}){
 const baseHash=modelFingerprint(),extensionFile=path.join(here,'../placement-selfselect/model.json');
 if(!modelPath&&selfSelect&&fs.existsSync(extensionFile)){const ext=JSON.parse(fs.readFileSync(extensionFile,'utf8'));modelPath=path.resolve(path.dirname(extensionFile),ext.file);const hash=createHash('sha256').update(fs.readFileSync(modelPath)).digest('hex');if(hash!==ext.sha256)throw Error('Self-select model checksum mismatch');}
 const modelInfo={path:modelPath||path.join(here,'model.pt'),sha256:modelPath?createHash('sha256').update(fs.readFileSync(modelPath)).digest('hex'):baseHash,baseSha256:baseHash};
 const started=performance.now(),child=spawn(python,['-u',path.join(here,'worker.py'),...(modelPath?[path.resolve(modelPath)]:[])],{windowsHide:true,stdio:['pipe','pipe','pipe']}),pending=new Map();let serial=0,failure=null,stderr='',closed=false,resolveReady,rejectReady;
 globalThis.__aiChildStarted?.(child.pid);child.once("exit",()=>globalThis.__aiChildStopped?.(child.pid));
 const ready=new Promise((a,b)=>{resolveReady=a;rejectReady=b;});
 const fail=e=>{if(failure)return;failure=e;clearTimeout(startTimer);rejectReady(e);for(const q of pending.values()){clearTimeout(q.timer);q.reject(e);}pending.clear();child.kill();};
 const startTimer=setTimeout(()=>fail(Error('Placement inference startup timeout')),startupTimeoutMs);
 child.on('error',fail);child.stderr.on('data',x=>stderr=(stderr+x).slice(-6000));child.stdin.on('error',e=>{if(!closed)fail(e);});
 child.on('exit',(code,signal)=>{if(!closed)fail(Error(`Placement worker exited ${code}/${signal}: ${stderr}`));});
 createInterface({input:child.stdout}).on('line',line=>{try{const v=JSON.parse(line);if(v.ready){clearTimeout(startTimer);resolveReady({...v,coldMs:performance.now()-started});return;}const q=pending.get(v.id);if(!q)throw Error('Unknown placement response');pending.delete(v.id);clearTimeout(q.timer);if(v.error)q.reject(Error(v.error));else q.resolve(v);}catch(e){fail(e);}});
 return{ready,modelInfo,get failed(){return failure;},async infer(bank,input,{specialistUnits=[],exploration=null}={}){await ready;if(failure)throw failure;if(closed)throw Error('Placement worker closed');const id=++serial,payload=JSON.stringify({id,bank:packBank(bank),input,specialistUnits,...(exploration?{exploration}:{})})+'\n';return new Promise((resolve,reject)=>{const timer=setTimeout(()=>fail(Error('Placement inference request timeout')),requestTimeoutMs);pending.set(id,{resolve,reject,timer});child.stdin.write(payload);});},async close(){if(closed)return;closed=true;clearTimeout(startTimer);for(const q of pending.values()){clearTimeout(q.timer);q.reject(Error('Placement worker closed'));}pending.clear();if(child.exitCode!==null||child.signalCode!==null)return;await new Promise(resolve=>{const t=setTimeout(()=>{child.kill();resolve();},2000);child.once('exit',()=>{clearTimeout(t);resolve();});child.stdin.end();});}};
}
