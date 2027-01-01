const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
 for(const width of [1120,390]){
  const p=await browser.newPage({viewport:{width,height:width===390?900:710},hasTouch:true});
  p.setDefaultTimeout(4000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.argv[2]||'http://127.0.0.1:8798/');
  const f=p.frameLocator('iframe'),n=f.locator('.node:visible'),work=f.getByText('Work',{exact:true}),leaf=f.getByText('Deep focus',{exact:true});
  await work.waitFor();
  await p.waitForTimeout(350);
  if(process.env.MAP_SHOTS)await p.screenshot({path:process.env.MAP_SHOTS+'/outline'+width+'.png'});
  const start=await work.boundingBox(),child=await leaf.boundingBox();
  await p.mouse.move(start.x+start.width/2,start.y+start.height/2);
  await p.mouse.down();
  await p.mouse.move(start.x+start.width/2-60,start.y+start.height/2-45,{steps:8});
  await p.mouse.up();
  const dx=(await work.boundingBox()).x-start.x;
  console.log(width,dx,await n.count(),errors);
  assert(dx<-4 && dx>-55);
  assert(Math.abs((await leaf.boundingBox()).x-child.x-dx)<1);
  assert.equal(await n.count(),13);
  await work.tap();
  await leaf.waitFor({state:'hidden'});
  await work.tap();
  await leaf.waitFor();
  for(const style of ['Cartoon','Subway','Glow']){
    await p.getByRole('button',{name:style}).click();
    await work.waitFor();
    if(style==='Subway'){
      await f.locator('.station').first().waitFor();
      assert.equal(await f.locator('.station').count(),13);
    }
    assert.equal(await n.count(),13);
  }
  await p.locator('.motion').click();
  assert(await p.locator('#gif').isHidden());
  assert.deepEqual(errors,[]);
  await p.close();
 }
 }finally{await browser.close()}
})();
