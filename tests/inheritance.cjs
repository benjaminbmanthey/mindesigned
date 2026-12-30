const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1350,height:840}});
    page.setDefaultTimeout(3000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const node=i=>page.locator('.node').nth(i);
    const key=k=>page.keyboard.press(k);
    const btn=name=>page.getByRole('button',{name,exact:true});
    const edit=async i=>{
      await node(i).click({button:'right'});
      await page.getByRole('textbox',{name:'Node text'}).waitFor();
    };
    const add=page.locator('#addBtn');
    const style=i=>node(i).evaluate(el=>{
      const font=el.querySelector('font');
      return {
        tags:[...el.querySelectorAll('b,i,u,s,sub,sup')].map(n=>n.localName),
        colour:font && getComputedStyle(font).color,
        size:font && getComputedStyle(font).fontSize,
        face:font && getComputedStyle(font).fontFamily,
        highlight:getComputedStyle(el).backgroundColor
      };
    });
    await node(0).click();
    await add.click();
    const plain=await style(1);
    await edit(0);
    for(const shortcut of ['Control+b','Control+i','Control+u','Control+Shift+x']) await key(shortcut);
    await btn('Font').click();
    await btn('Font family').click();
    await btn('Georgia').click();
    await page.locator('#pixels').fill('23.5');
    await key('Enter');
    await btn('Colour').click();
    await page.locator('#ink .palette').fill('#2563da');
    await page.locator('#marker .palette').fill('#ffed80');
    await btn('Style').click();
    await page.getByTitle('Superscript').click();
    await key('Enter');
    const original=await style(0);
    assert.equal(original.colour,'rgb(37, 99, 218)');
    assert.ok(original.tags.includes('sup'));
    assert.deepEqual(await style(1),plain);
    await add.click({modifiers:['Shift']});
    assert.deepEqual(await style(2),original);
    await key('Control+z');
    await key('Control+y');
    assert.deepEqual(await style(2),original);
    await edit(2);
    await page.keyboard.type('Child');
    await key('Enter');
    assert.equal(await node(2).innerText(),'Child');
    assert.deepEqual(await style(2),original);
    await add.click();
    assert.deepEqual(await style(3),original);
    await edit(0);
    await btn('Colour').click();
    await page.locator('#ink .palette').fill('#c93535');
    await key('Enter');
    await add.click();
    assert.equal((await style(4)).colour,'rgb(201, 53, 53)');
    assert.deepEqual(await style(2),original);
    assert.deepEqual(await style(3),original);
    await edit(2);
    await key('Control+i');
    await key('Enter');
    assert.ok(!(await style(2)).tags.includes('i'));
    assert.deepEqual(await style(3),original);
    assert.ok((await style(0)).tags.includes('i'));
    await page.mouse.click(22,22,{delay:590});
    await page.locator('#filesButton').click();
    await page.locator('#newMap').click();
    await page.locator('#confirmOpen').click();
    await page.locator('#fileDialog').waitFor({state:'hidden'});
    await edit(0);
    await key('Home');
    await key('Control+Shift+ArrowRight');
    await key('Control+b');
    await btn('Colour').click();
    await page.locator('#ink .palette').fill('#2563da');
    await key('Control+k');
    await page.locator('#linkURL').fill('https://example.org/');
    await key('Enter');
    await key('End');
    await key('Control+Shift+ArrowLeft');
    await key('Control+i');
    await btn('Colour').click();
    await page.locator('#ink .palette').fill('#c93535');
    await btn('Style').click();
    await page.getByTitle('Subscript').click();
    await key('Enter');
    assert.equal(await node(0).locator('a').count(),1);
    await add.click();
    assert.equal(await node(1).locator('a').count(),0);
    assert.deepEqual((await style(1)).tags,['b','i','sub']);
    assert.equal((await style(1)).colour,'rgb(201, 53, 53)');
    assert.equal(await page.locator('#errorBanner').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('One-time inheritance, rename, history and independent generations passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
