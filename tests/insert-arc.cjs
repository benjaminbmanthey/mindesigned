const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:900,height:720},hasTouch:true});
    page.setDefaultTimeout(4000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(process.argv[2]||'http://127.0.0.1:8804/menus/');
    const tile=page.locator('.insertArc button:visible');
    await tile.first().waitFor();
    const verify=async count=>{
      assert.equal(await tile.count(),count);
      const metrics=await tile.evaluateAll(buttons=>buttons.map(el=>{
        const r=el.getBoundingClientRect();
        const panel=el.closest('#insertPanel').getBoundingClientRect();
        return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,
          inBounds:r.left>=0 && r.right<=innerWidth && r.top>=panel.top-1 && r.bottom<=panel.bottom+1 &&
            r.top>=0 && r.bottom<=innerHeight,
          matching:getComputedStyle(el).backgroundColor===getComputedStyle(document.getElementById('insertButton')).backgroundColor};
      }));
      for(const [i,r] of metrics.entries()){
        assert(r.inBounds && r.matching,JSON.stringify(r));
        for(const prev of metrics.slice(0,i)){
          assert(r.x>=prev.right || prev.x>=r.right || r.y>=prev.bottom || prev.y>=r.bottom);
        }
      }
      if(count===7)assert(Math.abs(metrics[0].y-metrics.at(-1).y)>30);
      assert(Math.abs(metrics[0].y-metrics[(count-1)/2].y)>50);
    };
    await verify(7);
    await page.hover('#pickImage');
    assert.equal(await page.locator('#insertCaption').textContent(),'Image');
    const png=await page.screenshot({clip:{x:0,y:0,width:100,height:60}});
    await page.locator('#imageFile').setInputFiles({name:'test.png',mimeType:'image/png',buffer:png});
    await page.locator('#removeImage').waitFor();
    for(const width of [900,390,320]){
      await page.setViewportSize({width,height:width===320?568:730});
      await page.waitForTimeout(300);
      if(process.env.MAP_SHOTS)await page.screenshot({path:process.env.MAP_SHOTS+'/menu'+width+'9.png'});
      await verify(9);
    }
    assert.deepEqual(errors,[]);
    console.log('Insert colour, caption, arc, separation and screen bounds passed');
  }finally{await browser.close()}
})();