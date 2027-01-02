const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:900,height:760}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(4000);
    await p.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const menu=p.locator('#mapTools');
    await p.locator('.node').first().waitFor();
    await p.mouse.move(170,670);await p.mouse.down();
    await menu.waitFor();await p.mouse.up();
    await p.click('#themeButton');await p.click('#themeCollection summary');
    async function checkArc(id){
      const boxes=await p.locator('#'+id+' .topicAction:visible').evaluateAll((buttons,id)=>{
        const parent=document.querySelector('[aria-controls="'+id+'"]');
        return buttons.map(b=>{
          const {x,y,right,bottom}=b.getBoundingClientRect();
          return {x,y,right,bottom,match:parent.closest('#mapTools[data-look=subway]') ? getComputedStyle(b).borderTopColor==='rgb(51, 143, 10)' : getComputedStyle(b).backgroundColor===getComputedStyle(parent).backgroundColor};
        });
      },id);
      assert(boxes.length>=3);
      for(const [i,b] of boxes.entries()){
        assert(b.match && b.x>=0 && b.y>=0 && b.right<=p.viewportSize().width && b.bottom<=p.viewportSize().height,JSON.stringify({id,b}));
        for(const a of boxes.slice(0,i))
          assert(a.right<=b.x+1 || b.right<=a.x+1 || a.bottom<=b.y+1 || b.bottom<=a.y+1,JSON.stringify({id,a,b}));
      }
    }
    const looks=new Set();
    for(const theme of ['clarity','structure','branching','mudmap','subway','atoms','timeline','cartoon']){
      await p.click('[data-theme='+theme+']');
      assert.ok(await p.isVisible('#themes'));
      const style=await p.locator('.fan .categories button:first-child').evaluateAll(buttons=>buttons.map(b=>{
        const s=getComputedStyle(b);
        return [s.backgroundColor,s.borderRadius,s.borderBottomColor,s.borderBottomWidth];
      }));
      assert.equal(style.length,4);
      if(theme!=='subway')for(const item of style) assert.deepEqual(item,style[0]);
      const stem=await menu.locator('.stems path').first().getAttribute('d');
      looks.add(JSON.stringify([style[0],stem]));
      await p.click('#filesButton');
      await checkArc('fileActions');
      if(theme==='cartoon' && new URL(p.url()).hostname==='127.0.0.1'){
        // Exercise menu lengths normally available with an account and a backup.
        for(const id of ['accountButton','shareMap','recoverMap']){
          await p.locator('#'+id).evaluate(b=>b.hidden=false);
          await checkArc('fileActions');
        }
      }
      const box=await p.locator('#fileActions').boundingBox();
      const rect=await menu.boundingBox();
      assert.ok(box.y>=0 && rect.y+rect.height<=760);
      if(process.env.MAP_SHOTS) await p.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-menu-'+theme+'.png',
        clip:{x:rect.x-6,y:box.y-6,width:rect.width+12,height:rect.y+rect.height-box.y+12}});
      await p.click('#themeButton');
      if(!await p.isVisible('[data-theme=clarity]')) await p.click('#themeCollection summary');
    }
    assert.equal(looks.size,8);
    await p.keyboard.press('Escape');
    await p.locator('.node').first().click({delay:620});
    await p.click('#insertButton');
    assert.equal(await p.locator('#pickImage').evaluate(el=>getComputedStyle(el).borderTopWidth),'4px');
    await p.click('#styleButton');
    await checkArc('typeStyles');
    for(const width of [390,320]){
      await p.setViewportSize({width,height:680});
      await p.waitForTimeout(100);
      await checkArc('typeStyles');
    }
    assert.deepEqual(errors,[]);
    assert.equal(await p.isVisible('#errorBanner'),false);
    console.log('Eight distinct themes, live switching, four menu styles and long-press Insert passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
