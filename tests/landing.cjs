const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
 for(const width of [1120,390]){
  const p=await browser.newPage({viewport:{width,height:width===390?900:710},hasTouch:true});
  p.setDefaultTimeout(6500);
  p.setDefaultNavigationTimeout(30000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.argv[2]||'http://127.0.0.1:8798/');
  const f=p.frameLocator('iframe'),n=f.locator('.node:visible'),work=f.getByText('Self-paced learning',{exact:true}),leaf=f.getByText('Flashcards',{exact:true});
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
  assert.equal(await n.count(),10);
  await work.tap();
  await leaf.waitFor({state:'hidden'});
  await work.tap();
  await leaf.waitFor();
  for(const style of ['Cartoon','Subway','Glow']){
    await p.getByRole('button',{name:style}).click();
    const title={Cartoon:'Life stuff',Subway:'Use cases',Glow:'My Mind'}[style];
    await f.getByText(title,{exact:true}).waitFor();
    await p.locator('figure[data-theme='+(style==='Glow'?'atoms':style.toLowerCase())+']').waitFor();
    if(style==='Subway'){
      await f.getByText('Self-paced learning',{exact:true}).waitFor();
      await f.getByText('Flashcards',{exact:true}).waitFor();
      await f.locator('.station').first().waitFor();
      assert.equal(await f.locator('.station').count(),8);
      assert.equal(await f.locator('.node img').count(),2);
    }else{
      const photos=f.locator('.node img');
      await f.locator('.node[data-look='+(style==='Glow'?'atoms':'cartoon')+'] img').first().waitFor();
      assert.equal(await photos.count(),2);
      for(const photo of await photos.all()){
        assert(await photo.evaluate(async img=>{await img.decode();return img.naturalWidth>img.width}));
        if(width===390)await photo.tap();else await photo.click();
        const enlarged=f.locator('#imageViewer[open] img');
        await enlarged.waitFor();
        assert.equal(await enlarged.getAttribute('src'),await photo.getAttribute('src'));
        await enlarged.click();
        await enlarged.waitFor({state:'hidden'});
      }
    }
    assert.equal(await n.count(),style==='Subway'?10:13);
  }
  assert(await p.locator('#gif').isHidden());
  await p.getByRole('button',{name:'Play animation'}).click();
  await p.getByRole('button',{name:'Pause animation'}).click();
  await p.getByRole('button',{name:'Play animation'}).waitFor();
  assert.equal(await n.evaluateAll(els=>els.filter(el=>getComputedStyle(el).opacity==='1').length),13);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 const loop=await browser.newPage({viewport:{width:1100,height:730},reducedMotion:'no-preference'});
 const url=process.argv[2]||'http://127.0.0.1:8798/';
 const demo=loop.frameLocator('iframe');
 const topics=demo.locator('.node');
 const count=()=>topics.evaluateAll(els=>els.filter(n=>Number(getComputedStyle(n).opacity)>.8).length);
 await loop.goto(url,{waitUntil:'domcontentloaded'});
 await topics.first().waitFor();
 let completed=0;
 for(const key of ['subway','cartoon','atoms','subway']){
   await loop.locator('figure[data-theme='+key+']').waitFor({timeout:12000});
   await loop.waitForTimeout(1100);
   const early=await count();
   assert(early>0 && early<13,key+' starts with only the first topics');
   if(completed===3)break;
   await loop.waitForTimeout(5700);
   assert.equal(await count(),key==='subway'?10:13);
   completed++;
 }
 await demo.getByText('Use cases',{exact:true}).click();
 assert.equal(await count(),10);
 await loop.getByRole('button',{name:'Play animation'}).waitFor();
 await loop.getByRole('button',{name:'Subway'}).click();
 await demo.locator('.station').first().waitFor();
 assert.equal(await count(),10);
 await loop.close();
 const quiet=await browser.newPage({reducedMotion:'reduce'});
 await quiet.goto(url);
 const still=quiet.frameLocator('iframe').locator('.node');
 await still.first().waitFor();
 assert.equal(await still.evaluateAll(els=>els.filter(n=>getComputedStyle(n).opacity==='1').length),10);
 await quiet.getByRole('button',{name:'Play animation'}).waitFor();
 await quiet.close();
 console.log('Glowing map, Subway and Cartoon loop, click takeover and reduced motion passed');
 }finally{await browser.close()}
})();
