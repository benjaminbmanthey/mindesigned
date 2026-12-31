const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:1200,height:720}});
    p.setDefaultTimeout(5000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const node=i=>p.locator('.node').nth(i),click=s=>p.locator(s).click();
    const key=k=>p.keyboard.press(k);
    await node(0).click();await click('#addBtn');await node(1).click();await click('#addBtn');
    const path=p.locator('#links path.link').first();
    const [x,y]=await path.evaluate(el=>{
      const pt=el.getPointAtLength(el.getTotalLength()/2).matrixTransform(el.getScreenCTM());
      return [pt.x,pt.y];
    });
    await p.mouse.click(x,y);
    await p.getByRole('button',{name:'Stroke'}).click();
    await p.locator('#strokePixels').fill('0.0001');
    if(process.env.MAP_SHOTS) await p.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-stroke.png'});
    const widths=()=>p.locator('#links path.link').evaluateAll(els=>els.map(e=>parseFloat(getComputedStyle(e).strokeWidth)));
    assert.deepEqual(await widths(),[.0001,.0001]);
    await p.mouse.click(20,20);
    await key('Control+z');assert.deepEqual(await widths(),[2,2]);
    await key('Control+y');assert.deepEqual(await widths(),[.0001,.0001]);
    await node(0).click({button:'right'});
    await click('#moreTools');await p.locator('#pixels').fill('0.001');
    await p.mouse.click(20,20);
    await p.getByText('Saved on this device',{exact:true}).waitFor();
    await p.reload();await node(0).waitFor();
    const centre=await node(0).locator('font').evaluate(el=>{
      const r=document.createRange();r.selectNodeContents(el);
      const b=r.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2,b.width];
    });
    console.log('Tiny glyph bounds',centre);
    await p.mouse.move(centre[0],centre[1]);
    await p.mouse.wheel(0,-1940);
    await p.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelector('#world')).transform).a>100);
    const next=await node(0).locator('font').evaluate(el=>{
      const r=document.createRange();r.selectNodeContents(el);
      const b=r.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2];
    });
    await p.mouse.move(...next);
    await p.mouse.wheel(0,-2400);
    await p.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelector('#world')).transform).a===10000);
    const run=await node(0).locator('font').evaluate(el=>{
      const r=document.createRange();r.selectNodeContents(el);return r.getBoundingClientRect().toJSON();
    });
    console.log('Magnified glyph bounds',run);
    if(process.env.MAP_SHOTS) await p.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-micro.png',clip:{x:200,y:220,width:400,height:280}});
    assert.ok(run.width>30 && run.left>0 && run.right<1200 && run.top>0 && run.bottom<720);
    assert.deepEqual(await widths(),[1,1]);
    const [d]=await Promise.all([p.waitForEvent('download'),key('Control+s')]);
    const doc=JSON.parse(await fs.readFile(await d.path(),'utf8'));
    assert.equal(doc.view.scale,10000);
    assert.equal(doc.edgeList[0].line.width,.0001);
    assert.deepEqual(errors,[]);
    console.log('Sub-pixel text, live line width, inheritance, undo, reload and deep zoom export passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});