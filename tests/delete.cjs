const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try {
    for(const touch of [false,true]){
      const page=await browser.newPage({hasTouch:touch,viewport:{width:1100,height:720}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
      page.setDefaultTimeout(2500);
      await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
      const node=i=>page.locator('.node').nth(i);
      const add=page.locator('#addBtn'), minus=page.locator('#deleteBtn');
      const tap=el=>touch?el.tap():el.click();
      const check=async(n,links)=>{
        assert.equal(await page.locator('.node').count(),n);
        assert.equal(await page.locator('#links path').count(),links);
        assert.equal(await page.locator('#errorBanner').isVisible(),false);
        assert.deepEqual(errors,[]);
      };
      await tap(node(0));
      assert.equal(await minus.isVisible(),false);
      await tap(add);
      await tap(node(1));
      const a=await add.boundingBox(), b=await minus.boundingBox();
      assert.equal(a.x,b.x);
      assert.ok(b.y>a.y+a.height);
      for(const control of [add,minus]){
        const box=await control.boundingBox();
        assert.equal(box.width,36);
        assert.equal(box.height,36);
        assert.equal(await control.evaluate(el=>getComputedStyle(el).borderWidth),'0px');
      }
      await tap(minus);
      await check(1,0);
      assert.equal(await add.isVisible() || await minus.isVisible(),false);
      await page.keyboard.press('Control+z');
      await check(2,1);
      await page.keyboard.press('Control+y');
      await check(1,0);
      await page.keyboard.press('Control+z');
      await tap(node(0));
      await tap(add);
      await tap(node(1));
      await tap(add);
      await tap(node(3));
      await tap(add);
      await check(5,4);
      await node(1).dblclick();
      await check(5,2);
      await tap(minus);
      assert.match(await page.locator('#confirmDelete').innerText(),/3 nodes/);
      const dialog=page.locator('#deleteDialog');
      const box=await dialog.boundingBox();
      assert.ok(box.height<=44 && box.width<210);
      await page.mouse.click(60,60);
      assert.equal(await dialog.isVisible(),false);
      await check(5,2);
      await tap(minus);
      await tap(page.getByText('Cancel',{exact:true}));
      await check(5,2);
      await tap(minus);
      await tap(page.locator('#confirmDelete'));
      await check(2,1);
      await page.keyboard.press('Control+z');
      await check(5,2);
      await node(1).dblclick();
      await check(5,4);
      await page.mouse.click(60,60);
      assert.equal(await minus.isVisible(),false);
      console.log(touch?'Emulated taps passed':'Mouse passed');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
