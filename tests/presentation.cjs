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
  const url=process.argv[2]||'http://127.0.0.1:8806/';
  await p.goto(url+'presentation/');
  const stops=at('#tourStops>div');
  await stops.first().waitFor();
  assert.equal(await stops.count(),29);
  await click('#tourPlay');await key('Space');
  assert.match(await at('#tourPosition').textContent(),/Places/);
  await key('ArrowLeft');await key('Home');
  assert.equal(await at('#tourPosition').textContent(),'Overview');
  await key('Escape');
  await click('#tourCustom');await click('#tourClear');
  for(const text of ['People','Clues']){
    const box=await at('.node').filter({hasText:text}).first().boundingBox();
    await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  }
  assert.equal(await stops.count(),2);
  await stops.first().getByLabel('Move down').click();
  await click('#tourAuto');assert.equal(await stops.count(),29);
  await click('#tourCustom');assert.equal(await stops.count(),2);
  await click('#tourPlay');
  assert.match(await at('#tourPosition').textContent(),/Clues/);
  await click('#tourNext');await click('#tourNext');await click('#tourDone');
  await click('#demoTour');assert.equal(await stops.count(),2);
  await p.goto(url+'app/');
  await at('.node').first().waitFor();
  await at('.node').first().click();await click('#addBtn');
  await open();
  assert.equal(await stops.count(),2);
  await click('#tourCustom');await click('#tourClear');
  await at('#tourAdd').selectOption({index:1});
  await at('#tourAdd').selectOption({index:1});
  await stops.first().getByLabel('Move down').click();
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
  console.log('Automatic progression, topic picking, manual order, keyboard, undo, redo, file round trip and camera restore passed');
 }finally{await browser.close()}
})();