(function(){
  'use strict';
  var API='/api/faq',STORE='zeusFaqMember',MANAGE='/guide-manage/',OG_IMG='/ZEUSog.png';
  function imgUrl(id){return '/api/faq-image?id='+encodeURIComponent(id);}
  function videoUrl(id){return '/api/faq-video?id='+encodeURIComponent(id);}
  var COLORS={white:1,red:1,orange:1,yellow:1,green:1,aqua:1,blue:1,pink:1,black:1,silver:1,gray:1,maroon:1,purple:1,fuchsia:1,lime:1,olive:1,navy:1,teal:1};
  var SIZES={1:1,2:1,4:1,5:1,6:1};
  function ytThumb(v){return 'https://i.ytimg.com/vi/'+encodeURIComponent(v)+'/hqdefault.jpg';}
  var ICON={
    back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    user:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.2 2L4.5 13.6h5.6L9 22l9-12h-5.8z"/></svg>',
    play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13.5a4.5 4.5 0 0 0 6.4.4l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10.5a4.5 4.5 0 0 0-6.4-.4l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>',
    eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    heart:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 2.9 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.4h2c.8-1.2 2.3-2.4 4.4-2.4 3.7 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>',
    heartO:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.3-9-8.7C1.6 8.1 3.5 5 6.7 5c2 0 3.5 1.1 4.3 2.4h2C13.8 6.1 15.3 5 17.3 5c3.2 0 5.1 3.1 3.7 6.3C19 15.7 12 20 12 20z"/></svg>',
    chat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z"/></svg>',
    bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>'
  };
  var ID_RE=/^[a-zA-Z0-9_-]{6,200}$/,PARAM='guide',OLD_PARAM='faq';
  var MSG={
    wrong_login:'UID나 비밀번호가 맞지 않거나, 가입 중인 클랜원이 아니에요.',
    ip_locked:'비밀번호가 일치하지 않습니다. 나중에 다시 시도해주세요.',
    pw_format:'비밀번호는 숫자 4자리로 정해 주세요.',
    pw_mismatch:'새 비밀번호와 확인이 서로 달라요.',
    pw_same:'지금 비밀번호나 0000과 다른 번호로 정해 주세요.',
    wrong_code:'코드가 맞지 않아요.',
    code_expired:'코드가 만료됐어요. [코드 다시 받기]를 눌러 주세요.',
    too_many_tries:'코드를 여러 번 틀렸어요. [코드 다시 받기]를 눌러 주세요.',
    too_soon:'코드는 5분에 한 번 받을 수 있어요. 이미 받은 코드를 입력해 주세요.',
    locked:'오늘 코드를 너무 많이 틀렸어요. 내일 다시 시도해 주세요.',
    mail_busy:'지금은 메일을 보낼 수 없어요. 잠시 후 다시 시도해 주세요.',
    comment_empty:'내용을 입력해 주세요.',
    comment_too_long:'2000자까지 쓸 수 있어요.',
    comment_too_fast:'조금 뒤에 다시 등록해 주세요.',
    comment_not_found:'삭제됐거나 찾을 수 없는 댓글이에요.',
    forbidden:'권한이 없어요.',
    not_found:'삭제됐거나 찾을 수 없는 글이에요.',
    network:'인터넷 연결을 확인해 주세요.',
    service_not_configured:'서버 설정이 완료되지 않았어요.'
  };
  function errText(code){return MSG[code]||'처리하지 못했어요. 잠시 후 다시 시도해 주세요.';}

  var session=null;
  try{session=JSON.parse(localStorage.getItem(STORE)||'null');}catch(e){session=null;}
  if(!session||typeof session.token!=='string')session=null;
  function saveSession(s){session=s;try{if(s)localStorage.setItem(STORE,JSON.stringify(s));else localStorage.removeItem(STORE);}catch(e){}}
  var checked=false;

  var root=document.createElement('div');
  root.id='faqView';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-label','클랜 가이드');
  root.setAttribute('aria-hidden','true');
  root.innerHTML=
    '<div class="fq-scroll" id="fqScroll">'+
      '<button class="fq-back" id="fqBack" type="button" aria-label="뒤로가기">'+ICON.back+'</button>'+
      '<button class="fq-back fq-bell" id="fqBell" type="button" aria-label="알림" aria-haspopup="dialog" aria-expanded="false" hidden>'+ICON.bell+'<span class="fq-badge" id="fqBadge" hidden></span></button>'+
      '<header class="fq-head"><h2 class="fq-title">클랜 가이드</h2><p class="fq-who" id="fqWho" hidden></p></header>'+
      '<div class="fq-tools" id="fqTools" hidden>'+
        '<a class="fq-tbtn primary" id="fqWrite" href="'+MANAGE+'">글쓰기 · 내 글 관리</a>'+
        '<button class="fq-tbtn" id="fqPw" type="button">비밀번호 변경</button>'+
        '<button class="fq-tbtn" id="fqLogout" type="button">로그아웃</button>'+
      '</div>'+
      '<div class="fq-login" id="fqLogin" hidden>'+
        '<div class="fq-lcard">'+
          '<h3>클랜원 로그인</h3>'+
          '<p class="fq-note">클랜 가이드는 가입 중인 ZEUS 클랜원만 볼 수 있어요.</p>'+
          '<form id="fqLoginForm" novalidate>'+
            '<label class="fq-lb" for="fqUid">게임 UID</label>'+
            '<input class="fq-field" id="fqUid" type="text" autocomplete="username" autocapitalize="characters" spellcheck="false" maxlength="16" placeholder="예: 428BCBA023C04781">'+
            '<label class="fq-lb" for="fqPass">비밀번호</label>'+
            '<input class="fq-field" id="fqPass" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password" maxlength="4">'+
            '<button class="fq-btn" id="fqLoginBtn" type="submit">로그인</button>'+
          '</form>'+
          '<form id="fqFirstForm" novalidate hidden>'+
            '<p class="fq-note">처음 로그인했어요. 앞으로 쓸 비밀번호를 숫자 4자리로 정해 주세요. (0000 제외)</p>'+
            '<label class="fq-lb" for="fqNew1">새 비밀번호</label>'+
            '<input class="fq-field" id="fqNew1" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="4">'+
            '<label class="fq-lb" for="fqNew2">새 비밀번호 확인</label>'+
            '<input class="fq-field" id="fqNew2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="4">'+
            '<button class="fq-btn" id="fqFirstBtn" type="submit">비밀번호 저장하고 시작하기</button>'+
            '<button class="fq-link" id="fqFirstBack" type="button">처음으로</button>'+
          '</form>'+
          '<form id="fqCodeForm" novalidate hidden>'+
            '<p class="fq-note" id="fqCodeNote"></p>'+
            '<label class="fq-lb" for="fqCode">메일로 받은 코드</label>'+
            '<input class="fq-field" id="fqCode" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6">'+
            '<button class="fq-btn" id="fqCodeBtn" type="submit">확인</button>'+
            '<button class="fq-link" id="fqResend" type="button">코드 다시 받기</button>'+
            '<button class="fq-link" id="fqCodeBack" type="button">처음으로</button>'+
          '</form>'+
          '<p class="fq-err" id="fqLoginErr" role="alert"></p>'+
        '</div>'+
      '</div>'+
      '<div class="fq-grid" id="fqGrid"></div>'+
      '<div class="fq-msg" id="fqMsg" hidden></div>'+
    '</div>'+
    '<div class="fq-detail" id="fqDetail" hidden>'+
      '<button class="fq-back" id="fqDetailBack" type="button" aria-label="목록으로">'+ICON.back+'</button>'+
      '<button class="fq-back fq-share" id="fqShare" type="button" aria-label="글 링크 복사">'+ICON.share+'</button>'+
      '<div class="fq-toast" id="fqToast" role="status" aria-live="polite" hidden></div>'+
      '<article class="fq-art" id="fqArt"></article>'+
    '</div>'+
    '<div class="fq-noti" id="fqNoti" role="dialog" aria-label="알림" hidden>'+
      '<div class="fq-noti-head"><b>알림</b><button class="fq-cbtn" id="fqNotiAll" type="button">모두 읽음</button><button class="fq-cbtn" id="fqNotiClose" type="button">닫기</button></div>'+
      '<div class="fq-noti-list" id="fqNotiList"></div>'+
    '</div>'+
    '<div class="fq-modal" id="fqModal" hidden>'+
      '<form class="fq-mcard" id="fqPwForm" novalidate role="dialog" aria-modal="true" aria-labelledby="fqPwTitle">'+
        '<h3 id="fqPwTitle">비밀번호 변경</h3>'+
        '<p class="fq-note">새 비밀번호를 입력해 주세요.</p>'+
        '<label class="fq-lb" for="fqPw1">새 비밀번호</label>'+
        '<input class="fq-field" id="fqPw1" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="4">'+
        '<label class="fq-lb" for="fqPw2">새 비밀번호 확인</label>'+
        '<input class="fq-field" id="fqPw2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="4">'+
        '<p class="fq-err" id="fqPwErr" role="alert"></p>'+
        '<div class="fq-mact"><button class="fq-tbtn" id="fqPwCancel" type="button">취소</button><button class="fq-tbtn primary" id="fqPwSave" type="submit">변경하기</button></div>'+
      '</form>'+
    '</div>';
  document.body.appendChild(root);
  var $=function(id){return document.getElementById(id);};
  var grid=$('fqGrid'),msg=$('fqMsg'),scroller=$('fqScroll'),detail=$('fqDetail'),art=$('fqArt');
  var COARSE=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent||'');
  function limitInput(f,max,clean){
    f.removeAttribute('maxlength');
    f.addEventListener('beforeinput',function(e){
      var t=String(e.inputType||'');if(t.indexOf('insert')!==0||t==='insertLineBreak'||t==='insertParagraph'||e.isComposing)return;
      var sel=(f.selectionEnd||0)-(f.selectionStart||0);
      if(f.value.length-sel>=max){e.preventDefault();if(COARSE)f.blur();}
    });
    function fix(){
      var raw=f.value,v=clean(raw).slice(0,max);
      if(v!==raw){var p=f.selectionStart,c=p===null?v.length:Math.min(clean(raw.slice(0,p)).length,v.length);f.value=v;try{f.setSelectionRange(c,c);}catch(e){}}
      return v;
    }
    f.addEventListener('input',function(){
      var v=fix();
      if(COARSE&&v.length>=max)f.blur();
    });
    f.addEventListener('compositionend',function(){setTimeout(fix,0);});
  }
  function uidClean(v){return v.toUpperCase().replace(/[^0-9A-Z]/g,'');}
  function uidOk(v){return /^[0-9A-Z]{7,16}$/.test(v)&&v.indexOf('O')===-1&&/[A-Z]/.test(v);}
  function digits(v){return v.replace(/\D/g,'');}
  limitInput($('fqUid'),16,uidClean);
  ['fqPass','fqNew1','fqNew2','fqPw1','fqPw2'].forEach(function(id){limitInput($(id),4,digits);});
  limitInput($('fqCode'),6,digits);
  var PW_RE=/^\d{4}$/;

  function urlFor(id){
    var u=new URL(location.href);u.searchParams.delete(PARAM);
    var q=u.searchParams.toString();
    return u.pathname+'?'+(q?q+'&':'')+PARAM+(id?'='+encodeURIComponent(id):'')+u.hash;
  }
  function baseUrl(){var u=new URL(location.href);u.searchParams.delete(PARAM);return u.pathname+u.search+u.hash;}
  function setUrl(url){try{history.replaceState(history.state,'',url);}catch(e){}}
  var homeTitle=document.title;

  function call(action,data,opt){
    var body=Object.assign({action:action},data||{});
    if(session&&session.token&&!body.token)body.token=session.token;
    return fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},cache:'no-store',keepalive:!!(opt&&opt.keepalive),body:JSON.stringify(body)})
      .then(function(r){return r.json().catch(function(){return {ok:false,error:'upstream_error'};});})
      .catch(function(){return {ok:false,error:'network'};})
      .then(function(j){
        j=j||{ok:false};
        if(j.error==='unauthorized'&&action!=='login'&&action!=='firstPassword'&&action!=='code'&&action!=='resend'&&action!=='logout')expired();
        return j;
      });
  }
  function req(action,data){
    return call(action,data).then(function(j){
      if(j.ok)return j;
      var e=new Error(j.error||'load');e.code=j.error;e.status=j.error==='not_found'?404:0;throw e;
    });
  }

  var posts=null,loading=null,loadedAt=0,postCache={};
  var LIST_CACHE='zeusFaqList';
  function writeListCache(){
    try{if(session&&session.token&&posts&&loadedAt)sessionStorage.setItem(LIST_CACHE,JSON.stringify({t:session.token,at:loadedAt,posts:posts}));}catch(e){}
  }
  try{var lc=JSON.parse(sessionStorage.getItem(LIST_CACHE)||'null');if(lc&&session&&session.token&&lc.t===session.token&&Array.isArray(lc.posts)){posts=lc.posts;loadedAt=lc.at;}}catch(e){}
  window.addEventListener('pagehide',writeListCache);
  function load(){
    if(loading)return loading;
    loading=req('list')
      .then(function(j){if(!Array.isArray(j.posts))throw new Error('load');posts=j.posts;posts.forEach(applyLike);loadedAt=Date.now();postCache={};writeListCache();return posts;})
      .finally(function(){loading=null;});
    return loading;
  }
  function loadPost(id){
    var hit=postCache[id];
    if(hit&&Date.now()-hit.at<60000)return Promise.resolve(hit.post);
    return req('get',{id:id,view:1}).then(function(j){
      if(!j.post||!Array.isArray(j.post.blocks))throw new Error('load');
      applyLike(j.post);
      postCache[id]={post:j.post,at:Date.now()};syncPost(j.post);return j.post;
    });
  }
  function listItem(id){return (posts||[]).filter(function(x){return x.id===id;})[0]||null;}
  function paintCard(id){
    var x=listItem(id),c=grid.querySelector('[data-pid="'+id+'"]');
    if(x&&c&&c._stats)c._stats(x);
  }
  function syncPost(p){
    var x=listItem(p.id);if(x){x.views=p.views;x.likes=p.likes;x.liked=p.liked;}
    var hit=postCache[p.id];if(hit&&hit.post!==p){hit.post.views=p.views;hit.post.likes=p.likes;hit.post.liked=p.liked;}
    paintCard(p.id);
  }
  var LIKE_WAIT=5000,LIKE_STORE='zeusFaqLikeQ',LIKE_TTL=86400000,LIKE_ORPHAN=60000;
  var likeQ={},likeFly={},likeTimer=0,likeView=null,likeOwn={},likeRestoreTimer=0;
  function likeRead(){
    try{var s=JSON.parse(localStorage.getItem(LIKE_STORE)||'null');if(s&&s.items&&session&&s.uid===session.uid)return s.items;}catch(e){}
    return {};
  }
  function likeSave(){
    try{
      if(!session||!session.uid){localStorage.removeItem(LIKE_STORE);likeOwn={};return;}
      var items=likeRead(),now=Date.now(),k,it;
      for(k in likeOwn)delete items[k];
      likeOwn={};
      for(k in items){it=items[k];if(!it||!(now-it.at<(it.sent?LIKE_ORPHAN:LIKE_TTL)))delete items[k];}
      for(k in likeFly){items[k]={on:likeFly[k].on,srv:likeFly[k].srv,sent:1,at:likeFly[k].at||now};likeOwn[k]=1;}
      for(k in likeQ){items[k]={on:likeQ[k].on,srv:likeQ[k].srv,sent:0,at:likeQ[k].at||now};likeOwn[k]=1;}
      if(Object.keys(items).length)localStorage.setItem(LIKE_STORE,JSON.stringify({uid:session.uid,items:items}));
      else localStorage.removeItem(LIKE_STORE);
    }catch(e){}
  }
  function likeWant(id){return likeQ[id]?likeQ[id].on:likeFly[id]?likeFly[id].on:null;}
  function applyLike(p){
    var on=p?likeWant(p.id):null;
    if(on===null||!!p.liked===on)return p;
    p.likes=Math.max(0,(Number(p.likes)||0)+(on?1:-1));p.liked=on;
    return p;
  }
  function likeCopy(id){return (likeView&&likeView.id===id&&likeView.post)||listItem(id)||(postCache[id]&&postCache[id].post)||null;}
  function likeShow(id,liked,likes){
    var hit=postCache[id];
    [listItem(id),hit&&hit.post,likeView&&likeView.id===id&&likeView.post].forEach(function(o){if(o){o.liked=liked;o.likes=likes;}});
    paintCard(id);
    if(likeView&&likeView.id===id)likeView.paint();
  }
  function likeLater(ms){clearTimeout(likeTimer);likeTimer=setTimeout(function(){likeTimer=0;flushLikes();},ms);}
  function flushLikes(force){
    clearTimeout(likeTimer);likeTimer=0;
    if(!session){likeQ={};likeSave();return Promise.resolve();}
    var jobs=[];
    Object.keys(likeQ).forEach(function(id){
      if(likeFly[id]&&!force)return;
      var e=likeQ[id];delete likeQ[id];likeFly[id]=e;
      jobs.push(call('like',{id:id,on:e.on},{keepalive:true}).then(function(j){
        if(likeFly[id]===e)delete likeFly[id];
        var w=likeQ[id]||likeFly[id]||null;
        if(j.ok){
          var liked=!!j.liked,likes=Number(j.likes)||0;
          if(w&&w.on!==liked){likes=Math.max(0,likes+(w.on?1:-1));liked=w.on;}
          else if(w&&w===likeQ[id])delete likeQ[id];
          likeShow(id,liked,likes);
        }else if(j.error!=='unauthorized'){
          var cur=likeCopy(id);
          if(!w&&cur&&!!cur.liked!==e.srv)likeShow(id,e.srv,Math.max(0,(Number(cur.likes)||0)+(e.srv?1:-1)));
          if(!e.bg)toastMain(errText(j.error));
        }
        likeSave();
        if(likeQ[id]&&!likeFly[id]&&!likeTimer)flushLikes();
      }));
    });
    likeSave();
    return Promise.all(jobs);
  }
  function restoreLikes(){
    clearTimeout(likeRestoreTimer);likeRestoreTimer=0;
    if(!session)return;
    var items=likeRead(),now=Date.now(),wait=0,n=0;
    Object.keys(items).forEach(function(id){
      var e=items[id],age=e?now-e.at:Infinity;
      if(!e||e.sent||!ID_RE.test(id)||likeQ[id]||likeFly[id]||likeOwn[id]||!(age<LIKE_TTL))return;
      if(age<LIKE_ORPHAN){wait=Math.max(wait,LIKE_ORPHAN-age+500);return;}
      likeQ[id]={on:!!e.on,srv:!!e.srv,at:e.at,bg:1};n++;
    });
    if(n){likeSave();likeLater(3000);}
    if(wait)likeRestoreTimer=setTimeout(restoreLikes,wait);
  }
  restoreLikes();
  window.addEventListener('pagehide',function(){flushLikes(true);});
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')flushLikes(true);});

  function syncComments(id,n){
    var x=listItem(id);if(!x||x.comments===n)return;
    x.comments=n;paintCard(id);
  }

  var dateFmt,timeFmt;
  try{dateFmt=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'});}catch(e){dateFmt=null;}
  try{timeFmt=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});}catch(e){timeFmt=null;}
  function fmtDate(ms){
    var d=new Date(Number(ms)||0);
    return dateFmt?dateFmt.format(d):(d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일');
  }
  function fmtTime(ms){
    var d=new Date(Number(ms)||0);
    return timeFmt?timeFmt.format(d):d.toLocaleString();
  }
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function meta(p){
    var m=el('div','fq-meta');
    var n=el('span','fq-nick');n.innerHTML=ICON.user;n.appendChild(document.createTextNode(p.nick||''));
    var t=el('time',null,fmtDate(p.createdAt));t.dateTime=new Date(Number(p.createdAt)||0).toISOString();
    m.appendChild(n);m.appendChild(t);return m;
  }
  function coverInfo(c){
    c=String(c||'');
    if(c.indexOf('yt:')===0)return {src:ytThumb(c.slice(3)),video:true};
    if(c.indexOf('vid:')===0)return {src:c.length>4?imgUrl(c.slice(4)):'',video:true};
    if(c.indexOf('img:')===0)return {src:imgUrl(c.slice(4)),video:false};
    return null;
  }
  function card(p){
    var c=el('button','fq-card');c.type='button';
    var th=el('div','fq-thumb'),cv=coverInfo(p.cover);
    var ph=function(){
      var o=document.createElement('img');
      o.alt='';o.loading='lazy';o.decoding='async';
      o.onload=function(){o.classList.add('ok');};
      o.onerror=function(){o.remove();th.appendChild(el('span','fq-ph','클랜 가이드'));};
      o.src=OG_IMG;th.appendChild(o);
    };
    if(cv&&cv.src){
      var im=document.createElement('img');
      im.alt='';im.loading='lazy';im.decoding='async';
      im.onload=function(){im.classList.add('ok');};
      im.onerror=function(){im.remove();ph();};
      im.src=cv.src;th.appendChild(im);
    }else ph();
    if(cv&&cv.video){var pl=el('span','fq-play');pl.innerHTML=ICON.play;th.appendChild(pl);}
    if(p.pinned){var pn=el('span','fq-pin');pn.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>';pn.setAttribute('aria-label','고정된 글');th.appendChild(pn);}
    var b=el('div','fq-cbody');
    b.appendChild(el('h3','fq-ct',p.title||''));
    if(p.excerpt)b.appendChild(el('p','fq-ex',p.excerpt));
    var st=el('div','fq-stats');b.appendChild(st);
    c._stats=function(q){
      st.textContent='';
      var v=el('span','fq-st');v.innerHTML=ICON.eye;v.appendChild(document.createTextNode(String(Number(q.views)||0)));v.setAttribute('aria-label','조회 '+(Number(q.views)||0));
      var l=el('span','fq-st'+(q.liked?' on':''));l.innerHTML=q.liked?ICON.heart:ICON.heartO;l.appendChild(document.createTextNode(String(Number(q.likes)||0)));l.setAttribute('aria-label','공감 '+(Number(q.likes)||0));
      var n=Number(q.comments)||0,cm=el('span','fq-st');cm.innerHTML=ICON.chat;cm.appendChild(document.createTextNode(String(n)));cm.setAttribute('aria-label','댓글 '+n);
      st.appendChild(v);st.appendChild(l);st.appendChild(cm);
    };
    c._stats(p);c.dataset.pid=p.id;
    b.appendChild(meta(p));
    c.appendChild(th);c.appendChild(b);
    c.addEventListener('click',function(){openDetail(p);});
    return c;
  }
  function skeleton(n){
    grid.textContent='';
    var bar=function(p,w){var l=el('span','fq-sk-line');l.style.width=w+'%';p.appendChild(l);return p;};
    for(var i=0;i<n;i++){
      var c=el('div','fq-card sk');c.appendChild(el('div','fq-thumb'));
      var b=el('div','fq-cbody');
      b.appendChild(bar(el('div','fq-ct'),80));
      b.appendChild(bar(bar(el('div','fq-ex'),95),60));
      b.appendChild(bar(el('div','fq-stats'),40));
      b.appendChild(bar(bar(el('div','fq-meta'),30),25));
      c.appendChild(b);grid.appendChild(c);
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
    if(!session)return;
    if(!posts){skeleton(8);msg.hidden=true;}
    load().then(render).catch(function(err){
      if(!session||(err&&err.code==='unauthorized'))return;
      if(!posts){grid.textContent='';showMsg('글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',true);}
    });
  }

  function trimUrl(u){
    var cnt=function(s,c){return s.split(c).length-1;};
    for(;;){
      var c=u.slice(-1);
      if(/[.,;:!?]/.test(c))u=u.slice(0,-1);
      else if(c===')'&&cnt(u,')')>cnt(u,'('))u=u.slice(0,-1);
      else if(c===']'&&cnt(u,']')>cnt(u,'['))u=u.slice(0,-1);
      else return u;
    }
  }
  function linkify(target,text){
    var re=/https?:\/\/[A-Za-z0-9\-._~:\/?#\[\]@!$&()*+,;=%]+/g,last=0,m;
    while((m=re.exec(text))){
      if(m.index>last)target.appendChild(document.createTextNode(text.slice(last,m.index)));
      var url=trimUrl(m[0]);
      var a=document.createElement('a');a.href=url;a.textContent=url;a.target='_blank';a.rel='noopener noreferrer';
      target.appendChild(a);
      last=m.index+url.length;re.lastIndex=last;
    }
    if(last<text.length)target.appendChild(document.createTextNode(text.slice(last)));
  }
  function frame(src,title){
    var w=el('div','fq-vid'),f=document.createElement('iframe');
    f.src=src;f.title=title;f.loading='lazy';
    f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
    f.setAttribute('allowfullscreen','');f.referrerPolicy='strict-origin-when-cross-origin';
    w.appendChild(f);return w;
  }
  function videoBlock(b){
    var v=document.createElement('video');v.className='fq-video';
    v.controls=true;v.playsInline=true;v.preload='metadata';
    v.setAttribute('playsinline','');v.setAttribute('controlslist','nodownload');
    if(b.poster)v.poster=imgUrl(b.poster);
    var shown=false;
    function swap(t1,t2,retry){
      if(shown)return;shown=true;
      var m=el('div','fq-vid-err');
      m.appendChild(el('p',null,t1));
      if(t2)m.appendChild(el('p',null,t2));
      if(retry){
        var rb=el('button',null,'다시 시도');rb.type='button';
        rb.addEventListener('click',function(){m.replaceWith(videoBlock(b));});
        m.appendChild(rb);
      }
      if(v.parentNode)v.replaceWith(m);
    }
    var fmt=function(){swap('이 기기에서는 재생할 수 없는 영상 형식이에요.','다른 기기나 최신 브라우저(크롬·사파리)에서 열어 주세요.');};
    var net=function(){swap('영상을 불러오지 못했어요.','인터넷 연결을 확인하거나 잠시 후 다시 시도해 주세요.',true);};
    v.addEventListener('error',function(){
      var code=v.error&&v.error.code;
      if(code===3)return fmt();
      if(code===2)return net();
      fetch(videoUrl(b.id),{method:'HEAD',cache:'no-store'}).then(function(r){
        if(r.status===404)swap('삭제됐거나 찾을 수 없는 영상이에요.');
        else if(!r.ok)net();
        else fmt();
      }).catch(net);
    });
    v.src=videoUrl(b.id);
    return v;
  }
  function renderBlocks(blocks){
    var box=el('div','fq-blocks'),imgCount=0;
    blocks.forEach(function(b){
      if(b.t==='text'){
        var t=el('div','fq-text');
        if(Array.isArray(b.r)){
          var lineHas=false;
          b.r.forEach(function(r){
            var cls=[];
            if(r.b)cls.push('fb');if(r.i)cls.push('fi');if(r.u)cls.push('fu');if(r.s)cls.push('fs');
            if(r.c&&COLORS.hasOwnProperty(r.c))cls.push('fc-'+r.c);
            if(SIZES.hasOwnProperty(r.z))cls.push('fz-'+r.z);
            var link=typeof r.h==='string'&&/^https?:\/\//i.test(r.h);
            var put=function(text){
              if(link){var a=el('a',cls.join(' ')||null);a.href=r.h;a.target='_blank';a.rel='noopener noreferrer';a.textContent=text;t.appendChild(a);}
              else{var sp=el('span',cls.join(' ')||null);linkify(sp,text);t.appendChild(sp);}
            };
            String(r.x||'').split('\n').forEach(function(seg,i){
              if(i>0){
                if(lineHas)t.appendChild(el('span','fq-nl','\n'));
                else put('\n');
                lineHas=false;
              }
              if(seg){put(seg);lineHas=true;}
            });
          });
        }else{var lv=el('span');linkify(lv,String(b.v||''));t.appendChild(lv);}
        box.appendChild(t);
      }
      else if(b.t==='hr'){var hr=el('div','fq-hr zhr');hr.setAttribute('role','separator');hr.dataset.s=/^(solid|thick|dashed|dotted|double|fade|diamond)$/.test(b.s||'')?b.s:'solid';box.appendChild(hr);}
      else if(b.t==='image'){
        var im=document.createElement('img');im.className='fq-img';im.alt='';im.decoding='async';
        im.loading=imgCount++<2?'eager':'lazy';im.src=imgUrl(b.id);im.onerror=function(){im.remove();};
        box.appendChild(im);
      }
      else if(b.t==='pair'&&Array.isArray(b.ids)&&b.ids.length===2){
        var row=el('div','fq-pair');
        b.ids.forEach(function(pid){
          var pi=document.createElement('img');pi.className='fq-img';pi.alt='';pi.decoding='async';
          pi.loading=imgCount++<2?'eager':'lazy';pi.src=imgUrl(pid);
          pi.addEventListener('load',function(){if(pi.naturalWidth&&pi.naturalHeight)pi.style.flexGrow=(pi.naturalWidth/pi.naturalHeight).toFixed(4);});
          pi.onerror=function(){pi.remove();};
          row.appendChild(pi);
        });
        box.appendChild(row);
      }
      else if(b.t==='video')box.appendChild(videoBlock(b));
      else if(b.t==='youtube')box.appendChild(frame('https://www.youtube-nocookie.com/embed/'+encodeURIComponent(b.v)+'?rel=0&playsinline=1','YouTube 영상'));
    });
    return box;
  }

  function reactBar(post){
    var bar=el('div','fq-react'),like=el('button','fq-like');
    like.type='button';
    function paint(){
      like.classList.toggle('on',!!post.liked);like.setAttribute('aria-pressed',String(!!post.liked));
      like.innerHTML=post.liked?ICON.heart:ICON.heartO;
      like.appendChild(document.createTextNode('공감 '));like.appendChild(el('b',null,String(Number(post.likes)||0)));
    }
    like.addEventListener('click',function(){
      var id=post.id,on=!post.liked,e=likeQ[id];
      var srv=e?e.srv:!on;
      if(on===srv)delete likeQ[id];else likeQ[id]={on:on,srv:srv,at:Date.now()};
      likeShow(id,on,Math.max(0,(Number(post.likes)||0)+(on?1:-1)));
      likeSave();
      likeLater(LIKE_WAIT);
    });
    likeView={id:post.id,post:post,paint:paint};
    paint();
    bar.appendChild(like);
    var w=el('div','fq-react-wrap');w.appendChild(bar);
    return w;
  }

  var cmPost='',cmBox=null,cmSeq=0,cmFocus='';
  function commentSection(postId){
    cmPost=postId;
    var s=el('section','fq-cm');s.setAttribute('aria-label','댓글');
    var h=el('h2','fq-cm-h','댓글 ');var n=el('span','fq-cm-n','');h.appendChild(n);s.appendChild(h);
    s.appendChild(commentForm('',function(){loadComments();}));
    var list=el('div','fq-cm-list');s.appendChild(list);
    cmBox={sec:s,list:list,count:n};
    return s;
  }
  function commentForm(parentId,done,cancel,toNick){
    var f=el('form','fq-cm-form'+(parentId?' reply':''));f.noValidate=true;
    var ta=el('textarea','fq-field fq-cm-ta');ta.maxLength=2000;ta.rows=parentId?2:3;
    var inp=ta,mention=parentId&&toNick?'@'+toNick:'';
    if(mention){
      inp=el('div','fq-cm-hl');
      var tag=el('span','fq-cm-at',mention);tag.setAttribute('aria-hidden','true');
      inp.appendChild(ta);inp.appendChild(tag);
      ta.value=mention+' ';
      var prev=ta.value;
      var grow=function(){ta.style.height='auto';ta.style.height=ta.scrollHeight+3+'px';};
      var paint=function(){
        tag.hidden=ta.value.indexOf(mention)!==0;
        tag.style.transform=ta.scrollTop?'translateY('+(-ta.scrollTop)+'px)':'';
        grow();
      };
      ta.addEventListener('scroll',paint);
      setTimeout(paint,0);
      ta.addEventListener('focus',function end(){ta.removeEventListener('focus',end);try{ta.setSelectionRange(ta.value.length,ta.value.length);}catch(e){}});
      ta.addEventListener('input',function(){
        var v=ta.value;
        if(prev.indexOf(mention)===0&&v.indexOf(mention)!==0){
          var d=prev.length-v.length,i=0;
          while(i<v.length&&v.charAt(i)===prev.charAt(i))i++;
          if(d>0&&i<mention.length){
            var cut=Math.max(mention.length,i+d),rest=prev.slice(cut);
            if(cut===mention.length&&rest.charAt(0)===' ')rest=rest.slice(1);
            ta.value=rest;try{ta.setSelectionRange(0,0);}catch(e){}
          }
        }
        prev=ta.value;paint();
      });
    }
    ta.placeholder=parentId?'답글을 입력해 주세요':'댓글을 입력해 주세요';ta.setAttribute('aria-label',ta.placeholder);
    var row=el('div','fq-cm-row'),cnt=el('span','fq-cm-cnt',ta.value.length+'/2000'),err=el('span','fq-cm-err');
    var act=el('div','fq-cm-btns');
    if(cancel){var c=el('button','fq-cbtn','취소');c.type='button';c.addEventListener('click',cancel);act.appendChild(c);}
    var ok=el('button','fq-cbtn primary',parentId?'답글 등록':'등록');ok.type='submit';act.appendChild(ok);
    row.appendChild(cnt);row.appendChild(err);row.appendChild(act);
    f.appendChild(inp);f.appendChild(row);
    ta.addEventListener('input',function(){cnt.textContent=ta.value.length+'/2000';err.textContent='';});
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var text=ta.value.trim();
      if(!text||text===mention){err.textContent=errText('comment_empty');ta.focus();return;}
      ok.disabled=true;
      var data={id:cmPost,text:text};if(parentId)data.parentId=parentId;
      call('commentAdd',data).then(function(j){
        ok.disabled=false;
        if(!j.ok){if(j.error!=='unauthorized')err.textContent=errText(j.error);return;}
        ta.value='';cnt.textContent='0/2000';if(mention){prev='';paint();}
        done(j.comment);
      });
    });
    return f;
  }
  function loadComments(){
    if(!cmBox||!cmPost)return;
    var seq=++cmSeq,box=cmBox;
    if(!box.list.childNodes.length)box.list.appendChild(el('p','fq-cm-empty','댓글을 불러오는 중…'));
    call('commentList',{id:cmPost}).then(function(j){
      if(seq!==cmSeq||box!==cmBox)return;
      box.list.textContent='';
      if(!j.ok){
        if(j.error==='unauthorized')return;
        var p=el('p','fq-cm-empty','댓글을 불러오지 못했어요. ');
        var r=el('button','fq-cbtn','다시 시도');r.type='button';r.addEventListener('click',loadComments);p.appendChild(r);
        box.list.appendChild(p);return;
      }
      renderComments(box,j.comments||[]);
    });
  }
  function renderComments(box,list){
    var byId={},kids={},roots=[];
    var nicks=list.map(function(c){return c.nick||'';}).filter(Boolean).sort(function(a,b){return b.length-a.length;});
    list.forEach(function(c){byId[c.id]=c;kids[c.id]=[];});
    list.forEach(function(c){if(c.parentId&&byId[c.parentId])kids[c.parentId].push(c);else roots.push(c);});
    var visible={};
    function mark(c){var any=!c.deleted;kids[c.id].forEach(function(k){if(mark(k))any=true;});visible[c.id]=any;return any;}
    roots.forEach(mark);
    var total=list.filter(function(c){return !c.deleted;}).length;
    box.count.textContent=total?String(total):'';
    syncComments(cmPost,total);
    if(!roots.some(function(c){return visible[c.id];})){box.list.appendChild(el('p','fq-cm-empty','아직 댓글이 없어요. 첫 댓글을 남겨 보세요.'));return;}
    function flat(c){
      var out=[];
      (function walk(p){kids[p.id].forEach(function(k){if(visible[k.id]){out.push(k);walk(k);}});})(c);
      return out.sort(function(a,b){return (Number(a.createdAt)||0)-(Number(b.createdAt)||0);});
    }
    function node(c,depth,parent){
      var w=el('div','fq-c'+(depth?' fq-reply':'')+(c.deleted?' gone':''));w.dataset.cid=c.id;
      var b=el('div','fq-c-box');
      if(c.deleted){b.appendChild(el('p','fq-c-gone','삭제된 댓글이에요.'));}
      else{
        var hd=el('div','fq-c-head');
        hd.appendChild(el('b','fq-c-nick',c.nick||''));
        var t=el('time','fq-c-time',fmtTime(c.createdAt));t.dateTime=new Date(Number(c.createdAt)||0).toISOString();hd.appendChild(t);
        if(c.updatedAt&&c.updatedAt-c.createdAt>1000)hd.appendChild(el('span','fq-c-ed','(수정됨)'));
        b.appendChild(hd);
        var tx=el('div','fq-c-text');
        var txt=c.text||'',mm='';
        if(depth&&txt.charAt(0)==='@'){for(var ni=0;ni<nicks.length;ni++){if(txt.indexOf('@'+nicks[ni])===0){mm='@'+nicks[ni];break;}}}
        if(mm){tx.appendChild(el('b','fq-c-mention',mm));txt=txt.slice(mm.length);}
        tx.appendChild(document.createTextNode(txt));
        b.appendChild(tx);
        var act=el('div','fq-c-act'),slot=el('div','fq-c-slot');
        var rp=el('button','fq-cbtn','답글');rp.type='button';
        rp.addEventListener('click',function(){
          if(slot.firstChild){slot.textContent='';return;}
          var f=commentForm(c.id,function(){slot.textContent='';loadComments();},function(){slot.textContent='';},c.nick);
          slot.appendChild(f);f.querySelector('textarea').focus();
        });
        act.appendChild(rp);
        if(c.canEdit){
          var ed=el('button','fq-cbtn','수정');ed.type='button';
          ed.addEventListener('click',function(){editComment(c,b,tx,act);});
          act.appendChild(ed);
        }
        if(c.canDelete){
          var dl=el('button','fq-cbtn danger','삭제');dl.type='button';
          dl.addEventListener('click',function(){
            var whose=c.own?'':c.nick+'님의 ';
            if(!confirm(whose+'댓글을 삭제할까요?\n삭제하면 되돌릴 수 없어요.'))return;
            dl.disabled=true;
            call('commentDelete',{commentId:c.id}).then(function(j){
              dl.disabled=false;
              if(!j.ok){if(j.error!=='unauthorized')toast(errText(j.error));return;}
              toast('삭제했어요.');loadComments();
            });
          });
          act.appendChild(dl);
        }
        b.appendChild(act);b.appendChild(slot);
      }
      w.appendChild(b);
      if(!depth){
        var ks=flat(c);
        if(ks.length){
          var kb=el('div','fq-c-kids');
          ks.forEach(function(k){kb.appendChild(node(k,1,byId[k.parentId]));});
          w.appendChild(kb);
        }
      }
      return w;
    }
    roots.forEach(function(c){if(visible[c.id])box.list.appendChild(node(c,0,null));});
    if(cmFocus){
      var fx=box.list.querySelector('[data-cid="'+cmFocus+'"] > .fq-c-box');cmFocus='';
      if(fx)focusComment(fx);
    }
  }
  function focusComment(fx){
    var seq=detailSeq,done=false,ro=null,timers=[];
    function aim(){
      if(done||seq!==detailSeq||!fx.isConnected)return stop();
      var d=detail.getBoundingClientRect(),r=fx.getBoundingClientRect();
      var want=detail.scrollTop+(r.top-d.top)-Math.max(16,(detail.clientHeight-r.height)/2);
      detail.scrollTop=Math.max(0,want);
    }
    function stop(){
      if(done)return;done=true;
      if(ro)ro.disconnect();
      timers.forEach(clearTimeout);
      ['wheel','touchstart','keydown','mousedown'].forEach(function(ev){detail.removeEventListener(ev,stop);});
    }
    ['wheel','touchstart','keydown','mousedown'].forEach(function(ev){detail.addEventListener(ev,stop,{passive:true});});
    if(window.ResizeObserver){ro=new ResizeObserver(aim);ro.observe(art);}
    [0,150,400,800,1500,2500,4000].forEach(function(ms){timers.push(setTimeout(aim,ms));});
    timers.push(setTimeout(stop,6000));
    fx.classList.add('fq-flash');
    setTimeout(function(){fx.classList.remove('fq-flash');},3000);
  }
  function editComment(c,b,tx,act){
    if(b.querySelector('.fq-cm-form.edit'))return;
    var f=el('form','fq-cm-form edit');f.noValidate=true;
    var ta=el('textarea','fq-field fq-cm-ta');ta.maxLength=2000;ta.rows=3;ta.value=c.text||'';ta.setAttribute('aria-label','댓글 수정');
    var row=el('div','fq-cm-row'),cnt=el('span','fq-cm-cnt',ta.value.length+'/2000'),err=el('span','fq-cm-err'),btns=el('div','fq-cm-btns');
    var cancel=el('button','fq-cbtn','취소');cancel.type='button';
    var ok=el('button','fq-cbtn primary','저장');ok.type='submit';
    btns.appendChild(cancel);btns.appendChild(ok);row.appendChild(cnt);row.appendChild(err);row.appendChild(btns);
    f.appendChild(ta);f.appendChild(row);
    tx.hidden=true;act.hidden=true;tx.after(f);ta.focus();
    function close(){f.remove();tx.hidden=false;act.hidden=false;}
    cancel.addEventListener('click',close);
    ta.addEventListener('input',function(){cnt.textContent=ta.value.length+'/2000';err.textContent='';});
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var text=ta.value.trim();
      if(!text){err.textContent=errText('comment_empty');return;}
      ok.disabled=true;
      call('commentEdit',{commentId:c.id,text:text}).then(function(j){
        ok.disabled=false;
        if(!j.ok){if(j.error!=='unauthorized')err.textContent=errText(j.error);return;}
        toast('수정했어요.');loadComments();
      });
    });
  }

  var detailSeq=0,detailId='';
  function openDetail(p,opt){
    if(!session){pendingId=p.id;return;}
    var seq=++detailSeq;
    detailId=p.id;
    art.textContent='';cmBox=null;cmPost='';cmSeq++;
    var h1=el('h1',null,p.title||''),mt=p.createdAt?meta(p):el('div','fq-meta');
    art.appendChild(h1);art.appendChild(mt);
    var body=el('div','fq-loading');
    [92,100,76,88].forEach(function(w){var l=el('div','fq-sk-line');l.style.width=w+'%';body.appendChild(l);});
    art.appendChild(body);
    detail.hidden=false;detail.scrollTop=0;root.classList.add('fq-dopen');
    if(!opt||opt.push!==false){try{history.pushState({[STATE]:2},'',urlFor(p.id));}catch(e){}}
    if(p.title)document.title=p.title+' · 클랜 가이드';
    setTimeout(function(){try{$('fqDetailBack').focus({preventScroll:true});}catch(e){}},30);
    var show=function(){
      loadPost(p.id).then(function(full){
        if(seq!==detailSeq||detail.hidden)return;
        if(!p.title){h1.textContent=full.title||'';var nm=meta(full);mt.replaceWith(nm);mt=nm;}
        var vw=el('span','fq-views');vw.innerHTML=ICON.eye;vw.appendChild(document.createTextNode('조회 '+(Number(full.views)||0)));mt.appendChild(vw);
        document.title=(full.title||'클랜 가이드')+' · 클랜 가이드';
        body.replaceWith(renderBlocks(full.blocks));
        art.appendChild(reactBar(full));
        art.appendChild(commentSection(full.id));
        cmFocus=opt&&opt.focus||'';
        loadComments();
      }).catch(function(err){
        if(seq!==detailSeq||detail.hidden||(err&&err.code==='unauthorized'))return;
        body.className='fq-msg';body.textContent='';
        if(err&&err.status===404){
          if(!p.title)h1.textContent='찾을 수 없는 글';
          body.appendChild(el('p',null,'삭제됐거나 주소가 바뀐 글이에요.'));
          return;
        }
        body.appendChild(el('p',null,'글을 불러오지 못했어요.'));
        var r=el('button',null,'다시 시도');r.type='button';
        r.addEventListener('click',function(){var nb=el('div','fq-loading');[92,100,76].forEach(function(w){var l=el('div','fq-sk-line');l.style.width=w+'%';nb.appendChild(l);});body.replaceWith(nb);body=nb;show();});
        body.appendChild(r);
      });
    };
    show();
  }
  function closeDetailNow(){
    var was=!detail.hidden;
    likeView=null;flushLikes();
    detailSeq++;detailId='';detail.hidden=true;root.classList.remove('fq-dopen');art.textContent='';cmBox=null;cmPost='';cmSeq++;cmFocus='';document.title=homeTitle;
    if(was&&session&&isOpen)loadNotis();
  }

  var toastTimer=0;
  function toast(text){
    var tt=$('fqToast');tt.textContent=text;tt.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(function(){tt.hidden=true;},2200);
  }
  function copyText(text){
    if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(text);
    return new Promise(function(res,rej){
      var ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';
      document.body.appendChild(ta);ta.select();
      try{document.execCommand('copy')?res():rej(new Error('copy'));}catch(e){rej(e);}finally{ta.remove();}
    });
  }
  $('fqShare').addEventListener('click',function(){
    if(!detailId)return;
    var url=location.origin+urlFor(detailId),title=document.title;
    if(navigator.share&&/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)){
      navigator.share({title:title,url:url}).catch(function(){});
      return;
    }
    copyText(url).then(function(){toast('글 링크를 복사했어요');},function(){toast('복사하지 못했어요. 주소창의 주소를 복사해 주세요');});
  });

  var pendingId='',changeToken='',codeToken='';
  function roleOf(s){return s.isSuper?['전체 관리자','super']:s.isAdmin?['관리자','admin']:s.title==='전설'?['전설','legend']:s.title==='영웅'?['영웅','hero']:null;}
  function paintWho(w,s){
    w.textContent='';w.hidden=!s;
    if(!s)return;
    w.appendChild(el('b','who-nick',s.nick));
    var r=roleOf(s);if(r)w.appendChild(el('span','who-role '+r[1],r[0]));
  }
  function setWho(){
    paintWho($('fqWho'),session);
    if(session)$('fqWrite').textContent=session.isSuper||session.isAdmin?'글쓰기 · 글 관리':'글쓰기 · 내 글 관리';
  }
  var notis=[],notiSeq=0;
  var NOTI_TEXT={comment:'님이 내 글에 댓글을 남겼어요.',postReply:'님이 내 글에 답글을 남겼어요.',reply:'님이 내 댓글에 답글을 남겼어요.',black:' 클랜원이 블랙 처리 되었습니다.'};
  function setBadge(n){
    var b=$('fqBadge');b.hidden=!n;b.textContent=n>99?'99+':String(n);
    $('fqBell').setAttribute('aria-label',n?'알림, 안 읽은 알림 '+n+'개':'알림');
  }
  function unreadCount(){return notis.filter(function(x){return !x.read;}).length;}
  function loadNotis(){
    if(!session)return;
    var seq=++notiSeq,box=$('fqNotiList');
    if(!$('fqNoti').hidden&&!notis.length){box.textContent='';box.appendChild(el('p','fq-noti-empty','불러오는 중…'));}
    call('notis').then(function(j){
      if(seq!==notiSeq||!session)return;
      if(!j.ok){if(!$('fqNoti').hidden&&!notis.length&&j.error!=='unauthorized'){box.textContent='';box.appendChild(el('p','fq-noti-empty','알림을 불러오지 못했어요.'));}return;}
      notis=Array.isArray(j.items)?j.items:[];setBadge(Number(j.unread)||0);
      if(!$('fqNoti').hidden)renderNotis();
    });
  }
  function renderNotis(){
    var box=$('fqNotiList');box.textContent='';
    $('fqNotiAll').disabled=!unreadCount();
    if(!notis.length){box.appendChild(el('p','fq-noti-empty','최근 30일 동안 받은 알림이 없어요.'));return;}
    notis.forEach(function(n){
      var it=el('button','fq-noti-item'+(n.read?'':' new'));it.type='button';
      var line=el('p','fq-noti-line');line.appendChild(el('b',null,n.nick||''));line.appendChild(document.createTextNode(NOTI_TEXT[n.kind]||'님이 댓글을 남겼어요.'));
      it.appendChild(line);
      it.appendChild(el('p','fq-noti-title',n.kind==='black'?'UID '+(n.title||''):n.title||''));
      if(n.text)it.appendChild(el('p','fq-noti-text',n.text));
      it.appendChild(el('time','fq-noti-time',fmtTime(n.at)));
      it.addEventListener('click',function(){
        if(!n.read){
          n.read=true;setBadge(unreadCount());
          call('notiRead',{ids:[n.id]}).then(function(j){if(j.ok&&Array.isArray(j.items)){notis=j.items;setBadge(Number(j.unread)||0);}});
        }
        closeNoti();
        if(n.kind==='black')return;
        var p=(posts||[]).filter(function(x){return x.id===n.postId;})[0]||{id:n.postId};
        if(isOpen){openDetail(p,{focus:n.id});return;}
        window.__zeusClan.close(function(){open();openDetail(p,{focus:n.id});});
      });
      box.appendChild(it);
    });
  }
  function openNoti(){$('fqNoti').hidden=false;$('fqBell').setAttribute('aria-expanded','true');renderNotis();loadNotis();}
  function closeNoti(){
    var was=!$('fqNoti').hidden;
    $('fqNoti').hidden=true;$('fqBell').setAttribute('aria-expanded','false');
    return was;
  }
  function mountNoti(back,before){
    closeNoti();
    var bell=$('fqBell');
    back.after(bell);before.before($('fqNoti'));
    bell.hidden=false;loadNotis();
  }
  $('fqBell').addEventListener('click',function(e){e.stopPropagation();if($('fqNoti').hidden)openNoti();else closeNoti();});
  $('fqNotiClose').addEventListener('click',closeNoti);
  $('fqNotiAll').addEventListener('click',function(){
    var btn=$('fqNotiAll');btn.disabled=true;
    notis.forEach(function(x){x.read=true;});setBadge(0);renderNotis();
    call('notiRead',{ids:'all'}).then(function(j){if(j.ok&&Array.isArray(j.items)){notis=j.items;setBadge(Number(j.unread)||0);if(!$('fqNoti').hidden)renderNotis();}});
  });
  document.addEventListener('click',function(e){
    var pn=$('fqNoti');if(pn.hidden)return;
    if(pn.contains(e.target)||$('fqBell').contains(e.target))return;
    closeNoti();
  });
  var LOGIN_LOCK='zeusLoginLock',loginLockTimer=0;
  function loginLockUntil(){
    var t=0;try{t=Number(localStorage.getItem(LOGIN_LOCK))||0;}catch(e){t=0;}
    return t>Date.now()?t:0;
  }
  function applyLoginLock(){
    var t=loginLockUntil(),btn=$('fqLoginBtn'),err=$('fqLoginErr');
    clearTimeout(loginLockTimer);
    btn.disabled=!!t;btn.textContent='로그인';
    if(t){
      err.textContent=errText('ip_locked');
      loginLockTimer=setTimeout(applyLoginLock,Math.min(t-Date.now()+500,2000000000));
    }else if(err.textContent===errText('ip_locked'))err.textContent='';
  }
  function setLoginLock(until){
    var t=Number(until)>Date.now()?Number(until):Date.now()+24*60*60*1000;
    try{localStorage.setItem(LOGIN_LOCK,String(t));}catch(e){}
    applyLoginLock();
  }
  function showLogin(errMsg){
    closeModal();closeNoti();$('fqBell').hidden=true;notis=[];setBadge(0);
    if(!detail.hidden)closeDetailNow();
    setWho();
    $('fqTools').hidden=true;grid.textContent='';msg.hidden=true;
    $('fqLogin').hidden=false;
    $('fqLoginForm').hidden=false;$('fqFirstForm').hidden=true;$('fqCodeForm').hidden=true;
    $('fqPass').value='';$('fqNew1').value='';$('fqNew2').value='';$('fqCode').value='';
    $('fqLoginErr').textContent=errMsg||'';
    changeToken='';codeToken='';
    applyLoginLock();
    if(isOpen)setTimeout(function(){try{($('fqUid').value?$('fqPass'):$('fqUid')).focus({preventScroll:true});}catch(e){}},60);
  }
  function showApp(){
    $('fqLogin').hidden=true;$('fqTools').hidden=false;
    setWho();mountNoti($('fqBack'),$('fqModal'));
    if(posts)render();
    if(!posts||Date.now()-loadedAt>60000)refresh();
    if(pendingId){var id=pendingId;pendingId='';openDetail({id:id});}
  }
  function expired(){
    var had=!!session;
    saveSession(null);posts=null;postCache={};checked=false;
    clearTimeout(likeTimer);likeTimer=0;likeQ={};likeSave();
    if(had)showLogin('로그인이 만료됐어요. 다시 로그인해 주세요.');
  }
  function loggedIn(j){
    saveSession({token:j.token,nick:j.nick,uid:j.uid,isSuper:!!j.isSuper,isAdmin:!!(j.email&&String(j.email).indexOf('uid:')!==0),title:j.title||''});
    checked=true;posts=null;postCache={};
    $('fqPass').value='';
    restoreLikes();
    showApp();
  }
  $('fqLoginForm').addEventListener('submit',function(e){
    e.preventDefault();
    var uid=$('fqUid').value.trim().toUpperCase(),pw=$('fqPass').value,err=$('fqLoginErr'),btn=$('fqLoginBtn');
    if(loginLockUntil()){applyLoginLock();return;}
    if(!uid){err.textContent='게임 UID를 입력해 주세요.';$('fqUid').focus();return;}
    if(!uidOk(uid)){err.textContent='게임 UID를 다시 확인해주세요.';$('fqUid').focus();return;}
    if(!PW_RE.test(pw)){err.textContent='비밀번호 숫자 4자리를 입력해 주세요.';$('fqPass').focus();return;}
    err.textContent='';btn.disabled=true;btn.textContent='확인 중…';
    call('login',{uid:uid,password:pw}).then(function(j){
      btn.disabled=false;btn.textContent='로그인';
      if(!j.ok&&j.error==='ip_locked'){$('fqPass').value='';setLoginLock(j.until);return;}
      if(!j.ok){err.textContent=errText(j.error);$('fqPass').value='';$('fqPass').focus();return;}
      if(j.mustChange){
        changeToken=j.changeToken;
        $('fqLoginForm').hidden=true;$('fqFirstForm').hidden=false;
        setTimeout(function(){$('fqNew1').focus();},30);
        return;
      }
      if(j.needCode){showCode(j);return;}
      loggedIn(j);
    });
  });
  $('fqFirstForm').addEventListener('submit',function(e){
    e.preventDefault();
    var a=$('fqNew1').value,b=$('fqNew2').value,err=$('fqLoginErr'),btn=$('fqFirstBtn');
    if(!PW_RE.test(a)){err.textContent=errText('pw_format');$('fqNew1').focus();return;}
    if(a!==b){err.textContent=errText('pw_mismatch');$('fqNew2').focus();return;}
    err.textContent='';btn.disabled=true;btn.textContent='저장 중…';
    call('firstPassword',{changeToken:changeToken,newPassword:a,confirm:b}).then(function(j){
      btn.disabled=false;btn.textContent='비밀번호 저장하고 시작하기';
      if(!j.ok){
        if(j.error==='change_expired'){showLogin('');return;}
        err.textContent=errText(j.error);return;
      }
      changeToken='';
      if(j.needCode){showCode(j,'새 비밀번호를 저장했어요. ');return;}
      loggedIn(j);
      toastMain('새 비밀번호를 저장했어요.');
    });
  });
  $('fqFirstBack').addEventListener('click',function(){showLogin('');});
  function showCode(j,prefix){
    codeToken=j.codeToken;
    $('fqLoginForm').hidden=true;$('fqFirstForm').hidden=true;$('fqCodeForm').hidden=false;
    $('fqCodeNote').textContent=(prefix||'')+'관리자 계정이에요. '+j.mail+' 로 보낸 6자리 코드를 입력해 주세요.'+(j.sent===false?' (조금 전에 보낸 코드를 그대로 쓰면 돼요)':'');
    $('fqCode').value='';$('fqLoginErr').textContent='';
    setTimeout(function(){$('fqCode').focus();},30);
  }
  $('fqCodeForm').addEventListener('submit',function(e){
    e.preventDefault();
    var code=$('fqCode').value,err=$('fqLoginErr'),btn=$('fqCodeBtn');
    if(!/^\d{6}$/.test(code)){err.textContent='메일로 받은 6자리 코드를 입력해 주세요.';$('fqCode').focus();return;}
    err.textContent='';btn.disabled=true;btn.textContent='확인 중…';
    call('code',{codeToken:codeToken,code:code}).then(function(j){
      btn.disabled=false;btn.textContent='확인';
      if(!j.ok){
        if(j.error==='change_expired'){showLogin('');return;}
        err.textContent=errText(j.error);$('fqCode').value='';$('fqCode').focus();return;
      }
      codeToken='';
      loggedIn(j);
    });
  });
  $('fqResend').addEventListener('click',function(){
    var err=$('fqLoginErr'),btn=$('fqResend');
    btn.disabled=true;
    call('resend',{codeToken:codeToken}).then(function(j){
      btn.disabled=false;
      if(!j.ok){
        if(j.error==='change_expired'){showLogin('');return;}
        err.textContent=errText(j.error);return;
      }
      err.textContent='';$('fqCode').value='';$('fqCode').focus();
      $('fqCodeNote').textContent='새 코드를 메일로 보냈어요. 6자리 코드를 입력해 주세요.';
    });
  });
  $('fqCodeBack').addEventListener('click',function(){showLogin('');});
  $('fqLogout').addEventListener('click',function(){
    if(!confirm('로그아웃할까요?'))return;
    if(session){var tk=session.token;flushLikes(true).then(function(){call('logout',{token:tk});});}
    saveSession(null);posts=null;postCache={};checked=false;
    showLogin('');
  });

  var modalLast=null;
  function openModal(){
    var m=$('fqModal');modalLast=document.activeElement;
    ['fqPw1','fqPw2'].forEach(function(id){$(id).value='';});
    $('fqPwErr').textContent='';m.hidden=false;
    setTimeout(function(){$('fqPw1').focus();},30);
  }
  function closeModal(){
    var m=$('fqModal');if(m.hidden)return;
    m.hidden=true;['fqPw1','fqPw2'].forEach(function(id){$(id).value='';});
    if(modalLast&&modalLast.focus){try{modalLast.focus({preventScroll:true});}catch(e){}}
  }
  $('fqPw').addEventListener('click',openModal);
  $('fqPwCancel').addEventListener('click',closeModal);
  $('fqModal').addEventListener('click',function(e){if(e.target===$('fqModal'))closeModal();});
  $('fqPwForm').addEventListener('submit',function(e){
    e.preventDefault();
    var a=$('fqPw1').value,b=$('fqPw2').value,err=$('fqPwErr'),btn=$('fqPwSave');
    if(!PW_RE.test(a)){err.textContent=errText('pw_format');$('fqPw1').focus();return;}
    if(a!==b){err.textContent=errText('pw_mismatch');$('fqPw2').focus();return;}
    err.textContent='';btn.disabled=true;btn.textContent='변경 중…';
    call('changePassword',{newPassword:a,confirm:b}).then(function(j){
      btn.disabled=false;btn.textContent='변경하기';
      if(!j.ok){if(j.error!=='unauthorized')err.textContent=errText(j.error);return;}
      closeModal();toastMain('비밀번호를 바꿨어요.');
    });
  });
  var mainToast=el('div','fq-toast');mainToast.setAttribute('role','status');mainToast.setAttribute('aria-live','polite');mainToast.hidden=true;
  root.appendChild(mainToast);
  var mainToastTimer=0;
  function toastMain(text){
    if(!detail.hidden){toast(text);return;}
    mainToast.textContent=text;mainToast.hidden=false;
    clearTimeout(mainToastTimer);mainToastTimer=setTimeout(function(){mainToast.hidden=true;},3500);
  }

  function startSession(){
    if(!session){showLogin('');return;}
    showApp();
    if(checked)return;
    call('me').then(function(j){
      if(!j.ok)return;
      checked=true;
      session.nick=j.nick;session.uid=j.uid;session.isSuper=!!j.isSuper;session.isAdmin=!!(j.email&&String(j.email).indexOf('uid:')!==0);session.title=j.title||'';saveSession(session);
      setWho();
    });
  }

  var STATE='__zeusFaq',isOpen=false,lastFocus=null;
  function open(opt){
    if(isOpen)return;
    isOpen=true;lastFocus=document.activeElement;
    root.classList.add('open');root.setAttribute('aria-hidden','false');
    document.body.classList.add('faq-open');
    startSession();
    scroller.scrollTop=0;
    if(!opt||opt.push!==false){try{history.pushState({[STATE]:1},'',urlFor(''));}catch(e){}}
    setTimeout(function(){if(isOpen&&window.__zeusHomeHold)window.__zeusHomeHold(true);},350);
    setTimeout(function(){try{(session?$('fqBack'):($('fqUid').value?$('fqPass'):$('fqUid'))).focus({preventScroll:true});}catch(e){}},50);
  }
  function closeNow(){
    if(!isOpen)return;
    isOpen=false;closeDetailNow();closeModal();closeNoti();pendingId='';
    root.classList.remove('open');root.setAttribute('aria-hidden','true');
    document.body.classList.remove('faq-open');
    if(window.__zeusHomeHold)window.__zeusHomeHold(false);
    if(lastFocus&&lastFocus.focus){try{lastFocus.focus({preventScroll:true});}catch(e){}}
  }
  function goBack(){
    if(history.state&&history.state[STATE]){try{history.back();return;}catch(e){}}
    if(!detail.hidden){closeDetailNow();setUrl(urlFor(''));}else{closeNow();setUrl(baseUrl());}
  }
  window.addEventListener('popstate',function(e){
    var st=history.state&&history.state[STATE];
    if(!isOpen){
      if(!st)return;
      e.stopImmediatePropagation();
      openFromUrl(st);
      return;
    }
    e.stopImmediatePropagation();
    if(st===2&&detail.hidden){var gid=currentId();if(gid){openDetail({id:gid},{push:false});return;}}
    if(!detail.hidden&&st!==2){closeDetailNow();if(!st)closeNow();}
    else if(!st)closeNow();
  });
  $('fqBack').addEventListener('click',goBack);
  $('fqDetailBack').addEventListener('click',goBack);
  document.addEventListener('keydown',function(e){
    if(!isOpen||e.key!=='Escape')return;
    e.preventDefault();
    if(!$('fqModal').hidden){closeModal();return;}
    if(!$('fqNoti').hidden){closeNoti();return;}
    goBack();
  });

  function bind(){var b=document.getElementById('goFaq');if(b)b.addEventListener('click',function(){open();});}

  function currentId(){
    var id='';try{id=new URL(location.href).searchParams.get(PARAM)||'';}catch(e){}
    return ID_RE.test(id)?id:'';
  }
  function openFromUrl(st){
    var id=currentId();
    open({push:false});
    if(st===2&&id)openDetail({id:id},{push:false});
  }
  function initFromUrl(){
    var has=false;try{has=new URL(location.href).searchParams.has(PARAM);}catch(e){}
    if(!has)return;
    var st=history.state&&history.state[STATE];
    if(st){openFromUrl(st);return;}
    var id=currentId();
    try{history.replaceState(null,'',baseUrl());}catch(e){}
    open();
    if(id)openDetail({id:id});
  }
  function legacyUrl(){
    try{
      var u=new URL(location.href);
      if(!u.searchParams.has(OLD_PARAM)||u.searchParams.has(PARAM))return;
      var v=u.searchParams.get(OLD_PARAM);u.searchParams.delete(OLD_PARAM);
      var q=u.searchParams.toString();
      history.replaceState(history.state,'',u.pathname+'?'+(q?q+'&':'')+PARAM+(v?'='+encodeURIComponent(v):'')+u.hash);
    }catch(e){}
  }
  function start(){bind();legacyUrl();initFromUrl();}
  if(document.getElementById('goFaq'))start();else document.addEventListener('DOMContentLoaded',start,{once:true});

  var prefetched=false;
  function prefetch(){if(prefetched||posts||!session)return;prefetched=true;load().catch(function(){prefetched=false;});}
  window.addEventListener('zeus:motionwarm',function(){setTimeout(prefetch,500);},{once:true});
  window.addEventListener('load',function(){setTimeout(prefetch,15000);},{once:true});

  window.__zeusFaq={open:open,close:goBack,paintWho:paintWho,mountNoti:mountNoti,closeNoti:closeNoti};
})();
