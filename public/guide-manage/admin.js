(function(){
'use strict';
var API='/api/faq',VIDEO_API='/api/faq-video-upload',STORE='zeusFaqMember',MAX_SIDE=1600,QUALITY=.85,MAX_VIDEO=1024*1024*1024,MAX_VIDEO_INPUT=4*1024*1024*1024,MAX_BLOCKS=400;
var MB_URL='https://cdn.jsdelivr.net/npm/mediabunny@1.66.0/+esm',mbPromise=null;
function loadMB(){if(!mbPromise)mbPromise=import(MB_URL).catch(function(e){mbPromise=null;throw e;});return mbPromise;}
var $=function(id){return document.getElementById(id);};
var MSG={
  wrong_login:'UID나 비밀번호가 맞지 않거나, 가입 중인 클랜원이 아니에요.',
  already_pinned:'이미 고정된 글이에요.',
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
  unauthorized:'로그인이 만료됐어요. 다시 로그인한 뒤 [다시 시도]를 눌러 주세요.',
  conflict:'다른 곳에서 이 글을 먼저 수정했어요.',
  title_required:'제목을 입력해 주세요.',
  image_too_large:'사진 용량이 너무 커요.',
  invalid_image:'올릴 수 없는 사진이에요.',
  invalid_video:'올릴 수 없는 영상 형식이에요.',
  video_too_large:'영상은 1GB까지 올릴 수 있어요.',
  upload_expired:'업로드 시간이 지났어요. 다시 시도해 주세요.',
  upload_failed:'업로드에 실패했어요.',
  invalid_media:'오래전에 올린 사진·영상이 있어요. 그 사진·영상을 지우고 다시 넣어 주세요.',
  too_many_blocks:'사진·영상·문단이 너무 많아요. 글을 나눠서 올려 주세요.',
  forbidden:'이 글을 수정·삭제할 권한이 없어요.',
  not_found:'글을 찾을 수 없어요. 이미 삭제됐을 수 있어요.',
  too_large:'한 번에 보내는 용량이 너무 커요.',
  network:'인터넷 연결을 확인해 주세요.',
  service_not_configured:'서버 설정이 완료되지 않았어요.',
  draft_empty:'제목이나 내용을 입력한 뒤 임시저장해 주세요.',
  too_many_drafts:'임시저장이 너무 많아요. 안 쓰는 임시저장을 지운 뒤 다시 시도해 주세요.'
};
function errText(code){return MSG[code]||'처리하지 못했어요. 잠시 후 다시 시도해 주세요.';}
function imgUrl(id){return '/api/faq-draft-image?id='+encodeURIComponent(id);}
function ytThumb(v){return 'https://i.ytimg.com/vi/'+encodeURIComponent(v)+'/hqdefault.jpg';}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};

var session=null;
try{session=JSON.parse(localStorage.getItem(STORE)||'null');}catch(e){session=null;}
function saveSession(s){session=s;try{if(s)localStorage.setItem(STORE,JSON.stringify(s));else localStorage.removeItem(STORE);}catch(e){}}

var AUTH_ACTIONS={login:1,firstPassword:1,code:1,resend:1};
function call(action,data){
  if(relogin&&!AUTH_ACTIONS[action]&&action!=='logout')return Promise.resolve({ok:false,error:'unauthorized'});
  var body=Object.assign({action:action},data||{});
  if(session&&session.token&&!body.token)body.token=session.token;
  return fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json().catch(function(){return {ok:false,error:'upstream_error'};});})
    .catch(function(){return {ok:false,error:'network'};})
    .then(function(j){
      if(j&&j.error==='unauthorized'&&!AUTH_ACTIONS[action])expired();
      return j||{ok:false};
    });
}
function busy(on,text){$('busyText').textContent=text||'처리 중…';$('busy').classList.toggle('hidden',!on);}
var toastTimer=0;
function toast(t,ms){var e=$('toast');e.textContent=t;e.classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(function(){e.classList.add('hidden');},ms||2800);}

var pendingChange='',pendingCode='';
var relogin=false,reloginEmail='';
var COARSE=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent||'');
function limitInput(f,max,clean){
  f.removeAttribute('maxlength');
  f.addEventListener('beforeinput',function(e){
    var t=String(e.inputType||'');if(t.indexOf('insert')!==0||t==='insertLineBreak'||t==='insertParagraph'||e.isComposing)return;
    var sel=(f.selectionEnd||0)-(f.selectionStart||0);
    if(f.value.length-sel>=max){e.preventDefault();if(COARSE)f.blur();}
  });
  f.addEventListener('input',function(){
    var v=clean(f.value).slice(0,max);
    if(v!==f.value){var c=Math.min(f.selectionStart||v.length,v.length);f.value=v;try{f.setSelectionRange(c,c);}catch(e){}}
    if(COARSE&&v.length>=max)f.blur();
  });
}
function uidClean(v){return v.toUpperCase().replace(/[^0-9A-Z]/g,'');}
function uidOk(v){return /^[0-9A-Z]{7,16}$/.test(v)&&v.indexOf('O')===-1&&/[A-Z]/.test(v);}
function digits(v){return v.replace(/\D/g,'');}
var PW_RE=/^\d{4}$/;
limitInput($('email'),16,uidClean);
['pw','code','code2'].forEach(function(id){limitInput($(id),4,digits);});
limitInput($('mailCode'),6,digits);
var LOGIN_LOCK='zeusLoginLock',loginLockTimer=0;
function loginLockUntil(){
  var t=0;try{t=Number(localStorage.getItem(LOGIN_LOCK))||0;}catch(e){t=0;}
  return t>Date.now()?t:0;
}
function applyLoginLock(){
  var t=loginLockUntil(),btn=$('emailBtn'),err=$('loginErr');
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
function showLogin(errMsg,keepEditor){
  closeDlg();
  if(keepEditor){
    $('loginView').classList.add('over');
    $('email').value=reloginEmail||'';
  }else{
    relogin=false;reloginEmail='';
    $('loginView').classList.remove('over');
    $('appView').classList.add('hidden');$('editor').classList.add('hidden');
  }
  pendingChange='';pendingCode='';
  $('loginView').classList.remove('hidden');
  $('emailForm').classList.remove('hidden');$('codeForm').classList.add('hidden');$('mailForm').classList.add('hidden');
  $('pw').value='';$('code').value='';$('code2').value='';$('mailCode').value='';
  $('loginErr').textContent=errMsg||'';
  applyLoginLock();
  setTimeout(function(){($('email').value?$('pw'):$('email')).focus();},30);
}
function expired(){
  var last=(session&&session.uid)||reloginEmail;
  saveSession(null);busy(false);
  if(!$('editor').classList.contains('hidden')){
    if(relogin)return;
    relogin=true;reloginEmail=last||'';
    showLogin('로그인이 만료됐어요. 쓰던 글은 그대로 두었어요. 다시 로그인한 뒤 저장해 주세요.',true);
    return;
  }
  closeEditor(true);showLogin('로그인이 만료됐어요. 다시 로그인해 주세요.');
}
function loggedIn(j){
  if(relogin){
    if(reloginEmail&&String(j.uid).toUpperCase()!==reloginEmail){
      saveSession({token:j.token});call('logout');saveSession(null);
      showLogin('쓰던 글의 계정('+reloginEmail+')으로 로그인해 주세요.',true);
      return;
    }
    saveSession({token:j.token,nick:j.nick,uid:j.uid,isSuper:!!j.isSuper,isAdmin:isAdminRes(j),title:j.title||''});
    relogin=false;reloginEmail='';
    $('loginView').classList.add('hidden');$('loginView').classList.remove('over');
    toast('다시 로그인했어요. 이어서 쓰고 [저장]을 눌러 주세요.',5000);
    retryAuthFailed();
    return;
  }
  saveSession({token:j.token,nick:j.nick,uid:j.uid,isSuper:!!j.isSuper,isAdmin:isAdminRes(j),title:j.title||''});
  enterApp();
}
$('emailForm').addEventListener('submit',function(e){
  e.preventDefault();
  var uid=$('email').value.trim().toUpperCase(),pw=$('pw').value;
  if(loginLockUntil()){applyLoginLock();return;}
  if(!uid){$('loginErr').textContent='게임 UID를 입력해 주세요.';$('email').focus();return;}
  if(!uidOk(uid)){$('loginErr').textContent='게임 UID를 다시 확인해주세요.';$('email').focus();return;}
  if(!PW_RE.test(pw)){$('loginErr').textContent='비밀번호 숫자 4자리를 입력해 주세요.';$('pw').focus();return;}
  $('loginErr').textContent='';$('emailBtn').disabled=true;$('emailBtn').textContent='확인 중…';
  call('login',{uid:uid,password:pw}).then(function(j){
    $('emailBtn').disabled=false;$('emailBtn').textContent='로그인';
    if(!j.ok&&j.error==='ip_locked'){$('pw').value='';setLoginLock(j.until);return;}
    if(!j.ok){$('loginErr').textContent=errText(j.error);$('pw').value='';$('pw').focus();return;}
    if(j.mustChange){
      pendingChange=j.changeToken;
      $('emailForm').classList.add('hidden');$('codeForm').classList.remove('hidden');
      $('code').value='';$('code2').value='';setTimeout(function(){$('code').focus();},30);
      return;
    }
    if(j.needCode){showMailCode(j);return;}
    loggedIn(j);
  });
});
$('changeEmail').addEventListener('click',function(){showLogin('',relogin);});
$('codeForm').addEventListener('submit',function(e){
  e.preventDefault();
  var a=$('code').value,b=$('code2').value;
  if(!PW_RE.test(a)){$('loginErr').textContent=errText('pw_format');return;}
  if(a!==b){$('loginErr').textContent=errText('pw_mismatch');return;}
  $('codeBtn').disabled=true;$('loginErr').textContent='';
  call('firstPassword',{changeToken:pendingChange,newPassword:a,confirm:b}).then(function(j){
    $('codeBtn').disabled=false;
    if(!j.ok){
      if(j.error==='change_expired'){showLogin('',relogin);return;}
      $('loginErr').textContent=errText(j.error);return;
    }
    pendingChange='';
    if(j.needCode){showMailCode(j,'새 비밀번호를 저장했어요. ');return;}
    toast('새 비밀번호를 저장했어요.');
    loggedIn(j);
  });
});
function showMailCode(j,prefix){
  pendingCode=j.codeToken;
  $('emailForm').classList.add('hidden');$('codeForm').classList.add('hidden');$('mailForm').classList.remove('hidden');
  $('mailNote').textContent=(prefix||'')+'관리자 계정이에요. '+j.mail+' 로 보낸 6자리 코드를 입력해 주세요.'+(j.sent===false?' (조금 전에 보낸 코드를 그대로 쓰면 돼요)':'');
  $('mailCode').value='';$('loginErr').textContent='';
  setTimeout(function(){$('mailCode').focus();},30);
}
$('mailForm').addEventListener('submit',function(e){
  e.preventDefault();
  var code=$('mailCode').value;
  if(!/^\d{6}$/.test(code)){$('loginErr').textContent='메일로 받은 6자리 코드를 입력해 주세요.';$('mailCode').focus();return;}
  $('mailBtn').disabled=true;$('loginErr').textContent='';
  call('code',{codeToken:pendingCode,code:code}).then(function(j){
    $('mailBtn').disabled=false;
    if(!j.ok){
      if(j.error==='change_expired'){showLogin('',relogin);return;}
      $('loginErr').textContent=errText(j.error);$('mailCode').value='';$('mailCode').focus();return;
    }
    pendingCode='';
    loggedIn(j);
  });
});
$('mailResend').addEventListener('click',function(){
  $('mailResend').disabled=true;
  call('resend',{codeToken:pendingCode}).then(function(j){
    $('mailResend').disabled=false;
    if(!j.ok){
      if(j.error==='change_expired'){showLogin('',relogin);return;}
      $('loginErr').textContent=errText(j.error);return;
    }
    $('loginErr').textContent='';$('mailCode').value='';$('mailCode').focus();
    $('mailNote').textContent='새 코드를 메일로 보냈어요. 6자리 코드를 입력해 주세요.';
  });
});
$('mailBack').addEventListener('click',function(){showLogin('',relogin);});
var posts=[];
function roleOf(s){return s.isSuper?['전체 관리자','super']:s.isAdmin?['관리자','admin']:s.title==='전설'?['전설','legend']:s.title==='영웅'?['영웅','hero']:null;}
function fitWho(){
  var w=$('who'),n=w.querySelector('.who-nick'),r=w.querySelector('.who-role');
  if(!n)return;
  if(r){r.hidden=false;if(n.scrollWidth>n.clientWidth+1)r.hidden=true;}
  w.classList.toggle('solo',!r||r.hidden);
}
function fitBar(){
  var b=$('mbar2');if(!b||!b.offsetParent)return;
  b.style.setProperty('--s','1');
  for(var i=0;i<4&&b.scrollWidth>b.clientWidth+1;i++){
    var s=parseFloat(b.style.getPropertyValue('--s'))||1;
    b.style.setProperty('--s',String(Math.max(.5,s*b.clientWidth/b.scrollWidth*.98)));
  }
}
function fitTop(){fitWho();fitBar();}
var fitTopRaf=0;
window.addEventListener('resize',function(){if(!fitTopRaf)fitTopRaf=requestAnimationFrame(function(){fitTopRaf=0;fitTop();});});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitTop);
function isAdminRes(j){return !!(j&&j.email&&String(j.email).indexOf('uid:')!==0);}
function enterApp(){
  $('loginView').classList.add('hidden');$('appView').classList.remove('hidden');
  applyUser();
  loadList(true);
}
function applyUser(){
  var w=$('who');w.textContent='';w.classList.toggle('hidden',!session.nick);
  if(session.nick){w.appendChild(el('b','who-nick',session.nick));var r=roleOf(session);if(r)w.appendChild(el('span','who-role '+r[1],r[0]));}
  fitWho();
  $('permNote').textContent=session.isSuper?'내 글은 수정·삭제, 다른 사람의 글은 삭제할 수 있어요.':session.isAdmin?'글을 수정·삭제할 수 있어요.':'내가 쓴 글만 수정·삭제할 수 있어요.';
  $('allDrafts').classList.toggle('hidden',!session.isSuper);
  $('adminLog').classList.toggle('hidden',!session.isSuper);
  fitBar();
}
function fmtDate(ms){
  try{return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(Number(ms)));}
  catch(e){return new Date(Number(ms)).toLocaleString();}
}
function coverSrc(c){
  c=String(c||'');
  if(c.indexOf('yt:')===0)return ytThumb(c.slice(3));
  if(c.indexOf('vid:')===0)return imgUrl(c.slice(4));
  if(c.indexOf('img:')===0)return imgUrl(c.slice(4));
  return '';
}
var LIST_CACHE='zeusFaqList',LIST_FRESH=60000,listAt=0;
function readListCache(){
  try{var c=JSON.parse(sessionStorage.getItem(LIST_CACHE)||'null');if(c&&session&&session.token&&c.t===session.token&&Array.isArray(c.posts))return c;}catch(e){}
  return null;
}
function writeListCache(){
  try{if(session&&session.token&&listAt)sessionStorage.setItem(LIST_CACHE,JSON.stringify({t:session.token,at:listAt,posts:posts}));}catch(e){}
}
function loadList(useCache){
  var c=useCache?readListCache():null;
  if(c){posts=c.posts;listAt=c.at;renderList();if(Date.now()-c.at<LIST_FRESH)return Promise.resolve();}
  else $('list').innerHTML='<div class="empty">불러오는 중…</div>';
  return call('list').then(function(j){
    if(!j.ok){if(j.error!=='unauthorized'&&!c)$('list').innerHTML='<div class="empty">목록을 불러오지 못했어요.</div>';return;}
    posts=j.posts||[];listAt=Date.now();renderList();
  });
}
function renderList(){
  writeListCache();
  var list=$('list');list.textContent='';
  if(!posts.length){list.innerHTML='<div class="empty">아직 등록된 글이 없어요. 첫 글을 써 보세요.</div>';return;}
  posts.forEach(function(p){
    var it=el('div','item'+(p.own?' own':''));
    var th=el('div','ith'),src=coverSrc(p.cover);
    var ph=function(){var o=document.createElement('img');o.src='/ZEUSog.png';o.alt='';o.loading='lazy';o.onerror=function(){o.remove();th.prepend('클랜 가이드');};th.prepend(o);};
    if(src){var im=document.createElement('img');im.src=src;im.alt='';im.loading='lazy';im.onerror=function(){im.remove();ph();};th.appendChild(im);}else ph();
    if(p.pinned){var pn=el('span','pinb');pn.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>';pn.setAttribute('aria-label','고정된 글');th.appendChild(pn);}
    var info=el('div','iinfo');
    info.appendChild(el('p','ititle',p.title));
    var m=el('div','imeta');m.appendChild(el('b',null,p.nick));
    m.appendChild(document.createTextNode(' · '+fmtDate(p.createdAt)+(p.updatedAt&&p.updatedAt-p.createdAt>60000?' (수정됨)':'')));
    info.appendChild(m);
    it.appendChild(th);it.appendChild(info);
    if(p.canEdit||p.canDelete||p.canPin||p.canUnpin){
      var act=el('div','iact');
      if(p.canEdit){var e=el('button','btn small','수정');e.type='button';e.addEventListener('click',function(){openEditor(p);});act.appendChild(e);}
      if(p.canPin){var pb=el('button','btn small','고정');pb.type='button';pb.addEventListener('click',function(){togglePin(p,true);});act.appendChild(pb);}
      if(p.canUnpin){var ub=el('button','btn small','고정 해제');ub.type='button';ub.addEventListener('click',function(){togglePin(p,false);});act.appendChild(ub);}
      if(p.canDelete){var d=el('button','btn small danger','삭제');d.type='button';d.addEventListener('click',function(){removePost(p);});act.appendChild(d);}
      it.appendChild(act);
    }
    list.appendChild(it);
  });
}
function togglePin(p,on){
  busy(true,on?'고정하는 중…':'해제하는 중…');
  call(on?'pin':'unpin',{id:p.id}).then(function(j){
    busy(false);
    if(!j.ok){if(j.error!=='unauthorized')toast(errText(j.error));return;}
    toast(on?'글을 고정했어요.':'고정을 해제했어요.');loadList();
  });
}
function removePost(p){
  var whose=p.own?'':p.nick+'님의 ';
  if(!confirm(whose+'"'+p.title+'" 글을 삭제할까요?\n글과 사진·영상이 클랜 가이드에서 사라지고 되돌릴 수 없어요.'))return;
  busy(true,'삭제 중…');
  call('delete',{id:p.id}).then(function(j){
    busy(false);
    if(!j.ok){if(j.error!=='unauthorized')toast(errText(j.error));return;}
    posts=posts.filter(function(x){return x.id!==p.id;});renderList();toast('삭제했어요.');
  });
}

var blocksEl=$('blocks'),editing=null,dirty=false,lastTA=null,savedRange=null,objectUrls=[];

var PALETTE=[
  ['white','#ffffff','하얀색'],['red','#ff0000','빨간색'],['orange','#ffa500','주황색'],
  ['yellow','#ffff00','노란색'],['green','#32cd32','초록색'],['aqua','#00ffff','아쿠아색'],
  ['blue','#1e90ff','파란색'],['purple','#ba55d3','보라색'],['pink','#ffc0cb','핑크색']
];
var OLD_COLORS=[['black','#000000'],['gray','#808080'],['silver','#c0c0c0'],['maroon','#800000'],['olive','#808000'],
  ['lime','#00ff00'],['teal','#008080'],['navy','#000080'],['fuchsia','#ff00ff']];
var HEX2KEY={},KEY2HEX={},DEFAULT_HEX='#e7eaf1';
PALETTE.concat(OLD_COLORS).forEach(function(p){HEX2KEY[p[1]]=p[0];KEY2HEX[p[0]]=p[1];});
var SIZES=[[1,'아주 작게',.75],[2,'작게',.875],[3,'보통',1],[4,'크게',1.25],[5,'아주 크게',1.55],[6,'제목 크기',1.9]];
var SIZE_KEYS={1:1,2:1,4:1,5:1,6:1};
var CSS_SIZE={'x-small':1,'small':2,'medium':3,'large':4,'x-large':5,'xx-large':6,'xxx-large':6,'-webkit-xxx-large':6};
var FMT_KEYS=['b','i','u','s','c','z','h'];
function sameFmt(a,b){return FMT_KEYS.every(function(k){return a[k]===b[k];});}
function copyFmt(f){var o={};FMT_KEYS.forEach(function(k){o[k]=f[k];});return o;}
function normHex(c){
  c=String(c||'').trim().toLowerCase();
  var m=c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if(m)return '#'+[m[1],m[2],m[3]].map(function(n){return ('0'+(+n).toString(16)).slice(-2);}).join('');
  if(/^#[0-9a-f]{3}$/.test(c))return '#'+c.slice(1).split('').map(function(x){return x+x;}).join('');
  if(/^#[0-9a-f]{6}$/.test(c))return c;
  return KEY2HEX[c]||'';
}
function sizeFromPx(value,base){
  if(!/px$/.test(value||''))return 0;
  var ratio=parseFloat(value)/base,hit=SIZES.filter(function(s){return Math.abs(s[2]-ratio)<.04;})[0];
  return hit?hit[0]:0;
}
function serializeRich(root){
  var runs=[],out='',base=parseFloat(getComputedStyle(root).fontSize)||16.5;
  function push(x,f){
    if(!x)return;
    var l=runs[runs.length-1];
    if(l&&sameFmt(l,f))l.x+=x;
    else{var r=copyFmt(f);r.x=x;runs.push(r);}
    out+=x;
  }
  function walk(node,f){
    Array.from(node.childNodes).forEach(function(n){
      if(n.nodeType===3){push(n.nodeValue.replace(/ /g,' ').replace(/​/g,''),f);return;}
      if(n.nodeType!==1)return;
      var tag=n.tagName;
      if(tag==='BR'){push('\n',f);return;}
      if(tag==='SCRIPT'||tag==='STYLE')return;
      if(tag==='HR')return;
      var g=copyFmt(f),st=n.style||{},fw=String(st.fontWeight||''),deco=String(st.textDecoration||'')+' '+String(st.textDecorationLine||'');
      if(tag==='B'||tag==='STRONG'||fw==='bold'||+fw>=600)g.b=true;
      if(fw==='normal'||(fw&&+fw<600))g.b=false;
      if(tag==='I'||tag==='EM'||st.fontStyle==='italic')g.i=true;
      if(st.fontStyle==='normal')g.i=false;
      if(tag==='U'||tag==='INS'||/underline/.test(deco))g.u=true;
      if(tag==='S'||tag==='STRIKE'||tag==='DEL'||/line-through/.test(deco))g.s=true;
      var size=tag==='FONT'&&n.getAttribute('size')?+n.getAttribute('size'):CSS_SIZE[st.fontSize]||sizeFromPx(st.fontSize,base);
      if(size)g.z=SIZE_KEYS[size]?size:null;
      var col=tag==='FONT'?n.getAttribute('color'):st.color;
      if(col){var h=normHex(col);if(h===DEFAULT_HEX)g.c=null;else if(HEX2KEY[h])g.c=HEX2KEY[h];}
      if(tag==='A')g.h=safeUrl(n.getAttribute('href'))||null;
      if(/^(DIV|P|LI|H[1-6]|BLOCKQUOTE|PRE)$/.test(tag)&&out&&out.slice(-1)!=='\n')push('\n',f);
      walk(n,g);
    });
  }
  walk(root,{b:false,i:false,u:false,s:false,c:null,z:null,h:null});
  return runs.map(function(r){var o={x:r.x};if(r.b)o.b=1;if(r.i)o.i=1;if(r.u)o.u=1;if(r.s)o.s=1;if(r.c)o.c=r.c;if(r.z)o.z=r.z;if(r.h)o.h=r.h;return o;});
}
function wrapFmt(node,r){
  var w=node;
  ['b','i','s','u'].forEach(function(t){if(r[t]){var e=document.createElement(t);e.appendChild(w);w=e;}});
  var color=r.c&&KEY2HEX[r.c],size=SIZE_KEYS[r.z]?r.z:0;
  if(color||size){
    var f=document.createElement('font');
    if(color)f.setAttribute('color',color);
    if(size)f.setAttribute('size',String(size));
    f.appendChild(w);w=f;
  }
  var href=r.h&&safeUrl(r.h);
  if(href){var a=document.createElement('a');a.href=href;a.appendChild(w);w=a;}
  return w;
}
function safeUrl(v){
  v=String(v||'').trim();
  if(!v)return '';
  if(!/^[a-z][a-z0-9+.-]*:/i.test(v))v='https://'+v.replace(/^\/+/,'');
  try{
    var u=new URL(v);
    if(u.protocol!=='http:'&&u.protocol!=='https:')return '';
    if(!u.hostname||u.hostname.indexOf('.')<0)return '';
    return u.href.length<=2000?u.href:'';
  }catch(e){return '';}
}
function linkAt(node,ed){
  var n=node&&(node.nodeType===1?node:node.parentNode);
  for(;n&&n!==ed;n=n.parentNode)if(n.tagName==='A')return n;
  return null;
}
function fillRich(ed,runs){
  ed.textContent='';
  (runs||[]).forEach(function(r){
    String(r.x||'').split('\n').forEach(function(p,i){
      if(i>0)ed.appendChild(document.createElement('br'));
      if(!p)return;
      ed.appendChild(wrapFmt(document.createTextNode(p),r));
    });
  });
  fixTrailingBr(ed);
  fitLines(ed);
}
var SMALL_Q='font[size="1"],font[size="2"]';
function lineSlots(ed){
  var out=[],cur=null;
  function leaf(k,n){if(!cur)cur={t:[],b:[]};cur[k].push(n);}
  function close(){if(cur)out.push(cur);cur=null;}
  (function walk(node){
    Array.from(node.childNodes).forEach(function(c){
      if(c.nodeType===3){if(c.nodeValue)leaf('t',c);return;}
      if(c.nodeType!==1)return;
      if(c.nodeName==='BR'){leaf('b',c);close();return;}
      var blk=BLOCK_RE.test(c.nodeName);
      if(blk)close();
      walk(c);
      if(blk)close();
    });
  })(ed);
  close();
  return out;
}
function fitLines(ed){
  if(!ed||composing||!ed.querySelector(SMALL_Q))return;
  var sel=window.getSelection(),keep=null,moved=false;
  if(sel&&sel.rangeCount&&ed.contains(sel.anchorNode)){var r=sel.getRangeAt(0);keep=[r.startContainer,r.startOffset,r.endContainer,r.endOffset];}
  Array.from(ed.querySelectorAll('span.zn')).forEach(function(s){
    if(!Array.from(s.children).some(function(k){return k.nodeName!=='BR';}))return;
    while(s.firstChild)s.parentNode.insertBefore(s.firstChild,s);
    s.remove();moved=true;
  });
  lineSlots(ed).forEach(function(l){
    (l.t.length?l.t:l.b).forEach(function(n){
      var p=n.parentNode;
      if((p.nodeName==='SPAN'&&p.classList.contains('zn'))||(p.nodeName==='FONT'&&p.hasAttribute('size')))return;
      var s=document.createElement('span');s.className='zn';
      p.insertBefore(s,n);s.appendChild(n);moved=true;
    });
  });
  if(moved&&keep&&ed.contains(keep[0])&&ed.contains(keep[2])){
    try{var nr=document.createRange();nr.setStart(keep[0],keep[1]);nr.setEnd(keep[2],keep[3]);sel.removeAllRanges();sel.addRange(nr);}catch(e){}
  }
}
function fixTrailingBr(ed){
  var l=ed.lastChild;
  if(l&&l.nodeName==='BR'&&l.previousSibling&&l.previousSibling.nodeName!=='BR')ed.appendChild(document.createElement('br'));
}
function rtEmpty(ed){return !ed.textContent.replace(/[\s​]/g,'');}
function updateEmpty(ed){ed.classList.toggle('rt-empty',rtEmpty(ed));}
function trimEdge(ed,atStart){
  for(;;){
    var n=atStart?ed.firstChild:ed.lastChild;
    if(!n)return;
    if(n.nodeName==='BR'||(n.nodeType===3&&!n.nodeValue.replace(/​/g,''))||(n.nodeType===1&&n.nodeName!=='BR'&&!n.textContent&&!n.querySelector('br'))){n.remove();continue;}
    if(n.nodeType===1&&n.nodeName!=='BR'&&!n.textContent&&n.querySelector('br')){
      var b=atStart?n.querySelector('br'):Array.from(n.querySelectorAll('br')).pop();b.remove();continue;
    }
    return;
  }
}
function textBlock(runs){
  var d=el('div','blk txt');d._b={t:'text'};
  var ed=document.createElement('div');ed.className='rt';ed.contentEditable='true';
  ed.setAttribute('role','textbox');ed.setAttribute('aria-multiline','true');ed.spellcheck=true;
  if(runs)fillRich(ed,runs);
  ed.addEventListener('input',function(e){dirty=true;lastTA=ed;if(!e.isComposing){stripZw(ed);fitLines(ed);}updateEmpty(ed);refreshMoveButtonsSoon();});
  ed.addEventListener('compositionstart',function(){composing=true;});
  ed.addEventListener('compositionend',function(){composing=false;setTimeout(function(){stripZw(ed);fitLines(ed);},0);});
  ed.addEventListener('blur',function(){composing=false;});
  ['focus','click','keyup'].forEach(function(ev){ed.addEventListener(ev,function(){lastTA=ed;});});
  ed.addEventListener('paste',onPaste);
  ed.addEventListener('keydown',function(e){
    var k=(e.key||'').toLowerCase();
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&(k==='b'||k==='i'||k==='u')){e.preventDefault();applyFormat(k);}
    if((e.key==='Delete'||e.key==='Backspace')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.isComposing&&!composing){
      if(deleteEdgeLine(d,ed,e.key==='Delete'))e.preventDefault();
    }
  });
  ed.addEventListener('beforeinput',function(e){
    var t=e.inputType;
    if((t!=='deleteContentBackward'&&t!=='deleteContentForward')||e.isComposing)return;
    var fw=t==='deleteContentForward';
    if(e.cancelable){if(deleteEdgeLine(d,ed,fw))e.preventDefault();}
    else setTimeout(function(){if(ed.isConnected)deleteEdgeLine(d,ed,fw);},0);
  });
  ed.addEventListener('drop',function(e){
    if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length)return;
    var t=e.dataTransfer&&e.dataTransfer.getData('text/plain');
    if(t!=null){e.preventDefault();}
  });
  d.appendChild(ed);updateEmpty(ed);
  return d;
}
function rtOf(block){return block.querySelector('.rt');}

function textIn(node,last){
  if(!node)return null;
  if(node.nodeType===3)return node;
  var w=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),t,out=null;
  while((t=w.nextNode())){out=t;if(!last)break;}
  return out;
}
function caretTo(ed,atEnd){
  var r=document.createRange(),n;
  if(atEnd){
    n=ed.lastChild;
    if(n&&n.nodeName==='BR')r.setStartBefore(n);
    else{var t=textIn(ed,true);if(t)r.setStart(t,t.nodeValue.length);else r.setStart(ed,ed.childNodes.length);}
  }else{
    n=ed.firstChild;
    var f=n&&n.nodeName!=='BR'?textIn(ed,false):null;
    if(f)r.setStart(f,0);else r.setStart(ed,0);
  }
  r.collapse(true);
  try{ed.focus({preventScroll:true});}catch(e){}
  var sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);
  savedRange=r.cloneRange();lastTA=ed;
}
function splitAtCaret(ed,r,whole){
  var path=[],n=r.startContainer;
  for(;n&&n!==ed;n=n.parentNode){if(!n.parentNode)return null;path.unshift(Array.prototype.indexOf.call(n.parentNode.childNodes,n));}
  if(n!==ed)return null;
  var c=ed.cloneNode(true),t=c,M='',o=r.startOffset;
  for(var i=0;i<path.length;i++){t=t.childNodes[path[i]];if(!t)return null;}
  if(t.nodeType===3)t.nodeValue=t.nodeValue.slice(0,o)+M+t.nodeValue.slice(o);
  else t.insertBefore(document.createTextNode(M),t.childNodes[o]||null);
  var s=serializeRich(c).map(function(x){return x.x;}).join(''),k=s.indexOf(M);
  if(k<0)return null;
  var before=s.slice(0,k),after=s.slice(k+1);
  return before+after===whole?{before:before,after:after}:null;
}
function deleteEdgeLine(d,ed,forward){
  var prev=d.previousElementSibling,next=d.nextElementSibling;
  var mediaPrev=prev&&prev._b&&prev._b.t!=='text',mediaNext=next&&next._b&&next._b.t!=='text';
  if(forward?!mediaNext:!(mediaPrev||(!prev&&mediaNext)))return false;
  var sel=window.getSelection();
  if(!sel||!sel.rangeCount||!sel.isCollapsed)return false;
  var r=sel.getRangeAt(0);
  if(!ed.contains(r.startContainer))return false;
  var runs=serializeRich(ed),whole=runs.map(function(x){return x.x;}).join('');
  var sp=splitAtCaret(ed,r,whole);
  if(!sp)return false;
  var body=whole.slice(-1)==='\n'?whole.slice(0,-1):whole,lines=body.split('\n');
  var line=Math.min((sp.before.match(/\n/g)||[]).length,lines.length-1);
  if(lines[line]!=='')return false;
  if(forward){
    if(line!==lines.length-1)return false;
  }else{
    if(sp.before!==''||line!==0)return false;
    if(!mediaPrev&&lines.length!==1)return false;
  }
  if(lines.length===1){
    if(!next)return false;
    var target=null,s;
    if(forward||!prev){for(s=next;s;s=s.nextElementSibling)if(s._b.t==='text'){target={ed:rtOf(s),end:false};break;}}
    else{for(s=prev;s;s=s.previousElementSibling)if(s._b.t==='text'){target={ed:rtOf(s),end:true};break;}}
    if(lastTA===ed)lastTA=null;
    savedRange=null;
    d.remove();dirty=true;normalize();
    if(target&&target.ed&&target.ed.isConnected)caretTo(target.ed,target.end);
    return true;
  }
  var cut=body.lastIndexOf('\n');
  if(forward&&body.charAt(cut-1)==='\n')cut++;
  var keep=forward?sliceRuns(runs,0,cut):sliceRuns(runs,1,whole.length);
  fillRich(ed,keep);updateEmpty(ed);
  caretTo(ed,forward);
  dirty=true;refreshMoveButtons();
  return true;
}

document.addEventListener('selectionchange',function(){
  var sel=window.getSelection();
  if(!sel||!sel.rangeCount)return;
  var r=sel.getRangeAt(0),n=r.startContainer,ed=n&&(n.nodeType===1?n:n.parentNode).closest&&(n.nodeType===1?n:n.parentNode).closest('.rt');
  if(ed&&blocksEl.contains(ed)){savedRange=r.cloneRange();lastTA=ed;updateFmtState();}
});
function restoreSel(){
  if(!savedRange||!lastTA||!blocksEl.contains(lastTA)||!lastTA.contains(savedRange.startContainer))return false;
  if(document.activeElement!==lastTA)lastTA.focus({preventScroll:true});
  var sel=window.getSelection();sel.removeAllRanges();sel.addRange(savedRange);
  return true;
}

var ZW='\u200b',composing=false;
var CMD={b:'bold',i:'italic',u:'underline',s:'strikeThrough',c:'foreColor',z:'fontSize'};
function noFmt(){return {b:false,i:false,u:false,s:false,c:null,z:null,h:null};}
function fmtAt(node){
  var f=noFmt(),seenC=false,seenZ=false;
  var n=node&&node.nodeType===3?node.parentNode:node;
  for(;n&&n.nodeType===1&&!(n.classList&&n.classList.contains('rt'));n=n.parentNode){
    var tag=n.tagName,st=n.style||{},fw=String(st.fontWeight||'');
    if(tag==='B'||tag==='STRONG'||fw==='bold'||+fw>=600)f.b=true;
    if(tag==='I'||tag==='EM'||st.fontStyle==='italic')f.i=true;
    if(tag==='U'||tag==='INS'||/underline/.test(String(st.textDecoration||'')+' '+String(st.textDecorationLine||'')))f.u=true;
    if(tag==='S'||tag==='STRIKE'||tag==='DEL'||/line-through/.test(String(st.textDecoration||'')+' '+String(st.textDecorationLine||'')))f.s=true;
    if(tag==='FONT'){
      if(!seenC&&n.getAttribute('color')){
        seenC=true;var h=normHex(n.getAttribute('color'));
        if(h!==DEFAULT_HEX&&HEX2KEY[h])f.c=HEX2KEY[h];
      }
      if(!seenZ&&n.getAttribute('size')){seenZ=true;var z=+n.getAttribute('size');f.z=SIZE_KEYS[z]?z:null;}
    }
  }
  return f;
}
function caretFmt(r){
  var n=r.startContainer,o=r.startOffset;
  if(r.collapsed&&n&&n.nodeType===1){
    var prev=n.childNodes[o-1],next=n.childNodes[o],t=null;
    if(prev&&prev.nodeName!=='BR'&&!BLOCK_RE.test(prev.nodeName))t=textIn(prev,true);
    if(!t&&next&&next.nodeName!=='BR'&&!BLOCK_RE.test(next.nodeName))t=textIn(next,false);
    if(t)return fmtAt(t);
  }
  return fmtAt(n);
}
function selEditor(){
  var sel=window.getSelection();
  if(!sel||!sel.rangeCount||!sel.anchorNode)return null;
  var n=sel.anchorNode,e=n.nodeType===1?n:n.parentNode,ed=e&&e.closest?e.closest('.rt'):null;
  return ed&&blocksEl.contains(ed)?ed:null;
}
function realText(n){return String(n.textContent||'').replace(/\u200b/g,'');}
function pruneEmpty(ed){
  Array.from(ed.querySelectorAll('b,i,u,s,strike,del,ins,em,strong,font,span,a')).reverse().forEach(function(e){
    if(e.isConnected&&!e.textContent&&!e.querySelector('br'))e.remove();
  });
}
var BLOCK_RE=/^(DIV|P|LI|H[1-6]|BLOCKQUOTE|PRE)$/;
function hostOf(ed,node){
  var n=node&&node.nodeType===1?node:(node?node.parentNode:null);
  for(;n&&n!==ed;n=n.parentNode)if(BLOCK_RE.test(n.tagName))return n;
  return ed;
}
function emptyChainAt(host,r){
  var n=r.startContainer;
  if(n===host)return null;
  if(realText(n)||(n.nodeType===1&&n.querySelector('br')))return null;
  while(n.parentNode!==host){
    var p=n.parentNode;
    if(!p||realText(p)||p.querySelector('br'))break;
    n=p;
  }
  return n.parentNode===host?n:null;
}
function stripZw(ed){
  if(!ed||!ed.isConnected||composing)return;
  var sel=window.getSelection(),has=sel&&sel.rangeCount,an=has?sel.anchorNode:null,ao=has?sel.anchorOffset:0;
  var walker=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT),list=[],n;
  while((n=walker.nextNode()))list.push(n);
  list.forEach(function(t){
    var v=t.nodeValue;
    if(v.indexOf(ZW)===-1||!v.replace(/\u200b/g,''))return;
    var caret=(has&&sel.isCollapsed&&an===t)?ao:-1;
    t.nodeValue=v.replace(/\u200b/g,'');
    if(caret>=0){
      var before=v.slice(0,caret).split(ZW).length-1;
      sel.collapse(t,Math.max(0,caret-before));
    }
  });
}
function commitComposition(ed){
  if(!composing)return;
  var keep=savedRange?savedRange.cloneRange():null;
  try{ed.blur();ed.focus({preventScroll:true});}catch(e){}
  composing=false;
  if(!selEditor()&&keep){var s=window.getSelection();s.removeAllRanges();s.addRange(keep);}
}
function caretFormat(ed,key,val){
  var sel=window.getSelection(),r=sel.getRangeAt(0);
  var cur=caretFmt(r),next=Object.assign({},cur);
  if(key==='c')next.c=cur.c===val?null:val;
  else if(key==='z')next.z=SIZE_KEYS[val]?+val:null;
  else next[key]=!cur[key];
  var zw=document.createTextNode(ZW),top=wrapFmt(zw,next),host=hostOf(ed,r.startContainer),chain=emptyChainAt(host,r);
  if(chain){
    chain.replaceWith(top);
  }else{
    var tail=document.createRange();
    tail.setStart(r.startContainer,r.startOffset);tail.setEnd(host,host.childNodes.length);
    var frag=tail.extractContents();
    if(!realText(frag)&&frag.querySelector('br')){
      var plain=document.createDocumentFragment();
      Array.from(frag.querySelectorAll('br')).forEach(function(){plain.appendChild(document.createElement('br'));});
      frag=plain;
    }
    host.appendChild(top);host.appendChild(frag);
    pruneEmpty(ed);
  }
  var nr=document.createRange();nr.setStart(zw,1);nr.collapse(true);
  sel.removeAllRanges();sel.addRange(nr);
  savedRange=nr.cloneRange();
}
function applyFormat(key,val){
  var ed=selEditor();
  if(!ed&&restoreSel())ed=selEditor();
  if(!ed){toast('서식을 넣을 글자를 먼저 선택하거나, 쓸 위치를 눌러 주세요.');return;}
  var sel=window.getSelection();
  if(sel.isCollapsed){
    commitComposition(ed);
    ed=selEditor()||ed;
    caretFormat(ed,key,val);
  }else{
    try{document.execCommand('styleWithCSS',false,false);}catch(e){}
    var arg=null;
    if(key==='c')arg=fmtAt(sel.getRangeAt(0).startContainer).c===val?DEFAULT_HEX:KEY2HEX[val];
    else if(key==='z')arg=String(val);
    document.execCommand(CMD[key],false,arg);
  }
  fitLines(ed);
  dirty=true;lastTA=ed;updateEmpty(ed);
  var s2=window.getSelection();if(s2&&s2.rangeCount)savedRange=s2.getRangeAt(0).cloneRange();
  updateFmtState();
}
function updateFmtState(){
  var sel=window.getSelection(),f=noFmt();
  if(sel&&sel.rangeCount&&selEditor())f=caretFmt(sel.getRangeAt(0));
  [['fmtB','b'],['fmtI','i'],['fmtU','u'],['fmtS','s']].forEach(function(p){
    var b=$(p[0]);if(b)b.classList.toggle('on',!!f[p[1]]);
  });
  var bar=$('fmtCbar');if(bar)bar.style.background=f.c?KEY2HEX[f.c]:'transparent';
  var z=f.z||3,zb=$('fmtZ');
  if(zb)zb.classList.toggle('on',z!==3);
  Array.from(document.querySelectorAll('#sizeMenu button')).forEach(function(b){
    var on=+b.dataset.size===z;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
  });
}
var HR_STYLES=[['solid','실선'],['thick','굵은 선'],['dashed','점선'],['dotted','동그란 점선'],['double','이중선'],['fade','양끝 흐리게'],['diamond','다이아몬드']];
var HR_KEYS={};HR_STYLES.forEach(function(h){HR_KEYS[h[0]]=1;});
function hrStyle(s){return HR_KEYS[s]?s:'solid';}
function hrLine(s){var l=el('span','zhr');l.setAttribute('role','separator');l.dataset.s=hrStyle(s);return l;}
function dividerBlock(style){
  var d=el('div','blk med hrb');d._b={t:'hr',s:hrStyle(style),status:'done'};
  var bar=el('div','mbar');
  var shp=el('button','shp','모양');shp.type='button';shp.setAttribute('aria-label','구분선 모양 바꾸기');
  shp.addEventListener('mousedown',function(e){e.preventDefault();});
  shp.addEventListener('click',function(){openHrMenu(d);});
  var up=el('button','mv','↑'),down=el('button','mv','↓'),del=el('button','del','삭제');
  up.type=down.type=del.type='button';up.setAttribute('aria-label','위로');down.setAttribute('aria-label','아래로');del.setAttribute('aria-label','구분선 삭제');
  up.addEventListener('click',function(){moveBlock(d,-1);});
  down.addEventListener('click',function(){moveBlock(d,1);});
  del.addEventListener('click',function(){removeBlock(d);});
  var line=hrLine(d._b.s);
  d._ui={line:line};
  [line,shp,up,down,del].forEach(function(x){bar.appendChild(x);});
  d.appendChild(bar);
  return d;
}
function mediaBlock(kind,o){
  var d=el('div','blk med');
  d._b={sess:editSession,t:kind,id:o.id||null,v:o.v||null,poster:o.poster||null,status:(o.id||o.v)?'done':'queued',file:o.file||null,cover:!!o.cv&&(kind!=='video'||!!o.poster||!!o.file)};
  var fr=el('div','mfr');
  if(kind==='image'){
    var im=document.createElement('img');im.alt='';
    if(o.file){var u=URL.createObjectURL(o.file);objectUrls.push(u);im.src=u;}else im.src=imgUrl(o.id);
    fr.appendChild(im);
  }else if(kind==='video'){
    if(o.file){
      var vu=URL.createObjectURL(o.file);objectUrls.push(vu);
      var v=document.createElement('video');v.src=vu;v.controls=true;v.muted=true;v.playsInline=true;v.preload='metadata';fr.appendChild(v);
    }else if(o.poster){
      var vi=document.createElement('img');vi.alt='';vi.src=imgUrl(o.poster);vi.onerror=function(){vi.remove();};fr.appendChild(vi);
    }
    fr.appendChild(el('span','lbl','영상'));
  }else{
    var yi=document.createElement('img');yi.alt='';yi.src=ytThumb(o.v);fr.appendChild(yi);
    fr.appendChild(el('span','lbl','YouTube'));
  }
  var cvb=el('span','cvb hidden','대표');fr.appendChild(cvb);
  var prog=el('div','prog');prog.style.width='0';fr.appendChild(prog);
  var bar=el('div','mbar'),st=el('span','mst');
  var cv=el('button','cv','대표');cv.type='button';cv.setAttribute('aria-label','목록 대표로 정하기');
  cv.addEventListener('click',function(){toggleCover(d);});
  var retry=el('button','retry hidden','다시 시도');retry.type='button';
  var up=el('button','mv','↑'),down=el('button','mv','↓'),del=el('button','del','삭제');
  up.type=down.type=del.type='button';up.setAttribute('aria-label','위로');down.setAttribute('aria-label','아래로');
  up.addEventListener('click',function(){moveBlock(d,-1);});
  down.addEventListener('click',function(){moveBlock(d,1);});
  del.addEventListener('click',function(){removeBlock(d);});
  bar.appendChild(st);bar.appendChild(cv);
  if(kind==='image'){
    var pr=el('button','pr','나란히');pr.type='button';pr.setAttribute('aria-label','아래 사진과 나란히 놓기');
    pr.addEventListener('click',function(){pairWithNext(d);});
    bar.appendChild(pr);
  }
  [retry,up,down,del].forEach(function(x){bar.appendChild(x);});
  d.appendChild(fr);d.appendChild(bar);
  d._ui={st:st,prog:prog,retry:retry,cv:cv,cvb:cvb};
  if(d._b.status==='done')setStatus(d,kind==='youtube'?'유튜브 영상':kind==='video'?'올린 영상':'올린 사진','ok');
  return d;
}
function pairBlock(ids,cv,files){
  var d=el('div','blk med pairb');
  d._b={sess:editSession,t:'pair',ids:ids.slice(0,2),cover:false,cv:(cv===1||cv===2)?cv:0,status:'done'};
  var fr=el('div','pfr'),badges=[],btns=[];
  d._b.ids.forEach(function(id,i){
    var c=el('div','pcell'),im=document.createElement('img');im.alt='';im.src=imgUrl(id);
    im.addEventListener('load',function(){if(im.naturalWidth&&im.naturalHeight)c.style.flexGrow=(im.naturalWidth/im.naturalHeight).toFixed(4);});
    var bd=el('span','cvb hidden','대표');
    var cb=el('button','pcv','대표');cb.type='button';cb.setAttribute('aria-label',(i?'오른쪽':'왼쪽')+' 사진을 목록 대표로 정하기');
    cb.addEventListener('click',function(){toggleCover(d,i+1);});
    c.appendChild(im);c.appendChild(bd);c.appendChild(cb);fr.appendChild(c);badges.push(bd);btns.push(cb);
  });
  var bar=el('div','mbar'),st=el('span','mst','사진 2장 나란히');
  var spl=el('button','spl','분리'),swp=el('button','swp','좌우'),up=el('button','mv','↑'),down=el('button','mv','↓'),del=el('button','del','삭제');
  [spl,swp,up,down,del].forEach(function(x){x.type='button';});
  spl.setAttribute('aria-label','두 사진을 따로 떼기');swp.setAttribute('aria-label','왼쪽·오른쪽 사진 바꾸기');up.setAttribute('aria-label','위로');down.setAttribute('aria-label','아래로');
  spl.addEventListener('click',function(){splitPair(d);});
  var prt=el('button','retry hidden','다시 시도');prt.type='button';prt.addEventListener('click',function(){retryPair(d);});
  swp.addEventListener('click',function(){swapPair(d);});
  up.addEventListener('click',function(){moveBlock(d,-1);});
  down.addEventListener('click',function(){moveBlock(d,1);});
  del.addEventListener('click',function(){removeBlock(d);});
  [st,prt,spl,swp,up,down,del].forEach(function(x){bar.appendChild(x);});
  d.appendChild(fr);d.appendChild(bar);
  d._b.files=(files||[]).slice(0,2);
  d._ui={cvbs:badges,cvs:btns,pst:st,pretry:prt};
  return d;
}
function pairWithNext(d){
  var nx=d.nextElementSibling;
  if(d._b.status!=='done'||!d._b.id){toast('사진 업로드가 끝나면 나란히 놓을 수 있어요.');return;}
  if(!nx||!nx._b||nx._b.t!=='image'){toast('바로 아래에 사진이 있어야 나란히 놓을 수 있어요. ↓ 버튼으로 사진을 옮겨 보세요.');return;}
  if(nx._b.status!=='done'||!nx._b.id){toast('아래 사진 업로드가 끝나면 나란히 놓을 수 있어요.');return;}
  var p=pairBlock([d._b.id,nx._b.id],d._b.cover?1:nx._b.cover?2:0,[d._b.file,nx._b.file]);
  d.replaceWith(p);nx.remove();
  dirty=true;normalize();
}
function pairBusy(d){
  if(d._b.status==='done')return false;
  toast('사진을 다시 올리는 중이에요. 끝난 뒤에 해 주세요.');return true;
}
function splitPair(d){
  if(pairBusy(d))return;
  var b=d._b,f=b.files||[],x=mediaBlock('image',{id:b.ids[0],cv:b.cv===1}),y=mediaBlock('image',{id:b.ids[1],cv:b.cv===2});
  x._b.file=f[0]||null;y._b.file=f[1]||null;
  d.replaceWith(x);x.after(y);
  dirty=true;normalize();
}
function swapPair(d){
  if(pairBusy(d))return;
  var b=d._b,f=b.files||[],p=pairBlock([b.ids[1],b.ids[0]],b.cv?3-b.cv:0,[f[1]||null,f[0]||null]);
  d.replaceWith(p);dirty=true;normalize();
}
function coverKids(){
  return Array.from(blocksEl.children).filter(function(k){var t=k._b&&k._b.t;return t==='image'||t==='video'||t==='youtube'||t==='pair';});
}
function toggleCover(d,i){
  var b=d._b,on=b.t==='pair'?b.cv!==i:!b.cover;
  if(on&&b.t==='video'&&!b.poster&&b.status==='done'){toast('미리보기 사진이 없는 영상이라 대표로 쓸 수 없어요.');return;}
  coverKids().forEach(function(k){k._b.cover=false;if(k._b.t==='pair')k._b.cv=0;});
  if(on){if(b.t==='pair')b.cv=i;else b.cover=true;}
  dirty=true;refreshCovers();
}
function refreshCovers(){
  var kids=coverKids();
  var chosen=kids.filter(function(k){return k._b.t==='pair'?!!k._b.cv:!!k._b.cover;})[0]||null;
  var auto=null;
  if(!chosen){
    auto=kids.filter(function(k){return k._b.t==='image'||k._b.t==='pair';})[0]||kids.filter(function(k){return k._b.t==='youtube';})[0]||kids.filter(function(k){return k._b.t==='video';})[0]||null;
  }
  kids.forEach(function(k){
    var b=k._b,u=k._ui;
    if(b.t==='pair'){
      [1,2].forEach(function(n){
        var on=k===chosen&&b.cv===n,au=k===auto&&n===1,bd=u.cvbs[n-1];
        bd.classList.toggle('hidden',!(on||au));bd.textContent=on?'대표':'대표 (자동)';
        u.cvs[n-1].classList.toggle('on',on);u.cvs[n-1].setAttribute('aria-pressed',String(on));
      });
    }else{
      var on=k===chosen;
      u.cvb.classList.toggle('hidden',!(on||k===auto));u.cvb.textContent=on?'대표':'대표 (자동)';
      u.cv.classList.toggle('on',on);u.cv.setAttribute('aria-pressed',String(on));
    }
  });
}
function setStatus(d,text,cls,pct){
  var u=d._ui;if(!u)return;
  u.st.textContent=text;u.st.className='mst'+(cls?' '+cls:'');
  u.prog.style.width=(pct==null?0:pct)+'%';
  u.prog.style.opacity=pct==null||pct>=100?'0':'1';
}

function normalize(){
  var kids=Array.from(blocksEl.children);
  for(var i=0;i<kids.length-1;i++){
    var a=kids[i],b=kids[i+1];
    if(a._b.t==='text'&&b._b.t==='text'){
      var ea=rtOf(a),eb=rtOf(b);
      trimEdge(ea,false);trimEdge(eb,true);
      if(!rtEmpty(ea)&&!rtEmpty(eb))ea.appendChild(document.createElement('br'));
      while(eb.firstChild)ea.appendChild(eb.firstChild);
      fixTrailingBr(ea);fitLines(ea);updateEmpty(ea);
      if(lastTA===eb)lastTA=ea;
      b.remove();kids.splice(i+1,1);i--;
    }
  }
  var last=blocksEl.lastElementChild;
  if(!last||last._b.t!=='text')blocksEl.appendChild(textBlock(null));
  var first=true;
  Array.from(blocksEl.children).forEach(function(k){
    if(k._b.t!=='text')return;
    rtOf(k).setAttribute('data-ph',first?'내용을 입력하세요':'');first=false;
  });
  refreshCovers();
  refreshMoveButtons();
  updateUpState();
}
var moveBtnTimer=0;
function refreshMoveButtonsSoon(){clearTimeout(moveBtnTimer);moveBtnTimer=setTimeout(refreshMoveButtons,150);}
function refreshMoveButtons(){
  clearTimeout(moveBtnTimer);moveBtnTimer=0;
  var arr=Array.from(blocksEl.children),n=arr.length;
  arr.forEach(function(k,i){
    if(k._b.t==='text')return;
    var bs=k.querySelectorAll('.mbar button.mv');
    var next=arr[i+1],tail=i===n-1||(i===n-2&&next._b.t==='text'&&rtEmpty(rtOf(next)));
    bs[0].disabled=i===0;bs[1].disabled=tail;
  });
}

function keepCaretFormat(ed,f){
  var sel=window.getSelection(),a=sel.rangeCount?sel.getRangeAt(0):null;
  var lastT=null,w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT),t;
  while((t=w.nextNode()))if(t.nodeValue.replace(/​/g,''))lastT=t;
  var same=lastT&&sameFmt(fmtAt(lastT),f);
  if(same&&a&&a.collapsed&&a.startContainer===lastT&&a.startOffset===lastT.nodeValue.length)return;
  var r=document.createRange();
  if(same)r.setStart(lastT,lastT.nodeValue.length);
  else{
    var zw=document.createTextNode(ZW),top=wrapFmt(zw,f);
    (lastT?hostOf(ed,lastT):ed).appendChild(top);
    r.setStart(zw,1);
  }
  r.collapse(true);sel.removeAllRanges();sel.addRange(r);
}
function insertBlocks(nodes){
  if(!nodes.length)return;
  var act=document.activeElement;
  if(act&&act.classList&&act.classList.contains('rt')&&blocksEl.contains(act))lastTA=act;
  var ed=lastTA&&blocksEl.contains(lastTA)?lastTA:null;
  if(ed){
    var tail=document.createRange();
    if(savedRange&&ed.contains(savedRange.startContainer))tail.setStart(savedRange.startContainer,savedRange.startOffset);
    else tail.setStart(ed,ed.childNodes.length);
    tail.setEnd(ed,ed.childNodes.length);
    var splitAt=tail.cloneRange();splitAt.collapse(true);
    var keepFmt=caretFmt(splitAt);
    var sel0=window.getSelection(),liveCaret=!!(sel0&&sel0.rangeCount&&sel0.isCollapsed&&document.activeElement===ed&&
      ed.contains(sel0.anchorNode)&&splitAt.compareBoundaryPoints(Range.START_TO_START,sel0.getRangeAt(0))===0);
    var frag=tail.extractContents();
    trimEdge(ed,false);fixTrailingBr(ed);updateEmpty(ed);
    var tb=ed.parentNode,anchor=tb;
    nodes.forEach(function(n){anchor.after(n);anchor=n;});
    var nt=textBlock(null),ned=rtOf(nt);
    ned.appendChild(frag);trimEdge(ned,true);fixTrailingBr(ned);updateEmpty(ned);
    anchor.after(nt);
    if(rtEmpty(ed)&&tb.previousElementSibling)tb.remove();
    if(liveCaret&&tb.isConnected&&!rtEmpty(ed))keepCaretFormat(ed,keepFmt);
    lastTA=ned;
    savedRange=document.createRange();savedRange.setStart(ned,0);savedRange.collapse(true);
  }else{
    var last=blocksEl.lastElementChild;
    nodes.forEach(function(n){blocksEl.insertBefore(n,last);});
    lastTA=rtOf(last);savedRange=null;
  }
  dirty=true;normalize();
}
function sliceRuns(runs,from,to){
  var out=[],pos=0;
  runs.forEach(function(r){
    var s=pos,e=pos+r.x.length;pos=e;
    var a=Math.max(from,s),b=Math.min(to,e);
    if(b>a){var o={};Object.keys(r).forEach(function(k){o[k]=r[k];});o.x=r.x.slice(a-s,b-s);out.push(o);}
  });
  return out;
}
function moveBlock(d,dir){
  var sib=dir<0?d.previousElementSibling:d.nextElementSibling;
  if(!sib)return;
  if(sib._b.t==='text'&&!rtEmpty(rtOf(sib))){
    var ed=rtOf(sib);
    trimEdge(ed,dir>0);
    var runs=serializeRich(ed),text=runs.map(function(r){return r.x;}).join('');
    var cut=dir<0?text.lastIndexOf('\n'):text.indexOf('\n');
    if(cut!==-1){
      var keep,moved;
      if(dir<0){keep=sliceRuns(runs,0,cut);moved=sliceRuns(runs,cut+1,text.length);}
      else{moved=sliceRuns(runs,0,cut);keep=sliceRuns(runs,cut+1,text.length);}
      fillRich(ed,keep);updateEmpty(ed);
      var nt=textBlock(moved);
      if(dir<0)d.after(nt);else d.before(nt);
      lastTA=null;savedRange=null;
      dirty=true;normalize();d.scrollIntoView({block:'nearest',behavior:'smooth'});
      return;
    }
  }
  if(dir<0)sib.before(d);else sib.after(d);
  dirty=true;normalize();d.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function removeBlock(d){
  if(d._b.status==='uploading'&&!confirm('올리는 중이에요. 이 '+(d._b.t==='video'?'영상':'사진')+'을 뺄까요?'))return;
  d._b.cancelled=true;d._b.discard=true;
  if(d._b.conversion){try{d._b.conversion.cancel();}catch(e){}}
  discardIds(mediaIdsOf(d._b),d._b.sess);
  d.remove();dirty=true;normalize();
}
function mediaIdsOf(b){return b.t==='pair'?(b.ids||[]).slice():[b.id,b.poster];}
var freshIds={};
function markFresh(id){if(id)freshIds[id]=true;}
function discardIds(ids,sess){
  ids=(ids||[]).filter(function(id){return id&&freshIds[id];});
  if(ids.length&&sess)bg({action:'discard',session:sess,ids:ids});
}
function bg(body){
  try{
    return fetch(API,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body)})
      .then(function(r){return r.json();}).catch(function(){return {ok:false};});
  }catch(e){return Promise.resolve({ok:false});}
}
function hasPendingMedia(){return Object.keys(freshIds).length>0||pendingCount()>0;}

var endedSession='';
window.addEventListener('pagehide',function(){
  if($('editor').classList.contains('hidden')||!editSession||!hasPendingMedia())return;
  endedSession=editSession;
  var body=JSON.stringify({action:'discard',session:editSession,ids:[],end:true});
  var sent=false;
  try{sent=navigator.sendBeacon&&navigator.sendBeacon(API,new Blob([body],{type:'application/json'}));}catch(e){sent=false;}
  if(!sent)bg({action:'discard',session:editSession,ids:[],end:true});
});
window.addEventListener('pageshow',function(e){
  if(e.persisted&&endedSession&&endedSession===editSession&&!$('editor').classList.contains('hidden')){endedSession='';checkGone(true);}
});
var hiddenAt=0;
document.addEventListener('visibilitychange',function(){
  if($('editor').classList.contains('hidden'))return;
  if(document.visibilityState==='hidden'){hiddenAt=Date.now();if(!editing&&hasContent())saveDraft('auto');}
  else{
    var away=hiddenAt?Date.now()-hiddenAt:0;hiddenAt=0;
    if(away>25*60*1000)checkGone(false);
    else if(away>60*1000&&editSession&&Object.keys(freshIds).length)bg({action:'touch',session:editSession});
  }
});
setInterval(function(){
  if(!$('editor').classList.contains('hidden')&&editSession&&Object.keys(freshIds).length)bg({action:'touch',session:editSession});
},3*60*1000);
function checkGone(revive){
  var ids=[];
  Array.from(blocksEl.children).forEach(function(k){
    var b=k._b;if(!b||b.t==='text'||b.t==='youtube')return;
    mediaIdsOf(b).forEach(function(id){if(id&&freshIds[id])ids.push(id);});
  });
  if(!ids.length&&!revive)return;
  var sess=editSession;
  bg({action:'touch',session:sess,check:ids,revive:!!revive}).then(function(j){
    if(sess!==editSession||!j||!j.ok||!j.gone||!j.gone.length)return;
    reuploadGone(j.gone);
  });
}
function reuploadGone(gone){
  var set={},n=0;
  gone.forEach(function(id){set[id]=true;delete freshIds[id];});
  Array.from(blocksEl.children).forEach(function(k){
    var b=k._b;if(!b||b.t==='text'||b.t==='youtube')return;
    if(b.t==='pair'){b.ids.forEach(function(id,i){if(set[id]){n++;reuploadPairCell(k,i);}});return;}
    var idGone=!!set[b.id],posterGone=!!set[b.poster];
    if(!idGone&&!posterGone)return;
    n++;
    if(posterGone)b.poster=null;
    if(!b.file){b.status='error';if(idGone)b.id=null;setStatus(k,'정리된 파일이에요. 빼고 다시 넣어 주세요.','err');updateUpState();return;}
    if(b.t==='image'){b.id=null;queueImage(k);return;}
    if(idGone){b.id=null;b.handle=null;b.offset=0;queueVideo(k);return;}
    makePoster(b.file).then(function(p){
      if(!p||b.cancelled)return null;
      return call('uploadImage',{mime:p.mime,data:p.data,session:b.sess});
    }).then(function(pj){
      if(!pj||!pj.ok||b.cancelled)return;
      markFresh(pj.id);b.poster=pj.id;var fr=k.querySelector('video');if(fr)fr.poster=imgUrl(pj.id);
    });
  });
  if(n){dirty=true;toast('자리를 비운 사이 정리된 사진·영상 '+n+'개를 다시 올리고 있어요.',5000);}
}
var PAIR_RETRY_MS=[3000,8000,20000];
function pairState(k,text,isErr){var st=k._ui.pst;if(st){st.textContent=text;st.className='mst'+(isErr?' err':'');}}
function reuploadPairCell(k,i,attempt){
  var b=k._b,file=b.files&&b.files[i];
  attempt=attempt||0;
  if(!b.pending)b.pending={};
  b.pending[i]=true;
  if(!file){pairSettle(k);return;}
  b.status='uploading';b.busy=(b.busy||0)+1;
  k._ui.pretry.classList.add('hidden');pairState(k,'사진 다시 올리는 중…');updateUpState();
  prepareImage(file).then(function(r){return call('uploadImage',{mime:r.mime,data:r.data,session:b.sess});},function(){return {ok:false,error:'invalid_image'};}).then(function(j){
    b.busy--;
    if(b.cancelled||!blocksEl.contains(k))return;
    j=j||{ok:false};
    if(j.ok){
      delete b.pending[i];markFresh(j.id);b.ids[i]=j.id;
      var im=k.querySelectorAll('.pcell img')[i];if(im)im.src=imgUrl(j.id);
    }else if(j.error==='unauthorized'){
      b.authFail=true;
    }else if(attempt<PAIR_RETRY_MS.length&&j.error!=='invalid_image'&&j.error!=='image_too_large'){
      setTimeout(function(){if(!b.cancelled&&blocksEl.contains(k))reuploadPairCell(k,i,attempt+1);},PAIR_RETRY_MS[attempt]);
      return;
    }
    pairSettle(k);
  });
}
function pairSettle(k){
  var b=k._b;if(b.busy)return;
  var left=Object.keys(b.pending||{}).filter(function(i){return b.files&&b.files[i];}).length,noFile=Object.keys(b.pending||{}).length>left;
  b.status=(left||noFile)?'error':'done';
  if(b.status==='done')pairState(k,'사진 2장 나란히');
  else if(noFile)pairState(k,'원본이 없는 사진이 있어요. 빼고 다시 넣어 주세요.',true);
  else if(b.authFail)pairState(k,'로그인이 만료됐어요. 다시 로그인하면 이어서 올려요.',true);
  else pairState(k,'다시 올리지 못했어요. [다시 시도]를 눌러 주세요.',true);
  k._ui.pretry.classList.toggle('hidden',!(left&&!noFile&&!b.authFail));
  updateUpState();
}
function retryPair(k){
  var b=k._b;b.authFail=false;
  Object.keys(b.pending||{}).forEach(function(i){reuploadPairCell(k,Number(i));});
}

function blobToBase64(blob){
  return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(',')[1]||'');};r.onerror=rej;r.readAsDataURL(blob);});
}
function decode(file){
  if(window.createImageBitmap)return createImageBitmap(file).catch(function(){return viaImg(file);});
  return viaImg(file);
}
function viaImg(file){
  return new Promise(function(res,rej){var u=URL.createObjectURL(file),i=new Image();i.onload=function(){res(i);};i.onerror=function(){URL.revokeObjectURL(u);rej(new Error('decode'));};i.src=u;});
}
function prepareImage(file){
  if(file.type==='image/gif'&&file.size<=4*1024*1024){
    return blobToBase64(file).then(function(b64){return {mime:'image/gif',data:b64};});
  }
  return decode(file).then(function(src){
    var w=src.width,h=src.height,s=Math.min(1,MAX_SIDE/Math.max(w,h));
    var c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));
    var x=c.getContext('2d');x.fillStyle='#0b0e14';x.fillRect(0,0,c.width,c.height);x.drawImage(src,0,0,c.width,c.height);
    if(src.close)src.close();
    return new Promise(function(res){c.toBlob(res,'image/jpeg',QUALITY);});
  }).then(function(blob){
    if(!blob)throw new Error('encode');
    return blobToBase64(blob).then(function(b64){return {mime:'image/jpeg',data:b64};});
  });
}
var imgQueue=[],imgActive=0;
function queueImage(d){
  d._b.status='queued';d._ui.retry.classList.add('hidden');setStatus(d,'올릴 준비 중…');
  imgQueue.push(d);pumpImages();updateUpState();
}
function pumpImages(){
  while(imgActive<2&&imgQueue.length){
    var d=imgQueue.shift();
    if(d._b.cancelled||!blocksEl.contains(d))continue;
    imgActive++;
    uploadImage(d).then(function(){imgActive--;pumpImages();updateUpState();});
  }
}
function uploadImage(d){
  d._b.status='uploading';setStatus(d,'사진 올리는 중…','',35);
  return prepareImage(d._b.file).then(function(r){
    setStatus(d,'사진 올리는 중…','',70);
    return call('uploadImage',{mime:r.mime,data:r.data,session:d._b.sess});
  },function(){return {ok:false,error:'invalid_image'};}).then(function(j){
    if(j&&j.ok)markFresh(j.id);
    if(d._b.cancelled){if(d._b.discard&&j&&j.ok)discardIds([j.id],d._b.sess);return;}
    if(!j.ok){failUpload(d,j.error);return;}
    d._b.id=j.id;d._b.status='done';setStatus(d,'올림 완료','ok',100);
  });
}
function failUpload(d,code){
  d._b.status='error';d._b.authFail=code==='unauthorized';setStatus(d,errText(code),'err');
  if(code!=='invalid_image'&&code!=='invalid_video'&&code!=='video_too_large')d._ui.retry.classList.remove('hidden');
  updateUpState();
}

var vidQueue=[],vidBusy=false;
function videoMime(file){
  if(/^video\//.test(file.type))return file.type;
  var ext=(file.name.split('.').pop()||'').toLowerCase();
  return {mp4:'video/mp4',m4v:'video/x-m4v',mov:'video/quicktime',webm:'video/webm',mkv:'video/x-matroska',avi:'video/x-msvideo','3gp':'video/3gpp'}[ext]||'video/mp4';
}
function queueVideo(d){
  d._b.status='queued';d._ui.retry.classList.add('hidden');setStatus(d,'올릴 차례를 기다리는 중…');
  vidQueue.push(d);pumpVideos();updateUpState();
}
function pumpVideos(){
  if(vidBusy)return;
  var d;
  while((d=vidQueue.shift())&&(d._b.cancelled||!blocksEl.contains(d))){}
  if(!d)return;
  vidBusy=true;
  uploadVideo(d).catch(function(){if(!d._b.cancelled)failUpload(d,'upload_failed');}).then(function(){
    if(d._b.discard)discardIds([d._b.id,d._b.poster],d._b.sess);
    vidBusy=false;pumpVideos();updateUpState();
  });
}
function makePoster(file){
  return new Promise(function(resolve){
    var v=document.createElement('video'),u=URL.createObjectURL(file),done=false;
    var end=function(r){if(done)return;done=true;clearTimeout(t);v.removeAttribute('src');v.load();URL.revokeObjectURL(u);resolve(r);};
    var t=setTimeout(function(){end(null);},10000);
    v.muted=true;v.playsInline=true;v.preload='auto';
    v.onloadedmetadata=function(){v.currentTime=Math.min(1,(v.duration||0)*.1);};
    v.onseeked=function(){
      try{
        var w=v.videoWidth,h=v.videoHeight;if(!w||!h){end(null);return;}
        var s=Math.min(1,1280/Math.max(w,h)),c=document.createElement('canvas');
        c.width=Math.round(w*s);c.height=Math.round(h*s);c.getContext('2d').drawImage(v,0,0,c.width,c.height);
        c.toBlob(function(b){if(!b){end(null);return;}blobToBase64(b).then(function(d64){end({mime:'image/jpeg',data:d64});},function(){end(null);});},'image/jpeg',.8);
      }catch(e){end(null);}
    };
    v.onerror=function(){end(null);};
    v.src=u;
  });
}
function putChunk(handle,offset,blob,onProgress){
  return new Promise(function(resolve){
    var x=new XMLHttpRequest();
    x.open('PUT',VIDEO_API);
    x.setRequestHeader('X-Upload-Handle',handle);
    x.setRequestHeader('X-Faq-Token',session&&session.token||'');
    if(blob){x.setRequestHeader('X-Upload-Offset',String(offset));x.setRequestHeader('Content-Type','application/octet-stream');}
    else x.setRequestHeader('X-Upload-Query','1');
    if(blob&&x.upload&&onProgress)x.upload.onprogress=function(e){if(e.lengthComputable)onProgress(e.loaded);};
    x.onload=function(){var j;try{j=JSON.parse(x.responseText);}catch(e){j={ok:false,error:'upload_failed'};}j=j||{ok:false,error:'upload_failed'};if(j.error==='unauthorized')expired();resolve(j);};
    x.onerror=x.ontimeout=function(){resolve({ok:false,error:'network'});};
    x.timeout=10*60*1000;
    x.send(blob||null);
  });
}
var CODEC_NAME={hevc:'HEVC(H.265)',vp9:'VP9',vp8:'VP8',av1:'AV1'};
async function ensureCompatible(d){
  var file=d._b.file,MB,input=null;
  setStatus(d,'영상 형식 확인 중…','',1);
  try{MB=await loadMB();}catch(e){return {note:'변환 도구를 불러오지 못해 원본 그대로 올려요.'};}
  try{
    input=new MB.Input({source:new MB.BlobSource(file),formats:MB.ALL_FORMATS});
    var vt=await input.getPrimaryVideoTrack();
    var plainMp4=/\.(mp4|m4v|mov)$/i.test(file.name||'')||/^video\/(mp4|quicktime|x-m4v)$/.test(file.type||'');
    if(!vt||(vt.codec==='avc'&&plainMp4))return {};
    var name=vt.codec==='avc'?'MP4 아닌 형식':(CODEC_NAME[vt.codec]||String(vt.codec||'').toUpperCase());
    if(!(await vt.canDecode()))return {note:'이 기기에서는 '+name+' 영상을 변환할 수 없어 원본을 올려요. 아이폰·맥에서 올리면 자동으로 변환돼요.'};
    var w=vt.displayWidth,h=vt.displayHeight,s=Math.min(1,1920/Math.max(w,h));
    var tw=Math.max(2,Math.round(w*s/2)*2),th=Math.max(2,Math.round(h*s/2)*2);
    if(!(await MB.canEncodeVideo('avc',{width:tw,height:th})))return {note:'이 기기에서는 H.264로 변환할 수 없어 원본을 올려요.'};
    var output=new MB.Output({format:new MB.Mp4OutputFormat({fastStart:'in-memory'}),target:new MB.BufferTarget()});
    var conv=await MB.Conversion.init({input:input,output:output,video:{codec:'avc',width:tw,height:th,fit:'contain',bitrate:MB.QUALITY_MEDIUM}});
    if(!conv.isValid)return {note:'변환할 수 없는 영상이라 원본을 올려요.'};
    d._b.conversion=conv;
    conv.onProgress=function(p){var pct=Math.floor(p*100);setStatus(d,name+' → H.264 변환 중… '+pct+'%','',Math.max(1,pct));};
    await conv.execute();
    d._b.conversion=null;
    if(d._b.cancelled)return {cancelled:true};
    var base=(file.name||'video').replace(/\.[^.]+$/,'');
    var out=new File([output.target.buffer],base+'.mp4',{type:'video/mp4'});
    return {file:out,converted:name};
  }catch(e){
    d._b.conversion=null;
    if(d._b.cancelled)return {cancelled:true};
    console.error(e);
    return {note:'변환 중 문제가 생겨 원본 그대로 올려요.'};
  }finally{
    try{if(input&&input.dispose)input.dispose();}catch(e){}
  }
}
async function uploadVideo(d){
  if(relogin){failUpload(d,'unauthorized');return;}
  d._b.status='uploading';
  if(!d._b.prepared){
    var c=await ensureCompatible(d);
    if(d._b.cancelled||c.cancelled)return;
    if(c.file){
      d._b.file=c.file;
      var pv=d.querySelector('video');
      if(pv){var nu=URL.createObjectURL(c.file);objectUrls.push(nu);pv.src=nu;}
      toast('"'+c.file.name+'" — '+c.converted+' 영상을 어느 기기에서나 재생되도록 H.264 MP4로 바꿨어요.');
    }else if(c.note){toast(c.note);}
    d._b.prepared=true;
  }
  var file=d._b.file,size=file.size;
  if(size>MAX_VIDEO){failUpload(d,'video_too_large');return;}
  if(!d._b.poster){
    setStatus(d,'미리보기 만드는 중…','',1);
    var p=await makePoster(file);
    if(d._b.cancelled)return;
    if(p){
      var pj=await call('uploadImage',{mime:p.mime,data:p.data,session:d._b.sess});
      if(pj.ok){
        markFresh(pj.id);
        d._b.poster=pj.id;
        var fr=d.querySelector('video');if(fr)fr.poster=imgUrl(pj.id);
      }
    }
  }
  setStatus(d,'영상 올리는 중… 0%','',1);
  var s=d._b.handle?{ok:true,handle:d._b.handle,chunkSize:d._b.chunkSize}:await call('videoStart',{name:file.name,mime:videoMime(file),size:size,session:d._b.sess});
  if(d._b.cancelled)return;
  if(!s.ok){failUpload(d,s.error);return;}
  d._b.handle=s.handle;d._b.chunkSize=s.chunkSize||16*1024*1024;
  var chunk=d._b.chunkSize,offset=d._b.offset||0;
  if(offset){
    var q=await putChunk(s.handle,0,null);
    if(q.ok&&q.done){finishVideo(d,q.id);return;}
    if(q.error==='unauthorized'){failUpload(d,'unauthorized');return;}
    if(q.ok)offset=q.next;
  }
  var showPct=function(bytes){var pct=Math.floor(bytes/size*100);setStatus(d,'영상 올리는 중… '+pct+'%','',Math.max(pct,1));};
  while(offset<size){
    if(d._b.cancelled)return;
    var end=Math.min(offset+chunk,size),r=null,base=offset;
    for(var tries=0;tries<4;tries++){
      r=await putChunk(s.handle,offset,file.slice(offset,end),function(n){showPct(base+n);});
      if(r.ok&&r.done){d._b.id=r.id;markFresh(r.id);}
      if(d._b.cancelled)return;
      if(r.ok||r.error==='upload_expired'||r.error==='unauthorized'||r.error==='invalid_video')break;
      await wait(1500*(tries+1));
      var q2=await putChunk(s.handle,0,null);
      if(q2.ok&&q2.done){finishVideo(d,q2.id);return;}
      if(q2.error==='unauthorized'){r=q2;break;}
      if(q2.ok&&q2.next!==offset){offset=q2.next;end=Math.min(offset+chunk,size);base=offset;}
    }
    if(!r||!r.ok){
      d._b.offset=offset;
      if(r&&r.error==='upload_expired'){d._b.handle=null;d._b.offset=0;}
      failUpload(d,r&&r.error);return;
    }
    if(r.done){finishVideo(d,r.id);return;}
    offset=r.next>offset?r.next:end;
    d._b.offset=offset;showPct(offset);
  }
}
function finishVideo(d,id){
  markFresh(id);
  d._b.id=id;d._b.status='done';d._b.handle=null;
  setStatus(d,'올림 완료 · 홈페이지에서 바로 재생돼요','ok',100);
  if(d._b.cover&&!d._b.poster){
    d._b.cover=false;refreshCovers();
    toast('이 영상은 미리보기 사진을 만들지 못해서 대표로 쓸 수 없어요. 다른 사진·영상을 대표로 골라 주세요.',5000);
  }
}
function retryAuthFailed(){
  Array.from(blocksEl.children).forEach(function(k){
    if(!k._b||k._b.status!=='error'||!k._b.authFail)return;
    if(k._b.t==='pair')retryPair(k);
    else if(k._b.file){if(k._b.t==='image')queueImage(k);else queueVideo(k);}
  });
}

function pendingCount(){
  return Array.from(blocksEl.children).filter(function(k){return k._b.t!=='text'&&(k._b.status==='queued'||k._b.status==='uploading');}).length;
}
function errorCount(){
  return Array.from(blocksEl.children).filter(function(k){return k._b.status==='error';}).length;
}
function updateUpState(){
  var n=pendingCount();
  $('upState').textContent=n?'업로드 중 '+n+'개':'';
}

function addFiles(files){
  var nodes=[],skipped=0;
  files.forEach(function(f){
    if(/^image\//.test(f.type)){nodes.push(mediaBlock('image',{file:f}));}
    else if(/^video\//.test(f.type)||/\.(mp4|m4v|mov|webm|mkv|avi|3gp)$/i.test(f.name)){
      if(f.size>MAX_VIDEO_INPUT){toast('"'+f.name+'"은(는) 너무 커서 넣지 않았어요. 유튜브에 올리고 링크로 넣어 주세요.');return;}
      nodes.push(mediaBlock('video',{file:f}));
    }else skipped++;
  });
  if(blocksEl.children.length+nodes.length*2>MAX_BLOCKS){toast(errText('too_many_blocks'));return;}
  insertBlocks(nodes);
  nodes.forEach(function(n){if(n._b.t==='image')queueImage(n);else queueVideo(n);});
  if(skipped)toast(skipped+'개는 사진·영상이 아니라서 건너뛰었어요.');
}
['addHr','addImg','addVid','addLink','fmtB','fmtI','fmtU','fmtS','fmtZ','fmtC'].forEach(function(id){
  $(id).addEventListener('mousedown',function(e){e.preventDefault();});
});
$('fmtB').addEventListener('click',function(){applyFormat('b');});
$('fmtI').addEventListener('click',function(){applyFormat('i');});
$('fmtU').addEventListener('click',function(){applyFormat('u');});
$('fmtS').addEventListener('click',function(){applyFormat('s');});
(function buildSizeMenu(){
  var pop=$('sizeMenu');
  SIZES.forEach(function(s){
    var b=el('button',null,s[1]);b.type='button';b.dataset.size=s[0];b.style.fontSize=(16*s[2])+'px';
    b.addEventListener('mousedown',function(e){e.preventDefault();});
    b.addEventListener('click',function(){closeMenus();applyFormat('z',s[0]);});
    pop.appendChild(b);
  });
})();
(function buildPalette(){
  var pop=$('palette');
  var grid=el('div','swgrid');
  PALETTE.forEach(function(p){
    var b=el('button','sw');b.type='button';b.style.background=p[1];b.title=p[2];b.setAttribute('aria-label',p[2]);
    b.addEventListener('mousedown',function(e){e.preventDefault();});
    b.addEventListener('click',function(){closeMenus();applyFormat('c',p[0]);});
    grid.appendChild(b);
  });
  pop.appendChild(grid);
})();
var MENUS=[['fmtZ','sizeMenu'],['fmtC','palette'],['addHr','hrMenu']];
function setMenu(m,open){$(m[1]).classList.toggle('hidden',!open);$(m[0]).setAttribute('aria-expanded',String(open));}
function closeMenus(){MENUS.forEach(function(m){setMenu(m,false);});hrTarget=null;}
MENUS.slice(0,2).forEach(function(m){
  $(m[0]).addEventListener('click',function(){
    var open=$(m[1]).classList.contains('hidden');
    closeMenus();if(open){updateFmtState();setMenu(m,true);}
  });
});
document.addEventListener('click',function(e){
  MENUS.forEach(function(m){
    if(!$(m[1]).classList.contains('hidden')&&!e.target.closest('#'+m[1])&&!e.target.closest('#'+m[0])&&!e.target.closest('.mbar .shp'))setMenu(m,false);
  });
});
var hrTarget=null;
(function buildHrMenu(){
  var pop=$('hrMenu');
  HR_STYLES.forEach(function(h){
    var b=el('button',null,h[1]);b.type='button';b.dataset.s=h[0];
    var pv=el('span','pv');pv.appendChild(hrLine(h[0]));b.appendChild(pv);
    b.addEventListener('mousedown',function(e){e.preventDefault();});
    b.addEventListener('click',function(){pickHr(h[0]);});
    pop.appendChild(b);
  });
})();
function markHrMenu(cur){
  Array.from($('hrMenu').querySelectorAll('button')).forEach(function(b){
    var on=b.dataset.s===cur;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
  });
}
function openHrMenu(target){
  var pop=$('hrMenu'),show=pop.classList.contains('hidden')||hrTarget!==target;
  closeMenus();hrTarget=target||null;
  if(!show){hrTarget=null;return;}
  markHrMenu(target?target._b.s:'');
  setMenu(['addHr','hrMenu'],true);
}
function pickHr(s){
  var target=hrTarget;hrTarget=null;closeMenus();
  if(target){
    if(!blocksEl.contains(target))return;
    target._b.s=s;target._ui.line.dataset.s=s;dirty=true;return;
  }
  if(blocksEl.children.length+2>MAX_BLOCKS){toast(errText('too_many_blocks'));return;}
  insertBlocks([dividerBlock(s)]);
  restoreSel();
}
$('addHr').addEventListener('click',function(){openHrMenu(null);});
(function keepToolsAboveKeyboard(){
  var vv=window.visualViewport,tools=document.querySelector('.tools');
  if(!vv||!tools)return;
  var place=function(){
    var off=Math.max(0,window.innerHeight-vv.height-vv.offsetTop);
    tools.style.transform=off>40?'translateY(-'+off+'px)':'';
  };
  var placeRaf=0,placeSoon=function(){if(!placeRaf)placeRaf=requestAnimationFrame(function(){placeRaf=0;place();});};
  vv.addEventListener('resize',placeSoon);vv.addEventListener('scroll',placeSoon);
})();
$('addImg').addEventListener('click',function(){$('fileImg').click();});
$('addVid').addEventListener('click',function(){$('fileVid').click();});
$('addLink').addEventListener('click',function(){
  var ed=selEditor();
  if(!ed&&restoreSel())ed=selEditor();
  if(!ed){toast('링크로 만들 글자를 고르거나, 링크를 넣을 곳을 먼저 눌러 주세요.');return;}
  var keep=window.getSelection().getRangeAt(0).cloneRange();
  var cur=linkAt(keep.startContainer,ed)||linkAt(keep.endContainer,ed);
  var ask=cur?'링크 주소를 고쳐 주세요. (모두 지우면 링크가 없어져요)':keep.collapsed?'넣을 링크 주소를 붙여넣어 주세요.':'고른 글자에 연결할 주소를 붙여넣어 주세요.';
  var v=prompt(ask,cur?cur.getAttribute('href'):'https://');
  if(v==null)return;
  try{ed.focus({preventScroll:true});}catch(e){}
  var sel=window.getSelection();sel.removeAllRanges();sel.addRange(keep);
  v=v.trim();
  if(cur&&(!v||v==='https://'||v==='http://')){
    var p=cur.parentNode;while(cur.firstChild)p.insertBefore(cur.firstChild,cur);cur.remove();
  }else{
    var url=v==='https://'||v==='http://'?'':safeUrl(v);
    if(!url){toast('링크 주소를 확인해 주세요. (예: https://example.com)');return;}
    if(cur)cur.setAttribute('href',url);
    else if(keep.collapsed){
      var a=document.createElement('a');a.href=url;a.textContent=url;
      keep.insertNode(a);
      var after=document.createTextNode(ZW);a.parentNode.insertBefore(after,a.nextSibling);
      var r=document.createRange();r.setStart(after,1);r.collapse(true);sel.removeAllRanges();sel.addRange(r);
    }else document.execCommand('createLink',false,url);
  }
  dirty=true;
  ed.dispatchEvent(new Event('input',{bubbles:true}));
});
['fileImg','fileVid'].forEach(function(id){
  $(id).addEventListener('change',function(){var f=Array.from(this.files||[]);this.value='';if(f.length)addFiles(f);});
});
function onPaste(e){
  var ed=e.target.closest?e.target.closest('.rt'):null;
  if(!ed&&e.target.parentNode&&e.target.parentNode.closest)ed=e.target.parentNode.closest('.rt');
  if(ed)lastTA=ed;
  var cd=e.clipboardData;
  var items=Array.from((cd&&cd.files)||[]).filter(function(f){return /^image\//.test(f.type);});
  e.preventDefault();
  if(items.length){
    var sel=window.getSelection();if(sel&&sel.rangeCount)savedRange=sel.getRangeAt(0).cloneRange();
    addFiles(items);return;
  }
  var t=cd?cd.getData('text/plain'):'';
  if(t)document.execCommand('insertText',false,t.replace(/\r\n?/g,'\n'));
}
blocksEl.addEventListener('dragover',function(e){if(e.dataTransfer&&Array.from(e.dataTransfer.types||[]).indexOf('Files')!==-1){e.preventDefault();blocksEl.classList.add('drop');}});
blocksEl.addEventListener('dragleave',function(){blocksEl.classList.remove('drop');});
blocksEl.addEventListener('drop',function(e){
  blocksEl.classList.remove('drop');
  var files=Array.from((e.dataTransfer&&e.dataTransfer.files)||[]);
  if(!files.length)return;
  e.preventDefault();
  var t=e.target.closest&&e.target.closest('.blk.txt');
  if(t){lastTA=rtOf(t);savedRange=null;}
  addFiles(files);
});
blocksEl.addEventListener('click',function(e){
  var b=e.target.closest('.mbar button.retry');if(!b)return;
  var d=b.closest('.blk');if(!d||!d._b.file)return;
  if(d._b.t==='image')queueImage(d);else queueVideo(d);
});

var AUTO_MS=5*60*1000,draftId=null,draftBase=null,draftSig='',draftBusy=false,draftHold=false,draftTimer=0,draftGen=0,draftDays=10,chooserDrafts=null;
function draftNotice(){return '임시저장한 글은 마지막으로 저장한 때부터 '+draftDays+'일이 지나면 자동으로 삭제돼요.';}
function fmtShort(ms){
  try{return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(Number(ms)));}
  catch(e){return new Date(Number(ms)).toLocaleString();}
}
function fmtClock(ms){
  try{return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(Number(ms)));}
  catch(e){return new Date(Number(ms)).toLocaleTimeString();}
}
function leftText(ms){
  var left=Number(ms)-Date.now();
  if(left<=24*3600*1000)return {text:'24시간 안에 삭제돼요',soon:true};
  var d=Math.ceil(left/(24*3600*1000));
  return {text:d+'일 뒤 삭제돼요',soon:d<=2};
}
function snapshot(){return JSON.stringify([$('title').value.trim(),serialize()]);}
function hasContent(){
  return !!$('title').value.trim()||Array.from(blocksEl.children).some(function(k){return k._b.t!=='text'||!rtEmpty(rtOf(k));});
}
function setDraftLine(status,isErr){
  var l=$('draftLine');l.textContent='';
  l.appendChild(document.createTextNode(draftNotice()+' 5분마다 자동으로 임시저장돼요.'));
  if(status){l.appendChild(document.createElement('br'));l.appendChild(el('span','st'+(isErr?' err':''),status));}
}
function resetDraft(){draftId=null;draftBase=null;draftSig='';draftHold=false;draftGen++;stopDraftTimer();}
function startDraftTimer(){stopDraftTimer();draftTimer=setInterval(function(){saveDraft('auto');},AUTO_MS);}
function stopDraftTimer(){if(draftTimer)clearInterval(draftTimer);draftTimer=0;}
async function waitDraftIdle(){while(draftBusy)await wait(150);}
async function waitUploads(text){
  if(!pendingCount())return true;
  busy(true,text);
  while(pendingCount()&&!$('editor').classList.contains('hidden'))await wait(500);
  busy(false);
  return !$('editor').classList.contains('hidden');
}
async function saveDraft(mode){
  if(editing||saving||draftBusy||$('editor').classList.contains('hidden'))return false;
  if(mode==='auto'&&draftHold)return false;
  var manual=mode!=='auto',title=$('title').value.trim(),blocks=serialize();
  if(!title&&!blocks.length){if(manual)toast(errText('draft_empty'));return false;}
  var sig=JSON.stringify([title,blocks]);
  if(mode==='auto'&&sig===draftSig)return false;
  var gen=draftGen,btn=$('draftSave'),skipped=errorCount(),waiting=pendingCount(),j,split=false;
  draftBusy=true;
  if(mode==='manual'){btn.disabled=true;btn.textContent='저장 중…';}
  try{
    j=await call('draftSave',{draftId:draftId||undefined,base:draftId?draftBase:undefined,session:editSession,title:title,blocks:blocks});
    if(!j.ok&&(j.error==='not_found'||j.error==='draft_conflict')&&draftId&&gen===draftGen){
      split=j.error==='draft_conflict';
      draftId=null;draftBase=null;
      j=await call('draftSave',{session:editSession,title:title,blocks:blocks});
    }
  }finally{
    draftBusy=false;
    if(mode==='manual'){btn.disabled=false;btn.textContent='임시저장';}
  }
  if(gen!==draftGen)return !!(j&&j.ok);
  if(!j.ok){
    if(j.error==='unauthorized')return false;
    if(manual)toast(errText(j.error));
    else setDraftLine('자동 임시저장에 실패했어요. 5분 뒤에 다시 시도해요.',true);
    return false;
  }
  var first=!draftId;
  draftId=j.draft.id;draftBase=j.draft.updatedAt;draftSig=sig;draftDays=j.days||draftDays;
  blocks.forEach(function(b){[b.id,b.poster].concat(b.ids||[]).forEach(function(id){if(id)delete freshIds[id];});});
  if(split)toast('다른 창(기기)에서 이 임시저장을 먼저 고쳐서, 이 창의 글은 새 임시저장으로 따로 저장했어요.',6500);
  dirty=snapshot()!==sig;
  setDraftLine((mode==='auto'?'자동 임시저장했어요 ':'임시저장했어요 ')+fmtClock(j.draft.updatedAt));
  var extra=(skipped?' 올리지 못한 사진·영상 '+skipped+'개는 저장되지 않았어요.':'')+(waiting?' 업로드 중인 사진·영상은 올라간 뒤 다음 임시저장 때 함께 저장돼요.':'');
  if(split){}
  else if(mode==='manual')toast('임시저장했어요. '+draftNotice()+extra,6500);
  else if(mode==='auto'&&first)toast('자동으로 임시저장했어요. '+draftNotice(),6500);
  return true;
}
$('draftSave').addEventListener('click',function(){saveDraft('manual');});

var dlgMask=$('dlgMask'),dlgEl=$('dlg');
function dlgReset(){dlgEl.textContent='';dlgEl.classList.remove('wide');return dlgEl;}
function dlgShow(){
  dlgMask.classList.remove('hidden');
  var f=dlgEl.querySelector('button:not(:disabled)');if(f)f.focus({preventScroll:true});
}
function closeDlg(){dlgMask.classList.add('hidden');dlgEl.textContent='';}
function dlgButton(label,cls,fn){
  var b=el('button','btn'+(cls?' '+cls:''),label);b.type='button';b.addEventListener('click',fn);return b;
}
function dlgHead(title){var h=el('h2',null,title);h.id='dlgTitle';dlgEl.appendChild(h);}
function dlgFoot(label,fn){
  var f=el('div','foot'),c=el('button','linkbtn',label);c.type='button';c.addEventListener('click',fn);f.appendChild(c);dlgEl.appendChild(f);
}
dlgMask.addEventListener('click',function(e){if(e.target===dlgMask)closeDlg();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!dlgMask.classList.contains('hidden'))closeDlg();});

function openChooser(){
  chooserDrafts=null;
  var d=dlgReset();
  dlgHead('글쓰기');
  d.appendChild(el('p','note','새 글을 쓰거나, 임시저장해 둔 글을 이어서 쓸 수 있어요.'));
  var box=el('div','choices');
  box.appendChild(dlgButton('새 글 쓰기','primary',function(){closeDlg();openEditor(null);}));
  var load=dlgButton('임시저장 불러오기','',function(){showDraftList();}),cnt=el('span','cnt','확인 중…');
  load.appendChild(cnt);load.disabled=true;
  box.appendChild(load);d.appendChild(box);
  d.appendChild(el('p','note small',draftNotice()));
  dlgFoot('닫기',closeDlg);
  dlgShow();
  call('draftList').then(function(j){
    if(!cnt.isConnected||dlgMask.classList.contains('hidden'))return;
    if(!j.ok){cnt.textContent='확인 실패';load.disabled=false;return;}
    draftDays=j.days||draftDays;chooserDrafts=j.drafts||[];
    cnt.textContent=chooserDrafts.length?chooserDrafts.length+'개':'없음';
    load.disabled=!chooserDrafts.length;
  });
}
function showDraftList(){
  var d=dlgReset();
  var back=el('button','linkbtn back','← 뒤로');back.type='button';back.addEventListener('click',openChooser);
  d.appendChild(back);
  dlgHead('임시저장한 글');
  d.appendChild(el('p','note',draftNotice()));
  var list=el('div','dlist');d.appendChild(list);
  dlgFoot('닫기',closeDlg);
  dlgShow();
  function paint(){
    list.textContent='';
    if(!chooserDrafts.length){list.appendChild(el('div','empty','임시저장한 글이 없어요.'));return;}
    chooserDrafts.forEach(function(x){
      var it=el('div','ditem');
      it.appendChild(el('p','dtitle'+(x.title?'':' none'),x.title||'(제목 없음)'));
      if(x.excerpt)it.appendChild(el('p','dex',x.excerpt));
      var m=el('div','dmeta'),left=leftText(x.expiresAt);
      m.appendChild(document.createTextNode('마지막 저장 '+fmtShort(x.updatedAt)+' · '));
      m.appendChild(el('span',left.soon?'soon':null,left.text));
      it.appendChild(m);
      var act=el('div','dact');
      var ld=el('button','btn small primary','불러오기');ld.type='button';ld.addEventListener('click',function(){loadDraft(x);});
      var rm=el('button','btn small danger','삭제');rm.type='button';rm.addEventListener('click',function(){removeDraft(x,paint);});
      act.appendChild(ld);act.appendChild(rm);it.appendChild(act);
      list.appendChild(it);
    });
  }
  if(chooserDrafts){paint();return;}
  list.appendChild(el('div','empty','불러오는 중…'));
  call('draftList').then(function(j){
    if(!list.isConnected)return;
    if(!j.ok){list.textContent='';list.appendChild(el('div','empty','임시저장 목록을 불러오지 못했어요.'));return;}
    draftDays=j.days||draftDays;chooserDrafts=j.drafts||[];paint();
  });
}
function loadDraft(x){
  busy(true,'임시저장 불러오는 중…');
  call('draftGet',{draftId:x.id}).then(function(j){
    busy(false);
    if(!j.ok){
      if(j.error==='unauthorized')return;
      toast('임시저장을 찾을 수 없어요. 이미 삭제됐거나 '+draftDays+'일이 지났을 수 있어요.');
      chooserDrafts=null;showDraftList();return;
    }
    draftDays=j.days||draftDays;
    closeDlg();openEditor(null,j.draft);
  });
}
function removeDraft(x,repaint){
  if(!confirm('"'+(x.title||'제목 없음')+'" 임시저장을 삭제할까요?\n삭제하면 되돌릴 수 없어요.'))return;
  busy(true,'삭제 중…');
  call('draftDelete',{draftId:x.id}).then(function(j){
    busy(false);
    if(!j.ok&&j.error!=='not_found'){if(j.error!=='unauthorized')toast('삭제하지 못했어요. 잠시 후 다시 시도해 주세요.');return;}
    chooserDrafts=(chooserDrafts||[]).filter(function(y){return y.id!==x.id;});
    repaint();toast('임시저장을 삭제했어요.');
  });
}

function askClose(){
  var hasDraft=!!draftId,d=dlgReset();
  dlgHead('쓰던 글을 어떻게 할까요?');
  d.appendChild(el('p','note','저장하지 않은 내용이 있어요.'));
  var box=el('div','choices');
  box.appendChild(dlgButton('임시저장하고 닫기','primary',closeWithDraft));
  var wrap=el('div','choice');
  wrap.appendChild(dlgButton('저장하지 않고 닫기','danger',closeDiscard));
  wrap.appendChild(el('p','sub',hasDraft?'쓰던 글과 임시저장한 글이 모두 삭제돼요.':'쓰던 글이 사라져요.'));
  box.appendChild(wrap);
  box.appendChild(dlgButton('계속 쓰기','',closeDlg));
  d.appendChild(box);
  d.appendChild(el('p','note small',draftNotice()));
  dlgShow();
}
async function closeWithDraft(){
  closeDlg();
  var skipped=errorCount();
  if(!(await waitUploads('사진·영상 업로드가 끝나면 임시저장돼요…')))return;
  await waitDraftIdle();
  busy(true,'임시저장 중…');
  var ok=await saveDraft('close');
  busy(false);
  if(!ok||$('editor').classList.contains('hidden'))return;
  doClose(false);
  toast('임시저장하고 닫았어요. '+draftNotice()+(skipped?' 올리지 못한 사진·영상 '+skipped+'개는 저장되지 않았어요.':''),6500);
}
async function closeDiscard(){
  closeDlg();
  draftHold=true;
  await waitDraftIdle();
  var had=!!draftId,failed=false;
  if(had){
    busy(true,'삭제 중…');
    var j=await call('draftDelete',{draftId:draftId});
    busy(false);
    failed=!j.ok&&j.error!=='not_found'&&j.error!=='unauthorized';
  }
  if($('editor').classList.contains('hidden'))return;
  doClose(true);
  toast(had?(failed?'글을 닫았어요. 임시저장한 글은 지우지 못했어요. 불러오기 창에서 삭제해 주세요.':'글을 버렸어요. 임시저장한 글도 삭제했어요.'):'글을 버렸어요.');
}

$('newPost').addEventListener('click',function(){openChooser();});
function buildBlocks(list){
  blocksEl.textContent='';lastTA=null;savedRange=null;
  (list||[]).forEach(function(b){
    if(b.t==='text')blocksEl.appendChild(textBlock(Array.isArray(b.r)?b.r:[{x:b.v||''}]));
    else if(b.t==='image'||b.t==='video')blocksEl.appendChild(mediaBlock(b.t,{id:b.id,poster:b.poster,cv:b.cv}));
    else if(b.t==='youtube')blocksEl.appendChild(mediaBlock('youtube',{v:b.v,cv:b.cv}));
    else if(b.t==='pair'&&Array.isArray(b.ids)&&b.ids.length===2)blocksEl.appendChild(pairBlock(b.ids,b.cv));
    else if(b.t==='hr')blocksEl.appendChild(dividerBlock(b.s));
  });
  normalize();
}
function showEditor(){
  $('editor').classList.remove('hidden');$('editor').scrollTop=0;
  document.body.style.overflow='hidden';
}
function openEditor(p,draft){
  editing=p;dirty=false;$('edErr').textContent='';
  postClientId=p?'':newClientId();
  resetDraft();
  editSession=newSessionId();editBase=null;freshIds={};
  $('edTitle').textContent=p?'글 수정':'새 글 쓰기';
  $('edNote').classList.add('hidden');
  $('draftSave').classList.toggle('hidden',!!p);$('draftLine').classList.toggle('hidden',!!p);
  if(!p){
    if(draft){
      $('title').value=draft.title||'';buildBlocks(draft.blocks);
      draftId=draft.id;draftBase=draft.updatedAt;draftSig=snapshot();
      setDraftLine('불러온 임시저장이에요. 마지막 저장 '+fmtShort(draft.updatedAt));
      showEditor();startDraftTimer();
      return;
    }
    $('title').value='';buildBlocks([]);setDraftLine('');showEditor();startDraftTimer();
    setTimeout(function(){$('title').focus();},30);
    return;
  }
  busy(true,'글 불러오는 중…');
  call('get',{id:p.id}).then(function(j){
    busy(false);
    if(!j.ok){if(j.error!=='unauthorized')toast(errText(j.error));return;}
    $('title').value=j.post.title;buildBlocks(j.post.blocks);editBase=j.post.updatedAt;
    if(!j.post.own){
      $('edNote').textContent=j.post.nick+'님의 글을 수정하고 있어요. 작성자는 '+j.post.nick+'님으로 유지돼요.';
      $('edNote').classList.remove('hidden');
    }
    showEditor();
  });
}
function closeEditor(force){
  if(force){doClose(false);return;}
  if(dirty||pendingCount()){
    if(editing){
      if(!confirm('저장하지 않은 내용이 있어요. 닫을까요?'))return;
    }else{
      if(draftId&&!pendingCount()&&snapshot()===draftSig)dirty=false;
      else if(hasContent()){askClose();return;}
    }
  }
  doClose(true);
}
function doClose(discard){
  var ids=[];
  Array.from(blocksEl.children).forEach(function(k){
    if(!k._b)return;
    k._b.cancelled=true;
    if(discard&&k._b.t!=='text'){
      k._b.discard=true;
      if(k._b.conversion){try{k._b.conversion.cancel();}catch(e){}}
      ids=ids.concat(mediaIdsOf(k._b));
    }
  });
  if(discard&&editSession&&hasPendingMedia())bg({action:'discard',session:editSession,ids:ids.filter(function(id){return id&&freshIds[id];}),end:true});
  imgQueue=[];vidQueue=[];
  objectUrls.forEach(function(u){URL.revokeObjectURL(u);});objectUrls=[];
  blocksEl.textContent='';editing=null;dirty=false;lastTA=null;savedRange=null;closeMenus();updateUpState();
  resetDraft();closeDlg();
  $('editor').classList.add('hidden');$('editor').classList.remove('ttl-focus');document.body.style.overflow='';
}
$('cancel').addEventListener('click',function(){closeEditor(false);});
$('title').addEventListener('input',function(){dirty=true;});
$('title').addEventListener('focus',function(){closeMenus();$('editor').classList.add('ttl-focus');});
$('title').addEventListener('blur',function(){$('editor').classList.remove('ttl-focus');});
window.addEventListener('beforeunload',function(e){
  if(!$('editor').classList.contains('hidden')&&(dirty||pendingCount())){e.preventDefault();e.returnValue='';}
});
function serialize(){
  var out=[];
  Array.from(blocksEl.children).forEach(function(k){
    var b=k._b;
    if(b.t==='text'){
      var runs=serializeRich(rtOf(k)),v=runs.map(function(r){return r.x;}).join('');
      if(v.trim())out.push({t:'text',v:v,r:runs});
    }
    else if(b.t==='youtube'){var yb={t:'youtube',v:b.v};if(b.cover)yb.cv=1;out.push(yb);}
    else if(b.t==='pair'){var pb={t:'pair',ids:b.ids.slice(0,2)};if(b.cv)pb.cv=b.cv;out.push(pb);}
    else if(b.t==='hr'){var hb={t:'hr'};if(b.s&&b.s!=='solid')hb.s=b.s;out.push(hb);}
    else if(b.t==='video'&&b.id){var vb={t:'video',id:b.id};if(b.poster)vb.poster=b.poster;if(b.cover&&b.poster)vb.cv=1;out.push(vb);}
    else if(b.id){var ib={t:b.t,id:b.id};if(b.cover)ib.cv=1;out.push(ib);}
  });
  return out;
}
var postClientId='';
function randHex(n){var a=new Uint8Array(n);crypto.getRandomValues(a);return Array.from(a).map(function(b){return ('0'+b.toString(16)).slice(-2);}).join('');}
function newClientId(){return 'c'+randHex(12);}
var editSession='',editBase=null;
function newSessionId(){return randHex(16);}
var saving=false;
$('save').addEventListener('click',async function(){
  if(saving)return;
  var title=$('title').value.trim();
  if(!title){$('edErr').textContent='제목을 입력해 주세요.';$('title').focus();return;}
  $('edErr').textContent='';
  saving=true;$('save').disabled=true;
  try{
    if(pendingCount()){
      busy(true,'사진·영상 업로드가 끝나면 저장돼요…');
      while(pendingCount()&&!$('editor').classList.contains('hidden'))await wait(500);
    }
    if($('editor').classList.contains('hidden'))return;
    await waitDraftIdle();
    if(errorCount()){
      busy(false);
      $('edErr').textContent='올리지 못한 사진·영상이 있어요. [다시 시도]를 누르거나 삭제한 뒤 저장해 주세요.';
      return;
    }
    var payload={title:title,blocks:serialize(),session:editSession};
    if(editing){payload.id=editing.id;if(editBase!=null)payload.base=editBase;}
    else{payload.clientId=postClientId;if(draftId)payload.draftId=draftId;}
    busy(true,'저장 중…');
    var j=await call('save',payload);
    busy(false);
    if(!j.ok&&j.error==='conflict'){
      var who=j.by?j.by+'님이 ':'다른 곳에서 ';
      if(!confirm(who+fmtDate(j.at)+'에 이 글을 먼저 수정했어요.\n\n[확인] 내 내용으로 덮어쓰기 (먼저 저장된 내용은 사라져요)\n[취소] 저장하지 않기 (쓰던 내용은 편집기에 그대로 남아요)')){
        $('edErr').textContent='저장하지 않았어요. 필요한 내용을 복사해 둔 뒤 닫고, 글을 다시 열어 최신 내용을 확인해 주세요.';
        return;
      }
      payload.force=true;
      busy(true,'저장 중…');
      j=await call('save',payload);
      busy(false);
    }
    if(!j.ok){if(j.error!=='unauthorized')$('edErr').textContent=errText(j.error);return;}
    var wasEdit=!!editing;
    closeEditor(true);
    toast(wasEdit?'수정했어요.':'등록했어요.');
    loadList();
  }finally{
    saving=false;$('save').disabled=false;busy(false);
  }
});

function openPwDialog(){
  var d=dlgReset();
  dlgHead('비밀번호 변경');
  d.appendChild(el('p','note','새 비밀번호를 입력해 주세요.'));
  var f=document.createElement('form');f.className='pwf';f.noValidate=true;
  function field(id,label,ac){
    var l=el('label','lb',label);l.htmlFor=id;
    var i=document.createElement('input');i.className='field';i.type='password';i.id=id;i.autocomplete=ac;i.inputMode='numeric';i.pattern='[0-9]*';
    limitInput(i,4,digits);
    f.appendChild(l);f.appendChild(i);return i;
  }
  var nw=field('pwNew','새 비밀번호','new-password'),cf=field('pwNew2','새 비밀번호 확인','new-password');
  var err=el('p','err');err.setAttribute('role','alert');f.appendChild(err);
  var box=el('div','dact');
  box.appendChild(dlgButton('취소','',closeDlg));
  var ok=el('button','btn primary','변경하기');ok.type='submit';box.appendChild(ok);
  f.appendChild(box);
  f.addEventListener('submit',function(e){
    e.preventDefault();
    if(!PW_RE.test(nw.value)){err.textContent=errText('pw_format');nw.focus();return;}
    if(nw.value!==cf.value){err.textContent=errText('pw_mismatch');cf.focus();return;}
    err.textContent='';ok.disabled=true;ok.textContent='변경 중…';
    call('changePassword',{newPassword:nw.value,confirm:cf.value}).then(function(j){
      ok.disabled=false;ok.textContent='변경하기';
      if(!j.ok){if(j.error!=='unauthorized')err.textContent=errText(j.error);return;}
      closeDlg();toast('비밀번호를 바꿨어요.');
    });
  });
  d.appendChild(f);
  dlgShow();
  setTimeout(function(){nw.focus();},30);
}

var PEEK_SIZE={1:'.75em',2:'.875em',4:'1.25em',5:'1.55em',6:'1.9em'},PEEK_COLOR={};
PALETTE.forEach(function(p){PEEK_COLOR[p[0]]=p[1];});
function peekImg(id){var im=document.createElement('img');im.alt='';im.loading='lazy';im.src=imgUrl(id);im.onerror=function(){im.replaceWith(el('div','pmiss','사진을 불러오지 못했어요'));};return im;}
function peekBlocks(blocks){
  var box=el('div','peek');
  (blocks||[]).forEach(function(b){
    if(b.t==='text'){
      var p=el('div','ptext');
      (Array.isArray(b.r)?b.r:[{x:b.v||''}]).forEach(function(r){
        var link=typeof r.h==='string'&&/^https?:\/\//i.test(r.h);
        var s=el(link?'a':'span',null,String(r.x||''));
        if(link){s.href=r.h;s.target='_blank';s.rel='noopener noreferrer';}
        if(r.b)s.style.fontWeight='800';
        if(r.i)s.style.fontStyle='italic';
        if(r.u||r.s)s.style.textDecoration=[r.u?'underline':'',r.s?'line-through':''].join(' ').trim();
        if(PEEK_COLOR[r.c])s.style.color=PEEK_COLOR[r.c];
        if(PEEK_SIZE[r.z])s.style.fontSize=PEEK_SIZE[r.z];
        p.appendChild(s);
      });
      box.appendChild(p);
    }
    else if(b.t==='hr'){var h=el('div','zhr');h.dataset.s=/^(solid|thick|dashed|dotted|double|fade|diamond)$/.test(b.s||'')?b.s:'solid';box.appendChild(h);}
    else if(b.t==='image'&&b.id)box.appendChild(peekImg(b.id));
    else if(b.t==='pair'&&Array.isArray(b.ids)){var row=el('div','ppair');b.ids.slice(0,2).forEach(function(id){row.appendChild(peekImg(id));});box.appendChild(row);}
    else if(b.t==='video'){var v=el('div','pmed');if(b.poster)v.appendChild(peekImg(b.poster));v.appendChild(el('span','lbl','영상'));box.appendChild(v);}
    else if(b.t==='youtube'){var y=el('div','pmed'),yi=document.createElement('img');yi.alt='';yi.src=ytThumb(b.v);y.appendChild(yi);y.appendChild(el('span','lbl','YouTube'));box.appendChild(y);}
  });
  if(!box.childNodes.length)box.appendChild(el('p','note','내용이 없어요.'));
  return box;
}
var allDraftCache=null;
function openAllDrafts(){
  var d=dlgReset();d.classList.add('wide');
  dlgHead('클랜원 임시저장');
  d.appendChild(el('p','note','다른 클랜원이 임시저장한 글이에요. 전체 관리자만 열어 볼 수 있고, 읽기만 할 수 있어요.'));
  var list=el('div','dlist');d.appendChild(list);
  dlgFoot('닫기',closeAllDrafts);
  dlgShow();
  function paint(){
    list.textContent='';
    if(!allDraftCache.length){list.appendChild(el('div','empty','다른 클랜원의 임시저장이 없어요.'));return;}
    allDraftCache.forEach(function(x){
      var it=el('div','ditem');
      it.appendChild(el('p','dtitle'+(x.title?'':' none'),x.title||'(제목 없음)'));
      if(x.excerpt)it.appendChild(el('p','dex',x.excerpt));
      var m=el('div','dmeta');m.appendChild(el('b','dnick',x.nick||''));
      m.appendChild(document.createTextNode(' · 마지막 저장 '+fmtShort(x.updatedAt)));
      it.appendChild(m);
      var act=el('div','dact'),op=el('button','btn small primary','열어 보기');op.type='button';
      op.addEventListener('click',function(){peekDraft(x);});
      act.appendChild(op);it.appendChild(act);
      list.appendChild(it);
    });
  }
  if(allDraftCache){paint();return;}
  list.appendChild(el('div','empty','불러오는 중…'));
  call('draftAll').then(function(j){
    if(!list.isConnected)return;
    if(!j.ok){
      if(j.error==='unauthorized')return;
      list.textContent='';list.appendChild(el('div','empty',j.error==='forbidden'?'전체 관리자만 볼 수 있어요.':'목록을 불러오지 못했어요.'));return;
    }
    allDraftCache=j.drafts||[];paint();
  });
}
function closeAllDrafts(){allDraftCache=null;closeDlg();}
function peekDraft(x){
  busy(true,'임시저장 불러오는 중…');
  call('draftPeek',{draftId:x.id}).then(function(j){
    busy(false);
    if(!j.ok){
      if(j.error==='unauthorized')return;
      toast('임시저장을 찾을 수 없어요. 작성자가 지웠거나 기간이 지났을 수 있어요.');
      allDraftCache=null;openAllDrafts();return;
    }
    var d=dlgReset();d.classList.add('wide');
    var back=el('button','linkbtn back','← 목록으로');back.type='button';back.addEventListener('click',openAllDrafts);
    d.appendChild(back);
    dlgHead(j.draft.title||'(제목 없음)');
    var m=el('p','note');m.appendChild(el('b','dnick',j.draft.nick||''));
    m.appendChild(document.createTextNode(' · 마지막 저장 '+fmtShort(j.draft.updatedAt)+' · 읽기 전용'));
    d.appendChild(m);
    d.appendChild(peekBlocks(j.draft.blocks));
    dlgFoot('닫기',closeAllDrafts);
    dlgShow();
  });
}
$('allDrafts').addEventListener('click',function(){allDraftCache=null;openAllDrafts();});
function openAdminLog(){
  var d=dlgReset();d.classList.add('wide');
  dlgHead('관리 로그');
  d.appendChild(el('p','note','관리자가 다른 클랜원의 글·댓글·대댓글을 삭제한 기록이에요. 최근 50건까지 남아요.'));
  var list=el('div','dlist');d.appendChild(list);
  dlgFoot('닫기',closeDlg);
  dlgShow();
  list.appendChild(el('div','empty','불러오는 중…'));
  call('adminLog').then(function(j){
    if(!list.isConnected)return;
    list.textContent='';
    if(!j.ok){if(j.error==='unauthorized')return;list.appendChild(el('div','empty',j.error==='forbidden'?'전체 관리자만 볼 수 있어요.':'기록을 불러오지 못했어요.'));return;}
    var logs=j.logs||[];
    if(!logs.length){list.appendChild(el('div','empty','아직 기록이 없어요.'));return;}
    logs.forEach(function(x){
      var it=el('div','ditem');
      it.appendChild(el('p','dtitle',x.admin+'님이 '+(x.owner||'알 수 없음')+'님의 '+x.kind+'을 삭제'));
      it.appendChild(el('p','dex',(x.kind==='글'?'제목: ':'글: ')+(x.title||'(제목 없음)')));
      if(x.text)it.appendChild(el('p','dex',x.text));
      it.appendChild(el('div','dmeta',fmtShort(x.at)));
      list.appendChild(it);
    });
  });
}
$('adminLog').addEventListener('click',openAdminLog);

document.documentElement.classList.remove('fq-auth');
if(session&&session.token){
  enterApp();
  call('me').then(function(j){
    if(!j.ok||!session)return;
    var changed=session.nick!==j.nick||!!session.isSuper!==!!j.isSuper||!!session.isAdmin!==isAdminRes(j)||(session.title||'')!==(j.title||'');
    session.nick=j.nick;session.uid=j.uid;session.isSuper=!!j.isSuper;session.isAdmin=isAdminRes(j);session.title=j.title||'';saveSession(session);
    if(changed&&!$('appView').classList.contains('hidden'))applyUser();
  });
}else{
  showLogin('');
}
})();
