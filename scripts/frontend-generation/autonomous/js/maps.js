(() => {
  "use strict";
  const W=globalThis.AstraWorld;
  const palette={M:"#c18b68",K:"#e1ad79",G:"#e2d098",F:"#e9e7cb",A:"#a6c7ef",B:"#a5c8ff",O:"#d7e9ff"};
  const nodesByStar = W.stars;
  const {cartography,visuals}=globalThis.AstraMapArt;
  const images=new Map();
  function image(name,wake){
    let entry=images.get(name);
    if(!entry){
      const item=new Image();
      entry={item,waiters:new Set()};
      item.onload=()=>{
        for(const draw of entry.waiters)draw();
        entry.waiters.clear();
      };
      item.onerror=()=>entry.waiters.clear();
      images.set(name,entry);
      item.src="assets/"+name;
    }
    if(!entry.item.complete)entry.waiters.add(wake);
    return entry.item.naturalWidth?entry.item:null;
  }
  function mount(host, options) {
    const canvas=host.querySelector("canvas");
    if(!canvas) return;
    const ctx=canvas.getContext("2d");
    const {demo,select,camera,focus,ship,overlay,selectedSite}=options;
    let preview=null;
    const mode=options.mode??"galaxy";
    const viewport=mode==="system"?{x:0,y:0,zoom:1}:camera;
    let hits=[], start=null, dragging=false;
    function draw() {
      if(!host.isConnected) return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h) return;
      const dpr=Math.min(2,devicePixelRatio||1);
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=w*dpr;canvas.height=h*dpr;}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.fillStyle="#0b111877";ctx.fillRect(0,0,w,h);
      ctx.strokeStyle="#56798f2b";ctx.lineWidth=1;
      ctx.beginPath();
      for(let x=0;x<w;x+=32){ctx.moveTo(x,0);ctx.lineTo(x,h);}
      for(let y=0;y<h;y+=32){ctx.moveTo(0,y);ctx.lineTo(w,y);}
      ctx.stroke();
      hits=[];
      if(mode==="planet"){ surface(w,h);return;}
      if(mode==="system"){ system(w,h);return;}
      const factor=Math.min(w,h)/2200*viewport.zoom;
      if(viewport.center){
        const star=nodesByStar.get(viewport.center);
        viewport.x=-star.x*factor;viewport.y=-star.y*factor;
        delete viewport.center;
      }
      const galaxy=W.galaxyOf(nodesByStar.get(focus));
      const inView=id=>W.galaxyOf(nodesByStar.get(id))===galaxy;
      const p=star=>[w/2+viewport.x+star.x*factor,h/2+viewport.y+star.y*factor];
      const strokePath=(route,color,width)=>{
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
        route.forEach((id,i)=>{
          const [x,y]=p(nodesByStar.get(id));
          if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        });
        ctx.stroke();
      };
      ctx.strokeStyle=viewport.zoom>3?"#416275aa":"#29404eaa";ctx.lineWidth=.65;ctx.beginPath();
      for(const {from,to} of W.data.lanes){
        if(!inView(from)||!inView(to))continue;
        const [x,y]=p(nodesByStar.get(from)),[xx,yy]=p(nodesByStar.get(to));
        if(Math.max(x,xx)<0||Math.max(y,yy)<0||Math.min(x,xx)>w||Math.min(y,yy)>h)continue;
        ctx.moveTo(x,y);ctx.lineTo(xx,yy);
      }
      ctx.stroke();
      for(const s of demo.state.ships){
        if(s.job?.type==="route"&&inView(s.star)) strokePath(s.job.path.slice(s.job.index),s.id===ship.id?"#efad58":"#5aaabe",s.id===ship.id?2.8:1.6);
      }
      if(options.preview?.length>1&&inView(options.preview[0])) {
        ctx.setLineDash([5,4]);strokePath(options.preview,"#e4c491",2);ctx.setLineDash([]);
      }
      const watched=new Set(W.data.ports);
      for(const star of W.data.stars){
        if(W.galaxyOf(star)!==galaxy)continue;
        const [x,y]=p(star);
        if(x<-20||x>w+20||y<-20||y>h+20)continue;
        const known=demo.state.known.has(star.id);
        ctx.globalAlpha=known||watched.has(star.id)?1:.62;
        ctx.fillStyle=overlay==="market"&&watched.has(star.id)?"#dfb57d":palette[star.class]||"#b9c7ce";
        ctx.beginPath();ctx.arc(x,y,known?2.1:viewport.zoom>3?1.6:1,0,Math.PI*2);ctx.fill();
        ctx.globalAlpha=1;
        if(watched.has(star.id)&&overlay==="market"&&star.id!==focus){
          ctx.strokeStyle="#7dd0e1";ctx.lineWidth=1;ctx.strokeRect(x-4,y-4,8,8);
        }
        if(watched.has(star.id)&&(viewport.zoom>2||overlay==="market")&&star.id!==focus){
          ctx.font="10px system-ui";ctx.fillStyle="#afc1cc";ctx.fillText(star.name,x+7,y-7);
        }
        hits.push({x,y,value:star.id});
      }
      const cursor=nodesByStar.get(focus);
      if(cursor){
        const [x,y]=p(cursor);
        cartography.star(ctx,x,y,5,cursor.class,true);
        ctx.strokeStyle="#efad58";ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(x,y,20,0,Math.PI*2);ctx.stroke();
        label(W.starName(cursor.id),x+23,y-13,"#f1bf82");
      }
      const stack=new Map();
      for(const s of fleetOnMap()){
        if(!inView(s.star))continue;
        const idx=stack.get(s.star)??0;
        stack.set(s.star,idx+1);
        const [x0,y0]=p(nodesByStar.get(s.star));
        let x=x0+idx%3*14,y=y0+Math.floor(idx/3)*14+15,angle=-Math.PI/2;
        if(s.job?.type==="route"){
          const [tx,ty]=p(nodesByStar.get(s.job.to));
          const phase=progress(s.job);
          angle=Math.atan2(ty-y0,tx-x0);
          x=x0+(tx-x0)*phase;y=y0+(ty-y0)*phase;
        }
        paintShip(s,x,y,angle);
      }
      ctx.font="11px ui-monospace";ctx.fillStyle="#809ba9";
      ctx.fillText(`${W.data.stars.filter(star=>W.galaxyOf(star)===galaxy).length.toLocaleString("ru")} систем`,12,h-13);
    }

    function progress(job) {
      return Math.max(0,Math.min(1,(demo.state.seconds-job.start)/(job.until-job.start)));
    }

    function fleetOnMap() {
      return [...demo.state.ships.filter(s=>s.id!==ship.id),ship];
    }

    function paintShip(s,x,y,angle) {
      const active=s.id===ship.id,color=active?"#efad58":"#7cd3de";
      if(active){
        ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);
        ctx.fillStyle="#0b1824dd";ctx.fill();
        ctx.strokeStyle="#efad5870";ctx.lineWidth=1;ctx.stroke();
      }
      cartography.ship(ctx,x,y,angle,color,(c,px,py,size,heading,tint)=>{
        visuals.ship(c,px,py,active?size:size*.70,heading,tint);
      });
    }

    function label(text,x,y,color="#d5e4eb") {
      ctx.font="11px system-ui";
      ctx.strokeStyle="#0b1118";ctx.lineWidth=3;
      ctx.strokeText(text,x,y);
      ctx.fillStyle=color;ctx.fillText(text,x,y);
    }

    function system(w,h) {
      const star=W.stars.get(focus), objects=demo.visible(focus).slice().sort((a,b)=>a.orbit-b.orbit);
      const x=w/2,y=h/2,span=Math.min(w,h);
      const maxOrbit=Math.max(1,...objects.map(site=>site.orbit??1));
      const placements=objects.map((site,index)=>{
        const ratio=Math.log1p(2*site.orbit)/Math.log1p(2*maxOrbit);
        const r=span*(.13+.27*ratio),angle=(index+1)*2.399-.65;
        return {site,r,x:x+r*Math.cos(angle),y:y+r*Math.sin(angle)*.8};
      });
      for(const item of placements){
        ctx.lineWidth=1;ctx.strokeStyle="#3955699c";
        ctx.beginPath();ctx.ellipse(x,y,item.r,item.r*.8,0,0,Math.PI*2);ctx.stroke();
      }
      cartography.sun(ctx,x,y,22,star.class);
      label(W.starName(star.id),x+25,y+24,"#f2cf8c");
      for(const item of placements){
        const {site}=item;
        const current=ship.star===focus&&ship.object===site.id,selected=selectedSite===site.id;
        const radius=site.kind==="Газовый гигант"?22:site.planet>=101?18:
          site.kind==="Орбитальная станция"?16:14;
        cartography.object(ctx,item.x,item.y,radius,site,visuals.object);
        if(current||selected){
          ctx.strokeStyle=selected?"#efad58":"#7cd3de";ctx.lineWidth=1.4;
          ctx.beginPath();ctx.arc(item.x,item.y,radius+5,0,Math.PI*2);ctx.stroke();
        }
        if(current||selected||objects.length<=12){
          ctx.font="11px system-ui";
          const width=ctx.measureText(site.name).width;
          label(site.name,Math.max(4,Math.min(w-width-4,item.x-width/2)),Math.min(h-4,item.y+radius+16),selected?"#f1bf82":undefined);
        }
        hits.push({x:item.x,y:item.y,value:site.id,radius:radius+7});
      }
      const entry={x:w*.12,y:h*.83};
      const position=id=>placements.find(item=>item.site.id===id)??entry;
      ctx.strokeStyle="#55839b";ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(entry.x,entry.y,8,0,Math.PI*2);ctx.stroke();
      label("Точка гиперперехода",entry.x+12,entry.y+3,"#9bbdce");

      const dockedShips=new Map();
      for(const s of fleetOnMap()){
        if(s.star!==focus)continue;
        const base=position(s.object),job=s.job;
        const rank=dockedShips.get(base)??0;
        let px=base.x+24+rank%2*15,py=base.y-17-Math.floor(rank/2)*15,angle=0;
        if(job?.type==="move"){
          const target=position(job.target),fraction=progress(job);
          angle=Math.atan2(target.y-base.y,target.x-base.x);
          px=base.x+(target.x-base.x)*fraction;
          py=base.y+(target.y-base.y)*fraction;
          ctx.setLineDash([3,5]);ctx.strokeStyle="#7fdce380";
          ctx.beginPath();ctx.moveTo(base.x,base.y);ctx.lineTo(target.x,target.y);ctx.stroke();
          ctx.setLineDash([]);
        }else if(s.position_mode==="orbit"){
          const phase=demo.state.seconds/16+rank*.8;
          px=base.x+Math.cos(phase)*25;py=base.y+Math.sin(phase)*20;
          angle=Math.atan2(Math.cos(phase)*20,-Math.sin(phase)*25);
          dockedShips.set(base,rank+1);
        }else{
          dockedShips.set(base,rank+1);
        }
        paintShip(s,px,py,angle);
        if(s.id===ship.id){
          ctx.font="11px system-ui";
          const caption=s.name+(job?.type==="route"?" · Гиперпереход":"");
          const width=ctx.measureText(caption).width;
          label(caption,Math.max(4,Math.min(w-width-4,px+13)),Math.max(15,py-13),"#f1bf82");
        }
      }
    }

    function surface(w,h){
      const geo=W.data.surface.geo, cellW=w/geo.grid_w,cellH=h/geo.grid_h;
      for(let iy=0;iy<geo.grid_h;iy++)for(let ix=0;ix<geo.grid_w;ix++){
        const i=iy*geo.grid_w+ix,height=geo.heights[i],isWater=geo.water[i];
        const shift=Math.floor(height/30)%23;
        ctx.fillStyle=isWater?`rgb(${24+shift},${53+shift},${76+shift})`:`rgb(${62+shift},${86+shift},${50+shift})`;
        ctx.fillRect(ix*cellW,iy*cellH,Math.ceil(cellW),Math.ceil(cellH));
      }
      ctx.fillStyle="#3e5147";ctx.fillRect(w*.08,h*.1,w*.84,h*.8);
      const grass=image("grass.png",draw);
      if(grass){
        ctx.globalAlpha=.22;ctx.fillStyle=ctx.createPattern(grass,"repeat");ctx.fillRect(w*.08,h*.1,w*.84,h*.8);ctx.globalAlpha=1;
      }
      ctx.setLineDash([4,5]);ctx.strokeStyle="#91a77b";ctx.strokeRect(w*.08,h*.1,w*.84,h*.8);ctx.setLineDash([]);
      const pad=image("landing_pad.png",draw);
      if(pad)ctx.drawImage(pad,w*.41,h*.36,w*.18,h*.28);
      ctx.fillStyle="#203a34";ctx.fillRect(w*.23,h*.25,w*.12,h*.38);
      label("Каменный уступ",w*.235,h*.24);
      function drawBuilding(o){
        const tile=image(AstraBuildings[o.kind]?.asset??"floor_tile.png",draw);
        if(!tile)return;
        const size=Math.max(20,Math.min(w,h)*.078);
        ctx.save();ctx.translate(o.x*w,o.y*h);ctx.rotate((o.rotation??0)*Math.PI/2);
        ctx.drawImage(tile,-size/2,-size/2,size,size);ctx.restore();
      }
      for(const o of ship.visited.buildings)drawBuilding(o);
      if(preview&&options.buildKind){
        ctx.globalAlpha=.52;drawBuilding({...preview,kind:options.buildKind,rotation:options.rotation});ctx.globalAlpha=1;
      }
      const pilot=image("pilot.png",draw);
      ctx.imageSmoothingEnabled=false;
      if(pilot)ctx.drawImage(pilot,ship.visited.x*w-12,ship.visited.y*h-20,24,28);
      else{ctx.fillStyle="#f0ce92";ctx.fillRect(ship.visited.x*w,ship.visited.y*h,6,6);}
      ctx.imageSmoothingEnabled=true;
    }

    function zoom(mult, x=canvas.clientWidth/2, y=canvas.clientHeight/2) {
      if(mode!=="galaxy")return;
      const before=viewport.zoom;
      viewport.zoom=Math.max(.65,Math.min(26,before*mult));
      const ratio=viewport.zoom/before;
      viewport.x=(viewport.x-(x-canvas.clientWidth/2))*ratio+x-canvas.clientWidth/2;
      viewport.y=(viewport.y-(y-canvas.clientHeight/2))*ratio+y-canvas.clientHeight/2;
      draw();
      options.onCameraChange?.();
    }
    host.querySelector("[data-map-plus]")?.addEventListener("click",()=>zoom(1.4));
    host.querySelector("[data-map-minus]")?.addEventListener("click",()=>zoom(1/1.4));
    host.querySelector("[data-map-reset]")?.addEventListener("click",()=>{Object.assign(viewport,{x:0,y:0,zoom:1});draw();options.onCameraChange?.();});
    host.querySelector("[data-map-center]")?.addEventListener("click",()=>{
      const star=nodesByStar.get(focus);
      viewport.zoom=5;
      const scale=Math.min(canvas.clientWidth,canvas.clientHeight)/2200*viewport.zoom;
      viewport.x=-star.x*scale;viewport.y=-star.y*scale;draw();options.onCameraChange?.();
    });
    canvas.addEventListener("wheel",event=>{
      if(mode!=="galaxy")return;
      event.preventDefault();zoom(event.deltaY>0?.82:1.22,event.offsetX,event.offsetY);
    },{passive:false});
    canvas.onpointerdown=event=>{
      if(event.button!==0)return;
      start={x:event.clientX,y:event.clientY,cx:viewport.x,cy:viewport.y};
      dragging=false;
      canvas.setPointerCapture(event.pointerId);
    };
    canvas.onpointermove=event=>{
      if(mode==="planet"&&options.buildKind){
        preview={x:event.offsetX/canvas.clientWidth,y:event.offsetY/canvas.clientHeight};draw();return;
      }
      if(!start||mode!=="galaxy")return;
      const dx=event.clientX-start.x,dy=event.clientY-start.y;
      if(!dragging&&Math.hypot(dx,dy)<4)return;
      dragging=true;viewport.x=start.cx+dx;viewport.y=start.cy+dy;draw();
    };
    canvas.onpointercancel=()=>{start=null;};
    canvas.onpointerleave=()=>{if(preview){preview=null;draw();}};
    canvas.onpointerup=event=>{
      if(!start)return;
      start=null;
      if(dragging){options.onCameraChange?.();return;}
      const x=event.offsetX,y=event.offsetY;
      if(mode==="planet"){select([x/canvas.clientWidth,y/canvas.clientHeight]);return;}
      const found=hits.reduce((near,item)=>{
        const distance=Math.hypot(x-item.x,y-item.y);
        return distance<near.distance&&distance<(item.radius??14)?{distance,value:item.value}:near;
      },{distance:Infinity});
      if(found.value!=null)select(found.value);
    };
    canvas.addEventListener("keydown",event=>{
      if(mode==="planet"){
        const delta={ArrowLeft:[-.045,0],ArrowRight:[.045,0],ArrowUp:[0,-.045],ArrowDown:[0,.045]}[event.key];
        if(delta){event.preventDefault();options.move?.([ship.visited.x+delta[0],ship.visited.y+delta[1]]);}
        return;
      }
      if(mode!=="galaxy")return;
      const shift={ArrowLeft:[35,0],ArrowRight:[-35,0],ArrowUp:[0,35],ArrowDown:[0,-35]}[event.key];
      if(shift){event.preventDefault();viewport.x+=shift[0];viewport.y+=shift[1];draw();options.onCameraChange?.();}
      if(event.key==="+"||event.key==="="){event.preventDefault();zoom(1.3);}
      if(event.key==="-"){event.preventDefault();zoom(1/1.3);}
    });
    draw();
    return draw;
  }
  globalThis.AstraMaps={ mount };
})();
