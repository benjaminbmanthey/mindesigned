// Local-only sample. Replace startup, leaving the real camera, menus and rendering intact.
import {readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';

async function sample(){
  const doc=blankDocument(),root=doc.nodeList[0],base=structuredClone(root);
  doc.theme="atoms";
  root.text="The Last\nSignal";
  root.sizeScale=2.5;
  function add(parent,text,x,y,sizeScale){
    const id=String(++doc.nextId),side=x>0?"right":"left";
    const n={...structuredClone(base),text,id,x,y,sizeScale,manual:true,isRoot:false,parentId:parent.id,addSide:side};
    parent.children.push(id);
    parent.sides[side].children.push(id);
    doc.nodeList.push(n);
    doc.edgeList.push({parent:parent.id,child:id,side,line:{}});
    return n;
  }
  const topics=[
    ["Places",["Lighthouse","Lantern room","Radio desk"],["Harbour","Old pier","Ferry"]],
    ["People",["The keeper","Missing log","Last sighting"],["The pilot","Night shift","Alibi"]],
    ["Clues",["Audio tape","Morse code","Static"],["Notebook","Map","Ink stain"]],
    ["Plot",["Act one","The storm","Distress call"],["Act two","Discovery","The chase"]]
  ];
  let photo;
  topics.forEach(([title,...sections],i)=>{
    const s=i===0 || i===3 ? 1 : -1,v=i<2 ? -1 : 1;
    const branch=add(root,title,440*s,250*v,2.5);
    sections.forEach(([title,a,b],j)=>{
      const y=(j===0 ? 440 : 125)*v;
      const section=add(branch,title,820*s,y,1.85);
      const first=add(section,a,1120*s,y-80,1.35);
      const second=add(section,b,1120*s,y+80,1.35);
      if(!i && !j){
        photo=add(first,"Cape Meridian",1440,-520,1);
        add(second,"03:17 · Final transmission\nOne voice. Two echoes.",1440,-360,1);
      }else{
        add(first,["Departures","Interview","Evidence","Scene notes"][i],1420*s,y-80,1);
        add(second,["Tide chart","Backstory","Lead","Dialogue"][i],1420*s,y+80,1);
      }
    });
  });
  const art=document.createElement("canvas");
  art.width=400;art.height=220;
  const ctx=art.getContext("2d"),sky=ctx.createLinearGradient(0,0,0,220);
  sky.addColorStop(0,"#132347");sky.addColorStop(1,"#e5967d");
  ctx.fillStyle=sky;ctx.fillRect(0,0,400,220);
  ctx.fillStyle="#ffd9ac";ctx.beginPath();ctx.arc(105,110,35,0,7);ctx.fill();
  ctx.fillStyle="#164668";ctx.fillRect(0,157,400,63);
  for(let i=0;i<17;i++){ctx.fillStyle="#ffcc9f88";ctx.fillRect(75+i%4*8,158+i*3,58-i*2,1)}
  ctx.fillStyle="#0b2139";ctx.fill(new Path2D("M110 220L240 144L400 128V220Z"));
  ctx.fillStyle="#ffe9d5";ctx.fill(new Path2D("M270 143L282 49H306L317 138Z"));
  ctx.fillStyle="#c24a45";ctx.fillRect(279,76,30,16);ctx.fillRect(276,111,36,16);
  ctx.fillStyle="#0b2139";ctx.fillRect(278,25,32,29);ctx.fill(new Path2D("M272 26L294 8L316 26Z"));
  ctx.fillStyle="#fff4c3";ctx.fillRect(283,30,22,18);
  ctx.fillStyle="#fff4c347";ctx.fill(new Path2D("M283 30L0 0V84L283 48Z"));
  photo.image={src:await new Promise(resolve=>art.toBlob(resolve)),name:"Cape.png",width:166,height:91,bare:false};
  installDocument(doc);
  if(document.getElementById("demoTour")){
    setEditMode(true);
    recenter();
    document.getElementById("demoTour").onclick=openPlan;
    openPlan();
    return;
  }
  // Allow the mode menu in this disposable map without saving the sample.
  autosave=()=>{};
  ready=true;
  setEditMode(false);
  setSemanticZoom(true);
  const bar=document.createElement("nav");
  bar.id="sampleZoom";
  bar.setAttribute("aria-label","Preview zoom presets");
  document.body.append(bar);
  const stops=[["Overview",.32,0,0],["Places",.49,540,-340],["Lighthouse",.68,870,-525],["Details",1,1150,-515]];
  let animation;
  function cancel(){cancelAnimationFrame(animation)}
  viewport.addEventListener("pointerdown",cancel,true);
  viewport.addEventListener("wheel",cancel,true);
  function go(i){
    let [,target,x,y]=stops[i];
    cancel();
    if(innerWidth<760 && i===3)x=1440;
    if(innerWidth<760 && i===2)x=985;
    const a=scale,b=panX,c=panY,start=performance.now();
    const instant=!animation || matchMedia("(prefers-reduced-motion:reduce)").matches;
    function move(now){
      const t=instant ? 1 : 1-Math.pow(1-clamp((now-start)/540,0,1),3);
      scale=a+(target-a)*t;panX=b+(-x*target-b)*t;panY=c+(-y*target-22-c)*t;
      applyTransform();
      if(t<1)animation=requestAnimationFrame(move);
    }
    animation=requestAnimationFrame(move);
  }
  stops.forEach(([text],i)=>{
    const button=document.createElement("button");
    button.textContent=text;
    button.onclick=()=>go(i);
    bar.append(button);
  });
  go(0);
}
const css=`<style>
#sampleZoom{position:fixed;bottom:max(18px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;
background:#102534ed;box-shadow:0 5px 28px #0004;border:1px solid #a0ffff38;border-radius:32px;padding:4px;z-index:10}
#sampleZoom button{font:500 clamp(11px,3vw,14px) system-ui;color:#dceef5;background:none;border:0;
padding:11px clamp(7px,2.5vw,18px);border-radius:23px;cursor:pointer}
#sampleZoom button:hover,#sampleZoom button:focus-visible{background:#a2f7ed;color:#102534}
</style>`;
const port=Number(process.env.PREVIEW_PORT||8804);
// Disposable editing example. Does not open a local library or cloud account.
function menuSample(){
  const doc=blankDocument(),root=doc.nodeList[0];
  const options=new URLSearchParams(location.search);
  if(options.has("subway") || options.has("layout")){
    doc.theme="subway";
    if(options.has("dark"))doc.background="#0a1724";
    root.text="Applications";
    function stop(parent,text,x,y){
      const id=String(++doc.nextId),side=x<parent.x?"left":"right";
      const node={...structuredClone(blankDocument().nodeList[0]),id,text,isRoot:false,parentId:parent.id,manual:true,x,y,addSide:side};
      doc.nodeList.push(node);
      doc.edgeList.push({parent:parent.id,child:id,side,line:{}});
      parent.children.push(id);
      parent.sides[side].children.push(id);
      return node;
    }
    if(options.has("layout")){
      doc.theme=options.has("cartoon")?"cartoon":"subway";
      root.text="Menu";
      const design=stop(root,"Design",-25,-82);
      const style=stop(design,"Map style",-122,-122);
      const bg=stop(design,"Background",56,-113);
      stop(bg,"Colour",70,-200);
      stop(bg,"Image",155,-155);
      for(const args of [["Brainstorm",-205,-260],["Glow",-135,-213],["Tiered",-65,-245],["Subway",-252,-199],["Cartoon",-289,-142],["Timeline",-216,-76],["Wave",-133,-45]])stop(style,...args);
      const file=stop(root,"File",-95,68);
      for(const args of [["Open",-246,-15],["Download",-319,26],["Account",-278,81],["Share",-239,133],["Save",-186,181]])stop(file,...args);
      const control=stop(root,"Control",110,26);
      const mode=stop(control,"Mode",207,0);
      stop(mode,"Edit / lock",285,-45);
      stop(mode,"Presentation",368,8);
      stop(control,"Recentre",211,86);
      stop(control,"Help",116,113);
    }else{
    stop(root,"Research",150,-130);
    stop(root,"Writing",155,155);
    const learning=stop(root,"Self-paced learning",-165,85);
    stop(learning,"Flashcards",-280,120);
    stop(learning,"Visuals / videos\nExplanations",-165,235);
    stop(root,"Planning",-150,-135);
    }
    installDocument(doc);
    autosave=()=>{};
    ready=true;
    recenter();
    if(options.has("menu"))openMapTools(innerWidth/2,innerHeight/2+105);
    return;
  }
  doc.theme="cartoon";
  doc.background="#dce2dd";
  root.text="Life Org.";
  root.fill="#ffde11";
  root.sizeScale=1.45;
  const narrow=innerWidth<540;
  for(const [i,text] of ["Home","Work","Play","Money"].entries()){
    const x=(i%2===0 ? 1 : -1)*(narrow ? 145 : 235);
    const y=i<2 ? (narrow ? 20 : -90) : 125;
    const side=x>0 ? "right" : "left";
    const id=String(++doc.nextId);
    const node={...structuredClone(blankDocument().nodeList[0]),id,text,isRoot:false,parentId:root.id,manual:true,x,y,addSide:side};
    doc.nodeList.push(node);
    doc.edgeList.push({parent:root.id,child:id,side,line:{}});
    root.children.push(id);root.sides[side].children.push(id);
  }
  installDocument(doc);
  setEditMode(true);
  scale=narrow ? .82 : 1;
  panX=0;panY=Math.min(145,innerHeight*.18);
  applyTransform();
  // Enable editor gestures and undo without writing the sample to the user's library.
  autosave=()=>{};
  ready=true;
  if(new URLSearchParams(location.search).has("design")){
    openMapTools(innerWidth/2,innerHeight*.5+panY-(narrow ? 36 : 54));
    document.getElementById("themeButton").click();
    document.querySelector("#themeCollection summary").click();
  }else{
    startRename(nodes.get(root.id));
    document.getElementById("insertButton").click();
  }
}

function samplePage(editor,presentation=false,menus=false){
  if(presentation)editor=editor.replace('</body>',`<button id="demoTour" style="position:fixed;left:14px;bottom:16px;padding:12px 20px;background:#10343e;border:1px solid #96f7e5;color:white;border-radius:28px;cursor:pointer">▶ Presentation</button></body>`)
    .replace('</style>','body:has(#tourStage[open],#tourPlan[open]) #demoTour{display:none}</style>');
  const start=editor.indexOf('  async function init(){'),end=editor.indexOf('  window.addEventListener("load", async () =>',start);
  if(start<0 || end<0)throw Error('Check editor startup');
  return editor.slice(0,start).replace('</head>',css+'</head>')+(menus?menuSample:sample).toString().replace(/function (sample|menuSample)\(/,'function init(')+'\n'+editor.slice(end);
}
if(process.argv[2])writeFileSync(process.argv[2],samplePage(readFileSync('app/index.html','utf8'),process.argv.includes('--presentation'),process.argv.includes('--menus')));
else createServer((req,res)=>{
  const file=new URL(req.url,'http://127.0.0.1').pathname;
  if(file==='/api/account'||file==='/favicon.ico'){res.writeHead(204);return res.end()}
  if(file==='/assets/PatrickHand-Regular.ttf'){
    res.writeHead(200,{'Content-Type':'font/ttf'});return res.end(readFileSync('assets/PatrickHand-Regular.ttf'));
  }
  if(!['/','/app/','/presentation/','/menus/'].includes(file)){res.writeHead(404);return res.end()}
  const editor=readFileSync('app/index.html','utf8');
  const demo=samplePage(editor,file==='/presentation/',file==='/menus/');
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});
  res.end(file==='/app/' ? editor : demo);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
