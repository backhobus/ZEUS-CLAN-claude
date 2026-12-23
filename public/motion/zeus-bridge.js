(function(){
  if(window.parent===window)return;
  var me=document.currentScript;
  var hide=me&&me.getAttribute('data-hide'),needJob=!!(me&&me.hasAttribute('data-warm'));
  if(hide){var st=document.createElement('style');st.textContent=hide+'{display:none!important}';document.head.appendChild(st);}

  var scale=1,Q=2,store=null;
  try{store=window.sessionStorage;}catch(e){}
  function keep(k,v){try{store.setItem(k,v);}catch(e){}}
  function kept(k){try{return store.getItem(k);}catch(e){return null;}}
  function gpuName(){
    var n=kept('zeusGpu');
    if(n!==null)return n;
    n='';
    try{
      var g=document.createElement('canvas').getContext('webgl'),x=g.getExtension('WEBGL_debug_renderer_info');
      n=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER)||'');
      var l=g.getExtension('WEBGL_lose_context');if(l)l.loseContext();
    }catch(e){}
    keep('zeusGpu',n);
    return n;
  }
  function gpuTier(n){
    if(/swiftshader|llvmpipe|softpipe|basic render|software|gma|mali-(4|t)|mali-g(31|51|52)\b|adreno\D*[345]\d\d|sgx|rogue ge8/i.test(n))return 0;
    if(/intel/i.test(n)&&/hd graphics(?! *(5[1-9]\d|6\d\d)\b)/i.test(n))return 0;
    if(/intel(?!.*\barc\b)|radeon(\(tm\))? *(graphics|vega|r[2-7]|hd|rx vega \d+ graphics)|geforce *(mx|gt |gtx? ?[4-7]\d\d|9\d\dm)|mali|adreno|powervr|videocore/i.test(n))return 1;
    return 2;
  }
  try{
    var realDpr=window.devicePixelRatio||1;
    var mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&matchMedia('(pointer:coarse)').matches);
    var weak=(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||(navigator.deviceMemory&&navigator.deviceMemory<=4);
    Q=gpuTier(gpuName());
    if(mobile||weak)Q=Math.min(Q,1);
    if((navigator.hardwareConcurrency||8)<=2||(navigator.deviceMemory||8)<=2)Q=0;
    if(kept('zeusQ')!==null)Q=Math.min(Q,+kept('zeusQ'));
    var BUDGET=mobile?(Q<1?4.5e5:weak?7.5e5:1.15e6):(Q<1?7.5e5:Q<2||weak?1.6e6:/lucky/.test(location.pathname)?2.35e6:3.1e6),MAXR=2,MINR=.75;
    var capDpr=function(){
      var px=Math.max(1,(window.innerWidth||1)*(window.innerHeight||1));
      var r=Math.max(MINR,Math.min(realDpr,MAXR,Math.sqrt(BUDGET/px)));
      return Math.round(r*Math.sqrt(scale)*100)/100;
    };
    Object.defineProperty(window,'devicePixelRatio',{configurable:true,get:capDpr});
  }catch(e){}

  window.__zq=Q;
  function lower(q){if(q>=Q)return;Q=window.__zq=q;keep('zeusQ',q);}

  var perf=window.performance,pNow=perf.now.bind(perf),rRAF=window.requestAnimationFrame.bind(window);
  var playing=false,frozenAt=pNow(),offset=0;
  function vnow(){return (frozenAt===null?pNow():frozenAt)-offset;}
  try{perf.now=vnow;}catch(e){}

  var WARM_TICK=6,JOB_MAX=9000,job=null,want=false,hold=false,gl=null,warm=true,drew=false,drawnTicks=0,restoreDraw=[];
  ['WebGLRenderingContext','WebGL2RenderingContext'].forEach(function(n){
    var C=window[n];if(!C)return;
    var put=C.prototype.shaderSource;
    C.prototype.shaderSource=function(s,t){return put.call(this,s,t.replace(/\/\/.*/g,''));};
    ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements'].forEach(function(m){
      var o=C.prototype[m];if(typeof o!=='function')return;
      C.prototype[m]=function(){drew=true;gl=this;return o.apply(this,arguments);};
      restoreDraw.push(function(){C.prototype[m]=o;});
    });
  });
  function finishWarm(){
    if(!warm)return;
    warm=false;
    restoreDraw.forEach(function(f){f();});restoreDraw=[];
    try{window.parent.postMessage({zeusEvt:'warm'},location.origin);}catch(e){}
  }
  setTimeout(function(){if(job||!warm)return;finishWarm();if(want&&!playing)start();},20000);

  function pass(){var c=Array.from(q.values()),t=vnow();q.clear();c.forEach(function(f){try{f(t);}catch(e){console.error(e);}});}
  function settle(){
    if(!gl||!gl.READ_FRAMEBUFFER)return;
    var b=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,b);
  }
  window.__zwarm=function(o){
    if(!warm||job)return;
    job=o;job.t=o.from||0;job.n=0;job.used=0;
    document.documentElement.style.visibility='hidden';
    setTimeout(work,0);
  };
  function more(){return job.ts?job.n<job.ts.length:job.t<job.to;}
  function work(){
    if(!job||hold)return;
    if(job.ready&&!job.ready()){setTimeout(work,40);return;}
    var a=pNow();
    try{
      if(!job.on){job.on=true;pass();judge(42);rescale(.06);pass();}
      do{job.t=job.ts?job.ts[job.n++]:job.t+job.dt;job.at(job.t);}while(more()&&pNow()-a<24);
      settle();
    }catch(e){console.error(e);job.t=job.to;job.n=1e9;}
    job.used+=pNow()-a;
    if(more()&&job.used<JOB_MAX){setTimeout(work,0);return;}
    rescale(1);
    try{if(job.end)job.end();}catch(e){console.error(e);}
    rewind();
    pass();pass();
    try{settle();bench();pass();settle();}catch(e){}
    job=null;
    document.documentElement.style.visibility='';
    finishWarm();
    if(want)start();
  }

  var aLast=0,aSum=0,aN=0,aBad=0,aPrev=0,aOld=1,aFix=false,aSkip=0,half=false,ran=0,aLong=0,aHot=0,aEnd=0,told=false,REC=7e5,el=0,STEP=/sapphire/.test(location.pathname)?250:50;
  function slow(){if(told)return;told=true;try{window.parent.postMessage({zeusEvt:'slow'},location.origin);}catch(e){}}
  window.__zel=function(){return el/1000;};
  function time(good){
    var a=pNow(),b=1e9,n=2,i,t,v;
    settle();
    do{
      t=pNow();
      for(i=0;i<n;i++)pass();
      settle();
      v=(pNow()-t)/n;b=Math.min(b,v);
      n=Math.max(1,Math.min(6,Math.round(160/v)));
    }while(b>good&&pNow()-a<1100);
    return b;
  }
  function area(){var r=window.devicePixelRatio;return window.innerWidth*window.innerHeight*r*r;}
  function judge(ms){
    rescale(Math.min(1,REC/area()));
    pass();pass();settle();
    if(time(ms)>ms)slow();
  }
  function rescale(s){scale=s;window.dispatchEvent(new Event('resize'));}
  function clearA(){aSum=aN=aBad=0;}
  function bench(){
    for(var i=0;i<3;i++)pass();
    settle();
    var best=time(21);
    if(best<=21)return;
    judge(32);
    if(best>56)lower(0);else if(best>27)lower(1);
    rescale(Math.max(.24,Math.min(.9,19/best)));
  }
  function adapt(){
    var n=pNow(),d=n-aLast;aLast=n;el+=Math.min(d,STEP);
    if(d>500){if(++aLong<3||d>4000){clearA();return;}}else aLong=0;
    if(aSkip>0){aSkip-=d;return;}
    aSum+=d;aN++;if(d>(half?46:24))aBad++;
    if(aSum<1000)return;
    var avg=aSum/aN,bad=aBad/aN;clearA();
    aEnd=avg>40&&area()<REC*1.1?aEnd+1:0;
    if(aEnd>2)slow();
    if(aPrev){
      if(avg>aPrev*.93){aFix=true;rescale(aOld);aSkip=250;}
      aPrev=0;
      if(!aFix)return;
    }
    if(bad<=.25){aHot=0;return;}
    if(avg<42&&++aHot<2)return;
    aHot=0;
    if(!aFix&&scale>.3){
      aOld=scale;aPrev=avg;aSkip=250;
      rescale(Math.max(Q<2?.28:.27,scale*Math.max(.5,Math.min(.85,17/avg))));
    }else if(Q>0){lower(Q-1);aSkip=250;aFix=false;}
    else if(!half&&avg>21){half=true;aSkip=250;aFix=false;}
  }

  var q=new Map(),seq=0,scheduled=false;
  window.requestAnimationFrame=function(cb){var id=++seq;q.set(id,cb);schedule();return id;};
  window.cancelAnimationFrame=function(id){q.delete(id);};
  function flush(){
    scheduled=false;
    if(!q.size||job)return;
    if(half&&playing){var hn=pNow();if(hn-ran<29){schedule();return;}ran=hn;}
    var cbs=Array.from(q.values()),t=vnow();q.clear();
    if(playing&&!warm)adapt();
    for(var i=0;i<cbs.length;i++){try{cbs[i](t);}catch(e){console.error(e);}}
    if(warm&&drew&&!needJob){drew=false;if(++drawnTicks>=2)finishWarm();}
    if(!playing&&q.size)schedule();
  }
  function schedule(){
    if(scheduled||job||!q.size)return;
    if(playing){scheduled=true;rRAF(flush);}
    else if(warm){scheduled=true;setTimeout(flush,WARM_TICK);}
  }

  function play(){
    want=true;
    if(warm&&needJob){if(hold){hold=false;if(job)work();}return;}
    start();
  }
  function start(){
    if(playing)return;
    if(frozenAt!==null){offset+=pNow()-frozenAt;frozenAt=null;}
    playing=true;aSkip=1100;clearA();schedule();
  }
  function pause(){
    want=false;
    if(warm&&needJob){hold=true;return;}
    if(!playing)return;
    frozenAt=pNow();playing=false;finishWarm();
  }
  function rewind(){
    el=0;
    try{
      if(typeof window.__zr==='function')window.__zr();
      else if(window.__test&&typeof window.__test.restart==='function')window.__test.restart();
    }catch(e){console.error(e);}
  }
  function replay(){
    if(warm&&needJob){play();return;}
    rewind();
    play();
  }

  window.addEventListener('message',function(e){
    if(e.origin!==location.origin||e.source!==window.parent||!e.data||typeof e.data.zeus!=='string')return;
    var c=e.data.zeus;
    if(c==='play')play();else if(c==='pause')pause();else if(c==='replay')replay();
  });
})();
