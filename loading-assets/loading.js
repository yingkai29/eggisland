(()=>{
  const overlay=document.getElementById('islandLoad');
  const stars=document.getElementById('islandLoadStars');
  const status=document.getElementById('islandLoadStatus');
  const progress=document.getElementById('islandLoadProgress');
  const number=document.getElementById('islandLoadNumber');
  let shown=0;
  function showProgress(value,stage){
    const percent=Math.max(shown,Math.min(100,Math.floor(value)));
    if(percent!==shown){
      shown=percent;
      number.textContent=percent+'%';
      progress.style.setProperty('--island-load-percent',String(percent/100));
      progress.setAttribute('aria-valuenow',String(percent));
    }
    if(stage&&status.textContent!==stage)status.textContent=stage;
  }
  const retry=document.getElementById('islandLoadRetry');
  const replay=document.getElementById('islandLoadReplay');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const ctx=stars.getContext('2d',{alpha:true});
  const TAU=Math.PI*2;
  const frame=document.getElementById('islandPage');
  const mainPage=new URL('./index.html?loader=off',location.href);
  const embedded=window.parent!==window&&new URLSearchParams(location.search).has('overlay');
  const peer=()=>embedded?window.parent:frame.contentWindow;
  const channel='egg-island:loading';
  const stallLimit=90000;
  let stallTimer=0, home=true;
  let W=1,H=1,scale=1,raf=0,openedAt=0,startedAt=performance.now(),timer=0;
  let ready=false,failed=false,replaying=false,previousFocus=null;
  let pointer={x:0,y:0,tx:0,ty:0};
  const bits=[];
  const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
  const trails=[
    {radius:1,flat:1,angle:-.105,start:2.4,speed:.66,color:'216,216,216'},
    {radius:.84,flat:.73,angle:-.17,start:-.82,speed:-.91,color:'244,244,244'}
  ];
  function resize(){
    W=overlay.clientWidth||innerWidth;H=overlay.clientHeight||innerHeight;
    scale=Math.min(1.6,devicePixelRatio||1,Math.sqrt(1000000/(W*H)));
    stars.width=Math.ceil(W*scale);stars.height=Math.ceil(H*scale);
    if(ctx)ctx.setTransform(scale,0,0,scale,0,0);
  }
  function setFrameInteractive(enabled){
    frame.inert=!enabled;
    frame.tabIndex=enabled?0:-1;
    if(enabled)frame.removeAttribute('aria-hidden');
    else frame.setAttribute('aria-hidden','true');
  }
  function showReplay(){
    replay.hidden=!ready||!home||!overlay.hidden;
  }
  function makeSpark(x,y,dx,dy,size,alpha){
    ctx.fillStyle='rgba(233,233,233,'+alpha+')';
    ctx.fillRect(x,y,size,size);
    if(size>1.3&&alpha>.30){
      ctx.strokeStyle='rgba(248,248,248,'+alpha*.57+')';ctx.lineWidth=.6;
      ctx.beginPath();ctx.moveTo(x-dx,y-dy);ctx.lineTo(x+dx,y+dy);
      ctx.moveTo(x+dy*.6,y-dx*.6);ctx.lineTo(x-dy*.6,y+dx*.6);ctx.stroke();
    }
  }
  function paint(now){
    raf=0;
    if(!ctx||overlay.hidden||reduce.matches||document.hidden)return;
    const t=(now-startedAt)/1000,opening=openedAt?smooth((now-openedAt)/850):0;
    const artScale=Math.max(W/1672,H/941);
    const cx=W*.5+pointer.x*7,cy=H*.5-105*artScale+pointer.y*5;
    const rx=Math.min(330*artScale,W*.465),ry=Math.min(84*artScale,W*.21);
    pointer.x+=(pointer.tx-pointer.x)*.075;pointer.y+=(pointer.ty-pointer.y)*.075;
    ctx.clearRect(0,0,W,H);
    for(const {radius,flat,angle,start,speed,color} of trails){
      const theta=start+t*speed+opening*1.1*(speed>0?1:-1);
      const spread=1+opening*1.08,sin=Math.sin(angle),cos=Math.cos(angle);
      const horizontal=rx*radius*spread,vertical=ry*flat*(1+opening*.45);
      const position=a=>{
        const x=Math.cos(a)*horizontal,y=Math.sin(a)*vertical;
        return [cx+x*cos-y*sin,cy+x*sin+y*cos];
      };
      for(let j=40;j>=0;j--){
        const f=j/40,a=theta-f*1.2*Math.sign(speed);
        const [x,y]=position(a);
        const alpha=(1-f)**2*(1-opening*.75);
        const back=Math.sin(a)<-.28 && Math.abs(x-cx)<horizontal*.38?.12:1;
        ctx.fillStyle='rgba('+color+','+alpha*back*.56+')';
        ctx.beginPath();ctx.arc(x,y,(.55+(1-f)*1.0)*Math.min(1.4,W/480+.24),0,TAU);ctx.fill();
        if(j%3===0){
          const scatter=Math.sin(j*78.23+t*.82);
          makeSpark(x+scatter*(3+f*10),y+Math.cos(j*47.7)*(2+f*8),1,1,.65,alpha*back*.49);
        }
      }
      const [x,y]=position(theta);
      makeSpark(x,y,4.7,1.3,1.6,(1-opening*.55)*.83);
      const halo=ctx.createRadialGradient(x,y,0,x,y,10);
      halo.addColorStop(0,'rgba('+color+','+(.32*(1-opening*.65))+')');
      halo.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=halo;ctx.fillRect(x-10,y-10,20,20);
    }
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i],age=(now-b.at)/1000,q=age/b.life;
      if(q>1){bits.splice(i,1);continue;}
      const drift=age*(1-age*.30);
      makeSpark(b.x+b.dx*drift,b.y+b.dy*drift+age*age*10,3.8,0,b.size,(1-q)**2*.81);
    }
    raf=requestAnimationFrame(paint);
  }
  function startPainting(){
    if(!raf&&ctx&&!overlay.hidden&&!document.hidden&&!reduce.matches)raf=requestAnimationFrame(paint);
  }
  function finish(){
    clearTimeout(timer);
    if(raf)cancelAnimationFrame(raf);
    raf=0;openedAt=0;overlay.hidden=true;
    overlay.setAttribute('aria-busy','false');
    if(embedded){
      peer().postMessage({channel,type:'dismiss'},location.origin);
      return;
    }
    setFrameInteractive(true);
    showReplay();
    if(!replay.hidden&&replaying&&previousFocus===replay)replay.focus({preventScroll:true});
    document.title='重返蛋岛';
    replaying=false;previousFocus=null;
  }
  function open(){
    if(failed||openedAt||overlay.hidden)return;
    overlay.setAttribute('aria-busy','false');
    status.textContent='蛋岛已点亮';
    overlay.dataset.phase='opening';openedAt=performance.now();
    timer=setTimeout(finish,reduce.matches?180:890);
  }
  function schedule(hold){
    clearTimeout(timer);
    const delay=reduce.matches?0:Math.max(0,startedAt+hold-performance.now());
    timer=setTimeout(open,delay);
  }
  function replayIntro(){
    if(!ready||!overlay.hidden)return;
    previousFocus=document.activeElement;replaying=true;
    overlay.hidden=false;replay.hidden=true;overlay.setAttribute('aria-busy','false');
    overlay.dataset.phase='waiting';status.textContent='重温点亮蛋岛';
    startedAt=performance.now();bits.length=0;setFrameInteractive(false);resize();startPainting();schedule(2450);
  }
  let lastPointer=null;
  function emitMotes(x,y,count,reach,now){
    for(let i=0;i<count;i++){
      const a=i/count*TAU+Math.random()*.16,s=reach*(.30+Math.random()*.70);
      bits.push({x,y,dx:Math.cos(a)*s,dy:Math.sin(a)*s,
        at:now,size:.75+Math.random()*1.25,life:.36+Math.random()*.6});
    }
    if(bits.length>66)bits.splice(0,bits.length-66);
  }
  overlay.addEventListener('pointermove',ev=>{
    const {clientX:x,clientY:y}=ev;
    pointer.tx=x/W*2-1;pointer.ty=y/H*2-1;
    const now=performance.now();
    if(!lastPointer||now-lastPointer.at>57&&Math.hypot(x-lastPointer.x,y-lastPointer.y)>13){
      if(lastPointer&&!failed&&!openedAt&&!reduce.matches)emitMotes(x,y,2,27,now);
      lastPointer={x,y,at:now};
    }
  });
  overlay.addEventListener('pointerleave',()=>{pointer.tx=pointer.ty=0;lastPointer=null;});
  overlay.addEventListener('pointerdown',ev=>{
    if(!failed&&!openedAt&&!reduce.matches)emitMotes(ev.clientX,ev.clientY,17,105,performance.now());
  });
  replay.addEventListener('click',replayIntro);
  retry.addEventListener('click',()=>{
    if(embedded)peer().postMessage({channel,type:'retry'},location.origin);
    else location.reload();
  });
  window.addEventListener('resize',()=>{if(!overlay.hidden)resize();});
  document.addEventListener('visibilitychange',()=>{
    startPainting();
    watchProgress();
  });

  function showFailure(message){
    failed=true;
    clearTimeout(stallTimer);
    clearTimeout(timer);
    overlay.dataset.phase='error';
    overlay.setAttribute('aria-busy','false');
    status.textContent=message;
    retry.hidden=false;
  }
  function watchProgress(){
    clearTimeout(stallTimer);
    if(!ready&&!failed&&!document.hidden){
      stallTimer=setTimeout(()=>showFailure('主场景响应超时，请重新载入。'),stallLimit);
    }
  }

  window.addEventListener('message',event=>{
    if(event.source!==peer()||event.origin!==mainPage.origin)return;
    const message=event.data;
    if(message?.channel!==channel||failed)return;

    if(message.type==='view'&&typeof message.home==='boolean'){
      home=message.home;
      showReplay();
    }
    if(ready)return;

    if(message.type==='progress'&&Number.isFinite(message.value)&&typeof message.stage==='string'){
      showProgress(Math.min(99,message.value),message.stage);
      watchProgress();
    }else if(message.type==='failed'){
      showFailure('场馆加载失败，请重新载入。');
    }else if(message.type==='ready'){
      ready=true;
      clearTimeout(stallTimer);
      showProgress(100,'蛋岛已点亮');
      schedule(2100);
    }
  });

  resize();
  startPainting();
  if(location.protocol==='file:'){
    showFailure('请通过本地静态服务器或 GitHub Pages 打开此页。');
    retry.hidden=true;
    return;
  }
  watchProgress();
  if(embedded){
    frame.hidden=true;
    peer().postMessage({channel,type:'mounted'},location.origin);
  }else{
    frame.src=mainPage.href;
  }
})();
