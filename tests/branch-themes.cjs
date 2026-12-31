const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:1500,height:900},hasTouch:true});
    p.setDefaultTimeout(4000);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await p.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const at=s=>p.locator(s),node=i=>at('.node').nth(i),click=s=>at(s).click();
    const key=k=>p.keyboard.press(k),away=()=>p.mouse.click(16,16);
    const look=i=>node(i).getAttribute('data-look');
    async function label(i,name){
      await node(i).click({button:'right'});
      await at('[contenteditable=true]').fill(name);
      await key('Enter');
    }
    async function choose(i,theme){
      await node(i).click({button:'right'});
      await click('#branchButton');
      await click(theme?'#branchPanel [data-theme='+theme+']':'#inheritTheme');
      assert.equal(await at('#textTools').getAttribute('data-look'),await look(i));
      await away();
    }
    const shot=async name=>{
      if(process.env.MAP_SHOTS) await p.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-'+name+'.png'});
    };
    await label(0,'Project');
    for(const [i,parent,name] of [[1,0,'Roadmap'],[2,1,'Design'],[3,1,'Build'],[4,0,'Ideas'],[5,4,'Sketch'],[6,4,'Draw']]){
      await node(parent).click();await click('#addBtn');await label(i,name);
    }
    await choose(1,'timeline');
    assert.equal(await at('.timeMark').count(),2);
    assert.equal(await look(2),'timeline');assert.equal(await look(4),'clarity');
    await choose(4,'cartoon');
    assert.equal(await at('.inkFace').count(),3);
    await shot('mix');
    await key('Control+z');assert.equal(await look(4),'clarity');
    await key('Control+y');assert.equal(await look(4),'cartoon');
    await node(4).dblclick();assert.equal(await node(5).isVisible(),false);
    await node(4).dblclick();assert.equal(await node(5).isVisible(),true);
    await node(4).click();await click('#addBtn');await away();
    assert.equal(await look(7),'cartoon');
    await choose(5,'mudmap');await choose(4,'structure');
    assert.equal(await look(5),'mudmap');assert.equal(await look(6),'structure');
    await choose(5,null);assert.equal(await look(5),'structure');
    await p.getByText('Saved on this device',{exact:true}).waitFor();
    await p.reload();await node(1).waitFor();
    assert.equal(await look(1),'timeline');assert.equal(await look(5),'structure');
    const [d]=await Promise.all([p.waitForEvent('download'),key('Control+s')]);
    const doc=JSON.parse(await fs.readFile(await d.path(),'utf8'));
    assert.equal(doc.nodeList[1].branchTheme,'timeline');assert.equal(doc.nodeList[5].branchTheme,undefined);
    for(const theme of ['atoms','branching','clarity','subway','presentation','mudmap','cartoon']){
      await choose(4,theme);
      assert.equal(await look(6),theme);
      assert.equal(await at('.timeMark').count(),2);
      await shot('mix-'+theme);
    }
    await node(4).click({button:'right'});await click('#branchButton');
    await click('#branchPanel [data-theme=atoms]');await key('Escape');
    assert.equal(await look(4),'cartoon');
    await node(4).click({delay:650});
    await at('#branchButton').tap();await shot('branch-panel');
    assert.equal(await at('#branchPanel [data-theme=cartoon]').getAttribute('aria-pressed'),'true');
    await key('Escape');
    await node(0).click({button:'right'});
    assert.equal(await at('#branchButton').isVisible(),false);
    assert.equal(await at('#branchPanel').isVisible(),false);await key('Escape');
    await p.mouse.click(25,25,{delay:650});await click('#themeButton');await click('#themeCollection summary');
    for(const theme of ['atoms','branching','subway','timeline','presentation','cartoon','clarity']){
      await click('[data-theme='+theme+']');
      assert.equal(await look(4),'cartoon');
      assert.equal(await look(1),'timeline');
      assert.equal(await look(0),theme);
      assert.equal(await at('#links [id^=edge-]').count(),7);
    }
    await key('Escape');
    await choose(4,null);await choose(1,null);
    assert.equal(await at('.timeMark,.inkFace').count(),0);
    assert.deepEqual(errors,[]);
    assert.equal(await at('#errorBanner').isVisible(),false);
    console.log('Branch layouts, overrides, new children, inheritance, undo, reload and file data passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
