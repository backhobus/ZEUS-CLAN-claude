(function(){
  if(window.parent===window)return;
  var me=document.currentScript;
  var hide=me&&me.getAttribute('data-hide');
  if(hide){var st=document.createElement('style');st.textContent=hide+'{display:none!important}';document.head.appendChild(st);}

  try{
    var realDpr=window.devicePixelRatio||1;
    var mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&matchMedia('(pointer:coarse)').matches);
    var weak=(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||(navigator.deviceMemory&&navigator.deviceMemory<=4);
    var BUDGET=(mobile?7e5:1.5e6)*(weak?.7:1),MAXR=mobile?1.5:2,MINR=.75;
    var capDpr=function(){
      var px=Math.max(1,(window.innerWidth||1)*(window.innerHeight||1));
      var r=Math.sqrt(BUDGET/px);
      return Math.round(Math.max(MINR,Math.min(realDpr,MAXR,r))*100)/100;
    };
    Object.defineProperty(window,'devicePixelRatio',{configurable:true,get:capDpr});
  }catch(e){}

  var perf=window.performance,pNow=perf.now.bind(perf),rRAF=window.requestAnimationFrame.bind(window);
  var playing=false,frozenAt=pNow(),offset=0;
  function vnow(){return (frozenAt===null?pNow():frozenAt)-offset;}
  try{perf.now=vnow;}catch(e){}

  var WARM_TICK=250,warm=true,drew=false,drawnTicks=0,restoreDraw=[];
  ['WebGLRenderingContext','WebGL2RenderingContext'].forEach(function(n){
    var C=window[n];if(!C)return;
    ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements'].forEach(function(m){
      var o=C.prototype[m];if(typeof o!=='function')return;
      C.prototype[m]=function(){drew=true;return o.apply(this,arguments);};
      restoreDraw.push(function(){C.prototype[m]=o;});
    });
  });
  function finishWarm(){
    if(!warm)return;
    warm=false;
    restoreDraw.forEach(function(f){f();});restoreDraw=[];
    try{window.parent.postMessage({zeusEvt:'warm'},location.origin);}catch(e){}
  }
  setTimeout(finishWarm,20000);

  var q=new Map(),seq=0,scheduled=false;
  window.requestAnimationFrame=function(cb){var id=++seq;q.set(id,cb);schedule();return id;};
  window.cancelAnimationFrame=function(id){q.delete(id);};
  function flush(){
    scheduled=false;
    if(!q.size)return;
    var cbs=Array.from(q.values()),t=vnow();q.clear();
    for(var i=0;i<cbs.length;i++){try{cbs[i](t);}catch(e){console.error(e);}}
    if(warm&&drew){drew=false;if(++drawnTicks>=2)finishWarm();}
    if(!playing&&q.size)schedule();
  }
  function schedule(){
    if(scheduled||!q.size)return;
    if(playing){scheduled=true;rRAF(flush);}
    else if(warm){scheduled=true;setTimeout(flush,WARM_TICK);}
  }

  function play(){
    if(playing)return;
    if(frozenAt!==null){offset+=pNow()-frozenAt;frozenAt=null;}
    playing=true;schedule();
  }
  function pause(){
    if(!playing)return;
    frozenAt=pNow();playing=false;finishWarm();
  }
  function replay(){
    try{
      if(typeof window.__zr==='function')window.__zr();
      else if(window.__test&&typeof window.__test.restart==='function')window.__test.restart();
    }catch(e){console.error(e);}
    play();
  }

  window.addEventListener('message',function(e){
    if(e.origin!==location.origin||e.source!==window.parent||!e.data||typeof e.data.zeus!=='string')return;
    var c=e.data.zeus;
    if(c==='play')play();else if(c==='pause')pause();else if(c==='replay')replay();
  });
})();
