const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  const p=await browser.newPage({viewport:{width:1080,height:740},hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(3500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const at=s=>p.locator(s),click=s=>at(s).click(),key=k=>p.keyboard.press(k);
  const menu=()=>p.mouse.click(28,32,{delay:620});
  const open=async()=>{await menu();await click('#themeButton');await click('#themeCollection summary');await click('#presentationButton')};
  const url=process.argv[2]||'http://127.0.0.1:8804/';
  await p.goto(url+'presentation/');
  const stops=at('#tourStops>div');
  await at('#tourPlan').waitFor();
  assert.equal(await stops.count(),0);
  assert(await at('#tourPlay').isDisabled());
  const topic=text=>at('.node').filter({hasText:text}).first();
  const center=async el=>{
    const r=await el.boundingBox();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  };
  async function drag(el,slot,touch=false){
    const start=await center(el);
    const r=await at('#tourStops').boundingBox();
    const y=slot===0 ? r.y+6 : r.y+r.height-8,x=r.x+r.width/2;
    if(touch){
      const c=await p.context().newCDPSession(p);
      const send=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      await send('touchStart',[start]);
      await send('touchMove',[{x,y}]);
      await send('touchEnd',[]);await c.detach();
    }else{
      await p.mouse.move(start.x,start.y);await p.mouse.down();
      await p.mouse.move(x,y,{steps:8});await p.mouse.up();
    }
    await p.waitForTimeout(120);
  }
  const titles=()=>at('#tourStops>div>button:first-of-type').allTextContents();
  await drag(topic('People'),0);
  await drag(topic('Clues'),1);
  await drag(stops.first(),1);
  assert.deepEqual(await titles(),['Clues','People']);
  await drag(topic('Places'),0);
  assert.deepEqual(await titles(),['Places','Clues','People']);
  await stops.first().getByLabel("Remove stop").click();
  await click('#tourPlay');await key('Space');
  assert.match(await at('#tourPosition').textContent(),/People/);
  await key('ArrowLeft');await key('Home');
  assert.equal(await at('#tourPosition').textContent(),'Overview');
  await key('Escape');
  await click('#tourClear');
  await p.setViewportSize({width:390,height:820});await p.waitForTimeout(150);
  await drag(topic('People'),0,true);
  await drag(topic('Clues'),1,true);
  await drag(stops.last(),0,true);
  assert.deepEqual(await titles(),['Clues','People']);
  await p.setViewportSize({width:1080,height:740});
  await click('#tourPlay');
  assert.match(await at('#tourPosition').textContent(),/Clues/);
  await click('#tourNext');await click('#tourNext');await click('#tourDone');
  await click('#demoTour');assert.equal(await stops.count(),2);
  await p.emulateMedia({reducedMotion:'no-preference'});
  await click('#tourPlay');
  await p.evaluate(()=>Promise.all(document.querySelector('#world').getAnimations().map(a=>a.finished)));
  await key('ArrowRight');
  const [start,before,mid,afterMid,end]=await p.evaluate(()=>{
    const el=document.querySelector('#world'),anim=el.getAnimations()[0];
    anim.pause();
    const samples=[0,.45,.5,.55,1].map(t=>{
      anim.currentTime=t*anim.effect.getTiming().duration;
      const {a,e,f}=new DOMMatrix(getComputedStyle(el).transform);
      return {s:a,x:(innerWidth/2-e)/a,y:(innerHeight/2-32-f)/a};
    });
    anim.finish();
    return samples;
  });
  assert(mid.s<Math.min(start.s,end.s)*.85);
  // An earlier two-leg animation stood still between 45% and 55%.
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  assert(distance(before,mid)>distance(start,end)*.025);
  assert(distance(mid,afterMid)>distance(start,end)*.025);
  await p.waitForFunction(()=>!document.querySelector('#world').getAnimations({subtree:true}).length);
  await key('ArrowLeft');await key('Escape');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.goto(url+'app/');
  await at('.node').first().waitFor();
  await at('.node').first().click();await click('#addBtn');
  await open();
  assert.equal(await stops.count(),0);
  await at('#tourAdd').selectOption({index:1});
  await at('#tourAdd').selectOption({index:1});
  await stops.first().locator('button').first().press('Alt+ArrowDown');
  await click('#tourDone');
  async function download(){
    const [d]=await Promise.all([p.waitForEvent('download'),key('Control+s')]);
    return JSON.parse(await fs.readFile(await d.path(),'utf8'));
  }
  const doc=await download();
  assert.deepEqual(doc.tour,['2','1']);
  await key('Control+z');assert.equal((await download()).tour,undefined);
  await key('Control+y');assert.deepEqual((await download()).tour,doc.tour);
  await menu();await click('#filesButton');
  await at('#mapFile').setInputFiles({name:'tour.mindesigned',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  await click('#confirmOpen');await at('#fileDialog').waitFor({state:'hidden'});await key('Escape');
  await open();assert.equal(await stops.count(),2);
  await click('#tourPlay');await key('Escape');await click('#tourClose');
  const after=await download();
  assert.deepEqual(after.view,doc.view);assert.deepEqual(after.tour,doc.tour);
  assert.deepEqual(errors,[]);assert(!await at('#errorBanner').isVisible());
  console.log('Mouse and touch topic drops, drag reorder, keyboard, undo, redo, file round trip and camera restore passed');
 }finally{await browser.close()}
})();