import {readFileSync} from 'node:fs';

function demoInit(){
    const demo=blankDocument(),root=demo.nodeList[0],base=structuredClone(root);
    root.text="My Mind";
    const branches=[["Work","Deep focus","Mentoring"],["Home","Family","Routines"],["Play","Guitar","Hiking"],["Money","Savings","Investing"]];
    function add(parent,text,x,y){
      const id=String(++demo.nextId),side=x>0?"right":"left";
      const n={...structuredClone(base),text,id,isRoot:false,manual:true,x,y,parentId:parent.id,addSide:side};
      demo.nodeList.push(n);
      parent.children.push(id);parent.sides[side].children.push(id);
      demo.edgeList.push({parent:parent.id,child:id,side,line:{}});
      return n;
    }
    branches.forEach(([title,a,b],i)=>{
      const s=[-1,1,1,-1][i],v=i<2?-1:1;
      const child=add(root,title,s*191,v*98);
      add(child,a,s*357,v*150);
      add(child,b,s*357,v*46);
    });
    setEditMode(false);
    function fit(){
      const boxes=[...nodes.values()].filter(visible).map(n=>({...measure(n),...projected(n)}));
      const width=Math.max(...boxes.map(n=>Math.abs(n.x)+n.w/2))+23;
      const height=Math.max(...boxes.map(n=>Math.abs(n.y)+n.h/2))+31;
      scale=Math.min(innerWidth/(2*width),innerHeight/(2*height));panX=panY=0;applyTransform();
    }
    const offsets=new Map();
    let drag=null,moved=false;
    window.addEventListener("pointerdown",e=>{
      if(!e.isPrimary || e.button!==0)return;
      takeOver();
      moved=false;
      const n=[...nodes.values()].find(n=>n.el.contains(e.target));
      if(!n || n.isRoot)return;
      n.el.setPointerCapture(e.pointerId);
      n.el.style.cursor="grabbing";
      const group=Array.from(subtreeIds(n.id),id=>({node:nodes.get(id),x:0,y:0,...offsets.get(id)}));
      drag={id:e.pointerId,el:n.el,x:e.clientX,y:e.clientY,group};
    },true);
    window.addEventListener("pointermove",e=>{
      if(!drag || e.pointerId!==drag.id)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!moved && Math.hypot(dx,dy)<4)return;
      moved=true;
      const limit=(d,axis,max)=>clamp(d/scale,Math.max(...drag.group.map(p=>-max-p[axis])),Math.min(...drag.group.map(p=>max-p[axis])));
      const x=limit(dx,"x",22),y=limit(dy,"y",28);
      for(const p of drag.group){
        const n=p.node,old=offsets.get(n.id);
        n.x+=p.x+x-(old?.x||0);
        n.y+=p.y+y-(old?.y||0);
        offsets.set(n.id,{x:p.x+x,y:p.y+y});
        render(n);
      }
      redraw();
    },true);
    for(const type of ["pointerup","pointercancel","lostpointercapture"]){
      window.addEventListener(type,e=>{
        if(drag?.id!==e.pointerId)return;
        drag.el.style.cursor="grab";
        drag=null;
      },true);
    }
    window.addEventListener("click",e=>{
      if(moved && e.detail){e.stopImmediatePropagation();e.preventDefault()}
    },true);
    function showDemo(key,keepFolds=false){
      drag=null;
      const slim=innerWidth/innerHeight<1.3;
      branches.forEach((_,i)=>{
        const s=[-1,1,1,-1][i],v=i<2?-1:1;
        const coords=slim ? [[134,115],[215,229],[71,229]] : [[191,98],[357,150],[357,46]];
        coords.forEach(([x,y],j)=>Object.assign(demo.nodeList[1+3*i+j],{x:s*x,y:v*y}));
      });
      for(const n of demo.nodeList)n.collapsed=keepFolds && !!nodes.get(n.id)?.collapsed;
      demo.theme=key;
      if(key==="subway") demo.background="#000000";else delete demo.background;
      validateDocument(demo);
      installDocument(demo);
      for(const n of nodes.values()){
        if(n.isRoot)continue;
        n.el.style.cursor="grab";
        n.el.style.touchAction="none";
        if(!n.children.length)continue;
        n.el.setAttribute("role","button");n.el.tabIndex=0;
        n.el.setAttribute("aria-expanded",String(!n.collapsed));
        const fold=()=>{toggleCollapse(n.id);n.el.setAttribute("aria-expanded",String(!n.collapsed))};
        n.el.onclick=fold;
        n.el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();fold()}};
      }
      fit();
      for(const [id,{x,y}] of offsets){
        const n=nodes.get(id);
        n.x+=x;n.y+=y;render(n);
      }
      redraw();
    }
    for(const type of ["pointerdown","pointerup","pointermove","dblclick","contextmenu","wheel"]){
      window.addEventListener(type,e=>{e.stopImmediatePropagation();if(type==="contextmenu") e.preventDefault()},true);
    }
    // The sandbox owns playback. Cancelling reveals the full existing DOM,
    // so even a pointerdown halfway through a stroke can start a real drag.
    const styles=["atoms","subway","cartoon"];
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let playing=false;
    const effects=new Set();
    function cancelScene(){
      for(const effect of effects)effect.cancel();
      effects.clear();
    }
    function takeOver(){
      if(!playing)return;
      playing=false;
      cancelScene();
      parent.postMessage("map-manual","*");
    }
    function animate(el,frames,delay,duration,easing="ease-out",fill="backwards"){
      const effect=el.animate(frames,{delay,duration,easing,fill});
      effects.add(effect);
      if(document.hidden)effect.pause();
      return effect;
    }
    function build(key){
      cancelScene();
      showDemo(key);
      parent.postMessage(key,"*");
      animate(viewport,{opacity:[0,1]},0,560,"ease-in-out");
      animate(nodes.get(root.id).el,{opacity:[0,1],scale:[.86,1]},80,540);
      // Grow one main idea, then its two details, clockwise from Work.
      for(const [i,entry] of demo.nodeList.slice(1).entries()){
        const n=nodes.get(entry.id);
        const start=510+Math.floor(i/3)*1520+[0,555,935][i%3];
        const line=document.getElementById("edge-"+n.id);
        const duration=i%3===0 ? 460 : 370;
        if(line){
          const length=(line.getTotalLength()+2)+"px";
          animate(line,{strokeDasharray:["0px "+length,length+" "+length],opacity:[0,1,1]},start,duration,"ease-in-out");
          const dot=line.previousElementSibling;
          if(dot?.classList.contains("glowDot"))animate(dot,{opacity:[0,1]},start+duration*.6,190);
        }
        animate(n.el,{opacity:[0,1]},start+duration*.64,350);
      }
      const fade=animate(viewport,{opacity:[1,0]},9100,650,"ease-in-out","forwards");
      fade.onfinish=()=>{
        if(playing && effects.has(fade))build(styles[(styles.indexOf(key)+1)%styles.length]);
      };
    }
    document.addEventListener("visibilitychange",()=>{
      for(const effect of effects){
        if(effect.playState==="finished")continue;
        if(document.hidden)effect.pause();else effect.play();
      }
    });
    reduced.addEventListener("change",()=>{if(reduced.matches)takeOver()});
    window.addEventListener("focusin",takeOver,true);
    window.addEventListener("message",e=>{
      if(e.source!==parent)return;
      if(styles.includes(e.data)){
        takeOver();
        showDemo(e.data);
      }else if(e.data==="map-pause")takeOver();
      else if(e.data==="map-play" && !playing){
        playing=true;
        build(demo.theme);
      }
    });
    let resizeFrame;
    window.addEventListener("resize",()=>{
      cancelAnimationFrame(resizeFrame);
      resizeFrame=requestAnimationFrame(()=>{
        if(playing)build(demo.theme);
        else showDemo(demo.theme,true);
      });
    });
    document.documentElement.style.backgroundColor=document.body.style.backgroundColor="#000";
    playing=!reduced.matches;
    if(playing)build(styles[0]);else showDemo(styles[0]);
}

// Replace the editor startup in memory. No access to account APIs or saved maps.
export const editor=readFileSync('app/index.html','utf8').replaceAll('\r','');
const from=editor.indexOf('  async function init(){');
const to=editor.indexOf('  window.addEventListener("load", async () =>',from);
if(from<0 || to<0) throw Error('Check the editor startup before rebuilding the demo.');
const demo=editor.slice(0,from)+demoInit.toString().replace('function demoInit','function init')+'\n'+editor.slice(to);

export const landing=readFileSync('index.html','utf8').replace('EDITORBASE',Buffer.from(demo.replaceAll(' autofocus>', '>')).toString('base64'));
