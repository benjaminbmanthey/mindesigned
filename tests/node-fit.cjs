const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:1080,height:780},hasTouch:true});
    p.setDefaultTimeout(5000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto('http://127.0.0.1:8791/app/');
    const root=p.locator('.node').first(),field=p.getByRole('textbox',{name:'Node text'});
    const vertical=p.locator('#heightGrip'),px=p.locator('#pixels'),key=s=>p.keyboard.press(s);
    const edit=()=>root.click({button:'right'});
    const h=async()=>(await root.boundingBox()).height;
    const drag=async dy=>{
      const b=await vertical.boundingBox();
      const x=b.x+b.width/2,y=b.y+b.height/2;
      await p.mouse.move(x,y);await p.mouse.down();
      await p.mouse.move(x,y+dy,{steps:5});await p.mouse.up();
    };
    await edit();await key('Control+Shift+8');
    for(const line of ['First entry that wraps around to several lines of text','Second entry','Third entry','Last entry']){
      await p.keyboard.insertText(line);await key('Enter');
    }
    await key('Enter');await field.waitFor({state:'hidden'});
    assert.equal(await root.locator('li').count(),4);
    const natural=await h();
    const inside=await root.evaluate(el=>{
      const b=el.getBoundingClientRect(),r=Math.min(b.width/2,b.height/2,parseFloat(getComputedStyle(el).borderTopLeftRadius));
      return [...el.querySelectorAll('li')].every(li=>{
        const line=li.getBoundingClientRect();
        const x=line.left-parseFloat(getComputedStyle(li).fontSize)*1.1;
        return [line.top,line.bottom].every(y=>Math.hypot(Math.max(0,b.left+r-x),Math.max(0,b.top+r-y,y-b.bottom+r))<r);
      });
    });
    assert.ok(inside,'First and last markers fit the curved border');
    if(process.env.MAP_SHOTS) await p.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-fit.png',clip:{x:320,y:220,width:440,height:340}});
    await drag(45);assert.ok(await h()>=natural+86);
    await key('Control+z');assert.equal(await h(),natural);
    await key('Control+y');assert.ok(await h()>=natural+86);
    await p.getByText('Saved on this device',{exact:true}).waitFor();
    await p.reload();await root.click();assert.ok(await h()>=natural+86);
    await drag(-120);assert.equal(await h(),natural);
    await vertical.dblclick();assert.equal(await h(),natural);
    const cdp=await p.context().newCDPSession(p);
    async function touch(cancel){
      const box=await vertical.boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      const dispatch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
      await dispatch('Start',[{x,y}]);
      await dispatch('Move',[{x,y:y+30}]);
      await dispatch(cancel?'Cancel':'End',[]);
    }
    await touch(true);assert.equal(await h(),natural);
    await touch(false);assert.ok(await h()>=natural+56);
    await vertical.dblclick();
    await p.mouse.move(60,60);
    await p.mouse.wheel(0,12000);
    await p.waitForFunction(()=>document.querySelector('.node').getBoundingClientRect().width<0.1);
    await key('Control+z');
    await p.waitForFunction(()=>document.querySelector('.node').getBoundingClientRect().width>100);
    console.log('Bullets, touch height, cancel, undo/redo, reset and deep node shrink passed');
    await edit();await key('Control+Shift+8');await field.fill('Live preview');await key('Control+a');
    await p.getByRole('button',{name:'Font',exact:true}).click();
    await px.click();await key('Control+a');await p.keyboard.type('33.5');
    assert.equal(await px.inputValue(),'33.5');
    assert.equal(await field.locator('font').first().evaluate(el=>el.style.fontSize),'33.5px');
    assert.ok(await px.evaluate(el=>el===document.activeElement));
    await px.fill('0.001');
    assert.equal(await field.locator('font').first().evaluate(el=>el.style.fontSize),'0.001px');
    await p.mouse.click(22,22);
    assert.equal(await root.locator('font').first().evaluate(el=>el.style.fontSize),'0.001px');
    await p.getByText('Saved on this device',{exact:true}).waitFor();
    await p.reload();await root.waitFor();
    await edit();
    const text='Large label '.repeat(8500).trim();
    await field.fill(text);await p.mouse.click(10,10);
    await field.waitFor({state:'hidden'});
    assert.equal((await root.textContent()).length,text.length);
    await p.getByText('Saved on this device',{exact:true}).waitFor();
    await p.reload();await root.waitFor();
    assert.equal((await root.textContent()).length,text.length);
    const [download]=await Promise.all([p.waitForEvent('download'),key('Control+s')]);
    const doc=JSON.parse(await fs.readFile(await download.path(),'utf8'));
    assert.ok(doc.nodeList[0].text===text);
    assert.deepEqual(errors,[]);
    console.log('Live decimal preview and long label save, reload and export passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
