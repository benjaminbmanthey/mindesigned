const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:620},hasTouch:true});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    const at=s=>page.locator(s),click=s=>at(s).click(),key=k=>page.keyboard.press(k);
    const menu=()=>page.mouse.click(25,26,{delay:610});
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
    doc.theme='timeline';
    const root=doc.nodeList[0],base=structuredClone(root);
    root.text='TIMELINE';
    function add(parent,text){
      const id=String(++doc.nextId);
      const child={...structuredClone(base),id,text,manual:false,isRoot:false,parentId:parent.id};
      doc.nodeList.push(child);
      parent.children.push(id);parent.sides.right.children.push(id);
      doc.edgeList.push({parent:parent.id,child:id,side:'right',line:{}});
      return child;
    }
    for(const name of ['Research','Design','Prototype','Testing','Launch']){
      const event=add(root,name);
      for(const label of ['Topic 1','Topic 2','Topic 3']) add(event,label);
    }
    await open(doc);
    const shot=async name=>{if(process.env.MAP_SHOTS) await page.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-'+name+'.png'});};
    await shot('timeline');
    assert.equal(await visible(),21);
    assert.equal(await at('.timeMark').count(),5);
    const boxes=await at('.node').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().toJSON()));
    for(const [i,b] of boxes.entries()){
      assert.ok(b.left>=0 && b.right<=1100 && b.top>=0 && b.bottom<=620);
      for(const c of boxes.slice(i+1)) assert.ok(c.left>b.right || c.right<b.left || c.top>b.bottom || c.bottom<b.top);
    }
    for(let i=0;i<5;i++){
      const e=boxes[i*4+1];
      assert.equal(e.top<boxes[0].top,! (i%2));
      if(i) assert.ok(e.x>boxes[i*4-3].x);
    }
    await node(1).dblclick();assert.equal(await visible(),18);
    await page.getByText('Saved on this device',{exact:true}).waitFor();
    await page.reload();await node(1).waitFor();assert.equal(await visible(),18);
    await node(1).dblclick();assert.equal(await visible(),21);
    const beforeSwitch=await download();
    await menu();await click('#themeButton');await click('#themeCollection summary');
    await at('[data-theme=atoms]').hover();
    assert.ok(await at('#themeCollection summary svg circle').count()>0);
    assert.equal(await at('.timeMark').count(),5);
    await at('[data-theme=timeline]').hover();await shot('timeline-picker');
    await click('[data-theme=clarity]');assert.equal(await at('.timeMark').count(),0);
    await click('[data-theme=timeline]');await key('Escape');
    const result=await download();assert.equal(result.theme,'timeline');
    assert.deepEqual(result.edgeList,doc.edgeList);
    assert.deepEqual(result.nodeList,beforeSwitch.nodeList);
    const manual=result.nodeList[2];
    manual.manual=true;manual.x=375;manual.y=-245;
    await open(result);
    const pinned=await node(2).evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]);
    assert.deepEqual(pinned,[375,-245]);
    await menu();await click('#themeButton');await click('#themeCollection summary');
    await click('[data-theme=clarity]');await key('Escape');
    assert.deepEqual(await node(2).evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]),pinned);
    assert.deepEqual(errors,[]);
    assert.equal(await at('#errorBanner').isVisible(),false);
    console.log('Timeline lanes, bounds, folding, reload, preview, switching and document positions passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
