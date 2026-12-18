'use strict';
const $=id=>document.getElementById(id);let token='',state=null,levels=[],busy=false,polling=false,engine=null,last=performance.now(),keys={},jumpPulse=false,dashPulse=false,localDash=false,resetPulse=false,lastUI='',lastPhase='',sound=null,toastTimer,stopped=false;
let ws=null,wsReady=false,retryAt=0,seq=0,rtt=0,received=performance.now(),local=null,localKey='',lastHUD=0,lastRankText='',lastResults='',lastDebug=0,netTimer=null,correction=[0,0,0],recentJump=0,physicsAcc=0,localPulse=false;let history=[],serverRespawns=0,serverImpact=0,lastSentEcho=null,lastPingAt=-1000;
const clock=()=>({age:Math.min(.15,(performance.now()-received)/1000+rtt/2000),time:state?.room?.phase==='race'?Math.min(state.room.time+.18,state.room.time+(performance.now()-received)/1000+rtt/2000):['results','podium'].includes(state?.room?.phase)?state.room.time:0});
let stick={x:0,z:0}; const touchQuery=matchMedia('(pointer: coarse)'), IS_TOUCH=()=>touchQuery.matches || (navigator.maxTouchPoints>1 && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) || (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function input(){if(local?.finish!=null||local?.eliminated)return {x:0,z:0,jump:false,dash:false};let x=clamp((keys.right?1:0)-(keys.left?1:0)+stick.x,-1,1),z=clamp((keys.up?1:0)-(keys.down?1:0)+stick.z,-1,1),a=engine?.yaw||0;return {x:x*Math.cos(a)+z*Math.sin(a),z:z*Math.cos(a)-x*Math.sin(a),jump:!!keys.jump,dash:!!keys.dash};}
function updateState(j){
 if(!j||!j.me||state?.stamp>j.stamp)return;
 const oldPhase=state?.room?.phase,oldRace=state?.room?.raceId;state=j;if(oldPhase!==j.room?.phase||oldRace!==j.room?.raceId){jumpPulse=dashPulse=resetPulse=localPulse=localDash=false;}received=performance.now();let r=j.room,p=r?.players.find(v=>v.you),key=r?`${r.code}:${r.raceId}:${r.round}:${r.level}:${r.phase==='lobby'?'lobby':'game'}`:'';
 if(!p||!['countdown','race'].includes(r.phase)){local=null;localKey='';history=[];correction=[0,0,0];return}
 const fresh=!local||key!==localKey||oldPhase==='countdown'&&r.phase==='race';
 if(fresh||p.finish!=null||p.eliminated||r.phase==='countdown'||p.respawns!==serverRespawns){
   const snap=fresh||!local||Math.hypot(p.x-local.x,p.y-local.y,p.z-local.z)>2;
   local={...p};serverRespawns=p.respawns;serverImpact=p.impact||0;history=[];correction=[0,0,0];physicsAcc=0;
   if(engine&&snap){engine.snapCamera=true;engine.smooth.clear()}
 }else{
   // Reconstruct from the authoritative position with the recent local input history.
   const projected={...p},delay=Math.min(180,Math.max(0,rtt/2)),start=received-delay;
   let cursor=start, prev=[...history].reverse().find(h=>h.t<=start)?.i||input();
   for(const h of history){if(h.t<=start)continue;const dt=Math.min(.05,Math.max(0,(h.t-cursor)/1000));if(dt)predictStep(projected,courseFor(r),prev,dt,r.time+(cursor-start)/1000);cursor=h.t;prev=h.i}
   for(let left=Math.max(0,(received-cursor)/1000);left>0;){const dt=Math.min(1/60,left);predictStep(projected,courseFor(r),prev,dt,r.time+(received-cursor)/1000-left);left-=dt}
   if((p.impact||0)>serverImpact){serverImpact=p.impact;local.hit=projected.hit;local.shield=projected.shield;local.hitdir=projected.hitdir;local.impact=p.impact;local.vx=projected.vx;local.vy=projected.vy;local.vz=projected.vz;local.ground=projected.ground;local.jumpbuf=0;local.coyote=0;}
   const dx=projected.x-local.x,dy=projected.y-local.y,dz=projected.z-local.z,dist=Math.hypot(dx,dy,dz);
   const floorMismatch=projected.ground&&local.ground&&Math.abs(projected.y-local.y)>.15;
   const missedLanding=projected.ground&&!local.ground&&local.vy<0&&Math.abs(projected.y-local.y)>.28&&performance.now()-recentJump>350;
   if(dist>5||floorMismatch||missedLanding){local={...projected};correction=[0,0,0];if(engine)engine.snapCamera=true}
   else{correction=[Math.abs(dx)<.20?0:dx,Math.abs(dy)<.28||performance.now()-recentJump<450?0:dy,Math.abs(dz)<.20?0:dz];local.cp=p.cp;local.points=p.points;local.rank=p.rank;local.eliminated=p.eliminated;local.emote=p.emote;if(Math.abs((local.dashcd||0)-(projected.dashcd||0))>.35&&performance.now()-recentDive>350){local.dashcd=projected.dashcd;local.dash=projected.dash;}}
 }
 localKey=key;
}

const qp=new URLSearchParams(location.search);$('joinCode').value=(qp.get('room')||'').slice(0,5).toUpperCase();
function el(tag,txt,cls){let e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e}
function showToast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3000)}
function connection(ok){$('connection').textContent=ok?'SERVER ONLINE':'VERBINDUNG…';document.querySelector('.status').classList.toggle('good',ok)}
function beep(freq=450,dur=.1){try{if(!sound)sound=new (window.AudioContext||window.webkitAudioContext)();if(sound.state!=='running')return;let o=sound.createOscillator(),g=sound.createGain();o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.055,sound.currentTime);g.gain.exponentialRampToValueAtTime(.001,sound.currentTime+dur);o.connect(g).connect(sound.destination);o.start();o.stop(sound.currentTime+dur)}catch(e){}}
function unlock(){try{sound??=new (window.AudioContext||window.webkitAudioContext)();sound.resume()}catch(e){}}
document.addEventListener('pointerdown',unlock,{once:true});
let serverReady=false,bootPromise=null,frameStarted=false,sessionGeneration=0,pollTimer=null,pollInFlight=false,wsMessageAt=0,pollFailures=0,lastNotice='',reconnectTimer=null,pollError='';
function sessionGet(key){try{return sessionStorage.getItem(key)||''}catch{return ''}}
function sessionSet(key,value){try{sessionStorage.setItem(key,value)}catch{}}
function sessionRemove(key){try{sessionStorage.removeItem(key)}catch{}}
let loginKey=sessionGet('cr-login-key');
if(!/^[A-Za-z0-9_-]{20,100}$/.test(loginKey)){try{loginKey=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');sessionSet('cr-login-key',loginKey)}catch{loginKey=''}}
function reportError(e,toast=false){const message=e instanceof ApiError?e.message:'Ein Spielfehler ist aufgetreten. Bitte lade die Seite neu.';if(!(e instanceof ApiError))console.error(e);$('error').textContent=message;if(toast)showToast(message);}
function loginButton(on){$('loginSubmit').disabled=on;$('loginSubmit').textContent=on?'VERBINDEN…':'SPIEL BETRETEN ↗'}
async function post(path,data){return apiRequest(path,data)}
async function checkHealth(){const j=checkProtocol(await apiRequest('/health'));if(!j.ok||!j.simulation)throw new ApiError('Der Spielserver startet gerade. Bitte kurz warten.','SERVER_UNAVAILABLE',503);return j}
async function prepareGame(){
 if(bootPromise)return bootPromise;
 bootPromise=(async()=>{
  await checkHealth();
  if(!serverReady){levels=validateLevels(await apiRequest('/api/levels'));
   $('rounds').replaceChildren(new Option('Endlos (Map-Rotation)',0),...levels.map((_,i)=>new Option(i+1,i+1)));
   $('map').replaceChildren(new Option('Zufällig',-1),...levels.map((l,i)=>new Option(l.name+' · '+l.difficulty,i)));
   $('bots').replaceChildren(...Array.from({length:9},(_,i)=>new Option(i,i)));
   serverReady=true;
  }
  connection(true);
  if(!engine&&!frameStarted){
   try{engine=new NativeRaceEngine($('world'));engine.auto=true;engine.mobile=IS_TOUCH();const weak=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=3||((engine.gl?.getParameter(engine.gl.MAX_TEXTURE_SIZE)||8192)<4096);engine.quality=weak?.52:engine.mobile?.62:.86;engine.setTurbo(!engine.gl);$('quality').value='auto';if(!engine.gl)showToast('WebGL nicht verfügbar: CPU-Notdarstellung aktiv.')}
   catch(e){console.warn('WebGL initialisation:',e);try{engine=new NativeRaceEngine($('world'),true);engine.mobile=IS_TOUCH();showToast('Grafiktreiber: CPU-Notdarstellung aktiv.')}catch(err){console.error(err);engine=null;showToast('Grafik konnte nicht gestartet werden. Prüfe deinen Browser.');}}
   frameStarted=true;requestAnimationFrame(frame);
  }
 })();
 try{await bootPromise}finally{bootPromise=null}
}
function closeWS(){const conn=ws;ws=null;wsReady=false;if(conn)try{conn.close()}catch{}}
function schedulePoll(delay=0){clearTimeout(pollTimer);if(token&&!stopped)pollTimer=setTimeout(poll,delay)}
function startPolling(){polling=true;schedulePoll(0)}
function acceptState(j){validateState(j);if(state&&state.serverId!==j.serverId)throw new ApiError('Der Spielserver wurde neu gestartet.','SESSION_EXPIRED',401);const own=j.room?.players.find(p=>p.you);if(own)seq=Math.max(seq,own.ack||0);updateState(j);if(j.room?.notice&&j.room.notice!==lastNotice){lastNotice=j.room.notice;showToast(lastNotice)}}
async function login(name,resume=''){
 if(busy)return;busy=true;loginButton(true);$('error').textContent='';
 try{await prepareGame();const j=checkProtocol(await post('/api/login',{name,token:resume,loginKey}));if(typeof j.token!=='string'||!j.token)throw new ApiError('Der Server hat keine gültige Sitzung erstellt.','INVALID_RESPONSE');validateState(j.state);
  clearTimeout(reconnectTimer);sessionGeneration++;closeWS();token=j.token;state=null;local=null;localKey='';seq=0;lastSentEcho=null;lastPingAt=-1000;retryAt=0;pollFailures=0;sessionSet('cr-token',token);sessionSet('cr-name',j.state.me);acceptState(j.state);if(!j.state.room){let pref=getProfile().emote;if(pref!==j.state.emote&&getProfile().wins>=EMOTE_WINS[pref])setTimeout(()=>action('emote',{emote:pref}),250)}connection(true);$('error').textContent='';renderUI(true);startPolling();
 }catch(e){if(e.code==='SESSION_EXPIRED')sessionRemove('cr-token');reportError(e);connection(false)}finally{busy=false;loginButton(false)}
}
async function action(name,data={}){
 if(!token)return false;
 const generation=sessionGeneration,currentToken=token,deadline=performance.now()+7500;while(busy&&generation===sessionGeneration&&performance.now()<deadline)await new Promise(r=>setTimeout(r,25));if(busy||generation!==sessionGeneration||currentToken!==token)return false;busy=true;
 try{const j=await post('/api/action',{...data,token:currentToken,action:name});if(generation!==sessionGeneration)return false;acceptState(j);connection(true);$('error').textContent='';renderUI(true);beep(600,.07);return true;}
 catch(e){if(generation===sessionGeneration){if(e.code==='SESSION_EXPIRED')expired();else reportError(e,true)}return false}finally{busy=false}
}
function expired(){
 if(!token)return;
 const name=state?.me||sessionGet('cr-name');sessionGeneration++;token='';state=null;local=null;localKey='';keys={};jumpPulse=dashPulse=resetPulse=localPulse=localDash=false;clearTimeout(pollTimer);closeWS();sessionRemove('cr-token');polling=false;connection(false);renderUI(true);showToast('Sitzung abgelaufen. Verbindung wird wiederhergestellt…');$('username').value=name;clearTimeout(reconnectTimer);if(name)reconnectTimer=setTimeout(()=>{if(!token&&!busy)login(name)},1200)
}
function connectWS(){
 if(!token||ws||performance.now()<retryAt||typeof WebSocket==='undefined')return;
 const generation=sessionGeneration,currentToken=token;
 try{
  const conn=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ws');ws=conn;wsMessageAt=performance.now();
  const live=()=>ws===conn&&generation===sessionGeneration;
  conn.onopen=()=>{if(live())try{conn.send(JSON.stringify({token:currentToken}))}catch{conn.close()}};
  conn.onmessage=e=>{if(!live())return;try{
   const j=JSON.parse(e.data);if(!j||typeof j!=='object')throw new Error('Bad socket data');wsMessageAt=performance.now();
   if(j.ready){checkProtocol(j);if(state?.serverId!==j.serverId){expired();return}wsReady=true;connection(true);pollFailures=0;return}
   if(j.error){if(j.code==='SESSION_EXPIRED')expired();else if(j.code==='INTERNAL_ERROR')conn.close();return}
   if(j.echo!=null&&j.echo!==lastSentEcho&&Number.isFinite(j.echo)){lastSentEcho=j.echo;let ping=performance.now()-j.echo;if(ping>=0&&ping<=10000)rtt=rtt?rtt*.85+ping*.15:ping}
   if(j.state){acceptState(j.state);connection(true);renderUI()}
  }catch(e){if(e.code==='SESSION_EXPIRED')expired();else{if(e.code==='VERSION_MISMATCH')reportError(e,true);conn.close()}}};
  conn.onclose=()=>{if(live()){ws=null;wsReady=false;retryAt=performance.now()+2500;schedulePoll(0)}};
  conn.onerror=()=>{try{conn.close()}catch{}};
  setTimeout(()=>{if(live()&&!wsReady)conn.close()},5000);
 }catch{ws=null;wsReady=false;retryAt=performance.now()+2500}
}
function tickPacket(){let i=input(),now=performance.now(),ping=now-lastPingAt>=1000;if(ping)lastPingAt=now;let p={...i,jump:i.jump||jumpPulse,pulse:jumpPulse,dash:i.dash||dashPulse,dashPulse:dashPulse,reset:resetPulse,seq:++seq,sent:now,ping,round:state?.room?.round,raceId:state?.room?.raceId};jumpPulse=false;dashPulse=false;resetPulse=false;return p}
function socketSend(limit=16384){if(!wsReady||!ws||ws.readyState!==1||ws.bufferedAmount>=limit)return false;try{ws.send(JSON.stringify(tickPacket()));return true}catch{closeWS();retryAt=performance.now()+2500;return false}}
async function poll(){
 if(stopped||!token){polling=false;return}
 if(pollInFlight){schedulePoll(100);return}
 const generation=sessionGeneration,currentToken=token;
 connectWS();
 if(wsReady&&performance.now()-wsMessageAt>4500){closeWS();retryAt=performance.now()+2500}
 if(wsReady){socketSend();schedulePoll(['race','countdown'].includes(state?.room?.phase)?50:350);return}
 if(busy){schedulePoll(100);return}
 pollInFlight=true;
 const packet=tickPacket();
 try{const j=await post('/api/action',{token:currentToken,action:'tick',...packet});if(generation!==sessionGeneration)return;let ping=performance.now()-packet.sent;rtt=rtt?rtt*.8+ping*.2:ping;acceptState(j);pollFailures=0;if(pollError&&$('error').textContent===pollError)$('error').textContent='';pollError='';connection(true);renderUI()}
 catch(e){if(generation===sessionGeneration){if(e.code==='SESSION_EXPIRED')expired();else{connection(false);pollFailures++;if(pollFailures===1||e.code==='VERSION_MISMATCH'){reportError(e,true);pollError=$('error').textContent}}}}
 finally{pollInFlight=false;if(token) schedulePoll(pollFailures?Math.min(2500,350*2**Math.min(3,pollFailures)):['race','countdown'].includes(state?.room?.phase)?50:350)}
}
// Responsive local physics; the server remains authoritative for checkpoints and scores.
function contact(p,o,t){for(const shape of hazardShapes(o,t)){let c=shapeContact(p,shape);if(c)return c;}return null;}
function shapeContact(p,shape){let [typ,x,y,z,w,h,d,a]=shape,dx=p.x-x,dz=p.z-z,lo=p.y+.28,hi=p.y+1.37;if(typ==='sphere'){let dy=y-clamp(y,lo,hi),r=w/2+.28;if(dx*dx+dz*dz+dy*dy>=r*r)return null}else{let c=Math.cos(a),ss=Math.sin(a),u=dx*c+dz*ss,v=-dx*ss+dz*c,du=u-clamp(u,-w/2,w/2),dv=v-clamp(v,-d/2,d/2),dy=Math.max(0,y-h/2-hi,lo-y-h/2);if(du*du+dv*dv+dy*dy>=.28**2)return null;if(Math.abs(du)+Math.abs(dv)<.0001){if(w/2-Math.abs(u)<d/2-Math.abs(v))du=u>=0?1:-1;else dv=v>=0?1:-1;}dx=du*c-dv*ss;dz=du*ss+dv*c;}if(Math.abs(dx)+Math.abs(dz)<.05)dz=-1;return [dx,dz]}
function courseFor(r){let base=levels[r?.level??0]||levels[0];return base?{...base,variant:r?.variant||0,broken:r?.broken||{},weather:r?.weather||'clear'}:null}
function predictStep(p,l,i,dt,t){
 if(!l||p.finish!=null||p.eliminated)return;
 const m=Math.max(1,Math.hypot(i.x,i.z)),x=i.x/m,z=i.z/m;
 p.dashcd=Math.max(0,(p.dashcd||0)-dt);p.dash=Math.max(0,(p.dash||0)-dt);p.dashbuf=Math.max(0,(p.dashbuf||0)-dt);
 if(i.dash&&!p.dashhold)p.dashbuf=.16;p.dashhold=!!i.dash;
 const fs=courseFloors(l,t);
 if(p.ground)for(let base of [...l.platforms,...(l.shortcuts||[])]){
    if(!base.motion&&!base.fragile)continue;
    let prev=platformPose(base,Math.max(0,t-dt),l.variant,l.broken);
    if(Math.abs(p.y-prev.y)<.08&&Math.abs(p.x-prev.x)<=prev.w/2+.1&&Math.abs(p.z-prev.z)<=prev.d/2+.1){
      let cur=platformPose(base,t,l.variant,l.broken);
      if(cur.active!==false){for(let k of ['x','y','z'])p[k]+=cur[k]-prev[k];}else{p.ground=false;p.coyote=0;}break;
    }
 }
 p.hit=Math.max(0,p.hit||0);
 if(p.hit<=0&&p.dashbuf>0&&p.dashcd<=0){
    let a=Math.abs(x)+Math.abs(z)>.1?Math.atan2(x,z):p.facing||0;
    Object.assign(p,{dash:.30,dashcd:1.65,dashbuf:0,dashx:Math.sin(a),dashz:Math.cos(a),ground:false,coyote:0,jumpbuf:0});p.vy=Math.max(p.vy,3.6);
 }
 let accel=p.ground?(l.theme==='ice'?25:46):32;
 if(p.hit<=0){let tx=p.dash>0?p.dashx*15:x*9.25,tz=p.dash>0?p.dashz*15:z*9.25;
 p.vx+=(tx-p.vx)*Math.min(1,accel*dt);p.vz+=(tz-p.vz)*Math.min(1,accel*dt)}else{let drag=p.ground?8.5:2.4;p.vx*=Math.max(0,1-drag*dt);p.vz*=Math.max(0,1-drag*dt)}
 p.hit=Math.max(0,p.hit-dt);p.shield=Math.max(0,(p.shield||0)-dt);p.coyote=p.ground?.12:Math.max(0,(p.coyote||0)-dt);
 if(p.hit===0&&Math.abs(x)+Math.abs(z)>.1)p.facing=Math.atan2(x,z);
 if(i.jump&&!p.jump&&p.hit===0)p.jumpbuf=.22;p.jump=!!i.jump;p.jumpbuf=Math.max(0,(p.jumpbuf||0)-dt);
 if(p.hit===0&&p.dash<=0&&p.jumpbuf>0&&p.coyote>0){p.vy=11.5;p.ground=false;p.jumpbuf=0;p.coyote=0}
 let old=p.y,ox=p.x,oz=p.z;p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=25*dt;p.y+=p.vy*dt;p.ground=false;
 for(let q of fs){if(Math.abs(p.x-q.x)<=q.w/2&&Math.abs(p.z-q.z)<=q.d/2&&old<q.y-.08&&p.y<q.y-.03&&old>q.y-1.3){p.x=ox;p.z=oz;p.vx=p.vz=0}}
 for(let q of fs){if(Math.abs(p.x-q.x)<=q.w/2+.10&&Math.abs(p.z-q.z)<=q.d/2+.10&&p.vy<=0&&old>=q.y-.06&&p.y<=q.y){p.y=q.y;p.vy=0;p.ground=true;if(q.cp>p.cp)p.cp=q.cp;break}}
 if(p.hit===0&&p.shield===0)for(let o of l.obstacles){if(Math.abs(p.z-o.z)>Math.max(o.span,o.travel||0)/2+2)continue;let c=contact(p,o,t+(l.variant||0));if(c){let n=Math.max(.1,Math.hypot(...c));p.vx=c[0]/n*6.8;p.vz=c[1]/n*6.8;p.vy=2.8;p.ground=false;p.coyote=0;p.jumpbuf=0;p.dash=0;p.dashbuf=0;p.hit=1;p.shield=1.28;p.hitdir=Math.atan2(-c[0],-c[1]);p.impact=(p.impact||0)+1;break}}
 if(p.y<-4||Math.abs(p.x)>35||p.z<-20||p.z>l.finish+14){let q=l.platforms.find(q=>q.cp===p.cp)||l.platforms[0];Object.assign(p,{x:q.x,y:q.y,z:q.z-q.d/2+1.15,vx:0,vy:0,vz:0,ground:true,coyote:.12,hit:0,shield:.65,jump:false,jumpbuf:0,dash:0,dashcd:0,dashbuf:0,dashhold:false})}
}
const SKIN_WINS=[0,0,0,0,0,0,0,0,0,1,3,5], EMOTE_WINS=[0,1,3,5];
let profile=null,profileKey='',currentRecord=null,completedSeen=new Set(),spectateId=null,recentDive=0,faceURL='';
function storageRead(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function storageWrite(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
function getProfile(){let key='chaos6-profile-'+(state?.me||'guest').toLowerCase();if(profileKey!==key){profileKey=key;let raw=storageRead(key,{});if(!raw||typeof raw!=='object'||Array.isArray(raw))raw={};profile={best:{},seen:Array.isArray(raw.seen)?raw.seen.filter(v=>typeof v==='string').slice(-80):[]};for(let k of ['races','wins','finishes','falls','points'])profile[k]=Number.isSafeInteger(raw[k])&&raw[k]>=0?raw[k]:0;profile.emote=Number.isInteger(raw.emote)&&raw.emote>=0&&raw.emote<EMOTE_WINS.length?raw.emote:0;for(let i=0;i<14;i++){const rec=raw.best?.[i];if(rec&&Number.isFinite(rec.time)&&rec.time>=0)profile.best[i]={time:rec.time,frames:Array.isArray(rec.frames)?rec.frames.filter(f=>Array.isArray(f)&&f.length===7&&f.every(Number.isFinite)).slice(0,1500):[]}}}return profile}
function saveProfile(){if(profile)storageWrite(profileKey,profile)}
function skins(id){let target=$(id);target.replaceChildren();let wrap=el('div',null,'skins'),pr=getProfile();SKIN_NAMES.forEach((s,i)=>{let locked=(pr.wins||0)<SKIN_WINS[i]&&state?.skin!==i;let b=el('button',null,'skin'+(state?.skin===i?' active':'')+(locked?' locked':''));let a=el('span',null,'avatar'+(i===8?' robot':''));
 a.style.setProperty('--c',SKIN_COLORS[i]);b.append(a,el('span',s),...(locked?[el('small',SKIN_WINS[i]+' Siege')]:[]));b.disabled=locked;b.onclick=()=>action('skin',{skin:i});wrap.append(b)});target.append(wrap)}
function renderProfile(){
 let p=getProfile();for(let id of ['profileHome','profileLobby']){let e=$(id);e.replaceChildren();
 let stats=el('div',null,'stats-grid');for(let [n,v] of [['Rennen',p.races||0],['Siege',p.wins||0],['Ziel',p.finishes||0],['Stürze',p.falls||0]]){let x=el('div');x.append(el('b',v),el('small',n));stats.append(x)}
 let best=el('details',null,'record-list');best.append(el('summary','Persönliche Streckenrekorde'));
 levels.forEach((l,i)=>best.append(el('div',l.name+' · '+(Number.isFinite(p.best[i]?.time)?p.best[i].time.toFixed(2)+' s':'—'))));
 let row=el('div',null,'profile-actions'),face=el('button','Gesichtsfoto'),pose=el('button','Siegerpose');face.onclick=()=>openFace();pose.onclick=()=>openEmotes();
 row.append(face,pose);e.append(stats,best,row);
 }}
function trackSnapshot(r){if(!state||!r||!r.raceId)return;let p=r.players.find(v=>v.you),pr=getProfile();if(!p)return;
 if(r.phase==='race'&&!p.eliminated&&p.finish==null){if(!currentRecord||currentRecord.id!==r.raceId)currentRecord={id:r.raceId,level:r.level,frames:[],last:-1};if(r.time-currentRecord.last>=.11&&currentRecord.frames.length<1500){currentRecord.last=r.time;currentRecord.frames.push([+r.time.toFixed(2),p.x,p.y,p.z,p.facing,p.ground?1:0,p.hit||0]);}}
 if(p.finish!=null&&(!currentRecord||currentRecord.id!==r.raceId)){currentRecord={id:r.raceId,level:r.level,frames:[],last:-1};}
 if(p.finish!=null&&currentRecord?.id===r.raceId&&!currentRecord.saved){currentRecord.saved=true;let old=pr.best[r.level];if(!old||p.finish<old.time){pr.best[r.level]={time:p.finish,frames:currentRecord.frames};saveProfile();showToast('Neue persönliche Bestzeit: '+p.finish.toFixed(2)+' s');}}
 if(['results','podium'].includes(r.phase)&&!completedSeen.has(r.raceId)&&!pr.seen.includes(r.raceId)){let row=r.results?.find(v=>v.name===p.name);if(row){completedSeen.add(r.raceId);pr.seen=[...pr.seen.slice(-79),r.raceId];pr.races=(pr.races||0)+1;pr.finishes=(pr.finishes||0)+(row.time!=null?1:0);pr.wins=(pr.wins||0)+(row.rank===1&&row.time!=null?1:0);pr.falls=(pr.falls||0)+p.falls;pr.points=(pr.points||0)+row.points;saveProfile();}}
}
function ghostAt(r,t){if(!r||r.phase!=='race'||!$('ghostToggle').checked)return null;let frames=getProfile().best[r.level]?.frames;if(!frames?.length||t>frames[frames.length-1][0]+.2)return null;let i=frames.findIndex(x=>x[0]>=t);if(i<0)i=frames.length-1;let a=frames[Math.max(0,i-1)],b=frames[i],f=clamp((t-a[0])/Math.max(.001,b[0]-a[0]),0,1);return {x:mix(a[1],b[1],f),y:mix(a[2],b[2],f),z:mix(a[3],b[3],f),facing:b[4],ground:!!b[5],hit:b[6],vx:0,vz:5,skin:3,ghost:true};}
function openFace(){$('faceDialog').hidden=false;$('facePreview').src=faceURL||'';$('facePreview').hidden=!faceURL}
function openEmotes(){let wrap=$('emoteChoices');wrap.replaceChildren();['Winken','Siegerjubel','Roboter-Tanz','Salute'].forEach((n,i)=>{let b=el('button',n+(getProfile().wins<EMOTE_WINS[i]?' · '+EMOTE_WINS[i]+' Siege':''));b.disabled=getProfile().wins<EMOTE_WINS[i];b.onclick=async()=>{if(await action('emote',{emote:i})){$('emoteDialog').hidden=true;getProfile().emote=i;saveProfile();}};wrap.append(b)});$('emoteDialog').hidden=false}
function loadFace(){faceURL=storageRead('chaos6-face','');if(typeof faceURL!=='string'||!faceURL.startsWith('data:image/jpeg;base64,'))faceURL='';$('faceBillboard').src=faceURL||'';}
$('faceInput').onchange=async e=>{let file=e.target.files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||file.size>12*1024*1024){showToast('Wähle ein JPG, PNG oder WebP bis 12 MB.');return}
 let url=URL.createObjectURL(file);try{let img=new Image();img.src=url;await img.decode();let c=document.createElement('canvas');c.width=c.height=160;let size=Math.min(img.width,img.height);c.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,160,160);faceURL=c.toDataURL('image/jpeg',.84);storageWrite('chaos6-face',faceURL);$('faceBillboard').src=faceURL;openFace();showToast('Gesicht lokal gespeichert');}catch{showToast('Bild konnte nicht geöffnet werden.')}finally{URL.revokeObjectURL(url);e.target.value=''}};
$('faceRemove').onclick=()=>{faceURL='';storageWrite('chaos6-face','');$('faceBillboard').removeAttribute('src');openFace()};
for(let id of ['faceDialog','emoteDialog'])$(id).querySelector('.close').onclick=()=>$(id).hidden=true;
loadFace();
function spectators(r){return (r?.players||[]).filter(p=>!p.eliminated&&p.finish==null&&!p.you)}
function switchSpectator(dir=1){let a=spectators(state?.room);if(!a.length){spectateId=null;return}let i=a.findIndex(p=>p.id===spectateId);spectateId=a[(i+dir+a.length)%a.length].id;if(engine)engine.snapCamera=true;}
$('specPrev').onclick=()=>switchSpectator(-1);$('specNext').onclick=()=>switchSpectator(1);
$('rankToggle').onclick=()=>$('fullRanks').hidden=!$('fullRanks').hidden;$('rankClose').onclick=()=>$('fullRanks').hidden=true;
function drawRankList(r){if($('fullRanks').hidden)return;let a=$('rankRows');a.replaceChildren(...r.players.map(p=>{let row=el('div',null,'live-row'),name=el('span',(p.rank||0)+'. '+p.name+(p.you?' (du)':'')),bar=el('div',null,'live-bar'),fill=el('i');fill.style.width=clamp(p.progress*100,0,100)+'%';bar.append(fill);row.append(name,bar,el('small',p.eliminated?'RAUS':p.finish!=null?p.finish.toFixed(2)+' s':Math.round(p.progress*100)+'%'));return row}));}
function updateSpectate(r,p){let on=!!p&&(p.finish!=null||p.eliminated)&&r.phase==='race',a=spectators(r);$('spectator').hidden=!on;document.body.classList.toggle('spectating',on);if(!on){spectateId=null;return}if(!a.some(p=>p.id===spectateId))spectateId=a[0]?.id||null;$('specName').textContent=a.find(p=>p.id===spectateId)?.name||'Warte auf nächste Runde';}
function formatTime(n){let s=Math.max(0,Math.ceil(n));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function renderUI(force=false){let r=state?.room,phase=r?.phase||'home',active=['countdown','race'].includes(phase),result=['results','podium'].includes(phase);if(force||lastPhase!==phase){$('menu').hidden=active||result;$('login').hidden=!!state;$('home').hidden=!state||!!r;$('lobby').hidden=!r||phase!=='lobby';$('hud').hidden=!active;$('results').hidden=!result;document.body.classList.toggle('inrace',active||result);}
 if(lastPhase!==phase){if(phase!=='race'&&phase!=='countdown'){$('loading').hidden=true;$('fullRanks').hidden=true;}if(phase==='race')beep(900,.25);if(result)beep(780,.35);if(!(lastPhase==='countdown'&&phase==='race')){keys={};stick.x=stick.z=0;localPulse=false;localDash=false;dashPulse=false;jumpPulse=false;resetPulse=false}lastPhase=phase;force=true}
 if(!state)return;
 trackSnapshot(r);
 let ui=active?'race':JSON.stringify([state.me,state.skin,state.online,state.invites,r&&[r.code,r.host,r.phase,r.rounds,r.selected,r.private,r.bots,r.mode,r.difficulty,state.emote,r.players.map(p=>[p.id,p.skin,p.host,p.points])]]);
 if(force||ui!==lastUI){lastUI=ui;$('myName').textContent=state.me;if(!r){skins('skinHome');renderProfile();let wrap=$('invites');wrap.replaceChildren();for(let i of state.invites){let d=el('div',null,'invite');d.append(el('strong',`${i.host} lädt dich ein!`),el('div','Lobby '+i.code,'muted'));let b=el('button','Annehmen'),c=el('button','Ablehnen');b.onclick=()=>action('join',{code:i.code});c.onclick=()=>action('decline',{code:i.code});d.append(b,c);wrap.append(d)}}
 if(r&&phase==='lobby'){skins('skinLobby');renderProfile();$('lobbyCode').textContent=r.code;$('count').textContent=`${r.players.length}/24`;$('hostInfo').textContent=r.host?'DU BIST HOST':'Warte auf den Host';$('hostControls').hidden=!r.host;let pwrap=$('players');pwrap.replaceChildren();for(let p of r.players){let d=el('div',null,'player'),a=el('span',null,'avatar');a.style.setProperty('--c',SKIN_COLORS[p.skin]);d.append(a,el('span',p.name+(p.you?' (du)':'')),el('span',p.host?'HOST':p.bot?'CPU':'BEREIT','badge'));if(r.host&&!p.you&&!p.bot){let b=el('button','×');b.title='Entfernen';b.onclick=()=>action('kick',{id:p.id});d.append(b)}pwrap.append(d)}$('online').replaceChildren(...state.online.map(n=>{let o=el('option');o.value=n;return o}));$('rounds').value=r.rounds;$('map').value=r.selected;$('bots').value=r.bots;$('private').checked=r.private;$('mode').value=r.mode;$('difficulty').value=r.difficulty;for(let opt of $('map').options)opt.disabled=+opt.value>=0&&r.difficulty>=0&&+opt.value%3!==r.difficulty}}
 if(active&&(force||performance.now()-lastHUD>100)){lastHUD=performance.now();let l=levels[r.level],p=r.players.find(p=>p.you);updateSpectate(r,p);drawRankList(r);$('dashBar').style.width=((1-clamp((local?.dashcd||0)/1.65,0,1))*100)+'%';$('dashText').textContent=(local?.dashcd||0)>.05?'Hechtsprung lädt':'Hechtsprung bereit';$('roundInfo').dataset.mode=r.mode;$('roundInfo').textContent=`RUNDE ${r.round}${r.rounds?' / '+r.rounds:' / ∞'}`;$('mapName').textContent=l?l.name+' · '+l.difficulty:'Rennen';$('time').textContent=formatTime(r.remaining);$('rank').textContent=`${p?.eliminated?'RAUS':(p?.rank||1)+' / '+Math.max(1,r.players.filter(v=>!v.eliminated).length)}`;$('progress').style.width=`${(p?.progress||0)*100}%`;$('cpInfo').textContent=`CHECKPOINT ${p?.cp||0}/${l?.cp||0} · STÜRZE ${p?.falls||0}`;let rankText=r.players.slice(0,5).map(x=>`${x.rank}. ${x.name}${x.eliminated?' · RAUS':x.finish!=null?' ✓':''}`);if(rankText.join('|')!==lastRankText){lastRankText=rankText.join('|');$('miniRanks').replaceChildren(...rankText.map(x=>el('div',x)))}$('stopRace').hidden=!r.host;$('message').textContent=phase==='countdown'?'':p?.eliminated?'AUSGESCHIEDEN':p?.finish!=null?'IM ZIEL! · '+r.players.filter(v=>v.finish!=null).length+'/'+r.players.length+' FERTIG':local?.hit>0?'AUFSTEHEN…':r.time<.9?'GO!':''}
 if(result){$('resultEyebrow').textContent=phase==='podium'?'TOURNAMENT COMPLETE':`ROUND ${r.round} COMPLETE`;$('resultTitle').textContent=phase==='podium'?'Gesamtsieger: '+[...r.players].sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||b.points-a.points)[0]?.name:'Rundenergebnis';let resultKey=r.code+':'+r.round+':'+phase+':'+JSON.stringify(r.results);let rows=phase==='podium'?[...r.players].sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||b.points-a.points).map((p,i)=>({name:p.name,rank:i+1,total:p.points,time:null})):r.results;if(resultKey!==lastResults){lastResults=resultKey;$('resultRows').replaceChildren();for(let p of rows){let d=el('div',null,'resultrow');d.append(el('b',`#${p.rank}`),el('span',p.name),el('span',phase==='podium'?'':p.out?'RAUS':p.time==null?'DNF':p.time.toFixed(2)+' s'),el('b',`${p.total} P`));$('resultRows').append(d)}}$('nextInfo').textContent=phase==='podium'?'Turnier beendet.':`${r.knockoutDone||r.rounds&&r.round>=r.rounds?'Gesamtergebnis':r.nextLevel>=0?'Nächste Map: '+levels[r.nextLevel]?.name:'Neue Map wird ausgelost'} · ${Math.ceil(r.remaining)} s`;$('backLobby').hidden=!r.host}
}
$('loginForm').onsubmit=e=>{e.preventDefault();login($('username').value)};$('create').onclick=()=>action('create');$('join').onclick=()=>action('join',{code:$('joinCode').value});$('joinCode').onkeydown=e=>{if(e.key==='Enter')$('join').click()};$('invite').onclick=async()=>{if(await action('invite',{name:$('inviteName').value})){showToast('Einladung gesendet!');$('inviteName').value=''}};$('inviteName').onkeydown=e=>{if(e.key==='Enter')$('invite').click()};$('copyCode').onclick=async()=>{let url=location.origin+'/?room='+state.room.code;try{await navigator.clipboard.writeText(url);showToast('Einladungslink kopiert!')}catch{prompt('Einladungslink kopieren:',url)}};
for(let id of ['rounds','map','bots','private','mode','difficulty'])$(id).onchange=()=>action('settings',{rounds:+$('rounds').value,selected:+$('map').value,bots:+$('bots').value,private:$('private').checked,mode:$('mode').value,difficulty:+$('difficulty').value});$('start').onclick=()=>action('start');$('leave').onclick=()=>action('leave');$('raceLeave').onclick=()=>{if(confirm('Rennen wirklich verlassen?'))action('leave')};$('resultLeave').onclick=()=>action('leave');$('backLobby').onclick=()=>action('lobby');$('stopRace').onclick=()=>{if(confirm('Rennen für alle beenden?'))action('lobby')};
const binds={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'jump',ShiftLeft:'dash',ShiftRight:'dash'};
window.addEventListener('keydown',e=>{if(!['race','countdown'].includes(state?.room?.phase))return;if(binds[e.code]){e.preventDefault();if(e.code==='Space'&&!e.repeat){jumpPulse=true;localPulse=true;recentJump=performance.now()}if(binds[e.code]==='dash'&&!e.repeat){dashPulse=true;localDash=true;recentDive=performance.now()}keys[binds[e.code]]=true;if(!e.repeat)sendNow()}if(e.code==='KeyL'&&!e.repeat)$('rankToggle').click();if(e.code==='KeyR'&&!e.repeat){resetPulse=true;sendNow()};if(e.code==='KeyF'&&engine){engine.yaw=0;engine.pitch=.46;engine.snapCamera=true}if(e.code==='KeyQ')keys.camLeft=true;if(e.code==='KeyE')keys.camRight=true});window.addEventListener('keyup',e=>{if(binds[e.code]){keys[binds[e.code]]=false;sendNow()};if(e.code==='KeyQ')keys.camLeft=false;if(e.code==='KeyE')keys.camRight=false});window.addEventListener('blur',()=>{keys={};sendNow()});document.addEventListener('visibilitychange',()=>{if(document.hidden){keys={};sendNow()}});
for(let b of document.querySelectorAll('[data-key]')){let key=b.dataset.key;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[key]=true;if(key==='jump'){jumpPulse=true;localPulse=true;recentJump=performance.now()}else if(key==='dash'){dashPulse=true;localDash=true;recentDive=performance.now()}sendNow()};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{keys[key]=false;sendNow()};}
const pad=$('joystick'), knob=$('stickKnob'); let stickId=null;
function syncDevice(){const mobile=IS_TOUCH();if(engine)engine.mobile=mobile;document.body.classList.toggle('touch-device',mobile);document.body.classList.toggle('landscape-ui', mobile && innerWidth>innerHeight);}
syncDevice();touchQuery.addEventListener?.('change',syncDevice);
function stopStick(){stickId=null;stick.x=stick.z=0;knob.style.transform='translate(-50%,-50%)';sendNow()}
function moveStick(e){if(e.pointerId!==stickId)return;let r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,limit=r.width*.34,mag=Math.hypot(dx,dy),factor=mag>limit?limit/mag:1;dx*=factor;dy*=factor;knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;let a=Math.hypot(dx,dy)/limit,v=a<.10?0:(a-.10)/.90;stick.x=a?v*dx/(a*limit):0;stick.z=a?-v*dy/(a*limit):0;}
pad.addEventListener('pointerdown',e=>{if(stickId!==null)return;e.preventDefault();stickId=e.pointerId;pad.setPointerCapture(e.pointerId);moveStick(e);sendNow()});pad.addEventListener('pointermove',moveStick);for(const n of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(n,e=>{if(e.pointerId===stickId)stopStick()});window.addEventListener('blur',stopStick);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopStick()});window.addEventListener('orientationchange',()=>{stopStick();syncDevice()});window.addEventListener('resize',syncDevice);
let tags=new Map(),drag=null;const canvas=$('world');canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(engine){engine.contextLost=true;engine.setTurbo(true);showToast('Grafikkontext verloren – CPU-Ersatzmodus.')}});canvas.addEventListener('pointerdown',e=>{if(!['race','countdown'].includes(state?.room?.phase)||!engine)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||!engine)return;engine.yaw+=(e.clientX-drag.x)*.006;engine.pitch=clamp(engine.pitch+(e.clientY-drag.y)*.004,.20,.95);drag.x=e.clientX;drag.y=e.clientY});for(let k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,()=>drag=null);
function sendNow(){socketSend(4096)}
$('quality').onchange=()=>{if(!engine)return;engine.auto=$('quality').value==='auto';engine.setTurbo($('quality').value==='turbo');engine.quality=engine.auto?(IS_TOUCH()?.62:.86):$('quality').value==='turbo'?.45:Number($('quality').value);engine.resize?.()};
let frameError=false;function frame(now){try{let dt=Math.min(.25,Math.max(0,(now-last)/1000));last=now;if(engine&&levels.length){let r=state?.room,l=courseFor(r);engine.yaw+=((keys.camRight?1:0)-(keys.camLeft?1:0))*dt*1.8;if(local&&local.finish==null&&!local.eliminated&&r?.phase==='race'&&now-received<800){physicsAcc+=dt;let i=input();if(localPulse){if(local.hit===0)local.jumpbuf=.22;localPulse=false}if(localDash){if(local.hit===0)local.dashbuf=.16;localDash=false}while(physicsAcc>=1/60){predictStep(local,l,i,1/60,clock().time-physicsAcc);physicsAcc-=1/60;history.push({t:now-physicsAcc*1000,i:{...i}})}while(history.length&&history[0].t<now-700)history.shift();let f=1-Math.exp(-dt*4);for(let [n,k] of ['x','y','z'].entries()){let a=correction[n]*f;if(k==='y'){if(!local.ground&&now-recentJump>450){let ny=local.y+a;let floor=courseFloors(l,clock().time).find(q=>Math.abs(local.x-q.x)<=q.w/2+.10&&Math.abs(local.z-q.z)<=q.d/2+.10&&local.y>=q.y&&ny<q.y);local.y=floor?floor.y:ny;}}else{let nx=local.x+(k==='x'?a:0),nz=local.z+(k==='z'?a:0);if(!local.ground||courseFloors(l,clock().time).some(q=>Math.abs(q.y-local.y)<.06&&Math.abs(nx-q.x)<=q.w/2+.10&&Math.abs(nz-q.z)<=q.d/2+.10))local[k]+=a;}correction[n]-=a}if(local.ground){const floor=courseFloors(l,clock().time).find(q=>Math.abs(local.y-q.y)<.06&&Math.abs(local.x-q.x)<=q.w/2+.10&&Math.abs(local.z-q.z)<=q.d/2+.10);if(floor){local.y=floor.y;local.vy=0}}}engine.faceActive=!!faceURL;engine.spectateId=spectateId;engine.ghost=ghostAt(r,clock().time);engine.fxEnabled=$('fxToggle').checked;let labels=engine.frame(l,r,dt,local,clock());drawExtras(r,l,dt,labels);let ids=new Set();for(let {p,xy} of labels){if(!xy||p.you)continue;ids.add(p.id);let tag=tags.get(p.id);if(!tag){tag=el('span',p.name,'nametag');tags.set(p.id,tag);$('labels').append(tag)}tag.style.transform=`translate(${Math.round(xy[0])}px,${Math.round(xy[1])}px) translate(-50%,-100%)`}for(let [id,tag] of tags)if(!ids.has(id)){tag.remove();tags.delete(id)}if(now-lastDebug>500){lastDebug=now;$('debug').textContent=`V6.1 · ${engine.fps} FPS · ${Math.round(rtt)} ms · ${wsReady?'WS':'HTTP'}${engine.turbo?' · CPU':' · WEBGL'}`}}}catch(e){if(!frameError){frameError=true;console.error('Render error',e);try{if(engine&&!engine.turbo){engine.setTurbo(true);showToast('Grafikfehler: CPU-Ersatzmodus aktiviert.')}else{engine=null;showToast('Grafikfehler. Bitte lade die Seite neu.')}}catch{engine=null}}else{engine=null;showToast('Grafikfehler. Bitte lade die Seite neu.')}}finally{requestAnimationFrame(frame)}}
const weatherCanvas=$('weatherCanvas'),wx=weatherCanvas.getContext('2d');let particles=[],sparks=[],weatherKey='',lastImpact=0,prevGround=true,lastPreview='',lastRaceFx='',lightning=0;
function drawMapPreview(l,r){const c=$('mapPreview'),ctx=c.getContext('2d'),key=r.raceId+'-'+r.level;if(!ctx)return;let time=performance.now()/1000;
 ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#0a1a29';ctx.fillRect(0,0,c.width,c.height);
 let sx=(c.width-28)/(l.finish+5),sy=5.1;
 ctx.strokeStyle='#263f50';ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(6,c.height/2);ctx.lineTo(c.width-6,c.height/2);ctx.stroke();ctx.setLineDash([]);
 for(let p of [...l.platforms,...(l.shortcuts||[])]){let x=14+(p.z-p.d/2)*sx,y=c.height/2+(p.x-p.w/2)*sy;ctx.fillStyle=p.shortcut?'#b47f45':p.cp>=0?'#64bfb7':p.motion?'#5595c8':p.fragile?'#a56b43':'#315c78';ctx.fillRect(x,y,Math.max(3,p.d*sx),p.w*sy);ctx.strokeStyle='#9cd9de44';ctx.strokeRect(x,y,Math.max(3,p.d*sx),p.w*sy)}
 for(let o of l.obstacles){ctx.fillStyle='#ffae63';ctx.fillRect(14+o.z*sx-1,c.height/2+o.x*sy-3,3,6)}
 let px=14+((time*25)%l.finish)*sx;ctx.fillStyle='#f0ffff';ctx.beginPath();ctx.arc(px,c.height/2,3,0,Math.PI*2);ctx.fill();$('loadingTitle').textContent=l.name;$('loadingMeta').textContent=l.difficulty.toUpperCase()+' · '+({rain:'REGEN',snow:'SCHNEE',storm:'GEWITTER',dust:'STAUB',embers:'GLUT',clear:'KLAR'}[l.weather]||'KLAR')+' · '+(r.mode==='knockout'?'AUSSCHEIDUNG':'RENNEN');$('loadCount').textContent=Math.max(1,Math.ceil(r.remaining));
}
function drawExtras(r,l,dt,labels){
 let running=r?.phase==='race',me=labels.find(x=>x.p.you)?.p,face=$('faceBillboard');
 engine.faceActive=!!faceURL;
 let head=faceURL&&me&&!spectateId?engine.project(me.x,me.y+(me.hit>0?.66:me.dash>0?.82:1.68),me.z):null;
 if(head&&running){let lo=engine.project(me.x,me.y+.85,me.z);let size=clamp(lo?Math.abs(lo[1]-head[1])*.66:42,26,84);face.hidden=false;face.style.cssText=`left:${head[0]}px;top:${head[1]}px;width:${size}px;height:${size}px`;}else face.hidden=true;
 let ghost=engine.ghost,gxy=ghost&&engine.project(ghost.x,ghost.y+2.10,ghost.z);$('ghostLabel').hidden=!gxy||!running;if(gxy){$('ghostLabel').style.left=gxy[0]+'px';$('ghostLabel').style.top=gxy[1]+'px';}
 let loading=r?.phase==='countdown';$('loading').hidden=!loading;if(loading)drawMapPreview(l,r);
 if(!wx)return;let enabled=$('fxToggle').checked,scale=engine.mobile?.65:.85,w=Math.max(1,Math.floor(innerWidth*scale)),h=Math.max(1,Math.floor(innerHeight*scale));if(weatherCanvas.width!==w||weatherCanvas.height!==h){weatherCanvas.width=w;weatherCanvas.height=h;particles=[]}
 wx.clearRect(0,0,w,h);if(!enabled||!running){sparks=[];return;}let mode=l.weather||'clear',count=mode==='storm'?105:mode==='rain'?76:mode==='snow'?72:mode==='dust'?44:mode==='embers'?40:0;
 if(engine.fps<35)count=Math.floor(count*.45);if(engine.mobile)count=Math.floor(count*.6);
 if(weatherKey!==mode||particles.length!==count){weatherKey=mode;particles=Array.from({length:count},()=>({x:Math.random()*w,y:Math.random()*h,s:Math.random()*.7+.4}))}
 for(let p of particles){let rain=mode==='rain'||mode==='storm',vy=rain?650:mode==='snow'?75:mode==='embers'?-35:28,vx=rain?130:mode==='snow'?28:90;p.x=(p.x+vx*p.s*dt+w)%w;p.y=(p.y+vy*p.s*dt+h)%h;wx.strokeStyle=rain?'rgba(181,215,238,.32)':'rgba(235,240,255,.62)';wx.fillStyle=mode==='embers'?'#ffbf6a99':mode==='dust'?'#d4b68a77':'#f3f8ffb0';if(rain){wx.beginPath();wx.moveTo(p.x,p.y);wx.lineTo(p.x+5*p.s,p.y+22*p.s);wx.stroke()}else{wx.beginPath();wx.arc(p.x,p.y,p.s*1.6,0,Math.PI*2);wx.fill()}}
 if(mode==='storm'){if(Math.random()<dt*.10)lightning=.14;lightning=Math.max(0,lightning-dt);if(lightning){wx.fillStyle='rgba(200,225,255,'+lightning*.55+')';wx.fillRect(0,0,w,h)}}
 if(r.raceId!==lastRaceFx){lastRaceFx=r.raceId;lastImpact=0;prevGround=true;sparks=[];}
 if(me){let hit=(me.impact||0)>lastImpact,landing=!prevGround&&me.ground;
  if(hit||landing){let xy=engine.project(me.x,me.y+(hit?.75:.05),me.z);if(xy)for(let i=0;i<(hit?18:9);i++){let a=Math.random()*Math.PI*2,v=30+Math.random()*90;sparks.push({x:xy[0]*scale,y:xy[1]*scale,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.25+Math.random()*.27,hit})}}lastImpact=me.impact||0;prevGround=me.ground;
 }
 sparks=sparks.filter(p=>p.life>0);for(let p of sparks){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=140*dt;wx.fillStyle=p.hit?'rgba(255,201,101,'+Math.min(1,p.life*2)+')':'rgba(193,213,225,'+Math.min(.7,p.life*2)+')';wx.fillRect(p.x,p.y,p.hit?2:3,p.hit?2:3)}
}

async function init(){
 loginButton(true);
 try{await prepareGame();$('error').textContent='';}
 catch(e){reportError(e);connection(false);return}
 finally{loginButton(false)}
 const saved=sessionGet('cr-token'),name=sessionGet('cr-name');if(name)$('username').value=name;if(saved)await login(name,saved)
}
init();
