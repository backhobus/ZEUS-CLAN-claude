/* ===== FAQ 게시판 (홈 FAQ 버튼) =====
 * 관리자가 관리자 페이지에서 올린 글을 카드 목록으로 보여주고, 카드를 누르면 글 전체를 보여준다.
 * 목록은 홈 화면의 다른 미리 로드(명예의 전당·매니저 모션)가 끝난 뒤 가볍게 미리 받아 둔다.
 * index.html 본문 스크립트보다 먼저 실행되어야 popstate(뒤로가기) 처리가 우선된다.
 */
(function(){
  'use strict';
  var API='/api/faq';
  function imgUrl(id){return '/api/faq-image?id='+encodeURIComponent(id);}
  var ICON={
    back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    user:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.2 2L4.5 13.6h5.6L9 22l9-12h-5.8z"/></svg>'
  };

  /* ---- DOM ---- */
  var root=document.createElement('div');
  root.id='faqView';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-label','FAQ');
  root.setAttribute('aria-hidden','true');
  root.innerHTML=
    '<div class="fq-scroll" id="fqScroll">'+
      '<button class="fq-back" id="fqBack" type="button" aria-label="뒤로가기">'+ICON.back+'</button>'+
      '<header class="fq-head"><h2 class="fq-title">FAQ</h2><p class="fq-sub">ZEUS CLAN · 자주 묻는 질문</p></header>'+
      '<div class="fq-grid" id="fqGrid"></div>'+
      '<div class="fq-msg" id="fqMsg" hidden></div>'+
    '</div>'+
    '<div class="fq-detail" id="fqDetail" hidden>'+
      '<button class="fq-back" id="fqDetailBack" type="button" aria-label="목록으로">'+ICON.back+'</button>'+
      '<article class="fq-art" id="fqArt"></article>'+
    '</div>';
  document.body.appendChild(root);
  var $=function(id){return root.querySelector('#'+id);};
  var grid=$('fqGrid'),msg=$('fqMsg'),scroller=$('fqScroll'),detail=$('fqDetail'),art=$('fqArt');

  /* ---- 데이터 ---- */
  var posts=null,loading=null,loadedAt=0;
  function load(){
    if(loading)return loading;
    loading=fetch(API,{headers:{'Accept':'application/json'},cache:'no-store'})
      .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok||!Array.isArray(j.posts))throw new Error('load');return j.posts;});})
      .then(function(list){posts=list;loadedAt=Date.now();return list;})
      .finally(function(){loading=null;});
    return loading;
  }

  /* ---- 렌더링 ---- */
  var dateFmt;
  try{dateFmt=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'});}catch(e){dateFmt=null;}
  function fmtDate(ms){
    var d=new Date(Number(ms)||0);
    return dateFmt?dateFmt.format(d):(d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일');
  }
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function meta(p){
    var m=el('div','fq-meta');
    var n=el('span','fq-nick');n.innerHTML=ICON.user;n.appendChild(document.createTextNode(p.nick||''));
    var t=el('time',null,fmtDate(p.createdAt));t.dateTime=new Date(Number(p.createdAt)||0).toISOString();
    m.appendChild(n);m.appendChild(t);return m;
  }
  function excerpt(body){
    var s=String(body||'').replace(/\s*\n\s*/g,' ').trim();
    return s.length>220?s.slice(0,220)+'…':s;
  }
  function card(p){
    var c=el('button','fq-card');c.type='button';
    var th=el('div','fq-thumb');
    if(p.images&&p.images.length){
      var im=document.createElement('img');
      im.alt='';im.loading='lazy';im.decoding='async';
      im.onload=function(){im.classList.add('ok');};
      im.onerror=function(){im.remove();th.appendChild(el('span','fq-ph','FAQ'));};
      im.src=imgUrl(p.images[0]);
      th.appendChild(im);
    }else{
      th.appendChild(el('span','fq-ph','FAQ'));
    }
    var b=el('div','fq-cbody');
    b.appendChild(el('h3','fq-ct',p.title||''));
    var ex=excerpt(p.body);if(ex)b.appendChild(el('p','fq-ex',ex));
    b.appendChild(meta(p));
    c.appendChild(th);c.appendChild(b);
    c.addEventListener('click',function(){openDetail(p);});
    return c;
  }
  function skeleton(n){
    grid.textContent='';
    for(var i=0;i<n;i++){
      var c=el('div','fq-card sk');c.appendChild(el('div','fq-thumb'));
      var b=el('div','fq-cbody');
      var a=el('div','fq-sk-line');a.style.width='80%';var d=el('div','fq-sk-line');d.style.width='95%';var e=el('div','fq-sk-line');e.style.width='60%';
      b.appendChild(a);b.appendChild(d);b.appendChild(e);c.appendChild(b);grid.appendChild(c);
    }
  }
  function showMsg(text,retry){
    msg.textContent='';msg.hidden=false;
    msg.appendChild(el('p',null,text));
    if(retry){var r=el('button',null,'다시 시도');r.type='button';r.addEventListener('click',refresh);msg.appendChild(r);}
  }
  function render(){
    msg.hidden=true;grid.textContent='';
    if(!posts||!posts.length){showMsg('아직 등록된 글이 없어요.');return;}
    var frag=document.createDocumentFragment();
    posts.forEach(function(p){frag.appendChild(card(p));});
    grid.appendChild(frag);
  }
  function refresh(){
    if(!posts){skeleton(8);msg.hidden=true;}
    load().then(render).catch(function(){
      if(!posts){grid.textContent='';showMsg('글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',true);}
    });
  }

  /* 본문: 줄바꿈 유지 + http(s) 링크만 클릭 가능하게 */
  function linkify(target,text){
    var re=/https?:\/\/[^\s<>"']+/g,last=0,m;
    while((m=re.exec(text))){
      if(m.index>last)target.appendChild(document.createTextNode(text.slice(last,m.index)));
      var url=m[0].replace(/[),.!?]+$/,'');
      var a=document.createElement('a');a.href=url;a.textContent=url;a.target='_blank';a.rel='noopener noreferrer';
      target.appendChild(a);
      last=m.index+url.length;re.lastIndex=last;
    }
    if(last<text.length)target.appendChild(document.createTextNode(text.slice(last)));
  }
  function openDetail(p){
    art.textContent='';
    art.appendChild(el('h1',null,p.title||''));
    art.appendChild(meta(p));
    if(p.images&&p.images.length){
      var box=el('div','fq-imgs');
      p.images.forEach(function(id,i){
        var im=document.createElement('img');im.alt='';im.decoding='async';im.loading=i<2?'eager':'lazy';im.src=imgUrl(id);
        im.onerror=function(){im.remove();};
        box.appendChild(im);
      });
      art.appendChild(box);
    }
    var t=el('div','fq-text');linkify(t,String(p.body||''));art.appendChild(t);
    detail.hidden=false;detail.scrollTop=0;
    try{history.pushState({[STATE]:2},'',location.href);}catch(e){}
    setTimeout(function(){try{$('fqDetailBack').focus({preventScroll:true});}catch(e){}},30);
  }
  function closeDetailNow(){detail.hidden=true;art.textContent='';}

  /* ---- 열기/닫기 + 뒤로가기 ---- */
  var STATE='__zeusFaq',isOpen=false,lastFocus=null;
  function open(){
    if(isOpen)return;
    isOpen=true;lastFocus=document.activeElement;
    root.classList.add('open');root.setAttribute('aria-hidden','false');
    document.body.classList.add('faq-open');
    if(posts)render();
    if(!posts||Date.now()-loadedAt>60000)refresh();
    scroller.scrollTop=0;
    try{history.pushState({[STATE]:1},'',location.href);}catch(e){}
    setTimeout(function(){if(isOpen&&window.__zeusHomeHold)window.__zeusHomeHold(true);},350);
    setTimeout(function(){try{$('fqBack').focus({preventScroll:true});}catch(e){}},50);
  }
  function closeNow(){
    if(!isOpen)return;
    isOpen=false;closeDetailNow();
    root.classList.remove('open');root.setAttribute('aria-hidden','true');
    document.body.classList.remove('faq-open');
    if(window.__zeusHomeHold)window.__zeusHomeHold(false);
    if(lastFocus&&lastFocus.focus){try{lastFocus.focus({preventScroll:true});}catch(e){}}
  }
  function goBack(){
    if(history.state&&history.state[STATE]){try{history.back();return;}catch(e){}}
    if(!detail.hidden)closeDetailNow();else closeNow();
  }
  window.addEventListener('popstate',function(e){
    if(!isOpen)return;
    e.stopImmediatePropagation();
    var st=history.state&&history.state[STATE];
    if(!detail.hidden&&st!==2){closeDetailNow();if(!st)closeNow();}
    else if(!st)closeNow();
  });
  $('fqBack').addEventListener('click',goBack);
  $('fqDetailBack').addEventListener('click',goBack);
  document.addEventListener('keydown',function(e){if(isOpen&&e.key==='Escape'){e.preventDefault();goBack();}});

  function bind(){var b=document.getElementById('goFaq');if(b)b.addEventListener('click',open);}
  if(document.getElementById('goFaq'))bind();else document.addEventListener('DOMContentLoaded',bind,{once:true});

  /* 목록 미리 받기: 매니저 모션 예열이 끝난 뒤(또는 늦어도 홈 접속 15초 후) 한 번 */
  var prefetched=false;
  function prefetch(){if(prefetched||posts)return;prefetched=true;load().catch(function(){prefetched=false;});}
  window.addEventListener('zeus:motionwarm',function(){setTimeout(prefetch,500);},{once:true});
  window.addEventListener('load',function(){setTimeout(prefetch,15000);},{once:true});

  window.__zeusFaq={open:open,close:goBack};
})();
