const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const url=process.argv[2] || 'http://127.0.0.1:8791/app/';
    const errors=[];
    async function start(context){
      const p=await context.newPage();
      p.setDefaultTimeout(4500);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
      await p.goto(url);
      await p.locator('.node').first().waitFor();
      return p;
    }
    const context=await browser.newContext({viewport:{width:1100,height:760}});
    let page=await start(context);
    const root=()=>page.locator('.node').first();
    const click=id=>page.locator('#'+id).click();
    const title='Ocean ideas '+String.fromCodePoint(0x1f30a);
    const saved=()=>page.getByText('Saved on this device',{exact:true}).waitFor();
    async function edit(text){
      await root().click({button:'right'});
      await page.locator('[contenteditable=true]').fill(text);
      await page.keyboard.press('Enter');
    }
    async function files(){
      if(!await page.locator('#mapTools').isVisible()) await page.mouse.click(42,85,{delay:590});
      if(!await page.locator('#fileActions').isVisible()) await click('filesButton');
    }
    async function download(){
      await files();
      const [d]=await Promise.all([page.waitForEvent('download'),click('downloadMap')]);
      assert.ok(await page.locator('#fileActions').isVisible());
      assert.match(d.suggestedFilename(),/\.mindesigned$/);
      return JSON.parse(await fs.readFile(await d.path(),'utf8'));
    }
    async function choose(doc){
      await files();
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('openMap')]);
      await picker.setFiles({name:'map.mindesigned',mimeType:'application/json',
        buffer:Buffer.from(typeof doc==='string'?doc:JSON.stringify(doc))});
    }
    await edit(title);
    await saved();
    await click('addBtn');
    const child=page.locator('.node').nth(1);
    await child.click({button:'right'});
    await click('insertButton');
    await page.locator('#imageFile').setInputFiles({name:'sample.png',mimeType:'image/png',
      buffer:await page.screenshot({clip:{x:0,y:0,width:80,height:50}})});
    await child.locator('img').waitFor();
    await click('borderToggle');
    await page.keyboard.press('Enter');
    await child.hover();
    await page.mouse.wheel(0,-120);
    await page.waitForFunction(()=>Number(document.querySelectorAll('.node')[1].style.getPropertyValue('--node-scale'))>1);
    await root().dblclick();
    await saved();
    await page.reload();
    await page.getByText('Restored from this device',{exact:true}).waitFor();
    assert.equal(await root().innerText(),title);
    assert.equal(await child.isVisible(),false);
    await root().dblclick();
    await child.locator('img').waitFor();
    assert.equal(await child.locator('img').evaluate(el=>el.naturalWidth),80);
    await root().click({button:'right'});
    await page.keyboard.press('Control+b');
    await page.keyboard.press('Control+k');
    await page.locator('#linkURL').fill('https://example.org/');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.mouse.click(42,85,{delay:600});
    await click('themeButton');
    await page.locator('#themeCollection summary').click();
    await page.locator('[data-theme=structure]').click();
    await page.locator('#themeCollection summary').click();
    await page.locator('#backgroundButton').click();
    await page.locator('#canvasColour').fill('#eaeafe');
    await saved();
    const original=await download();
    assert.equal(original.theme,'structure');
    assert.equal(original.background,'#eaeafe');
    assert.equal(original.nodeList[0].marks[0].style.href,'https://example.org/');
    assert.ok(original.nodeList[1].sizeScale>1);
    assert.match(original.nodeList[1].image.src,/^data:image\/png;base64,/);
    assert.equal(original.nodeList[1].image.bare,true);
    assert.ok(!('selectedIds' in original));
    page=await start(await browser.newContext({viewport:{width:390,height:700},hasTouch:true}));
    await edit('Keep this');
    await saved();
    await choose(original);
    await page.locator('#confirmOpen').waitFor();
    await click('cancelOpen');
    assert.ok(await page.locator('#fileActions').isVisible());
    assert.equal(await root().innerText(),'Keep this');
    for(const mutate of [
      d=>d.view.scale=0,d=>d.view.panX='bad',d=>d.view.panY=1e30,
      d=>d.background='url(https://example.org/)',d=>d.version=99,d=>d.nodeList[1].id='1',d=>d.edgeList[0].parent='2',
      d=>d.nodeList[0].children=[],d=>d.nodeList[0].sides.right.children.push('2'),
      d=>d.nodeList[0].marks[0].style.href='javascript:alert(1)',
      d=>d.nodeList[1].image.src='https://example.org/x.png',
      d=>d.nodeList[1].image.src='data:image/png;base64,iVBORw0KGgo=',
      d=>d.nodeList[0].x=1e100,d=>d.nodeList[0].text={}]){
      const bad=structuredClone(original); mutate(bad);
      await choose(bad);
      await page.getByText(/Cannot open this map/).waitFor();
      await click('cancelOpen');
      assert.equal(await root().innerText(),'Keep this');
    }
    await choose('{bad');
    await page.getByText(/Cannot open this map/).waitFor();
    await click('cancelOpen');
    await choose(original);
    await click('confirmOpen');
    await saved();
    assert.ok(await page.locator('#fileActions').isVisible());
    await page.reload();
    await page.locator('.node img').waitFor();
    assert.equal(await page.locator('#viewport').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(234, 234, 254)');
    assert.deepEqual(await download(),original);
    await files();
    await click('recoverMap');
    await click('confirmOpen');
    await saved();
    assert.equal(await root().innerText(),'Keep this');
    // The account-enabled Files menu can cover the root after a restore.
    await page.keyboard.press('Escape');
    await edit('Undo me');
    await page.keyboard.press('Control+z');
    await saved();
    await page.reload();
    await root().waitFor();
    assert.equal(await root().innerText(),'Keep this');
    const other=await start(page.context());
    await edit('Newer save');
    await saved();
    page=other;
    await edit('Stale tab');
    await page.getByText(/Newer map in another tab/).waitFor();
    assert.equal((await download()).nodeList[0].text,'Stale tab');
    page=await start(other.context());
    assert.equal(await root().innerText(),'Newer save');
    // Damage only the synthetic current record inside this disposable test profile.
    await page.evaluate(()=>new Promise((resolve,reject)=>{
      const req=indexedDB.open('mindesigned');
      req.onsuccess=()=>{
        const tx=req.result.transaction('maps','readwrite');
        tx.objectStore('maps').put({version:900},'current');
        tx.oncomplete=()=>{req.result.close();resolve();};
        tx.onabort=()=>reject(tx.error);
      };
    }));
    await page.reload();
    await page.getByText(/Recovered the previous map/).waitFor();
    assert.equal(await root().innerText(),title);
    const [copy]=await Promise.all([page.waitForEvent('download'),page.keyboard.press('Control+s')]);
    assert.deepEqual(JSON.parse(await fs.readFile(await copy.path(),'utf8')),original);
    const blocked=await browser.newContext();
    await blocked.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:null}));
    page=await start(blocked);
    await edit('No storage');
    await page.getByText(/Not saved here/).waitFor();
    assert.equal((await download()).nodeList[0].text,'No storage');
    assert.deepEqual(errors,[]);
    console.log('Autosave, offline files, media, validation, restore, undo, conflicts and storage failure passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
