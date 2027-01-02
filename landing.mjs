import {readFileSync} from 'node:fs';

function demoInit(){
    let demo,root;
    const base=blankDocument().nodeList[0];
    const examples={
      atoms:{title:"My Mind",branches:[
        ["Work","Deep focus","Mentoring"],["Home","Family","Routines"],
        ["Play","Hiking","Guitar"],["Money","Savings","Investing"]
      ]},
      subway:{title:"Use cases",branches:[
        [["Idea generation",178,-116]],
        [["Story development",170,94]],
        [["Self-paced learning",-132,121],["Flashcards",-342,185],["Visuals / video",-126,258],["Library / collections",108,254]],
        [["Task management",-194,-90],["Tiered lists / Gantt charts",-402,-189],["Timeline",-351,-31]]
      ]},
      cartoon:{title:"Life stuff",branches:[
        [["Work",205,80],["Projects",378,16],["Priority list",357,137],["Research",243,212]],
        [["Play",-108,181],["Travel planning",-39,282]],
        [["Home",-248,-18],["Kids' routines",-401,-74],["Reno projects",-313,80]],
        [["Money",152,-137],["Invest",323,-168],["Budget",344,-83]]
      ]}
    };
    // Small, locally drawn attachments use the editor's normal image viewer.
    function picture(name,draw){
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=512;
      const ctx=canvas.getContext("2d");
      ctx.scale(5.12,5.12);
      ctx.lineJoin=ctx.lineCap="round";
      function paint(path,fill,width=0,stroke="#112439"){
        const shape=new Path2D(path);
        if(fill){ctx.fillStyle=fill;ctx.fill(shape)}
        if(width){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(shape)}
      }
      draw(paint);
      return {name,width:54,height:54,bare:false,src:parseImage(canvas.toDataURL())};
    }
    const pictures=new Map([
      ["Idea generation",picture("Light bulb",paint=>{
        paint("M39 72C39 56 20 58 20 34a30 30 0 0 1 60 0C80 58 61 56 61 72Z","#ffd437",5);
        paint("M39 81H61M44 91H56M50 68V46L39 35M50 46L61 35",null,5);
        paint("M31 33Q32 21 44 17",null,5,"white");
      })],
      ["Visuals / video",picture("Play video",paint=>{
        paint("M16 18H84Q96 18 96 30V70Q96 82 84 82H16Q4 82 4 70V30Q4 18 16 18Z","#ff5572",5);
        paint("M41 32L70 50L41 68Z","white",4);
      })],
      ["Deep focus",picture("Coral headphones",paint=>{
        const band="M12 61V46a38 38 0 0 1 76 0v15";
        paint(band,null,14);
        paint(band,null,8,"#ff647a");
        paint("M13 41Q17 19 39 11",null,3,"#ffd8ad");
        for(const side of [0,1]){
          const x=side ? 70 : 5;
          paint("M"+(x+12)+" 49h1a12 12 0 0 1 12 12v16a12 12 0 0 1-12 12h-1a12 12 0 0 1-12-12V61a12 12 0 0 1 12-12","#ff6578",4);
          const pad=side ? 64 : 21;
          paint("M"+pad+" 53a7.5 7.5 0 0 1 15 0v32a7.5 7.5 0 0 1-15 0Z","#293d65",4);
          paint("M"+(pad+5)+" 56v19",null,3,"#829aca");
        }
        paint("M45 61v13m6-21v29m6-21v13",null,3.6,"#fff");
      })],
      ["Hiking",picture("Sunrise over mountain peaks",paint=>{
        paint("M53 28a18 18 0 1 0 36 0a18 18 0 1 0-36 0","#ffcc46",4);
        paint("M56 30q4-13 16-15",null,3,"#fff5b5");
        paint("M41 85 72 37 97 85Z","#29cbb4",4);
        paint("M60 56 72 37 83 58 74 54 69 60Z","#eaffff",3);
        paint("M3 85 38 20 78 85Z","#47bfff",4);
        paint("M38 20 78 85H54Z","#3577cd");
        paint("M21 52 38 20 58 53 44 47 36 57 29 48Z","#fff",3);
        paint("M3 85 38 20 78 85Z",null,4);
        paint("M6 87Q27 70 47 79T94 81V90H6Z","#72de81",4);
      })]
    ]);
    function add(parent,text,x,y){
      const id=String(++demo.nextId),side=x>0?"right":"left";
      const n={...structuredClone(base),text,id,isRoot:false,manual:true,x,y,parentId:parent.id,addSide:side};
      demo.nodeList.push(n);
      parent.children.push(id);parent.sides[side].children.push(id);
      demo.edgeList.push({parent:parent.id,child:id,side,line:{}});
      return n;
    }
    setEditMode(false);
    function fit(){
      const boxes=[...nodes.values()].filter(visible).map(n=>({...measure(n),...projected(n)}));
      const l=Math.min(...boxes.map(n=>n.x-n.w/2)),r=Math.max(...boxes.map(n=>n.x+n.w/2));
      const t=Math.min(...boxes.map(n=>n.y-n.h/2)),b=Math.max(...boxes.map(n=>n.y+n.h/2));
      scale=Math.min(innerWidth/(r-l+54),innerHeight/(b-t+62));
      panX=-(l+r)*scale/2;panY=-(t+b)*scale/2;applyTransform();
    }
    const positions=new Map(Object.keys(examples).map(key=>[key,new Map()]));
    let offsets;
    let drag=null,moved=false;
    window.addEventListener("pointerdown",e=>{
      if(!e.isPrimary || e.button!==0)return;
      takeOver();
      moved=false;
      const n=[...nodes.values()].find(n=>n.el.contains(e.target));
      if(!n || n.isRoot)return;
      // Keep the original click target so tapping a picture opens the viewer.
      (e.target.closest("img") || n.el).setPointerCapture(e.pointerId);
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
      const {title,branches}=examples[key];
      demo=blankDocument();
      root=demo.nodeList[0];
      root.text=title;
      offsets=positions.get(key);
      branches.forEach((items,i)=>{
        const s=[-1,1,1,-1][i],v=i<2?-1:1;
        const coords=slim ? [[134,115],[215,229],[71,229]] : [[191,98],[357,150],[357,46]];
        let child;
        items.forEach((item,j)=>{
          const [text,x,y]=key==="atoms" ? [item,s*coords[j][0],v*coords[j][1]] : item;
          const n=add(j ? child : root,text,x,slim && key!=="atoms" ? y*1.32 : y);
          if(!j)child=n;
          if(key==="cartoon"){
            n.sizeScale=j ? (slim ? 1.08 : .9) : 1.16;
            demo.edgeList.at(-1).line.colour=["#ff9a04","#00b8e6","#ff418e","#ffda24"][i];
          }
          if(key==="subway")n.sizeScale=slim ? 1.42 : 1.12;
        });
      });
      if(key==="cartoon")root.sizeScale=1.62;
      if(key==="subway")root.sizeScale=1.55;
      for(const n of demo.nodeList)n.collapsed=keepFolds && !!nodes.get(n.id)?.collapsed;
      for(const n of demo.nodeList){
        const picture=pictures.get(n.text==="Kids' routines" ? "Deep focus" : n.text==="Travel planning" ? "Hiking" : n.text);
        n.image=picture ? {...picture,bare:key==="atoms"} : null;
        if(n.image && key!=="atoms")n.image.width=n.image.height=34;
      }
      demo.theme=key;
      if(key==="subway")demo.background="#e1e3e5";
      validateDocument(demo);
      installDocument(demo);
      for(const n of nodes.values()){
        if(n.isRoot)continue;
        n.el.style.cursor="grab";
        n.el.style.touchAction="none";
        const image=n.el.querySelector("img");
        if(image){
          if(n.image.bare){
            n.el.style.color="var(--glow-text,#f4ffff)";
            n.el.style.fontWeight="600";
            image.style.filter="drop-shadow(0 0 5px #64dbff55)";
          }
          image.tabIndex=0;
          image.setAttribute("role","button");
          image.setAttribute("aria-label","Enlarge "+n.image.name);
          image.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();image.click()}};
        }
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
    const styles=["subway","cartoon","atoms"];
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
      // Topics are stored in branch order, with parents before their details.
      for(const [i,entry] of demo.nodeList.slice(1).entries()){
        const n=nodes.get(entry.id);
        const start=510+i*5450/(demo.nodeList.length-2);
        const line=document.getElementById("edge-"+n.id);
        const duration=n.parentId===root.id ? 460 : 370;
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
