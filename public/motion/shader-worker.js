onmessage=function(e){
  fetch('shaders/'+e.data).then(function(r){return r.ok?r.json():null;}).then(function(d){
    var g=d&&new OffscreenCanvas(4,4).getContext('webgl2',{antialias:false}),K=g&&g.getExtension('KHR_parallel_shader_compile');
    if(!K){postMessage(0);return;}
    d.x.forEach(function(n){g.getExtension(n);});
    var made=[],left=[],i=0;
    function shader(type,n){
      var k=type+'_'+n;
      if(made[k])return made[k];
      var src=[],q=d.s[n],s=g.createShader(type);
      for(var j=0;j<q.length;j+=2)for(var a=q[j],b=a+q[j+1];a<b;a++)src.push(d.l[a]);
      g.shaderSource(s,src.join('\n'));g.compileShader(s);
      return made[k]=s;
    }
    function submit(){
      for(var n=0;n<6&&i<d.p.length;n++,i++){
        var q=d.p[i],p=g.createProgram();
        g.attachShader(p,shader(g.VERTEX_SHADER,q[0]));g.attachShader(p,shader(g.FRAGMENT_SHADER,q[1]));
        for(var j=2;j<q.length;j+=2)g.bindAttribLocation(p,q[j],q[j+1]);
        g.linkProgram(p);left.push(p);
      }
      g.flush();
      setTimeout(i<d.p.length?submit:check,0);
    }
    function check(){
      left=left.filter(function(p){return !g.isContextLost()&&!g.getProgramParameter(p,K.COMPLETION_STATUS_KHR);});
      if(left.length)setTimeout(check,30);else postMessage(1);
    }
    submit();
  }).catch(function(){postMessage(0);});
};
