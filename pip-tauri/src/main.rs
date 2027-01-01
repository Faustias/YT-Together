#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Deserialize;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use tauri::{WebviewUrl, WebviewWindowBuilder};

#[cfg(windows)]
use windows_sys::Win32::Foundation::{HWND, POINT, RECT};
#[cfg(windows)]
use windows_sys::Win32::Graphics::Dwm::{
    DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_WINDOW_CORNER_PREFERENCE,
};
#[cfg(windows)]
use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
#[cfg(windows)]
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetCursorPos, GetWindowLongPtrW, GetWindowRect, IsIconic, SetLayeredWindowAttributes,
    SetWindowLongPtrW, SetWindowPos, ShowWindow, GWL_EXSTYLE, GWL_STYLE, HWND_TOPMOST,
    LWA_ALPHA, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SW_RESTORE,
    WS_BORDER, WS_CAPTION, WS_DLGFRAME, WS_EX_APPWINDOW, WS_EX_LAYERED, WS_EX_NOACTIVATE,
    WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_EX_TRANSPARENT, WS_MINIMIZEBOX, WS_THICKFRAME,
};

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct DynOpacity {
    #[serde(default)]
    enabled: bool,
    #[serde(default = "def_hover")]
    hover_opacity: f64,
    #[serde(default = "def_idle")]
    idle_opacity: f64,
    #[serde(default = "def_true")]
    in_lock: bool,
    #[serde(default)]
    in_unlocked: bool,
}

fn def_hover() -> f64 { 0.25 }
fn def_idle() -> f64 { 0.95 }
fn def_true() -> bool { true }

impl Default for DynOpacity {
    fn default() -> Self {
        Self { enabled: false, hover_opacity: 0.25, idle_opacity: 0.95, in_lock: true, in_unlocked: false }
    }
}

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct PipConfig {
    #[serde(default = "def_op")]
    opacity: f64,
    #[serde(default)]
    dynamic_opacity: DynOpacity,
    #[serde(default)]
    hotkeys: HashMap<String, String>,
}

fn def_op() -> f64 { 0.92 }

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ServerPipState {
    #[serde(default)]
    locked: bool,
    #[serde(default)]
    close_requested: bool,
    config: Option<PipConfig>,
}

#[cfg(windows)]
fn vk_from_name(name: &str) -> Option<i32> {
    let n = name.trim().to_uppercase();
    match n.as_str() {
        "CTRL" | "CONTROL" => Some(0x11),
        "ALT" => Some(0x12),
        "SHIFT" => Some(0x10),
        "SPACE" => Some(0x20),
        "UP" => Some(0x26),
        "DOWN" => Some(0x28),
        "LEFT" => Some(0x25),
        "RIGHT" => Some(0x27),
        "PERIOD" | "." => Some(0xBE),
        "COMMA" | "," => Some(0xBC),
        _ if n.len() == 1 => {
            let c = n.as_bytes()[0];
            if (b'A'..=b'Z').contains(&c) || (b'0'..=b'9').contains(&c) { Some(c as i32) } else { None }
        }
        _ if n.starts_with('F') => n[1..].parse::<i32>().ok().filter(|v| (1..=12).contains(v)).map(|v| 0x6F + v),
        _ => None,
    }
}

#[cfg(windows)]
fn is_combo_pressed(combo: &str) -> bool {
    let parts: Vec<&str> = combo.split('+').map(|s| s.trim()).filter(|s| !s.is_empty()).collect();
    if parts.is_empty() { return false; }
    for p in parts {
        let Some(vk) = vk_from_name(p) else { return false; };
        let down = unsafe { (GetAsyncKeyState(vk) as u16 & 0x8000) != 0 };
        if !down { return false; }
    }
    true
}

#[cfg(windows)]
fn is_vk_down(vk: i32) -> bool {
    unsafe { (GetAsyncKeyState(vk) as u16 & 0x8000) != 0 }
}

#[cfg(windows)]
fn apply_borderless_style(hwnd: HWND, locked: bool, alpha: u8, frame_changed: bool) {
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
        SetWindowLongPtrW(
            hwnd,
            GWL_STYLE,
            style & !((WS_CAPTION | WS_THICKFRAME | WS_BORDER | WS_DLGFRAME | WS_MINIMIZEBOX) as isize),
        );

        let mut ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        ex &= !(WS_EX_APPWINDOW as isize);
        ex |= (WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_LAYERED | WS_EX_NOACTIVATE) as isize;
        if locked {
            ex |= WS_EX_TRANSPARENT as isize;
        } else {
            ex &= !(WS_EX_TRANSPARENT as isize);
        }
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex);
        SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA);
        let mut flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
        if frame_changed {
            flags |= SWP_FRAMECHANGED;
        }
        SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, flags);

        let pref: i32 = 2; // DWMWCP_ROUND
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE as u32,
            &pref as *const i32 as *const std::ffi::c_void,
            std::mem::size_of::<i32>() as u32,
        );
        let border_none: u32 = 0xFFFFFFFE; // DWMWA_COLOR_NONE (eliminates white border!)
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_BORDER_COLOR as u32,
            &border_none as *const u32 as *const std::ffi::c_void,
            std::mem::size_of::<u32>() as u32,
        );
    }
}

fn build_yt_pip_init_script(server_url: &str) -> String {
    format!(
        r#"(()=>{{
if(window.__ytPipInit)return;window.__ytPipInit=true;
const API='{0}';
// Brave-style YouTube AdBlock: ytInitialPlayerResponse trap + ad URL block + /player JSON strip + instant skip
let __ytAdblockOn=true;
fetch(API+'/api/pip/state').then(r=>r.ok?r.json():null).then(s=>{{if(s&&s.config&&s.config.adblock===false)__ytAdblockOn=false;}}).catch(()=>{{}});
const __stripAds=(obj)=>{{
  if(!obj||typeof obj!=='object')return obj;
  try{{
    delete obj.adPlacements;delete obj.playerAds;delete obj.adSlots;delete obj.adBreakHeartbeatParams;
    if(obj.playerResponse&&typeof obj.playerResponse==='object'){{
      delete obj.playerResponse.adPlacements;delete obj.playerResponse.playerAds;delete obj.playerResponse.adSlots;delete obj.playerResponse.adBreakHeartbeatParams;
    }}
  }}catch{{}}
  return obj;
}};
const __origJsonParse=JSON.parse;
JSON.parse=function(text,reviver){{
  const res=__origJsonParse.call(this,text,reviver);
  try{{
    if(__ytAdblockOn&&res&&typeof res==='object'){{
      if(res.adPlacements||res.playerAds||res.adSlots||res.playerResponse?.adPlacements)__stripAds(res);
    }}
  }}catch{{}}
  return res;
}};
const __isAdUrl=(u)=>/doubleclick\.net|googlesyndication\.com|googleadservices\.com|\/pagead\/|\/api\/stats\/ads|\/ptracking|\/get_midroll_info/i.test(String(u||''));
const __origFetch=window.fetch;
if(typeof __origFetch==='function'){{
  window.fetch=async function(...args){{
    const u=typeof args[0]==='string'?args[0]:(args[0]?.url||'');
    if(__ytAdblockOn&&__isAdUrl(u))return new Response('',{{status:200}});
    const resp=await __origFetch.apply(this,args);
    try{{
      if(__ytAdblockOn&&/\/youtubei\/v1\/(player|next)\b/i.test(u)){{
        const txt=await resp.clone().text();
        if(txt&&(txt.includes('adPlacements')||txt.includes('playerAds')||txt.includes('adSlots'))){{
          const j=__stripAds(JSON.parse(txt));
          return new Response(JSON.stringify(j),{{status:resp.status,statusText:resp.statusText,headers:resp.headers}});
        }}
      }}
    }}catch{{}}
    return resp;
  }};
}}
let __wasAd=false,__preAdMuted=false;
setInterval(()=>{{
  if(!__ytAdblockOn)return;
  const p=document.querySelector('.html5-video-player');
  const v=document.querySelector('video.html5-main-video')||document.querySelector('video');
  const isAd=Boolean(p&&(p.classList.contains('ad-showing')||p.classList.contains('ad-interrupting')));
  if(isAd){{
    if(!__wasAd&&v){{__wasAd=true;__preAdMuted=v.muted;}}
    const sk=document.querySelector('.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern,.ytp-ad-skip-button-slot button,button[class*="skip-ad"]');
    if(sk){{try{{sk.click();sk.dispatchEvent(new MouseEvent('click',{{bubbles:true,cancelable:true}}));}}catch{{}}}}
    if(v){{
      try{{v.muted=true;v.playbackRate=16;if(Number.isFinite(v.duration)&&v.duration>0)v.currentTime=Math.max(0,v.duration-0.05);}}catch{{}}
    }}
  }}else if(__wasAd){{
    __wasAd=false;
    if(v){{try{{v.muted=__preAdMuted;v.playbackRate=1;}}catch{{}}}}
  }}
}},160);
const injectCss=()=>{{
  if(document.getElementById('__yt-pip-css'))return;
  const s=document.createElement('style');s.id='__yt-pip-css';
  s.textContent=`
    html,body{{margin:0!important;padding:0!important;background:#000!important;overflow:hidden!important;scrollbar-width:none!important;}}
    ::-webkit-scrollbar{{display:none!important;}}
    ytd-masthead,#masthead-container,#secondary,#below,#comments,tp-yt-app-drawer,#guide,ytd-browse,ytd-ad-slot-renderer,ytd-in-feed-ad-layout-renderer,ytd-banner-promo-renderer,ytd-promoted-sparkles-web-renderer,ytd-display-ad-renderer,ytd-companion-slot-renderer,#masthead-ad,.ytp-ad-overlay-container,.ytp-ad-message-container,.ytp-endscreen-content,.ytp-ce-element{{display:none!important;}}
    .html5-video-player{{
      position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;
      max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;
      background:#000!important;z-index:2147483000!important;
    }}
    .html5-video-container{{width:100%!important;height:100%!important;}}
    video.html5-main-video{{
      position:absolute!important;top:0!important;left:0!important;
      width:100vw!important;height:100vh!important;object-fit:contain!important;
    }}
    html.__yt-locked .ytp-chrome-top,html.__yt-locked .ytp-chrome-bottom,html.__yt-locked .ytp-gradient-top,html.__yt-locked .ytp-gradient-bottom,html.__yt-locked .ytp-bezel,html.__yt-locked #__yt-pip-pill{{opacity:0!important;pointer-events:none!important;}}
    #__yt-pip-pill{{
      position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2147483646;
      display:flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;
      background:rgba(14,16,24,0.88);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.2);
      color:#fff;font:600 11px/1 Segoe UI,sans-serif;opacity:0;transition:opacity 0.16s;
    }}
    body:hover #__yt-pip-pill,html.__yt-hold #__yt-pip-pill{{opacity:1;}}
    #__yt-pip-pill button{{border:none;background:rgba(255,255,255,0.12);color:#fff;border-radius:6px;padding:3px 7px;cursor:pointer;font:inherit;transition:background 0.14s,box-shadow 0.14s;}}
    #__yt-pip-pill button:hover{{background:rgba(255,255,255,0.24);}}
    #__yt-pip-pill button.on{{background:#ff0033!important;color:#fff!important;box-shadow:0 0 10px rgba(255,0,51,0.55);}}
    #__yt-pip-pill button.lock-on{{background:#f59e0b!important;color:#111!important;box-shadow:0 0 10px rgba(245,158,11,0.55);}}
    #__yt-pip-pill input[type=range]{{width:64px;accent-color:#ff0033;cursor:pointer;}}
    .__yt-corner{{position:fixed;width:22px;height:22px;z-index:2147483645;display:grid;place-items:center;border-radius:6px;background:rgba(14,16,24,0.82);border:1px solid rgba(255,255,255,0.25);color:#fff;font:700 12px/1 Segoe UI,sans-serif;pointer-events:none;opacity:0;transition:opacity 0.12s;}}
    .__yt-corner.vis{{opacity:1;}}
    .__yt-c-tl{{top:4px;left:4px;}}.__yt-c-tr{{top:4px;right:4px;}}.__yt-c-bl{{bottom:4px;left:4px;}}.__yt-c-br{{bottom:4px;right:4px;}}
    @keyframes __ytTgFly{{0%{{opacity:0;transform:translate(0,14px) scale(0.5)}}16%{{opacity:1;transform:translate(calc(var(--d,0px)*0.25),-34px) scale(1.15)}}80%{{opacity:1}}100%{{opacity:0;transform:translate(var(--d,0px),-220px) scale(0.95)}}}}
  `;
  (document.head||document.documentElement).appendChild(s);
}};
const syncPillUi=(st)=>{{
  if(!st)return;
  const bDyn=document.getElementById('__yt-dyn');
  const bLock=document.getElementById('__yt-lock');
  const rng=document.getElementById('__yt-op');
  if(bDyn)bDyn.classList.toggle('on',Boolean(st.config?.dynamicOpacity?.enabled));
  if(bLock){{
    bLock.classList.toggle('lock-on',Boolean(st.locked));
    bLock.textContent=st.locked?'🔒':'🔓';
  }}
  if(rng&&typeof st.config?.opacity==='number'){{
    const pct=String(Math.round(st.config.opacity*100));
    if(document.activeElement!==rng)rng.value=pct;
  }}
}};
const ensurePill=()=>{{
  if(document.getElementById('__yt-pip-pill')||!document.body)return;
  const pill=document.createElement('div');pill.id='__yt-pip-pill';
  const mkBtn=(id,txt,title)=>{{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=txt;b.title=title;return b;}};
  const bDyn=mkBtn('__yt-dyn','◐ Dyn','Dynamic Opacity');
  const rng=document.createElement('input');rng.id='__yt-op';rng.type='range';rng.min='15';rng.max='100';rng.value='92';rng.title='Opacity';
  const bLock=mkBtn('__yt-lock','🔓','Lock / Unlock');
  const bBack=mkBtn('__yt-back','↩ App','Return to App');
  const bClose=mkBtn('__yt-close','✕','Close PiP');
  pill.append(bDyn,rng,bLock,bBack,bClose);
  document.body.appendChild(pill);
  // Corner resize indicator arrows (visible only when cursor approaches corner)
  const corners=[['tl','↖'],['tr','↗'],['bl','↙'],['br','↘']].map(([k,ch])=>{{
    const d=document.createElement('div');d.className='__yt-corner __yt-c-'+k;d.textContent=ch;document.body.appendChild(d);return {{k,d}};
  }});
  document.addEventListener('mousemove',(e)=>{{
    if(document.documentElement.classList.contains('__yt-locked')&&!document.documentElement.classList.contains('__yt-hold')){{
      corners.forEach(c=>c.d.classList.remove('vis'));return;
    }}
    const w=window.innerWidth,h=window.innerHeight,m=32;
    const nearL=e.clientX<=m,nearR=e.clientX>=w-m,nearT=e.clientY<=m,nearB=e.clientY>=h-m;
    corners[0].d.classList.toggle('vis',nearL&&nearT);
    corners[1].d.classList.toggle('vis',nearR&&nearT);
    corners[2].d.classList.toggle('vis',nearL&&nearB);
    corners[3].d.classList.toggle('vis',nearR&&nearB);
  }});
  document.addEventListener('mouseleave',()=>corners.forEach(c=>c.d.classList.remove('vis')));
  // Prevent pause/click when user finishes dragging the PiP window!
  let mdX=0,mdY=0,didDrag=false;
  window.addEventListener('mousedown',(e)=>{{if(e.button===0){{mdX=e.screenX;mdY=e.screenY;didDrag=false;}}}},true);
  window.addEventListener('mousemove',(e)=>{{if(e.buttons&1){{if(Math.hypot(e.screenX-mdX,e.screenY-mdY)>5)didDrag=true;}}}},true);
  window.addEventListener('click',(e)=>{{if(didDrag&&!e.target?.closest?.('#__yt-pip-pill')){{e.preventDefault();e.stopPropagation();didDrag=false;}}}},true);

  bDyn.onclick=()=>fetch(API+'/api/pip/state').then(r=>r.json()).then(st=>fetch(API+'/api/pip/config',{{method:'PATCH',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{dynamicOpacity:{{enabled:!st.config?.dynamicOpacity?.enabled}}}})}})).then(r=>r.json()).then(syncPillUi);
  rng.oninput=(e)=>fetch(API+'/api/pip/config',{{method:'PATCH',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{opacity:Number(e.target.value)/100}})}});
  bLock.onclick=()=>fetch(API+'/api/pip/lock',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:'{{}}'}}).then(r=>r.json()).then(syncPillUi);
  bBack.onclick=()=>{{
    const v=document.querySelector('video.html5-main-video')||document.querySelector('video');
    fetch(API+'/api/pip/command',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{command:'return_to_app',videoId:getVidId(),currentTime:v?v.currentTime:0}})}});
  }};
  bClose.onclick=()=>{{
    const v=document.querySelector('video.html5-main-video')||document.querySelector('video');
    fetch(API+'/api/pip/command',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{command:'close',currentTime:v?v.currentTime:0}})}});
  }};
  fetch(API+'/api/pip/state').then(r=>r.ok?r.json():null).then(syncPillUi).catch(()=>{{}});
}};
setInterval(()=>{{fetch(API+'/api/pip/state').then(r=>r.ok?r.json():null).then(syncPillUi).catch(()=>{{}});}},900);
// Keep PiP strictly a pure video player (never show YouTube home feed - show Empty if no video!)
setInterval(()=>{{
  injectCss();
  ensurePill();
  if(location.hostname.includes('youtube.com')&&location.pathname==='/'){{
    location.replace(API+'/pip-empty.html');
  }}
}},600);

// Live Watch Together + Bidirectional Main-Page Sync inside YouTube PiP!
let lastVid='',lastPaused=null,lastPush=0,lastCmdId=0,suppressUntil=0,boundVid=null;
const getVidId=()=>{{
  try{{
    const u=new URL(location.href);
    const v=u.searchParams.get('v');if(v)return v;
    const m=u.pathname.match(/\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{{11}})/);
    return m?m[1]:'';
  }}catch{{return '';}}
}};
const pushPipState=(extra={{}})=>{{
  const v=document.querySelector('video.html5-main-video')||document.querySelector('video');
  const vid=getVidId();
  if(!v||!vid)return;
  lastVid=vid;lastPaused=Boolean(v.paused);lastPush=Date.now();
  const title=(document.querySelector('h1.ytd-watch-metadata')?.textContent||document.title.replace(/ - YouTube$/i,'')).trim().slice(0,180);
  fetch(API+'/api/yt/live-state',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{videoId:vid,title,paused:Boolean(v.paused),currentTime:v.currentTime||0,duration:v.duration||0,source:'yt-pip',...extra}})}}).catch(()=>{{}});
}};
setInterval(()=>{{
  const v=document.querySelector('video.html5-main-video')||document.querySelector('video');
  const vid=getVidId();
  if(!v||!vid)return;
  if(boundVid!==v){{
    boundVid=v;
    v.addEventListener('seeked',()=>{{if(Date.now()>=suppressUntil)pushPipState({{seek:true}});}});
    v.addEventListener('pause',()=>{{if(Date.now()>=suppressUntil)pushPipState({{pauseChanged:true}});}});
    v.addEventListener('play',()=>{{if(Date.now()>=suppressUntil)pushPipState({{pauseChanged:true}});}});
  }}
  const now=Date.now();
  const pauseChanged=now>=suppressUntil&&lastPaused!==null&&Boolean(v.paused)!==lastPaused;
  if(vid!==lastVid||pauseChanged||now-lastPush>=1100){{
    pushPipState({{pauseChanged}});
  }}
}},650);

setInterval(()=>{{
  fetch(API+'/api/yt/live-cmd?since='+lastCmdId).then(r=>r.ok?r.json():null).then(d=>{{
    if(!d||!Array.isArray(d.commands)||d.commands.length===0)return;
    lastCmdId=d.latestId||lastCmdId;
    for(const c of d.commands){{
      if(c.target&&c.target!=='all'&&c.target!=='yt-pip')continue;
      const v=document.querySelector('video.html5-main-video')||document.querySelector('video');
      if(c.cmd==='empty'){{
        if(v){{try{{v.pause();}}catch{{}}}}
        if(!location.href.includes('/pip-empty.html'))location.replace(API+'/pip-empty.html');
      }}else if(c.cmd==='open_video'&&c.videoId&&c.videoId!==getVidId()){{
        suppressUntil=Date.now()+2000;
        const sec=Math.max(0,Math.floor(Number(c.currentTime)||0));
        location.href='https://www.youtube.com/watch?v='+encodeURIComponent(c.videoId)+(sec>1?'&t='+sec+'s':'');
      }}else if(c.cmd==='playback'&&v){{
        suppressUntil=Date.now()+1000;
        if(typeof c.currentTime==='number'&&Number.isFinite(c.currentTime)){{
          const diff=c.currentTime-(v.currentTime||0);
          if(c.seek||Math.abs(diff)>2.4){{try{{v.currentTime=c.currentTime;v.playbackRate=1;}}catch{{}}}}
          else if(!c.paused&&Math.abs(diff)>0.4){{v.playbackRate=diff>0?1.08:0.93;}}
          else{{v.playbackRate=1;}}
        }}
        if(c.paused){{try{{v.pause();}}catch{{}}lastPaused=true;}}
        else{{try{{v.play().catch(()=>{{}});}}catch{{}}lastPaused=false;}}
      }}else if(c.cmd==='reaction'&&c.emoji){{
        const el=document.createElement('div');
        const lp=16+Math.random()*68,dr=Math.round((Math.random()-0.5)*70);
        el.style.cssText='position:fixed;bottom:48px;left:'+lp+'%;z-index:2147483647;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:2px;--d:'+dr+'px;animation:__ytTgFly 2.2s cubic-bezier(0.16,1,0.3,1) forwards;';
        const em=document.createElement('span');em.style.cssText='font-size:30px;filter:drop-shadow(0 3px 10px rgba(0,0,0,0.8));';em.textContent=String(c.emoji);
        const who=document.createElement('span');who.style.cssText='font-size:10px;font-weight:700;color:#fff;background:rgba(11,12,16,0.8);padding:1px 6px;border-radius:999px;font-family:Segoe UI,sans-serif;';who.textContent=String(c.senderName||'');
        el.append(em,who);(document.body||document.documentElement).appendChild(el);
        setTimeout(()=>el.remove(),2250);
      }}
    }}
  }}).catch(()=>{{}});
}},450);
}})();"#,
        server_url
    )
}

fn main() {
    let target_url = std::env::var("YT_PIP_URL").unwrap_or_else(|_| "https://www.youtube.com/".to_string());
    let server_url = std::env::var("YT_SERVER_URL").unwrap_or_else(|_| "http://127.0.0.1:47842".to_string());
    let data_dir = std::env::var("YT_WEBVIEW_DATA_DIR").ok();

    tauri::Builder::default()
        .setup(move |app| {
            let parsed: tauri::Url = target_url.parse().unwrap_or_else(|_| "https://www.youtube.com/".parse().unwrap());
            let mut builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(parsed))
                .title("YouTube PiP")
                .inner_size(512.0, 288.0)
                .decorations(false)
                .always_on_top(true)
                .resizable(true)
                .shadow(false)
                .background_color(tauri::window::Color(0, 0, 0, 255))
                .initialization_script(&build_yt_pip_init_script(&server_url));
            if let Some(ref d) = data_dir {
                builder = builder.data_directory(PathBuf::from(d));
            }
            let win = builder.build()?;

            #[cfg(windows)]
            {
                let hwnd_val = win.hwnd().map(|h| h.0 as isize).unwrap_or(0);
                let win_clone = win.clone();
                let srv = server_url.clone();
                let state_arc = Arc::new(Mutex::new((false, 0.92f64, DynOpacity::default(), HashMap::<String, String>::new())));
                let st_poll = state_arc.clone();

                // Config poll thread
                thread::spawn(move || loop {
                    if let Ok(resp) = ureq::get(&format!("{}/api/pip/state", srv)).timeout(Duration::from_secs(2)).call() {
                        if let Ok(st) = resp.into_json::<ServerPipState>() {
                            if st.close_requested {
                                std::process::exit(0);
                            }
                            if let Ok(mut g) = st_poll.lock() {
                                g.0 = st.locked;
                                if let Some(cfg) = st.config {
                                    g.1 = cfg.opacity;
                                    g.2 = cfg.dynamic_opacity;
                                    g.3 = cfg.hotkeys;
                                }
                            }
                        }
                    }
                    thread::sleep(Duration::from_millis(260));
                });

                // 60Hz Win32 loop: Lock, Dynamic Opacity, Global Hotkeys, Hold+LMB Drag / Hold+RMB Resize
                thread::spawn(move || {
                    let hwnd = hwnd_val as HWND;
                    let mut last_locked = false;
                    let mut last_alpha: u8 = 235;
                    let mut last_hold = false;
                    let mut last_hk: HashMap<String, Instant> = HashMap::new();
                    let mut drag_anchor: Option<(i32, i32, i32, i32)> = None;
                    let mut resize_anchor: Option<(i32, i32, i32, i32, i32, i32, u8)> = None; // (sx,sy,wl,wt,sw,sh,corner: 0=RMB,1=TL,2=TR,3=BL,4=BR)
                    let mut last_topmost = Instant::now();

                    apply_borderless_style(hwnd, false, 235, true);

                    loop {
                        // Immune to Win+D & Minimize All Windows!
                        unsafe {
                            if IsIconic(hwnd) != 0 {
                                ShowWindow(hwnd, SW_RESTORE);
                                SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                            } else if last_topmost.elapsed() >= Duration::from_millis(500) {
                                SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                                last_topmost = Instant::now();
                            }
                        }
                        let (locked, base_op, dyn_op, hks) = state_arc.lock().map(|g| g.clone()).unwrap_or((false, 0.92, DynOpacity::default(), HashMap::new()));
                        let hold_bind = hks.get("dragResize").map(|s| s.as_str()).unwrap_or("Ctrl+Alt");
                        let holding = is_combo_pressed(hold_bind);

                        let mut pt = POINT { x: 0, y: 0 };
                        let mut rc = RECT { left: 0, top: 0, right: 0, bottom: 0 };
                        unsafe {
                            GetCursorPos(&mut pt);
                            GetWindowRect(hwnd, &mut rc);
                        }
                        let hovered = pt.x >= rc.left && pt.x <= rc.right && pt.y >= rc.top && pt.y <= rc.bottom;

                        // Dynamic Opacity
                        let use_dyn = dyn_op.enabled && ((locked && dyn_op.in_lock) || (!locked && dyn_op.in_unlocked));
                        let target_op = if holding {
                            1.0
                        } else if use_dyn {
                            if hovered { dyn_op.hover_opacity } else { dyn_op.idle_opacity }
                        } else {
                            base_op
                        };
                        let alpha = (target_op.clamp(0.05, 1.0) * 255.0).round() as u8;
                        let eff_locked = locked && !holding;

                        if eff_locked != last_locked || alpha != last_alpha {
                            apply_borderless_style(hwnd, eff_locked, alpha, false);
                            if eff_locked != last_locked {
                                let _ = win_clone.eval(if eff_locked {
                                    "document.documentElement.classList.add('__yt-locked');"
                                } else {
                                    "document.documentElement.classList.remove('__yt-locked');"
                                });
                            }
                            last_locked = eff_locked;
                            last_alpha = alpha;
                        }

                        if holding != last_hold {
                            let _ = win_clone.eval(if holding {
                                "document.documentElement.classList.add('__yt-hold');"
                            } else {
                                "document.documentElement.classList.remove('__yt-hold');"
                            });
                            last_hold = holding;
                        }

                        // Drag & Resize:
                        // 1. In Unlocked mode (OR while holding bind): LMB near any corner resizes; LMB anywhere in body moves (without holding bind!).
                        // 2. While holding bind: RMB also resizes freely.
                        let lmb = is_vk_down(0x01);
                        let rmb = is_vk_down(0x02);
                        let can_interact = !eff_locked;
                        let rel_x = pt.x - rc.left;
                        let rel_y = pt.y - rc.top;
                        let win_w = rc.right - rc.left;
                        let win_h = rc.bottom - rc.top;
                        let in_top_pill = rel_y < 42 && rel_x > 36 && rel_x < (win_w - 36);
                        let in_bottom_bar = rel_y > (win_h - 46) && rel_x > 36 && rel_x < (win_w - 36);
                        let cm = 28;
                        let corner: u8 = if rel_x <= cm && rel_y <= cm { 1 }
                            else if rel_x >= win_w - cm && rel_y <= cm { 2 }
                            else if rel_x <= cm && rel_y >= win_h - cm { 3 }
                            else if rel_x >= win_w - cm && rel_y >= win_h - cm { 4 }
                            else { 0 };

                        if let Some((sx, sy, wl, wt, sw, sh, mode)) = resize_anchor {
                            let active_btn = if mode == 0 { holding && rmb } else { lmb };
                            if active_btn {
                                let dx = pt.x - sx;
                                let dy = pt.y - sy;
                                let (nx, ny, nw, nh) = match mode {
                                    1 => { // Top-Left
                                        let nw = (sw - dx).clamp(240, 1600);
                                        let nh = (sh - dy).clamp(135, 900);
                                        (wl + (sw - nw), wt + (sh - nh), nw, nh)
                                    }
                                    2 => { // Top-Right
                                        let nw = (sw + dx).clamp(240, 1600);
                                        let nh = (sh - dy).clamp(135, 900);
                                        (wl, wt + (sh - nh), nw, nh)
                                    }
                                    3 => { // Bottom-Left
                                        let nw = (sw - dx).clamp(240, 1600);
                                        let nh = (sh + dy).clamp(135, 900);
                                        (wl + (sw - nw), wt, nw, nh)
                                    }
                                    _ => { // Bottom-Right or Hold+RMB
                                        let nw = (sw + dx).clamp(240, 1600);
                                        let nh = (sh + dy).clamp(135, 900);
                                        (wl, wt, nw, nh)
                                    }
                                };
                                unsafe { SetWindowPos(hwnd, HWND_TOPMOST, nx, ny, nw, nh, SWP_NOACTIVATE); }
                            } else {
                                resize_anchor = None;
                            }
                        } else if can_interact && hovered && lmb && corner != 0 && drag_anchor.is_none() {
                            resize_anchor = Some((pt.x, pt.y, rc.left, rc.top, win_w, win_h, corner));
                        } else if holding && rmb && hovered && drag_anchor.is_none() {
                            resize_anchor = Some((pt.x, pt.y, rc.left, rc.top, win_w, win_h, 0));
                        }

                        if resize_anchor.is_none() {
                            if let Some((sx, sy, wl, wt)) = drag_anchor {
                                if lmb {
                                    let nx = wl + (pt.x - sx);
                                    let ny = wt + (pt.y - sy);
                                    if (pt.x - sx).abs() > 3 || (pt.y - sy).abs() > 3 {
                                        unsafe { SetWindowPos(hwnd, HWND_TOPMOST, nx, ny, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE); }
                                    }
                                } else {
                                    drag_anchor = None;
                                }
                            } else if can_interact && lmb && hovered && corner == 0 && !in_top_pill && !in_bottom_bar {
                                drag_anchor = Some((pt.x, pt.y, rc.left, rc.top));
                            }
                        }

                        // Global Hotkeys (debounced 280ms)
                        let mut check_hk = |key: &str, default_combo: &str| -> bool {
                            let combo = hks.get(key).map(|s| s.as_str()).unwrap_or(default_combo);
                            if !is_combo_pressed(combo) { return false; }
                            let now = Instant::now();
                            if let Some(prev) = last_hk.get(key) {
                                if now.duration_since(*prev) < Duration::from_millis(320) { return false; }
                            }
                            last_hk.insert(key.to_string(), now);
                            true
                        };

                        if check_hk("closeAll", "Ctrl+Alt+X") {
                            let _ = ureq::post(&format!("{}/api/pip/command", server_url)).send_json(serde_json::json!({"command":"close"}));
                            std::process::exit(0);
                        }
                        if check_hk("lock", "Ctrl+Alt+L") {
                            let _ = ureq::post(&format!("{}/api/pip/lock", server_url)).send_json(serde_json::json!({}));
                        }
                        if check_hk("playPause", "Ctrl+Alt+Space") {
                            let _ = win_clone.eval("(()=>{const v=document.querySelector('video.html5-main-video')||document.querySelector('video');if(v){if(v.paused)v.play();else v.pause();}})();");
                        }
                        if check_hk("seekFwd", "Ctrl+Alt+Period") {
                            let _ = win_clone.eval("(()=>{const v=document.querySelector('video.html5-main-video')||document.querySelector('video');if(v)v.currentTime+=10;})();");
                        }
                        if check_hk("seekBack", "Ctrl+Alt+Comma") {
                            let _ = win_clone.eval("(()=>{const v=document.querySelector('video.html5-main-video')||document.querySelector('video');if(v)v.currentTime=Math.max(0,v.currentTime-10);})();");
                        }
                        if check_hk("next", "Ctrl+Alt+Right") {
                            let _ = ureq::post(&format!("{}/api/pip/command", server_url)).send_json(serde_json::json!({"command":"next"}));
                        }
                        if check_hk("prev", "Ctrl+Alt+Left") {
                            let _ = ureq::post(&format!("{}/api/pip/command", server_url)).send_json(serde_json::json!({"command":"prev"}));
                        }

                        thread::sleep(Duration::from_millis(16));
                    }
                });
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running YouTube PiP");
}
