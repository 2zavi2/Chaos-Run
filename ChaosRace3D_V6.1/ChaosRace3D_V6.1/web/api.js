/* Shared API protocol. Never assume a proxy's response is JSON. */
'use strict';
const GAME_VERSION='6.1', API_VERSION=2;
class ApiError extends Error {
 constructor(message,code='NETWORK_ERROR',status=0){super(message);this.name='ApiError';this.code=code;this.status=status;this.retryable=!status||status===429||status>=500;}
}
function checkProtocol(j){
 if(!j||j.version!==GAME_VERSION||j.api!==API_VERSION||typeof j.serverId!=='string'||!j.serverId)
  throw new ApiError('Spiel und Server haben unterschiedliche Versionen. Lade die Seite neu und prüfe, ob V6.1 läuft.','VERSION_MISMATCH');
 return j;
}
async function decodeApiResponse(res,path){
 const status=res.status,type=(res.headers.get('content-type')||'').toLowerCase(),raw=await res.text();
 const isJSON=type.includes('application/json')||type.includes('+json');
 if(!isJSON||/^\s*</.test(raw)){
  if([502,503,504,521,522,523,524].includes(status))throw new ApiError('Der Spielserver ist gerade nicht erreichbar (HTTP '+status+'). Versuche es in Kürze erneut.','SERVER_UNAVAILABLE',status);
  if(status===429)throw new ApiError('Zu viele Anfragen. Bitte kurz warten.','RATE_LIMIT',status);
  throw new ApiError('Keine gültige Server-Antwort'+(status?' (HTTP '+status+')':'')+'. Öffne die Adresse des laufenden Spielservers, nicht nur die HTML-Datei.','NOT_JSON',status);
 }
 let j;try{j=JSON.parse(raw)}catch{throw new ApiError('Der Server hat ungültige Daten geliefert. Bitte neu laden.','INVALID_RESPONSE',status)}
 if(!res.ok){
  const message=j&&typeof j.error==='string'?j.error.slice(0,300):'Serverfehler (HTTP '+status+').';
  throw new ApiError(message,typeof j?.code==='string'?j.code:status===401?'SESSION_EXPIRED':'HTTP_ERROR',status);
 }
 if(j===null||typeof j!=='object')throw new ApiError('Ungültige Server-Daten.','INVALID_RESPONSE',status);
 return j;
}
async function apiRequest(path,data,timeout=6500){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const opts={method:data===undefined?'GET':'POST',cache:'no-store',credentials:'same-origin',signal:controller.signal,headers:{Accept:'application/json'}};
  if(data!==undefined){opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(data)}
  return await decodeApiResponse(await fetch(path,opts),path);
 }catch(e){
  if(e instanceof ApiError)throw e;
  if(controller.signal.aborted)throw new ApiError('Der Server antwortet nicht rechtzeitig. Bitte erneut versuchen.','TIMEOUT');
  throw new ApiError('Verbindung zum Spielserver unterbrochen. Prüfe deine Internetverbindung.','NETWORK_ERROR');
 }finally{clearTimeout(timer)}
}
function validateLevels(j){
 if(!Array.isArray(j)||j.length!==14||j.some(l=>!l||typeof l.name!=='string'||!Number.isFinite(l.finish)||!Array.isArray(l.platforms)||!l.platforms.length||!Array.isArray(l.obstacles)))throw new ApiError('Die Streckendaten fehlen oder sind ungültig.','INVALID_LEVELS');
 return j;
}
function validateState(j){
 checkProtocol(j);
 if(typeof j.me!=='string'||!Number.isFinite(j.stamp)||!Array.isArray(j.invites)||!Array.isArray(j.online)||!Number.isInteger(j.skin)||!Number.isInteger(j.emote))throw new ApiError('Ungültiger Spielstatus.','INVALID_STATE');
 if(j.room!==null){
  const r=j.room;
  if(!r||!['lobby','countdown','race','results','podium'].includes(r.phase)||!Array.isArray(r.players)||!r.players.some(p=>p&&p.you)||!Array.isArray(r.results)||!Number.isInteger(r.level)||r.level<0||r.level>=14||!Number.isFinite(r.time)||!Number.isFinite(r.remaining)||r.players.some(p=>!p||typeof p.id!=='string'||typeof p.name!=='string'||![p.x,p.y,p.z,p.vx,p.vy,p.vz,p.skin,p.rank,p.ack].every(Number.isFinite)))throw new ApiError('Ungültiger Lobby-Status.','INVALID_STATE');
 }
 return j;
}
