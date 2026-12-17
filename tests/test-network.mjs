// Run on a separate installation. Default test uses loopback; --lan uses a transient native dual-stack socket.
import {fs, path, assert, plugins, rel, stage, load, pathToFileURL} from './test-utils.mjs';
const {start}=await load('plugin/bootstrap.mjs');
const {PROTOCOL_VERSION}=await import(pathToFileURL(path.join(stage,'shared/constants.js')));
const cfg=JSON.parse(fs.readFileSync(path.join(plugins,'config.json')));
const meta=JSON.parse(fs.readFileSync(path.join(rel,'manifest.json')));
const lan=process.argv.includes('--lan');
const srv=await start(stage,plugins,{...cfg,...meta.features,port:0,host:lan?undefined:'127.0.0.1'});
const socketList=[];
function connect(ip,name) {
 const server='http://'+ip+':'+srv.port;
 const socket=new WebSocket(server.replace('http:', 'ws:')+'/ws');
 socketList.push(socket);
 let n=0;
 const buffer=[], pending=new Set();
 const request=(t,fields)=>socket.send(JSON.stringify({t,...fields,rid:++n}));
 const waitFor=predicate=>new Promise((resolve,reject)=>{
   const finish=(x,err)=>{clearTimeout(timeout);pending.delete(poll);err?reject(err):resolve(x)};
   const timeout=setTimeout(()=>finish(null,Error('Timed out: '+name+' '+buffer.map(b=>b.t))),8000);
   const poll=()=>{
     const err=buffer.find(v=>v.t==='error');
     if(err)return finish(null,Error(JSON.stringify(err)));
     const i=buffer.findIndex(predicate);
     if(i>=0)finish(buffer.splice(i,1)[0]);
   };
   pending.add(poll);poll();
 });
 socket.onmessage=({data})=>{buffer.push(JSON.parse(data));for(const poll of pending)poll()};
 socket.onopen=()=>request('hello',{name,version:PROTOCOL_VERSION});
 return {request,waitFor,server};
}
try {
 assert(lan?['::','0.0.0.0'].includes(srv.host):srv.host==='127.0.0.1');
 const a=connect('127.0.0.1','host');
 await a.waitFor(r=>r.t==='welcome');
 a.request('room.create',{mode:'coop',difficulty:'NORMAL'});
 const room=await a.waitFor(r=>r.t==='room.state'&&r.code);
 const b=connect(lan&&process.env.AI_TEST_IP||'127.0.0.1','guest');
 const r=await fetch(b.server+'/healthz',{signal:AbortSignal.timeout(5000)});
 assert.equal(r.status,200);
 await b.waitFor(r=>r.t==='welcome');
 b.request('room.join',{code:room.code});
 const both=r=>r.t==='room.state'&&r.code===room.code&&r.seats.filter(s=>s?.connected&&!s.isBot).length===2;
 await Promise.all([a.waitFor(both),b.waitFor(both)]);
 console.log('PASS HTTP + WebSocket hello + room.create + room.join',srv.host,b.server);
}finally{
 for(const socket of socketList)socket.close();
 await srv.close();
}
