"""Chaos Race 3D - dependency-free multiplayer game server."""
import os, json, time, math, random, secrets, threading, socket, re, mimetypes
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT=Path(__file__).parent/'web'
THREE_FILE=ROOT/'three.module.js'
def cache_three():
    # Optional: cache the pinned module on the host so clients need no CDN access.
    if THREE_FILE.is_file():return
    from urllib.request import urlopen
    for url in ('https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js','https://unpkg.com/three@0.161.0/build/three.module.js'):
        try:
            with urlopen(url,timeout=8) as response:data=response.read(3000000)
            if len(data)<100000 or b'WebGLRenderer' not in data:continue
            tmp=THREE_FILE.with_suffix('.tmp');tmp.write_bytes(data);tmp.replace(THREE_FILE)
            print('Three.js cached locally',flush=True);return
        except Exception as e:print('Optional Three.js cache:',e,flush=True)
    print('Three.js cache unavailable; browser fallback is enabled.',flush=True)
LOCK=threading.RLock(); USERS={}; ROOMS={}; MAX_PLAYERS=24
SKINS=['Nova','Volt','Coral','Frost','Mint','Blaze','Shadow','Gold']

def make_level(name,theme,sections,hazards):
    p=[dict(x=0,z=2,w=15,d=12,y=0,cp=0)]; z=8; cp=0
    for i,(x,w,d,gap,y) in enumerate(sections):
        gap=min(gap,1.65)
        y=0.0  # flush platform decks; no invisible vertical step edges
        z+=gap+d/2
        checkpoint=-1
        if i%2==0 or i==len(sections)-1: cp+=1; checkpoint=cp
        p.append(dict(x=x,z=round(z,2),w=w,d=d,y=y,cp=checkpoint)); z+=d/2
    finish=z-2.0
    obs=[]
    for idx,kind,x,offset,span,speed,phase in hazards:
        q=p[idx]; obs.append(dict(kind=kind,x=q['x']+x,z=q['z']+offset,y=q['y'],span=min(span,q['w']-2.2),speed=speed*.78,phase=phase))
    return dict(name=name,theme=theme,platforms=p,obstacles=obs,finish=finish,cp=cp)

LEVELS=[
make_level('Neon Speedway','neon',[(0,13,12,1.8,0),(0,12,13,2.1,0),(-2,10,11,2.2,0),(2,10,12,2.2,.25),(0,14,13,2.3,0),(0,16,12,2.1,0)],[(1,'spin',0,0,10,1.5,0),(2,'sweep',0,-2,9,1.8,0),(2,'sweep',0,3,9,1.4,2),(3,'spin',0,0,8,2,1),(4,'ball',0,0,7,1.5,1),(5,'spin',0,-2,11,1.7,0),(5,'spin',0,3,11,-1.7,1)]),
make_level('Skyline Sprint','sky',[(0,10,11,2,0),(-3,8,10,2.3,.4),(1,8,10,2.2,.8),(4,8,10,2.2,.5),(0,10,12,2.4,0),(-2,9,10,2.3,.3),(0,15,12,2,0)],[(1,'sweep',0,0,7,2,0),(2,'spin',0,0,6,1.9,1),(3,'ball',0,0,6,1.6,0),(4,'sweep',0,0,6,2.2,1),(5,'spin',0,0,8,2.2,0),(6,'ball',0,0,6,2,2)]),
make_level('Glacier Rush','ice',[(0,13,13,2,0),(0,9,11,2.5,0),(3,8,11,2.3,0),(0,11,14,2.3,0),(-3,8,11,2.3,0),(0,15,13,2.5,0)],[(1,'ball',0,-2,10,1.8,0),(1,'ball',0,3,10,1.3,2),(2,'spin',0,0,7,1.8,1),(3,'sweep',0,0,7,2.5,0),(4,'spin',0,-3,9,1.5,0),(4,'spin',0,3,9,-1.6,1),(5,'ball',0,0,7,2.2,1)]),
make_level('Volcano Circuit','lava',[(0,14,12,2.1,0),(3,9,10,2.4,.4),(0,8,10,2.4,.8),(-3,9,11,2.5,.4),(0,13,15,2.4,0),(2,9,10,2.4,0),(0,16,14,2.2,0)],[(1,'spin',0,0,11,2.2,0),(2,'ball',0,0,7,2,1),(3,'sweep',0,0,6,2.4,2),(4,'spin',0,0,8,2,0),(5,'sweep',0,-4,10,2.5,0),(5,'sweep',0,3,10,2.5,3),(6,'spin',0,0,7,2.4,1)]),
make_level('Candy Catastrophe','candy',[(0,15,13,1.8,0),(-3,11,10,2,0),(3,11,10,2,0),(0,9,13,2.2,0),(0,15,13,2,0),(0,12,12,2.2,0),(0,16,11,2,0)],[(1,'ball',0,-3,12,2,0),(1,'spin',0,3,9,1.7,1),(2,'sweep',0,0,8,2,2),(3,'sweep',0,0,8,2,0),(4,'spin',0,0,7,2.2,1),(5,'ball',0,-3,12,2,0),(5,'ball',0,3,12,2,2),(6,'spin',0,0,10,2,1)]),
make_level('Final Frontier','space',[(0,12,11,2.2,0),(-3,9,11,2.4,.3),(1,8,10,2.5,.6),(4,9,10,2.4,.3),(0,9,12,2.5,0),(-3,9,10,2.4,.4),(0,12,13,2.3,0),(0,15,12,2.2,0)],[(1,'spin',0,0,9,2.4,0),(2,'sweep',0,0,7,2.3,1),(3,'spin',0,0,7,-2.5,0),(4,'ball',0,0,7,2.4,0),(5,'spin',0,0,8,2.5,1),(6,'sweep',0,0,7,2.8,2),(7,'spin',0,-3,10,2.2,0),(7,'spin',0,3,10,-2.5,1)])]

# Each course has a safe starting grid, varied sections and a clear finish deck.
EXTRA_THEMES=[
    ('Jungle Jumble','jungle'),('Metro Mayhem','metro'),('Desert Dash','desert'),
    ('Pirate Panic','pirate'),('Cyber Factory','factory'),('Cloud Kingdom','cloud'),
    ('Aurora Avalanche','aurora'),('Crystal Canyon','crystal')]

def expand_course(base, index):
    rng=random.Random(9217+index*137)
    sections=[(q['x'],q['w'],q['d'],round(q['z']-q['d']/2-(base['platforms'][i]['z']+base['platforms'][i]['d']/2),2),q['y']) for i,q in enumerate(base['platforms'][1:])]
    # Start with the original route, using wider platforms and gentler first sections.
    sections=[(x,max(10,w),max(14,d),max(0,gap),y) for x,w,d,gap,y in sections]
    if not sections:
        sections=[(0,14,18,0,0),(-2,12,17,1.3,.15),(2,12,17,1.6,.3),(0,14,20,1.2,.15)]
    while len(sections)<15+index%4:
        i=len(sections); prev=sections[-1]; x=max(-4,min(4,prev[0]+rng.choice([-3,-2,0,2,3])))
        difficulty= i%3
        sections.append((x,[15,12,10][difficulty]+rng.choice([0,2]),rng.choice([16,18,20,22]),[.25,1.35,2.1][difficulty],rng.choice([0,.15,.3,.45])))
    sections.append((0,18,22,1.1,0))
    hazards=[]; kinds=['spin','sweep','ball','hurdle','pop','gate','bumper']
    for i,(x,w,d,gap,y) in enumerate(sections[:-1],1):
        difficulty=(i+index)%3 if i>2 else 0
        kind=kinds[(i+2*index)%len(kinds)]
        if i<=2:kind=['hurdle','sweep'][i-1]
        speed=(.95,1.35,1.85)[difficulty]
        span=w-3.4 if kind!='hurdle' else w-3.6
        # First obstacle is at least 5 m from the entry / checkpoint.
        hazards.append((i,kind,0,0,span,speed,rng.uniform(0,6.28)))
        if difficulty>0 and i>2:
            kind2=kinds[(i+index+3)%len(kinds)]
            hazards.append((i,kind2,0,d*.27,w-3.4,speed*.9,rng.uniform(0,6.28)))
    l=make_level(base['name'],base['theme'],sections,hazards)
    l['difficulty']=['Leicht','Mittel','Schwer'][index%3]
    l['duration']=min(240,max(150,round(l['finish']*.55)))
    return l

LEVELS=[expand_course(l,i) for i,l in enumerate(LEVELS)]+[expand_course(dict(name=n,theme=t,platforms=[]),i+6) for i,(n,t) in enumerate(EXTRA_THEMES)]

# Identical formulas are used for visual positions and local prediction in the browser.
def hazard_contact(p,o,t):
    kind=o['kind']; a=t*o['speed']+o['phase'];dx=p['x']-o['x'];dz=p['z']-o['z'];height=p['y']-o['y']
    if height<-.55:return None
    if kind=='spin':
        if height>.84:return None
        ux,uz=math.cos(a),math.sin(a); v=max(-o['span']/2,min(o['span']/2,dx*ux+dz*uz)); dx-=v*ux;dz-=v*uz
        if dx*dx+dz*dz>=.82**2:return None
        if abs(dx)+abs(dz)<.05:dx,dz=-uz,ux
    elif kind=='hurdle':
        if height>.70 or abs(dx)>o['span']/2+.3 or abs(dz)>.58:return None
        dx=0;dz=-1 if dz<0 else 1
    elif kind=='pop':
        rise=.5+.5*math.sin(a)
        if rise<.35 or height>rise*1.35 or abs(dx)>1.35 or abs(dz)>.8:return None
    elif kind=='gate':
        dx-=math.sin(a)*o['span']/2
        if height>1.75 or abs(dx)>1.05 or abs(dz)>.7:return None
    elif kind=='bumper':
        if height>1.05 or dx*dx+dz*dz>1.25**2:return None
    else:
        dx-=math.sin(a)*o['span']/2
        if height>(1.35 if kind=='ball' else 1.15) or dx*dx+dz*dz>=(1.35 if kind=='ball' else 1.1)**2:return None
    if abs(dx)+abs(dz)<.05:dz=-1
    return dx,dz

def player(name,skin=0,bot=False):
    return dict(name=name,skin=skin,bot=bot,x=0.,y=0.,z=0.,vx=0.,vy=0.,vz=0.,ground=True,cp=0,falls=0,finish=None,points=0,rank=0,hit=0.,input=[0,0,False],jump=False,jumpbuf=0.,coyote=.12,facing=0.,progress=0.,ack=0,respawns=0)

def leave(token):
    u=USERS[token]; code=u['room']; u['room']=None
    r=ROOMS.get(code)
    if not r:return
    r['players'].pop(token,None)
    if r['host']==token:
        r['host']=next((k for k,p in r['players'].items() if not p['bot']),None)
    if not r['host']: ROOMS.pop(code,None)

def reset_round(r,now):
    r['phase']='countdown'; r['until']=now+3.5; r['start']=r['until']; r['results']=[]
    for i,(k,p) in enumerate(r['players'].items()):
        points=p['points']; q=player(p['name'],p['skin'],p['bot']); q['points']=points
        q['x']=(i%8-3.5)*1.5; q['z']=2-(i//8)*1.5; p.clear(); p.update(q)

def begin(r,now):
    r['round']=0; r['order']=list(range(len(LEVELS))); random.shuffle(r['order'])
    if r['selected']>=0:
        r['order'].remove(r['selected']); r['order'].insert(0,r['selected'])
    for p in r['players'].values():p['points']=0
    reset_round(r,now)

def level(r):return LEVELS[r['order'][r['round']%len(r['order'])]] if r['order'] else LEVELS[0]

def next_round(r,now):
    previous=r['order'][r['round']%len(r['order'])];r['round']+=1
    if r['round']%len(r['order'])==0:
        random.shuffle(r['order'])
        if r['order'][0]==previous:r['order'][0],r['order'][1]=r['order'][1],r['order'][0]
    reset_round(r,now)
def respawn(p,l):
    q=next(q for q in l['platforms'] if q['cp']==p['cp']); p.update(x=q['x'],y=q['y'],z=q['z']-q['d']/2+1.15,vx=0.,vy=0.,vz=0.,ground=True,hit=.12,jumpbuf=0.,coyote=.12); p['falls']+=1; p['respawns']+=1

def bot_input(p,l,t):
    plats=l['platforms']; i=0
    for j,q in enumerate(plats):
        if p['z']>=q['z']-q['d']/2-.15:i=j
    q=plats[i]; nxt=plats[min(i+1,len(plats)-1)]
    edge=q['z']+q['d']/2; dist=edge-p['z']; target=q['x']
    if i<len(plats)-1 and dist<6:
        lo=max(q['x']-q['w']/2+1,nxt['x']-nxt['w']/2+1)
        hi=min(q['x']+q['w']/2-1,nxt['x']+nxt['w']/2-1)
        target=max(lo,min(hi,nxt['x']))
    jump=p['ground'] and not p['jump'] and i<len(plats)-1 and dist<1.6
    near=[o for o in l['obstacles'] if -0.5<o['z']-p['z']<5 and abs(o['z']-q['z'])<q['d']/2]
    if near and dist>3.5:
        o=min(near,key=lambda o:o['z']); d=o['z']-p['z']; a=(t+max(0,d)/8)*o['speed']+o['phase']; k=o['kind']
        if k in ('bumper','pop','ball','sweep','gate'):
            hx=o['x']+(math.sin(a)*o['span']/2 if k in ('ball','sweep','gate') else 0)
            options=[q['x']-q['w']/2+1.15,q['x']+q['w']/2-1.15,q['x']]
            target=max(options,key=lambda x:min(abs(x-hx),3.7)-abs(x-p['x'])*.21)
        if p['ground'] and not p['jump'] and 0.6<d<2.8 and (k in ('spin','hurdle','pop') or abs(target-p['x'])>1.3):jump=True
    dx=max(-1,min(1,(target-p['x'])*.8))
    return [dx,1 if abs(dx)<.85 or dist<3 else .85,jump]

def physics(p,l,dt,t):
    if p['finish'] is not None:return
    ix,iz,jump=bot_input(p,l,t) if p['bot'] else p['input']; mag=max(1,math.hypot(ix,iz)); ix/=mag; iz/=mag
    speed=9.0 if not p['bot'] else 8.0
    accel=(22 if l['theme']=='ice' else 40) if p['ground'] else 28
    if p['hit']<=0:
        p['vx']+=(ix*speed-p['vx'])*min(1,accel*dt); p['vz']+=(iz*speed-p['vz'])*min(1,accel*dt)
    else:
        p['vx']*=max(0,1-1.4*dt);p['vz']*=max(0,1-1.4*dt)
    p['hit']=max(0,p['hit']-dt)
    p['coyote']=.12 if p['ground'] else max(0,p['coyote']-dt)
    if abs(ix)+abs(iz)>.1:p['facing']=math.atan2(ix,iz)
    if jump and not p['jump']:p['jumpbuf']=.22
    p['jump']=jump; p['jumpbuf']=max(0,p['jumpbuf']-dt)
    if p['jumpbuf']>0 and p['coyote']>0:
        p['vy']=10.8;p['ground']=False;p['jumpbuf']=0;p['coyote']=0
    oldy=p['y']; p['x']+=p['vx']*dt;p['z']+=p['vz']*dt; p['vy']-=25*dt;p['y']+=p['vy']*dt;p['ground']=False
    for q in l['platforms']:
        if abs(p['x']-q['x'])<=q['w']/2+.22 and abs(p['z']-q['z'])<=q['d']/2+.22 and p['vy']<=2 and oldy>=q['y']-.35 and p['y']<=q['y']+.08:
            p['y']=q['y'];p['vy']=0;p['ground']=True
            if q['cp']>p['cp']:p['cp']=q['cp']
            break
    if p['hit']==0:
        for o in l['obstacles']:
            if abs(p['z']-o['z'])>o['span']/2+2:continue
            hit=hazard_contact(p,o,t)
            if hit:
                dx,dz=hit;n=max(.1,math.hypot(dx,dz));p['vx']=dx/n*7.5;p['vz']=dz/n*7.5;p['vy']=4.5;p['ground']=False;p['coyote']=0;p['hit']=.23;break
    if p['y']<-4 or abs(p['x'])>35 or p['z']<-20 or p['z']>l['finish']+14:respawn(p,l)
    p['progress']=max(0,min(1,p['z']/l['finish']))
    if p['ground'] and p['z']>=l['finish'] and p['cp']==l['cp'] and abs(p['x']-l['platforms'][-1]['x'])<=l['platforms'][-1]['w']/2:p['finish']=round(t,2);p['input']=[0,0,False];p['vx']=p['vz']=0

def standings(r):
    return sorted(r['players'].items(),key=lambda kv:(kv[1]['finish'] is None,kv[1]['finish'] or 0,-kv[1]['cp'],-kv[1]['progress']))

def finish_round(r,now):
    rows=standings(r);r['results']=[]
    for i,(k,p) in enumerate(rows):
        points=max(1,15-i*2) if p['finish'] is not None else 0;p['points']+=points;p['rank']=i+1
        r['results'].append(dict(name=p['name'],time=p['finish'],points=points,total=p['points'],rank=i+1))
    r['phase']='results';r['until']=now+6;r['endtime']=now-r.get('start',now)

def loop():
    prev=time.monotonic(); lastclean=prev; acc=0.; step=1/60
    while True:
        now=time.monotonic();acc=min(.30,acc+max(0,now-prev));prev=now; steps=int(acc/step);acc-=steps*step
        with LOCK:
            if now-lastclean>5:
                for k,u in list(USERS.items()):
                    if now-u['seen']>100:leave(k);USERS.pop(k,None)
                lastclean=now
            for r in list(ROOMS.values()):
                phase=r['phase']
                if phase=='countdown' and now>=r['until']:r['phase']='race';r['until']=r['start']+level(r)['duration']
                elif phase=='race':
                    l=level(r);t=now-r['start']
                    for k,p in r['players'].items():
                        if not p['bot'] and now-USERS.get(k,{}).get('seen',0)>2:p['input']=[0,0,False]
                        for sub in range(steps):physics(p,l,step,max(0,t-(steps-1-sub)*step))
                    if now>=r['until'] or all(p['finish'] is not None for p in r['players'].values()):finish_round(r,now)
                elif phase=='results' and now>=r['until']:
                    if r['rounds'] and r['round']+1>=r['rounds']:r['phase']='podium'
                    else:next_round(r,now)
        time.sleep(max(.002,1/60-(time.monotonic()-now)))

def snapshot(token,now):
    u=USERS[token];r=ROOMS.get(u['room']);data=dict(stamp=now,me=u['name'],skin=u['skin'],invites=[dict(code=c,host=ROOMS[c]['players'][ROOMS[c]['host']]['name']) for c in u['invites'] if c in ROOMS and ROOMS[c]['phase']=='lobby'],online=[v['name'] for k,v in USERS.items() if k!=token and not v['room'] and now-v['seen']<15],room=None)
    if r:
        rows=standings(r); ps=[]
        for i,(k,p) in enumerate(rows):
            d={key:p[key] for key in ('name','skin','bot','x','y','z','vx','vz','facing','cp','falls','finish','points','progress','ground','hit','vy','ack','respawns','jumpbuf','coyote','jump')};d={key:round(v,3) if isinstance(v,float) else v for key,v in d.items()};d.update(id=k if p['bot'] else USERS[k]['id'],you=k==token,host=k==r['host'],rank=i+1);ps.append(d)
        data['room']=dict(code=r['code'],host=r['host']==token,phase=r['phase'],players=ps,round=r['round']+1,rounds=r['rounds'],selected=r['selected'],private=r['private'],bots=sum(p['bot'] for p in r['players'].values()),level=r['order'][r['round']%len(r['order'])] if r['order'] else 0,time=max(0,r.get('endtime',0) if r['phase'] in ('results','podium') else now-r['start']),nextLevel=(r['order'][(r['round']+1)%len(r['order'])] if r['order'] and (r['round']+1)%len(r['order'])!=0 else -1),remaining=max(0,r['until']-now),results=r['results'])
    return data

def command(token,b,now):
    u=USERS[token];r=ROOMS.get(u['room']);a=b.get('action')
    if a=='tick':
        if r and r['phase']=='race':
            if b.get('round') is not None and b['round']!=r['round']+1:return
            try:
                x=float(b.get('x',0));z=float(b.get('z',0));assert math.isfinite(x) and math.isfinite(z)
                p=r['players'][token];p['input']=[max(-1,min(1,x)),max(-1,min(1,z)),bool(b.get('jump'))]
                p['ack']=max(p['ack'],min(1000000000,int(b.get('seq',0))))
                if b.get('pulse'):p['jumpbuf']=.22
                if b.get('reset') and p['finish'] is None:respawn(p,level(r))
            except (ValueError,TypeError,AssertionError):pass
        return
    if a=='skin':
        s=int(b.get('skin',0)); assert 0<=s<len(SKINS),'Ungültiger Charakter.'
        assert not r or r['phase']=='lobby','Nur in der Lobby änderbar.';u['skin']=s
        if r:r['players'][token]['skin']=s
    elif a=='create':
        assert not r,'Verlasse zuerst deine Lobby.';assert len(ROOMS)<100,'Server ausgelastet.'
        code=''.join(random.choices('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',k=5))
        while code in ROOMS:code=''.join(random.choices('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',k=5))
        r=dict(code=code,host=token,players={token:player(u['name'],u['skin'])},phase='lobby',round=0,rounds=0,selected=-1,private=False,order=[],start=0,until=0,results=[]);ROOMS[code]=r;u['room']=code
    elif a=='join':
        assert not r,'Verlasse zuerst deine Lobby.';code=str(b.get('code','')).strip().upper();target=ROOMS.get(code)
        assert target and target['phase']=='lobby','Lobby nicht gefunden oder Rennen läuft.';assert len(target['players'])<MAX_PLAYERS,'Lobby voll.';assert not target['private'] or code in u['invites'],'Du brauchst eine Einladung.'
        target['players'][token]=player(u['name'],u['skin']);u['room']=code;u['invites'].discard(code)
    elif a=='decline':u['invites'].discard(str(b.get('code','')))
    elif a=='leave':leave(token)
    elif a in ('invite','settings','start','lobby','kick'):
        assert r and r['host']==token,'Nur der Host darf das.'
        if a=='lobby':
            r.update(phase='lobby',order=[],round=0,results=[],start=0,until=0)
            return
        assert r['phase']=='lobby','Nur in der Lobby möglich.'
        if a=='invite':
            name=str(b.get('name','')).strip().casefold(); target=next((v for k,v in USERS.items() if k!=token and v['name'].casefold()==name),None)
            assert target and not target['room'],'Spieler nicht online oder bereits in einer Lobby.';target['invites'].add(r['code'])
        elif a=='settings':
            rounds=int(b.get('rounds',r['rounds'])); selected=int(b.get('selected',r['selected'])); bots=int(b.get('bots',sum(p['bot'] for p in r['players'].values())))
            assert 0<=rounds<=14 and -1<=selected<len(LEVELS) and 0<=bots<=8,'Ungültige Einstellungen.'
            humans=sum(not p['bot'] for p in r['players'].values());assert humans+bots<=MAX_PLAYERS,'Zu viele Spieler.'
            r.update(rounds=rounds,selected=selected,private=bool(b.get('private',r['private'])))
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
        if path=='/three.module.js':
            return self.send(200,THREE_FILE.read_bytes(),'text/javascript; charset=utf-8') if THREE_FILE.is_file() else self.send(404,{'error':'Three.js not cached yet'})
        if path=='/api/levels':return self.send(200,LEVELS)
        if path=='/health':return self.send(200,{'ok':True,'version':'3.1'})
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
        if req.path=='/health':return reply({'ok':True,'version':'3.1'})
        if req.path=='/three.module.js':
            return web.FileResponse(THREE_FILE,headers={'Content-Type':'text/javascript; charset=utf-8'}) if THREE_FILE.is_file() else reply({'error':'Three.js not cached yet'},404)
        if req.path=='/api/levels':return reply(LEVELS)
        files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/game.js':'game.js','/engine.js':'engine.js'}
        f=ROOT/files[req.path];return web.FileResponse(f,headers={'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
    app=web.Application(client_max_size=8192)
    app.router.add_post('/api/login',api);app.router.add_post('/api/action',api);app.router.add_get('/ws',ws_handler)
    for path in ('/','/index.html','/style.css','/game.js','/engine.js','/health','/api/levels','/three.module.js'):app.router.add_get(path,get)
    web.run_app(app,host='0.0.0.0',port=port,access_log=None)

if __name__=='__main__':
    port=int(os.environ.get('PORT','8080'));threading.Thread(target=cache_three,daemon=True).start();threading.Thread(target=loop,daemon=True).start()
    print(f'CHAOS RACE 3D V3.1 | http://localhost:{port} | LAN: http://{local_ip()}:{port}',flush=True)
    try:
        import aiohttp
    except ImportError:
        print('aiohttp fehlt: HTTP-Modus aktiv. pip install -r requirements.txt aktiviert WebSockets.',flush=True)
        Server(('0.0.0.0',port),Handler).serve_forever()
    else:async_server(port)
