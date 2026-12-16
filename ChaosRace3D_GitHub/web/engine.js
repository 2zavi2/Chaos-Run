'use strict';
/* Native WebGL: no external libraries or assets. */
const SKIN_NAMES=['Nova','Volt','Coral','Frost','Mint','Blaze','Shadow','Gold'];
const SKIN_COLORS=['#8c65ff','#d7fa49','#ff648b','#64ccff','#53e9a1','#ff833c','#43516e','#ffcc54'];
const THEMES={neon:['#152b52','#43c9ed','#176b91','#bdfa59','#f76b9e'],sky:['#74b9e9','#e9f4f5','#5078a5','#f8c64b','#ff715e'],ice:['#8bbdd5','#a5e8ff','#5988c6','#c9fbff','#fd72b1'],lava:['#43263c','#c56442','#68344c','#ffbe45','#ff5e3a'],candy:['#c687ba','#ffabd7','#8857af','#f9ed88','#58e6d3'],space:['#111834','#6373d8','#303e81','#b7f95c','#f568c8']};
Object.assign(THEMES,{jungle:['#87c6b8','#8cc86a','#326f56','#ffdc7f','#ff6f56'],metro:['#97a5c3','#a9b5c9','#37465f','#ffd05a','#eb6e52'],desert:['#e8c29a','#e8bd79','#b5784a','#fff2bc','#d95443'],pirate:['#7fb9d8','#b59165','#5b3e31','#f7d476','#e96e56'],factory:['#54657b','#7a91a3','#34485c','#f7ce49','#f15b49'],cloud:['#a4d5f7','#e7efff','#829fda','#f9d56d','#ee85b4'],aurora:['#263e64','#83d5e0','#466e9f','#99ffb7','#e987dc'],crystal:['#8f85bb','#c1b6ee','#625399','#6bf3e0','#ff97b9']});
const mix=(a,b,t)=>a+(b-a)*t, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function rgb(s){return [parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255]}
function mul(a,b){let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function perspective(f,a,n,far){let t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0])}
const norm=v=>{let l=Math.hypot(...v)||1;return v.map(x=>x/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function look(eye,at){let z=norm(eye.map((v,i)=>v-at[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function model(x,y,z,sx,sy,sz,a=0){let c=Math.cos(a),s=Math.sin(a);return new Float32Array([c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,-z,1])}
class NativeRaceEngine{
 constructor(canvas,forceCPU=false){this.canvas=canvas;this.fallback=true;let opts={antialias:false,alpha:false,powerPreference:'high-performance'},g=forceCPU?null:canvas.getContext('webgl2',opts),v2=!!g;g=this.gl=g||(forceCPU?null:canvas.getContext('webgl',opts));if(!g){this.mesh={cube:{},sphere:{},cyl:{}};this.cam=[0,5,9];this.target=[0,1,-2];this.smooth=new Map();this.lastLevel=null;this.colorCache=new Map();this.yaw=0;this.pitch=.46;this.quality=.35;this.auto=true;this.fps=60;this.frameCount=0;this.frameTime=0;this.staticGroups={};this.dynamicGroups={};for(let k of Object.keys(this.mesh)){this.staticGroups[k]={data:[]};this.dynamicGroups[k]={data:[]}}this.groups=this.dynamicGroups;this.setTurbo(true);return;}this.inst=v2?{vertexAttribDivisorANGLE:(...a)=>g.vertexAttribDivisor(...a),drawArraysInstancedANGLE:(...a)=>g.drawArraysInstanced(...a)}:g.getExtension('ANGLE_instanced_arrays');
 let vs=`attribute vec3 p;attribute vec3 n;attribute vec3 pos;attribute vec3 scale;attribute vec2 rot;attribute vec4 paint;uniform mat4 vp;uniform vec3 fog;uniform vec3 eye;varying vec3 C;void main(){vec3 v=p*scale;vec3 nn=n/max(scale,vec3(.001));vec3 W=vec3(rot.x*v.x+rot.y*v.z,v.y,-rot.y*v.x+rot.x*v.z)+pos;vec3 N=normalize(vec3(rot.x*nn.x+rot.y*nn.z,nn.y,-rot.y*nn.x+rot.x*nn.z));float d=max(dot(N,vec3(-.43,.77,.47)),0.);vec3 col=paint.rgb*(.62+.49*d+paint.a);float f=clamp((distance(eye,W)-30.)/60.,0.,1.);C=mix(col,fog,f*.92);gl_Position=vp*vec4(W,1.);}`;
 let fs=`precision mediump float;varying vec3 C;void main(){gl_FragColor=vec4(C,1.);}`;
 if(v2){vs='#version 300 es\n'+vs.replace(/attribute /g,'in ').replace(/varying /g,'out ');fs='#version 300 es\n'+fs.replace(/varying /g,'in ').replace('precision mediump float;','precision mediump float;out vec4 fragColor;').replace(/gl_FragColor/g,'fragColor');}
 function shader(type,src){let s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s}let prog=this.prog=g.createProgram();g.attachShader(prog,shader(g.VERTEX_SHADER,vs));g.attachShader(prog,shader(g.FRAGMENT_SHADER,fs));g.linkProgram(prog);if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog));g.useProgram(prog);this.u={};for(let k of ['vp','fog','eye'])this.u[k]=g.getUniformLocation(prog,k);this.attr={};for(let k of ['p','n','pos','scale','rot','paint'])this.attr[k]=g.getAttribLocation(prog,k);g.enableVertexAttribArray(this.attr.p);g.enableVertexAttribArray(this.attr.n);g.enable(g.DEPTH_TEST);this.mesh={cube:this.cube(),sphere:this.sphere(8,5),cyl:this.cylinder(8)};this.cam=[0,5,9];this.target=[0,1,-2];this.smooth=new Map();this.lastLevel=null;this.colorCache=new Map();this.yaw=0;this.pitch=.46;this.quality=.55;this.auto=true;this.fps=60;this.frameCount=0;this.frameTime=0;this.staticGroups={};this.dynamicGroups={};for(let k of Object.keys(this.mesh)){this.staticGroups[k]={data:[],buf:g.createBuffer(),count:0};this.dynamicGroups[k]={data:[],buf:g.createBuffer(),count:0}}this.groups=this.dynamicGroups;this.calls=0;}
 buffer(arr){let g=this.gl,b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array(arr),g.STATIC_DRAW);return {b,count:arr.length/6}}
 cube(){let a=[];for(let [n,u,v] of [[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]]){for(let [s,t] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])a.push(...n.map((x,i)=>(x+s*u[i]+t*v[i])*.5),...n)}return this.buffer(a)}
 sphere(cols,rows){let a=[];function v(i,j){let t=i/rows*Math.PI,p=j/cols*Math.PI*2,n=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)];return [...n.map(v=>v*.5),...n]}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++)a.push(...v(i,j),...v(i+1,j),...v(i+1,j+1),...v(i,j),...v(i+1,j+1),...v(i,j+1));return this.buffer(a)}
 cylinder(k){let a=[];const v=(i,y)=>{let t=i/k*Math.PI*2,c=Math.cos(t),s=Math.sin(t);return [c*.5,y,s*.5,c,0,s]};for(let i=0;i<k;i++){a.push(...v(i,-.5),...v(i+1,-.5),...v(i+1,.5),...v(i,-.5),...v(i+1,.5),...v(i,.5));for(let y of [-.5,.5]){a.push(0,y,0,0,y*2,0,...v(i,y).slice(0,3),0,y*2,0,...v(i+1,y).slice(0,3),0,y*2,0)}}return this.buffer(a)}
 draw(type,x,y,z,sx,sy,sz,col,a=0,glow=0){if(!this.colorCache.has(col))this.colorCache.set(col,rgb(col));this.groups[type].data.push(x,y,-z,sx,sy,sz,Math.cos(a),Math.sin(a),...this.colorCache.get(col),glow)}
 flush(groups,upload){let g=this.gl,ex=this.inst;for(let [type,group] of Object.entries(groups)){let m=this.mesh[type];if(upload){group.count=group.data.length/12;if(ex&&group.count){g.bindBuffer(g.ARRAY_BUFFER,group.buf);g.bufferData(g.ARRAY_BUFFER,new Float32Array(group.data),groups===this.staticGroups?g.STATIC_DRAW:g.STREAM_DRAW)}}if(!group.count)continue;let begin=0,end=group.count;if(groups===this.staticGroups){let z=this.cam[2];while(begin<end&&group.data[begin*12+2]<z-65)begin++;while(end>begin&&group.data[(end-1)*12+2]>z+22)end--;if(begin===end)continue}g.bindBuffer(g.ARRAY_BUFFER,m.b);g.vertexAttribPointer(this.attr.p,3,g.FLOAT,false,24,0);g.vertexAttribPointer(this.attr.n,3,g.FLOAT,false,24,12);if(ex){g.bindBuffer(g.ARRAY_BUFFER,group.buf);for(let [k,n,off] of [['pos',3,0],['scale',3,12],['rot',2,24],['paint',4,32]]){let a=this.attr[k];g.enableVertexAttribArray(a);g.vertexAttribPointer(a,n,g.FLOAT,false,48,begin*48+off);ex.vertexAttribDivisorANGLE(a,1)}ex.drawArraysInstancedANGLE(g.TRIANGLES,0,m.count,end-begin);this.calls++}else{for(let k of ['pos','scale','rot','paint'])g.disableVertexAttribArray(this.attr[k]);let d=group.data;for(let i=begin*12;i<end*12;i+=12){g.vertexAttrib3f(this.attr.pos,d[i],d[i+1],d[i+2]);g.vertexAttrib3f(this.attr.scale,d[i+3],d[i+4],d[i+5]);g.vertexAttrib2f(this.attr.rot,d[i+6],d[i+7]);g.vertexAttrib4f(this.attr.paint,d[i+8],d[i+9],d[i+10],d[i+11]);g.drawArrays(g.TRIANGLES,0,m.count);this.calls++}}}}
 box(...a){this.draw('cube',...a)} ball(...a){this.draw('sphere',...a)} cyl(...a){this.draw('cyl',...a)}
 project(x,y,z){let a=this.vp,v=[x,y,-z,1],p=[0,1,2,3].map(r=>a[r]*v[0]+a[4+r]*v[1]+a[8+r]*v[2]+a[12+r]);if(p[3]<=0||Math.abs(p[0]/p[3])>1.1||Math.abs(p[1]/p[3])>1.1)return null;return [(p[0]/p[3]*.5+.5)*innerWidth,(-p[1]/p[3]*.5+.5)*innerHeight]}
 character(p,t){let c=SKIN_COLORS[p.skin]||SKIN_COLORS[0],a=p.facing||0,x=p.x,y=p.y,z=p.z;let walk=Math.min(1,Math.hypot(p.vx||0,p.vz||0)/7),swing=Math.sin(t*15+p.x*.15)*.29*walk,bob=p.ground===false?0:Math.abs(Math.sin(t*15))*walk*.065;let part=(kind,u,h,v,sx,sy,sz,color,glow=0)=>{this.draw(kind,x+Math.cos(a)*u+Math.sin(a)*v,y+h+bob,z-Math.sin(a)*u+Math.cos(a)*v,sx,sy,sz,color,-a,glow)};
 if(!p.you&&this.quality<.55){part('sphere',0,.78,0,.92,1.2,.78,c);part('sphere',0,1.44,0,1.03,.94,.9,c);part('sphere',0,1.44,.35,.77,.43,.27,'#14223d');for(let side of [-1,1])part('sphere',side*.24,.19+Math.max(0,side*swing)*.45,-side*swing+.07,.37,.31,.60,'#25334f');return;}
 if(p.ground!==false)this.ball(x,y+.019,z,1.03,.026,.92,'#34425a');if(p.you&&p.ground!==false)this.cyl(x,y+.035,z,1.45,.018,1.45,'#bdfa59',0,.12);
 part('sphere',0,.82,0,.92,1.12,.74,c);part('sphere',0,1.43,0,1.02,.92,.89,c);part('sphere',0,1.43,.34,.82,.48,.30,'#14223d');part('sphere',0,1.54,.455,.54,.055,.05,'#7db8d7',.08);part('sphere',-.16,1.46,.475,.13,.19,.038,'#e5faff',.12);part('sphere',.16,1.46,.475,.13,.19,.038,'#e5faff',.12);part('sphere',-.20,1.64,.27,.25,.10,.08,'#f2f7ff');part('sphere',0,.83,.31,.52,.45,.16,'#e8effb');part('cube',0,.86,-.38,.47,.49,.23,'#263450');
 for(let side of [-1,1]){part('sphere',side*.51,.84+side*swing*.38,side*swing,.27,.53,.27,c);part('sphere',side*.53,.60+side*swing*.38,side*swing,.27,.23,.27,'#f0f4fc');part('sphere',side*.24,.19+Math.max(0,side*swing)*.45,-side*swing+.07,.37,.31,.60,'#25334f');}
 if(p.skin===7||p.skin===1){part('cyl',0,1.89,0,.43,.13,.43,'#ffe175');part('sphere',0,2.01,0,.21,.23,.21,'#ffe175',.2)}else if(p.skin===3||p.skin===6){for(let side of [-1,1])part('sphere',side*.38,1.76,0,.21,.32,.24,'#edf7ff')}else if(p.skin===4||p.skin===5){part('sphere',0,1.87,-.08,.24,.29,.45,c,.15)}else if(p.skin===2){part('sphere',-.37,1.8,0,.32,.28,.26,'#ffb4db');part('sphere',.37,1.8,0,.32,.28,.26,'#ffb4db')}else{part('cube',0,1.88,0,.22,.23,.22,'#bbf5ff',.1)}
 }
 build(level){let [sky,top,side,accent,hazard]=THEMES[level.theme]||THEMES.neon;this.groups=this.staticGroups;for(let g of Object.values(this.groups))g.data=[];
 for(let i=0;i<level.platforms.length;i++){let p=level.platforms[i];this.box(p.x,p.y-.72,p.z,p.w,1.2,p.d,side);this.box(p.x,p.y-.06,p.z,p.w,.12,p.d,top);for(let k of [-1,1]){this.box(p.x+k*(p.w/2-.16),p.y+.02,p.z,.25,.035,p.d-.06,accent,0,.08);this.box(p.x,p.y+.02,p.z+k*(p.d/2-.16),p.w-.55,.035,.25,accent,0,.08);this.box(p.x+k*(p.w/2-.8),p.y-1.6,p.z,.85,1.3,Math.max(1,p.d-2),side);}
 for(let z=p.z-p.d/2+1.5;z<p.z+p.d/2-1;z+=6){this.box(p.x,p.y+.024,z,.12,.028,1.35,side);this.box(p.x-0.42,p.y+.026,z+.42,.12,.032,.8,side,-.65);this.box(p.x+.42,p.y+.026,z+.42,.12,.032,.8,side,.65)}
 if(p.cp>0){for(let k of [-1,1]){this.box(p.x+k*(p.w/2-.35),p.y+1.18,p.z-p.d/2+1.15,.22,2.36,.22,side);this.ball(p.x+k*(p.w/2-.35),p.y+2.42,p.z-p.d/2+1.15,.43,.43,.43,accent,0,.23)}this.box(p.x,p.y+.04,p.z-p.d/2+1.15,p.w-.6,.035,.34,accent,0,.16)}
 }
 let last=level.platforms.at(-1),fz=level.finish;for(let k of [-1,1]){this.box(last.x+k*(last.w/2-.45),last.y+2,fz,.65,4,.65,side);this.box(last.x+k*(last.w/2-.45),last.y+2,fz,.37,4.1,.68,accent,0,.22)}this.box(last.x,last.y+4,fz,last.w,.72,.88,accent,0,.2);for(let i=0;i<14;i++)for(let j=0;j<2;j++)this.box(last.x-last.w/2+(i+.5)*last.w/14,last.y+.035,fz+(j-.5)*.8,last.w/14,.03,.8,(i+j)%2?'#f7f8ff':'#202b48');
 for(let o of level.obstacles){if(o.kind==='spin')this.cyl(o.x,o.y+.31,o.z,.84,.62,.84,side);else this.box(o.x,o.y+.025,o.z,o.span,.04,.32,side)}
 for(let i=0;i<Math.ceil(level.finish/28);i++){let z=i*28-10;for(let k of [-1,1]){let x=k*(23+Math.sin(i*2.7)*7),h=5+((i*7)%13);this.box(x,-11+h/2,z,4+(i%3),h,5,side);}}
 for(let group of Object.values(this.staticGroups)){let rows=[];for(let i=0;i<group.data.length;i+=12)rows.push(group.data.slice(i,i+12));rows.sort((a,b)=>a[2]-b[2]);group.data=rows.flat()}
 this.groups=this.dynamicGroups;this.staticDirty=true;}
 setTurbo(on){on=on||!this.gl;this.turbo=on;if(on&&!this.cpuCanvas){let c=this.cpuCanvas=document.createElement('canvas');c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';this.canvas.after(c);this.ctx=c.getContext('2d',{alpha:false})}if(this.cpuCanvas)this.cpuCanvas.style.display=on?'block':'none';this.canvas.style.opacity=on?'0':'1';this.badFrames=0;}
 cpuDraw(sky){const ctx=this.ctx,c=this.cpuCanvas,w=Math.max(1,Math.floor(innerWidth*.8)),h=Math.max(1,Math.floor(innerHeight*.8));if(c.width!==w||c.height!==h){c.width=w;c.height=h}ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);let cam=this.cam,v=look(cam,this.target),f=h/(2*Math.tan(Math.PI/6)),faces=[];
 const transform=(x,y,z)=>[v[0]*x+v[4]*y+v[8]*z+v[12],v[1]*x+v[5]*y+v[9]*z+v[13],-(v[2]*x+v[6]*y+v[10]*z+v[14])];
 const screen=q=>[w/2+q[0]*f/q[2],h/2-q[1]*f/q[2]];
 const clip=pts=>{let out=[];for(let i=0;i<pts.length;i++){let a=pts[i],b=pts[(i+1)%pts.length],ia=a[2]>=.24,ib=b[2]>=.24;if(ia)out.push(a);if(ia!==ib){let t=(.24-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),.24])}}return out};
 const color=(d,i,k)=>`rgb(${[8,9,10].map(n=>Math.min(255,Math.round(d[i+n]*255*k))).join(',')})`;
 const cubeFaces=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
 for(const groups of [this.staticGroups,this.dynamicGroups])for(const [kind,g] of Object.entries(groups)){let d=g.data;for(let i=0;i<d.length;i+=12){let x=d[i],y=d[i+1],z=d[i+2],sx=d[i+3],sy=d[i+4],sz=d[i+5];if(Math.abs(z-cam[2])>48+sz/2)continue;let mid=transform(x,y,z),rad=Math.hypot(sx,sy,sz)/2;if(mid[2]+rad<.24||mid[2]-rad>70||Math.abs(mid[0])>mid[2]*w/h*.8+rad)continue;if(kind!=='cube'){if(mid[2]<.24)continue;let p=screen(mid),r=f/mid[2];faces.push({depth:mid[2],ellipse:[p[0],p[1],Math.max(.5,Math.max(sx,sz)*r*.5),Math.max(.5,sy*r*.5)],fill:color(d,i,1.05)});continue}let verts=[];for(let k=0;k<8;k++){let a=(k&1?1:-1)*sx/2,b=(k&2?1:-1)*sy/2,c=(k&4?1:-1)*sz/2;verts.push(transform(x+d[i+6]*a+d[i+7]*c,y+b,z-d[i+7]*a+d[i+6]*c))}for(let j=0;j<6;j++){let pts=cubeFaces[j].map(k=>verts[k]);let a=pts[0],b=pts[1],cc=pts[2],n=cross(b.map((v,k)=>v-a[k]),cc.map((v,k)=>v-a[k]));if(dot(n,a)>=0)continue;let q=clip(pts);if(q.length<3)continue;let poly=q.map(screen);faces.push({depth:pts.reduce((a,b)=>a+b[2],0)/4,poly,fill:color(d,i,[.8,.72,.69,1.1,.84,.9][j])})}}}
 faces.sort((a,b)=>b.depth-a.depth);for(let o of faces){ctx.fillStyle=o.fill;ctx.beginPath();if(o.ellipse){ctx.ellipse(...o.ellipse,0,0,Math.PI*2)}else{ctx.moveTo(...o.poly[0]);for(let q of o.poly.slice(1))ctx.lineTo(...q);ctx.closePath()}ctx.fill()}
 }
 frame(level,room,dt,local,clock){let g=this.gl,now=performance.now()/1000,[sky,top,side,accent,hazard]=THEMES[level.theme]||THEMES.neon,active=room&&['countdown','race','results','podium'].includes(room.phase);let players=active?room.players:[];if(this.lastLevel!==level){this.smooth.clear();this.lastLevel=level;this.build(level);this.snapCamera=true;}
 let ids=new Set();for(let p of players){ids.add(p.id);let src=p.you&&local?local:p,q=this.smooth.get(p.id);if(p.you||!q||q.respawns!==src.respawns||Math.hypot(q.x-src.x,q.y-src.y,q.z-src.z)>4){q={...src};this.smooth.set(p.id,q)}else{let f=1-Math.exp(-dt*(p.you?30:14));let extra=p.you?0:Math.min(.10,clock?.age||0);q.x=mix(q.x,src.x+(src.vx||0)*extra,f);q.y=mix(q.y,src.y+(src.vy||0)*extra*.35,f);q.z=mix(q.z,src.z+(src.vz||0)*extra,f);for(let k of ['skin','name','you','facing','vx','vy','vz','finish','ground','respawns'])q[k]=src[k]}}for(let id of this.smooth.keys())if(!ids.has(id))this.smooth.delete(id);
 let me=[...this.smooth.values()].find(p=>p.you),cam,at;if(me){let d=8.8;cam=[me.x-Math.sin(this.yaw)*d,me.y+2.0+Math.sin(this.pitch)*d,-me.z+Math.cos(this.yaw)*d];at=[me.x+Math.sin(this.yaw)*2.1,me.y+1.1,-me.z-Math.cos(this.yaw)*2.1]}else{let t=now*.15;cam=[Math.sin(t)*9,8,11+Math.cos(t)*4];at=[0,0,-12]}
 let f=me||this.snapCamera?1:1-Math.exp(-dt*12);this.snapCamera=false;this.cam=this.cam.map((v,i)=>mix(v,cam[i],f));this.target=this.target.map((v,i)=>mix(v,at[i],f));this.frameCount++;this.frameTime+=this.lastFrameWall?Math.min(2,now-this.lastFrameWall):dt;this.lastFrameWall=now;if(this.frameTime>=1){this.fps=Math.round(this.frameCount/this.frameTime);this.frameCount=0;this.frameTime=0;if(this.auto&&!this.turbo){if(this.fps<18){this.badFrames=(this.badFrames||0)+1;if(this.badFrames>=3)this.setTurbo(true)}else this.badFrames=0;if(this.fps<43)this.quality=Math.max(.28,this.quality-.10);else if(this.fps>58)this.quality=Math.min(.85,this.quality+.025)}}let dpr=Math.min(devicePixelRatio||1,1)*this.quality,w=Math.max(1,Math.floor(innerWidth*dpr)),h=Math.max(1,Math.floor(innerHeight*dpr));if(!this.turbo&&(this.canvas.width!==w||this.canvas.height!==h)){this.canvas.width=w;this.canvas.height=h}if(!this.turbo)g.viewport(0,0,w,h);let fc=rgb(sky);if(!this.turbo){g.clearColor(...fc,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.useProgram(this.prog)}this.vp=mul(perspective(Math.PI/3,w/h,.22,110),look(this.cam,this.target));if(!this.turbo){g.uniformMatrix4fv(this.u.vp,false,this.vp);g.uniform3fv(this.u.eye,this.cam);g.uniform3fv(this.u.fog,fc);this.calls=0;this.flush(this.staticGroups,this.staticDirty);this.staticDirty=false;}for(let q of Object.values(this.dynamicGroups))q.data=[];
 if(!this.turbo)this.box(0,-12,-this.cam[2],120,1,145,sky);let t=active?(clock?.time||0):now;for(let o of level.obstacles){if(o.z+this.cam[2]>68||o.z+this.cam[2]<-22)continue;let a=t*o.speed+o.phase;if(o.kind==='spin'){this.box(o.x,o.y+.60,o.z,o.span,.52,.52,hazard,a,.08);for(let k of [-1,1]){let x=o.x+k*Math.cos(a)*o.span/2,z=o.z+k*Math.sin(a)*o.span/2;this.ball(x,o.y+.60,z,.78,.78,.78,accent)}}else if(o.kind==='hurdle'){this.box(o.x,o.y+.34,o.z,o.span,.68,.38,hazard);this.box(o.x,o.y+.67,o.z,o.span,.09,.43,accent,0,.1)}else if(o.kind==='pop'){let h=.5+.5*Math.sin(a);this.box(o.x,o.y+.05,o.z,2.7,.1,1.65,side);this.box(o.x,o.y+h*.68,o.z,2.35,Math.max(.05,h*1.35),1.22,hazard);this.box(o.x,o.y+h*1.35,o.z,2.42,.09,1.25,accent,0,.15)}else if(o.kind==='bumper'){this.cyl(o.x,o.y+.38,o.z,1.85,.76,1.85,hazard);this.ball(o.x,o.y+.8,o.z,1.65,.55,1.65,accent,0,.13)}else{let x=o.x+Math.sin(a)*o.span/2;if(o.kind==='ball'){this.ball(x,o.y+.95,o.z,1.9,1.9,1.9,hazard);this.ball(x,o.y+.95,o.z,1.92,.34,1.92,accent,a)}else if(o.kind==='gate'){this.box(x,o.y+.95,o.z,1.55,1.9,.85,hazard);this.box(x,o.y+1.7,o.z,1.63,.19,.91,accent,0,.12)}else{this.box(x,o.y+.60,o.z,1.5,1.2,1.15,hazard,0,.07);this.box(x,o.y+.78,o.z,1.51,.18,1.16,accent)}}}
 if(!active){for(let i=0;i<4;i++)this.character({x:-3+i*2,y:0,z:2,skin:i,facing:Math.PI*.9,vx:0,vz:0,ground:true},now)}else for(let p of this.smooth.values())if(p.you||Math.abs(p.z+this.cam[2])<48)this.character(p,now);if(this.turbo)this.cpuDraw(sky);else this.flush(this.dynamicGroups,true);return [...this.smooth.values()].map(p=>({p,xy:this.project(p.x,p.y+2.15,p.z)}));}
}

const CR3D_THEMES={
  neon:{bg:0x081120,fog:0x0f1b34,top:0x4bd1ff,side:0x1a2f59,accent:0x9d7dff,hazard:0xff4fa3,edge:0xb8f1ff,sun:0x95d8ff},
  sky:{bg:0x86c6ff,fog:0xddefff,top:0xffffff,side:0x7fb7dd,accent:0x4c7dff,hazard:0xff8f4e,edge:0xffffff,sun:0xfff7d3},
  ice:{bg:0xbde8ff,fog:0xebfaff,top:0xeefaff,side:0x9ec7e6,accent:0x83dbff,hazard:0x4fc0ff,edge:0xffffff,sun:0xd8f8ff},
  lava:{bg:0x26120f,fog:0x552318,top:0x4c4746,side:0x221919,accent:0xff9c42,hazard:0xff5a36,edge:0xffd39b,sun:0xffaf69},
  candy:{bg:0xffdff4,fog:0xfff3fb,top:0xffffff,side:0xe6b7d7,accent:0xff79c7,hazard:0x6cd8ff,edge:0xffffff,sun:0xfff0a7},
  space:{bg:0x030611,fog:0x0c1330,top:0x5968a8,side:0x22294d,accent:0x9db9ff,hazard:0xff7cba,edge:0xcfd9ff,sun:0xe9eeff},
  jungle:{bg:0x9ed48d,fog:0xdff3d2,top:0x86d56e,side:0x437c36,accent:0xffd15c,hazard:0xf65b67,edge:0xc1ffaf,sun:0xfff3b0},
  metro:{bg:0xa8bdd2,fog:0xe8edf4,top:0xb8c7d8,side:0x5c6976,accent:0xffd45c,hazard:0xff5c7b,edge:0xffffff,sun:0xe9f7ff},
  desert:{bg:0xecc68b,fog:0xffeed2,top:0xeac482,side:0xa97745,accent:0x66c7ff,hazard:0xf56b34,edge:0xfff0c6,sun:0xfff0b0},
  pirate:{bg:0x69a0ca,fog:0xd9f0ff,top:0xe1c8a2,side:0x7f5738,accent:0x2f2f36,hazard:0xdd5146,edge:0xffffff,sun:0xfff1bc},
  factory:{bg:0x8790a5,fog:0xd9dfec,top:0xa6b0c4,side:0x475266,accent:0x7affd5,hazard:0xff9147,edge:0xe8ffff,sun:0xe7f6ff},
  cloud:{bg:0xcfe7ff,fog:0xffffff,top:0xffffff,side:0xc7d8ef,accent:0x77b3ff,hazard:0xfd8ab0,edge:0xffffff,sun:0xfff7cb},
  aurora:{bg:0x11233d,fog:0x213d64,top:0x77cfe5,side:0x273d64,accent:0x6cffc4,hazard:0xff79f7,edge:0xffffff,sun:0xbde8ff},
  crystal:{bg:0xa1d5f1,fog:0xe8fbff,top:0xbff6ff,side:0x5285ac,accent:0x7e5bff,hazard:0xff6f91,edge:0xffffff,sun:0xfffbdb}
};
const CR3D_SKINS=['#39d0ff','#ffd55d','#ff89cf','#90e9ff','#77f4b2','#ff975f','#6d7cff','#ffe064'];
const CR3D_MIX=(a,b,t)=>a+(b-a)*t;
const CR3D_CLAMP=(v,a,b)=>Math.max(a,Math.min(b,v));
function cr3dPalette(theme){return CR3D_THEMES[theme]||CR3D_THEMES.neon}
class ThreeRaceEngine{
  constructor(canvas){
    if(!window.THREE) throw new Error('Three.js konnte nicht geladen werden.');
    this.THREE=window.THREE;
    this.canvas=canvas;
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled=false;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.12;
    this.scene=new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(60,1,0.1,260);
    this.scene.fog=new THREE.Fog(0x12233a,28,100);
    this.world=new THREE.Group();
    this.scene.add(this.world);
    this.decals=new THREE.Group(); this.world.add(this.decals);
    this.obstacleGroup=new THREE.Group(); this.world.add(this.obstacleGroup);
    this.playerGroup=new THREE.Group(); this.world.add(this.playerGroup);
    this.skyGroup=new THREE.Group(); this.scene.add(this.skyGroup);
    this.smooth=new Map();
    this.playerMeshes=new Map();
    this.obstacles=[];
    this.auto=true;
    this.quality=0.78;
    this.turbo=false;
    this.yaw=0; this.pitch=.42;
    this.snapCamera=true;
    this.lastLevel=null;
    this.targetPos=new THREE.Vector3(0,1.5,-5);
    this.camPos=new THREE.Vector3(0,4.8,8);
    this.frameAccum=0; this.frameCount=0; this.fps=60;
    this.badCounter=0;
    this.tmpV=new THREE.Vector3();
    this.sun=new THREE.DirectionalLight(0xffffff,2.5); this.sun.castShadow=false;
    this.sun.shadow.mapSize.set(1536,1536);
    this.sun.shadow.camera.near=1; this.sun.shadow.camera.far=80;
    this.sun.shadow.camera.left=-28; this.sun.shadow.camera.right=28;
    this.sun.shadow.camera.top=28; this.sun.shadow.camera.bottom=-28;
    this.sun.position.set(18,28,12);
    this.scene.add(this.sun);
    this.hemi=new THREE.HemisphereLight(0xeef8ff,0x335577,1.3); this.scene.add(this.hemi);
    this.ambient=new THREE.AmbientLight(0xffffff,.35); this.scene.add(this.ambient);
    this.shadowPlaneMat=new THREE.ShadowMaterial({opacity:.16});
    this.shared={
      box:new THREE.BoxGeometry(1,1,1),
      post:new THREE.CylinderGeometry(.5,.5,1,14),
      orb:new THREE.SphereGeometry(.5,20,18),
      head:new THREE.SphereGeometry(.42,28,20),
      torso:new THREE.CapsuleGeometry(.28,.8,6,12),
      limb:new THREE.CapsuleGeometry(.12,.56,4,10),
      hand:new THREE.SphereGeometry(.1,10,8),
      foot:new THREE.BoxGeometry(.18,.12,.32),
      coin:new THREE.TorusGeometry(.46,.08,12,20)
    };
    this.resize(true);
    addEventListener('resize',()=>this.resize());
  }
  setTurbo(on){
    this.turbo=!!on;
    this.renderer.shadowMap.enabled=false;
    this.sun.castShadow=false;
    this.renderer.toneMappingExposure=this.turbo?1.0:1.12;
    this.quality=this.turbo?Math.min(this.quality,.52):Math.max(this.quality,.65);
    this.resize();
  }
  resize(force=false){
    const scale=CR3D_CLAMP(this.quality||.78,.35,1);
    const dpr=Math.min(window.devicePixelRatio||1,this.turbo?1:1.35)*scale;
    const w=Math.max(1,innerWidth), h=Math.max(1,innerHeight);
    if(!force && this._w===w && this._h===h && this._dpr===dpr) return;
    this._w=w; this._h=h; this._dpr=dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;
    this.camera.updateProjectionMatrix();
  }
  makeMat(hex,{metal=.05,rough=.48,emissive=0,transparent=false,opacity=1}={}){
    return new THREE.MeshStandardMaterial({color:hex,metalness:metal,roughness:rough,emissive:emissive?new THREE.Color(hex).multiplyScalar(emissive):0,transparent,opacity});
  }
  scenePos(x,y,z){ return new THREE.Vector3(x,y,-z); }
  clearLevel(){
    for(const group of [this.decals,this.obstacleGroup,this.playerGroup]){
      while(group.children.length) group.remove(group.children[0]);
    }
    while(this.skyGroup.children.length) this.skyGroup.remove(this.skyGroup.children[0]);
    this.playerMeshes.clear();
    this.obstacles=[];
    this.smooth.clear();
  }
  addPlatform(p,palette){
    const root=new THREE.Group();
    const body=new THREE.Mesh(this.shared.box,this.makeMat(palette.side,{rough:.55}));
    body.scale.set(p.w,1.15,p.d); body.position.set(p.x,p.y-.575,-p.z); body.receiveShadow=true; body.castShadow=true;
    root.add(body);
    const top=new THREE.Mesh(this.shared.box,this.makeMat(palette.top,{rough:.34}));
    top.scale.set(p.w,.14,p.d); top.position.set(p.x,p.y-.07,-p.z); top.castShadow=true; top.receiveShadow=true;
    root.add(top);
    const edgeMat=this.makeMat(palette.edge,{emissive:.22,rough:.25});
    const railA=new THREE.Mesh(this.shared.box,edgeMat); railA.scale.set(p.w,.04,.18); railA.position.set(p.x,.06,-(p.z-p.d/2+.14));
    const railB=railA.clone(); railB.position.z=-(p.z+p.d/2-.14);
    const railC=new THREE.Mesh(this.shared.box,edgeMat); railC.scale.set(.18,.04,p.d-.28); railC.position.set(p.x-p.w/2+.14,.06,-p.z);
    const railD=railC.clone(); railD.position.x=p.x+p.w/2-.14;
    [railA,railB,railC,railD].forEach(r=>{r.castShadow=true; root.add(r)});
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(p.w+1.6,p.d+1.6),this.shadowPlaneMat);
    shadow.rotation.x=-Math.PI/2; shadow.position.set(p.x,-0.59,-p.z); shadow.receiveShadow=true; root.add(shadow);
    if(p.cp>0){
      const poleMat=this.makeMat(palette.accent,{emissive:.15,rough:.3});
      for(const s of [-1,1]){
        const pole=new THREE.Mesh(this.shared.post,poleMat); pole.scale.set(.18,2.4,.18); pole.position.set(p.x+s*(p.w/2-.45),1.18,-(p.z-p.d/2+1.15)); pole.castShadow=true; root.add(pole);
        const lamp=new THREE.Mesh(this.shared.orb,this.makeMat(palette.edge,{emissive:.35,rough:.1})); lamp.scale.set(.24,.24,.24); lamp.position.set(pole.position.x,2.35,pole.position.z); lamp.castShadow=true; root.add(lamp);
      }
      const beam=new THREE.Mesh(this.shared.box,this.makeMat(palette.accent,{emissive:.3,transparent:true,opacity:.7}));
      beam.scale.set(p.w-.9,.08,.3); beam.position.set(p.x,.92,-(p.z-p.d/2+1.15)); root.add(beam);
    }
    this.decals.add(root);
  }
  addBackdrop(level,palette){
    const sun=new THREE.Mesh(new THREE.SphereGeometry(3.5,22,18),new THREE.MeshBasicMaterial({color:palette.sun}));
    sun.position.set(-18,22,-(level.finish*.4+16)); this.skyGroup.add(sun);
    const halo=new THREE.Mesh(new THREE.SphereGeometry(4.6,22,18),new THREE.MeshBasicMaterial({color:palette.sun,transparent:true,opacity:.16}));
    halo.position.copy(sun.position); this.skyGroup.add(halo);
    const amount=Math.max(24,Math.ceil(level.finish/16));
    for(let i=0;i<amount;i++){
      const side=i%2?1:-1; const z=i*8-10; const x=side*(24+((i*13)%7)); const h=4+((i*7)%8);
      const block=new THREE.Mesh(this.shared.box,this.makeMat(palette.side,{rough:.72,metal:.04}));
      block.scale.set(3.5+(i%3),h,3.5+((i+1)%3)); block.position.set(x,h/2-2,-z); block.castShadow=true; block.receiveShadow=true; this.skyGroup.add(block);
      const cap=new THREE.Mesh(this.shared.box,this.makeMat(palette.accent,{emissive:.18,rough:.28}));
      cap.scale.set(block.scale.x,.18,block.scale.z); cap.position.set(x,h-1.94,-z); this.skyGroup.add(cap);
    }
  }
  addFinish(level,palette){
    const last=level.platforms[level.platforms.length-1], z=level.finish;
    const archMat=this.makeMat(palette.accent,{emissive:.18,rough:.24});
    for(const s of [-1,1]){
      const post=new THREE.Mesh(this.shared.box,archMat); post.scale.set(.7,4.2,.7); post.position.set(last.x+s*(last.w/2-.55),2.0,-z); post.castShadow=true; this.decals.add(post);
    }
    const top=new THREE.Mesh(this.shared.box,archMat); top.scale.set(last.w,.9,.95); top.position.set(last.x,4.1,-z); top.castShadow=true; this.decals.add(top);
    const tileGeo=this.shared.box;
    for(let i=0;i<12;i++) for(let j=0;j<2;j++){
      const m=this.makeMat((i+j)%2?0xffffff:0x1f1f25,{rough:.45});
      const t=new THREE.Mesh(tileGeo,m); t.scale.set(last.w/12,.035,.4); t.position.set(last.x-last.w/2+(i+.5)*last.w/12,.03,-(z+(j-.5)*.4)); t.receiveShadow=true; this.decals.add(t);
    }
  }
  createObstacle(o,palette){
    const root=new THREE.Group(); root.userData={o};
    const hazard=this.makeMat(palette.hazard,{emissive:.22,rough:.3});
    const accent=this.makeMat(palette.accent,{emissive:.15,rough:.28});
    const base=this.makeMat(palette.side,{rough:.56});
    if(o.kind==='spin'){
      const post=new THREE.Mesh(this.shared.post,base); post.scale.set(.36,1.1,.36); post.position.y=.55; post.castShadow=true; post.receiveShadow=true; root.add(post);
      const bar=new THREE.Mesh(this.shared.box,hazard); bar.scale.set(o.span,.42,.42); bar.position.y=.62; bar.castShadow=true; root.add(bar); root.userData.rotor=bar;
      for(const s of [-1,1]){ const orb=new THREE.Mesh(this.shared.orb,accent); orb.scale.set(.42,.42,.42); orb.position.set(s*o.span/2,.62,0); orb.castShadow=true; root.add(orb); }
    }else if(o.kind==='hurdle'){
      const leg1=new THREE.Mesh(this.shared.post,base); leg1.scale.set(.16,.85,.16); leg1.position.set(-o.span/2+.3,.42,0); leg1.castShadow=true;
      const leg2=leg1.clone(); leg2.position.x=o.span/2-.3;
      const beam=new THREE.Mesh(this.shared.box,hazard); beam.scale.set(o.span,.18,.34); beam.position.y=.82; beam.castShadow=true;
      root.add(leg1,leg2,beam);
    }else if(o.kind==='pop'){
      const pad=new THREE.Mesh(this.shared.box,base); pad.scale.set(2.9,.12,1.8); pad.position.y=.05; pad.receiveShadow=true; root.add(pad);
      const block=new THREE.Mesh(this.shared.box,hazard); block.scale.set(2.35,1.1,1.2); block.position.y=.6; block.castShadow=true; root.add(block); root.userData.block=block;
      const top=new THREE.Mesh(this.shared.box,accent); top.scale.set(2.45,.08,1.28); top.position.y=1.18; root.add(top); root.userData.blockTop=top;
    }else if(o.kind==='bumper'){
      const cyl=new THREE.Mesh(new THREE.CylinderGeometry(.95,.95,.72,18),hazard); cyl.position.y=.38; cyl.castShadow=true; root.add(cyl);
      const cap=new THREE.Mesh(this.shared.orb,accent); cap.scale.set(1.4,.35,1.4); cap.position.y=.78; root.add(cap);
    }else if(o.kind==='ball'){
      const ball=new THREE.Mesh(this.shared.orb,hazard); ball.scale.set(1.55,1.55,1.55); ball.position.y=1; ball.castShadow=true; root.add(ball); root.userData.slider=ball;
      const ring=new THREE.Mesh(this.shared.coin,accent); ring.rotation.x=Math.PI/2; ring.position.y=1; root.add(ring); root.userData.sliderRing=ring;
    }else if(o.kind==='gate'){
      const frameL=new THREE.Mesh(this.shared.post,base); frameL.scale.set(.2,2.2,.2); frameL.position.set(-o.span/2,.95,0); frameL.castShadow=true;
      const frameR=frameL.clone(); frameR.position.x=o.span/2;
      const top=new THREE.Mesh(this.shared.box,base); top.scale.set(o.span+.3,.18,.3); top.position.y=1.98;
      const gate=new THREE.Mesh(this.shared.box,hazard); gate.scale.set(1.55,1.9,.8); gate.position.y=.95; gate.castShadow=true; root.add(frameL,frameR,top,gate); root.userData.slider=gate;
    }else if(o.kind==='sweep'){
      const slider=new THREE.Mesh(this.shared.box,hazard); slider.scale.set(1.45,1.05,1.05); slider.position.y=.58; slider.castShadow=true; root.add(slider); root.userData.slider=slider;
      const cap=new THREE.Mesh(this.shared.box,accent); cap.scale.set(1.52,.16,1.1); cap.position.y=1.14; root.add(cap); root.userData.sliderCap=cap;
    }
    root.position.set(o.x,o.y,-o.z);
    this.obstacleGroup.add(root); this.obstacles.push(root);
  }
  createPlayerMesh(p){
    const skin=new THREE.Color(CR3D_SKINS[p.skin%CR3D_SKINS.length]||'#39d0ff');
    const root=new THREE.Group();
    const bodyMat=this.makeMat(skin,{rough:.28,emissive:.05});
    const darkMat=this.makeMat(skin.clone().multiplyScalar(.45),{rough:.55});
    const whiteMat=this.makeMat(0xf7fbff,{rough:.33});
    const faceMat=this.makeMat(0x1d2435,{rough:.8});
    const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,20),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.12}));
    shadow.rotation.x=-Math.PI/2; shadow.position.y=.02; root.add(shadow);
    const torso=new THREE.Mesh(this.shared.torso,bodyMat); torso.position.y=1.0; torso.castShadow=true; root.add(torso);
    const belly=new THREE.Mesh(this.shared.box,whiteMat); belly.scale.set(.46,.34,.22); belly.position.set(0,.92,.22); belly.castShadow=true; root.add(belly);
    const head=new THREE.Mesh(this.shared.head,whiteMat); head.position.set(0,1.72,.03); head.castShadow=true; root.add(head);
    const visor=new THREE.Mesh(this.shared.box,faceMat); visor.scale.set(.48,.2,.12); visor.position.set(0,1.72,.36); visor.castShadow=true; root.add(visor);
    const visorGlass=new THREE.Mesh(this.shared.box,this.makeMat(0x7ee9ff,{emissive:.3,rough:.05})); visorGlass.scale.set(.4,.12,.06); visorGlass.position.set(0,1.72,.43); root.add(visorGlass);
    const armL=new THREE.Mesh(this.shared.limb,bodyMat); const armR=armL.clone();
    armL.position.set(-.43,1.0,.02); armR.position.set(.43,1.0,.02); armL.castShadow=armR.castShadow=true;
    const legL=new THREE.Mesh(this.shared.limb,darkMat); const legR=legL.clone();
    legL.position.set(-.18,.42,0); legR.position.set(.18,.42,0); legL.castShadow=legR.castShadow=true;
    const footL=new THREE.Mesh(this.shared.foot,whiteMat); const footR=footL.clone();
    footL.position.set(-.18,.07,.05); footR.position.set(.18,.07,.05); footL.castShadow=footR.castShadow=true;
    root.add(armL,armR,legL,legR,footL,footR);
    if(p.you){
      const crown=new THREE.Mesh(this.shared.coin,this.makeMat(0xffffd0,{emissive:.42,rough:.12}));
      crown.scale.set(.7,.7,.7); crown.rotation.x=Math.PI/2; crown.position.y=2.32; root.add(crown); root.userData.crown=crown;
    }
    Object.assign(root.userData,{armL,armR,legL,legR,footL,footR,shadow,baseColor:skin});
    this.playerGroup.add(root); this.playerMeshes.set(p.id,root); return root;
  }
  updatePlayerVisual(mesh,p,time){
    const speed=Math.hypot(p.vx||0,p.vz||0); const stride=(p.ground!==false?1:0.2)*Math.min(1,speed/8)*Math.sin(time*10.5);
    mesh.position.set(p.x,p.y,-p.z);
    mesh.rotation.y=Math.PI-(p.facing||0);
    mesh.userData.armL.rotation.x=-.35+stride*1.15;
    mesh.userData.armR.rotation.x=-.35-stride*1.15;
    mesh.userData.legL.rotation.x=stride*1.2;
    mesh.userData.legR.rotation.x=-stride*1.2;
    mesh.userData.footL.position.y=Math.max(.07,.07+Math.max(0,-stride)*.05);
    mesh.userData.footR.position.y=Math.max(.07,.07+Math.max(0,stride)*.05);
    const bob=p.ground!==false?Math.abs(stride)*.045:0.07;
    mesh.position.y=p.y+bob;
    mesh.userData.shadow.visible=p.ground!==false;
    mesh.userData.shadow.scale.setScalar(p.ground!==false?1:0.75);
    mesh.userData.shadow.material.opacity=p.ground!==false?0.14:0.08;
    if(mesh.userData.crown){ mesh.userData.crown.rotation.z=time*1.6; mesh.userData.crown.position.y=2.32+Math.sin(time*3)*.05; }
  }
  build(level){
    this.clearLevel();
    const palette=cr3dPalette(level.theme); this.palette=palette;
    this.scene.background=new THREE.Color(palette.bg);
    this.scene.fog.color.setHex(palette.fog);
    this.hemi.color.setHex(palette.sun); this.hemi.groundColor.setHex(palette.side);
    this.sun.color.setHex(0xffffff);
    this.sun.intensity=this.turbo?1.7:2.5;
    this.addBackdrop(level,palette);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(140,Math.max(120,level.finish+80)),this.makeMat(palette.fog,{rough:.92}));
    ground.rotation.x=-Math.PI/2; ground.position.set(0,-10,-(level.finish/2-10)); ground.receiveShadow=true; this.decals.add(ground);
    for(const p of level.platforms) this.addPlatform(p,palette);
    this.addFinish(level,palette);
    for(const o of level.obstacles) this.createObstacle(o,palette);
  }
  updateObstacles(time){
    for(const root of this.obstacles){
      const o=root.userData.o, a=time*o.speed+o.phase;
      root.position.set(o.x,o.y,-o.z);
      if(o.kind==='spin') root.rotation.y=-a;
      else if(o.kind==='ball' || o.kind==='gate' || o.kind==='sweep'){
        const x=Math.sin(a)*o.span/2;
        root.userData.slider.position.x=x;
        if(root.userData.sliderCap) root.userData.sliderCap.position.x=x;
        if(root.userData.sliderRing){ root.userData.sliderRing.position.x=x; root.userData.sliderRing.rotation.z=a*1.4; }
      }else if(o.kind==='pop'){
        const rise=.5+.5*Math.sin(a);
        root.userData.block.scale.y=Math.max(.08,rise*1.24);
        root.userData.block.position.y=.05+root.userData.block.scale.y/2;
        root.userData.blockTop.position.y=.1+root.userData.block.scale.y;
      }
    }
  }
  worldToScreen(x,y,z){
    const v=this.tmpV.set(x,y,-z).project(this.camera);
    if(v.z<-1||v.z>1) return null;
    return [(v.x*.5+.5)*innerWidth,(-v.y*.5+.5)*innerHeight];
  }
  frame(level,room,dt,local,clock){
    if(!this.lastLevel || this.lastLevel!==level){ this.lastLevel=level; this.build(level); this.snapCamera=true; }
    this.resize();
    const active=room&&['countdown','race','results','podium'].includes(room.phase);
    const players=active?room.players:[];
    const ids=new Set();
    for(const p of players){
      ids.add(p.id);
      let q=this.smooth.get(p.id);
      const src=p.you&&local?local:p;
      if(p.you || !q || q.respawns!==src.respawns || Math.hypot((q.x||0)-src.x,(q.y||0)-src.y,(q.z||0)-src.z)>4.4){
        q={...src}; this.smooth.set(p.id,q);
      }else{
        const extra=p.you?0:Math.min(.08,clock?.age||0), f=1-Math.exp(-dt*(p.you?18:11));
        q.x=CR3D_MIX(q.x,src.x+(src.vx||0)*extra,f);
        q.y=CR3D_MIX(q.y,src.y+(src.vy||0)*extra*.22,f);
        q.z=CR3D_MIX(q.z,src.z+(src.vz||0)*extra,f);
        for(const k of ['skin','name','you','facing','vx','vy','vz','finish','ground','respawns','points','rank']) q[k]=src[k];
      }
      let mesh=this.playerMeshes.get(p.id); if(!mesh) mesh=this.createPlayerMesh(src);
      this.updatePlayerVisual(mesh,q,performance.now()/1000);
    }
    for(const id of [...this.playerMeshes.keys()]) if(!ids.has(id)){ this.playerGroup.remove(this.playerMeshes.get(id)); this.playerMeshes.delete(id); this.smooth.delete(id); }
    let me=[...this.smooth.values()].find(p=>p.you);
    if(!me && this.smooth.size) me=[...this.smooth.values()][0];
    const look=me?new THREE.Vector3(me.x,me.y+1.45,-me.z):new THREE.Vector3(0,1.2,-10);
    const dist=7.4, sideOffset=.55;
    const cam=new THREE.Vector3(
      look.x-Math.sin(this.yaw)*dist+Math.cos(this.yaw)*sideOffset,
      look.y+2.0+Math.sin(this.pitch)*4.1,
      look.z+Math.cos(this.yaw)*dist+Math.sin(this.yaw)*sideOffset
    );
    const mixF=me||this.snapCamera?1:1-Math.exp(-dt*7.5); this.snapCamera=false;
    this.camPos.lerp(cam,mixF); this.targetPos.lerp(look,mixF);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.targetPos);
    this.sun.position.set(18,28,12);
    const t=active?(clock?.time||0):performance.now()/1000;
    this.updateObstacles(t);
    this.renderer.render(this.scene,this.camera);
    this.frameAccum+=dt; this.frameCount++; if(this.frameAccum>=.5){ this.fps=Math.round(this.frameCount/this.frameAccum); this.frameAccum=0; this.frameCount=0; }
    if(this.auto && (!this.lastAdapt || performance.now()-this.lastAdapt>1500)){ this.lastAdapt=performance.now(); if(this.fps<35&&this.quality>.48){ this.quality=Math.max(.48,this.quality-.03); } else if(this.fps>55&&this.quality<.95&&!this.turbo){ this.quality=Math.min(.95,this.quality+.02); } }
    const labels=[]; for(const p of this.smooth.values()){ const xy=this.worldToScreen(p.x,p.y+2.35,p.z); labels.push({p,xy}); }
    return labels;
  }
}

