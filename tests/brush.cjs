const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:1250,height:780},hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const at=s=>p.locator(s),node=i=>at('.node').nth(i),click=s=>at(s).click();
    const key=s=>p.keyboard.press(s);
    async function download(){
      const [d]=await Promise.all([p.waitForEvent('download'),key('Control+s')]);
      return JSON.parse(await fs.readFile(await d.path(),'utf8'));
    }
    const brush=async()=>{
      await node(0).click({button:'right'});
      await click('#styleButton');
      const bounds=await at('#formatBrush').boundingBox();
      assert.ok(bounds.x>=0 && bounds.x+bounds.width<=p.viewportSize().width);
      if(process.env.MAP_SHOTS && p.viewportSize().width===360)
        await p.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-brush.png'});
      await at('#formatBrush').tap();
      await at('#brushBar').waitFor();
    };
    for(let i=0;i<3;i++){await node(0).click();await click('#addBtn');}
    await p.mouse.click(16,16);
    const doc=await download();
    const [source,link,image,blank]=doc.nodeList;
    source.appearance={shape:'cloud',border:'#335577',width:4};
    source.fill='#ffeeaa';
    source.marks=[{from:0,to:source.text.length,style:{bold:true,italic:true,color:'#882233',size:'22px'}}];
    Object.assign(link,{text:'Visit',placeholder:false,branchTheme:'structure',
      marks:[{from:0,to:5,style:{href:'https://example.org/',strike:true}}]});
    image.image={name:'pixel.png',width:90,height:60,bare:false,src:await p.evaluate(()=>document.createElement('canvas').toDataURL())};
    await p.mouse.click(30,30,{delay:650});await click('#filesButton');
    await at('#mapFile').setInputFiles({name:'brush.mindesigned',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
    await click('#confirmOpen');await at('#fileDialog').waitFor({state:'hidden'});await key('Escape');
    const popups=[];
    p.on('popup',tab=>popups.push(tab));
    await brush();
    await node(1).locator('a').click();
    assert.equal(await at('#brushBar').isVisible(),false);
    assert.equal(await node(1).locator('a').innerText(),'Visit');
    assert.equal(await node(1).locator('a').getAttribute('href'),'https://example.org/');
    assert.equal(popups.length,0);
    assert.equal(await node(1).locator('s').count(),0);
    assert.equal(await node(1).locator('b i').count()+await node(1).locator('i b').count(),1);
    assert.equal(await node(1).getAttribute('data-shape'),'cloud');
    assert.equal(await node(1).getAttribute('data-look'),'structure');
    await key('Control+z');assert.equal(await node(1).locator('s').count(),1);
    await key('Control+y');assert.equal(await node(1).locator('s').count(),0);
    await brush();await key('Escape');assert.equal(await at('#brushBar').isVisible(),false);
    await brush();await at('#repeatBrush').tap();
    await node(2).locator('img').tap();
    assert.equal(await at('#imageViewer').isVisible(),false);
    assert.ok(await at('#brushBar').isVisible());
    await node(3).tap();await click('#stopBrush');
    const saved=await download();
    for(const target of saved.nodeList.slice(1)){
      assert.deepEqual(target.appearance,source.appearance);
      assert.equal(target.fill,source.fill);
      assert.equal(target.marks[0].style.size,'22px');
    }
    assert.deepEqual(saved.nodeList[2].image,image.image);
    assert.equal(saved.nodeList[3].text,blank.text);
    assert.deepEqual(saved.edgeList,doc.edgeList);
    await p.reload();await node(3).waitFor();
    assert.equal(await node(3).getAttribute('data-shape'),'cloud');
    await p.setViewportSize({width:360,height:650});
    await brush();
    const bar=await at('#brushBar').boundingBox();
    assert.ok(bar.x>=0 && bar.x+bar.width<=360);
    await p.touchscreen.tap(20,80);
    assert.equal(await at('#brushBar').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Format brush, links, media, repeat, blank nodes, undo/redo, reload and touch passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
