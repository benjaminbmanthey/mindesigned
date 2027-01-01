const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:1120,height:820},hasTouch:true,permissions:['clipboard-read','clipboard-write']});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3200);
    await p.goto(process.argv[2]||'http://127.0.0.1:8807/app/');
    const key=k=>p.keyboard.press(k),click=s=>p.click(s);
    const root=p.locator('.node').first(),child=p.locator('.node').nth(1);
    const copy=()=>key('Control+c'),paste=()=>key('Control+v');
    const external=text=>p.evaluate(t=>navigator.clipboard.writeText(t),text);
    await root.click();await click('#addBtn');await child.click();
    await external('First line\nSecond line');await paste();
    assert.equal(await child.innerText(),'First line\nSecond line');
    await copy();await root.click();await paste();
    assert.equal(await root.innerText(),'First line\nSecond line');
    await key('Control+z');assert.equal(await root.innerText(),'Main Theme');
    await root.click({button:'right'});await key('End');
    await external(' & more');await paste();await key('Enter');
    assert.equal(await root.innerText(),'Main Theme & more');
    await child.click();
    await p.evaluate(async()=>{
      const canvas=document.createElement('canvas');
      canvas.width=100;canvas.height=60;
      const ctx=canvas.getContext('2d');ctx.fillStyle='orange';ctx.fillRect(0,0,100,60);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve));
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
    });
    await paste();await child.locator('img').waitFor();
    assert.equal(await child.innerText(),'First line\nSecond line');
    await copy();
    await p.waitForFunction(async()=>await navigator.clipboard.readText()==='First line\nSecond line');
    await root.click();await paste();await root.locator('img').waitFor();
    assert.equal(await root.innerText(),'First line\nSecond line');
    await key('Control+z');assert.equal(await root.locator('img').count(),0);
    await root.click({button:'right'});await click('#insertButton');await click('#pasteContent');
    await root.locator('img').waitFor();await key('Escape');
    assert.equal(await root.locator('img').count(),0);
    assert.deepEqual(errors,[]);assert(!await p.isVisible('#errorBanner'));
    console.log('External multiline text, in-node insertion, clipboard image, cross-node caption and image, undo, menu paste and cancel passed');
  }finally{await browser.close()}
})();