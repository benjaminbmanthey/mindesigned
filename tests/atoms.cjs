const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:980,height:820},hasTouch:true});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    const at=s=>page.locator(s),click=s=>at(s).click(),key=k=>page.keyboard.press(k);
    const menu=()=>page.mouse.click(25,26,{delay:610});
    const camera=()=>at('#world').evaluate(el=>el.style.transform);
    const visible=()=>at('.node:visible').count();
    const node=i=>at('.node').nth(i);
    async function download(){
      const [d]=await Promise.all([page.waitForEvent('download'),key('Control+s')]);
      return JSON.parse(await fs.readFile(await d.path(),'utf8'));
    }
    async function open(doc){
      await menu();await click('#filesButton');
      await at('#mapFile').setInputFiles({name:'test.mindesigned',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
      await click('#confirmOpen');await at('#fileDialog').waitFor({state:'hidden'});await key('Escape');
    }
    await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    await node(0).waitFor();
    const doc=await download();
    delete doc.view;
    doc.theme='atoms';
    const root=doc.nodeList[0],base=structuredClone(root);
    root.text='Sports';
    function add(parent,text){
      const id=String(++doc.nextId);
      const child={...structuredClone(base),id,text,manual:false,isRoot:false,parentId:parent.id};
      doc.nodeList.push(child);
      parent.children.push(id);parent.sides.right.children.push(id);
      doc.edgeList.push({parent:parent.id,child:id,side:'right',line:{}});
      return child;
    }
    for(const [label,...sports] of [
      ['Individual Sports','Track','Cycling','Golf','Tennis'],
      ['Water Sports','Swimming','Diving','Water Polo','Rowing'],
      ['Team Sports','Baseball','Basketball','Football','Hockey'],
      ['Contact Sports','Boxing','Soccer','Rugby','Karate']
    ]){
      const group=add(root,label);
      for(const sport of sports) add(group,sport);
    }
    await open(doc);
    assert.equal(await visible(),21);
    assert.equal(await at('#themes [data-theme=atoms]').innerText(),'Glow');
    assert.equal(await at('.atom[data-level=core]').count(),1);
    assert.equal(await at('.glowWire').count(),20);
    assert.equal(await at('.glowDot').count(),20);
    assert.equal(new Set(await at('.atom[data-level=group]').evaluateAll(items=>items.map(el=>getComputedStyle(el).backgroundColor))).size,4);
    if(process.env.MAP_SHOTS) await page.screenshot({path:process.env.MAP_SHOTS+'/atoms-preview.png'});
    const boxes=await at('.atom').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()));
    assert.equal(boxes.length,21);
    for(const [i,b] of boxes.entries()){
      assert.ok(Math.abs(b.width-b.height)<1 && b.left>=0 && b.right<=980 && b.top>=0 && b.bottom<=820);
      for(const c of boxes.slice(i+1)){
        const distance=Math.hypot(c.x+c.width/2-b.x-b.width/2,c.y+c.height/2-b.y-b.height/2);
        assert.ok(distance>=(b.width+c.width)/2);
      }
    }
    assert.ok(boxes[0].width>boxes[1].width && boxes[1].width>boxes[2].width);
    await node(1).dblclick();
    assert.equal(await visible(),17);
    const editSave=await download();
    await node(1).dblclick();await open(editSave);
    assert.equal(await visible(),17);
    await menu();await click('#controlButton');await click('#toggleMode');await key('Escape');
    await node(6).dblclick();await node(0).dblclick();
    assert.equal(await visible(),1);
    await page.mouse.move(155,120);
    await page.mouse.wheel(0,-120);
    await page.waitForTimeout(180);
    const transform=await camera();
    const snapshot=await download();
    assert.equal(snapshot.nodeList.filter(n=>n.collapsed).length,3);
    await menu();await click('#controlButton');await click('#toggleMode');await key('Escape');
    assert.equal(await visible(),17);
    await open(snapshot);
    assert.equal(await visible(),1);
    assert.equal(await camera(),transform);
    await page.reload();await node(0).waitFor();
    assert.equal(await visible(),1);
    assert.equal(await camera(),transform);
    await node(0).dblclick();
    assert.equal(await visible(),13);
    assert.equal(await node(2).isVisible(),false);
    assert.equal(await node(7).isVisible(),false);
    assert.deepEqual(errors,[]);
    assert.equal(await at('#errorBanner').isVisible(),false);
    console.log('Glow, legacy Atoms fit, Edit and View file folds, nested branches, saved zoom and pan passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
