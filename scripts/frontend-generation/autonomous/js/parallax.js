(() => {
  const background=document.querySelector(".workspace-background");
  const media=matchMedia("(prefers-reduced-motion: reduce), (hover: none), (pointer: coarse)");
  const layers=[...background.querySelectorAll(".aj-layer")];
  let frame=0, targetX=0,targetY=0,x=0,y=0;
  function draw() {
    frame=0;
    x+=(targetX-x)*.14;
    y+=(targetY-y)*.14;
    const moving=Math.abs(targetX-x)+Math.abs(targetY-y)>.003;
    if(!moving){x=targetX;y=targetY;}
    for(const node of layers){
      const depth=Number(node.dataset.depth);
      node.setAttribute("transform",`translate(${(-x*depth).toFixed(2)} ${(-y*depth).toFixed(2)})`);
    }
    if(moving) frame=requestAnimationFrame(draw);
  }
  function move(nx,ny) {
    if(media.matches)return;
    targetX=nx;
    targetY=ny;
    if(!frame)frame=requestAnimationFrame(draw);
  }
  window.addEventListener("pointermove",event=>{
    if(event.pointerType==="mouse")move(2*event.clientX/innerWidth-1,2*event.clientY/innerHeight-1);
  },{passive:true});
  document.documentElement.addEventListener("pointerleave",()=>move(0,0));
  window.addEventListener("blur",()=>move(0,0));
  function stop(){
    cancelAnimationFrame(frame);
    frame=0;
    targetX=targetY=x=y=0;
    for(const node of layers)node.removeAttribute("transform");
  }
  media.addEventListener("change",stop);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
})();
