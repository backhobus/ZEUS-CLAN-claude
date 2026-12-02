/* ===== 매니저 모션 플레이어 =====
 * 홈 화면 접속 시 5개 모션(motion/*.html)을 숨겨진 iframe으로 차례대로 미리 로드해 두고,
 * 매니저 버튼을 누르면 즉시 재생한다. 각 모션은 motion/zeus-bridge.js 로 play/pause/replay 제어.
 * 이 스크립트는 index.html 본문 스크립트보다 먼저(동기) 실행되어야 popstate 처리가 우선된다.
 */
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

  /* ---- 플레이어가 열려 있는 동안 홈 화면 애니메이션(번개·후광 등 rAF 루프) 일시정지 ----
   * 이 스크립트가 본문 스크립트보다 먼저 실행되므로, 홈 화면 코드는 아래 래퍼를 사용하게 된다. */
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
  /* 다른 전체 화면(FAQ 등)에서도 홈 애니메이션을 멈출 수 있게 공개 */
  window.__zeusHomeHold=function(on){if(on)holdHome=true;else if(!isOpen)releaseHome();};

  /* ---- DOM ---- */
  var root=document.createElement('div');
  root.id='mgrPlayer';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-label','매니저 모션');
  root.setAttribute('aria-hidden','true');
  root.innerHTML=
    '<div class="mp-stage" id="mpStage"></div>'+
    '<button class="mp-btn mp-back" id="mpBack" type="button" aria-label="뒤로가기">'+ICON.back+'뒤로</button>'+
    '<button class="mp-btn mp-replay" id="mpReplay" type="button" aria-label="다시보기">'+ICON.replay+'다시보기</button>'+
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

  /* ---- 미리 로드 ---- */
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
  /* 홈 화면이 버벅이지 않도록 무거운 작업을 한 번에 하나씩만 진행한다.
   * 순서: 홈 로드 → 명예의 전당 첫 이미지 묶음 → 모션 1개씩(로드+예열 완료 후 다음) → 명예의 전당 나머지
   * - 사용자가 화면을 만지는 중이면 다음 모션 로드를 잠시 미룬다.
   * - 플레이어가 열려 있으면 재생이 끊기지 않도록 다른 모션 로드를 멈춘다. */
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
      if(isOpen){setTimeout(wait,1000);return;}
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
      setTimeout(next,25000); /* 예열 신호가 안 와도 다음 파일은 계속 */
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

  /* ---- 재생 제어 ---- */
  function send(i,cmd){
    var f=frames[i];if(!f)return;
    var post=function(){try{f.contentWindow.postMessage({zeus:cmd},location.origin);}catch(e){}};
    post();
    /* 아직 로드 중이면 load 후 한 번 더 보냄 (브리지가 늦게 준비되는 경우) */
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

  /* ---- 열기/닫기 + 뒤로가기(브라우저/안드로이드) ---- */
  var STATE='__zeusMgrPlayer',lastFocus=null;
  function open(){
    if(isOpen)return;
    isOpen=true;lastFocus=document.activeElement;
    root.classList.add('open');root.setAttribute('aria-hidden','false');
    document.body.classList.add('mgr-open');
    select(cur,true);
    try{history.pushState({[STATE]:true},'',location.href);}catch(e){}
    setTimeout(function(){if(isOpen)holdHome=true;},400); /* 페이드인이 끝난 뒤 홈 애니메이션 정지 */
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
  /* index.html의 popstate 처리보다 먼저 등록되어, 플레이어가 열려 있을 때는 여기서 끝낸다 */
  window.addEventListener('popstate',function(e){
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
  /* 탭이 숨겨지면 재생 중인 모션도 멈춤 */
  document.addEventListener('visibilitychange',function(){
    if(!isOpen)return;
    send(cur,document.hidden?'pause':'play');
  });

  function bind(){
    var btn=document.getElementById('goManager');
    if(btn)btn.addEventListener('click',open);
  }
  if(document.getElementById('goManager'))bind();
  else document.addEventListener('DOMContentLoaded',bind,{once:true});

  /* 로드 완료 표시 (send의 재전송 판단용) */
  stage.addEventListener('load',function(e){if(e.target&&e.target.tagName==='IFRAME')e.target.__zLoaded=true;},true);

  window.__zeusManagerPlayer={open:open,close:close,select:select};
})();
