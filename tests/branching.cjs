const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:1150,height:790},hasTouch:true});
    p.setDefaultTimeout(3500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const node=i=>p.locator('.node').nth(i);
    const menu=async()=>{
      // After narrowing the viewport, a branch can occupy the former corner.
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      const point=await p.evaluate(()=>{
        for(let y=22;y<innerHeight;y+=40) for(let x=19;x<innerWidth;x+=40){
          if(document.elementFromPoint(x,y)?.id==='viewport') return [x,y];
        }
      });
      assert.ok(point,'Blank space to hold');
      await p.mouse.click(...point,{delay:600});
      await p.locator('#mapTools').waitFor();
    };
    const theme=async key=>{
      await menu();
      await p.locator('#themeButton').click();
      await p.locator('#themeCollection summary').click();
      await p.locator('[data-theme='+key+']').click();
      await p.keyboard.press('Escape');
    };
    const add=()=>p.locator('#addBtn').click();
    const name=async(i,text)=>{
      await node(i).click({button:'right'});
      await p.getByRole('textbox',{name:'Node text'}).fill(text);
      await p.keyboard.press('Enter');
    };
    await name(0,'School Garden');
    await add();await add();
    await theme('branching');
    await node(0).click();
    const topics=[
      ['Harvest','Recipes','Market','Seeds'],
      ['Planting','Herbs','Flowers','Fruit'],
      ['Soil','Compost','Mulch'],
      ['Water','Rain tank','Drip lines'],
      ['Wildlife','Birds','Bees','Butterflies'],
      ['Budget','Tools','Donations'],
      ['Design','Paths','Beds','Shade'],
      ['Learning','Science','Art'],
      ['People','Families','Students','Staff']
    ];
    for(let i=2;i<topics.length;i++) await add();
    let count=topics.length+1;
    for(const [i,[topic,...leaves]] of topics.entries()){
      await name(i+1,topic);
      for(const leaf of leaves){
        await node(i+1).click();
        await add();
        await name(count++,leaf);
      }
    }
    await p.mouse.click(12,12);
    await menu();await p.click('#controlButton');await p.locator('#recenter').click();
    await p.keyboard.press('Escape');
    await p.locator('#saveStatus:empty').waitFor({state:'attached',timeout:5000});
    if(process.env.TEMP) await p.screenshot({path:process.env.TEMP+'/branch-review.png'});
    assert.equal(await p.locator('.limb').count(),count-1);
    const colours=await p.locator('.limb').evaluateAll(els=>els.map(el=>el.getAttribute('fill')));
    assert.equal(new Set(colours).size,topics.length);
    assert.equal(colours[0],colours[1]);
    const path=p.locator('#edge-2');
    const pt=await path.evaluate(el=>{
      const q=el.getPointAtLength(el.getTotalLength()*.5).matrixTransform(el.getScreenCTM());
      return [q.x,q.y];
    });
    await p.touchscreen.tap(...pt);
    await p.locator('#lineColoursButton').click();
    await p.locator('#lineColour').fill('#147080');
    await p.mouse.click(10,10);
    assert.equal(await p.locator('.limb[fill="#147080"]').count(),4);
    await node(1).dblclick();
    assert.equal(await p.locator('.limb').count(),count-4);
    await p.keyboard.press('Control+z');
    assert.equal(await p.locator('.limb').count(),count-1);
    await p.getByText('Saved on this device',{exact:true}).waitFor();
    await p.reload();
    await p.locator('.branchRoot').waitFor();
    assert.equal(await p.locator('.limb').count(),count-1);
    const download=async()=>{
      const [d]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Control+s')]);
      return JSON.parse(await fs.readFile(await d.path(),'utf8'));
    };
    const saved=await download();
    assert.equal(saved.theme,'branching');
    assert.equal(await node(0).locator('.cloudFace').count(),0);
    assert.equal(await node(0).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
    await theme('mudmap');
    assert.equal(await p.locator('path.spoke').count(),count-1);
    assert.equal(await p.locator('.limb').count(),0);
    assert.equal(await p.locator('#edge-2').evaluate(el=>getComputedStyle(el).stroke),'rgb(20, 112, 128)');
    assert.ok(await p.locator('.node').evaluateAll(els=>els.every(el=>Math.abs(new DOMMatrix(getComputedStyle(el).transform).b)<0.001)));
    assert.equal((await download()).theme,'mudmap');
    await theme('clarity');
    assert.equal(await p.locator('.limb,.brainAccent,.twig').count(),0);
    const before=await download();
    assert.deepEqual(before.nodeList,saved.nodeList);
    assert.deepEqual(before.edgeList,saved.edgeList);
    await theme('branching');
    const box=await node(1).boundingBox();
    await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await p.mouse.down();await p.mouse.move(box.x+box.width/2+12,box.y+box.height/2+28,{steps:5});await p.mouse.up();
    const moved=await node(1).boundingBox();
    assert.ok(Math.abs(moved.y+moved.height/2-box.y-box.height/2-28)<1);
    await p.setViewportSize({width:360,height:650});
    await menu();await p.click('#controlButton');await p.locator('#recenter').click();
    assert.ok(await p.locator('.node').evaluateAll(els=>els.every(el=>{
      const r=el.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight;
    })));
    assert.equal(await p.locator('#errorBanner').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Branching theme, touch connector, editing, collapse, undo, persistence, reversible layout, drag and fit passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
