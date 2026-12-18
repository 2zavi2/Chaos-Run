/* Node test with an actual HTTP server and a minimal DOM/Canvas mock.
   The DOM mock tests client behavior but isn't proof of browser graphics. */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process'),{webcrypto}=require('node:crypto'),net=require('node:net');
const root=path.resolve(__dirname,'..'),src=n=>fs.readFileSync(path.join(root,'web',n),'utf8');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 const pctx=vm.createContext({fetch,Response,AbortController,setTimeout,clearTimeout,console});vm.runInContext(src('api.js'),pctx);
 const decode=(body,status,type)=>{pctx.response=new Response(body,{status,headers:{'content-type':type}});return vm.runInContext("decodeApiResponse(response,'/api/login')",pctx)};
 const html='<!DOCTYPE html><html>Bad gateway</html>';
 await assert.rejects(new Response(html).json(),/Unexpected token/);
 await assert.rejects(decode(html,502,'text/html'),e=>e.code==='SERVER_UNAVAILABLE'&&!e.message.includes('Unexpected token'));
 await assert.rejects(decode(html,200,'text/html'),e=>e.code==='NOT_JSON');
 await assert.rejects(decode(html,200,'application/json'),e=>e.code==='NOT_JSON');
 await assert.rejects(decode('{broken',200,'application/json'),e=>e.code==='INVALID_RESPONSE');
 await assert.rejects(decode('{"code":"SESSION_EXPIRED","error":"Sitzung abgelaufen"}',401,'application/json'),e=>e.code==='SESSION_EXPIRED');
 assert.equal((await decode('{"ok":true}',200,'application/json')).ok,true);
 assert.throws(()=>vm.runInContext("checkProtocol({api:1,version:'6.0'})",pctx),e=>e.code==='VERSION_MISMATCH');
 pctx.fetch=async()=>{throw new TypeError('network')};
 await assert.rejects(vm.runInContext("apiRequest('/health')",pctx),e=>e.code==='NETWORK_ERROR');
 pctx.fetch=(_,opts)=>new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(new Error('abort'))));
 await assert.rejects(vm.runInContext("apiRequest('/health',undefined,10)",pctx),e=>e.code==='TIMEOUT');
 console.log('Exact HTML/JSON login failure reproduced; parsing, timeout and versions passed.');
 const port=await new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{let p=s.address().port;s.close(()=>r(p))})});
 const base='http://127.0.0.1:'+port,proc=spawn(process.env.PYTHON||'python',['server.py'],{cwd:root,env:{...process.env,PORT:String(port),CHAOS_HTTP_ONLY:'1'},stdio:['ignore','pipe','pipe']});
 let output='';proc.stdout.on('data',d=>output+=d);proc.stderr.on('data',d=>output+=d);
 let ctx,timers=new Set(),log=[];
 try{
  for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await wait(50)}
  const canvasCtx=new Proxy({createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>k in o?o[k]:(()=>{})});
  class E{
   constructor(tag='div'){this.tag=tag;this.children=[];this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}};this.dataset={};this.hidden=false;this.checked=true;this.value='';this.textContent='';this.width=400;this.height=160;this.disabled=false;}
   addEventListener(){} after(){} remove(){} replaceChildren(...a){this.children=a} append(...a){this.children.push(...a)} get options(){return this.children} add(a){this.append(a)} querySelector(){return new E()} getContext(type){return type==='2d'?canvasCtx:null} removeAttribute(){} getBoundingClientRect(){return {width:100,height:100,left:0,top:0}} click(){this.onclick?.()} setPointerCapture(){}
  }
  const elements=new Map(),storage=new Map([['chaos6-profile-clienttest','{"best":{"0":{"time":"BAD","frames":["BAD"]}},"wins":"BAD","seen":null}']]),session=new Map();
  const document={body:new E(),getElementById(id){if(!elements.has(id))elements.set(id,new E());return elements.get(id)},querySelector:()=>new E(),querySelectorAll:()=>[],createElement:t=>new E(t),addEventListener(){}};
  const store=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
  let blockHealth=true,blockLogin=false,frameCb=null;
  ctx=vm.createContext({document,window:{addEventListener(){}},location:{search:'',protocol:'http:',host:'127.0.0.1:'+port,origin:base},navigator:{hardwareConcurrency:8,deviceMemory:8,maxTouchPoints:0,userAgent:'Node'},matchMedia:()=>({matches:false,addEventListener(){}}),URLSearchParams,URL,crypto:webcrypto,AbortController,performance,innerWidth:1000,innerHeight:650,devicePixelRatio:1,sessionStorage:store(session),localStorage:store(storage),Option:class extends E{constructor(text,value){super('option');this.textContent=String(text);this.value=String(value)}},console:{log:console.log,warn:(...a)=>log.push(a),error:(...a)=>log.push(a)},requestAnimationFrame:f=>{frameCb=f},setTimeout:(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);fn()},ms);timers.add(t);return t},clearTimeout:t=>{clearTimeout(t);timers.delete(t)},fetch:async(p,opts)=>{if((blockHealth&&p==='/health')||(blockLogin&&p==='/api/login'))return new Response(html,{status:502,headers:{'content-type':'text/html'}});return fetch(base+p,opts)}});
  for(const name of ['api.js','engine.js','game.js'])vm.runInContext(src(name),ctx,{filename:name});
  const read=s=>vm.runInContext(s,ctx);
  for(let i=0;i<30&&read("$('loginSubmit').disabled");i++)await wait(20);
  assert.match(read("$('error').textContent"),/502/);
  assert.equal(read("$('loginSubmit').disabled"),false);
  blockHealth=false;blockLogin=true;
  await read("login('ClientTest')");
  assert.match(read("$('error').textContent"),/502/);assert.equal(read('token'),'');
  assert.equal(read("$('map').options.length"),15);
  blockLogin=false;
  await read("login('ClientTest')");
  assert.equal(read('state.me'),'ClientTest');assert.equal(read("$('error').textContent"),'');assert.equal(read("$('map').options.length"),15);
  assert.equal(read('getProfile().wins'),0);
  assert.equal(await read("action('create')"),true);
  assert.equal(read('state.room.phase'),'lobby');
  assert.equal(await read("action('settings',{selected:0,rounds:1})"),true);
  assert.equal(await read("action('start')"),true);
  assert.equal(read('state.room.phase'),'countdown');
  if(frameCb)frameCb(performance.now()+16);
  await wait(4700);
  assert.equal(read('state.room.phase'),'race');
  read("keys.up=true;keys.jump=true;jumpPulse=true;localPulse=true");
  if(frameCb)frameCb(performance.now()+16);
  await wait(350);
  assert.ok(read('state.room.players.find(p=>p.you).ack')>0);
  assert.equal(await read("action('lobby')"),true);assert.equal(await read("action('leave')"),true);
  assert.equal(read('state.room'),null);
  assert.equal(log.length,0,log.map(x=>String(x)).join('\n'));
  console.log('Mocked browser + real server: initial HTML failure, login HTML failure, retry, corrupt profile, lobby, countdown, race, input and leave passed.');
 }finally{if(ctx)vm.runInContext('stopped=true;token="";closeWS();clearTimeout(pollTimer)',ctx);for(const t of timers)clearTimeout(t);proc.kill();await new Promise(r=>proc.on('exit',r));if(output.includes('Traceback'))throw new Error(output)}
}
main().catch(e=>{console.error(e);process.exitCode=1});
