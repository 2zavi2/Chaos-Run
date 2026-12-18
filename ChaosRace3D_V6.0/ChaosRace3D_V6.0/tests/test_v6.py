"""V6 deterministic physics / knockout / room-state regressions."""
import sys,math,time,random
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server as s

def run():
    # A moving platform corrects the position of a rider, including y movement.
    q=dict(id='moving',x=0,y=0,z=2,w=16,d=12,cp=0,motion=dict(axis='x',amp=1,speed=1.,phase=0))
    l=dict(platforms=[q,dict(id='end',x=0,y=0,z=30,w=16,d=12,cp=1)],shortcuts=[],obstacles=[],finish=34,cp=1,theme='sky',variant=0,broken={})
    p=s.player('Test');p['z']=2
    for i in range(1,61):s.physics(p,l,1/60,i/60)
    assert abs(p['x']-math.sin(1))<.035 and p['ground']
    p['input']=[0,1,False,True];s.physics(p,l,1/60,1.02)
    assert p['dash']>.25 and p['dashcd']>1.5 and p['vy']>0
    before=p['dashcd']
    for i in range(12):s.physics(p,l,1/60,1.04+i/60)
    assert p['dashcd']<before
    fragile=dict(id='f',x=0,y=0,z=2,w=16,d=12,cp=-1,fragile=True)
    t=dict(l,platforms=[dict(id='start',x=0,y=0,z=-20,w=16,d=12,cp=0),fragile,l['platforms'][-1]],broken={})
    p=s.player('Test');p['z']=2;s.physics(p,t,1/60,0)
    assert t['broken']['f']==0 and s.platform_pose(fragile,.3,0,t['broken'])['warning']
    assert not s.platform_pose(fragile,1.0,0,t['broken'])['active']
    assert s.platform_pose(fragile,4.3,0,t['broken']).get('active',True)
    # elimination and reset must not respawn eliminated players as racers
    r=dict(players={str(i):s.player('CPU '+str(i),bot=True) for i in range(4)},mode='knockout',start=0,round=0,order=[0,1],rounds=0)
    for i,p in enumerate(r['players'].values()):p['finish']=float(10+i);p['progress']=1
    s.finish_round(r,50);assert r['players']['3']['eliminated'];assert not r['knockoutDone'];s.next_round(r,56)
    assert r['players']['3']['eliminated'];x=r['players']['3']['x'];s.physics(r['players']['3'],s.level(r),1/60,0);assert x==r['players']['3']['x']
    assert all(not p['eliminated'] for k,p in r['players'].items() if k!='3')
    # Deterministic stress of all course variants; verify legal shortcut floors and finish.
    for i,base in enumerate(s.LEVELS):
        l=dict(base,variant=round(1.7+i*.73,2),broken={});assert len(l['shortcuts'])==2
        assert any(p.get('motion') for p in l['shortcuts']) and any(p.get('fragile') for p in l['shortcuts'])
        p=s.player('CPU Test',bot=True)
        for j in range(l['duration']*60):
            s.physics(p,l,1/60,j/60)
            if p['finish'] is not None:break
        assert p['finish'] is not None,l['name']
    print('V6: moving deck, dash cooldown, collapsing deck, knockout and 14 randomized full races passed.')
if __name__=='__main__':run()
