(function(){
  'use strict';
  var API='/api/faq';
  function imgUrl(id){return '/api/faq-image?id='+encodeURIComponent(id);}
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
      '<header class="fq-head"><h2 class="fq-title">FAQ</h2><p class="fq-sub">ZEUS CLAN · 자주 묻는 질문</p></header>'+
      '<div class="fq-grid" id="fqGrid"></div>'+
      '<div class="fq-msg" id="fqMsg" hidden></div>'+
    '</div>'+
    '<div class="fq-detail" id="fqDetail" hidden>'+
      '<button class="fq-back" id="fqDetailBack" type="button" aria-label="목록으로">'+ICON.back+'</button>'+
      '<button class="fq-back fq-share" id="fqShare" type="button" aria-label="글 링크 복사">'+ICON.share+'</button>'+
      '<div class="fq-toast" id="fqToast" role="status" aria-live="polite" hidden></div>'+
      '<article class="fq-art" id="fqArt"></article>'+
    '</div>';
  document.body.appendChild(root);
  var $=function(id){return root.querySelector('#'+id);};
  var grid=$('fqGrid'),msg=$('fqMsg'),scroller=$('fqScroll'),detail=$('fqDetail'),art=$('fqArt');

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
  function load(){
    if(loading)return loading;
    loading=getJson(API)
      .then(function(j){if(!Array.isArray(j.posts))throw new Error('load');posts=j.posts;loadedAt=Date.now();postCache={};return posts;})
      .finally(function(){loading=null;});
    return loading;
  }
  function loadPost(id){
    var hit=postCache[id];
    if(hit&&Date.now()-hit.at<60000)return Promise.resolve(hit.post);
    return getJson(API+'?id='+encodeURIComponent(id)).then(function(j){
      if(!j.post||!Array.isArray(j.post.blocks))throw new Error('load');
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
    load().then(render).catch(function(){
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
      else if(b.t==='video')box.appendChild(videoBlock(b));
      else if(b.t==='youtube')box.appendChild(frame('https://www.youtube-nocookie.com/embed/'+encodeURIComponent(b.v)+'?rel=0&playsinline=1','YouTube 영상'));
    });
    return box;
  }
  var detailSeq=0,detailId='';
  function openDetail(p,opt){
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
      }).catch(function(err){
        if(seq!==detailSeq||detail.hidden)return;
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

  var STATE='__zeusFaq',isOpen=false,lastFocus=null;
  function open(opt){
    if(isOpen)return;
    isOpen=true;lastFocus=document.activeElement;
    root.classList.add('open');root.setAttribute('aria-hidden','false');
    document.body.classList.add('faq-open');
    if(posts)render();
    if(!posts||Date.now()-loadedAt>60000)refresh();
    scroller.scrollTop=0;
    if(!opt||opt.push!==false){try{history.pushState({[STATE]:1},'',urlFor(''));}catch(e){}}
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
  document.addEventListener('keydown',function(e){if(isOpen&&e.key==='Escape'){e.preventDefault();goBack();}});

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
  function prefetch(){if(prefetched||posts)return;prefetched=true;load().catch(function(){prefetched=false;});}
  window.addEventListener('zeus:motionwarm',function(){setTimeout(prefetch,500);},{once:true});
  window.addEventListener('load',function(){setTimeout(prefetch,15000);},{once:true});

  window.__zeusFaq={open:open,close:goBack};
})();
