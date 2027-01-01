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
    doc.theme='mudmap';
    const root=doc.nodeList[0],base=structuredClone(root);
    root.text='Business Plan';
    function add(parent,text){
      const id=String(++doc.nextId);
      const child={...structuredClone(base),id,text,manual:false,isRoot:false,parentId:parent.id};
      doc.nodeList.push(child);
      parent.children.push(id);parent.sides.right.children.push(id);
      doc.edgeList.push({parent:parent.id,child:id,side:'right',line:{}});
      return child;
    }
    for(const text of ['Team','Competitor','Finance','Marketing\nPlan','Mission','SWOT\nAnalysis','Timeline','Strategy']) add(root,text);
    await open(doc);
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.evaluate(()=>document.fonts.check('26px "Patrick Hand"')));
    assert.equal(await visible(),9);
    assert.equal(await at('polyline.arrowHead').count(),8);
    assert.equal(await at('[data-theme=starburst]').count(),0);
    assert.ok(await at('.spoke').evaluateAll(paths=>paths.every(p=>p.getAttribute('d').includes('Q'))));
    if(process.env.MAP_SHOTS) await page.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-mud.png'});
    const boxes=await at('.node').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()));
    for(const [i,b] of boxes.entries()){
      assert.ok(b.left>=0 && b.right<=980 && b.top>=0 && b.bottom<=820);
      for(const c of boxes.slice(i+1)) assert.ok(c.left>b.right || c.right<b.left || c.top>b.bottom || c.bottom<b.top);
    }
    await node(0).dblclick();assert.equal(await visible(),1);
    await node(0).dblclick();assert.equal(await visible(),9);
    const saved=await download();
    assert.equal(saved.theme,'mudmap');
    assert.ok(saved.edgeList.every(e=>!e.line?.arrow));
    await open({...saved,theme:'starburst'});
    assert.equal(await at('#world.starburst .spoke').count(),8);
    assert.equal(await at('.arrowHead').count(),0);
    await menu();await click('#themeButton');await click('#themeCollection summary');
    await click('[data-theme=mudmap]');await key('Escape');
    assert.equal(await at('polyline.arrowHead').count(),8);
    await menu();await click('#themeButton');await click('#backgroundButton');await at('#canvasColour').fill('#121212');
    await key('Escape');
    assert.equal(await at('.spoke').first().evaluate(el=>getComputedStyle(el).stroke),'rgb(255, 255, 255)');
    assert.deepEqual(errors,[]);
    assert.equal(await at('#errorBanner').isVisible(),false);
    console.log('Mud Map lettering, layout, arrows, folding, saved theme and legacy Starburst passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
