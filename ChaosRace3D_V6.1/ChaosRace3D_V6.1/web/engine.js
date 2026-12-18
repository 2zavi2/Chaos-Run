'use strict';
/* Native WebGL: no external libraries or assets. */
const SKIN_NAMES=['Nova','Volt','Coral','Frost','Mint','Blaze','Shadow','Gold','Barebot','Chrome','Phantom','Champion'];
const SKIN_COLORS=['#8c65ff','#d7fa49','#ff648b','#64ccff','#53e9a1','#ff833c','#43516e','#ffcc54','#aab8c5','#dce9ee','#ad6eff','#f9c35c'];
// Each biome has a distinct atmosphere, deck finish, frame, signal light and hazard paint.
const THEMES={
 neon:['#526b87','#536475','#233542','#6ff6f1','#e87429'],
 sky:['#8cb9d4','#788b9a','#344c61','#c3f6ff','#ec8b28'],
 ice:['#a8c9dc','#8caab7','#4b6a80','#a4f5ff','#e44637'],
 lava:['#78534a','#594c46','#362b2d','#ffae45','#ff6233'],
 candy:['#b79cb8','#8e7f91','#513d57','#ffd5ec','#ffab42'],
 space:['#172743','#3d5068','#202a42','#68f1ef','#ff8033'],
 jungle:['#89a694','#667865','#344b40','#d0f49c','#e99731'],
 metro:['#7b9ba9','#707b83','#33444f','#fce184','#ed6435'],
 desert:['#d4b28b','#a18e76','#67574a','#fff0bc','#d9502a'],
 pirate:['#85b9c9','#958473','#50473c','#ffe1a0','#f8713d'],
 factory:['#68818e','#647780','#2e454d','#56f2d2','#ff9d34'],
 cloud:['#b0d1ea','#99aebc','#5a7487','#ffffff','#f49337'],
 aurora:['#293f62','#4b687b','#28394f','#86ffda','#e9975d'],
 crystal:['#8b9bc4','#78899c','#4f5572','#a5eaff','#f18051']
};
function hazardShape(o,t){const k=o.kind,a=t*o.speed+o.phase,span=o.span;let {x,y,z}=o;if(k==='piston'){let h=.035+1.36*Math.max(0,Math.sin(a))**2;return ['box',x,y+h/2,z,span,h,.42,0]}if(k==='block')return ['box',x,y+1.22,z,span,2.44,.63,0];if(k==='roller'){let u=((t*o.speed/o.travel+o.phase)%1+1)%1;return ['sphere',x,y+.77,z+o.travel*(.5-u),1.54,1.54,1.54,0]}if(k==='hammer')return ['sphere',x+Math.sin(a)*span*.43,y+1.05+1.25*(1-Math.abs(Math.sin(a))),z,1.9,1.9,1.9,0];if(k==='crusher')return ['box',x,y+1.15+1.45*(.5+.5*Math.sin(a)),z,Math.min(span*.55,3.8),.9,1.1,0];if(k==='rush'){let u=((t*o.speed/o.travel+o.phase)%1+1)%1;return ['box',x,y+.84,z+o.travel*(.5-u),1.6,1.68,1.4,0]}if(k==='spin')return ['box',x,y+.68+.22*Math.sin(a*.5),z,span,.34,.34,a];if(k==='hurdle')return ['box',x,y+.36,z,span,.72,.28,0];if(k==='pop'){let h=.08+1.35*(.5+.5*Math.sin(a));return ['box',x,y+h/2,z,2.1,h,.95,0]}if(k==='bumper')return ['sphere',x,y+.72,z,1.44,1.44,1.44,0];if(k==='incoming'){let u=((t*o.speed/o.travel+o.phase)%1+1)%1;return ['sphere',x,y+.88+.95*Math.sin(Math.PI*u),z+o.travel*(.5-u),1.76,1.76,1.76,0]}if(k==='pendulum')return ['sphere',x+Math.sin(a)*span*.45,y+1.1+1.6*(1-Math.abs(Math.sin(a))),z,1.65,1.65,1.65,0];x+=Math.sin(a)*span/2;if(k==='ball')return ['sphere',x,y+.85,z,1.7,1.7,1.7,0];if(k==='gate')return ['box',x,y+.95,z,1.4,1.9,.55,0];return ['box',x,y+.55,z,1.25,1.1,.95,0]}
function hazardShapes(o,t){
 const k=o.kind,{x,y,z}=o,a=t*o.speed+o.phase,w=o.span;
 if(k==='cross')return [['box',x,y+.73,z,w,.36,.33,a],['box',x,y+.73,z,w,.36,.33,a+Math.PI/2]];
 if(k!=='wall'&&k!=='iris')return [hazardShape(o,t)];
 let gap=o.gap??2.45,center;
 if(k==='iris'){gap+= (.5+.5*Math.sin(a))*1.15-.30;center=Math.sin(a*.51)*(w-gap-.18)/2;}
 else center=Math.sin(a*.74)*(w-gap-.18)/2;
 const lo=center-gap/2,hi=center+gap/2;
 return [['box',x+(-w/2+lo)/2,y+1.25,z,lo+w/2,2.50,.62,0],['box',x+(hi+w/2)/2,y+1.25,z,w/2-hi,2.50,.62,0]];
}

function platformPose(q,t,variant=0,broken={}){
 if(!q.motion&&!q.fragile)return q;
 let p={...q},m=q.motion;if(m)p[m.axis]+=m.amp*Math.sin((t+variant)*m.speed+m.phase);
 let mark=broken?.[q.id];if(mark!=null){let age=t-mark;if(age>=.85&&age<4.2){p.active=false;p.y-=age<3.6?Math.min(6,(age-.85)*5):Math.max(0,6*(4.2-age)/.6)}else if(age>=0&&age<.85)p.warning=true}
 return p;
}
function courseFloors(l,t){return [...l.platforms,...(l.shortcuts||[])].map(q=>platformPose(q,t,l.variant||0,l.broken||{})).filter(q=>q.active!==false)}
const mix=(a,b,t)=>a+(b-a)*t, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function rgb(s){return [parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255]}
function mul(a,b){let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function perspective(f,a,n,far){let t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0])}
const norm=v=>{let l=Math.hypot(...v)||1;return v.map(x=>x/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function look(eye,at){let z=norm(eye.map((v,i)=>v-at[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function model(x,y,z,sx,sy,sz,a=0){let c=Math.cos(a),s=Math.sin(a);return new Float32Array([c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,-z,1])}
class NativeRaceEngine{
 constructor(canvas,forceCPU=false){this.canvas=canvas;this.fallback=false;let opts={antialias:false,alpha:false,powerPreference:'high-performance'},g=forceCPU?null:canvas.getContext('webgl2',opts),v2=!!g;g=this.gl=g||(forceCPU?null:canvas.getContext('webgl',opts));if(!g){this.mesh={cube:{},sphere:{},cyl:{},bevel:{},rock:{}};this.cam=[0,5,9];this.target=[0,1,-2];this.smooth=new Map();this.lastLevel=null;this.colorCache=new Map();this.yaw=0;this.pitch=.46;this.quality=.35;this.auto=true;this.fps=60;this.frameCount=0;this.frameTime=0;this.staticGroups={};this.dynamicGroups={};for(let k of Object.keys(this.mesh)){this.staticGroups[k]={data:[]};this.dynamicGroups[k]={data:[]}}this.groups=this.dynamicGroups;this.setTurbo(true);return;}this.inst=v2?{vertexAttribDivisorANGLE:(...a)=>g.vertexAttribDivisor(...a),drawArraysInstancedANGLE:(...a)=>g.drawArraysInstanced(...a)}:g.getExtension('ANGLE_instanced_arrays');
 let vs=`attribute vec3 p;attribute vec3 n;attribute vec3 pos;attribute vec3 scale;attribute vec4 rot;attribute vec4 paint;uniform mat4 vp;uniform mat4 lightVP;uniform mediump int pass;varying vec3 W;varying vec3 N;varying vec4 C;varying vec4 S;varying vec3 P;
 void main(){if(pass==2||pass==3){gl_Position=vec4(p.xy,0.,1.);W=vec3(p.xy,0.);N=vec3(0.,1.,0.);C=vec4(0.);S=vec4(0.);P=p;return;}
 vec3 v=p*scale;vec3 nn=n/max(scale,vec3(.001));v=vec3(v.x,rot.z*v.y-rot.w*v.z,rot.w*v.y+rot.z*v.z);nn=vec3(nn.x,rot.z*nn.y-rot.w*nn.z,rot.w*nn.y+rot.z*nn.z);W=vec3(rot.x*v.x+rot.y*v.z,v.y,-rot.y*v.x+rot.x*v.z)+pos;N=normalize(vec3(rot.x*nn.x+rot.y*nn.z,nn.y,-rot.y*nn.x+rot.x*nn.z));C=paint;S=lightVP*vec4(W,1.);P=p;gl_Position=vp*vec4(W,1.);}`;
 let fs=`precision highp float;varying vec3 W;varying vec3 N;varying vec4 C;varying vec4 S;varying vec3 P;uniform vec3 fog;uniform vec3 eye;uniform vec3 forward;uniform vec3 right;uniform vec3 up;uniform vec3 sunTint;uniform float aspect;uniform float night;uniform float weather;uniform float shadows;uniform sampler2D postTex;uniform vec2 pixelStep;uniform float speedBlur;uniform sampler2D shadowMap;uniform vec2 shadowStep;uniform mediump int pass;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 vec3 sky(vec3 d){float h=max(d.y,0.);vec3 zen=mix(fog*vec3(.36,.56,.81),fog*.24,night);vec3 horizon=mix(fog*1.12,vec3(.30,.39,.57)*.9,night);vec3 col=mix(horizon,zen,pow(h,.55));vec3 sun=normalize(vec3(-.43,.77,.47));float sd=max(dot(d,sun),0.);
 col+=sunTint*(pow(sd,24.)*.21+pow(sd,390.)*.9+smoothstep(.9980,.9994,sd)*2.1)*(1.-night*.75);
 vec2 q=d.xz/(max(.075,d.y)+.11)*1.8;
 float clouds=noise(q)*.55+noise(q*2.7+4.)*.29+noise(q*7.+8.)*.16;
 float cl=smoothstep(.55,.78,clouds)*smoothstep(.01,.19,d.y)*(1.-night*.90);
 col=mix(col,mix(horizon*.94,vec3(1.,.98,.93),smoothstep(.53,.87,clouds)*.80),cl*.76);
 vec2 stars=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*170.;
 col+=vec3(.75,.86,1.)*step(.997,hash(floor(stars)))*(1.-smoothstep(.04,.21,length(fract(stars)-.5)))*night*smoothstep(0.,.20,h);
 return mix(col,col*.53+vec3(.12,.15,.19),weather*.52);}
 float shadow(vec3 n,vec3 l){if(shadows<.5)return 1.;vec3 u=S.xyz/S.w*.5+.5;if(u.x<.006||u.x>.994||u.y<.006||u.y>.994||u.z<0.||u.z>1.)return 1.;
 float bias=.0010+.0017*(1.-max(dot(n,l),0.));float lit=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 enc=texture2D(shadowMap,u.xy+vec2(float(i),float(j))*shadowStep).rg;float depth=enc.r+enc.g/255.;lit+=step(u.z-bias,depth);}
 return mix(.28,1.,lit/9.);}
 void main(){
 if(pass==1){float depth=gl_FragCoord.z;vec2 enc=fract(depth*vec2(1.,255.));enc.x-=enc.y/255.;gl_FragColor=vec4(enc,0.,1.);return;}
 if(pass==3){vec2 uv=W.xy*.5+.5;vec3 c=texture2D(postTex,uv).rgb;vec2 radial=(uv-.5)*speedBlur*.018;vec3 streak=(texture2D(postTex,uv-radial).rgb+texture2D(postTex,uv-radial*2.).rgb)*.5;c=mix(c,streak,speedBlur*.30);vec3 bloom=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 p=texture2D(postTex,uv+vec2(float(i),float(j))*pixelStep*5.).rgb;bloom+=max(p-vec3(.72),vec3(0.));}c+=bloom*.095;gl_FragColor=vec4(clamp(c,0.,1.),1.);return;}
 if(pass==2){vec3 d=normalize(forward+right*W.x*aspect*.57735+up*W.y*.57735);gl_FragColor=vec4(sky(d),1.);return;}
 vec3 n=normalize(N),l=normalize(vec3(-.43,.77,.47)),v=normalize(eye-W),hh=normalize(l+v);float ndl=max(dot(n,l),0.),ndv=max(dot(n,v),.001),ndh=max(dot(n,hh),0.),vdh=max(dot(v,hh),0.);
 float stone=step(.62,-C.a),water=step(.91,-C.a);float metal=C.a<-.01?clamp(-C.a*2.0,.0,1.)*(1.-stone):.12;float rough=mix(mix(.47,.27,metal),.77,stone);float a2=rough*rough*rough*rough;
 float den=ndh*ndh*(a2-1.)+1.;float D=a2/(3.14159*den*den+.0001);float k=(rough+1.)*(rough+1.)/8.;
 float G=ndv/(ndv*(1.-k)+k)*ndl/(ndl*(1.-k)+k);
 vec3 base=pow(max(C.rgb,vec3(.001)),vec3(2.2));
 float micro=noise(W.xz*26.+W.y*17.);float coarse=noise(W.xz*.82+W.y*.7);
 base*=.76+.30*coarse+.13*micro;
 if(stone>.5){float detail=noise(W.xz*4.4+W.y*2.4)*.50+noise(W.xz*11.+W.y*5.8)*.32+noise(W.xz*31.+W.y*19.)*.18;float strata=.5+.5*sin(W.y*4.4+noise(W.xz*.87)*5.);base*=.53+.66*detail+.23*strata;
   if(C.a<-.81&&water<.5){float snow=smoothstep(.15,.43,P.y+max(n.y,0.)*.29+(detail-.5)*.24);base=mix(base,vec3(.69,.80,.85),snow*.82);}
 }
 if(water>.5){float waves=.5+.5*sin(W.x*2.8+W.z*3.4+noise(W.xz*.3)*5.);float ripples=noise(vec2(W.x*.5,W.z*4.5));base=mix(base,base*1.65,clamp(waves*.22+ripples*.3,0.,1.));n=normalize(n+vec3((waves-.5)*.09,0.,(ripples-.5)*.11));}
 // Directional brushed finish and tiny recessed traction marks on industrial walkways.
 if(C.a<-.035&&C.a>-.13&&n.y>.8){vec2 tile=fract(W.xz*vec2(4.,2.8));float grip=smoothstep(.34,.46,abs(tile.x-.5))*smoothstep(.26,.39,abs(tile.y-.5));base*=1.-grip*.135;float brush=noise(vec2(W.x*1.4,W.z*92.));base*=.91+.14*brush;}
 
 // Subtle surface wear, brushed metal, edge highlights.
 float edge=smoothstep(.40,.50,max(min(abs(P.x),abs(P.z)),min(abs(P.y),max(abs(P.x),abs(P.z)))));
 vec3 F0=mix(vec3(.04),base,metal),F=F0+(1.-F0)*pow(1.-vdh,5.);
 float sh=shadow(n,l);vec3 hemi=mix(vec3(.14,.20,.27),vec3(.38,.51,.66),n.y*.5+.5);
 vec3 spec=D*G*F/(4.*ndv*max(ndl,.001)+.001);
 rough=mix(rough,.21,weather*.35);vec3 col=base*hemi*(1.-metal*.20)+(base*(1.-metal)*.69+spec)*sunTint*ndl*2.7*sh*(1.-night*.30);
 col+=vec3(.21,.30,.39)*pow(max(dot(n,hh),0.),25.)*weather*.30+base*max(C.a,0.)*3.8+vec3(.12,.17,.22)*pow(1.-ndv,3.)*(.25+metal*.8)+base*edge*.10;
 col=pow(max(col/(col+.84),vec3(0.)),vec3(.4545));
 float dist=distance(eye,W),f=1.-exp(-dist*dist*(.00010+weather*.00014));vec3 air=fog;gl_FragColor=vec4(mix(col,air,min(.94,f)),1.);}
 `;
 if(!v2&&!g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT)?.precision){fs=fs.replace('precision highp float;','precision mediump float;');vs=vs.replace(/varying /g,'varying mediump ');fs=fs.replace(/varying /g,'varying mediump ');}
 if(v2){vs='#version 300 es\n'+vs.replace(/attribute /g,'in ').replace(/varying /g,'out ');fs='#version 300 es\n'+fs.replace(/varying /g,'in ').replace('precision highp float;','precision highp float;out vec4 fragColor;').replace(/gl_FragColor/g,'fragColor').replace(/texture2D/g,'texture');}
 function shader(type,src){let s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s}let prog=this.prog=g.createProgram();g.attachShader(prog,shader(g.VERTEX_SHADER,vs));g.attachShader(prog,shader(g.FRAGMENT_SHADER,fs));g.linkProgram(prog);if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog));g.useProgram(prog);this.u={};for(let k of ['vp','lightVP','fog','eye','forward','right','up','sunTint','aspect','night','weather','shadows','shadowMap','shadowStep','postTex','pixelStep','speedBlur','pass'])this.u[k]=g.getUniformLocation(prog,k);this.attr={};for(let k of ['p','n','pos','scale','rot','paint'])this.attr[k]=g.getAttribLocation(prog,k);g.enableVertexAttribArray(this.attr.p);g.enableVertexAttribArray(this.attr.n);g.enable(g.DEPTH_TEST);this.mesh={cube:this.cube(),sphere:this.sphere(24,16),cyl:this.cylinder(24),bevel:this.beveled(),rock:this.rock()};this.meshLow={cube:this.mesh.cube,sphere:this.sphere(12,8),cyl:this.cylinder(12),bevel:this.mesh.cube,rock:this.rock(6,14)};this.cam=[0,5,9];this.target=[0,1,-2];this.smooth=new Map();this.lastLevel=null;this.colorCache=new Map();this.yaw=0;this.pitch=.46;this.quality=.78;this.auto=true;this.fps=60;this.frameCount=0;this.frameTime=0;this.staticGroups={};this.dynamicGroups={};for(let k of Object.keys(this.mesh)){this.staticGroups[k]={data:[],buf:g.createBuffer(),count:0};this.dynamicGroups[k]={data:[],buf:g.createBuffer(),count:0}}this.groups=this.dynamicGroups;this.calls=0;this.initLighting();}
 buffer(arr){let g=this.gl,b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array(arr),g.STATIC_DRAW);return {b,count:arr.length/6}}
 cube(){let a=[];for(let [n,u,v] of [[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]]){for(let [s,t] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])a.push(...n.map((x,i)=>(x+s*u[i]+t*v[i])*.5),...n)}return this.buffer(a)}
 beveled(){let a=[],r=.13,inner=.5-r;
 for(let [n,u,v] of [[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]]){
 let steps=[-.5,-.455,-.37,.37,.455,.5];
 const point=(i,j)=>{let q=n.map((x,k)=>x*.5+steps[i]*u[k]+steps[j]*v[k]),c=q.map(x=>clamp(x,-inner,inner)),nn=norm(q.map((x,k)=>x-c[k]));return [...c.map((x,k)=>x+nn[k]*r),...nn];};
 for(let i=0;i<5;i++)for(let j=0;j<5;j++)a.push(...point(i,j),...point(i+1,j),...point(i+1,j+1),...point(i,j),...point(i+1,j+1),...point(i,j+1));}
 return this.buffer(a)}
 rock(rings=12,sides=32){let a=[];
  // Irregular mountain volume, cut from continuous ridged contours rather than low-poly cones.
  const point=(j,i)=>{let h=j/rings,ang=i/sides*Math.PI*2;
    let r=.47*Math.pow(Math.max(.004,1-h),.72)*(.83+.12*Math.sin(ang*3+1.5*h)+.10*Math.cos(ang*7-h*3)+.075*Math.sin(ang*13+h*8));
    let ridge=(Math.sin(ang*5+h*8)+Math.sin(ang*11-h*13))*.018*(Math.sin(h*Math.PI));
    return [Math.cos(ang)*r+.10*h*h,h-.5+ridge,Math.sin(ang)*r-.08*h*h];};
  const vertex=(j,i)=>{let p=point(j,i),u=point(j,i+1).map((x,k)=>x-point(j,i-1)[k]),v=point(Math.min(rings,j+1),i).map((x,k)=>x-point(Math.max(0,j-1),i)[k]);let n=norm(cross(v,u));return [...p,...n];};
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++)a.push(...vertex(j,i),...vertex(j+1,i),...vertex(j,i+1),...vertex(j,i+1),...vertex(j+1,i),...vertex(j+1,i+1));
  return this.buffer(a)}
 initLighting(){let g=this.gl;this.shadowSize=1024;this.shadowTexture=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.shadowTexture);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,this.shadowSize,this.shadowSize,0,g.RGBA,g.UNSIGNED_BYTE,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);this.shadowFB=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.shadowFB);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.shadowTexture,0);let r=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,r);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,this.shadowSize,this.shadowSize);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,r);this.shadowOK=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;g.bindFramebuffer(g.FRAMEBUFFER,null);
 this.dummy=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.dummy);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([255,0,0,255]));g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
 this.postFB=g.createFramebuffer();this.postColor=g.createTexture();this.postDepth=g.createRenderbuffer();this.postW=0;this.postH=0;this.skyQuad=this.buffer([-1,-1,0,0,0,1, 1,-1,0,0,0,1, 1,1,0,0,0,1, -1,-1,0,0,0,1, 1,1,0,0,0,1, -1,1,0,0,0,1]);}
 postTarget(w,h){let g=this.gl;if(this.postW===w&&this.postH===h)return this.postOK;
 this.postW=w;this.postH=h;g.bindTexture(g.TEXTURE_2D,this.postColor);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 g.bindFramebuffer(g.FRAMEBUFFER,this.postFB);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.postColor,0);g.bindRenderbuffer(g.RENDERBUFFER,this.postDepth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,this.postDepth);
 this.postOK=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;g.bindFramebuffer(g.FRAMEBUFFER,null);return this.postOK;}
 fullscreen(pass){let g=this.gl,u=this.u;g.uniform1i(u.pass,pass);g.disable(g.DEPTH_TEST);for(let k of ['pos','scale','rot','paint'])g.disableVertexAttribArray(this.attr[k]);g.bindBuffer(g.ARRAY_BUFFER,this.skyQuad.b);g.vertexAttribPointer(this.attr.p,3,g.FLOAT,false,24,0);g.vertexAttribPointer(this.attr.n,3,g.FLOAT,false,24,12);g.drawArrays(g.TRIANGLES,0,6);g.enable(g.DEPTH_TEST);}
 renderWorld(w,h,fc,theme,weather='clear',variant=0){const g=this.gl,u=this.u,ex=this.inst;g.useProgram(this.prog);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.dummy);g.uniform1i(u.postTex,1);g.activeTexture(g.TEXTURE0);g.uniform1i(u.shadowMap,0);g.uniform3fv(u.fog,fc);g.uniform3fv(u.eye,this.cam);g.uniform1f(u.aspect,w/h);
 let forward=norm(this.target.map((x,i)=>x-this.cam[i])),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
 g.uniform3fv(u.forward,forward);g.uniform3fv(u.right,right);g.uniform3fv(u.up,up);
 let night=['space','aurora'].includes(theme)?1:variant>9?.75:0,wet=['rain','storm','snow'].includes(weather)?weather==='storm'?1:.63:0;g.uniform1f(u.night,night);g.uniform1f(u.weather,wet);let tint=theme==='ice'||theme==='space'?[.86,1.0,1.18]:theme==='lava'||theme==='desert'||variant>6?[1.32,.88,.65]:[1.18,1.05,.92];g.uniform3fv(u.sunTint,tint.map(x=>x*(1-wet*.30)));
 let center=[this.cam[0],this.target[1],this.cam[2]-16],light=[center[0]-22,center[1]+39,center[2]+24],radius=33,near=1,far=115;
 let ortho=new Float32Array([1/radius,0,0,0, 0,1/radius,0,0, 0,0,-2/(far-near),0, 0,0,-(far+near)/(far-near),1]),lv=mul(ortho,look(light,center));
 g.uniformMatrix4fv(u.lightVP,false,lv);let shadows=this.shadowOK&&this.quality>=(this.mobile?.82:.68)&&!!ex;
 if(shadows){g.bindFramebuffer(g.FRAMEBUFFER,this.shadowFB);g.bindTexture(g.TEXTURE_2D,this.dummy);g.viewport(0,0,this.shadowSize,this.shadowSize);g.clearColor(1,0,0,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.uniform1i(u.pass,1);g.uniform1f(u.shadows,0);g.uniformMatrix4fv(u.vp,false,lv);this.flush(this.staticGroups,this.staticDirty);this.staticDirty=false;this.flush(this.dynamicGroups,true);}
 let post=this.fxEnabled&&this.quality>=(this.mobile?.82:.70)&&this.postTarget(w,h);g.bindFramebuffer(g.FRAMEBUFFER,post?this.postFB:null);g.viewport(0,0,w,h);g.clearColor(...fc,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
 g.bindTexture(g.TEXTURE_2D,shadows?this.shadowTexture:this.dummy);g.uniform1f(u.shadows,shadows?1:0);g.uniform2f(u.shadowStep,1/this.shadowSize,1/this.shadowSize);
 // Atmospheric sky drawn behind the geometry.
 g.uniform1i(u.pass,2);g.disable(g.DEPTH_TEST);for(let k of ['pos','scale','rot','paint'])g.disableVertexAttribArray(this.attr[k]);g.bindBuffer(g.ARRAY_BUFFER,this.skyQuad.b);g.vertexAttribPointer(this.attr.p,3,g.FLOAT,false,24,0);g.vertexAttribPointer(this.attr.n,3,g.FLOAT,false,24,12);g.drawArrays(g.TRIANGLES,0,6);g.enable(g.DEPTH_TEST);
 g.uniform1i(u.pass,0);g.uniformMatrix4fv(u.vp,false,this.vp);this.flush(this.staticGroups,this.staticDirty);this.staticDirty=false;this.flush(this.dynamicGroups,!shadows);
 if(post){g.bindFramebuffer(g.FRAMEBUFFER,null);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.postColor);g.uniform2f(u.pixelStep,1/w,1/h);g.uniform1f(u.speedBlur,clamp(this.speedBlur||0,0,1));this.fullscreen(3);g.bindTexture(g.TEXTURE_2D,this.dummy);g.activeTexture(g.TEXTURE0);}
 }
 sphere(cols,rows){let a=[];function v(i,j){let t=i/rows*Math.PI,p=j/cols*Math.PI*2,n=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)];return [...n.map(v=>v*.5),...n]}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++)a.push(...v(i,j),...v(i+1,j),...v(i+1,j+1),...v(i,j),...v(i+1,j+1),...v(i,j+1));return this.buffer(a)}
 cylinder(k){let a=[];const v=(i,y)=>{let t=i/k*Math.PI*2,c=Math.cos(t),s=Math.sin(t);return [c*.5,y,s*.5,c,0,s]};for(let i=0;i<k;i++){a.push(...v(i,-.5),...v(i+1,-.5),...v(i+1,.5),...v(i,-.5),...v(i+1,.5),...v(i,.5));for(let y of [-.5,.5]){a.push(0,y,0,0,y*2,0,...v(i,y).slice(0,3),0,y*2,0,...v(i+1,y).slice(0,3),0,y*2,0)}}return this.buffer(a)}
 draw(type,x,y,z,sx,sy,sz,col,a=0,glow=0,pitch=0){if(!this.colorCache.has(col))this.colorCache.set(col,rgb(col));this.groups[type].data.push(x,y,-z,sx,sy,sz,Math.cos(a),Math.sin(a),Math.cos(pitch),Math.sin(pitch),...this.colorCache.get(col),glow)}
 flush(groups,upload){let g=this.gl,ex=this.inst;for(let [type,group] of Object.entries(groups)){let m=(this.quality<.63&&this.meshLow?this.meshLow:this.mesh)[type];if(upload){group.count=group.data.length/14;if(ex&&group.count){g.bindBuffer(g.ARRAY_BUFFER,group.buf);g.bufferData(g.ARRAY_BUFFER,new Float32Array(group.data),groups===this.staticGroups?g.STATIC_DRAW:g.STREAM_DRAW)}}if(!group.count)continue;let begin=0,end=group.count;if(groups===this.staticGroups){let z=this.cam[2],view=this.quality<.53?55:this.quality<.72?75:95;while(begin<end&&group.data[begin*14+2]<z-view)begin++;while(end>begin&&group.data[(end-1)*14+2]>z+42)end--;if(begin===end)continue}g.bindBuffer(g.ARRAY_BUFFER,m.b);g.vertexAttribPointer(this.attr.p,3,g.FLOAT,false,24,0);g.vertexAttribPointer(this.attr.n,3,g.FLOAT,false,24,12);if(ex){g.bindBuffer(g.ARRAY_BUFFER,group.buf);for(let [k,n,off] of [['pos',3,0],['scale',3,12],['rot',4,24],['paint',4,40]]){let a=this.attr[k];g.enableVertexAttribArray(a);g.vertexAttribPointer(a,n,g.FLOAT,false,56,begin*56+off);ex.vertexAttribDivisorANGLE(a,1)}ex.drawArraysInstancedANGLE(g.TRIANGLES,0,m.count,end-begin);this.calls++}else{for(let k of ['pos','scale','rot','paint'])g.disableVertexAttribArray(this.attr[k]);let d=group.data;for(let i=begin*14;i<end*14;i+=14){g.vertexAttrib3f(this.attr.pos,d[i],d[i+1],d[i+2]);g.vertexAttrib3f(this.attr.scale,d[i+3],d[i+4],d[i+5]);g.vertexAttrib4f(this.attr.rot,d[i+6],d[i+7],d[i+8],d[i+9]);g.vertexAttrib4f(this.attr.paint,d[i+10],d[i+11],d[i+12],d[i+13]);g.drawArrays(g.TRIANGLES,0,m.count);this.calls++}}}}
 box(...a){this.draw('cube',...a)} ball(...a){this.draw('sphere',...a)} cyl(...a){this.draw('cyl',...a)}
 project(x,y,z){let a=this.vp,v=[x,y,-z,1],p=[0,1,2,3].map(r=>a[r]*v[0]+a[4+r]*v[1]+a[8+r]*v[2]+a[12+r]);if(p[3]<=0||Math.abs(p[0]/p[3])>1.1||Math.abs(p[1]/p[3])>1.1)return null;return [(p[0]/p[3]*.5+.5)*innerWidth,(-p[1]/p[3]*.5+.5)*innerHeight]}
 character(p,t){
 if(p.ghost){let a=p.facing||0,x=p.x,y=p.y,z=p.z;this.ball(x,y+.045,z,.76,.045,.76,'#80e7ff',0,.75);this.draw('sphere',x,y+1.30,z,.38,.41,.38,'#a5eaff',0,.8);this.draw('bevel',x,y+.87,z,.42,.55,.26,'#65c7e9',-a,.45);for(let k of [-1,1]){this.draw('sphere',x+k*.13,y+.35,z,.12,.55,.14,'#5eabc9',-a,.35);this.draw('sphere',x+k*.25,y+.87,z,.11,.44,.12,'#8bdffc',-a,.6);}return}
 const down=clamp(p.hit||0,0,1),age=1-down,a=down>0?((p.hitdir||0)+Math.atan2(Math.sin((p.facing||0)-(p.hitdir||0)),Math.cos((p.facing||0)-(p.hitdir||0)))*clamp((age-.83)/.17,0,1)):(p.facing||0),x=p.x,y=p.y,z=p.z,c=p.ghost?'#aaf4ff':SKIN_COLORS[p.skin]||SKIN_COLORS[0],robot=p.skin===8;
 const dark=robot?'#8a9ba8':'#303846',black='#10151c',metal=robot?'#dceaf2':'#bacbd3';
 const walk=down?0:Math.min(1,Math.hypot(p.vx||0,p.vz||0)/9),step=Math.sin(t*(8+5*walk)+p.x*.15)*walk;
 // A pose contains hip, chest, head, knee, ankle, elbow, hand (height/forward).
 // Contact-aware keyframes: fall back, land, tuck feet, push off the deck, straighten.
 const upright=[.77,0,1.20,0,1.48,0,.43,0,.12,.02,.95,0,.73,.02];
 const poses=[[0,upright],[.19,[.49,-.13,.77,-.48,.93,-.75,.39,.35,.15,.58,.76,-.22,.65,.0]],[.35,[.26,0,.29,-.43,.31,-.72,.35,.36,.13,.61,.20,-.35,.14,-.12]],[.48,[.27,0,.34,-.40,.43,-.65,.44,.28,.13,.49,.21,-.37,.13,-.24]],[.66,[.37,.02,.65,.26,.88,.36,.39,.26,.12,.07,.45,.45,.12,.41]],[.83,[.58,0,.98,.17,1.24,.22,.46,.21,.12,.03,.68,.26,.45,.32]],[1,upright]];
 let pose=upright;
 if(down){let j=1;while(j<poses.length-1&&age>poses[j][0])j++;let [t0,v0]=poses[j-1],[t1,v1]=poses[j],u=clamp((age-t0)/(t1-t0),0,1);u=u*u*(3-2*u);pose=v0.map((v,k)=>mix(v,v1[k],u));}
 let [hy,hz,cy,cz,ey,ez,ky,kz,ay,az,ly,lz,wy,wz]=pose;
 if(!down){let bob=Math.abs(step)*.035;hy+=bob;cy+=bob;ey+=bob;cz+=walk*.09;ez+=walk*.13;if(p.dash>0){hy=.39;cy=.48;ey=.56;hz=-.16;cz=.25;ez=.61;ky=.26;kz=-.35;ay=.14;az=-.62;ly=.40;lz=.45;wy=.45;wz=.85;}else if(p.ground===false){ky+=.12;ay+=.11;kz+=.18;az-=.05;ly+=.10;wy+=.20;}else if(p.finish!=null){let wave=Math.sin(t*5);if(p.emote===1){ly=1.43;wy=1.7;wz=.09;}else if(p.emote===2){ly=1.12+wave*.22;wy=1.28+wave*.31;hy+=Math.abs(wave)*.06;}else if(p.emote===3){ly=1.30;wy=1.55;wz=.16;}else{ly=1.20;wy=1.48+wave*.08;}}}
 const parts=[];let minY=Infinity;
 const add=(kind,u,h,v,sx,sy,sz,col,glow=0,pitch=0)=>{let bound=kind==='sphere'?Math.hypot(sy*Math.cos(pitch),sz*Math.sin(pitch))/2:(Math.abs(sy*Math.cos(pitch))+Math.abs(sz*Math.sin(pitch)))/2;minY=Math.min(minY,h-bound);parts.push([kind,u,h,v,sx,sy,sz,col,glow,pitch]);};
 const limb=(u,h1,z1,h2,z2,width,depth,col)=>{const dh=h2-h1,dz=z2-z1;add('sphere',u,(h1+h2)/2,(z1+z2)/2,width,Math.hypot(dh,dz)+width*.52,depth,col,0,Math.atan2(-dz,dh));};
 const torsoAngle=Math.atan2(-(cz-hz),cy-hy),headAngle=Math.atan2(-(ez-cz),ey-cy);
 add(robot?'bevel':'sphere',0,hy,hz,robot?.30:.47,.29,robot?.25:.34,dark,robot?-.35:0,torsoAngle);limb(0,hy,hz,cy,cz,robot?.19:.57,robot?.21:.42,dark);
 const front=(kind,u,h,v,offset,sx,sy,sz,col,glow,pitch)=>add(kind,u,h+Math.sin(pitch)*offset,v+Math.cos(pitch)*offset,sx,sy,sz,col,glow,pitch);
 if(!robot)front('sphere',0,(hy+cy)/2+.05,(hz+cz)/2,.16,.50,.40,.23,c,0,torsoAngle);else{for(let k of [-1,1]){front('bevel',k*.14,(hy+cy)/2+.07,(hz+cz)/2,.05,.11,.39,.17,metal,-.42,torsoAngle);front('bevel',k*.14,(hy+cy)/2+.07,(hz+cz)/2,.15,.035,.23,.024,'#62eaff',.55,torsoAngle)}front('cyl',0,(hy+cy)/2+.07,(hz+cz)/2,.1,.13,.20,.14,'#41caff',.65,torsoAngle);}
 front('sphere',0,(hy+cy)/2,(hz+cz)/2,-.20,.36,.39,.17,black,0,torsoAngle);
 front('cube',0,(hy+cy)/2,(hz+cz)/2,-.29,.19,.19,.035,metal,0,torsoAngle);
 add(robot?'bevel':'sphere',0,ey,ez,.43,.48,.45,c,-.25,headAngle);front('sphere',0,ey+.015,ez,.136,.395,.265,.255,'#152d41',-.46,headAngle);front('sphere',0,ey+.055,ez,.260,.29,.045,.026,'#b3edff',.24,headAngle);
 front('sphere',0,ey-.13,ez,.11,.34,.12,.27,dark,-.1,headAngle);
 for(let k of [-1,1]){add('sphere',k*.197,ey,ez,.075,.19,.16,black,-.24,headAngle);add('sphere',k*.224,ey+.02,ez,.025,.085,.09,c,.16,headAngle);}
 if(!robot)front('bevel',0,hy+.08,hz,-.22,.39,.26,.18,'#252e3c',-.28,torsoAngle);
 for(let k of [-1,1]){front('bevel',k*.115,(hy+cy)/2+.02,(hz+cz)/2,-.25,.075,.22,.11,metal,-.3,torsoAngle);front('bevel',k*.115,(hy+cy)/2+.02,(hz+cz)/2,-.32,.027,.15,.02,c,.40,torsoAngle);}front('bevel',0,hy+.10,hz,-.318,.22,.036,.023,c,.25,torsoAngle);
 front('bevel',0,(hy+cy)/2+.12,(hz+cz)/2,-.25,.25,.12,.04,'#c7dce5',-.15,torsoAngle);
 
 for(let k of [-1,1]){let swing=k*step*.29,legSwing=down?0:swing,armSwing=down?0:-swing,lift=down?0:Math.max(0,legSwing)*.39;
   add('sphere',k*.30,cy,cz,.22,.22,.23,c,-.18);limb(k*.32,cy,cz,ly,lz+armSwing,robot?.085:.16,robot?.085:.17,dark);if(robot)add('sphere',k*.32,ly,lz+armSwing,.125,.125,.125,'#394957',-.32);limb(k*.32,ly,lz+armSwing,wy,wz+armSwing*1.35,robot?.10:.155,robot?.10:.16,c);add('sphere',k*.32,wy,wz+armSwing*1.35,.16,.17,.17,metal);
   limb(k*.14,hy,hz,ky+lift,kz+legSwing,robot?.13:.22,robot?.13:.22,dark);add('sphere',k*.14,ky+lift,kz+legSwing,.21,.19,.22,c);limb(k*.14,ky+lift,kz+legSwing,ay+lift,az+legSwing*1.4,robot?.11:.18,robot?.12:.19,dark);if(robot){add('sphere',k*.14,ky+lift,kz+legSwing,.145,.145,.145,'#4e6372',-.38);}add('bevel',k*.14,ay+lift,az+legSwing*1.4+.065,.24,.20,.37,black,-.1,down?torsoAngle*.20:0);add('sphere',k*.14,ay+lift+.045,az+legSwing*1.4+.13,.20,.11,.21,metal);
 }
 const shift=-minY+.008;
 if(p.ground!==false&&(this.turbo||this.quality<(this.mobile?.82:.68)))this.ball(x,y+.005,z,down?1.18:.78,.006,down?1.22:.73,'#303943');
 for(let [kind,u,h,v,sx,sy,sz,col,glow,pitch] of parts)this.draw(kind,x+Math.cos(a)*u+Math.sin(a)*v,y+h+shift,z-Math.sin(a)*u+Math.cos(a)*v,sx,sy,sz,col,-a,glow,pitch);
 if(p.you&&!down&&!this.faceActive)this.ball(x,y+ey+shift+.37,z,.11,.10,.11,'#e5f7ff',0,.35);if(p.ghost){this.ball(x,y+.025,z,.79,.035,.79,'#75deff',0,.85);}
 }

 build(level){
 const [sky,top,side,accent,hazard]=THEMES[level.theme]||THEMES.neon,theme=level.theme;
 const steel='#788b96',frame='#202d37',panel='#343f47',black='#15212a',yellow='#f3b84b';
 this.groups=this.staticGroups;for(let g of Object.values(this.groups))g.data=[];
 const beam=(x,y,z,sx,sy,sz,col,a=0,glow=-.22)=>this.box(x,y,z,sx,sy,sz,col,a,glow);
 const rounded=(x,y,z,sx,sy,sz,col,a=0,glow=-.15)=>this.draw('bevel',x,y,z,sx,sy,sz,col,a,glow);
 const stripe=(x,y,z,w,d,col)=>this.box(x,y,z,w,.016,d,col,0,.03);
 for(let [i,p] of level.platforms.entries()){
 if(p.motion||p.fragile)continue;
 const {x,y,z,w,d}=p;
 // Seamless walkable top at y; deliberate bevels are below the collision floor.
 rounded(x,y-.60,z,w,.99,d,side,0,-.22);
 beam(x,y-.135,z,w,.20,d,steel);
 this.box(x,y-.035,z,w,.07,d,top,0,-.06);
 for(let k of [-1,1]){
    beam(x+k*(w/2-.055),y-.10,z,.10,.18,d-.08,frame);
    beam(x+k*(w/2-.22),y-.37,z,.19,.15,d-.20,steel);
    beam(x+k*(w/2-.32),y-.66,z,.20,.20,d-.28,black);
    stripe(x+k*(w/2-.14),y+.009,z,.105,d-.16,accent);
    beam(x+k*(w/2-.16),y-.51,z,.04,.055,d-.70,accent,0,.65);
 }
 for(let z0=z-d/2+1.15;z0<z+d/2-.55;z0+=2.35){
   stripe(x,y+.008,z0,w-.42,.026,'#47515b');
   for(let k of [-1,1]){
     beam(x+k*(w/2-.23),y-.52,z0,.29,.48,.14,steel);
     beam(x+k*(w/2-.48),y-.98,z0,.38,.42,.25,frame);
     this.box(x+k*(w/2-.37),y+.009,z0,.09,.018,.17,'#b3c2c8',0,-.25);
   }
 }
 // Recessed undercarriage ribs, cleats and laser-edge landing markings.
 for(let k of [-1,1]){
   const zz=z+k*(d/2-.13);
   beam(x,y-.19,zz,w,.24,.13,frame);
   beam(x,y-.55,zz,w-.3,.14,.12,steel);
   for(let a=-w/2+.24;a<w/2-.1;a+=.53)
      stripe(x+a,y+.011,zz-k*.12,.28,.19,(Math.round((a+w/2)/.53)%2)?yellow:black);
 }
 if(i>0&&i<level.platforms.length-1){
   // Center inlaid arrows, far from collision geometry.
   let zz=z-d/2+.68;
   for(let k of [-1,1]){
      this.box(x+k*.19,y+.013,zz,.07,.02,.56,accent,k*.62,.18);
   }
 }
 if(p.cp>0){
    let zz=z-d/2+1.2;
    stripe(x,y+.018,zz,w-.35,.11,'#70f2cb');
    for(let k of [-1,1]){
       rounded(x+k*(w/2-.17),y+.29,zz,.25,.58,.32,frame);
       rounded(x+k*(w/2-.17),y+.58,zz,.23,.12,.28,'#a5fff0',0,.55);
    }
 }
 // Structural underside: no above-deck geometry that could imply an invisible collision.
 if(i%2===0||p.cp>0){
   beam(x,y-1.10,z,w*.76,.31,Math.min(d*.7,6),frame);
   for(let k of [-1,1]){beam(x+k*w*.26,y-3.1,z,.38,3.8,.44,side);beam(x+k*w*.26,y-1.34,z,.50,.23,Math.min(4,d*.6),steel);}
   beam(x,y-4.8,z,w*.66,.24,.54,frame);
 }
 }
 const first=level.platforms[0],last=level.platforms.at(-1),fz=level.finish;
 const arch=(p,z,col,finish)=>{
   for(let k of [-1,1]){let x=p.x+k*(p.w/2-.34);rounded(x,p.y+(finish?2.63:2.25),z,.58,finish?5.26:4.50,.72,frame);beam(x,p.y+(finish?2.63:2.2),z-.38,.14,finish?4.8:4.03,.06,col,0,.78);beam(x,p.y+(finish?2.63:2.2),z+.38,.14,finish?4.8:4.03,.06,col,0,.78);rounded(x,p.y+.32,z,.88,.64,.85,side);}
   if(finish){rounded(p.x,p.y+5.25,z,p.w,.66,.72,frame);beam(p.x,p.y+5.27,z-.38,p.w-.6,.095,.07,col,0,.78);beam(p.x,p.y+5.27,z+.38,p.w-.6,.095,.07,col,0,.78);for(let k=-1;k<=1;k++){beam(p.x+k*.8,p.y+5.62,z,.46,.12,.32,col,0,.25);}}
   if(finish){for(let i=0;i<20;i++)for(let j=0;j<2;j++)stripe(p.x-p.w/2+(i+.5)*p.w/20,p.y+.018,z+(j-.5)*.49,p.w/20-.008,.47,(i+j)%2?'#f2f5ef':'#111c28');}
 };
 arch(first,first.z-3.9,accent,false);arch(last,fz,'#7effc0',true);
 // Mechanical housings for dynamic traps, all kept out of the running space.
 for(let o of level.obstacles){let {x,y,z,span:w,kind:k}=o;
   if(['spin','cross'].includes(k)){this.cyl(x,y+.075,z,1.04,.15,1.04,frame,0,-.45);this.cyl(x,y+.18,z,.54,.36,.54,steel,0,-.43);}
   if(['wall','iris','piston'].includes(k)){stripe(x,y+.012,z,w,.80,'#3b4347');for(let i=0;i<Math.floor(w/.42);i++)stripe(x-w/2+.21+i*.42,y+.020,z-.31,.19,.15,yellow);
     if(k!=='piston'){for(let b of [-1,1]){beam(x+b*(w/2-.1),y+2.68,z,.19,.24,.85,frame);beam(x+b*(w/2-.1),y+2.84,z,.14,.085,.60,accent,0,.60);}beam(x,y+2.7,z,w,.15,.25,steel);}
   }
   if(k==='hammer'){for(let a of [-1,1])beam(x+a*(w/2+.14),y+2.17,z,.18,4.34,.19,side);beam(x,y+4.28,z,w+.45,.26,.25,steel);}
   if(k==='roller'){for(let a of [-1,1])stripe(x+a*.8,y+.012,z,.055,o.travel,'#dd9b43');}
 }
 // Authentic environment silhouettes: several distance bands of landscape
 // or architecture, with no external CDN or texture downloads.
 let seed=0;for(let c of theme)seed=(seed*31+c.charCodeAt(0))>>>0;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const urban=['neon','metro','factory','sky','space'].includes(theme);
 const cold=['ice','cloud','aurora','crystal'].includes(theme);
 const rockColor=theme==='lava'?'#50372f':theme==='desert'?'#a17a55':cold?'#708d9f':'#657c75';
 const rockLight=theme==='lava'?'#91614f':theme==='desert'?'#d7ad78':cold?'#c3d5de':'#8fa398';
 for(let i=-1;i<Math.ceil(level.finish/13)+2;i++){
    let zz=i*13+3;
    // A lower deck of cloud/water/rock is tiled so it never pops when culled.
    this.box(0,-14,zz,112,.25,13.04,theme==='lava'?'#ad4927':theme==='pirate'?'#3f7e90':theme==='space'?'#192740':cold?'#7594a5':'#547d85',0,-.93);
    for(let k of [-1,1]){
       let xx=k*(18+rnd()*14),h=10+rnd()*24,ww=5+rnd()*10;
       if(urban){
         const dep=7+rnd()*6,baseY=-13,roof=baseY+h,glass=theme==='neon'?'#3e6173':theme==='space'?'#384d67':'#56798c';
         // Rectangular apartment/factory cores, glazed facade cladding and thin vertical mullions.
         beam(xx,baseY+h/2,zz,ww,h,dep,'#35434e',0,-.17);
         beam(xx,roof+.12,zz,ww+.12,.24,dep+.12,steel);
         beam(xx,roof+.36,zz,ww*.81,.38,dep*.77,side);
         const floors=Math.max(2,Math.floor(h/2.5)),fh=h/floors;
         for(let j=0;j<floors;j++){
            let yy=baseY+(j+.53)*fh;
            // Each floor is glazed toward track and camera. Individual mullions
            // and horizontal bands prevent flat toy-like blocks.
            beam(xx-k*(ww/2+.045),yy,zz,.038,fh*.67,dep*.94,glass,0,-.38);
            beam(xx,yy,zz-dep/2-.045,ww*.94,fh*.67,.038,glass,0,-.38);
            beam(xx,yy,zz+dep/2+.045,ww*.94,fh*.67,.038,glass,0,-.38);
            for(let f of [-1,0,1]){
              beam(xx-k*(ww/2+.078),yy,zz+f*dep*.27,.055,fh*.75,.065,steel);
              beam(xx+f*ww*.27,yy,zz-dep/2-.078,.064,fh*.75,.055,steel);
            }
            if(j%3===0){beam(xx-k*(ww/2+.081),yy,zz+dep*.18,.05,fh*.36,dep*.12,'#e1ba7f',0,.22);}
         }
         beam(xx,roof-.18,zz,ww+.22,.10,dep+.22,accent,0,.53);
         if(i%2===0){beam(xx,roof+1.25,zz,.15,2.4,.15,steel);this.ball(xx,roof+2.55,zz,.20,.20,.20,accent,0,.72);}
       }else{
         this.draw('rock',xx,-10+h*.36,zz,ww*1.6,h*.82,14+ww*.4,rockColor,rnd()*6.28,cold?-.86:-.73);
         this.draw('rock',xx+k*3,-10+h*.68,zz+1,ww*.86,h*.45,8,rockLight,rnd()*6.28,cold?-.86:-.73);
         if(theme==='jungle'){for(let j=0;j<3;j++){let tx=xx-k*(j*1.6),tz=zz+j*2;this.cyl(tx,-2,tz,.26,7,.28,'#55483b');this.ball(tx,2.1,tz,3.3,3.8,3.3,'#4e7254');this.ball(tx+.9,3,tz-.4,2.6,2.4,2.5,'#718f65');}}
       }
       let bx=k*(39+rnd()*10),bh=18+rnd()*27;
       this.draw('rock',bx,-13+bh*.3,zz+3,19+rnd()*8,bh,25,rockColor,rnd()*6.28,cold?-.86:-.73);
    }
 }
 // Distinct biome landmarks and distant silhouettes.
 if(theme==='space'){this.ball(-48,37,44,31,31,31,'#5874ab',0,.06);this.ball(46,27,83,12,12,12,'#b3b4c8',0,.04);for(let i=0;i<5;i++){this.box(35,-2+i*4,25+i*21,8,.35,22,'#476b8d',0,-.34);}}
 if(theme==='lava'){for(let i=0;i<11;i++){let x=i%2?27:-29,z=12+i*14;this.draw('rock',x,-8,z,14,20,17,'#513023',0,-.73);this.box(x,-12,z,6,.35,13,'#ff7b32',0,.8);}}
 if(theme==='pirate'){for(let i=0;i<3;i++){let x=i%2?-23:23,z=34+i*44;this.draw('bevel',x,-9,z,5,3,14,'#5e493a',0,-.13);this.box(x,-2,z,.24,13,.24,'#866849');this.box(x,0,z,5,4,.09,'#e1d6b7');}}
 if(theme==='factory'){for(let i=0;i<5;i++){let x=i%2?18:-20,z=24+i*28;this.cyl(x,-3,z,3,19,3,'#566778',0,-.35);this.cyl(x,6.45,z,3.8,1.2,3.8,'#889aa4',0,-.34);}}
 if(theme==='crystal'){for(let i=0;i<13;i++)this.draw('rock',i%2?18:-18,-6,9+i*12,4,13,4,'#7aa8d8',i*.43,-.44);}
 for(let group of Object.values(this.staticGroups)){let rows=[];for(let i=0;i<group.data.length;i+=14)rows.push(group.data.slice(i,i+14));rows.sort((a,b)=>a[2]-b[2]);group.data=rows.flat();}
 this.groups=this.dynamicGroups;this.staticDirty=true;
 }
 cameraClear(level,me,cam,t){
  const origin=[me.x,me.y+1.24,-me.z],near=level.obstacles.filter(o=>Math.abs(o.z-me.z)<11);
  const shapes=near.flatMap(o=>hazardShapes(o,t+(level.variant||0)));
  const blocked=v=>shapes.some(([typ,x,y,z,w,h,d,a])=>{let dx=v[0]-x,dz=-v[2]-z,dy=v[1]-y;if(typ==='sphere')return dx*dx+dy*dy+dz*dz<(w/2+.12)**2;let u=dx*Math.cos(a)+dz*Math.sin(a),q=-dx*Math.sin(a)+dz*Math.cos(a);return Math.abs(u)<w/2+.1&&Math.abs(q)<d/2+.1&&Math.abs(dy)<h/2+.1;});
  let factor=1;for(let i=3;i<=12;i++){let f=i/12,v=origin.map((x,k)=>mix(x,cam[k],f));if(blocked(v)){factor=Math.max(.31,f-.13);break}}
  if(factor<1)return origin.map((x,k)=>mix(x,cam[k],factor)+(k===1?.18:0));return cam;
 }
 movingDeck(p,theme,t){let [sky,top,side,accent,hazard]=THEMES[theme]||THEMES.neon,{x,y,z,w,d}=p;
 let col=p.warning?(Math.sin(t*25)>.0?'#f68d26':'#97452d'):p.shortcut?'#a66e36':side,edge=p.warning?'#ff6436':p.shortcut?'#ffc85e':accent;
 this.draw('bevel',x,y-.35,z,w,.70,d,col,0,-.17);this.box(x,y-.04,z,w,.08,d,p.fragile?'#866a52':top,0,-.06);
 for(let k of [-1,1]){this.box(x+k*(w/2-.06),y+.009,z,.09,.018,d-.1,edge,0,.68);this.box(x,y-.24,z+k*(d/2-.06),w,.16,.12,'#263847',0,-.20);}
 for(let k=z-d/2+.44;k<z+d/2-.2;k+=.85){this.box(x,y+.011,k,w-.24,.020,.035,'#5b6973');if(p.fragile)this.box(x,y+.015,k+.06,w*.64,.025,.048,'#f1ae4a',0,.12);}
 if(p.motion)this.box(x,y-.75,z,Math.max(.35,w*.47),.14,d*.52,'#67ddeb',0,.55);
 }
 hazardVisual(o,t,theme){
 const col=(THEMES[theme]||THEMES.neon)[4],metal='#687b86',black='#222b30',warn='#ffe2a1';
 let k=o.kind;
 for(let [type,x,y,z,w,h,d,a] of hazardShapes(o,t)){
    if(type==='sphere'){
      this.ball(x,y,z,w,h,d,col,a,-.11);
      // Rolling tyre-like construction and contrasting metal hub.
      this.ball(x,y,z,w+.008,h*.15,d+.008,black,a,-.28,t*o.speed*.35);
      this.ball(x,y,z,w*.64,h*.99,d*.64,metal,a,-.38,t*o.speed*.35);
      this.ball(x,y,z,w*.38,h,d*.38,col,a,-.15,t*o.speed*.35);
      if(k==='hammer'){let dy=o.y+4.18-y,dx=o.x-x,angle=Math.atan2(dx,dy),len=Math.hypot(dx,dy); // articulated rod, no collision, above head
        const steps=6;for(let i=1;i<steps;i++){let f=i/steps;this.ball(x+dx*f,y+dy*f,z,.14,.45,.14,metal,0,-.45);}
      }
    }else{
      this.box(x,y,z,w,h,d,col,a,-.08);
      if(h>1.5){for(let f of [-1,1]){this.box(x,y+h*.43,z+f*d*.498,w*.95,h*.08,.013,metal,a,-.35);this.box(x,y-h*.42,z+f*d*.498,w*.95,h*.08,.013,metal,a,-.35);}}
      if(h>.08){
         // Inset safety stripe and alternating grip pads sit flush with the collider.
         this.box(x,y+h*.32,z,w*.92,Math.min(.075,h*.18),d+.006,warn,a,.14);
         this.box(x,y-h*.33,z,w*.92,Math.min(.055,h*.13),d+.008,black,a,-.16);
         if(w>1&&h>.25){
           const n=Math.max(2,Math.floor(w/.65));
           for(let j=0;j<n;j++){let u=((j+.5)/n-.5)*w;this.box(x+Math.cos(a)*u,y+h*.18,z+Math.sin(a)*u,Math.min(.10,w/n*.3),h*.27,d+.013,black,a,-.18);}
         }
      }
    }
 }
 }
 setTurbo(on){on=on||!this.gl||!!this.contextLost;this.turbo=on;this.staticDirty=true;if(on&&!this.cpuCanvas){let c=this.cpuCanvas=document.createElement('canvas');c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';this.canvas.after(c);this.ctx=c.getContext('2d',{alpha:false})}if(this.cpuCanvas)this.cpuCanvas.style.display=on?'block':'none';this.canvas.style.opacity=on?'0':'1';this.badFrames=0;}
 cpuDraw(sky){
 const ctx=this.ctx,c=this.cpuCanvas;if(!ctx||!c)throw new Error('Canvas 2D nicht verfügbar');const w=Math.max(1,Math.floor(innerWidth*.65)),h=Math.max(1,Math.floor(innerHeight*.65));if(c.width!==w||c.height!==h){c.width=w;c.height=h}ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);let cam=this.cam,v=look(cam,this.target),f=h/(2*Math.tan(Math.PI/6)),faces=[];
 const transform=(x,y,z)=>[v[0]*x+v[4]*y+v[8]*z+v[12],v[1]*x+v[5]*y+v[9]*z+v[13],-(v[2]*x+v[6]*y+v[10]*z+v[14])];
 const screen=q=>[w/2+q[0]*f/q[2],h/2-q[1]*f/q[2]];
 const clip=pts=>{let out=[];for(let i=0;i<pts.length;i++){let a=pts[i],b=pts[(i+1)%pts.length],ia=a[2]>=.24,ib=b[2]>=.24;if(ia)out.push(a);if(ia!==ib){let t=(.24-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),.24])}}return out};
 const color=(d,i,k)=>`rgb(${[10,11,12].map(n=>Math.min(255,Math.round(d[i+n]*255*k))).join(',')})`;
 const cubeFaces=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
 const lerp3=(a,b,t)=>a.map((v,k)=>mix(v,b[k],t));
 for(const groups of [this.staticGroups,this.dynamicGroups])for(const [kind,g] of Object.entries(groups)){
  let d=g.data;for(let i=0;i<d.length;i+=14){let x=d[i],y=d[i+1],z=d[i+2],sx=d[i+3],sy=d[i+4],sz=d[i+5];if(Math.abs(z-cam[2])>48+sz/2||sx>60||(Math.abs(x)>14&&sx<2&&sy<3&&sz<2))continue;let mid=transform(x,y,z),rad=Math.hypot(sx,sy,sz)/2;if(mid[2]+rad<.24||mid[2]-rad>70||Math.abs(mid[0])>Math.max(0,mid[2])*w/h*.8+rad)continue;
   const tr=(a,b,c)=>{let by=d[i+8]*b-d[i+9]*c,cz=d[i+9]*b+d[i+8]*c;return transform(x+d[i+6]*a+d[i+7]*cz,y+by,z-d[i+7]*a+d[i+6]*cz)};
   if(kind!=='cube'&&kind!=='bevel'){
    if(mid[2]<.24)continue;let p=screen(mid),r=f/mid[2],A=0,B=0,C=0;
    for(let axis of [[sx/2,0,0],[0,sy/2,0],[0,0,sz/2]]){let q=tr(...axis),dx=(q[0]-mid[0])*r,dy=-(q[1]-mid[1])*r;A+=dx*dx;B+=dx*dy;C+=dy*dy;}
    let disc=Math.hypot(A-C,2*B),rx=Math.sqrt(Math.max(.12,(A+C+disc)/2)),ry=Math.sqrt(Math.max(.12,(A+C-disc)/2)),theta=.5*Math.atan2(2*B,A-C);
    faces.push({depth:mid[2],ellipse:[p[0],p[1],rx,ry,theta],fill:color(d,i,1.05),light:color(d,i,1.26),dark:color(d,i,.64)});continue;
   }
   let verts=[];for(let k=0;k<8;k++)verts.push(tr((k&1?1:-1)*sx/2,(k&2?1:-1)*sy/2,(k&4?1:-1)*sz/2));
   for(let j=0;j<6;j++){let pts=cubeFaces[j].map(k=>verts[k]);let a=pts[0],b=pts[1],cc=pts[2],n=cross(b.map((v,k)=>v-a[k]),cc.map((v,k)=>v-a[k]));if(dot(n,a)>=0)continue;
    // Painter fallback: subdivide large surfaces. A full floor quad previously hid the runner.
    let nu=Math.min(18,Math.max(1,Math.ceil(Math.hypot(...pts[1].map((v,k)=>v-pts[0][k]))/1.5))),nv=Math.min(18,Math.max(1,Math.ceil(Math.hypot(...pts[3].map((v,k)=>v-pts[0][k]))/1.5)));
    if(groups===this.dynamicGroups){nu=1;nv=1;}const pt=(u,v)=>lerp3(lerp3(pts[0],pts[1],u),lerp3(pts[3],pts[2],u),v),fill=color(d,i,[.8,.72,.69,1.1,.84,.9][j]);
    for(let u=0;u<nu;u++)for(let v=0;v<nv;v++){let sub=[pt(u/nu,v/nv),pt((u+1)/nu,v/nv),pt((u+1)/nu,(v+1)/nv),pt(u/nu,(v+1)/nv)],q=clip(sub);if(q.length<3)continue;faces.push({depth:sub.reduce((a,b)=>a+b[2],0)/4,poly:q.map(screen),fill});}
   }
  }
 }
 faces.sort((a,b)=>b.depth-a.depth);for(let o of faces){ctx.fillStyle=o.fill;ctx.beginPath();if(o.ellipse){let [x,y,rx,ry,theta]=o.ellipse;if(rx>2&&ry>2){let gradient=ctx.createRadialGradient(x-rx*.24,y-ry*.25,0,x,y,Math.max(rx,ry));gradient.addColorStop(0,o.light);gradient.addColorStop(.55,o.fill);gradient.addColorStop(1,o.dark);ctx.fillStyle=gradient;}ctx.ellipse(x,y,rx,ry,theta,0,Math.PI*2)}else{ctx.moveTo(...o.poly[0]);for(let q of o.poly.slice(1))ctx.lineTo(...q);ctx.closePath()}ctx.fill();if(!o.ellipse){ctx.strokeStyle=o.fill;ctx.lineWidth=.55;ctx.stroke();}}
 }

 frame(level,room,dt,local,clock){let g=this.gl,now=performance.now()/1000,[sky,top,side,accent,hazard]=THEMES[level.theme]||THEMES.neon,active=room&&['countdown','race','results','podium'].includes(room.phase);let players=active?room.players.filter(p=>!p.eliminated):[];if(this.lastLevel!==level.name){this.smooth.clear();this.lastLevel=level.name;this.build(level);this.snapCamera=true;}
 let ids=new Set();for(let p of players){ids.add(p.id);let src=p.you&&local?local:p,q=this.smooth.get(p.id);if(p.you||!q||q.respawns!==src.respawns||Math.hypot(q.x-src.x,q.y-src.y,q.z-src.z)>4){q={...src};this.smooth.set(p.id,q)}else{let f=1-Math.exp(-dt*(p.you?30:14));let extra=p.you?0:Math.min(.10,clock?.age||0);q.x=mix(q.x,src.x+(src.vx||0)*extra,f);q.y=src.ground?src.y:mix(q.y,src.y+(src.vy||0)*extra*.20,f);q.z=mix(q.z,src.z+(src.vz||0)*extra,f);if(src.ground&&!courseFloors(level,clock?.time||0).some(floor=>Math.abs(floor.y-src.y)<.06&&Math.abs(q.x-floor.x)<=floor.w/2+.1&&Math.abs(q.z-floor.z)<=floor.d/2+.1)){q.x=src.x;q.z=src.z;}for(let k of ['skin','name','you','facing','vx','vy','vz','finish','ground','respawns','hit','shield','hitdir','impact','dash','emote'])q[k]=src[k]}}for(let id of this.smooth.keys())if(!ids.has(id))this.smooth.delete(id);
 let me=this.smooth.get(this.spectateId)||[...this.smooth.values()].find(p=>p.you)||[...this.smooth.values()][0],cam,at;if(me){let d=6.4+(me.dash||0)*2.5;cam=[me.x-Math.sin(this.yaw)*d,me.y+1.4+Math.sin(this.pitch)*d,-me.z+Math.cos(this.yaw)*d];at=[me.x+Math.sin(this.yaw)*2.1,me.y+1.0,-me.z-Math.cos(this.yaw)*2.1];cam=this.cameraClear(level,me,cam,clock?.time||0)}else{let t=now*.15;cam=[Math.sin(t)*9,8,11+Math.cos(t)*4];at=[0,0,-12]}
 let f=this.snapCamera?1:me?(dt>.10?1:1-Math.exp(-dt*22)):1-Math.exp(-dt*12);this.snapCamera=false;this.cam=this.cam.map((v,i)=>mix(v,cam[i],f));this.target=this.target.map((v,i)=>mix(v,at[i],f));this.frameCount++;this.frameTime+=this.lastFrameWall?Math.min(2,now-this.lastFrameWall):dt;this.lastFrameWall=now;if(this.frameTime>=1){this.fps=Math.round(this.frameCount/this.frameTime);this.frameCount=0;this.frameTime=0;if(this.auto&&!this.turbo){if(this.fps<18){this.badFrames=(this.badFrames||0)+1;if(this.badFrames>=3)this.quality=.35}else this.badFrames=0;if(this.fps<43)this.quality=Math.max(.28,this.quality-.10);else if(this.fps>58)this.quality=Math.min(this.mobile?.80:1,this.quality+.025)}}let dpr=Math.min(devicePixelRatio||1,1.25)*this.quality,w=Math.max(1,Math.floor(innerWidth*dpr)),h=Math.max(1,Math.floor(innerHeight*dpr));if(!this.turbo&&(this.canvas.width!==w||this.canvas.height!==h)){this.canvas.width=w;this.canvas.height=h}let fc=rgb(sky);this.vp=mul(perspective(Math.PI/3,w/h,.18,150),look(this.cam,this.target));this.calls=0;for(let q of Object.values(this.dynamicGroups))q.data=[];
 let t=active?(clock?.time||0):now;for(let q of [...level.platforms,...(level.shortcuts||[])])if((q.motion||q.fragile||q.shortcut)&&Math.abs(q.z+this.cam[2])<75)this.movingDeck(platformPose(q,t,level.variant||0,level.broken),level.theme,t);for(let o of level.obstacles){if(Math.abs(o.z+this.cam[2])>75)continue;this.hazardVisual(o,t+(level.variant||0),level.theme);}
 if(!active){for(let i=0;i<4;i++)this.character({x:-3+i*2,y:0,z:2,skin:i,facing:Math.PI*.9,vx:0,vz:0,ground:true},now)}else for(let p of this.smooth.values())if(p.you||Math.abs(p.z+this.cam[2])<48)this.character(p,now);if(this.ghost&&active&&Math.abs(this.ghost.z+this.cam[2])<45)this.character(this.ghost,now);this.speedBlur=me?.dash>0?1:0;if(this.turbo)this.cpuDraw(sky);else this.renderWorld(w,h,fc,level.theme,level.weather,level.variant);return [...this.smooth.values()].map(p=>({p,xy:this.project(p.x,p.y+2.15,p.z)}));}
}
