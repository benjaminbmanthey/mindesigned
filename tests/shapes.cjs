const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1050,height:700},hasTouch:true});
    page.setDefaultTimeout(2500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const node=i=>page.locator('.node').nth(i);
    const menu=page.getByRole('toolbar',{name:'Node style'});
    const button=name=>menu.getByRole('button',{name,exact:true});
    const key=k=>page.keyboard.press(k);
    const away=()=>page.mouse.click(32,32);
    const session=await page.context().newCDPSession(page);
    const hold=async(i,touch=false)=>{
      const b=await node(i).boundingBox();
      const x=b.x+b.width/2,y=b.y+4;
      if(touch){
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        await menu.waitFor();
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{
        await page.mouse.move(x,y);
        await page.mouse.down();
        await menu.waitFor();
        await page.mouse.up();
      }
      assert.equal(await button('Puffy cloud').isVisible(),false);
    };
    const more=()=>button('Shape').click();
    const cloud=async i=>assert.equal(await node(i).locator('.cloudFace').count(),1);
    await hold(0);
    await more();
    await button('Puffy cloud').click();
    await button('Colour').click();
    await menu.getByLabel('Node fill',{exact:true}).fill('#e2f0ff');
    await menu.getByLabel('Node border',{exact:true}).fill('#295985');
    await button('Border').click();
    await button('Thick').click();
    if(process.env.TEMP) await page.screenshot({path:process.env.TEMP+'/mm-cloud.png',clip:{x:310,y:100,width:430,height:380}});
    await away();
    await cloud(0);
    await key('Control+z');
    assert.equal(await node(0).locator('.cloudFace').count(),0);
    await key('Control+y');
    await cloud(0);
    await node(0).click({delay:600});
    await page.getByRole('textbox',{name:'Node text'}).fill('Cloud');
    await key('Enter');
    await cloud(0);
    await page.locator('#addBtn').click();
    await page.locator('#addBtn').click();
    await cloud(1);await cloud(2);
    for(const i of [1,2]){
      assert.equal(await node(i).evaluate(el=>el.style.getPropertyValue('--node-border')),'#295985');
      assert.equal(await node(i).evaluate(el=>el.style.getPropertyValue('--node-border-w')),
        await node(0).evaluate(el=>el.style.getPropertyValue('--node-border-w')));
    }
    await node(1).click();
    await node(2).click({modifiers:['Shift']});
    await hold(1,true);
    await button('Apply last node style').tap();
    await away();
    await cloud(1);await cloud(2);
    await hold(0);
    if(process.env.TEMP) await page.screenshot({path:process.env.TEMP+'/mm-quick.png',clip:{x:390,y:190,width:480,height:300}});
    await more();
    for(const shape of ['Oval','Rectangle','Rounded rectangle','Pill']){
      await button(shape).click();
      assert.equal(await node(0).locator('.cloudFace').count(),0);
    }
    await key('Escape');
    await cloud(0);
    await hold(0);
    await more();
    await button('Reset').click();
    await away();
    assert.equal(await node(0).locator('.cloudFace').count(),0);
    await cloud(1);await cloud(2);
    assert.equal(await page.locator('#errorBanner').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Perimeter and centre holds, touch, shapes, undo, reuse, siblings and reset passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
