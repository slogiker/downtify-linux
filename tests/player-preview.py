"""Chromium smoke against the actual built UI with a mocked Tauri bridge."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

fixture = r'''(() => {
const tracks=['Blue Current','Heat Haze','Canopy Signal'].map((title,i)=>({id:`t${i}`,title,file:title,artist:'Marin Vale',artists:['Marin Vale'],album:'Cobalt Hours',album_artist:'Marin Vale',album_id:'a',artist_id:'r',track_number:i+1,duration:186,has_cover:false,added:0,playlists:[],local_path:null,liked:false,orphaned:false}));
const summary={tracks:3,local_tracks:0,albums:1,artists:1,playlists:0,cursor:1,last_sync:1760000000};
const settings={paired:true,username:'demo',server_name:'Downtify',server_url:'http://127.0.0.1',mini:false,keep_played:false,stream_quality:'original'};
window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener(){}};
window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:'main'},currentWebview:{label:'main'}},transformCallback:()=>1,unregisterCallback(){},convertFileSrc:()=>location.origin+'/__fixture/__downtify_route__',async invoke(cmd){switch(cmd){case 'get_settings':return settings; case 'server_status':return {online:true,paired:true,user:{username:'demo'}}; case 'library_summary':return summary; case 'sync_library':return {full:false,upserted:0,deleted:0,summary}; case 'get_player_state':return {queue:tracks,cursor:0,position:72,volume:.7}; case 'list_tracks':return tracks; case 'list_albums':case 'recent_albums':case 'list_playlists':case 'list_artists':return []; case 'get_lyrics':return {synced:'[00:04]An ocean in the quiet\n[01:10]Blue current under the night\n[01:15]Follow the morning light',plain:'',source:'server'}; case 'plugin:event|listen':return 1; default:return null; }}};
})();'''

with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=root/'dist')) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 820,'height':520},user_agent='Mozilla/5.0 (X11; Linux x86_64)')
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script(fixture)
        page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
        page.goto(url)
        page.get_by_role('button',name='Open Now Playing').click()
        modal=page.get_by_role('dialog',name='Now Playing')
        assert modal.is_visible()
        modal.get_by_role('button',name='Blue current under the night').wait_for()
        assert modal.locator('p.on').inner_text()=='Blue current under the night'
        modal.get_by_role('button',name='Show lyrics later').click()
        assert modal.get_by_role('button',name='+0.1 s').is_visible()
        modal.get_by_role('button',name='Karaoke view').click()
        assert modal.locator('.np-karaoke').count()==1
        modal.get_by_role('button',name='Up next').click()
        assert modal.get_by_role('button',name='Heat Haze Marin Vale').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
        page.keyboard.press('Escape')
        modal.wait_for(state='detached')
        page.get_by_role('button',name='Sleep timer',exact=True).click()
        timer=page.get_by_role('dialog',name='Sleep timer')
        timer.get_by_role('button',name='15 min',exact=True).click()
        assert timer.get_by_text('Pausing in',exact=False).is_visible()
        timer.get_by_role('button',name='Cancel timer').click()
        assert timer.get_by_text('Pause playback after:').is_visible()
        timer.get_by_role('button',name='30 min',exact=True).click()
        timer.get_by_role('button',name='Close').click()
        assert page.get_by_role('button',name='Sleep timer active').is_visible()
        assert not errors, errors
        print('PASS: Now Playing, synced lyrics, timing, karaoke, Up next, Escape, timer start/cancel, 820px layout')
    server.shutdown()
