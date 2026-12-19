(function(){
  'use strict';
  var API='/api/faq',STORE='zeusFaqMember',STATE='__zeusClan';
  var REASONS=['욕설','분쟁','부계정','무언탈퇴','닉네임 불량','기타'];
  var MAX_SHOTS=5,MAX_SIDE=2048,KEEP_BYTES=1500000,MAX_BYTES=8*1024*1024;
  var TYPE_CLS={'가입':'join','탈퇴':'leave','블랙':'black'};
  var MSG={
    clan_joined:'이미 가입된 유저입니다.',
    clan_no_record:'가입기록이 없는 유저입니다.',
    clan_already_banned:'이미 추방된 유저입니다.',
    clan_already_left:'이미 탈퇴한 유저입니다.',
    clan_invalid_uid:'UID를 확인해 주세요. (영문 대문자·숫자 7~16자, 영문 O 사용 불가)',
    clan_need_image:'인게임 프로필 사진을 올려 주세요.',
    clan_need_reason:'사유를 하나 이상 골라 주세요.',
    clan_too_many_images:'스크린샷은 5장까지 올릴 수 있어요.',
    clan_folder:'사진을 저장할 드라이브 폴더를 찾지 못했어요.',
    clan_undo_expired:'처리 후 24시간이 지나 되돌릴 수 없어요.',
    clan_undo_forbidden:'다른 관리자가 처리한 기록은 되돌릴 수 없어요.',
    clan_undo_done:'이미 되돌린 기록이에요.',
    clan_undo_changed:'시트가 그 사이 바뀌어 되돌릴 수 없어요.',
    invalid_image:'이미지 파일만 올릴 수 있어요.',
    image_too_large:'사진이 너무 커요. 8MB 이하로 올려 주세요.',
    invalid:'입력한 내용을 확인해 주세요.',
    forbidden:'관리자만 사용할 수 있어요.',
    not_found:'기록을 찾지 못했어요.',
    busy:'다른 처리가 진행 중이에요. 잠시 뒤 다시 시도해 주세요.',
    network:'인터넷 연결을 확인해 주세요.'
  };
  var WHY={clan_undo_expired:'24시간 지남',clan_undo_forbidden:'다른 관리자',clan_undo_done:'되돌림'};
  var ICON_BACK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

  function $(id){return document.getElementById(id);}
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function session(){
    try{var s=JSON.parse(localStorage.getItem(STORE)||'null');return s&&typeof s.token==='string'&&s.isAdmin?s:null;}catch(e){return null;}
  }
  function call(action,data){
    var s=session();
    var body=Object.assign({action:action,token:s?s.token:''},data||{});
    return fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},cache:'no-store',body:JSON.stringify(body)})
      .then(function(r){return r.json().catch(function(){return {ok:false,error:'upstream_error'};});})
      .catch(function(){return {ok:false,error:'network'};})
      .then(function(j){return j||{ok:false,error:'upstream_error'};});
  }
  function errText(j){return MSG[j&&j.error]||'처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.';}
  function cleanUid(v){return String(v||'').trim().toUpperCase();}
  function uidOk(v){return /^[0-9A-Z]{7,16}$/.test(v)&&v.indexOf('O')===-1;}
  function pad(n){return (n<10?'0':'')+n;}
  function fmt(t){var d=new Date(t);return d.getFullYear()+'.'+pad(d.getMonth()+1)+'.'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());}

  var root=el('div');root.id='clanAdmin';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','클랜원 관리');root.setAttribute('aria-hidden','true');
  root.innerHTML=
    '<div class="ca-scroll"><header class="ca-head"><h1 class="ca-title">클랜원 관리</h1><p class="ca-who" id="caWho"></p></header>'+
    '<div class="ca-wrap">'+
      '<div class="ca-tabs" role="tablist">'+
        '<button class="ca-tab" type="button" role="tab" data-tab="join">신규 등록</button>'+
        '<button class="ca-tab" type="button" role="tab" data-tab="leave">탈퇴 등록</button>'+
        '<button class="ca-tab" type="button" role="tab" data-tab="black">블랙리스트</button>'+
        '<button class="ca-tab" type="button" role="tab" data-tab="log">처리 기록</button>'+
      '</div>'+
      '<form class="ca-panel" data-panel="join" id="caJoin" novalidate>'+
        '<label class="ca-label" for="caJoinNick">닉네임</label><input class="ca-field" id="caJoinNick" maxlength="100" autocomplete="off">'+
        '<label class="ca-label" for="caJoinUid">UID</label><input class="ca-field uid" id="caJoinUid" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false">'+
        '<label class="ca-label" for="caJoinAge">나이</label><input class="ca-field" id="caJoinAge" maxlength="20" autocomplete="off">'+
        '<span class="ca-label">인게임 프로필</span><div class="ca-file"><button class="ca-pick" type="button" id="caJoinPick">사진 선택</button></div>'+
        '<input type="file" id="caJoinFile" accept="image/*" hidden><div class="ca-thumbs" id="caJoinThumbs"></div>'+
        '<p class="ca-err" id="caJoinErr" role="alert"></p><button class="ca-btn" type="submit">신규 등록</button>'+
      '</form>'+
      '<form class="ca-panel" data-panel="leave" id="caLeave" novalidate hidden>'+
        '<label class="ca-label" for="caLeaveUid">UID</label><input class="ca-field uid" id="caLeaveUid" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false">'+
        '<p class="ca-hint">그 UID로 기록된 모든 줄의 현황이 탈퇴로 바뀌고, 로그인된 기기는 바로 로그아웃돼요.</p>'+
        '<p class="ca-err" id="caLeaveErr" role="alert"></p><button class="ca-btn" type="submit">탈퇴 등록</button>'+
      '</form>'+
      '<form class="ca-panel" data-panel="black" id="caBlack" novalidate hidden>'+
        '<label class="ca-label" for="caBlackNick">닉네임</label><input class="ca-field" id="caBlackNick" maxlength="100" autocomplete="off">'+
        '<label class="ca-label" for="caBlackUid">UID</label><input class="ca-field uid" id="caBlackUid" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false">'+
        '<span class="ca-label">사유 <small>여러 개 선택</small></span><div class="ca-reasons" id="caReasons"></div>'+
        '<label class="ca-label" for="caBlackDetail">상세 내용 <small>(선택)</small></label><textarea class="ca-field" id="caBlackDetail" maxlength="1000"></textarea>'+
        '<span class="ca-label">스크린샷 <small>(선택, 최대 5장)</small></span><div class="ca-file"><button class="ca-pick" type="button" id="caBlackPick">사진 선택</button></div>'+
        '<input type="file" id="caBlackFile" accept="image/*" multiple hidden><div class="ca-thumbs" id="caBlackThumbs"></div>'+
        '<p class="ca-err" id="caBlackErr" role="alert"></p><button class="ca-btn danger" type="submit">블랙리스트 등록</button>'+
      '</form>'+
      '<section class="ca-panel" data-panel="log" hidden>'+
        '<div class="ca-logtop"><p>최근 7일 · 되돌리기는 처리 후 24시간 안</p><button class="ca-small" type="button" id="caLogReload">새로고침</button></div>'+
        '<ul class="ca-log" id="caLog"></ul>'+
      '</section>'+
    '</div></div>'+
    '<button class="ca-back" type="button" id="caBack" aria-label="뒤로가기">'+ICON_BACK+'</button>'+
    '<div class="ca-modal" id="caModal" hidden><div class="ca-box" role="alertdialog" aria-modal="true" aria-labelledby="caModalMsg">'+
      '<p class="ca-box-msg" id="caModalMsg"></p><p class="ca-box-sub" id="caModalSub"></p>'+
      '<div class="ca-box-btns"><button class="no" type="button" id="caModalNo"></button><button class="yes" type="button" id="caModalYes"></button></div>'+
    '</div></div>'+
    '<div class="ca-toast" id="caToast" role="status" aria-live="polite" hidden></div>';
  document.body.appendChild(root);

  REASONS.forEach(function(r){
    var l=el('label','ca-chip'),i=el('input');i.type='checkbox';i.value=r;l.appendChild(i);l.appendChild(el('span',null,r));$('caReasons').appendChild(l);
  });
  Array.prototype.forEach.call(root.querySelectorAll('.ca-field.uid'),function(f){
    f.addEventListener('input',function(){var p=f.selectionStart,v=f.value.toUpperCase().replace(/\s+/g,'');if(v!==f.value){f.value=v;try{f.setSelectionRange(p,p);}catch(e){}}});
  });

  var toastTimer=0;
  function toast(t){var b=$('caToast');b.textContent=t;b.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(function(){b.hidden=true;},3200);}

  var modalDone=null;
  function ask(o){
    return new Promise(function(res){
      $('caModalMsg').textContent=o.msg;$('caModalSub').textContent=o.sub||'';
      var yes=$('caModalYes'),no=$('caModalNo');
      yes.textContent=o.yes||'확인';yes.className='yes'+(o.danger?' danger':'');
      no.textContent=o.no||'취소';no.hidden=!!o.single;
      $('caModal').hidden=false;
      modalDone=function(v){$('caModal').hidden=true;modalDone=null;res(v);};
      setTimeout(function(){try{(o.single?yes:no).focus({preventScroll:true});}catch(e){}},30);
    });
  }
  $('caModalYes').addEventListener('click',function(){if(modalDone)modalDone(true);});
  $('caModalNo').addEventListener('click',function(){if(modalDone)modalDone(false);});
  $('caModal').addEventListener('click',function(e){if(e.target===$('caModal')&&modalDone)modalDone(false);});

  function expired(){
    return ask({msg:'로그인이 만료됐어요.',sub:'클랜 가이드에서 다시 로그인해 주세요.',yes:'클랜 가이드 열기',single:true}).then(function(go){
      close(go?function(){if(window.__zeusFaq&&window.__zeusFaq.open)window.__zeusFaq.open();}:null);
    });
  }
  function fail(j,errBox){
    if(j&&j.error==='unauthorized'){expired();return;}
    if(errBox)errBox.textContent=errText(j);else toast(errText(j));
  }

  var tab='join';
  function show(t){
    tab=t;
    Array.prototype.forEach.call(root.querySelectorAll('.ca-tab'),function(b){b.setAttribute('aria-selected',b.dataset.tab===t?'true':'false');});
    Array.prototype.forEach.call(root.querySelectorAll('.ca-panel'),function(p){p.hidden=p.dataset.panel!==t;});
    if(t==='log')loadLog();
  }
  Array.prototype.forEach.call(root.querySelectorAll('.ca-tab'),function(b){b.addEventListener('click',function(){show(b.dataset.tab);});});

  function readFile(file){
    return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result));};r.onerror=function(){rej(new Error('read'));};r.readAsDataURL(file);});
  }
  function loadImg(src){
    return new Promise(function(res,rej){var i=new Image();i.onload=function(){res(i);};i.onerror=function(){rej(new Error('img'));};i.src=src;});
  }
  function shrink(file){
    if(!/^image\//.test(file.type))return Promise.reject(new Error('invalid_image'));
    var keep=/^image\/(jpeg|png|webp|gif)$/.test(file.type);
    return readFile(file).then(function(url){
      if(file.type==='image/gif'){
        if(file.size>MAX_BYTES)throw new Error('image_too_large');
        return {mime:'image/gif',data:url.slice(url.indexOf(',')+1),url:url};
      }
      return loadImg(url).then(function(img){
        var w=img.naturalWidth,h=img.naturalHeight,big=Math.max(w,h);
        if(keep&&big<=MAX_SIDE&&file.size<=KEEP_BYTES)return {mime:file.type,data:url.slice(url.indexOf(',')+1),url:url};
        var k=Math.min(1,MAX_SIDE/big),c=document.createElement('canvas');
        c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
        var g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
        var out=c.toDataURL('image/jpeg',0.86);
        if(out.length*0.75>MAX_BYTES)throw new Error('image_too_large');
        return {mime:'image/jpeg',data:out.slice(out.indexOf(',')+1),url:out};
      });
    });
  }

  function picker(btnId,inputId,thumbsId,max,errBox){
    var items=[];
    function draw(){
      var box=$(thumbsId);box.textContent='';
      items.forEach(function(it,i){
        var t=el('div','ca-thumb'),im=el('img');im.src=it.url;im.alt='';t.appendChild(im);
        var x=el('button',null,'×');x.type='button';x.setAttribute('aria-label','사진 빼기');
        x.addEventListener('click',function(){items.splice(i,1);draw();});
        t.appendChild(x);box.appendChild(t);
      });
      $(btnId).disabled=items.length>=max;
      $(btnId).textContent=max===1&&items.length?'사진 바꾸기':'사진 선택';
      if(max===1)$(btnId).disabled=false;
    }
    $(btnId).addEventListener('click',function(){$(inputId).click();});
    $(inputId).addEventListener('change',function(){
      var files=Array.prototype.slice.call($(inputId).files||[]);$(inputId).value='';
      if(!files.length)return;
      if(max===1){items=[];files=files.slice(0,1);}
      else if(items.length+files.length>max){$(errBox).textContent=MSG.clan_too_many_images;files=files.slice(0,max-items.length);}
      $(btnId).disabled=true;
      files.reduce(function(p,f){
        return p.then(function(){return shrink(f).then(function(r){items.push(r);}).catch(function(e){$(errBox).textContent=MSG[e.message]||MSG.invalid_image;});});
      },Promise.resolve()).then(draw);
    });
    return {list:function(){return items.map(function(i){return {mime:i.mime,data:i.data};});},count:function(){return items.length;},reset:function(){items=[];draw();}};
  }
  var joinPics=picker('caJoinPick','caJoinFile','caJoinThumbs',1,'caJoinErr');
  var blackPics=picker('caBlackPick','caBlackFile','caBlackThumbs',MAX_SHOTS,'caBlackErr');

  var sending=false;
  function busy(form,on){
    sending=on;
    var b=form.querySelector('.ca-btn');b.disabled=on;
    if(on){b.dataset.label=b.textContent;b.textContent='처리 중…';}else if(b.dataset.label){b.textContent=b.dataset.label;}
  }
  function nickUid(nick,uid){return (nick?nick+' ':'')+'('+uid+')';}

  $('caJoin').addEventListener('submit',function(e){
    e.preventDefault();if(sending)return;
    var form=$('caJoin'),err=$('caJoinErr');err.textContent='';
    var nick=$('caJoinNick').value.trim(),uid=cleanUid($('caJoinUid').value),age=$('caJoinAge').value.trim();
    if(!nick){err.textContent='닉네임을 입력해 주세요.';return;}
    if(!uidOk(uid)){err.textContent=MSG.clan_invalid_uid;return;}
    if(!age){err.textContent='나이를 입력해 주세요.';return;}
    if(!joinPics.count()){err.textContent=MSG.clan_need_image;return;}
    ask({msg:nickUid(nick,uid)+'\n신규 등록할까요?',yes:'등록하기'}).then(function(ok){
      if(!ok)return;
      var body={nick:nick,uid:uid,age:age,image:joinPics.list()[0]};
      busy(form,true);
      function send(force){
        body.force=!!force;
        return call('clanJoin',body).then(function(j){
          if(j.ok){busy(form,false);form.reset();joinPics.reset();logStale=true;toast('신규 등록했어요.');return;}
          if(j.error==='clan_banned_confirm'){
            return ask({msg:'추방된 유저입니다.',sub:'등록하면 이 UID의 예전 추방 기록도 모두 가입으로 바뀌어요.',yes:'등록하기',no:'취소하기'}).then(function(go){
              if(go)return send(true);
              busy(form,false);
            });
          }
          busy(form,false);fail(j,err);
        });
      }
      send(false);
    });
  });

  function lookup(uid){return call('clanFind',{uid:uid});}

  $('caLeave').addEventListener('submit',function(e){
    e.preventDefault();if(sending)return;
    var form=$('caLeave'),err=$('caLeaveErr');err.textContent='';
    var uid=cleanUid($('caLeaveUid').value);
    if(!uidOk(uid)){err.textContent=MSG.clan_invalid_uid;return;}
    busy(form,true);
    lookup(uid).then(function(f){
      busy(form,false);
      if(!f.ok){fail(f,err);return;}
      if(!f.found){err.textContent=MSG.clan_no_record;return;}
      if(f.counts['추방']){err.textContent=MSG.clan_already_banned;return;}
      if(!f.counts['가입']&&f.counts['탈퇴']){err.textContent=MSG.clan_already_left;return;}
      return ask({msg:nickUid(f.nick,uid)+'\n탈퇴 처리할까요?',sub:f.counts['가입']?'로그인된 기기는 바로 로그아웃돼요.':'',yes:'탈퇴 처리',danger:true}).then(function(ok){
        if(!ok)return;
        busy(form,true);
        return call('clanLeave',{uid:uid}).then(function(j){
          busy(form,false);
          if(j.ok){form.reset();logStale=true;toast('탈퇴 처리했어요.');return;}
          fail(j,err);
        });
      });
    });
  });

  $('caBlack').addEventListener('submit',function(e){
    e.preventDefault();if(sending)return;
    var form=$('caBlack'),err=$('caBlackErr');err.textContent='';
    var nick=$('caBlackNick').value.trim(),uid=cleanUid($('caBlackUid').value),detail=$('caBlackDetail').value.trim();
    var reasons=Array.prototype.filter.call(root.querySelectorAll('#caReasons input'),function(i){return i.checked;}).map(function(i){return i.value;});
    if(!nick){err.textContent='닉네임을 입력해 주세요.';return;}
    if(!uidOk(uid)){err.textContent=MSG.clan_invalid_uid;return;}
    if(!reasons.length){err.textContent=MSG.clan_need_reason;return;}
    busy(form,true);
    lookup(uid).then(function(f){
      busy(form,false);
      if(!f.ok){fail(f,err);return;}
      var change=f.found&&(f.counts['가입']||f.counts['탈퇴']);
      return ask({msg:nickUid(nick,uid)+'\n블랙리스트에 등록할까요?',sub:change?'ZEUS REGISTRATION에 기록된 '+(f.nick||'이 UID')+' 클랜원의 현황이 모두 추방으로 바뀌고, 디스코드와 관리자 알림이 전송돼요.':'',yes:'블랙리스트 등록',danger:true}).then(function(ok){
        if(!ok)return;
        busy(form,true);
        return call('clanBlack',{nick:nick,uid:uid,reasons:reasons,detail:detail,images:blackPics.list()}).then(function(j){
          busy(form,false);
          if(j.ok){form.reset();blackPics.reset();logStale=true;toast(j.alert?'블랙 처리하고 알림을 보냈어요.':'블랙리스트에 등록했어요.');return;}
          fail(j,err);
        });
      });
    });
  });

  var logStale=true,logSeq=0;
  function loadLog(force){
    if(!logStale&&!force)return;
    var seq=++logSeq,box=$('caLog');
    if(!box.children.length){box.textContent='';box.appendChild(el('li','ca-empty','불러오는 중…'));}
    call('clanLog').then(function(j){
      if(seq!==logSeq)return;
      if(!j.ok){box.textContent='';box.appendChild(el('li','ca-empty',errText(j)));fail(j);return;}
      logStale=false;drawLog(j.items||[]);
    });
  }
  function drawLog(items){
    var box=$('caLog');box.textContent='';
    if(!items.length){box.appendChild(el('li','ca-empty','최근 7일 동안 처리한 기록이 없어요.'));return;}
    items.forEach(function(it){
      var li=el('li','ca-item'+(it.undoneAt?' undone':'')),main=el('div','ca-item-main'),top=el('div','ca-item-top');
      top.appendChild(el('span','ca-badge t-'+(TYPE_CLS[it.type]||'join'),it.type));
      top.appendChild(el('span','ca-item-name',nickUid(it.nick,it.uid)));
      main.appendChild(top);
      var sub=fmt(it.at)+' · '+(it.byNick||'관리자');
      if(it.undoneAt)sub+='\n되돌림: '+(it.undoneBy||'')+' · '+fmt(it.undoneAt);
      var p=el('p','ca-item-sub');p.style.whiteSpace='pre-line';p.textContent=sub;main.appendChild(p);
      li.appendChild(main);
      var b=el('button','ca-undo',it.canUndo?'되돌리기':(WHY[it.why]||'되돌리기'));b.type='button';b.disabled=!it.canUndo;
      if(!it.canUndo&&MSG[it.why])b.title=MSG[it.why];
      b.addEventListener('click',function(){undo(it,b);});
      li.appendChild(b);box.appendChild(li);
    });
  }
  function undoText(it){
    if(it.type==='가입')return '추가한 줄을 지우고 예전 줄들의 현황을 처리 전으로 돌려요. 올린 프로필 사진은 드라이브 휴지통으로 가요.';
    if(it.type==='탈퇴')return '현황을 처리 전으로 돌려요. 로그아웃된 기기는 다시 로그인해야 해요.';
    return 'ZEUS BLACK에 추가한 줄을 지우고 현황을 처리 전으로 돌려요. 알림을 보냈다면 디스코드에 취소 메시지를 보내요.';
  }
  function undo(it,b){
    ask({msg:nickUid(it.nick,it.uid)+'\n'+it.type+' 처리를 되돌릴까요?',sub:undoText(it),yes:'되돌리기',danger:true}).then(function(ok){
      if(!ok)return;
      b.disabled=true;b.textContent='처리 중…';
      call('clanUndo',{id:it.id}).then(function(j){
        if(j.ok){drawLog(j.items||[]);toast('되돌렸어요.');return;}
        fail(j);loadLog(true);
      });
    });
  }
  $('caLogReload').addEventListener('click',function(){loadLog(true);});

  var isOpen=false,lastFocus=null;
  function setWho(){
    var s=session(),w=$('caWho');w.textContent='';
    if(!s)return;
    w.appendChild(el('b',null,s.nick||''));w.appendChild(document.createTextNode(s.isSuper?' · 전체 관리자':' · 관리자'));
  }
  function open(){
    if(isOpen)return;
    isOpen=true;lastFocus=document.activeElement;setWho();logStale=true;
    root.classList.add('open');root.setAttribute('aria-hidden','false');document.body.classList.add('clan-open');
    try{history.pushState({[STATE]:true},'',location.href);}catch(e){}
    setTimeout(function(){if(isOpen&&window.__zeusHomeHold)window.__zeusHomeHold(true);},400);
    show(tab);
    setTimeout(function(){try{$('caBack').focus({preventScroll:true});}catch(e){}},50);
  }
  function closeNow(){
    if(!isOpen)return;
    isOpen=false;
    if(modalDone)modalDone(false);
    root.classList.remove('open');root.setAttribute('aria-hidden','true');document.body.classList.remove('clan-open');
    if(window.__zeusHomeHold)window.__zeusHomeHold(false);
    if(lastFocus&&lastFocus.focus){try{lastFocus.focus({preventScroll:true});}catch(e){}}
  }
  var afterClose=null;
  function close(then){
    if(!isOpen)return;
    afterClose=typeof then==='function'?then:null;
    if(history.state&&history.state[STATE]){try{history.back();return;}catch(e){}}
    closeNow();runAfter();
  }
  function runAfter(){var f=afterClose;afterClose=null;if(f)setTimeout(f,0);}
  function onPop(){closeNow();runAfter();}
  $('caBack').addEventListener('click',function(){close();});
  document.addEventListener('keydown',function(e){
    if(!isOpen||e.key!=='Escape')return;
    e.preventDefault();
    if(modalDone)modalDone(false);else close();
  });

  window.__zeusClan={open:open,close:close,isOpen:function(){return isOpen;},onPop:onPop};
})();
