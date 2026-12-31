// Local design study only. The production builder never includes these files.
import {readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';

function demoInit(){
    const demo=blankDocument(),root=demo.nodeList[0],base=structuredClone(root);
    root.text="Weekend away";
    const branches=[["Explore","Lookout","Coast walk"],["Stay","Cabin","Campsite"],["Pack","Camera","Raincoat"],["Food","Bakery","Picnic"]];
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
    function showDemo(key){
      const slim=innerWidth/innerHeight<1.3;
      branches.forEach((_,i)=>{
        const s=[-1,1,1,-1][i],v=i<2?-1:1;
        const coords=slim ? [[134,115],[215,229],[71,229]] : [[191,98],[357,150],[357,46]];
        coords.forEach(([x,y],j)=>Object.assign(demo.nodeList[1+3*i+j],{x:s*x,y:v*y}));
      });
      for(const n of demo.nodeList) n.collapsed=false;
      demo.theme=key;
      if(key==="clarity") demo.background="#000000";else delete demo.background;
      validateDocument(demo);
      installDocument(demo);
      for(const n of nodes.values()){
        if(n.isRoot || !n.children.length)continue;
        n.el.setAttribute("role","button");n.el.tabIndex=0;
        n.el.setAttribute("aria-expanded","true");n.el.style.cursor="pointer";
        const fold=()=>{toggleCollapse(n.id);n.el.setAttribute("aria-expanded",String(!n.collapsed))};
        n.el.onclick=fold;
        n.el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();fold()}};
      }
      fit();
    }
    for(const type of ["pointerdown","pointerup","pointermove","dblclick","contextmenu","wheel"]){
      window.addEventListener(type,e=>{e.stopImmediatePropagation();if(type==="contextmenu") e.preventDefault()},true);
    }
    window.addEventListener("message",e=>{if(e.source===parent && ["clarity","cartoon","atoms"].includes(e.data))showDemo(e.data)});
    window.addEventListener("resize",()=>requestAnimationFrame(()=>showDemo(demo.theme)));
    showDemo("atoms");
}

// Replace the editor startup in memory. No access to account APIs or saved maps.
const editor=readFileSync('app/index.html','utf8').replaceAll('\r','');
const from=editor.indexOf('  async function init(){');
const to=editor.indexOf('  window.addEventListener("load", async () =>',from);
if(from<0 || to<0) throw Error('Check the editor startup before rebuilding the demo.');
const demo=editor.slice(0,from)+demoInit.toString().replace('function demoInit','function init')+'\n'+editor.slice(to);
const preview=readFileSync('tests/landing-shell.html','utf8')
  .replace('EDITORBASE',Buffer.from(demo).toString('base64'))
  .replace('GIFDATA',readFileSync('assets/hero.gif').toString('base64'));
if(process.argv[2]) writeFileSync(process.argv[2],preview);
else createServer((req,res)=>{
  const file=new URL(req.url,'http://127.0.0.1').pathname;
  const files={'/':preview,'/app/':editor};
  if(file==='/assets/PatrickHand-Regular.ttf'){
    res.writeHead(200,{'Content-Type':'font/ttf'});
    return res.end(readFileSync('assets/PatrickHand-Regular.ttf'));
  }
  if(!Object.hasOwn(files,file)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});
  res.end(files[file]);
}).listen(8798,'127.0.0.1',()=>console.log('http://127.0.0.1:8798/'));
