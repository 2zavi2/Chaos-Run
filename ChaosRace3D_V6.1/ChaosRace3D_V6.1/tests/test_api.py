"""Integration suite: actual loopback HTTP/WebSocket server and HTTP-only mode."""
import asyncio, json, os, socket, subprocess, sys, time, urllib.request, urllib.error
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import server as game

def request(base,path,body=None,*,raw=None,ctype='application/json',method=None,status=200):
    if body is not None:raw=json.dumps(body).encode()
    req=urllib.request.Request(base+path,data=raw,method=method,headers={'Content-Type':ctype})
    try: resp=urllib.request.urlopen(req,timeout=5)
    except urllib.error.HTTPError as e:resp=e
    with resp:
        assert resp.status==status,(path,resp.status,status)
        assert resp.headers.get('X-Chaos-Version')=='6.1',path
        assert 'no-store' in resp.headers.get('Cache-Control',''),path
        data=resp.read()
        if path in ('/','/api.js?v=610','/engine.js?v=610','/game.js?v=610','/style.css?v=610') and status==200:return data
        assert resp.headers.get_content_type()=='application/json',(path,resp.headers)
        j=json.loads(data)
        if status>=400:assert isinstance(j['code'],str) and j['error']
        return j

async def socket_cases(base,token,race):
    import aiohttp
    async with aiohttp.ClientSession() as sess:
        async with sess.ws_connect(base+'/ws') as ws:
            await ws.send_json({'token':'unknown'})
            j=await ws.receive_json(timeout=3);assert j['code']=='SESSION_EXPIRED'
        async with sess.ws_connect(base+'/ws') as ws:
            await ws.send_json({'token':token})
            j=await ws.receive_json(timeout=3);assert j['ready'] and j['api']==2
            j=await ws.receive_json(timeout=3);assert j['state']['room']['raceId']==race
            await ws.send_str('not json')
            await ws.send_json(dict(x=0,z=1,seq=203,raceId=race,ping=True,sent=77))
            got_error=got_echo=got_ack=False
            deadline=time.monotonic()+3
            while time.monotonic()<deadline and not (got_error and got_echo and got_ack):
                j=await ws.receive_json(timeout=3)
                got_error|=bool(j.get('error'))
                got_echo|=j.get('echo')==77
                if 'state' in j:got_ack|=next(p for p in j['state']['room']['players'] if p['you'])['ack']==203
            assert got_error and got_echo and got_ack
            await ws.send_json(dict(x=0,z=0,seq=204,raceId=race))
        # Reconnect to same race, retain the authoritative input sequence.
        async with sess.ws_connect(base+'/ws') as ws:
            await ws.send_json({'token':token})
            assert (await ws.receive_json(timeout=3))['ready']
            j=await ws.receive_json(timeout=3)
            assert j['state']['room']['raceId']==race
            assert next(p for p in j['state']['room']['players'] if p['you'])['ack']>=203

def live(http_only):
    with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
    base=f'http://127.0.0.1:{port}'; env=dict(os.environ,PORT=str(port),PYTHONUNBUFFERED='1',CHAOS_HTTP_ONLY='1' if http_only else '0')
    proc=subprocess.Popen([sys.executable,str(ROOT/'server.py')],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env=env)
    try:
        for i in range(100):
            try:
                h=request(base,'/health');break
            except (OSError,AssertionError):time.sleep(.05)
        else:raise AssertionError('server did not start')
        assert h['ok'] and h['simulation'] and h['version']=='6.1' and h['api']==2
        html=request(base,'/');assert b'/api.js?v=610' in html and b'V6.1' in html
        for path in ['/api.js?v=610','/engine.js?v=610','/game.js?v=610','/style.css?v=610']:assert len(request(base,path))>100
        assert len(request(base,'/api/levels'))==14
        request(base,'/api/login',status=405);request(base,'/api/missing',status=404)
        request(base,'/api/missing',{},status=404);request(base,'/api/levels',{},status=405)
        request(base,'/api/login',raw=b'{broken',status=400)
        request(base,'/api/login',raw=b'[]',status=400)
        request(base,'/api/login',raw=b'{}',ctype='text/plain',status=415)
        request(base,'/api/login',raw=b' '*9000,status=413)
        request(base,'/api/login',{'name':[]},status=400)
        request(base,'/api/action',{'token':'wrong'},status=401)
        k='A'*48
        a=request(base,'/api/login',{'name':'HostTest','loginKey':k});ta=a['token']
        assert a['serverId']==h['serverId'] and a['state']['me']=='HostTest'
        assert request(base,'/api/login',{'name':'HostTest','loginKey':k})['token']==ta
        request(base,'/api/login',{'name':'hosttest'},status=409)
        b=request(base,'/api/login',{'name':'GuestTest','loginKey':'B'*48});tb=b['token']
        def action(t,act,status=200,**data):return request(base,'/api/action',dict(token=t,action=act,**data),status=status)
        a=action(ta,'create');code=a['room']['code']
        action(ta,'settings',private=True,rounds=1,bots=0,selected=0)
        action(tb,'join',403,code=code)
        action(ta,'invite',name='GuestTest')
        assert action(tb,'tick')['invites'][0]['code']==code
        b=action(tb,'join',code=code);assert len(b['room']['players'])==2
        action(tb,'settings',403,bots=1)
        action(ta,'settings',400,rounds=1.5)
        action(ta,'skin',skin=8);action(ta,'emote',emote=2)
        a=action(ta,'start');race=a['room']['raceId'];assert a['room']['phase']=='countdown'
        for i in range(65):
            a=action(ta,'tick');action(tb,'tick')
            if a['room']['phase']=='race':break
            time.sleep(.075)
        assert a['room']['phase']=='race'
        a=action(ta,'tick',seq=201,raceId=race,x=0,z=1)
        own=lambda d:next(p for p in d['room']['players'] if p['you'])
        assert own(a)['ack']==201
        a=action(ta,'tick',seq=200,raceId=race,reset=True);assert own(a)['ack']==201 and own(a)['falls']==0
        a=action(ta,'tick',seq=202,raceId='wrong',reset=True);assert own(a)['ack']==201
        a=action(ta,'tick',seq=202,raceId=race,reset=True);assert own(a)['ack']==202 and own(a)['falls']==1
        if not http_only:asyncio.run(socket_cases(base,ta,race))
        else:request(base,'/ws',status=426)
        assert request(base,'/api/login',{'name':'HostTest','token':ta})['state']['room']['raceId']==race
        assert action(ta,'lobby')['room']['phase']=='lobby'
        assert action(ta,'leave')['room'] is None
        assert action(tb,'tick')['room']['host']
        action(tb,'leave')
        assert action(tb,'tick')['room'] is None
        print(('HTTP-only' if http_only else 'HTTP + WebSocket')+': all live API, login, room, input and recovery checks passed.')
    finally:
        proc.terminate()
        try:out=proc.communicate(timeout=5)[0]
        except subprocess.TimeoutExpired:proc.kill();out=proc.communicate()[0]
        if b'Traceback' in out:print(out.decode(errors='replace'));raise AssertionError('server traceback')

def isolation():
    r=dict(code='TEST',players={'p':game.player('Tester')},phase='race',order=[0],round=0)
    with patch.object(game,'update_room',side_effect=RuntimeError('intentional test')),patch.object(game.traceback,'print_exc'):
        game.safe_update_room(r,0,1,1/60)
    assert r['phase']=='lobby' and r['notice'] and r['players']['p']['ground']
    print('Room fault isolation passed.')

if __name__=='__main__':
    isolation();live(False);live(True)
