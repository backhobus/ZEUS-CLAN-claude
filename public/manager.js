(function(){
  'use strict';
  var MANAGERS=[
    {name:'KIM',src:'motion/kim.html?v=5',rec:2},
    {name:'LUCKY_STRIKE',src:'motion/lucky-strike.html?v=4',rec:1},
    {name:'Black Sapphire',src:'motion/black-sapphire.html?v=5',rec:2},
    {name:'Artemis',src:'motion/artemis.html?v=4',rec:1},
    {name:'ARIZ',src:'motion/ariz.html?v=5',rec:1}
  ];
  function icon(w,d){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';}
  var ICON={
    back:icon(2.2,'<path d="M15 5l-7 7 7 7"/>'),
    replay:icon(2.1,'<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.6h4.6"/>'),
    prev:icon(2.4,'<path d="M14.5 6l-6 6 6 6"/>'),
    next:icon(2.4,'<path d="M9.5 6l6 6-6 6"/>')
  };

  var homeRAF=window.requestAnimationFrame.bind(window),homeCAF=window.cancelAnimationFrame.bind(window);
  var held=new Map(),heldSeq=0,holdHome=false;
  window.requestAnimationFrame=function(cb){
    if(!holdHome)return homeRAF(cb);
    var id=-(++heldSeq);held.set(id,cb);return id;
  };
  window.cancelAnimationFrame=function(id){
    if(id<0)held.delete(id);else homeCAF(id);
  };
  function releaseHome(){
    holdHome=false;
    var cbs=Array.from(held.values());held.clear();
    cbs.forEach(function(cb){homeRAF(cb);});
  }
  window.__zeusHomeHold=function(on){if(on)holdHome=true;else if(!isOpen)releaseHome();};

  var root=document.createElement('div');
  root.id='mgrPlayer';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-label','매니저 모션');
  root.setAttribute('aria-hidden','true');
  root.innerHTML=
    '<div class="mp-stage" id="mpStage"></div><i class="mp-wait" aria-hidden="true"></i>'+
    '<button class="mp-btn mp-back" id="mpBack" type="button" aria-label="뒤로가기">'+ICON.back+'</button>'+
    '<button class="mp-btn mp-replay" id="mpReplay" type="button" aria-label="다시보기">'+ICON.replay+'</button>'+
    '<nav class="mp-bar" aria-label="매니저 선택">'+
      '<button class="mp-arrow" id="mpPrev" type="button" aria-label="이전 매니저">'+ICON.prev+'</button>'+
      '<div class="mp-list" id="mpList"></div>'+
      '<button class="mp-arrow" id="mpNext" type="button" aria-label="다음 매니저">'+ICON.next+'</button>'+
    '</nav>';
  document.body.appendChild(root);
  var stage=root.querySelector('#mpStage'),list=root.querySelector('#mpList');
  var chips=MANAGERS.map(function(m,i){
    var b=document.createElement('button');
    b.type='button';b.className='mp-chip';b.textContent=m.name;b.setAttribute('aria-current','false');
    b.addEventListener('pointerdown',function(){prep(i);});
    b.addEventListener('click',function(){select(i);});
    list.appendChild(b);return b;
  });

  var frames=new Array(MANAGERS.length),played=new Array(MANAGERS.length),recent=[];
  var small=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4||matchMedia('(pointer:coarse)').matches;
  function drop(k){
    var f=frames[k];if(!f)return;
    f.remove();
    if(f.__zVid){f.__zGone=true;f.pause();f.removeAttribute('src');f.load();if(f.__zUrl)URL.revokeObjectURL(f.__zUrl);}
    frames[k]=undefined;played[k]=false;
  }
  var checked=0;
  function fresh(){
    if(Date.now()-checked<60000)return Promise.resolve();
    checked=Date.now();
    return fetch('manager.js',{cache:'no-cache'}).then(function(r){return r.ok?r.text():'';}).then(function(t){
      var re=/\{name:'([^']+)',src:'([^']+)',rec:(\d+)\}/g,m;
      while((m=re.exec(t)))MANAGERS.forEach(renew,m);
    }).catch(function(){checked=0;});
  }
  function renew(g,i){
    if(g.name!==this[1]||(g.src===this[2]&&g.rec===+this[3]))return;
    g.src=this[2];g.rec=+this[3];prepped[i]=false;
    if(!frames[i])return;
    if(!isOpen||cur!==i){drop(i);return;}
    frames[i].__zOld=true;
    if(!frames[i].__zWarm)select(i,true);
  }
  function trim(i){
    recent=recent.filter(function(k){return k!==i;});recent.push(i);
    while((small||lite)&&recent.length>2)drop(recent.shift());
  }

  var lite=null,noVideo=[],apple=/Apple/.test(navigator.vendor||''),tall=matchMedia('(orientation:portrait)');
  function keep(k,v){try{sessionStorage.setItem(k,v);}catch(e){}}
  function kept(k){try{return sessionStorage.getItem(k);}catch(e){return null;}}
  function gpuName(){
    var n=kept('zeusGpu');
    if(n!==null)return n;
    n='';
    try{
      var g=document.createElement('canvas').getContext('webgl2'),x=g.getExtension('WEBGL_debug_renderer_info');
      n=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER)||'');
      var l=g.getExtension('WEBGL_lose_context');if(l)l.loseContext();
    }catch(e){}
    keep('zeusGpu',n);
    return n;
  }
  function isLite(){
    if(lite!==null)return lite;
    if(kept('zeusLite')||/[?&]lite\b/.test(location.search))return lite=true;
    var n=gpuName();
    lite=!n||(navigator.hardwareConcurrency||8)<=2||(navigator.deviceMemory||8)<=2||(!/or similar/i.test(n)&&(
      /swiftshader|llvmpipe|softpipe|basic render|software|gma|mali-(4|t)|mali-g(31|51|52)\b|adreno\D*[345]\d\d|sgx|rogue ge8/i.test(n)||
      (/intel/i.test(n)&&/hd graphics(?! *(5[1-9]\d|6\d\d)\b)/i.test(n))));
    return lite;
  }
  function useVideo(i){return isLite()&&!noVideo[i];}
  function videoUrl(i){return MANAGERS[i].src.replace(/^motion\/(.+)\.html.*/,'motion/video/$1'+(tall.matches?'-p':'')+'.mp4?v='+MANAGERS[i].rec);}
  function blobUrl(u){return fetch(u).then(function(r){if(!r.ok)throw new Error('video');return r.blob();}).then(function(b){return URL.createObjectURL(new Blob([b],{type:'video/mp4'}));});}
  function run(v){
    var p=v.play();
    if(p&&p.catch)p.catch(function(e){
      if(e&&e.name==='NotAllowedError')root.addEventListener('pointerdown',function(){if(isOpen&&frames[cur]===v)v.play();},{once:true});
    });
  }
  function jump(v,t){v.currentTime=Math.min(t,Math.max(0,v.duration-.05));}
  function toLive(i){
    if(!frames[i]||!frames[i].__zVid)return;
    var on=frames[i].classList.contains('on');
    noVideo[i]=true;drop(i);
    if(on&&isOpen&&cur===i)select(i,true);
  }
  function makeVideo(i,url){
    var v=document.createElement('video');
    v.__zVid=true;v.muted=true;v.defaultMuted=true;v.playsInline=true;v.preload='auto';
    v.setAttribute('muted','');v.setAttribute('playsinline','');v.setAttribute('disablepictureinpicture','');
    v.setAttribute('tabindex','-1');v.setAttribute('aria-hidden','true');
    var ok=function(){v.__zWarm=true;waiting();};
    v.addEventListener('canplay',ok);v.addEventListener('playing',ok);
    v.addEventListener('waiting',function(){v.__zWarm=false;waiting();});
    v.addEventListener('error',function(){if(!v.__zGone&&v.getAttribute('src'))toLive(i);});
    v.__zTall=tall.matches;
    if(url){v.__zUrl=url;v.src=url;}
    else if(apple)blobUrl(videoUrl(i)).then(function(u){
      if(v.__zGone){URL.revokeObjectURL(u);return;}
      v.__zUrl=u;v.src=u;if(v.__zPlay&&isOpen&&cur===i)run(v);
    },function(){toLive(i);});
    else v.src=videoUrl(i);
    return v;
  }
  function follow(i){
    var f=frames[i],here=function(){return frames[i]===f&&cur===i&&isOpen;};
    blobUrl(videoUrl(i)).then(function(u){
      if(!here()){URL.revokeObjectURL(u);return;}
      var v=makeVideo(i,u);
      var toss=function(){v.__zGone=true;v.remove();URL.revokeObjectURL(u);};
      var tell=function(c){if(here())f.contentWindow.postMessage({zeus:c},location.origin);};
      v.addEventListener('loadeddata',function(){tell('pause');jump(v,f.contentWindow.__zel()+.05);},{once:true});
      v.addEventListener('error',function(){if(frames[i]!==f)return;toss();tell('play');});
      v.addEventListener('seeked',function(){
        if(!here()){toss();return;}
        f.remove();frames[i]=v;v.classList.add('on');v.__zPlay=true;run(v);
      },{once:true});
      stage.insertBefore(v,f);
    },function(){});
  }
  function turn(){
    frames.forEach(function(v,i){
      if(!v||!v.__zVid)return;
      v.classList.toggle('turn',v.__zTall!==tall.matches);
      if(v.__zTall===tall.matches)return;
      var to=tall.matches;
      blobUrl(videoUrl(i)).then(function(u){
        if(v.__zGone||tall.matches!==to||v.__zTall===to){URL.revokeObjectURL(u);return;}
        var t=v.currentTime,go=!v.paused&&!v.ended,old=v.__zUrl;
        v.__zUrl=u;v.__zTall=to;v.src=u;v.classList.remove('turn');
        v.addEventListener('loadedmetadata',function(){jump(v,t);if(go)run(v);},{once:true});
        if(old)URL.revokeObjectURL(old);
      },function(){});
    });
  }
  if(tall.addEventListener)tall.addEventListener('change',turn);else if(tall.addListener)tall.addListener(turn);
  var canPrep=!!(window.chrome||navigator.userAgentData)&&!!window.Worker&&!!window.OffscreenCanvas,prepped=[];
  function shaderFile(i){return MANAGERS[i].src.replace(/^motion\/(.+)\.html/,'$1.json');}
  function prep(i){
    if(!canPrep||prepped[i]||frames[i]||useVideo(i))return;
    prepped[i]=true;
    try{
      var w=new Worker('motion/shader-worker.js?v=3'),end=function(){w.terminate();};
      w.onmessage=end;w.onerror=end;
      w.postMessage(shaderFile(i));
    }catch(e){}
  }
  function ensureFrame(i){
    if(frames[i]&&(frames[i].__zOld||(!frames[i].__zVid&&useVideo(i))))drop(i);
    if(frames[i])return frames[i];
    var f;
    if(useVideo(i))f=makeVideo(i);
    else{
      f=document.createElement('iframe');
      f.src=MANAGERS[i].src;
      f.title=MANAGERS[i].name+' 모션';
      f.setAttribute('tabindex','-1');
      f.setAttribute('aria-hidden','true');
      f.setAttribute('loading','eager');
    }
    stage.appendChild(f);
    return frames[i]=f;
  }
  var idle=window.requestIdleCallback||function(cb){return setTimeout(cb,200);};
  var lastInput=0,preloadStarted=false;
  ['pointerdown','touchstart','wheel','scroll','keydown'].forEach(function(t){
    window.addEventListener(t,function(){lastInput=Date.now();},{passive:true,capture:true});
  });
  function waiting(){root.classList.toggle('waiting',isOpen&&!(frames[cur]&&frames[cur].__zWarm));}
  window.addEventListener('message',function(e){
    if(e.origin!==location.origin||!e.data||(e.data.zeusEvt!=='warm'&&e.data.zeusEvt!=='slow'))return;
    for(var i=0;i<frames.length;i++){
      if(!frames[i]||frames[i].contentWindow!==e.source)continue;
      if(e.data.zeusEvt==='warm'){frames[i].__zWarm=true;frames[i].__zAt=Date.now();waiting();}
      else if(!noVideo[i]){
        lite=true;keep('zeusLite','1');
        if(cur!==i||!isOpen)continue;
        if(frames[i].__zAt&&e.source.__zel()>8)follow(i);else select(i,true);
      }
    }
  });
  function whenCalm(cb){
    var wait=function(){
      if(isOpen||holdHome||(window.__zeusClan&&window.__zeusClan.isOpen())){setTimeout(wait,1000);return;}
      var quiet=Date.now()-lastInput;
      if(quiet<2500){setTimeout(wait,2500-quiet);return;}
      idle(function(){cb();},{timeout:1500});
    };
    wait();
  }
  function fetchAhead(i){
    var net=navigator.connection;
    if(i>=MANAGERS.length||(net&&net.saveData)||isLite())return;
    if(frames[i]){fetchAhead(i+1);return;}
    whenCalm(function(){
      var next=function(){setTimeout(function(){fetchAhead(i+1);},600);};
      var get=function(u){return fetch(u,{priority:'low'}).then(function(r){return r.arrayBuffer();});};
      Promise.all([get(MANAGERS[i].src),canPrep?get('motion/shaders/'+shaderFile(i)):0]).then(next,next);
    });
  }
  function startPreload(){
    if(preloadStarted)return;
    preloadStarted=true;
    setTimeout(function(){window.dispatchEvent(new Event('zeus:motionwarm'));fresh().then(function(){fetchAhead(0);});},1500);
  }
  if(window.__zeusHallWarm)startPreload();
  window.addEventListener('zeus:hallwarm',startPreload,{once:true});
  window.addEventListener('load',function(){setTimeout(startPreload,6000);},{once:true});

  function send(i,cmd){
    var f=frames[i];if(!f)return;
    if(f.__zVid){
      f.__zPlay=cmd!=='pause';
      if(cmd==='pause')f.pause();
      else if(f.getAttribute('src')){
        if(cmd==='replay'&&f.currentTime>0)f.currentTime=0;
        if(cmd==='replay'||!f.ended)run(f);
      }
      return;
    }
    var post=function(){try{f.contentWindow.postMessage({zeus:cmd},location.origin);}catch(e){}};
    post();
    if(cmd!=='pause'&&!f.__zLoaded){
      f.addEventListener('load',function(){if(cur===i&&isOpen)post();},{once:true});
    }
  }
  var cur=0,isOpen=false;
  function select(i,force){
    i=(i+MANAGERS.length)%MANAGERS.length;
    if(i===cur&&!force&&isOpen)return;
    if(frames[cur]&&cur!==i){send(cur,'pause');frames[cur].classList.remove('on');}
    cur=i;
    prep(i);
    var f=ensureFrame(i);trim(i);
    f.classList.add('on');
    send(i,played[i]?'replay':'play');
    played[i]=true;waiting();
    chips.forEach(function(c,k){c.setAttribute('aria-current',k===i?'true':'false');});
    var c=chips[i],over=list.scrollWidth>list.clientWidth+1;
    list.classList.toggle('scrollable',over);
    if(c&&over){
      list.scrollLeft=c.offsetLeft-(list.clientWidth-c.offsetWidth)/2;
    }
  }

  var STATE='__zeusMgrPlayer',lastFocus=null;
  function open(){
    if(isOpen)return;
    isOpen=true;lastFocus=document.activeElement;
    root.classList.add('open');root.setAttribute('aria-hidden','false');
    document.body.classList.add('mgr-open');
    chips[cur].setAttribute('aria-current','true');waiting();
    fresh();prep(cur);
    if(frames[cur])select(cur,true);
    else setTimeout(function(){if(isOpen&&!frames[cur])select(cur,true);},380);
    try{history.pushState({[STATE]:true},'',location.href);}catch(e){}
    setTimeout(function(){if(isOpen)holdHome=true;},400);
    setTimeout(function(){try{root.querySelector('#mpBack').focus({preventScroll:true});}catch(e){}},50);
  }
  function closeNow(){
    if(!isOpen)return;
    isOpen=false;
    send(cur,'pause');waiting();
    releaseHome();
    root.classList.remove('open');root.setAttribute('aria-hidden','true');
    document.body.classList.remove('mgr-open');
    if(lastFocus&&lastFocus.focus){try{lastFocus.focus({preventScroll:true});}catch(e){}}
  }
  function close(){
    if(!isOpen)return;
    if(history.state&&history.state[STATE]){try{history.back();return;}catch(e){}}
    closeNow();
  }
  window.addEventListener('popstate',function(e){
    var clan=window.__zeusClan;
    if(clan&&clan.isOpen()){e.stopImmediatePropagation();clan.onPop();return;}
    if(!isOpen)return;
    e.stopImmediatePropagation();
    closeNow();
  });

  root.querySelector('#mpBack').addEventListener('click',close);
  root.querySelector('#mpReplay').addEventListener('click',function(){if(frames[cur]&&(frames[cur].__zOld||(!frames[cur].__zVid&&useVideo(cur)))){select(cur,true);return;}send(cur,'replay');played[cur]=true;});
  root.querySelector('#mpPrev').addEventListener('click',function(){select(cur-1);});
  root.querySelector('#mpNext').addEventListener('click',function(){select(cur+1);});
  document.addEventListener('keydown',function(e){
    if(!isOpen)return;
    if(e.key==='Escape'){e.preventDefault();close();}
    else if(e.key==='ArrowLeft'){e.preventDefault();select(cur-1);}
    else if(e.key==='ArrowRight'){e.preventDefault();select(cur+1);}
  });
  window.addEventListener('pageshow',function(e){if(e.persisted)fresh();});
  document.addEventListener('visibilitychange',function(){
    if(!document.hidden)fresh();
    if(!isOpen)return;
    send(cur,document.hidden?'pause':'play');
  });

  function isAdmin(){
    try{var s=JSON.parse(localStorage.getItem('zeusFaqMember')||'null');return !!(s&&typeof s.token==='string'&&s.isAdmin);}catch(e){return false;}
  }
  var clanWait=null;
  function load(tag,attrs){
    return new Promise(function(res,rej){
      var n=document.createElement(tag);Object.keys(attrs).forEach(function(k){n[k]=attrs[k];});
      n.onload=function(){res();};n.onerror=function(){n.remove();rej(new Error('load'));};
      document.head.appendChild(n);
    });
  }
  function openClan(){
    if(window.__zeusClan){window.__zeusClan.open();return;}
    if(!clanWait){
      clanWait=Promise.all([load('link',{rel:'stylesheet',href:'clan-admin.css'}),load('script',{src:'clan-admin.js'})])
        .catch(function(e){clanWait=null;throw e;});
    }
    clanWait.then(function(){if(window.__zeusClan)window.__zeusClan.open();},function(){open();});
  }
  function bind(){
    var btn=document.getElementById('goManager');
    if(!btn)return;
    ['pointerenter','pointerdown','focus'].forEach(function(t){btn.addEventListener(t,function(){if(!isAdmin())prep(cur);});});
    btn.addEventListener('click',function(){if(isAdmin())openClan();else open();});
  }
  if(document.getElementById('goManager'))bind();
  else document.addEventListener('DOMContentLoaded',bind,{once:true});

  stage.addEventListener('load',function(e){if(e.target&&e.target.tagName==='IFRAME')e.target.__zLoaded=true;},true);

  window.__zeusManagerPlayer={open:open,close:close,select:select};
})();
