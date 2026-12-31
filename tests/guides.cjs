const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:760},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto('http://127.0.0.1:8791/app/');
    const node=i=>page.locator('.node').nth(i);
    await node(0).waitFor();
    const [file]=await Promise.all([page.waitForEvent('download'),page.keyboard.press('Control+s')]);
    const base=JSON.parse(await fs.readFile(await file.path(),'utf8'));
    const count=s=>page.locator('#dragGuides '+s).count();
    const centre=async i=>{
      const b=await node(i).boundingBox();
      return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height};
    };
    async function setup(points,scale=1){
      const doc=structuredClone(base),root=doc.nodeList[0],template=structuredClone(root);
      root.text='Project';
      doc.view={scale,panX:0,panY:0};
      for(const [x,y,text] of points){
        const id=String(++doc.nextId);
        doc.nodeList.push({...structuredClone(template),id,x,y,text,manual:true,isRoot:false,parentId:root.id});
        root.children.push(id);root.sides.right.children.push(id);
        doc.edgeList.push({parent:root.id,child:id,side:'right',line:{}});
      }
      await page.locator('#mapFile').setInputFiles({name:'guide.mindesigned',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
      await page.click('#confirmOpen');
      await page.locator('#fileDialog').waitFor({state:'hidden'});
      await page.keyboard.press('Escape');
      await node(3).waitFor();
    }
    async function start(i){
      const p=await centre(i);
      await page.mouse.move(p.x,p.y);
      await page.mouse.down();
      assert.equal(await count('path'),0);
    }
    await setup([[240,-150,'Research'],[240,150,'Review'],[400,80,'Design']]);
    const a=await centre(1),b=await centre(2),r=await centre(0);
    await start(3);
    await page.mouse.move(a.x+2,r.y+1,{steps:4});
    assert.equal(await count('.align.horizontal'),1);
    assert.equal(await count('.align.vertical'),1);
    assert.equal(await count('.spacing.vertical'),2);
    assert.ok(Math.abs((await centre(3)).x-a.x-2)<.6,'Guides must not snap');
    if(process.env.MAP_SHOTS) await page.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-guides.png',clip:{x:440,y:135,width:515,height:490}});
    const moving=await centre(3);
    const left=a.x-a.w/2;
    await page.mouse.move(left+moving.w/2,r.y+32);
    const guide=await page.locator('#dragGuides .align.vertical').evaluate(el=>el.getBoundingClientRect().left);
    assert.ok(Math.abs(guide-left)<1,'Left edges align even with different widths');
    await page.mouse.move(a.x+90,r.y+42);
    assert.equal(await count('path'),0);
    await page.mouse.move(a.x,r.y);
    await page.mouse.up();
    assert.equal(await count('path'),0);
    await page.keyboard.press('Control+z');
    assert.ok((await centre(3)).x>a.x+100);
    await setup([[-300,-205,'Planning'],[0,-205,'A longer label'],[390,130,'Draft']],.75);
    const l=await centre(1),m=await centre(2),end=await centre(3);
    const gap=m.x-m.w/2-l.x-l.w/2;
    const x=m.x+m.w/2+gap+end.w/2;
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
    await touch('Start',[{x:end.x,y:end.y}]);
    await touch('Move',[{x,y:m.y}]);
    await page.locator('#dragGuides .spacing.horizontal').first().waitFor({state:'attached'});
    assert.equal(await count('.spacing.horizontal'),2);
    assert.equal(await count('.align.horizontal'),1);
    await touch('Cancel',[]);
    assert.equal(await count('path'),0);
    assert.deepEqual(await centre(3),end);
    await start(3);
    await page.mouse.move(x,m.y-m.h/2+end.h/2);
    assert.equal(await count('.align.horizontal'),1);
    await page.mouse.move(m.x,m.y);
    assert.equal(await count('path'),0);
    await page.mouse.up();
    assert.deepEqual(errors,[]);
    console.log('Both alignments, equal gaps, zoom, free movement, undo, touch cancel and drop passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
