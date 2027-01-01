const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const live=process.argv.includes('--live');
  const site=live ? {origin:'https://mindesigned.com',close(){}} :
    await (await import('./account-sandbox.mjs')).sandbox();
  const browser=await chromium.launch({channel:'msedge'});
  const errors=[];
  async function files(p){
    if(!await p.isVisible('#mapTools')) await p.mouse.click(32,40,{delay:610});
    if(!await p.isVisible('#fileActions')) await p.click('#filesButton');
  }
  async function device(key,mobile=false){
    const p=await browser.newPage(mobile ? {viewport:{width:390,height:780},hasTouch:true,isMobile:true} : {});
    p.setDefaultTimeout(6500);
    p.on('pageerror',e=>errors.push(e.message));
    const c=await p.context().newCDPSession(p);
    await c.send('WebAuthn.enable');
    const {authenticatorId}=await c.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'usb',
      hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    if(key) await c.send('WebAuthn.addCredential',{authenticatorId,credential:key});
    await p.goto(site.origin+'/app/');
    await p.locator('.node').first().waitFor();
    await files(p);
    if(key && !live){
      await p.click('#shareMap');
      assert.equal(await p.textContent('#accountHeading'),'Sign in to share');
      await p.click('[data-account=login]');
      await p.waitForSelector('#shareDialog[open]');
      await p.click('[aria-label="Close sharing"]');
    }else{
      await p.click('#accountButton');
      await p.click('[data-account='+(key?'login':'create')+']');
      await p.waitForSelector('[data-account=logout]:enabled');
      await p.click('[aria-label="Close account"]');
    }
    const credential=(await c.send('WebAuthn.getCredentials',{authenticatorId})).credentials[0];
    if(live && !key) console.log('Test account',Buffer.from(credential.userHandle,'base64').toString());
    return {p,credential};
  }
  async function api(p,data){
    return p.evaluate(async body=>{
      const res=await fetch('/api/maps',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      return {status:res.status,body:await res.json()};
    },data);
  }
  async function panel(p){
    await files(p);
    await p.click('#cloudButton');
    await p.waitForSelector('#fromDevice:enabled');
  }
  const close=p=>p.click('[aria-label="Close cloud maps"]');
  const saved=p=>p.getByText('Saved ✓',{exact:true}).waitFor({timeout:12000});
  async function edit(p,text){
    await p.locator('.node').first().click({button:'right'});
    await p.locator('[contenteditable=true]').fill(text);
    await p.keyboard.press('Enter');
    await p.waitForFunction(()=>!document.querySelector('#saveStatus').classList.contains('confirmed'));
  }
  async function logout(p){
    await files(p);
    await p.click('#accountButton');
    await p.click('[data-account=logout]');
    await p.waitForSelector('[data-account=login]:enabled');
    assert.equal((await api(p,{action:'list'})).status,401);
  }
  try{
    const {p:a,credential}=await device();
    await a.locator('.node').first().click({button:'right'});
    await a.locator('[contenteditable=true]').fill('Ocean notes');
    await a.keyboard.press('Enter');
    await files(a);
    assert.deepEqual(await a.locator('#fileActions button:visible').allTextContents(),
      ['New','Open','Save','Save as','Download','Account','Share']);
    await a.click('#saveMap');
    await a.waitForSelector('#cloudNew:enabled');
    await a.fill('#cloudTitle','Ocean');
    await a.click('#cloudNew');
    await saved(a);
    await a.reload();
    await a.locator('.node').first().waitFor();
    if(!live){
      await a.context().setOffline(true);
      await edit(a,'Offline change');
      await a.getByText(/Offline .*saved locally/).waitFor();
      await a.context().setOffline(false);
      await saved(a);
      console.log('Offline edit resumed');
      await a.route('**/api/maps',r=>r.abort());
      await edit(a,'Waiting for network');
      await a.getByText(/retrying cloud save/).waitFor();
      await a.unroute('**/api/maps');
      await a.reload();
      await saved(a).catch(async err=>{console.log('Reload status',await a.locator('#saveStatus').textContent());throw err;});
      const resumed=(await api(a,{action:'list'})).body;
      assert.equal((await api(a,{action:'open',...resumed.maps[0],token:resumed.token})).body.nodeList[0].text,'Waiting for network');
      console.log('Pending save restored across reload');
      let release,started;
      const blocked=new Promise(resolve=>release=resolve);
      const sent=new Promise(resolve=>started=resolve);
      await a.route('**/api/maps',async route=>{
        if(route.request().postDataJSON().action==='update'){started();await blocked;}
        await route.continue();
      });
      await edit(a,'In transit');
      await Promise.race([sent,a.waitForTimeout(5500).then(()=>{throw Error('No upload');})]);
      await edit(a,'Latest change');
      release();
      await saved(a);
      await a.unroute('**/api/maps');
      const latest=(await api(a,{action:'list'})).body;
      assert.equal((await api(a,{action:'open',...latest.maps[0],token:latest.token})).body.nodeList[0].text,'Latest change');
      console.log('Queued edits saved');
    }
    await edit(a,'Ocean draft');
    await saved(a);
    let {maps:[item],token}= (await api(a,{action:'list'})).body;
    const doc=(await api(a,{action:'open',token,...item})).body;
    assert.equal(doc.nodeList[0].text,'Ocean draft');
    console.log('Saved and retrieved');
    const {p:b}=await device(credential,true);
    await files(b);
    for(const button of await b.locator('#fileActions button:visible').all()){
      const box=await button.boundingBox();
      assert.ok(box.x>=0 && box.x+box.width<=390 && box.y>=0 && box.y+box.height<=780);
    }
    if(process.env.MAP_SHOTS && !live) await b.screenshot({path:process.env.MAP_SHOTS+'/mindesigned-autosave-menu.png'});
    await panel(b);
    await b.click('#cloudList button:first-child');
    await b.click('#confirmOpen');
    await b.getByText('Ocean draft',{exact:true}).first().waitFor();
    await edit(b,'Ocean revised');
    await saved(b);
    console.log('Second browser opened and updated');
    await edit(a,'Conflicting draft');
    await a.getByText(/cloud copy changed/i).waitFor({timeout:10000});
    assert.equal((await api(a,{action:'delete',token,...item})).status,409);
    const current=(await api(a,{action:'list'})).body.maps[0];
    assert.equal(current.title,'Ocean');
    assert.equal((await api(a,{action:'open',token,...current})).body.nodeList[0].text,'Ocean revised');
    await files(a);
    await a.click('#saveAs');
    await a.waitForSelector('#cloudNew:enabled');
    await a.fill('#cloudTitle','Spare');
    await a.click('#cloudNew');
    await saved(a);
    assert.equal((await api(a,{action:'list'})).body.maps.length,2);
    await panel(a);
    await a.locator('#cloudList>div').filter({hasText:'Spare'}).locator('button:last-child').click();
    await a.getByText('Confirm delete',{exact:true}).click();
    await a.getByText(/Cloud copy deleted/).waitFor();
    const {p:other}=await device();
    const outside=(await api(other,{action:'list'})).body;
    assert.deepEqual(outside.maps,[]);
    for(const action of ['open','update','delete']){
      assert.equal((await api(other,{action,...current,token:outside.token,doc})).status,409);
    }
    assert.equal((await api(other,{action:'create',token,doc,title:'Wrong account'})).status,401);
    console.log('Ownership and stale-write protections passed');
    if(!live){
      const tour={...doc,version:4,tour:[doc.nodeList[0].id]};
      const savedTour=await api(a,{action:'create',doc:tour,title:'Presentation',token});
      assert.equal(savedTour.status,200);
      assert.deepEqual((await api(a,{action:'open',...savedTour.body,token})).body,tour);
      await api(a,{action:'delete',...savedTour.body,token});
      for(const invalid of [[],['missing'],[...tour.tour,...tour.tour]]){
        assert.equal((await api(a,{action:'create',doc:{...tour,tour:invalid},title:'Invalid',token})).status,400);
      }
      console.log('Presentation cloud round trip and invalid sequence checks passed');
      const mesh=structuredClone(doc);
      mesh.version=3;
      mesh.nodeList[0].image={name:'plane.obj',width:200,height:145,bare:false,
        src:'data:model/obj;base64,'+Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n').toString('base64')};
      const modelSave=await api(a,{action:'create',doc:mesh,title:'Mesh',token});
      assert.equal(modelSave.status,200);
      assert.deepEqual((await api(a,{action:'open',...modelSave.body,token})).body,mesh);
      await api(a,{action:'delete',...modelSave.body,token});
      const large=structuredClone(doc);
      large.nodeList[0].text='Long label '.repeat(85000);
      large.nodeList[0].minHeight=124;
      const result=await api(a,{action:'create',doc:large,title:'Parts',token});
      assert.equal(result.status,200);
      assert.deepEqual((await api(a,{action:'open',...result.body,token})).body,large);
      await api(a,{action:'delete',...result.body,token});
      assert.equal((await api(a,{action:'create',doc:{...doc,edgeList:[{}]},title:'Invalid',token})).status,400);
    }
    await panel(b);
    await b.click('#cloudList button:last-child');
    await b.getByText('Confirm delete',{exact:true}).click();
    await b.getByText(/Cloud copy deleted/).waitFor();
    assert.deepEqual((await api(a,{action:'list'})).body.maps,[]);
    if(!live) assert.equal(site.sql.prepare('SELECT count(*) n FROM map_parts').get().n,0);
    await close(a);await close(b);
    for(const p of [a,b,other]) await logout(p);
    assert.deepEqual(errors,[]);
    console.log('Delete, sign-out and anonymous denial passed');
  }finally{await browser.close();site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
