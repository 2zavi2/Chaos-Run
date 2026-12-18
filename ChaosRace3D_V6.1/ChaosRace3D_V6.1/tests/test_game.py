"""Run locally with python tests/test_game.py (standard library)."""
import sys,time,json,math,random,subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server as s

def run():
    assert len(s.LEVELS)==14
    counts={}; results=[]
    for l in s.LEVELS:
        assert len(l['platforms'])==12 and 140<=l['finish']<=170
        assert [p['cp'] for p in l['platforms'] if p['cp']>=0]==list(range(l['cp']+1))
        for a,b in zip(l['platforms'], l['platforms'][1:]):
            gap=b['z']-b['d']/2-a['z']-a['d']/2
            assert 2.3<=gap<=5.2
            # Jump reach at full input with positive rise; account for lateral separation.
            lateral=max(0.,abs(a['x']-b['x'])-(a['w']+b['w'])/2+.6)
            rise=b['y']-a['y'];duration=(11.5+math.sqrt(11.5**2-50*rise))/25
            assert math.hypot(lateral,gap+.45)<9.25*duration
        for o in l['obstacles']:
            counts[o['kind']]=counts.get(o['kind'],0)+1
            for tick in range(80):
                for shape in s.hazard_shapes(o,tick/10):
                    assert all(math.isfinite(x) for x in shape[1:])
                    assert min(shape[4:7])>0
        # An actual full simulated race including all obstacles and recovery.
        p=s.player('CPU Test',bot=True)
        for i in range(l['duration']*60):
            s.physics(p,l,1/60,i/60)
            if p['finish'] is not None:break
        assert p['finish'] is not None, l['name']
        results.append((l['name'],p['finish'],p['falls'],p['impact']))
        # Finish detection at the goal without requiring checkpoints.
        p=s.player('Finish Test');q=l['platforms'][-1];p.update(x=q['x'],y=q['y'],z=l['finish']+.02)
        s.physics(p,l,1/60,8.0);assert p['finish']==8.0 and p['progress']==1
        z=p['z'];s.physics(p,l,1/60,9.0);assert p['z']==z
    print('14 courses, 154 jump transitions, 14 full simulated races and goal tests passed.')
    for row in results: print('%-20s %6.2f s  falls:%2d hits:%2d'%row)
    print('Hazards:',counts)

if __name__=='__main__':run()
