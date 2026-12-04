(function(){
  'use strict';
  var API='/api/faq';
  function imgUrl(id){return '/api/faq-image?id='+encodeURIComponent(id);}
  var imgSrc=imgUrl;
  function draftImgUrl(id){return '/api/faq-edit-image?id='+encodeURIComponent(id);}
  function videoUrl(id){return '/api/faq-video?id='+encodeURIComponent(id);}
  var COLORS={white:1,red:1,orange:1,yellow:1,green:1,aqua:1,blue:1,pink:1,black:1,silver:1,gray:1,maroon:1,purple:1,fuchsia:1,lime:1,olive:1,navy:1,teal:1};
  var SIZES={1:1,2:1,4:1,5:1,6:1};
  function ytThumb(v){return 'https://i.ytimg.com/vi/'+encodeURIComponent(v)+'/hqdefault.jpg';}
  var ICON={
    back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    user:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.2 2L4.5 13.6h5.6L9 22l9-12h-5.8z"/></svg>',
    play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13.5a4.5 4.5 0 0 0 6.4.4l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10.5a4.5 4.5 0 0 0-6.4-.4l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>'
  };
  var ID_RE=/^[a-zA-Z0-9_-]{6,200}$/,PARAM='faq';

  var root=document.createElement('div');
  root.id='faqView';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-label','FAQ');
  root.setAttribute('aria-hidden','true');
  root.innerHTML=
    '<div class="fq-scroll" id="fqScroll">'+
      '<button class="fq-back" id="fqBack" type="button" aria-label="뒤로가기">'+ICON.back+'</button>'+
      '<div class="fq-user" id="fqUser" hidden><span class="who" id="fqWho"></span></div>'+
      '<header class="fq-head"><h2 class="fq-title">FAQ</h2><p class="fq-sub">ZEUS CLAN · 자주 묻는 질문</p></header>'+
      '<nav class="fq-bar" id="fqBar" hidden aria-label="FAQ 메뉴">'+
        '<a class="fq-pill primary" id="fqWrite" href="/faq-manage/">글쓰기 · 내 글 관리</a>'+
        '<button class="fq-pill" id="fqDraftsBtn" type="button" hidden>회원 임시저장 보기</button>'+
        '<button class="fq-pill" id="fqPw" type="button">비밀번호 변경</button>'+
        '<button class="fq-pill" id="fqLogout" type="button">로그아웃</button>'+
      '</nav>'+
      '<div class="fq-auth" id="fqAuth" hidden></div>'+
      '<div class="fq-grid" id="fqGrid"></div>'+
      '<div class="fq-msg" id="fqMsg" hidden></div>'+
    '</div>'+
    '<div class="fq-detail" id="fqDetail" hidden>'+
      '<button class="fq-back" id="fqDetailBack" type="button" aria-label="목록으로">'+ICON.back+'</button>'+
      '<button class="fq-back fq-share" id="fqShare" type="button" aria-label="글 링크 복사">'+ICON.share+'</button>'+
      '<div class="fq-toast" id="fqToast" role="status" aria-live="polite" hidden></div>'+
      '<article class="fq-art" id="fqArt"></article>'+
    '</div>'+
    '<div class="fq-detail fq-panel" id="fqPanel" hidden>'+
      '<button class="fq-back" id="fqPanelBack" type="button" aria-label="닫기">'+ICON.back+'</button>'+
      '<div class="fq-art" id="fqPanelBody"></div>'+
    '</div>';
  document.body.appendChild(root);
  var $=function(id){return root.querySelector('#'+id);};
  var grid=$('fqGrid'),msg=$('fqMsg'),scroller=$('fqScroll'),detail=$('fqDetail'),art=$('fqArt');
  var authBox=$('fqAuth'),bar=$('fqBar'),userBox=$('fqUser'),panel=$('fqPanel'),panelBody=$('fqPanelBody');
  var Auth=window.ZeusFaqAuth,pendingId='';
  function sess(){return Auth?Auth.load():null;}
  function authed(){return !!sess();}

  function urlFor(id){
    var u=new URL(location.href);u.searchParams.delete(PARAM);
    var q=u.searchParams.toString();
    return u.pathname+'?'+(q?q+'&':'')+PARAM+(id?'='+encodeURIComponent(id):'')+u.hash;
  }
  function baseUrl(){var u=new URL(location.href);u.searchParams.delete(PARAM);return u.pathname+u.search+u.hash;}
  function setUrl(url){try{history.replaceState(history.state,'',url);}catch(e){}}
  var homeTitle=document.title;

  var posts=null,loading=null,loadedAt=0,postCache={};
  function getJson(url){
    return fetch(url,{headers:{'Accept':'application/json'},cache:'no-store'})
      .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok){var e=new Error(j&&j.error||'load');e.status=r.status;throw e;}return j;});});
  }
  function api(action,data){
    if(!Auth||!authed()){var e0=new Error('auth');e0.auth=true;return Promise.reject(e0);}
    return Auth.call(action,data).then(function(j){
      if(j&&j.error==='unauthorized'){expired();var e=new Error('auth');e.auth=true;throw e;}
      return j||{ok:false};
    });
  }
  function load(){
    if(loading)return loading;
    loading=api('feed')
      .then(function(j){if(!j.ok||!Array.isArray(j.posts))throw new Error('load');posts=j.posts;loadedAt=Date.now();postCache={};return posts;})
      .finally(function(){loading=null;});
    return loading;
  }
  function loadPost(id){
    var hit=postCache[id];
    if(hit&&Date.now()-hit.at<60000)return Promise.resolve(hit.post);
    return api('post',{id:id}).then(function(j){
      if(!j.ok||!j.post||!Array.isArray(j.post.blocks)){var e=new Error('load');if(j.error==='not_found')e.status=404;throw e;}
      postCache[id]={post:j.post,at:Date.now()};return j.post;
    });
  }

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
    var ph=function(){th.appendChild(el('span','fq-ph','FAQ'));};
    if(cv&&cv.src){
      var im=document.createElement('img');
      im.alt='';im.loading='lazy';im.decoding='async';
      im.onload=function(){im.classList.add('ok');};
      im.onerror=function(){im.remove();ph();};
      im.src=cv.src;th.appendChild(im);
    }else ph();
    if(cv&&cv.video){var pl=el('span','fq-play');pl.innerHTML=ICON.play;th.appendChild(pl);}
    var b=el('div','fq-cbody');
    b.appendChild(el('h3','fq-ct',p.title||''));
    if(p.excerpt)b.appendChild(el('p','fq-ex',p.excerpt));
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
      [80,95,60].forEach(function(w){var l=el('div','fq-sk-line');l.style.width=w+'%';b.appendChild(l);});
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
    if(!posts){skeleton(8);msg.hidden=true;}
    load().then(render).catch(function(err){
      if(err&&err.auth)return;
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
  function renderBlocks(blocks,opt){
    var imgUrl=opt&&opt.img||imgSrc,box=el('div','fq-blocks'),imgCount=0;
    blocks.forEach(function(b){
      if(b.t==='text'){
        var t=el('div','fq-text');
        if(Array.isArray(b.r)){
          b.r.forEach(function(r){
            var cls=[];
            if(r.b)cls.push('fb');if(r.i)cls.push('fi');if(r.u)cls.push('fu');if(r.s)cls.push('fs');
            if(r.c&&COLORS.hasOwnProperty(r.c))cls.push('fc-'+r.c);
            if(SIZES.hasOwnProperty(r.z))cls.push('fz-'+r.z);
            if(typeof r.h==='string'&&/^https?:\/\//i.test(r.h)){
              var a=el('a',cls.join(' ')||null);a.href=r.h;a.target='_blank';a.rel='noopener noreferrer';a.textContent=String(r.x||'');t.appendChild(a);
            }
            else if(cls.length){var sp=el('span',cls.join(' '));linkify(sp,String(r.x||''));t.appendChild(sp);}
            else linkify(t,String(r.x||''));
          });
        }else linkify(t,String(b.v||''));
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
      else if(b.t==='video'){
        if(opt&&opt.draft){
          var dv=el('div','fq-vid-err');
          if(b.poster){var dp=document.createElement('img');dp.className='fq-img';dp.alt='';dp.src=imgUrl(b.poster);dp.onerror=function(){dp.remove();};dv.appendChild(dp);}
          dv.appendChild(el('p',null,'영상 (임시저장 미리보기에서는 재생되지 않아요)'));
          box.appendChild(dv);
        }else box.appendChild(videoBlock(b));
      }
      else if(b.t==='youtube')box.appendChild(frame('https://www.youtube-nocookie.com/embed/'+encodeURIComponent(b.v)+'?rel=0&playsinline=1','YouTube 영상'));
    });
    return box;
  }
  var detailSeq=0,detailId='';
  function openDetail(p,opt){
    if(!authed()){pendingId=p.id;if(isOpen)showAuth();return;}
    var seq=++detailSeq;
    detailId=p.id;
    art.textContent='';
    var h1=el('h1',null,p.title||''),mt=p.createdAt?meta(p):el('div','fq-meta');
    art.appendChild(h1);art.appendChild(mt);
    var body=el('div','fq-loading');
    [92,100,76,88].forEach(function(w){var l=el('div','fq-sk-line');l.style.width=w+'%';body.appendChild(l);});
    art.appendChild(body);
    detail.hidden=false;detail.scrollTop=0;
    if(!opt||opt.push!==false){try{history.pushState({[STATE]:2},'',urlFor(p.id));}catch(e){}}
    if(p.title)document.title=p.title+' · FAQ';
    setTimeout(function(){try{$('fqDetailBack').focus({preventScroll:true});}catch(e){}},30);
    var show=function(){
      loadPost(p.id).then(function(full){
        if(seq!==detailSeq||detail.hidden)return;
        if(!p.title){h1.textContent=full.title||'';var nm=meta(full);mt.replaceWith(nm);mt=nm;}
        document.title=(full.title||'FAQ')+' · FAQ';
        body.replaceWith(renderBlocks(full.blocks));
        art.appendChild(commentSection(p.id,function(){return seq===detailSeq&&!detail.hidden;}));
      }).catch(function(err){
        if(seq!==detailSeq||detail.hidden)return;
        if(err&&err.auth)return;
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
  function closeDetailNow(){detailSeq++;detailId='';detail.hidden=true;art.textContent='';document.title=homeTitle;}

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

  /* ---------- 클랜원 로그인 · 닉네임 · 메뉴 ---------- */
  var authUi=null;
  function showAuth(message){
    bar.hidden=true;userBox.hidden=true;scroller.classList.remove('authed');
    grid.textContent='';msg.hidden=true;authBox.hidden=false;
    if(!Auth){authBox.textContent='로그인 화면을 불러오지 못했어요. 새로고침해 주세요.';return;}
    authUi=Auth.mount(authBox,{message:message||'',onDone:function(){
      authUi=null;posts=null;postCache={};
      showApp();refresh();
      if(pendingId){var id=pendingId;pendingId='';openDetail({id:id},{push:false});}
    }});
  }
  function showApp(){
    var s=sess();if(!s)return showAuth();
    if(authUi){authUi.destroy();authUi=null;}
    authBox.hidden=true;authBox.textContent='';
    $('fqWho').textContent=s.nick+'님'+(s.isSuper?' · 전체 관리':'');
    userBox.hidden=false;bar.hidden=false;scroller.classList.add('authed');
    $('fqDraftsBtn').hidden=!s.isSuper;
  }
  function expired(){
    if(Auth)Auth.save(null);
    posts=null;postCache={};closePanel();
    if(!detail.hidden){closeDetailNow();setUrl(urlFor(''));}
    if(isOpen)showAuth('로그인이 만료됐어요. 다시 로그인해 주세요.');
  }
  $('fqLogout').addEventListener('click',function(){
    if(!confirm('로그아웃할까요?'))return;
    if(Auth){Auth.call('logout');Auth.save(null);}
    posts=null;postCache={};showAuth();
  });
  $('fqPw').addEventListener('click',function(){
    if(!Auth)return;
    Auth.changePassword({onDone:function(){toast('비밀번호를 바꿨어요');},onExpired:expired});
  });
  $('fqDraftsBtn').addEventListener('click',openDrafts);
  $('fqPanelBack').addEventListener('click',closePanel);

  var dtFmt;
  try{dtFmt=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});}catch(e){dtFmt=null;}
  function fmtDateTime(ms){var d=new Date(Number(ms)||0);return dtFmt?dtFmt.format(d):d.toLocaleString();}

  /* ---------- 전체 관리자: 다른 회원의 임시저장 (읽기 전용) ---------- */
  var panelSeq=0;
  function closePanel(){panelSeq++;panel.hidden=true;panelBody.textContent='';}
  function openDrafts(){
    var my=++panelSeq;
    panel.hidden=false;panel.scrollTop=0;panelBody.textContent='';
    panelBody.appendChild(el('h1',null,'회원 임시저장'));
    panelBody.appendChild(el('p','fq-pnote','다른 회원이 임시저장한 글이에요. 전체 관리자만 볼 수 있고, 여기서는 읽기만 할 수 있어요.'));
    var list=el('div','fq-dlist');list.appendChild(el('p','fq-pnote','불러오는 중…'));panelBody.appendChild(list);
    setTimeout(function(){try{$('fqPanelBack').focus({preventScroll:true});}catch(e){}},30);
    api('draftAll').then(function(j){
      if(my!==panelSeq)return;
      list.textContent='';
      if(!j.ok){list.appendChild(el('p','fq-pnote',j.error==='forbidden'?'전체 관리자만 볼 수 있어요.':'임시저장 목록을 불러오지 못했어요.'));return;}
      if(!j.drafts.length){list.appendChild(el('p','fq-pnote','다른 회원의 임시저장이 없어요.'));return;}
      j.drafts.forEach(function(x){
        var it=el('button','fq-ditem');it.type='button';
        var n=el('span','fq-nick');n.innerHTML=ICON.user;n.appendChild(document.createTextNode(x.nick||''));
        it.appendChild(n);
        it.appendChild(el('b','fq-dtitle'+(x.title?'':' none'),x.title||'(제목 없음)'));
        if(x.excerpt)it.appendChild(el('span','fq-dex',x.excerpt));
        it.appendChild(el('span','fq-dmeta','마지막 저장 '+fmtDateTime(x.updatedAt)));
        it.addEventListener('click',function(){openDraft(x);});
        list.appendChild(it);
      });
    }).catch(function(){});
  }
  function openDraft(x){
    var my=++panelSeq;
    panelBody.textContent='';panel.scrollTop=0;
    var back=el('button','fq-linkbtn','← 임시저장 목록');back.type='button';back.addEventListener('click',openDrafts);
    panelBody.appendChild(back);
    panelBody.appendChild(el('h1',null,x.title||'(제목 없음)'));
    var m=el('div','fq-meta');var n=el('span','fq-nick');n.innerHTML=ICON.user;n.appendChild(document.createTextNode(x.nick||''));
    m.appendChild(n);m.appendChild(el('span',null,'임시저장 · '+fmtDateTime(x.updatedAt)));panelBody.appendChild(m);
    var body=el('p','fq-pnote','불러오는 중…');panelBody.appendChild(body);
    api('draftView',{draftId:x.id}).then(function(j){
      if(my!==panelSeq)return;
      if(!j.ok){body.textContent='임시저장을 찾을 수 없어요. 이미 삭제됐거나 기간이 지났을 수 있어요.';return;}
      body.replaceWith(j.draft.blocks.length?renderBlocks(j.draft.blocks,{img:draftImgUrl,draft:true}):el('p','fq-pnote','내용이 없어요.'));
    }).catch(function(){});
  }

  /* ---------- 댓글 · 답글 (일반 텍스트, 무제한 답글) ---------- */
  var CM_MAX=2000;
  var CM_MSG={comment_empty:'내용을 입력해 주세요.',comment_too_long:'2000자까지 쓸 수 있어요.',forbidden:'내 댓글만 수정·삭제할 수 있어요.',not_found:'이미 삭제된 댓글이거나 글이 없어요.',parent_gone:'답글을 달 댓글이 삭제됐어요.',network:'인터넷 연결을 확인해 주세요.'};
  function cmErr(code){return CM_MSG[code]||'처리하지 못했어요. 잠시 후 다시 시도해 주세요.';}
  function cmForm(value,label,onSubmit,onCancel){
    var f=el('form','fq-cform');f.noValidate=true;
    var ta=el('textarea','fq-cta');ta.maxLength=CM_MAX;ta.rows=3;ta.placeholder=label;ta.value=value||'';ta.setAttribute('aria-label',label);
    var row=el('div','fq-crow'),cnt=el('span','fq-ccnt'),er=el('span','fq-cerr');er.setAttribute('role','alert');
    var btns=el('div','fq-cbtns');
    if(onCancel){var c=el('button','fq-cbtn','취소');c.type='button';c.addEventListener('click',onCancel);btns.appendChild(c);}
    var ok=el('button','fq-cbtn primary',value?'저장':'등록');ok.type='submit';btns.appendChild(ok);
    function upd(){cnt.textContent=ta.value.length+' / '+CM_MAX;}
    ta.addEventListener('input',upd);upd();
    row.appendChild(er);row.appendChild(cnt);row.appendChild(btns);
    f.appendChild(ta);f.appendChild(row);
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var v=ta.value.trim();
      if(!v){er.textContent=cmErr('comment_empty');ta.focus();return;}
      ok.disabled=true;er.textContent='';
      onSubmit(v).then(function(code){ok.disabled=false;if(code)er.textContent=cmErr(code);else if(!onCancel){ta.value='';upd();}});
    });
    f._ta=ta;
    return f;
  }
  function commentSection(postId,alive){
    var sec=el('section','fq-cm');
    var h=el('h2','fq-cm-h','댓글 '),count=el('span',null,'');h.appendChild(count);sec.appendChild(h);
    var list=el('div','fq-clist');
    function act(action,data){
      return api(action,data).then(function(j){if(!j.ok)return j.error||'error';reload();return '';},function(err){return err&&err.auth?'':'network';});
    }
    sec.appendChild(cmForm('','댓글을 남겨 주세요 (글자만 쓸 수 있어요)',function(v){return act('cAdd',{id:postId,text:v});}));
    sec.appendChild(list);
    var comments=[];
    function reload(){
      return api('cList',{id:postId}).then(function(j){
        if(!alive())return;
        if(!j.ok){list.textContent='';list.appendChild(el('p','fq-pnote','댓글을 불러오지 못했어요.'));return;}
        comments=j.comments||[];paint();
      }).catch(function(){});
    }
    function paint(){
      list.textContent='';
      var byId={},kids={},roots=[];
      comments.forEach(function(c){byId[c.id]=c;});
      comments.forEach(function(c){
        if(c.parent&&byId[c.parent])(kids[c.parent]=kids[c.parent]||[]).push(c);else roots.push(c);
      });
      count.textContent=String(comments.filter(function(c){return !c.deleted;}).length);
      if(!roots.length){list.appendChild(el('p','fq-pnote','아직 댓글이 없어요. 첫 댓글을 남겨 보세요.'));return;}
      roots.forEach(function(c){list.appendChild(item(c,0));});
      function item(c,depth){
        var wrap=el('div','fq-c'+(depth?' reply':'')+(c.deleted?' gone':''));wrap.dataset.depth=String(depth);
        var box=el('div','fq-cbox');
        var head=el('div','fq-chead');
        if(depth){
          var p=byId[c.parent];
          head.appendChild(el('span','fq-rtag','↳ 답글'+(p&&!p.deleted&&p.nick?' · '+p.nick+'님에게':'')));
        }
        if(c.deleted){
          box.appendChild(head);box.appendChild(el('p','fq-ctext gone','삭제된 댓글이에요.'));
        }else{
          var n=el('span','fq-nick');n.innerHTML=ICON.user;n.appendChild(document.createTextNode(c.nick||''));head.appendChild(n);
          var t=el('time','fq-ctime',fmtDateTime(c.createdAt)+(c.updatedAt>c.createdAt?' (수정됨)':''));t.dateTime=new Date(Number(c.createdAt)||0).toISOString();
          head.appendChild(t);box.appendChild(head);
          var text=el('p','fq-ctext',c.text);box.appendChild(text);
          var acts=el('div','fq-cacts');
          var rp=el('button','fq-clink','답글');rp.type='button';acts.appendChild(rp);
          var slot=el('div','fq-cslot');
          rp.addEventListener('click',function(){
            if(slot.firstChild){slot.textContent='';return;}
            var f=cmForm('',c.nick+'님에게 답글 쓰기',function(v){return act('cAdd',{id:postId,parent:c.id,text:v});},function(){slot.textContent='';});
            f.querySelector('.fq-cbtn.primary').textContent='답글 등록';
            slot.appendChild(f);f._ta.focus();
          });
          if(c.canEdit){
            var ed=el('button','fq-clink','수정');ed.type='button';
            var del=el('button','fq-clink danger','삭제');del.type='button';
            ed.addEventListener('click',function(){
              var f=cmForm(c.text,'댓글 수정',function(v){return act('cEdit',{cid:c.id,text:v});},function(){f.replaceWith(text);acts.hidden=false;});
              text.replaceWith(f);acts.hidden=true;slot.textContent='';f._ta.focus();
            });
            del.addEventListener('click',function(){
              var whose=c.own?'':c.nick+'님의 ';
              if(!confirm(whose+'댓글을 삭제할까요?\n삭제하면 되돌릴 수 없어요. (달린 답글은 그대로 남아요)'))return;
              act('cDelete',{cid:c.id}).then(function(code){if(code)toast(cmErr(code));});
            });
            acts.appendChild(ed);acts.appendChild(del);
          }
          box.appendChild(acts);box.appendChild(slot);
        }
        wrap.appendChild(box);
        var ks=kids[c.id];
        if(ks&&ks.length){
          var kb=el('div','fq-ckids');
          ks.forEach(function(k){kb.appendChild(item(k,depth+1));});
          wrap.appendChild(kb);
        }
        return wrap;
      }
    }
    list.appendChild(el('p','fq-pnote','댓글 불러오는 중…'));
    reload();
    return sec;
  }

  var STATE='__zeusFaq',isOpen=false,lastFocus=null;
  function open(opt){
    if(isOpen)return;
    isOpen=true;lastFocus=document.activeElement;
    root.classList.add('open');root.setAttribute('aria-hidden','false');
    document.body.classList.add('faq-open');
    if(!authed())showAuth();
    else{
      showApp();
      if(posts)render();
      if(!posts||Date.now()-loadedAt>60000)refresh();
    }
    scroller.scrollTop=0;
    if(!opt||opt.push!==false){try{history.pushState({[STATE]:1},'',urlFor(''));}catch(e){}}
    setTimeout(function(){if(isOpen&&window.__zeusHomeHold)window.__zeusHomeHold(true);},350);
    setTimeout(function(){try{$('fqBack').focus({preventScroll:true});}catch(e){}},50);
  }
  function closeNow(){
    if(!isOpen)return;
    isOpen=false;closeDetailNow();closePanel();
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
    if(!panel.hidden)closePanel();else goBack();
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
  function start(){bind();initFromUrl();}
  if(document.getElementById('goFaq'))start();else document.addEventListener('DOMContentLoaded',start,{once:true});

  var prefetched=false;
  function prefetch(){if(prefetched||posts||!authed())return;prefetched=true;load().catch(function(){prefetched=false;});}
  window.addEventListener('zeus:motionwarm',function(){setTimeout(prefetch,500);},{once:true});
  window.addEventListener('load',function(){setTimeout(prefetch,15000);},{once:true});

  window.__zeusFaq={open:open,close:goBack};
})();
