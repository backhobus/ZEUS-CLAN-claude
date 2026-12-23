(function(){
  'use strict';
  var html=document.documentElement,body=document.body;
  if(!html.classList.contains('ap'))return;
  var SPRING='cubic-bezier(.32,.72,0,1)',ZOOM='ap-zoom';
  var calm=matchMedia('(prefers-reduced-motion:reduce)'),coarse=matchMedia('(pointer:coarse)');
  var able=!!(Element.prototype.animate&&Element.prototype.getAnimations);
  function off(){return calm.matches||!able;}

  (function(){
    var end=function(){html.classList.remove('ap-intro');};
    var list=off()||!document.getAnimations?[]:document.getAnimations().filter(function(a){return /^(ap|zeus)/.test(a.animationName||'');});
    if(list.length)Promise.all(list.map(function(a){return a.finished;})).then(end,end);
    else setTimeout(end,3200);
  })();

  var src=null;
  document.addEventListener('click',function(e){
    var c=e.target&&e.target.closest?e.target.closest('#goForm,#goHall,#goFaq,#goManager,.fq-card[data-pid]'):null;
    if(!c)return;
    src={el:c,pid:c.dataset.pid||'',t:Date.now(),r:c.getBoundingClientRect(),rad:radius(c)};
    if(!off()&&(c.id==='goForm'||c.id==='goHall'))html.classList.add(ZOOM);
  },true);
  function radius(el){return parseFloat(getComputedStyle(el).borderTopLeftRadius)||0;}
  function use(ms){
    var s=src;src=null;
    return s&&Date.now()-s.t<ms&&s.r.width?s:null;
  }
  function typing(){var a=document.activeElement;return coarse.matches&&a&&a.matches&&a.matches('input,textarea');}
  function move(x,y,kx,ky){return 'translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) scale('+kx.toFixed(4)+(ky===undefined?'':','+ky.toFixed(4))+')';}
  function kill(el){el.getAnimations().forEach(function(a){if(a.id===ZOOM)a.cancel();});}
  function run(el,frames,o){o.id=ZOOM;if(!o.easing)o.easing=SPRING;return el.animate(frames,o);}
  function ghost(s){
    var g=s.el.cloneNode(true),r=s.r;
    g.removeAttribute('id');g.removeAttribute('data-pid');g.classList.remove('tap');g.classList.add('ap-ghost');
    g.setAttribute('aria-hidden','true');g.tabIndex=-1;
    g.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px';
    body.appendChild(g);
    var a=run(g,[{opacity:1,transform:'none'},{opacity:0,transform:'scale(1.14)'}],{duration:280,easing:'ease-out',fill:'forwards'});
    a.onfinish=a.oncancel=function(){g.remove();};
  }
  function depth(inward){
    var w=document.querySelector('.wrap');if(!w)return;
    kill(w);
    if(inward)run(w,[{transform:'none',opacity:1},{transform:'scale(.93)',opacity:.35}],{duration:640});
    else rest(w,.93);
  }
  function rest(el,k){run(el,[{transform:'scale('+k+')',opacity:.35},{transform:'none',opacity:1}],{duration:620});}

  function sheet(el,s){
    var d=document.createElement('div'),c=getComputedStyle(el),x=s.r.width/innerWidth,y=s.r.height/innerHeight;
    d.className='ap-sheet';d.setAttribute('aria-hidden','true');
    d.style.background=c.backgroundColor==='rgba(0, 0, 0, 0)'?'#07080d':c.backgroundColor;
    d.style.zIndex=c.zIndex;
    d.style.borderRadius=(s.rad/x).toFixed(1)+'px / '+(s.rad/y).toFixed(1)+'px';
    d.__at=move(s.r.left,s.r.top,x,y);
    el.parentNode.insertBefore(d,el);
    return d;
  }
  function gone(a,d){a.onfinish=a.oncancel=function(){d.remove();};}
  function fold(d,to){
    run(d,[{opacity:1},{opacity:1,offset:.5},{opacity:0}],{duration:400,easing:'linear',fill:'forwards'});
    return run(d,[{transform:'none'},{transform:to}],{duration:400,fill:'forwards'});
  }
  function tuck(el,to,r){var d=sheet(el,{r:r,rad:radius(to)});gone(fold(d,d.__at),d);}
  function zoom(el,s){
    kill(el);ghost(s);
    var d=sheet(el,s);
    run(d,[{opacity:0},{opacity:1}],{duration:90,easing:'linear'});
    gone(run(d,[{transform:d.__at},{transform:'none'}],{duration:520,fill:'forwards'}),d);
    run(el,[{opacity:0},{opacity:0,offset:.2},{opacity:1,offset:.75},{opacity:1}],{duration:520,easing:'linear'});
    run(el,[{transform:'scale(.95)'},{transform:'none'}],{duration:560});
  }
  function grow(el){
    var s=use(6000);el.__apFrom=s?s.el:null;
    if(!s||off())return;
    var r=s.el.getBoundingClientRect();if(r.width)s.r=r;
    zoom(el,s);depth(true);
  }
  function shrink(el){
    var f=el.__apFrom;el.__apFrom=null;
    if(!f||off()||!body.classList.contains('home-state'))return;
    var r=f.getBoundingClientRect();if(!r.width)return;
    kill(el);
    tuck(el,f,r);
    run(el,[{opacity:1,visibility:'visible',transform:'none'},{opacity:0,visibility:'visible',transform:'scale(.95)'}],{duration:180,easing:'ease-out'});
    depth(false);
  }
  function overlay(el,done){
    if(!el||el.__ap)return;
    el.__ap=true;
    var was=el.classList.contains('open');
    new MutationObserver(function(){
      var now=el.classList.contains('open');
      if(now===was)return;
      was=now;
      if(now)grow(el);else shrink(el);
      if(done)done(now);
    }).observe(el,{attributes:true,attributeFilter:['class']});
  }

  function enter(view,s){
    var panel=view&&view.querySelector('.panel');
    if(!panel)return false;
    if(typing()){ghost(s);return false;}
    var p=panel.getBoundingClientRect(),v=view.getBoundingClientRect();
    if(!p.width||!p.height)return false;
    var at=(p.left-v.left).toFixed(1)+'px '+(p.top-v.top).toFixed(1)+'px ';
    kill(view);ghost(s);
    run(view,[
      {transformOrigin:at,transform:move(s.r.left-p.left,s.r.top-p.top,s.r.width/p.width)},
      {transformOrigin:at,transform:'none'}
    ],{duration:560});
    run(view,[{opacity:0},{opacity:1}],{duration:200,easing:'linear'});
    return true;
  }
  var CARD={hallV:'goHall',form:'goForm',doneV:'goForm'},BACK='ap-back',out=null;
  function freeze(el,css){
    for(var k in css)el.style.setProperty(k,css[k],'important');
    return function(){for(var k in css)el.style.removeProperty(k);};
  }
  function settled(){
    if(!out)return;
    var o=out;out=null;clearTimeout(o.t);
    kill(o.view);o.undo.forEach(function(f){f();});
    o.view.inert=false;
    if(o.sheet)o.sheet.remove();
  }
  window.__apBack=function(cur,id){
    settled();
    if(id!=='home'||!cur||!CARD[cur.id]||off())return false;
    var panel=cur.querySelector('.panel');
    if(!panel||typing()||(cur.id==='form'&&body.classList.contains('pad-portrait')))return false;
    var v=cur.getBoundingClientRect(),p=panel.getBoundingClientRect(),list=panel.querySelector('.hall'),c=getComputedStyle(panel),vc=getComputedStyle(cur),undo=[];
    if(!p.width||!p.height)return false;
    out={view:cur,card:CARD[cur.id],p:p,rad:radius(panel),line:c.borderTopWidth+' '+c.borderTopStyle+' '+c.borderTopColor,undo:undo,t:0};
    if(list){
      var l=getComputedStyle(list);
      undo.push(freeze(list,{'align-content':l.alignContent,'align-items':l.alignItems,'grid-auto-rows':l.gridAutoRows,overflow:'hidden',width:l.width,height:l.height,'max-height':'none',flex:'none','grid-template-columns':l.gridTemplateColumns,padding:l.padding,margin:l.margin,gap:l.gap}));
    }
    undo.push(freeze(panel,{width:p.width+'px',height:p.height+'px','max-height':'none',flex:'none',display:c.display,'flex-direction':c.flexDirection,padding:c.padding,overflow:'hidden','box-sizing':'border-box',background:'none','border-color':'transparent','box-shadow':'none','backdrop-filter':'none','-webkit-backdrop-filter':'none'}));
    undo.push(freeze(cur,{position:'fixed',left:v.left+'px',top:v.top+'px',width:v.width+'px',height:v.height+'px','max-width':'none','max-height':'none','min-height':'0',margin:'0',padding:vc.padding,'box-sizing':'border-box',display:vc.display,overflow:'hidden','z-index':'4','pointer-events':'none',animation:'none'}));
    cur.scrollTop=Math.max(0,cur.scrollTop);
    cur.inert=true;
    return true;
  };
  function leave(){
    var o=out,home=document.getElementById('home'),card=document.getElementById(o.card),r=card&&card.getBoundingClientRect();
    if(!r||!r.width||!home){settled();return;}
    var now=o.view.querySelector('.panel').getBoundingClientRect(),p=o.p,top=Math.max(p.top,-40),bot=Math.min(p.bottom,innerHeight+40),h=Math.max(1,bot-top);
    if(Math.abs(now.left-p.left)>1||Math.abs(now.top-p.top)>1){
      o.view.style.setProperty('left',(parseFloat(o.view.style.left)+p.left-now.left)+'px','important');
      o.view.style.setProperty('top',(parseFloat(o.view.style.top)+p.top-now.top)+'px','important');
    }
    var vr=o.view.getBoundingClientRect(),k=r.width/p.width,d=document.createElement('div');
    d.className='ap-sheet ap-panel';d.setAttribute('aria-hidden','true');
    d.style.cssText='left:'+p.left+'px;top:'+top+'px;width:'+p.width+'px;height:'+h+'px;border:'+o.line+';border-radius:'+o.rad+'px';
    o.view.parentNode.insertBefore(d,o.view);o.sheet=d;
    kill(home);
    fold(d,move(r.left-p.left,r.top-top,k,r.height/h));
    run(o.view,[{opacity:1},{opacity:0}],{duration:140,easing:'ease-out',fill:'forwards'});
    var at=(p.left-vr.left).toFixed(1)+'px '+(top-vr.top).toFixed(1)+'px';
    run(o.view,[{transformOrigin:at,transform:'none'},{transformOrigin:at,transform:move(r.left-p.left,r.top-top,k)}],{duration:400,fill:'forwards'});
    rest(home,.93);
    o.t=setTimeout(settled,420);
  }

  var view=body.dataset.view;
  new MutationObserver(function(){
    var v=body.dataset.view;
    if(v===view)return;
    view=v;html.classList.remove('ap-intro');
    if(v==='home'){
      html.classList.remove(ZOOM);src=null;
      if(out){html.classList.add(BACK);requestAnimationFrame(function(){if(out&&body.dataset.view==='home')leave();else settled();});}
      return;
    }
    html.classList.remove(BACK);
    var s=use(1500);
    if(!s||off()){html.classList.remove(ZOOM);return;}
    requestAnimationFrame(function(){
      if(body.dataset.view!==v||!enter(document.getElementById(v),s))html.classList.remove(ZOOM);
    });
  }).observe(body,{attributes:true,attributeFilter:['data-view']});

  var stage=document.getElementById('stage'),way='';
  if(stage){
    document.addEventListener('click',function(e){
      var c=e.target&&e.target.closest?e.target.closest('#next,#prev,#goForm,#stage .edit'):null;
      if(c)way=c.id==='next'?'next':c.id==='goForm'?'':'prev';
    },true);
    new MutationObserver(function(){
      if(way)stage.dataset.way=way;else delete stage.dataset.way;
    }).observe(stage,{childList:true});
  }

  var RISE=[{opacity:0,transform:'translateY(34px) scale(.94)'},{opacity:1,transform:'none'}],TIME=720,seen={};
  function rise(el,wait,from){
    var a=el.animate(RISE,{duration:TIME,easing:SPRING,delay:wait,fill:'backwards'});
    if(from)a.currentTime=from;
  }
  var io='IntersectionObserver' in window?new IntersectionObserver(function(list){
    var n=0;
    list.forEach(function(e){
      var t=e.target;
      if(!e.isIntersecting)return;
      io.unobserve(t);
      if(!t.classList.contains('ap-rv'))return;
      t.classList.remove('ap-rv');
      var wait=Math.min(n++,8)*55;
      if(t.dataset.pid)seen[t.dataset.pid]={t:performance.now(),d:wait};
      rise(t,wait);
    });
  },{threshold:.06}):null;
  function reveal(el){
    if(!io||off()||el.nodeType!==1)return;
    var s=el.dataset.pid&&seen[el.dataset.pid];
    if(s){
      var past=performance.now()-s.t;
      if(past<TIME+s.d)rise(el,s.d,past);
      return;
    }
    el.classList.add('ap-rv');io.observe(el);
  }
  function drop(el){if(io&&el.nodeType===1){io.unobserve(el);el.classList.remove('ap-rv');}}
  function each(nodes,fn){Array.prototype.forEach.call(nodes,fn);}

  var hall=document.getElementById('hallList');
  if(hall)new MutationObserver(function(list){
    list.forEach(function(m){each(m.removedNodes,drop);});
    each(hall.children,function(n){if(n.tagName==='IMG'&&!n.classList.contains('ap-rv')&&!n.getAnimations().length)reveal(n);});
  }).observe(hall,{childList:true});

  var faq=document.getElementById('faqView');
  if(faq){
    var grid=document.getElementById('fqGrid'),detail=document.getElementById('fqDetail'),from='';
    var cards=function(){each(grid.children,function(n){if(n.dataset.pid)reveal(n);});};
    overlay(faq,function(open){if(open)cards();else{seen={};each(grid.children,drop);}});
    new MutationObserver(function(list){list.forEach(function(m){each(m.addedNodes,function(n){if(n.nodeType===1&&n.dataset.pid)reveal(n);});});}).observe(grid,{childList:true});
    var hid=detail.hidden;
    new MutationObserver(function(){
      if(detail.hidden===hid)return;
      hid=detail.hidden;
      if(!hid){
        var s=use(800);from=s?s.pid:'';
        if(!s||!s.pid||off())return;
        zoom(detail,s);
        return;
      }
      if(!from||off()||!faq.classList.contains('open'))return;
      var pid=from;from='';
      var card=null;
      each(grid.children,function(n){if(n.dataset.pid===pid)card=n;});
      kill(grid);
      rest(grid,.95);
      var r=card&&card.getBoundingClientRect();
      if(!r||!r.width||r.bottom<0||r.top>innerHeight)return;
      tuck(detail,card,r);
    }).observe(detail,{attributes:true,attributeFilter:['hidden']});
  }
  overlay(document.getElementById('mgrPlayer'));
  var clan=document.getElementById('clanAdmin');
  if(clan)overlay(clan);
  else{
    var wait=new MutationObserver(function(){
      var c=document.getElementById('clanAdmin');
      if(c){wait.disconnect();overlay(c);if(c.classList.contains('open'))grow(c);}
    });
    wait.observe(body,{childList:true});
  }
})();
