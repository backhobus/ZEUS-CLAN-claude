(function(){
  'use strict';
  var API='/api/faq',NICK_API='/api/nickname',STORE='zeusFaqMember',STATE='__zeusClan';
  var REASONS=['욕설','분쟁','부계정','무언탈퇴','닉네임 불량','기타'];
  var MAX_SHOTS=5,MAX_SIDE=2048,KEEP_BYTES=1500000,MAX_BYTES=8*1024*1024;
  var AGE_MIN=17,AGE_MAX=60;
  var TYPE_CLS={'가입':'join','탈퇴':'leave','블랙':'black'};
  var MSG={
    clan_joined:'이미 가입된 유저입니다.',
    clan_no_record:'가입기록이 없는 유저입니다.',
    clan_already_banned:'이미 추방된 유저입니다.',
    clan_already_left:'이미 탈퇴한 유저입니다.',
    clan_invalid_uid:'게임 UID를 다시 확인해주세요.',
    clan_need_image:'인게임 프로필 사진을 올려 주세요.',
    clan_need_reason:'사유를 하나 이상 골라 주세요.',
    clan_too_many_images:'스크린샷은 5장까지 올릴 수 있어요.',
    clan_folder:'사진을 저장할 드라이브 폴더를 찾지 못했어요.',
    clan_undo_expired:'처리 후 24시간이 지나 되돌릴 수 없어요.',
    clan_undo_forbidden:'다른 관리자가 처리한 기록은 되돌릴 수 없어요.',
    clan_undo_done:'이미 되돌린 기록이에요.',
    clan_undo_changed:'시트가 그 사이 바뀌어 되돌릴 수 없어요.',
    clan_black_dup:'같은 내용이 이미 등록되어 있어요. 기록 탭을 확인해 주세요.',
    invalid_image:'이미지 파일만 올릴 수 있어요.',
    image_too_large:'사진이 너무 커요. 8MB 이하로 올려 주세요.',
    invalid:'입력한 내용을 확인해 주세요.',
    forbidden:'관리자만 사용할 수 있어요.',
    not_found:'기록을 찾지 못했어요.',
    busy:'다른 처리가 진행 중이에요. 잠시 뒤 다시 시도해 주세요.',
    network:'인터넷 연결을 확인해 주세요.'
  };
  var NICK_FAIL='닉네임을 확인할 수 없어요.';
  var WHY={clan_undo_expired:'24시간 지남',clan_undo_forbidden:'다른 관리자',clan_undo_done:'되돌림'};
  var ICON_BACK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var UID_ATTR='maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false"';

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
    '<div class="ca-scroll" id="caScroll"><header class="fq-head"><h2 class="fq-title">클랜원 관리</h2><p class="fq-who" id="caWho" hidden></p></header>'+
    '<div class="ca-wrap">'+
      '<div class="ca-tabs" role="tablist">'+
        '<button class="ca-tab" type="button" role="tab" data-tab="join">신규</button>'+
        '<button class="ca-tab" type="button" role="tab" data-tab="leave">탈퇴</button>'+
        '<button class="ca-tab" type="button" role="tab" data-tab="black">블랙</button>'+
        '<button class="ca-tab" type="button" role="tab" data-tab="log">기록</button>'+
      '</div>'+
      '<form class="ca-panel" data-panel="join" id="caJoin" novalidate><div class="ca-edit">'+
        '<label class="ca-label" for="caJoinUid">UID</label><input class="ca-field uid" id="caJoinUid" '+UID_ATTR+'><p class="ca-prefill" id="caJoinPre" hidden></p>'+
        '<span class="ca-label" id="caJoinAgeL">나이</span><div class="age" id="caJoinAge" role="slider" tabindex="0" aria-labelledby="caJoinAgeL"></div>'+
        '<span class="ca-label">인게임 프로필</span><div class="ca-file"><button class="ca-pick" type="button" id="caJoinPick">사진 선택</button></div>'+
        '<input type="file" id="caJoinFile" accept="image/*" hidden><div class="ca-thumbs" id="caJoinThumbs"></div>'+
        '<p class="ca-err" id="caJoinErr" role="alert"></p><button class="ca-btn" type="submit">다음</button>'+
      '</div><div class="ca-final" hidden></div></form>'+
      '<form class="ca-panel" data-panel="leave" id="caLeave" novalidate hidden><div class="ca-edit">'+
        '<label class="ca-label" for="caLeaveUid">UID</label><input class="ca-field uid" id="caLeaveUid" '+UID_ATTR+'>'+
        '<p class="ca-err" id="caLeaveErr" role="alert"></p><button class="ca-btn" type="submit">다음</button>'+
      '</div><div class="ca-final" hidden></div></form>'+
      '<form class="ca-panel" data-panel="black" id="caBlack" novalidate hidden><div class="ca-edit">'+
        '<label class="ca-label" for="caBlackUid">UID</label><input class="ca-field uid" id="caBlackUid" '+UID_ATTR+'>'+
        '<span class="ca-label">사유 <small>여러 개 선택</small></span><div class="ca-reasons" id="caReasons"></div>'+
        '<label class="ca-label" for="caBlackDetail">상세 내용 <small>(선택)</small></label><textarea class="ca-field" id="caBlackDetail" maxlength="1000"></textarea>'+
        '<span class="ca-label">스크린샷 <small>(선택, 최대 5장)</small></span><div class="ca-file"><button class="ca-pick" type="button" id="caBlackPick">사진 선택</button></div>'+
        '<input type="file" id="caBlackFile" accept="image/*" multiple hidden><div class="ca-thumbs" id="caBlackThumbs"></div>'+
        '<p class="ca-err" id="caBlackErr" role="alert"></p><button class="ca-btn" type="submit">다음</button>'+
      '</div><div class="ca-final" hidden></div></form>'+
      '<section class="ca-panel" data-panel="log" hidden>'+
        '<p class="ca-logtop">최근 7일 · 되돌리기는 24시간 내 가능</p>'+
        '<ul class="ca-log" id="caLog"></ul>'+
      '</section>'+
    '</div></div>'+
    '<button class="fq-back" type="button" id="caBack" aria-label="뒤로가기">'+ICON_BACK+'</button>'+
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

  var nickCache={};
  function findNick(uid){
    if(nickCache[uid])return Promise.resolve(nickCache[uid]);
    var ctl=typeof AbortController==='function'?new AbortController():null,t=setTimeout(function(){if(ctl)ctl.abort();},45000);
    return fetch(NICK_API+'?id='+encodeURIComponent(uid),{cache:'no-store',signal:ctl?ctl.signal:undefined})
      .then(function(r){return r.json().then(function(d){if(!r.ok||!d||!d.name)throw new Error('nick');return d;});})
      .then(function(d){var n={ok:true,name:String(d.name),krw:d.krw===true};nickCache[uid]=n;return n;},function(){return {ok:false};})
      .then(function(n){clearTimeout(t);return n;});
  }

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
      $(btnId).hidden=max===1&&items.length>0;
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
    return {
      list:function(){return items.map(function(i){return {mime:i.mime,data:i.data};});},
      urls:function(){return items.map(function(i){return i.url;});},
      count:function(){return items.length;},
      reset:function(){items=[];draw();}
    };
  }
  var joinPics=picker('caJoinPick','caJoinFile','caJoinThumbs',1,'caJoinErr');
  var blackPics=picker('caBlackPick','caBlackFile','caBlackThumbs',MAX_SHOTS,'caBlackErr');
  var ageBox=$('caJoinAge');
  ageBox.innerHTML=window.__zeusAge.html(AGE_MIN,AGE_MAX,AGE_MIN);
  ageBox.setAttribute('aria-valuemin',AGE_MIN);ageBox.setAttribute('aria-valuemax',AGE_MAX);
  ageBox.setAttribute('aria-valuenow',AGE_MIN);ageBox.setAttribute('aria-valuetext',AGE_MIN+'세');
  ageBox.addEventListener('pointerdown',function(){try{ageBox.focus({preventScroll:true});}catch(e){}});
  var joinAge=window.__zeusAge.init(ageBox,{min:AGE_MIN,max:AGE_MAX,start:AGE_MIN,frame:function(cb){return setTimeout(function(){cb(performance.now());},16);}});

  var sending=false;
  function busy(b,on,label){
    sending=on;b.disabled=on;
    if(on){b.dataset.label=b.textContent;b.textContent=label||'처리 중…';}else if(b.dataset.label){b.textContent=b.dataset.label;delete b.dataset.label;}
  }
  function nickUid(nick,uid){return (nick?nick+' ':'')+'('+uid+')';}
  function thumbs(urls){
    if(!urls.length)return '없음';
    var box=el('div','ca-thumbs ca-final-thumbs');
    urls.forEach(function(u){var t=el('div','ca-thumb'),im=el('img');im.src=u;im.alt='';t.appendChild(im);box.appendChild(t);});
    return box;
  }
  function scrollTop(){try{$('caScroll').scrollTo({top:0});}catch(e){$('caScroll').scrollTop=0;}}

  function backToEdit(form){
    form.querySelector('.ca-final').hidden=true;form.querySelector('.ca-edit').hidden=false;form.classList.remove('is-final');
  }
  var finalAt=0;
  document.addEventListener('keydown',function(e){
    if(!isOpen||e.key!=='Enter'||e.isComposing||e.keyCode===229||e.repeat||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey)return;
    if(!$('caModal').hidden)return;
    var t=e.target;
    if(t&&t!==document.body&&!root.contains(t))return;
    if(t&&/^(TEXTAREA|BUTTON|A)$/.test(t.tagName))return;
    var form=root.querySelector('form.ca-panel:not([hidden])');
    if(!form)return;
    e.preventDefault();
    if(sending)return;
    var fin=form.querySelector('.ca-final');
    if(!fin.hidden){
      if(Date.now()-finalAt<700)return;
      var go=fin.querySelector('.ca-go');
      if(go&&!go.disabled)go.click();
      return;
    }
    if(typeof form.requestSubmit==='function')form.requestSubmit();
    else form.dispatchEvent(new Event('submit',{cancelable:true}));
  });
  document.addEventListener('keydown',function(e){
    if(!isOpen||e.key!=='Tab'||e.ctrlKey||e.altKey||e.metaKey)return;
    var box=$('caModal').hidden?root:$('caModal');
    var list=Array.prototype.filter.call(box.querySelectorAll('button,input,textarea,select,a[href],[tabindex]'),function(x){
      return !x.disabled&&x.tabIndex>=0&&x.getClientRects().length>0;
    });
    if(!list.length){e.preventDefault();return;}
    var first=list[0],last=list[list.length-1],a=document.activeElement,i=list.indexOf(a);
    if(i===-1){e.preventDefault();(e.shiftKey?last:first).focus();return;}
    if(e.shiftKey&&a===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&a===last){e.preventDefault();first.focus();}
  });
  function finalView(form,o){
    var fin=form.querySelector('.ca-final');fin.textContent='';
    var back=el('button','ca-final-back','← 돌아가기');back.type='button';
    back.addEventListener('click',function(){if(!sending)backToEdit(form);});
    fin.appendChild(back);
    var h=el('h2','ca-final-title');h.appendChild(document.createTextNode('입력한 내용을'));h.appendChild(el('br'));h.appendChild(document.createTextNode('마지막으로 확인해주세요.'));
    fin.appendChild(h);
    if(o.note)fin.appendChild(el('p','ca-final-note',o.note));
    o.rows.forEach(function(r){
      var row=el('div','ca-row'),p=el('p');
      row.appendChild(el('span','ca-row-k',r.label));
      if(typeof r.value==='string')p.textContent=r.value;else p.appendChild(r.value);
      row.appendChild(p);
      if(r.warn)row.appendChild(el('em','ca-row-warn',r.warn));
      fin.appendChild(row);
    });
    var err=el('p','ca-err');err.setAttribute('role','alert');fin.appendChild(err);
    var btn=el('button','ca-btn ca-go'+(o.danger?' danger':''),o.btn);btn.type='button';
    btn.addEventListener('click',function(){if(sending)return;err.textContent='';o.submit(btn,err);});
    fin.appendChild(btn);
    finalAt=Date.now();
    form.querySelector('.ca-edit').hidden=true;fin.hidden=false;form.classList.add('is-final');
    scrollTop();
  }

  var prefill=null,applicantSeq=0;
  function showPrefill(){
    var p=$('caJoinPre'),on=!!prefill&&cleanUid($('caJoinUid').value)===prefill.uid;
    p.hidden=!on;
    if(on){var md=/^\d{4}-(\d{2})-(\d{2})/.exec(prefill.at||'');p.textContent='최근 신청자: '+prefill.nick+(md?' · '+md[1]+'/'+md[2]:'');}
  }
  function setPrefill(item){prefill=item||null;showPrefill();}
  function joinFresh(){
    return !$('caJoinUid').value.trim()&&!joinPics.count()&&joinAge.value()===AGE_MIN&&!$('caJoin').querySelector('.ca-edit').hidden;
  }
  function loadApplicant(){
    var seq=++applicantSeq;
    call('clanApplicant').then(function(j){
      if(seq!==applicantSeq||!j||!j.ok||!j.item||!j.item.uid||!joinFresh())return;
      var it=j.item,age=parseInt(it.age,10);
      $('caJoinUid').value=it.uid;
      if(isFinite(age))joinAge.set(age);
      setPrefill({uid:it.uid,nick:String(it.nick||''),at:String(it.at||'')});
    });
  }
  $('caJoinUid').addEventListener('input',showPrefill);
  function joinNickFor(uid){
    if(prefill&&prefill.uid===uid&&prefill.nick)return Promise.resolve({ok:true,name:prefill.nick,krw:true});
    return findNick(uid);
  }

  function resetForm(id){var form=$(id);form.reset();form.querySelector('.ca-err').textContent='';backToEdit(form);}
  function resetJoin(){resetForm('caJoin');joinPics.reset();joinAge.set(AGE_MIN);setPrefill(null);}
  function resetBlack(){resetForm('caBlack');blackPics.reset();}
  function readUid(id,err){
    var f=$(id),uid=cleanUid(f.value);
    if(uidOk(uid))return uid;
    err.textContent=uid?MSG.clan_invalid_uid:'게임 UID를 입력해 주세요.';f.focus();
    return '';
  }
  function nickRow(n,black){
    var warn=[];
    if(!n.krw)warn.push('대한민국 계정이 아닙니다.');
    if(black>0)warn.push('블랙리스트에 해당 유저 기록이 '+black+'건 있어요.');
    return {label:'닉네임',value:n.name,warn:warn.join('\n')};
  }

  $('caJoin').addEventListener('submit',function(e){
    e.preventDefault();if(sending)return;
    var form=$('caJoin'),err=$('caJoinErr'),next=form.querySelector('.ca-edit .ca-btn');err.textContent='';
    var uid=readUid('caJoinUid',err);if(!uid)return;
    if(!joinPics.count()){err.textContent=MSG.clan_need_image;return;}
    busy(next,true,'닉네임 확인 중…');
    joinNickFor(uid).then(function(n){
      busy(next,false);
      if(!n.ok){err.textContent=NICK_FAIL;return;}
      var age=joinAge.value();
      finalView(form,{
        rows:[
          nickRow(n),
          {label:'UID',value:uid},
          {label:'나이',value:age+'세'},
          {label:'인게임 프로필',value:thumbs(joinPics.urls())}
        ],
        btn:'신규 등록하기',
        submit:function(btn,ferr){
          var body={nick:n.name,uid:uid,age:String(age),image:joinPics.list()[0]};
          busy(btn,true);
          function send(force){
            body.force=!!force;
            return call('clanJoin',body).then(function(j){
              if(j.ok){busy(btn,false);resetJoin();toast('신규 등록했어요.');loadApplicant();return;}
              if(j.error==='clan_banned_confirm'){
                return ask({msg:'추방된 유저입니다.',sub:'등록하면 이 UID의 예전 추방 기록도 모두 가입으로 바뀌어요.',yes:'등록하기',no:'취소하기'}).then(function(go){
                  if(go)return send(true);
                  busy(btn,false);
                });
              }
              busy(btn,false);fail(j,ferr);
            });
          }
          send(false);
        }
      });
    });
  });

  function lookup(uid){return call('clanFind',{uid:uid});}
  function countText(c){
    return ['가입','탈퇴','추방'].filter(function(k){return c&&c[k];}).map(function(k){return k+' '+c[k]+'번';}).join(' · ')||'-';
  }

  $('caLeave').addEventListener('submit',function(e){
    e.preventDefault();if(sending)return;
    var form=$('caLeave'),err=$('caLeaveErr'),next=form.querySelector('.ca-edit .ca-btn');err.textContent='';
    var uid=readUid('caLeaveUid',err);if(!uid)return;
    busy(next,true,'확인 중…');
    lookup(uid).then(function(f){
      var stop=!f.ok?'':!f.found?MSG.clan_no_record:f.counts['추방']?MSG.clan_already_banned:!f.counts['가입']&&f.counts['탈퇴']?MSG.clan_already_left:'';
      if(!f.ok||stop){busy(next,false);if(stop)err.textContent=stop;else fail(f,err);return;}
      return findNick(uid).then(function(n){
        busy(next,false);
        if(!n.ok){err.textContent=NICK_FAIL;return;}
        finalView(form,{
          rows:[nickRow(n),{label:'UID',value:uid},{label:'가입 이력',value:countText(f.counts)}],
          btn:'탈퇴 등록하기',danger:true,
          submit:function(btn,ferr){
            busy(btn,true);
            call('clanLeave',{uid:uid}).then(function(j){
              busy(btn,false);
              if(j.ok){resetForm('caLeave');toast('탈퇴 처리했어요.');return;}
              fail(j,ferr);
            });
          }
        });
      });
    });
  });

  $('caBlack').addEventListener('submit',function(e){
    e.preventDefault();if(sending)return;
    var form=$('caBlack'),err=$('caBlackErr'),next=form.querySelector('.ca-edit .ca-btn');err.textContent='';
    var uid=readUid('caBlackUid',err);if(!uid)return;
    var detail=$('caBlackDetail').value.trim();
    var reasons=Array.prototype.filter.call(root.querySelectorAll('#caReasons input'),function(i){return i.checked;}).map(function(i){return i.value;});
    if(!reasons.length){err.textContent=MSG.clan_need_reason;return;}
    busy(next,true,'확인 중…');
    Promise.all([findNick(uid),lookup(uid)]).then(function(r){
      var n=r[0],f=r[1];
      busy(next,false);
      if(!f.ok){fail(f,err);return;}
      if(!n.ok){err.textContent=NICK_FAIL;return;}
      var change=f.found&&(f.counts['가입']||f.counts['탈퇴']);
      var rows=[
        nickRow(n,f.black),
        {label:'UID',value:uid},
        {label:'사유',value:reasons.join(', ')},
        {label:'상세 내용',value:detail||'없음'},
        {label:'스크린샷',value:thumbs(blackPics.urls())}
      ];
      finalView(form,{
        note:change?(f.nick||n.name)+' 클랜원의 제우스 가입 · 탈퇴 기록이 모두 추방으로 바뀌고, 디스코드와 관리자 알림이 전송돼요.':'제우스 가입 · 탈퇴 기록이 없어 블랙리스트에만 기록돼요.',
        rows:rows,
        btn:'블랙리스트 등록하기',danger:true,
        submit:function(btn,ferr){
          busy(btn,true);
          call('clanBlack',{nick:n.name,uid:uid,reasons:reasons,detail:detail,images:blackPics.list()}).then(function(j){
            busy(btn,false);
            if(j.ok){resetBlack();toast(j.alert?'블랙 처리하고 알림을 보냈어요.':'블랙리스트에 등록했어요.');return;}
            fail(j,ferr);
          });
        }
      });
    });
  });

  var logSeq=0;
  function loadLog(){
    var seq=++logSeq,box=$('caLog');
    box.textContent='';box.appendChild(el('li','ca-empty','불러오는 중…'));
    call('clanLog').then(function(j){
      if(seq!==logSeq)return;
      if(!j.ok){box.textContent='';box.appendChild(el('li','ca-empty',errText(j)));fail(j);return;}
      drawLog(j.items||[]);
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
        fail(j);loadLog();
      });
    });
  }

  var isOpen=false,lastFocus=null;
  function open(){
    if(isOpen)return;
    isOpen=true;lastFocus=document.activeElement;window.__zeusFaq.paintWho($('caWho'),session());window.__zeusFaq.mountNoti($('caBack'),$('caModal'));loadApplicant();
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
    window.__zeusFaq.closeNoti();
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
    if(modalDone)modalDone(false);else if(!window.__zeusFaq.closeNoti())close();
  });

  window.__zeusClan={open:open,close:close,isOpen:function(){return isOpen;},onPop:onPop};
})();
