(function(){
  'use strict';
  var MANAGERS=[
    {name:'KIM',src:'motion/kim.html'},
    {name:'LUCKY_STRIKE',src:'motion/lucky-strike.html'},
    {name:'Black Sapphire',src:'motion/black-sapphire.html'},
    {name:'Artemis',src:'motion/artemis.html'},
    {name:'ARIZ',src:'motion/ariz.html'}
  ];
  var ICON={
    back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    replay:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.6h4.6"/></svg>',
    prev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>',
    next:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>'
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
    '<div class="mp-stage" id="mpStage"></div>'+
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
    b.addEventListener('click',function(){select(i);});
    list.appendChild(b);return b;
  });

  var frames=new Array(MANAGERS.length),played=new Array(MANAGERS.length);
  function ensureFrame(i){
    if(frames[i])return frames[i];
    var f=document.createElement('iframe');
    f.src=MANAGERS[i].src;
    f.title=MANAGERS[i].name+' 모션';
    f.setAttribute('tabindex','-1');
    f.setAttribute('aria-hidden','true');
    f.setAttribute('loading','eager');
    stage.appendChild(f);
    frames[i]=f;
    return f;
  }
  var idle=window.requestIdleCallback||function(cb){return setTimeout(cb,200);};
  var lastInput=0,preloadIdx=0,preloadStarted=false,preloadBusy=false,preloadDone=false;
  ['pointerdown','touchstart','wheel','scroll','keydown'].forEach(function(t){
    window.addEventListener(t,function(){lastInput=Date.now();},{passive:true,capture:true});
  });
  var warmWaiters={};
  window.addEventListener('message',function(e){
    if(e.origin!==location.origin||!e.data||e.data.zeusEvt!=='warm')return;
    for(var i=0;i<frames.length;i++){
      if(frames[i]&&frames[i].contentWindow===e.source){frames[i].__zWarm=true;if(warmWaiters[i])warmWaiters[i]();}
    }
  });
  function whenCalm(cb){
    var wait=function(){
      if(isOpen||holdHome||(window.__zeusClan&&window.__zeusClan.isOpen())){setTimeout(wait,1000);return;}
      var quiet=Date.now()-lastInput;
      if(quiet<1200){setTimeout(wait,1200-quiet);return;}
      idle(function(){cb();},{timeout:1500});
    };
    wait();
  }
  function preloadNext(){
    if(preloadBusy)return;
    while(preloadIdx<MANAGERS.length&&frames[preloadIdx]&&frames[preloadIdx].__zWarm)preloadIdx++;
    if(preloadIdx>=MANAGERS.length){
      if(!preloadDone){preloadDone=true;window.dispatchEvent(new Event('zeus:motionwarm'));}
      return;
    }
    var i=preloadIdx;
    preloadBusy=true;
    whenCalm(function(){
      var f=ensureFrame(i),done=false;
      var next=function(){
        if(done)return;done=true;delete warmWaiters[i];
        f.__zWarm=true;preloadBusy=false;preloadIdx=i+1;
        setTimeout(preloadNext,700);
      };
      if(f.__zWarm){next();return;}
      warmWaiters[i]=next;
      setTimeout(next,25000);
    });
  }
  function startPreload(){
    if(preloadStarted)return;
    preloadStarted=true;
    setTimeout(preloadNext,800);
  }
  if(window.__zeusHallWarm)startPreload();
  window.addEventListener('zeus:hallwarm',startPreload,{once:true});
  window.addEventListener('load',function(){setTimeout(startPreload,6000);},{once:true});

  function send(i,cmd){
    var f=frames[i];if(!f)return;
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
    var f=ensureFrame(i);
    f.classList.add('on');
    send(i,played[i]?'replay':'play');
    played[i]=true;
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
    select(cur,true);
    try{history.pushState({[STATE]:true},'',location.href);}catch(e){}
    setTimeout(function(){if(isOpen)holdHome=true;},400);
    setTimeout(function(){try{root.querySelector('#mpBack').focus({preventScroll:true});}catch(e){}},50);
  }
  function closeNow(){
    if(!isOpen)return;
    isOpen=false;
    send(cur,'pause');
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
  root.querySelector('#mpReplay').addEventListener('click',function(){send(cur,'replay');played[cur]=true;});
  root.querySelector('#mpPrev').addEventListener('click',function(){select(cur-1);});
  root.querySelector('#mpNext').addEventListener('click',function(){select(cur+1);});
  document.addEventListener('keydown',function(e){
    if(!isOpen)return;
    if(e.key==='Escape'){e.preventDefault();close();}
    else if(e.key==='ArrowLeft'){e.preventDefault();select(cur-1);}
    else if(e.key==='ArrowRight'){e.preventDefault();select(cur+1);}
  });
  document.addEventListener('visibilitychange',function(){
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
    if(btn)btn.addEventListener('click',function(){if(isAdmin())openClan();else open();});
  }
  if(document.getElementById('goManager'))bind();
  else document.addEventListener('DOMContentLoaded',bind,{once:true});

  stage.addEventListener('load',function(e){if(e.target&&e.target.tagName==='IFRAME')e.target.__zLoaded=true;},true);

  window.__zeusManagerPlayer={open:open,close:close,select:select};
})();
