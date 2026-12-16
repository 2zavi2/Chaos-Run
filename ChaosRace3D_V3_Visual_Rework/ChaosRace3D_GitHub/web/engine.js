'use strict';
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
class RaceEngine{
  constructor(canvas){
    if(!window.THREE) throw new Error('Three.js konnte nicht geladen werden.');
    this.THREE=window.THREE;
    this.canvas=canvas;
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled=true;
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
    this.sun=new THREE.DirectionalLight(0xffffff,2.5); this.sun.castShadow=true;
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
    this.renderer.shadowMap.enabled=!this.turbo;
    this.sun.castShadow=!this.turbo;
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
    body.scale.set(p.w,1.15,p.d); body.position.set(p.x,-0.58,-p.z); body.receiveShadow=true; body.castShadow=true;
    root.add(body);
    const top=new THREE.Mesh(this.shared.box,this.makeMat(palette.top,{rough:.34}));
    top.scale.set(p.w,.14,p.d); top.position.set(p.x,-0.02,-p.z); top.castShadow=true; top.receiveShadow=true;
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
    legL.position.set(-.18,.34,0); legR.position.set(.18,.34,0); legL.castShadow=legR.castShadow=true;
    const footL=new THREE.Mesh(this.shared.foot,whiteMat); const footR=footL.clone();
    footL.position.set(-.18,.02,.05); footR.position.set(.18,.02,.05); footL.castShadow=footR.castShadow=true;
    root.add(armL,armR,legL,legR,footL,footR);
    if(p.you){
      const crown=new THREE.Mesh(this.shared.coin,this.makeMat(0xffffd0,{emissive:.42,rough:.12}));
      crown.scale.set(.7,.7,.7); crown.rotation.x=Math.PI/2; crown.position.y=2.32; root.add(crown); root.userData.crown=crown;
    }
    root.userData={armL,armR,legL,legR,footL,footR,shadow,baseColor:skin};
    this.playerGroup.add(root); this.playerMeshes.set(p.id,root); return root;
  }
  updatePlayerVisual(mesh,p,time){
    const speed=Math.hypot(p.vx||0,p.vz||0); const stride=(p.ground!==false?1:0.2)*Math.min(1,speed/8)*Math.sin(time*10.5);
    mesh.position.set(p.x,p.y,-p.z);
    mesh.rotation.y=(p.facing||0);
    mesh.userData.armL.rotation.x=-.35+stride*1.15;
    mesh.userData.armR.rotation.x=-.35-stride*1.15;
    mesh.userData.legL.rotation.x=stride*1.2;
    mesh.userData.legR.rotation.x=-stride*1.2;
    mesh.userData.footL.position.y=Math.max(.02,.04+Math.max(0,-stride)*.05);
    mesh.userData.footR.position.y=Math.max(.02,.04+Math.max(0,stride)*.05);
    const bob=p.ground!==false?Math.abs(stride)*.045:0.07;
    mesh.position.y=p.y+bob;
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
    ground.rotation.x=-Math.PI/2; ground.position.set(0,-.62,-(level.finish/2-10)); ground.receiveShadow=true; this.decals.add(ground);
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
    if(!this.lastLevel || this.lastLevel!==level){ this.lastLevel=level; this.build(level); }
    this.resize();
    const active=room&&['countdown','race','results','podium'].includes(room.phase);
    const players=active?room.players:[];
    const ids=new Set();
    for(const p of players){
      ids.add(p.id);
      let q=this.smooth.get(p.id);
      const src=p.you&&local?local:p;
      if(!q || q.respawns!==src.respawns || Math.hypot((q.x||0)-src.x,(q.y||0)-src.y,(q.z||0)-src.z)>4.4){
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
    const mixF=this.snapCamera?1:1-Math.exp(-dt*7.5); this.snapCamera=false;
    this.camPos.lerp(cam,mixF); this.targetPos.lerp(look,mixF);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.targetPos);
    this.sun.position.set(this.camPos.x+18,28,this.camPos.z+12);
    const t=active?(clock?.time||0):performance.now()/1000;
    this.updateObstacles(t);
    this.renderer.render(this.scene,this.camera);
    this.frameAccum+=dt; this.frameCount++; if(this.frameAccum>=.5){ this.fps=Math.round(this.frameCount/this.frameAccum); this.frameAccum=0; this.frameCount=0; }
    if(this.auto){ if(this.fps<35&&this.quality>.48){ this.quality=Math.max(.48,this.quality-.03); } else if(this.fps>55&&this.quality<.95&&!this.turbo){ this.quality=Math.min(.95,this.quality+.02); } }
    const labels=[]; for(const p of this.smooth.values()){ const xy=this.worldToScreen(p.x,p.y+2.35,p.z); labels.push({p,xy}); }
    return labels;
  }
}
window.RaceEngine=RaceEngine;
