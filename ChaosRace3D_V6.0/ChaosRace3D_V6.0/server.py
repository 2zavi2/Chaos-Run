"""Chaos Race 3D - dependency-free multiplayer game server."""
import os, json, time, math, random, secrets, threading, socket, re, mimetypes
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT=Path(__file__).parent/'web'
LOCK=threading.RLock(); USERS={}; ROOMS={}; MAX_PLAYERS=24
SKINS=['Nova','Volt','Coral','Frost','Mint','Blaze','Shadow','Gold','Barebot','Chrome','Phantom','Champion']

THEMES=[('Neon Speedway','neon'),('Skyline Sprint','sky'),('Glacier Rush','ice'),('Volcano Circuit','lava'),('Candy Catastrophe','candy'),('Final Frontier','space'),('Jungle Jumble','jungle'),('Metro Mayhem','metro'),('Desert Dash','desert'),('Pirate Panic','pirate'),('Cyber Factory','factory'),('Cloud Kingdom','cloud'),('Aurora Avalanche','aurora'),('Crystal Canyon','crystal')]

def make_course(index,name,theme):
    """Short, hand-shaped challenge sequences with deterministic variations."""
    rng=random.Random(92173+index*337); diff=index%3
    platforms=[dict(x=0,z=2,w=16,d=12,y=0,cp=0)]; obstacles=[]; edge=8; height=0.; x=0.; cp=0
    # Each course is a different ordering of modules. Some sections deliberately
    # have no moving hazard, but require a precision jump onto a narrow landing.
    modules=[
        ['cross','shutter','island','pistons','slalom','double','roller','needle','iris','finale'],
        ['pistons','needle','double','shutter','roller','island','cross','slalom','iris','finale'],
        ['slalom','cross','island','roller','iris','double','needle','shutter','pistons','finale'],
        ['roller','shutter','double','needle','pistons','cross','iris','island','slalom','finale'],
        ['iris','island','pistons','slalom','cross','needle','shutter','roller','double','finale'],
        ['needle','double','roller','cross','island','iris','pistons','slalom','shutter','finale'],
        ['cross','roller','slalom','needle','shutter','pistons','island','double','iris','finale']
    ][index%7]
    for i,mode in enumerate(modules,1):
        narrow=mode in ('needle','island'); previous=platforms[-1]
        height=round(max(0,min(5.2,height+rng.choice([-.8,0,.65,1.05]) if i%3!=0 else height-.65)),2)
        shift=rng.choice([-1,1])*(1.15+diff*.43)+(0 if narrow else rng.uniform(-.45,.45))
        x=round(max(-3.7,min(3.7,x+shift)),2)
        w=round((3.45 if mode=='needle' else 4.0 if mode=='island' else 5.5 if mode in ('slalom','pistons') else 6.1)-diff*.50,2)
        d=round((5.5 if mode=='needle' else 6.5 if mode=='island' else 12.5 if mode in ('double','finale','slalom') else 10.4),2)
        # Keep a viable diagonal jump on every adjacent platform at full speed.
        gap=round(2.5+diff*.56+rng.uniform(0,.65)+(0.35 if narrow else 0),2)
        if height>previous['y']+.8:gap=min(gap,3.8)
        z=round(edge+gap+d/2,2)
        # Respawn before the hazards, not inside them.
        checkpoint=-1
        if i in (3,6,9):cp+=1;checkpoint=cp
        q=dict(x=x,y=height,z=z,w=w,d=d,cp=checkpoint,section=mode)
        platforms.append(q);edge=z+d/2
        def add(kind,off=0,lane=0,phase=None,span=None,speed=None,**extra):
            o=dict(kind=kind,x=round(x+lane,3),y=height,z=round(z+off,3),
                   span=round(w-.18 if span is None else span,3),
                   speed=round(speed if speed is not None else 1.65+diff*.38+(i%3)*.10,3),
                   phase=rng.uniform(0,math.tau) if phase is None else phase,travel=min(7.7,d-5))
            o.update(extra);obstacles.append(o)
        if mode=='cross':
            add('cross',.45,speed=1.6+diff*.48)
        elif mode=='shutter':
            add('wall',.65,span=w,gap=1.85-diff*.25,speed=1.35+diff*.3)
        elif mode=='pistons':
            add('piston',-1.0,phase=0);add('piston',2.2,phase=math.pi)
        elif mode=='slalom':
            add('block',-2.0,-w*.22,span=w*.53)
            add('block',1.0,w*.22,span=w*.53)
            add('block',3.65,-w*.22,span=w*.53)
        elif mode=='double':
            add('spin',-1.7,speed=1.9+diff*.35)
            add('wall',3.05,span=w,gap=1.85-diff*.25,speed=1.5+diff*.30)
        elif mode=='roller':
            add('roller',0,-w*.235,phase=.08,speed=5.8+diff*1.35,travel=min(7,d-3))
            add('roller',0,w*.235,phase=.52,speed=5.8+diff*1.35,travel=min(7,d-3))
        elif mode=='needle':
            # Tight footing and a sweeping swinging hammer near the far edge.
            add('hammer',.8,speed=1.85+diff*.35)
        elif mode=='iris':
            add('iris',.8,span=w,speed=1.5+diff*.30,gap=1.95-diff*.25)
        elif mode=='finale':
            add('cross',-1.7,speed=2.1+diff*.45)
            add('iris',3.2,span=w,speed=1.8+diff*.32,gap=1.8-diff*.25)
        # Island challenges are geometric: no invisible blockers.
    cp+=1;d=10.;gap=3.1+diff*.45
    last=dict(x=0,y=height,z=round(edge+gap+d/2,2),w=12,d=d,cp=cp,section='finish')
    platforms.append(last);edge=last['z']+d/2
    # Extra narrow bypasses, strategically placed beside a hazard rather than
    # replacing the main course. Checkpoints always remain stable.
    shortcuts=[]
    for i,q in enumerate(platforms):q['id']='p'+str(i)
    island=next(q for q in platforms if q.get('section')=='island')
    if island['cp']<0:
        island['motion']=dict(axis='x',amp=.70+diff*.15,speed=.85+diff*.14,phase=index*.43)
    else:
        # Keep checkpoint island fixed; separate moving side ledges provide the risk route.
        pass
    for i,q in enumerate(platforms):
        if q.get('section') in ('slalom','double') and q['cp']<0:
            side=1 if q['x']<0 else -1
            sx=round(q['x']+side*(q['w']/2+1.55),2)
            for k,off in enumerate((-2.75,2.75)):
                tile=dict(id=f's{i}_{k}',x=sx,y=q['y']+.12,z=q['z']+off,w=1.65-diff*.10,d=3.9,cp=-1,shortcut=True,section='shortcut')
                if k==0:tile['fragile']=True
                else:tile['motion']=dict(axis='y',amp=.34,speed=1.1,phase=index*.32)
                shortcuts.append(tile)
            break
    # A fragile safe-route island only when it is not also a checkpoint.
    if island['cp']<0 and index%2:
        island.pop('motion',None);island['fragile']=True
    # Keep one moving and one fragile route on every map.
    if not shortcuts:
        q=next(v for v in platforms if v.get('section')=='slalom')
        sx=q['x']+(1 if q['x']<0 else -1)*(q['w']/2+1.55)
        shortcuts=[dict(id='s0',x=sx,y=q['y']+.12,z=q['z']-2.75,w=1.55,d=3.9,cp=-1,shortcut=True,fragile=True),
                   dict(id='s1',x=sx,y=q['y']+.12,z=q['z']+2.75,w=1.55,d=3.9,cp=-1,shortcut=True,motion=dict(axis='y',amp=.34,speed=1.1,phase=index*.32))]
    return dict(name=name,theme=theme,platforms=platforms,shortcuts=shortcuts,obstacles=obstacles,finish=edge-2,cp=cp,
        difficulty=['Schwer','Extrem','Albtraum'][diff],duration=105+diff*15)

LEVELS=[make_course(i,n,t) for i,(n,t) in enumerate(THEMES)]

# Deterministic moving / regenerating decks; every client uses the same pose.
def platform_pose(q,t,variant=0,broken=None):
    if not q.get('motion') and not q.get('fragile'):return q
    v=q.copy();m=q.get('motion')
    if m:v[m['axis']]+=m['amp']*math.sin((t+variant)*m['speed']+m['phase'])
    mark=(broken or {}).get(q['id'])
    if mark is not None:
        age=t-mark
        if .85<=age<4.2:
            v['active']=False
            v['y']-=min(6.,(age-.85)*5) if age<3.6 else max(0.,6*(4.2-age)/.6)
        elif 0<=age<.85:v['warning']=True
    return v

def floors(l,t,active=True):
    vals=[platform_pose(q,t,l.get('variant',0),l.get('broken',{})) for q in l['platforms']+l.get('shortcuts',[])]
    return [q for q in vals if q.get('active',True)] if active else vals

def weather_for(theme,variant):
    allowed={'ice':['snow','clear'],'aurora':['snow','clear'],'cloud':['rain','clear'],'jungle':['rain','storm','clear'],
             'pirate':['storm','rain','clear'],'metro':['rain','clear','storm'],'neon':['clear','rain'],'sky':['clear','rain'],
             'lava':['embers','clear'],'desert':['dust','clear'],'space':['clear'],'factory':['clear','dust']}
    a=allowed.get(theme,['clear','rain']);return a[int(variant*1000)%len(a)]

# Collision geometry matches the rendered shape dimensions. Angles use game X/Z.
def hazard_shape(o,t):
    k=o['kind']; a=t*o['speed']+o['phase']; x,y,z=o['x'],o['y'],o['z']; span=o['span']
    if k=='piston':
        # Periodic full-width bar, with a clearly telegraphed, fully open interval.
        h=.035+1.36*max(0.,math.sin(a))**2
        return ('box',x,y+h/2,z,span,h,.42,0)
    if k=='block':return ('box',x,y+1.22,z,span,2.44,.63,0)
    if k=='roller':
        u=(t*o['speed']/o['travel']+o['phase'])%1
        return ('sphere',x,y+.77,z+o['travel']*(.5-u),1.54,1.54,1.54,0)
    if k=='hammer':return ('sphere',x+math.sin(a)*span*.43,y+1.05+1.25*(1-abs(math.sin(a))),z,1.9,1.9,1.9,0)
    if k=='crusher':return ('box',x,y+1.15+1.45*(.5+.5*math.sin(a)),z,min(span*.55,3.8),.9,1.1,0)
    if k=='rush':
        u=(t*o['speed']/o['travel']+o['phase'])%1;return ('box',x,y+.84,z+o['travel']*(.5-u),1.6,1.68,1.4,0)
    if k=='spin':return ('box',x,y+.68+.22*math.sin(a*.5),z,span,.34,.34,a)
    if k=='hurdle':return ('box',x,y+.36,z,span,.72,.28,0)
    if k=='pop':
        h=.08+1.35*(.5+.5*math.sin(a));return ('box',x,y+h/2,z,2.1,h,.95,0)
    if k=='bumper':return ('sphere',x,y+.72,z,1.44,1.44,1.44,0)
    if k=='incoming':
        u=(t*o['speed']/o['travel']+o['phase'])%1;return ('sphere',x,y+.88+.95*math.sin(math.pi*u),z+o['travel']*(.5-u),1.76,1.76,1.76,0)
    if k=='pendulum':return ('sphere',x+math.sin(a)*span*.45,y+1.1+1.6*(1-abs(math.sin(a))),z,1.65,1.65,1.65,0)
    x+=math.sin(a)*span/2
    if k=='ball':return ('sphere',x,y+.85,z,1.7,1.7,1.7,0)
    if k=='gate':return ('box',x,y+.95,z,1.4,1.9,.55,0)
    return ('box',x,y+.55,z,1.25,1.1,.95,0)

def hazard_shapes(o,t):
    k=o['kind'];x,y,z=o['x'],o['y'],o['z'];a=t*o['speed']+o['phase'];w=o['span']
    if k=='cross':
        return [('box',x,y+.73,z,w,.36,.33,a),('box',x,y+.73,z,w,.36,.33,a+math.pi/2)]
    if k not in ('wall','iris'):return [hazard_shape(o,t)]
    gap=o.get('gap',2.45)
    if k=='iris':
        gap=gap+(.5+.5*math.sin(a))*1.15-.30
        center=math.sin(a*.51)*(w-gap-.18)/2
    else:center=math.sin(a*.74)*(w-gap-.18)/2
    lo=center-gap/2;hi=center+gap/2
    return [('box',x+(-w/2+lo)/2,y+1.25,z,lo+w/2,2.50,.62,0),
            ('box',x+(hi+w/2)/2,y+1.25,z,w/2-hi,2.50,.62,0)]

def hazard_contact(p,o,t):
    for shape in hazard_shapes(o,t):
        hit=shape_contact(p,shape)
        if hit is not None:return hit
    return None

def shape_contact(p,shape):
    typ,x,y,z,w,h,d,a=shape; dx=p['x']-x; dz=p['z']-z
    # Player capsule, radius 0.28 m, height 1.65 m. Check vertical segment.
    lo=p['y']+.28;hi=p['y']+1.37
    if typ=='sphere':
        dy=y-max(lo,min(hi,y)); r=w/2+.28
        if dx*dx+dz*dz+dy*dy>=r*r:return None
    else:
        c=math.cos(a); ss=math.sin(a); u=dx*c+dz*ss;v=-dx*ss+dz*c
        du=u-max(-w/2,min(w/2,u));dv=v-max(-d/2,min(d/2,v))
        dy=max(0,y-h/2-hi,lo-(y+h/2))
        if du*du+dv*dv+dy*dy>=.28**2:return None
        if abs(du)+abs(dv)<.0001:
            if w/2-abs(u)<d/2-abs(v):du=1 if u>=0 else -1
            else:dv=1 if v>=0 else -1
        dx=du*c-dv*ss;dz=du*ss+dv*c
    if abs(dx)+abs(dz)<.05:dz=-1
    return dx,dz

def player(name,skin=0,bot=False):
    return dict(name=name,skin=skin,bot=bot,x=0.,y=0.,z=0.,vx=0.,vy=0.,vz=0.,ground=True,cp=0,falls=0,finish=None,points=0,rank=0,hit=0.,shield=0.,hitdir=0.,impact=0,input=[0,0,False],jump=False,jumpbuf=0.,dash=0.,dashcd=0.,dashhold=False,dashbuf=0.,dashx=0.,dashz=0.,eliminated=False,emote=0,coyote=.12,facing=0.,progress=0.,ack=0,respawns=0)

def leave(token):
    u=USERS[token]; code=u['room']; u['room']=None
    r=ROOMS.get(code)
    if not r:return
    r['players'].pop(token,None)
    if r['host']==token:
        r['host']=next((k for k,p in r['players'].items() if not p['bot']),None)
    if not r['host']: ROOMS.pop(code,None)

def reset_round(r,now):
    r['phase']='countdown'; r['until']=now+4.5; r['start']=r['until']; r['results']=[];r['raceId']=secrets.token_hex(7)
    base=LEVELS[r['order'][r['round']%len(r['order'])]]
    variant=random.uniform(0,12)
    r['course']=dict(base,variant=variant,broken={},weather=weather_for(base['theme'],variant))
    for i,(k,p) in enumerate(r['players'].items()):
        q=player(p['name'],p['skin'],p['bot']);q.update(points=p['points'],eliminated=p.get('eliminated',False),emote=p.get('emote',0))
        q['x']=(i%8-3.5)*1.5; q['z']=2-(i//8)*1.5; p.clear(); p.update(q)

def begin(r,now):
    r['round']=0; difficulty=r.get('difficulty',-1)
    r['order']=[i for i in range(len(LEVELS)) if difficulty<0 or i%3==difficulty];random.shuffle(r['order'])
    if r['selected'] in r['order']:
        r['order'].remove(r['selected']);r['order'].insert(0,r['selected'])
    for p in r['players'].values():p.update(points=0,eliminated=False)
    r['knockoutDone']=False;reset_round(r,now)

def level(r):return r.get('course') or (LEVELS[r['order'][r['round']%len(r['order'])]] if r['order'] else LEVELS[0])

def next_round(r,now):
    previous=r['order'][r['round']%len(r['order'])];r['round']+=1
    if r['round']%len(r['order'])==0:
        random.shuffle(r['order'])
        if len(r['order'])>1 and r['order'][0]==previous:r['order'][0],r['order'][1]=r['order'][1],r['order'][0]
    reset_round(r,now)
def respawn(p,l):
    q=next(q for q in l['platforms'] if q['cp']==p['cp']); p.update(x=q['x'],y=q['y'],z=q['z']-q['d']/2+1.15,vx=0.,vy=0.,vz=0.,ground=True,hit=0.,shield=.65,jump=False,jumpbuf=0.,dash=0.,dashcd=0.,dashbuf=0.,dashhold=False,coyote=.12); p['falls']+=1; p['respawns']+=1; p['ai_next']=-1

def bot_input(p,l,t):
    """Time-budgeted steering search, based on the same collision simulation."""
    if p['hit']>0:return [0,0,False]
    if p['ground'] and p['jump']:
        p['ai_next']=-1;return [p.get('ai_control',[0,1,False])[0],1,False]
    if t<p.get('ai_next',-1) and p.get('ai_control') is not None:return p['ai_control']
    plats=[platform_pose(v,t,l.get('variant',0),l.get('broken',{})) for v in l['platforms']];idx=0
    for j,q in enumerate(plats):
        if p['z']>=q['z']-q['d']/2-.2:idx=j
    q=plats[idx];nxt=plats[min(idx+1,len(plats)-1)]
    dist=q['z']+q['d']/2-p['z'];target=nxt['x'] if dist<5.4 and idx<len(plats)-1 else q['x']
    near=[o for o in l['obstacles'] if -.62<o['z']-p['z']<6.2 and abs(o['z']-q['z'])<q['d']/2]
    # Predict the center of the next closing gate, not its static frame.
    if near and dist>2.7:
        o=min(near,key=lambda o:o['z']); d=max(0,o['z']-p['z']);when=t+d/8.5+l.get('variant',0)
        if o['kind'] in ('wall','iris'):
            shapes=hazard_shapes(o,when);left=shapes[0];right=shapes[1];target=(left[1]+left[4]/2+right[1]-right[4]/2)/2
        elif o['kind']=='block':target=q['x']-math.copysign(q['w']*.31,o['x']-q['x'])
        elif o['kind']=='roller':target=q['x']
        elif o['kind']=='hammer':target=q['x']-math.copysign(q['w']*.26,math.sin(when*o['speed']+o['phase']))
    dx=max(-1,min(1,(target-p['x'])*1.3)); jump_at_edge=idx<len(plats)-1 and dist<1.6
    if not near and dist>3.0 and abs(dx)<.5 and p['ground']:
        chosen=[dx,1,False]
    else:
        # Keep the lookahead short and capped: at most 12 candidates, 19 ticks.
        steer=[dx,0.,-.8,.8];controls=[]
        for x in steer:controls.append([x,1,False])
        for x in (dx,0.,-.55,.55):controls.append([x,1,True])
        controls.extend([[dx,.30,False],[dx,0.,False],[-.8,0.,False],[.8,0.,False]])
        if jump_at_edge and p['ground']:
            # At the ledge, commit the jump rather than braking indefinitely.
            controls=[[x,1,True] for x in (dx,0.,-.50,.50)]+controls
        best=-1e30;chosen=[dx,1,jump_at_edge]
        for c in controls:
            r=p.copy();r['bot']=False;r['input']=c;r['simulating']=True
            # A new jump must be an edge; never synthesize extra jumps in midair.
            hit0=r['impact'];fall0=r['falls'];dt=1/30
            for j in range(20):
                physics(r,l,dt,t+j*dt)
                if r['finish'] is not None or r['impact']!=hit0 or r['falls']!=fall0:break
            score=(r['z']-p['z'])*1.2-abs(r['x']-target)*1.6
            if r['finish'] is not None:score+=200
            if r['impact']!=hit0:score-=14
            if r['falls']!=fall0:score-=45
            if r['ground']:
                floor=next((v for v in plats if abs(v['y']-r['y'])<.08 and abs(v['x']-r['x'])<=v['w']/2+.1 and abs(v['z']-r['z'])<=v['d']/2+.1),None)
                if floor:score+=min(.8,(floor['w']/2-abs(r['x']-floor['x']))*.3)
            else:
                # A jump's ballistic landing must overlap a platform.
                viable=False
                for v in plats[idx:min(idx+3,len(plats))]:
                    disc=r['vy']**2+50*(r['y']-v['y'])
                    if disc<0:continue
                    a=(r['vy']+math.sqrt(disc))/25
                    if 0<=a<1.0 and abs(r['x']+r['vx']*a-v['x'])<=v['w']/2+.2 and abs(r['z']+r['vz']*a-v['z'])<=v['d']/2+.25:viable=True;break
                if not viable:score-=22
            if c[2] and p['jump']:score-=.25
            if score>best:best=score;chosen=c
    if p.get('ai_last_z',-100)<p['z']-.45 or p.get('ai_stall_t') is None:p['ai_last_z']=p['z'];p['ai_stall_t']=t
    if t-p['ai_stall_t']>1.3 and p['ground']:
        # Break a local planning minimum with a short, deterministic side-step.
        d=target-p['x'];chosen=[max(-1,min(1,d*2)),1,True] if abs(d)<.6 else [math.copysign(1,d),.2,False]
        p['ai_stall_t']=t
    p['ai_next']=t+.15;p['ai_control']=chosen
    return chosen

def physics(p,l,dt,t):
    if p['finish'] is not None or p.get('eliminated'):return
    control=bot_input(p,l,t) if p['bot'] else p['input']
    ix,iz,jump=control[:3];dive=bool(control[3]) if len(control)>3 else False
    mag=max(1,math.hypot(ix,iz));ix/=mag;iz/=mag
    p['dashcd']=max(0,p.get('dashcd',0)-dt);p['dash']=max(0,p.get('dash',0)-dt)
    p['dashbuf']=max(0,p.get('dashbuf',0)-dt)
    if dive and not p['dashhold']:p['dashbuf']=.16
    p['dashhold']=dive
    # Carry the capsule with the previous pose of the moving floor.
    fs=floors(l,t)
    if p['ground']:
        for base in l['platforms']+l.get('shortcuts',[]):
            if not (base.get('motion') or base.get('fragile')):continue
            prev=platform_pose(base,max(0,t-dt),l.get('variant',0),l.get('broken',{}))
            if abs(p['y']-prev['y'])<.08 and abs(p['x']-prev['x'])<=prev['w']/2+.1 and abs(p['z']-prev['z'])<=prev['d']/2+.1:
                cur=platform_pose(base,t,l.get('variant',0),l.get('broken',{}))
                if cur.get('active',True):
                    for k in ('x','y','z'):p[k]+=cur[k]-prev[k]
                else:p['ground']=False;p['coyote']=0
                break
    if p['hit']<=0 and p['dashbuf']>0 and p['dashcd']<=0:
        a=math.atan2(ix,iz) if abs(ix)+abs(iz)>.1 else p['facing']
        p.update(dash=.30,dashcd=1.65,dashbuf=0.,dashx=math.sin(a),dashz=math.cos(a),ground=False,coyote=0.,jumpbuf=0.)
        p['vy']=max(p['vy'],3.6)
    speed=9.25
    accel=(25 if l['theme']=='ice' else 46) if p['ground'] else 32
    if p['hit']<=0:
        tx,tz=(p['dashx']*15.0,p['dashz']*15.0) if p['dash']>0 else (ix*speed,iz*speed)
        p['vx']+=(tx-p['vx'])*min(1,accel*dt);p['vz']+=(tz-p['vz'])*min(1,accel*dt)
    else:
        drag=8.5 if p['ground'] else 2.4
        p['vx']*=max(0,1-drag*dt);p['vz']*=max(0,1-drag*dt)
    p['hit']=max(0,p['hit']-dt);p['shield']=max(0,p['shield']-dt)
    p['coyote']=.12 if p['ground'] else max(0,p['coyote']-dt)
    if p['hit']==0 and abs(ix)+abs(iz)>.1:p['facing']=math.atan2(ix,iz)
    if jump and not p['jump'] and p['hit']==0:p['jumpbuf']=.22
    p['jump']=jump;p['jumpbuf']=max(0,p['jumpbuf']-dt)
    if p['hit']==0 and p['dash']<=0 and p['jumpbuf']>0 and p['coyote']>0:
        p['vy']=11.5;p['ground']=False;p['jumpbuf']=0;p['coyote']=0
    oldy=p['y'];ox=p['x'];oz=p['z'];p['x']+=p['vx']*dt;p['z']+=p['vz']*dt;p['vy']-=25*dt;p['y']+=p['vy']*dt;p['ground']=False
    for q in fs:
        if abs(p['x']-q['x'])<=q['w']/2 and abs(p['z']-q['z'])<=q['d']/2 and oldy<q['y']-.08 and p['y']<q['y']-.03 and oldy>q['y']-1.3:
            p['x']=ox;p['z']=oz;p['vx']=p['vz']=0
    for q in fs:
        if abs(p['x']-q['x'])<=q['w']/2+.10 and abs(p['z']-q['z'])<=q['d']/2+.10 and p['vy']<=0 and oldy>=q['y']-.06 and p['y']<=q['y']:
            p['y']=q['y'];p['vy']=0;p['ground']=True
            if q['cp']>p['cp']:p['cp']=q['cp']
            if q.get('fragile') and not p.get('simulating') and 'broken' in l:
                mark=l['broken'].get(q['id'],-100)
                if t-mark>=4.2:l['broken'][q['id']]=t
            break
    if p['hit']==0 and p['shield']==0:
        for o in l['obstacles']:
            if abs(p['z']-o['z'])>max(o['span'],o.get('travel',0))/2+2:continue
            hit=hazard_contact(p,o,t+l.get('variant',0))
            if hit:
                dx,dz=hit;n=max(.1,math.hypot(dx,dz));p['vx']=dx/n*6.8;p['vz']=dz/n*6.8;p['vy']=2.8;p['ground']=False;p['coyote']=0;p['jumpbuf']=0;p['dash']=0.;p['dashbuf']=0.;p['hit']=1.;p['shield']=1.28;p['hitdir']=math.atan2(-dx,-dz);p['impact']+=1;break
    if p['y']<-4 or abs(p['x'])>35 or p['z']<-20 or p['z']>l['finish']+14:respawn(p,l)
    p['progress']=max(0,min(1,p['z']/l['finish']))
    q=l['platforms'][-1]
    if l['finish']<=p['z']<=q['z']+q['d']/2+.10 and abs(p['x']-q['x'])<=q['w']/2 and q['y']-.06<=p['y']<=q['y']+3.0:
        p.update(finish=round(t,2),input=[0,0,False,False],vx=0.,vy=0.,vz=0.,y=q['y'],ground=True,hit=0.,dash=0.,jumpbuf=0.,progress=1.,cp=l['cp'])


def standings(r):
    return sorted(r['players'].items(),key=lambda kv:(kv[1].get('eliminated',False),kv[1]['finish'] is None,kv[1]['finish'] or 0,-kv[1]['cp'],-kv[1]['progress']))

def finish_round(r,now):
    rows=[(k,p) for k,p in standings(r) if not p.get('eliminated')];r['results']=[]
    cut=max(1,len(rows)//3) if r.get('mode')=='knockout' and len(rows)>1 else 0
    for i,(k,p) in enumerate(rows):
        points=max(1,15-i*2) if p['finish'] is not None else 0;p['points']+=points;p['rank']=i+1
        out=cut>0 and i>=len(rows)-cut
        r['results'].append(dict(id=k if p['bot'] else USERS.get(k,{}).get('id',''),name=p['name'],time=p['finish'],points=points,total=p['points'],rank=i+1,out=out))
        if out:p['eliminated']=True
    r['knockoutDone']=r.get('mode')=='knockout' and sum(not p['eliminated'] for p in r['players'].values())<=1
    r['phase']='results';r['until']=now+6;r['endtime']=now-r.get('start',now)

def loop():
    prev=time.monotonic(); lastclean=prev; acc=0.; step=1/60
    while True:
        now=time.monotonic();acc=min(.30,acc+max(0,now-prev));prev=now; steps=int(acc/step);acc-=steps*step
        with LOCK:
            if now-lastclean>5:
                for k,u in list(USERS.items()):
                    if now-u['seen']>240:leave(k);USERS.pop(k,None)
                lastclean=now
            for r in list(ROOMS.values()):
                phase=r['phase']
                if phase=='countdown' and now>=r['until']:r['phase']='race';r['until']=r['start']+level(r)['duration']
                elif phase=='race':
                    l=level(r);t=now-r['start']
                    for k,p in r['players'].items():
                        if not p['bot'] and now-USERS.get(k,{}).get('seen',0)>2:p['input']=[0,0,False]
                        for sub in range(steps):physics(p,l,step,max(0,t-(steps-1-sub)*step))
                    if now>=r['until'] or all(p['finish'] is not None or p.get('eliminated') for p in r['players'].values()):finish_round(r,now)
                elif phase=='results' and now>=r['until']:
                    if r.get('knockoutDone') or (r['rounds'] and r['round']+1>=r['rounds']):r['phase']='podium'
                    else:next_round(r,now)
        time.sleep(max(.002,1/60-(time.monotonic()-now)))

def snapshot(token,now):
    u=USERS[token];r=ROOMS.get(u['room']);data=dict(stamp=now,me=u['name'],skin=u['skin'],emote=u.get('emote',0),invites=[dict(code=c,host=ROOMS[c]['players'][ROOMS[c]['host']]['name']) for c in u['invites'] if c in ROOMS and ROOMS[c]['phase']=='lobby'],online=[v['name'] for k,v in USERS.items() if k!=token and not v['room'] and now-v['seen']<15],room=None)
    if r:
        rows=standings(r); ps=[]
        for i,(k,p) in enumerate(rows):
            d={key:p[key] for key in ('name','skin','bot','x','y','z','vx','vz','facing','cp','falls','finish','points','progress','ground','hit','shield','hitdir','impact','vy','ack','respawns','jumpbuf','coyote','jump','dash','dashcd','dashhold','dashbuf','dashx','dashz','eliminated','emote')};d={key:round(v,3) if isinstance(v,float) else v for key,v in d.items()};d.update(id=k if p['bot'] else USERS[k]['id'],you=k==token,host=k==r['host'],rank=i+1);ps.append(d)
        data['room']=dict(raceId=r.get('raceId',''),variant=level(r).get('variant',0),weather=level(r).get('weather','clear'),broken=level(r).get('broken',{}).copy(),mode=r.get('mode','race'),difficulty=r.get('difficulty',-1),knockoutDone=r.get('knockoutDone',False),code=r['code'],host=r['host']==token,phase=r['phase'],players=ps,round=r['round']+1,rounds=r['rounds'],selected=r['selected'],private=r['private'],bots=sum(p['bot'] for p in r['players'].values()),level=r['order'][r['round']%len(r['order'])] if r['order'] else 0,time=max(0,r.get('endtime',0) if r['phase'] in ('results','podium') else now-r['start']),nextLevel=(r['order'][(r['round']+1)%len(r['order'])] if r['order'] and (r['round']+1)%len(r['order'])!=0 else -1),remaining=max(0,r['until']-now),results=r['results'])
    return data

def command(token,b,now):
    u=USERS[token];r=ROOMS.get(u['room']);a=b.get('action')
    if a=='tick':
        if r and r['phase']=='race':
            if b.get('round') is not None and b['round']!=r['round']+1:return
            if b.get('raceId') and b['raceId']!=r.get('raceId'):return
            try:
                x=float(b.get('x',0));z=float(b.get('z',0));assert math.isfinite(x) and math.isfinite(z)
                p=r['players'][token];
                if p['eliminated'] or p['finish'] is not None:return
                p['input']=[max(-1,min(1,x)),max(-1,min(1,z)),bool(b.get('jump')),bool(b.get('dash'))]
                p['ack']=max(p['ack'],min(1000000000,int(b.get('seq',0))))
                if b.get('pulse') and p['hit']==0:p['jumpbuf']=.22
                if b.get('dashPulse') and p['hit']==0 and p['dashcd']<=.05:p['dashbuf']=.16
                if b.get('reset') and p['finish'] is None:respawn(p,level(r))
            except (ValueError,TypeError,AssertionError):pass
        return
    if a=='skin':
        s=int(b.get('skin',0)); assert 0<=s<len(SKINS),'Ungültiger Charakter.'
        assert not r or r['phase']=='lobby','Nur in der Lobby änderbar.';u['skin']=s
        if r:r['players'][token]['skin']=s
    elif a=='emote':
        e=int(b.get('emote',0));assert 0<=e<=3,'Ungültige Animation.';assert not r or r['phase']=='lobby','Nur in der Lobby änderbar.';u['emote']=e
        if r:r['players'][token]['emote']=e
    elif a=='create':
        assert not r,'Verlasse zuerst deine Lobby.';assert len(ROOMS)<100,'Server ausgelastet.'
        code=''.join(random.choices('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',k=5))
        while code in ROOMS:code=''.join(random.choices('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',k=5))
        r=dict(code=code,host=token,players={token:player(u['name'],u['skin'])},phase='lobby',round=0,rounds=0,selected=-1,private=False,mode='race',difficulty=-1,order=[],start=0,until=0,results=[]);r['players'][token]['emote']=u.get('emote',0);ROOMS[code]=r;u['room']=code
    elif a=='join':
        assert not r,'Verlasse zuerst deine Lobby.';code=str(b.get('code','')).strip().upper();target=ROOMS.get(code)
        assert target and target['phase']=='lobby','Lobby nicht gefunden oder Rennen läuft.';assert len(target['players'])<MAX_PLAYERS,'Lobby voll.';assert not target['private'] or code in u['invites'],'Du brauchst eine Einladung.'
        target['players'][token]=player(u['name'],u['skin']);target['players'][token]['emote']=u.get('emote',0);u['room']=code;u['invites'].discard(code)
    elif a=='decline':u['invites'].discard(str(b.get('code','')))
    elif a=='leave':leave(token)
    elif a in ('invite','settings','start','lobby','kick'):
        assert r and r['host']==token,'Nur der Host darf das.'
        if a=='lobby':
            r.update(phase='lobby',order=[],round=0,results=[],start=0,until=0,course=None,knockoutDone=False)
            for p in r['players'].values():p['eliminated']=False
            return
        assert r['phase']=='lobby','Nur in der Lobby möglich.'
        if a=='invite':
            name=str(b.get('name','')).strip().casefold(); target=next((v for k,v in USERS.items() if k!=token and v['name'].casefold()==name),None)
            assert target and not target['room'],'Spieler nicht online oder bereits in einer Lobby.';target['invites'].add(r['code'])
        elif a=='settings':
            rounds=int(b.get('rounds',r['rounds'])); selected=int(b.get('selected',r['selected'])); bots=int(b.get('bots',sum(p['bot'] for p in r['players'].values())))
            assert 0<=rounds<=14 and -1<=selected<len(LEVELS) and 0<=bots<=8,'Ungültige Einstellungen.'
            humans=sum(not p['bot'] for p in r['players'].values());assert humans+bots<=MAX_PLAYERS,'Zu viele Spieler.'
            mode=b.get('mode',r.get('mode','race'));difficulty=int(b.get('difficulty',r.get('difficulty',-1)));assert mode in ('race','knockout') and -1<=difficulty<=2,'Ungültiger Modus.'
            if selected>=0 and difficulty>=0 and selected%3!=difficulty:selected=-1
            r.update(rounds=rounds,selected=selected,mode=mode,difficulty=difficulty,private=bool(b.get('private',r['private'])))
            old=[k for k,p in r['players'].items() if p['bot']]
            for k in old[bots:]:r['players'].pop(k)
            for i in range(len(old),bots):r['players']['bot'+secrets.token_hex(4)]=player('CPU '+str(i+1),i%8,True)
        elif a=='start':begin(r,now)
        elif a=='kick':
            target=next((k for k,p in r['players'].items() if not p['bot'] and USERS[k]['id']==b.get('id') and k!=token),None)
            if target:leave(target)
    else:raise ValueError('Unbekannte Aktion.')

class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup();self.connection.setsockopt(socket.IPPROTO_TCP,socket.TCP_NODELAY,1)
    protocol_version='HTTP/1.1'
    def log_message(self,*a):pass
    def send(self,status,data,mime='application/json; charset=utf-8'):
        if not isinstance(data,bytes):data=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
        self.send_response(status);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.end_headers()
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError):pass
    def do_GET(self):
        path=self.path.split('?')[0]
        if path=='/api/levels':return self.send(200,LEVELS)
        if path=='/health':return self.send(200,{'ok':True,'version':'6.0'})
        files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/game.js':'game.js','/engine.js':'engine.js'}
        if path not in files:return self.send(404,{'error':'Not found'})
        f=ROOT/files[path];self.send(200,f.read_bytes(),mimetypes.guess_type(f.name)[0] or 'text/plain')
    def do_POST(self):
        try:
            size=int(self.headers.get('Content-Length','0'));assert 0<size<=8192,'Ungültige Anfrage.'
            b=json.loads(self.rfile.read(size));assert isinstance(b,dict),'Ungültige Anfrage.';now=time.monotonic()
            with LOCK:
                if self.path=='/api/login':
                    token=str(b.get('token',''));u=USERS.get(token)
                    if not u:
                        name=str(b.get('name','')).strip();assert re.fullmatch(r'[\w .-]{2,18}',name),'2–18 Zeichen: Buchstaben, Zahlen, Leerzeichen, _ . -';assert not name.lower().startswith('cpu '),'Dieser Name ist reserviert.';assert len(USERS)<300,'Server voll.';assert all(v['name'].casefold()!=name.casefold() for v in USERS.values()),'Benutzername bereits vergeben.'
                        token=secrets.token_urlsafe(24);u=dict(name=name,skin=0,room=None,invites=set(),seen=now,id=secrets.token_hex(5));USERS[token]=u
                    u['seen']=now;out=dict(token=token,state=snapshot(token,now))
                elif self.path=='/api/action':
                    token=str(b.get('token',''));assert token in USERS,'Sitzung abgelaufen. Bitte neu anmelden.';USERS[token]['seen']=now;command(token,b,now);out=snapshot(token,now)
                else:return self.send(404,{'error':'Not found'})
            self.send(200,out)
        except (ValueError,TypeError,AssertionError,KeyError,OverflowError) as e:self.send(400,{'error':str(e) or 'Ungültige Anfrage.'})
        except Exception as e: print('Request error:',repr(e),flush=True);self.send(500,{'error':'Serverfehler.'})

class Server(ThreadingHTTPServer):
    daemon_threads=True;allow_reuse_address=True;request_queue_size=128

def local_ip():
    try:
        with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:s.connect(('192.0.2.1',80));return s.getsockname()[0]
    except OSError:return '127.0.0.1'

def async_server(port):
    from aiohttp import web, WSMsgType
    import asyncio
    def reply(data,status=200):
        return web.json_response(data,status=status,headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    def dispatch(path,b):
        if not isinstance(b,dict):raise ValueError('Ungültige Anfrage.')
        now=time.monotonic()
        with LOCK:
            if path=='/api/login':
                token=str(b.get('token',''));u=USERS.get(token)
                if not u:
                    name=str(b.get('name','')).strip()
                    assert re.fullmatch(r'[\w .-]{2,18}',name),'2–18 Zeichen: Buchstaben, Zahlen, Leerzeichen, _ . -'
                    assert not name.lower().startswith('cpu '),'Dieser Name ist reserviert.'
                    assert len(USERS)<300,'Server voll.'
                    assert all(v['name'].casefold()!=name.casefold() for v in USERS.values()),'Benutzername bereits vergeben.'
                    token=secrets.token_urlsafe(24);u=dict(name=name,skin=0,room=None,invites=set(),seen=now,id=secrets.token_hex(5));USERS[token]=u
                u['seen']=now
                return dict(token=token,state=snapshot(token,now))
            token=str(b.get('token',''));assert token in USERS,'Sitzung abgelaufen. Bitte neu anmelden.'
            USERS[token]['seen']=now;command(token,b,now);return snapshot(token,now)
    async def api(req):
        try:return reply(dispatch(req.path,await req.json()))
        except (ValueError,TypeError,AssertionError,KeyError,OverflowError) as e:return reply({'error':str(e) or 'Ungültige Anfrage.'},400)
    async def ws_handler(req):
        ws=web.WebSocketResponse(heartbeat=20,max_msg_size=4096,compress=False);await ws.prepare(req)
        token=None; sender=None
        async def push():
            while not ws.closed:
                now=time.monotonic()
                with LOCK:
                    if token not in USERS:break
                    data=snapshot(token,now)
                await ws.send_json({'state':data},dumps=lambda x:json.dumps(x,separators=(',',':'),ensure_ascii=False))
                await asyncio.sleep(.075 if data.get('room') and data['room']['phase'] in ('race','countdown') else .25)
        try:
            async for msg in ws:
                if msg.type!=WSMsgType.TEXT:continue
                try:
                    b=json.loads(msg.data);assert isinstance(b,dict)
                    if token is None:
                        token=str(b.get('token',''))
                        with LOCK:assert token in USERS,'Sitzung abgelaufen. Bitte neu anmelden.'
                        await ws.send_json({'ready':True});sender=asyncio.create_task(push());continue
                    now=time.monotonic()
                    with LOCK:
                        assert token in USERS,'Sitzung abgelaufen. Bitte neu anmelden.'
                        USERS[token]['seen']=now
                        b.update(action='tick');command(token,b,now)
                    if b.get('ping') and isinstance(b.get('sent'),(float,int)):await ws.send_json({'echo':b['sent']})
                except (ValueError,TypeError,AssertionError,KeyError,OverflowError) as e:
                    await ws.send_json({'error':str(e) or 'Ungültige Anfrage.'});await ws.close();break
        finally:
            if sender:
                sender.cancel()
                await asyncio.gather(sender,return_exceptions=True)
        return ws
    async def get(req):
        if req.path=='/health':return reply({'ok':True,'version':'6.0'})
        if req.path=='/api/levels':return reply(LEVELS)
        files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/game.js':'game.js','/engine.js':'engine.js'}
        f=ROOT/files[req.path];return web.FileResponse(f,headers={'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
    app=web.Application(client_max_size=8192)
    app.router.add_post('/api/login',api);app.router.add_post('/api/action',api);app.router.add_get('/ws',ws_handler)
    for path in ('/','/index.html','/style.css','/game.js','/engine.js','/health','/api/levels'):app.router.add_get(path,get)
    web.run_app(app,host='0.0.0.0',port=port,access_log=None)

if __name__=='__main__':
    port=int(os.environ.get('PORT','8080'));threading.Thread(target=loop,daemon=True).start()
    print(f'CHAOS RACE 3D V6.0 | http://localhost:{port} | LAN: http://{local_ip()}:{port}',flush=True)
    try:
        import aiohttp
    except ImportError:
        print('aiohttp fehlt: HTTP-Modus aktiv. pip install -r requirements.txt aktiviert WebSockets.',flush=True)
        Server(('0.0.0.0',port),Handler).serve_forever()
    else:async_server(port)
