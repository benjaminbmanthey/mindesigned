const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({hasTouch:true,viewport:{width:1100,height:720}});
    p.setDefaultTimeout(5500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const node=i=>p.locator('.node').nth(i),key=k=>p.keyboard.press(k);
    const grip=p.locator('#widthGrip'),add=p.locator('#addBtn'),child=node(1);
    const field=p.getByRole('textbox',{name:'Node text'});
    const width=async n=>(await n.boundingBox()).width;
    const session=await p.context().newCDPSession(p);
    async function drag(dx,touch=false,cancel=false){
      const box=await grip.boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      if(touch){
        const send=(type,points)=>session.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:points});
        await send('Start',[{x,y}]);await send('Move',[{x:x+dx,y}]);await send(cancel?'Cancel':'End',[]);
      }else{
        await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y,{steps:6});
        if(cancel)await key('Escape');
        await p.mouse.up();
      }
    }
    await node(0).click();await add.click();await add.click();
    assert.equal(await child.textContent(),'');
    assert.ok(await width(child)>40);
    await child.click({button:'right'});
    const first='One two three four five six seven eight';
    await p.keyboard.type(first);await key('Alt+Enter');
    assert.ok(await field.isVisible());
    await p.keyboard.type('Second line');await key('Enter');
    assert.equal(await child.innerText(),first+'\nSecond line');
    const initial=await child.boundingBox();
    await drag(52);
    const smaller=await child.boundingBox();
    assert.ok(smaller.width<initial.width-80 && smaller.height>initial.height);
    assert.equal(await child.innerText(),first+'\nSecond line');
    await key('Control+z');assert.equal(await width(child),initial.width);
    await key('Control+y');assert.equal(await width(child),smaller.width);
    await drag(-44,true,true);assert.equal(await width(child),smaller.width);
    await drag(-50,true);assert.ok(await width(child)>smaller.width+80);
    await node(2).click({modifiers:['Shift']});
    const before=await width(node(2));
    await drag(-25);assert.ok(await width(node(2))>before+40);
    const final=await width(child);
    const [d]=await Promise.all([p.waitForEvent('download'),key('Control+s')]);
    const doc=JSON.parse(await fs.readFile(await d.path(),'utf8'));
    assert.equal(doc.nodeList[2].text,'');
    assert.ok(doc.nodeList[1].wrapWidth>0);
    await p.getByText('Saved on this device',{exact:true}).waitFor();
    await p.reload();await child.waitFor();
    assert.equal(await width(child),final);
    assert.equal(await child.innerText(),first+'\nSecond line');
    await child.click();await grip.dblclick();
    assert.equal(await width(child),initial.width);
    await p.mouse.click(22,22,{delay:620});
    await p.locator('#filesButton').click();
    await p.locator('#mapFile').setInputFiles({name:'wrap.mindesigned',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
    await p.locator('#confirmOpen').click();
    await p.locator('#fileDialog').waitFor({state:'hidden'});await key('Escape');
    assert.equal(await width(child),final);
    assert.equal(await node(2).innerText(),'');
    await node(2).click({button:'right'});await p.locator('#insertButton').click();
    await p.locator('#imageFile').setInputFiles({name:'sample.png',mimeType:'image/png',
      buffer:await p.screenshot({clip:{x:0,y:0,width:180,height:90}})});
    await node(2).locator('img').waitFor();await key('Enter');
    assert.ok(await width(node(2))>=180);
    assert.equal(await p.locator('#errorBanner').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Blank nodes, Alt+Enter, mouse, touch, cancel, grouped width, history, reload and reset passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
