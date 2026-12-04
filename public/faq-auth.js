/* ZEUS FAQ 클랜원 로그인 · 비밀번호 변경 (홈페이지 FAQ 화면과 글쓰기 화면이 함께 써요)
 * 로그인 상태는 기존 FAQ 관리자 사이트와 같은 방식(localStorage 'zeusFaqAdmin' 에 서버 세션 토큰, 서버에서 6시간)으로 유지해요. */
(function(){
'use strict';
var API='/api/faq',STORE='zeusFaqAdmin';
var MSG={
  login_failed:'UID나 비밀번호가 맞지 않거나, 가입 상태인 클랜원이 아니에요.',
  locked_short:'비밀번호를 여러 번 틀렸어요. 15분 뒤에 다시 시도해 주세요.',
  admin_mail_missing:'관리자 메일이 등록되지 않았어요. 전체 관리자에게 문의해 주세요.',
  ticket_expired:'로그인 시간이 지났어요. 처음부터 다시 로그인해 주세요.',
  wrong_code:'인증코드가 맞지 않아요.',
  code_expired:'인증코드가 만료됐어요. 코드를 다시 받아 주세요.',
  too_many_tries:'시도 횟수를 넘었어요. 코드를 다시 받아 주세요.',
  too_soon:'5분 후 다시 발송됩니다.',
  locked:'코드를 너무 많이 틀렸어요. 내일 다시 시도해 주세요.',
  mail_busy:'오늘 보낼 수 있는 메일이 거의 다 찼어요. 내일 다시 시도해 주세요.',
  pw_mismatch:'새 비밀번호와 확인이 서로 달라요.',
  pw_length:'비밀번호는 6~64자로 정해 주세요.',
  pw_invalid:'쓸 수 없는 글자가 들어 있어요.',
  pw_initial:'0000은 새 비밀번호로 쓸 수 없어요.',
  pw_same:'지금 비밀번호와 다른 비밀번호로 정해 주세요.',
  wrong_current:'지금 비밀번호가 맞지 않아요.',
  unauthorized:'로그인이 만료됐어요. 다시 로그인해 주세요.',
  network:'인터넷 연결을 확인해 주세요.',
  service_not_configured:'서버 설정이 완료되지 않았어요.'
};
function errText(code){return MSG[code]||'처리하지 못했어요. 잠시 후 다시 시도해 주세요.';}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}

function load(){try{var s=JSON.parse(localStorage.getItem(STORE)||'null');return s&&s.token?s:null;}catch(e){return null;}}
function save(s){try{if(s)localStorage.setItem(STORE,JSON.stringify(s));else localStorage.removeItem(STORE);}catch(e){}}
function post(body){
  return fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json().catch(function(){return {ok:false,error:'upstream_error'};});})
    .catch(function(){return {ok:false,error:'network'};})
    .then(function(j){return j||{ok:false};});
}
function call(action,data){
  var body=Object.assign({action:action},data||{}),s=load();
  if(s&&!body.token)body.token=s.token;
  return post(body);
}
function sessionOf(j){return {token:j.token,nick:j.nick,email:j.email,isSuper:!!j.isSuper,isAdmin:!!j.isAdmin,member:true};}

function field(form,id,label,type,attrs){
  var l=el('label','zfa-lb',label);l.htmlFor=id;
  var i=el('input','zfa-field');i.id=id;i.type=type;
  Object.keys(attrs||{}).forEach(function(k){i.setAttribute(k,attrs[k]);});
  form.appendChild(l);form.appendChild(i);return i;
}
function button(text,cls,type){var b=el('button','zfa-btn'+(cls?' '+cls:''),text);b.type=type||'button';return b;}
function linkbtn(text){var b=el('button','zfa-link',text);b.type='button';return b;}

var seq=0;
/* box 안에 로그인 카드를 그려요. 끝나면 opts.onDone(session) */
function mount(box,opts){
  opts=opts||{};
  var my=++seq;
  box.textContent='';
  var card=el('div','zfa-card');
  card.appendChild(el('h1',null,opts.title||'ZEUS FAQ'));
  var note=el('p','zfa-note');card.appendChild(note);
  var err=el('p','zfa-err');err.setAttribute('role','alert');
  var area=el('div');card.appendChild(area);card.appendChild(err);
  box.appendChild(card);
  var ticket='';

  function busy(form,on){Array.from(form.querySelectorAll('button,input')).forEach(function(x){x.disabled=on;});}
  function next(j){
    if(my!==seq)return;
    if(!j.ok){err.textContent=errText(j.error);if(j.error==='ticket_expired')setTimeout(stepLogin,1500);return;}
    err.textContent='';
    if(j.step==='code'){ticket=j.ticket;stepCode(j.mail,j.again);return;}
    if(j.step==='change'){ticket=j.ticket;stepChange();return;}
    if(j.token){var s=sessionOf(j);save(s);if(opts.onDone)opts.onDone(s);}
  }

  function stepLogin(){
    area.textContent='';err.textContent=opts.message||'';opts.message='';
    note.textContent='ZEUS CLAN 클랜원만 볼 수 있어요. 게임 UID와 비밀번호로 로그인해 주세요. (처음 로그인할 때 비밀번호는 0000이에요)';
    var f=el('form');f.noValidate=true;
    var uid=field(f,'zfaUid','게임 UID','text',{autocomplete:'username',autocapitalize:'characters',spellcheck:'false',maxlength:'20',placeholder:'예: 428BCBA023C04781'});
    var pw=field(f,'zfaPw','비밀번호','password',{autocomplete:'current-password',maxlength:'64'});
    if(opts.uid){uid.value=opts.uid;}
    var go=button('로그인','primary','submit');f.appendChild(go);
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var u=uid.value.trim().toUpperCase().replace(/\s+/g,'');
      if(!/^[0-9A-Z]{5,20}$/.test(u)){err.textContent='게임 UID를 정확히 입력해 주세요.';uid.focus();return;}
      if(!pw.value){err.textContent='비밀번호를 입력해 주세요.';pw.focus();return;}
      err.textContent='';busy(f,true);go.textContent='확인 중…';
      post({action:'mLogin',uid:u,password:pw.value}).then(function(j){
        if(my!==seq)return;
        busy(f,false);go.textContent='로그인';
        if(!j.ok)pw.value='';
        next(j);
      });
    });
    area.appendChild(f);
    setTimeout(function(){try{(uid.value?pw:uid).focus({preventScroll:true});}catch(e){}},60);
  }

  function stepCode(mail,again){
    area.textContent='';
    note.textContent='관리자 계정이라 메일 인증을 한 번 더 해요. '+(mail||'등록된 관리자 메일')+' 으로 보낸 6자리 인증코드를 입력해 주세요. (10분 동안 유효)';
    if(again)err.textContent='5분 후 다시 발송됩니다. 조금 전에 받은 코드를 입력해 주세요.';
    var f=el('form');f.noValidate=true;
    var code=field(f,'zfaCode','인증코드 6자리','text',{inputmode:'numeric',autocomplete:'one-time-code',maxlength:'6',placeholder:'000000'});
    var go=button('확인','primary','submit');f.appendChild(go);
    var row=el('div','zfa-row'),back=linkbtn('처음으로'),re=linkbtn('코드 다시 받기');
    row.appendChild(back);row.appendChild(re);f.appendChild(row);
    back.addEventListener('click',stepLogin);
    re.addEventListener('click',function(){
      re.disabled=true;
      post({action:'mResend',ticket:ticket}).then(function(j){
        re.disabled=false;
        if(my!==seq)return;
        if(!j.ok){err.textContent=errText(j.error);if(j.error==='ticket_expired')setTimeout(stepLogin,1500);return;}
        err.textContent='';note.textContent='인증코드를 다시 보냈어요. 메일을 확인해 주세요. (10분 동안 유효)';
      });
    });
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var c=code.value.replace(/\D/g,'');
      if(c.length!==6){err.textContent='인증코드 6자리를 입력해 주세요.';return;}
      busy(f,true);
      post({action:'mCode',ticket:ticket,code:c}).then(function(j){if(my!==seq)return;busy(f,false);next(j);});
    });
    area.appendChild(f);
    setTimeout(function(){try{code.focus({preventScroll:true});}catch(e){}},60);
  }

  function stepChange(){
    area.textContent='';err.textContent='';
    note.textContent='처음 로그인했거나 비밀번호가 초기화됐어요. FAQ를 보기 전에 앞으로 쓸 새 비밀번호를 정해 주세요. (6~64자)';
    var f=el('form');f.noValidate=true;
    var p1=field(f,'zfaNew','새 비밀번호','password',{autocomplete:'new-password',maxlength:'64'});
    var p2=field(f,'zfaNew2','새 비밀번호 확인','password',{autocomplete:'new-password',maxlength:'64'});
    var go=button('저장하고 시작하기','primary','submit');f.appendChild(go);
    var row=el('div','zfa-row'),back=linkbtn('처음으로');row.appendChild(back);f.appendChild(row);
    back.addEventListener('click',stepLogin);
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var bad=checkNew(p1.value,p2.value);
      if(bad){err.textContent=errText(bad);return;}
      busy(f,true);
      post({action:'mSetPw',ticket:ticket,password:p1.value,confirm:p2.value}).then(function(j){if(my!==seq)return;busy(f,false);next(j);});
    });
    area.appendChild(f);
    setTimeout(function(){try{p1.focus({preventScroll:true});}catch(e){}},60);
  }
  stepLogin();
  return {destroy:function(){seq++;box.textContent='';}};
}
function checkNew(a,b){
  if(a.length<6||a.length>64)return 'pw_length';
  if(a!==b)return 'pw_mismatch';
  if(a==='0000')return 'pw_initial';
  if(!a.trim())return 'pw_invalid';
  return '';
}

/* 비밀번호 바꾸기 창 (지금 비밀번호 + 새 비밀번호 + 확인) */
function changePassword(opts){
  opts=opts||{};
  var mask=el('div','zfa-mask'),dlg=el('div','zfa-dlg');
  dlg.setAttribute('role','dialog');dlg.setAttribute('aria-modal','true');dlg.setAttribute('aria-label','비밀번호 변경');
  dlg.appendChild(el('h2',null,'비밀번호 변경'));
  dlg.appendChild(el('p','zfa-note','지금 비밀번호를 확인한 뒤 새 비밀번호로 바꿔요. (6~64자)'));
  var f=el('form');f.noValidate=true;
  var cur=field(f,'zfaCur','지금 비밀번호','password',{autocomplete:'current-password',maxlength:'64'});
  var p1=field(f,'zfaCNew','새 비밀번호','password',{autocomplete:'new-password',maxlength:'64'});
  var p2=field(f,'zfaCNew2','새 비밀번호 확인','password',{autocomplete:'new-password',maxlength:'64'});
  var err=el('p','zfa-err');err.setAttribute('role','alert');f.appendChild(err);
  var act=el('div','zfa-act'),cancel=button('취소'),ok=button('변경하기','primary','submit');
  act.appendChild(cancel);act.appendChild(ok);f.appendChild(act);
  dlg.appendChild(f);mask.appendChild(dlg);document.body.appendChild(mask);
  function close(){document.removeEventListener('keydown',onKey,true);mask.remove();}
  function onKey(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}}
  document.addEventListener('keydown',onKey,true);
  cancel.addEventListener('click',close);
  mask.addEventListener('click',function(e){if(e.target===mask)close();});
  f.addEventListener('submit',function(e){
    e.preventDefault();
    if(!cur.value){err.textContent='지금 비밀번호를 입력해 주세요.';cur.focus();return;}
    var bad=checkNew(p1.value,p2.value);
    if(!bad&&p1.value===cur.value)bad='pw_same';
    if(bad){err.textContent=errText(bad);return;}
    ok.disabled=true;cancel.disabled=true;err.textContent='';
    call('mChangePw',{current:cur.value,password:p1.value,confirm:p2.value}).then(function(j){
      ok.disabled=false;cancel.disabled=false;
      if(!j.ok){
        if(j.error==='unauthorized'){close();if(opts.onExpired)opts.onExpired();return;}
        err.textContent=errText(j.error);return;
      }
      close();if(opts.onDone)opts.onDone();
    });
  });
  setTimeout(function(){try{cur.focus({preventScroll:true});}catch(e){}},60);
}

window.ZeusFaqAuth={STORE:STORE,load:load,save:save,call:call,mount:mount,changePassword:changePassword,errText:errText};
})();
