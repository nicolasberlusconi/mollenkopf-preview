/* A responsive supply-chain field: routes, transfer hubs and coordinated flows.
   Decorative only. No dependencies, pointer interception or continuous idle loop. */
(() => {
  const hero = document.querySelector('.editorial-hero');
  const canvas = hero?.querySelector('.hero-flow-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', {alpha:true});
  if (!ctx) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let width=0, height=0, frame=0, last=0, lastInput=-10000, inView=true;
  let target={x:.54,y:.6}, cursor={x:.54,y:.6}, intensity=0;
  let routePoints=[], routeLevels=[];
  const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
  const canAnimate=()=>!reduce.matches && fine.matches && inView && !document.hidden;
  const distance=(x,y)=>Math.hypot(x-cursor.x*width,y-cursor.y*height);

  function prepareRoutes() {
    // Branching, parallel operations converge at a shared transfer corridor.
    routePoints=Array.from({length:11},(_,lane)=>Array.from({length:81},(_,i)=>{
      const t=i/80, x=-100+t*(width+200);
      const spread=(lane-5)*(width<600?28:34);
      const convergence=1-.52*Math.exp(-Math.pow((t-.59)*3.1,2));
      const y=height*(.94-.78*t)+spread*convergence+Math.sin(t*Math.PI*2+lane*.32)*18;
      return {x,y,t};
    }));
    routeLevels=routePoints.map(()=>0);
  }

  function displaced(p,lane,energy) {
    const dx=p.x-cursor.x*width,dy=p.y-cursor.y*height;
    const reach=Math.max(210,width*.22);
    const influence=Math.exp(-(dx*dx+dy*dy)/(reach*reach));
    // Each route gently aligns around the pointer rather than repelling as particles.
    return {x:p.x+Math.sin(p.t*Math.PI)*influence*energy*9,
      y:p.y+(cursor.y*height-p.y)*influence*energy*.12+Math.sin(p.t*Math.PI*2+lane*.4)*influence*energy*9};
  }

  function line(points,start=0,end=points.length-1) {
    ctx.beginPath(); ctx.moveTo(points[start].x,points[start].y);
    for(let j=start+1;j<=end;j++) ctx.lineTo(points[j].x,points[j].y);
  }

  function draw(now=0) {
    ctx.clearRect(0,0,width,height);
    const reach=Math.max(210,width*.23);
    if(intensity>.015) {
      const glow=ctx.createRadialGradient(cursor.x*width,cursor.y*height,0,cursor.x*width,cursor.y*height,reach*1.5);
      glow.addColorStop(0,`rgba(66,153,180,${.105*intensity})`);
      glow.addColorStop(1,'rgba(66,153,180,0)');
      ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    }
    // Sparse drafting marks establish a technical depth plane.
    ctx.fillStyle='rgba(140,189,205,.13)';
    for(let x=28;x<width;x+=52) for(let y=30;y<height;y+=52) {
      if(y>height*(.75-.5*x/width)) ctx.fillRect(x,y,1,1);
    }
    routePoints.forEach((route,lane)=>{
      const points=route.map(p=>displaced(p,lane,intensity));
      const nearest=Math.min(...points.map(p=>distance(p.x,p.y)));
      const proximity=Math.exp(-nearest*nearest/(reach*.56)**2)*intensity;
      routeLevels[lane]=proximity;
      line(points);ctx.strokeStyle=`rgba(123,181,204,${.12+proximity*.29})`;
      ctx.lineWidth=.7+proximity*.55;ctx.stroke();
      if(proximity>.02) {
        // Short travelling segments read as coordinated transfers, not floating dots.
        const phase=(now*.000115+lane*.137)%1;
        const head=Math.floor(phase*(points.length-1));
        const tail=Math.max(0,head-10);
        if(head>tail) {
          const pulse=ctx.createLinearGradient(points[tail].x,points[tail].y,points[head].x+.01,points[head].y);
          pulse.addColorStop(0,'rgba(109,201,225,0)');
          pulse.addColorStop(.75,`rgba(123,211,235,${proximity*.65})`);
          pulse.addColorStop(1,`rgba(219,247,248,${proximity*.94})`);
          line(points,tail,head);ctx.strokeStyle=pulse;ctx.lineWidth=1.5;
          ctx.shadowColor='#8acfe3';ctx.shadowBlur=9*proximity;ctx.stroke();ctx.shadowBlur=0;
        }
      }
      if(lane%2===0) [18,39,60].forEach((index,j)=>{
        const p=points[index];
        const activation=Math.exp(-(distance(p.x,p.y)**2)/(reach*.7)**2)*intensity;
        const r=2+activation*1.8;
        ctx.fillStyle='#0c202b';ctx.strokeStyle=`rgba(155,206,220,${.24+activation*.65})`;ctx.lineWidth=.8;
        ctx.beginPath();ctx.arc(p.x,p.y,r+3.5,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.fillStyle=`rgba(185,224,233,${.3+activation*.7})`;
        ctx.beginPath();ctx.arc(p.x,p.y,1.2+activation*.7,0,Math.PI*2);ctx.fill();
        if(activation>.45 && j===1) {
          ctx.strokeStyle=`rgba(125,207,230,${activation*.22})`;
          ctx.beginPath();ctx.arc(p.x,p.y,r+10,0,Math.PI*2);ctx.stroke();
        }
      });
    });
  }

  function tick(now) {
    frame=0;
    if(!canAnimate()) {intensity=0;draw();return;}
    const dt=Math.min((now-(last||now))/1000,.05);last=now;
    const follow=1-Math.exp(-dt*7);
    cursor.x+=(target.x-cursor.x)*follow;cursor.y+=(target.y-cursor.y)*follow;
    const wanted=clamp(1-(now-lastInput-1000)/2400,0,1);
    intensity+=(wanted-intensity)*(1-Math.exp(-dt*4.5));
    draw(now);
    if(wanted>.001||intensity>.003) frame=requestAnimationFrame(tick);
    else {intensity=0;draw();}
  }
  function wake() {
    if(canAnimate()&&!frame){last=performance.now()-16;frame=requestAnimationFrame(tick);}
  }
  function reset() {
    cancelAnimationFrame(frame);frame=0;intensity=0;draw();
  }
  function resize() {
    const bounds=hero.getBoundingClientRect();width=bounds.width;height=bounds.height;
    const dpr=Math.min(devicePixelRatio||1,1.75);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);prepareRoutes();draw();
  }
  hero.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||!canAnimate()) return;
    const bounds=hero.getBoundingClientRect();
    target={x:clamp((event.clientX-bounds.left)/width,0,1),y:clamp((event.clientY-bounds.top)/height,0,1)};
    lastInput=performance.now();wake();
  },{passive:true});
  hero.addEventListener('pointerleave',()=>{lastInput=performance.now()-3000;wake();},{passive:true});
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
  else window.addEventListener('resize',resize,{passive:true});
  if('IntersectionObserver' in window) new IntersectionObserver(entries=>{
    inView=entries[0].isIntersecting;if(!inView) reset();
  }).observe(hero);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) reset();});
  reduce.addEventListener('change',reset);fine.addEventListener('change',reset);
  resize();hero.classList.add('has-flow-field');
})();
