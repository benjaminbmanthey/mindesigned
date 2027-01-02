const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:1450,height:740}});
    p.setDefaultTimeout(4000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const node=i=>p.locator('.node').nth(i);
    const visible=()=>p.locator('.node:visible').count();
    const camera=()=>p.locator('#world').evaluate(el=>el.style.transform);
    const wheel=async delta=>{
      await p.mouse.wheel(0,delta);
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    };
    const ctrl=async(...deltas)=>{
      await p.keyboard.down('Control');
      for(const delta of deltas) await wheel(delta);
      await p.keyboard.up('Control');
    };
    for(let i=0;i<3;i++){
      await node(i).click();
      await p.click('#addBtn');
    }
    await p.mouse.click(20,20);
    const initial=await camera();
    await node(0).hover();
    for(const count of [3,2,1,1]){
      await ctrl(120);
      assert.equal(await visible(),count,'One deepest layer per notch');
    }
    for(const count of [2,3,4,4]){
      await ctrl(-120);
      assert.equal(await visible(),count,'One new layer per notch');
    }
    await node(0).dblclick();
    assert.equal(await visible(),1);
    await ctrl(-120);
    assert.equal(await visible(),2,'Double-clicked branch opens just its children');
    await ctrl(-120,-120);
    assert.equal(await visible(),4);
    await node(2).hover();
    await ctrl(120);
    assert.equal(await visible(),3);
    await node(1).click();
    await p.mouse.move(40,40);
    await ctrl(120);
    assert.equal(await visible(),2);
    await ctrl(-120);
    assert.equal(await visible(),3,'Selected parent steps by layer');
    await node(0).hover();
    await ctrl(-120);
    assert.equal(await visible(),4);
    await node(3).click();
    await node(0).hover();
    await ctrl(120);
    assert.equal(await visible(),3);
    assert.equal(await node(0).evaluate(el=>el.classList.contains('selected')),true);
    await p.keyboard.press('Control+z');
    assert.equal(await visible(),4);
    await node(1).click();
    const before=(await node(1).boundingBox()).width;
    await p.mouse.move(20,20);
    await wheel(-120);
    assert.ok((await node(1).boundingBox()).width>before);
    assert.equal(await visible(),4);
    assert.equal(await camera(),initial);
    async function mode(){
      await p.mouse.click(20,20,{delay:620});
      await p.click('#controlButton');await p.click('#toggleMode');
      await p.keyboard.press('Escape');
    }
    await mode();
    await node(1).hover();
    await ctrl(120);
    assert.equal(await visible(),3);
    await ctrl(120);
    assert.equal(await visible(),2);
    await mode();
    assert.equal(await visible(),4);
    assert.equal(await camera(),initial);
    // Two siblings with children at the same depth and one extra grandchild.
    await node(1).click();await p.click('#addBtn');
    await node(4).click();await p.click('#addBtn');
    await node(5).click();await p.click('#addBtn');
    await node(0).hover();
    await p.keyboard.down('Control');
    for(const count of [6,4,2,1]){
      await wheel(120);
      assert.equal(await visible(),count);
    }
    for(const count of [2,4,6,7]){
      await wheel(-120);
      assert.equal(await visible(),count);
    }
    await p.keyboard.up('Control');
    await p.mouse.click(20,20);
    await node(0).evaluate(el=>{
      for(const deltaY of [3,5,2,1]) el.dispatchEvent(new WheelEvent('wheel',
        {ctrlKey:true,deltaY,bubbles:true,cancelable:true}));
    });
    assert.equal(await visible(),6,'Smooth wheel burst moves one layer');
    assert.equal(await camera(),initial);
    assert.deepEqual(errors,[]);
    console.log('Hover, selection, repeated ticks, nested folds, undo, plain resize and View mode passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
