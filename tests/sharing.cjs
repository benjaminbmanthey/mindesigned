const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const site=await (await import('./account-sandbox.mjs')).sandbox();
  const browser=await chromium.launch({channel:'msedge'});
  const errors=[];
  async function files(p){
    if(!await p.isVisible('#mapTools')) await p.mouse.click(32,40,{delay:610});
    if(!await p.isVisible('#fileActions')) await p.click('#filesButton');
  }
  async function device(mobile=false){
    const p=await browser.newPage(mobile ? {viewport:{width:390,height:780},hasTouch:true,isMobile:true} : {});
    p.setDefaultTimeout(6500);
    p.on('pageerror',e=>errors.push(e.message));
    const c=await p.context().newCDPSession(p);
    await c.send('WebAuthn.enable');
    await c.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'usb',
      hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    await p.goto(site.origin+'/app/');
    await p.locator('.node').first().waitFor();
    await files(p);
    await p.click('#accountButton');
    await p.click('[data-account=create]');
    await p.waitForSelector('[data-account=logout]:enabled');
    await p.click('[aria-label="Close account"]');
    return p;
  }
  async function rename(p,username,displayName,taken=false){
    await files(p);
    await p.click('#accountButton');
    await p.fill('#profileForm [name=username]',username);
    await p.fill('#profileForm [name=displayName]',displayName);
    await p.click('#profileForm button');
    await p.locator('#accountDialog [role=status]').filter({hasText:taken?'already taken':'Saved'}).waitFor();
    await p.click('[aria-label="Close account"]');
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
  const saved=p=>p.getByText('Saved ✓',{exact:true}).waitFor({timeout:12000});
  const node=(p,i)=>p.locator('.node').nth(i);
  async function change(p,i,text){
    await node(p,i).click({button:'right'});
    await p.locator('[contenteditable=true]').fill(text);
    await p.keyboard.press('Enter');
  }
  async function openMap(p){
    await panel(p);
    await p.click('#cloudList button:first-child');
    await p.click('#confirmOpen');
    if(!await p.isDisabled('#toggleMode')) await p.keyboard.press('Escape');
    await p.waitForSelector('#presence');
  }
  const info=async p=>(await api(p,{action:'list'})).body;
  let a;
  try{
    a=await device();
    await change(a,0,'Outline');
    for(const [i,title] of ['Budget','Confidential item'].entries()){
      await node(a,i).click();
      await a.click('#addBtn');
      await change(a,i+1,title);
    }
    await node(a,1).click({button:'right'});
    await a.click('#styleButton');
    await a.click('#protectBranch');
    const password='a disposable fixture phrase';
    await a.fill('#branchPassword',password);
    await a.fill('#repeatPassword',password);
    await a.click('#unlockAction');
    await a.waitForSelector('[data-locked]');
    assert.equal(await a.locator('.node').count(),2);
    await a.reload();
    await a.click('[data-locked]');
    await a.fill('#branchPassword','incorrect password');
    await a.click('#unlockAction');
    await a.getByText(/Incorrect password/).waitFor();
    await a.fill('#branchPassword',password);
    await a.click('#unlockAction');
    await a.getByText('Confidential item',{exact:true}).waitFor();
    await change(a,1,'Confidential revised');
    assert.equal(await a.isDisabled('#filesButton'),true);
    const local=await a.evaluate(()=>new Promise(resolve=>{
      const req=indexedDB.open("mindesigned");
      req.onsuccess=()=>{
        const current=req.result.transaction("maps").objectStore("maps").get("current");
        current.onsuccess=()=>resolve(JSON.stringify(current.result));
      };
    }));
    assert.ok(!local.includes("Confidential") && !local.includes(password));
    await a.click('#finishLock');
    await a.waitForSelector('[data-locked]');
    await node(a,0).click();
    await a.click('#addBtn');
    await change(a,2,'Schedule');
    await files(a);
    const download=a.waitForEvent('download');
    await a.click('#downloadMap');
    const bytes=await require('node:fs/promises').readFile(await (await download).path(),'utf8');
    assert.ok(!bytes.includes('Confidential') && !bytes.includes(password));
    assert.ok(JSON.parse(bytes).nodeList[1].sealed.data);
    await a.click('#saveMap');
    await a.fill('#cloudTitle','Test team');
    await a.click('#cloudNew:enabled');
    await saved(a);
    const b=await device(),c=await device(true);
    await rename(a,'DemoOwner','Test Owner');
    await rename(b,'demoowner','Test Editor',true);
    await rename(b,'DemoEditor','Test Editor');
    await rename(c,'DemoReader','Test Reader');
    assert.equal((await info(b)).username,'DemoEditor');
    const owner=await info(a),editor=await info(b),viewer=await info(c),map=owner.maps[0];
    const doc=(await api(a,{action:'open',...map,token:owner.token})).body;
    assert.equal(doc.nodeList.length,3);
    assert.ok(!JSON.stringify(doc).includes('Confidential') && !JSON.stringify(doc).includes(password));
    assert.equal((await api(c,{action:'open',...map,token:viewer.token})).status,409);
    console.log('Reload, incorrect password, edit, encrypted cloud save and private default passed');
    await files(a);
    await a.click('#shareMap');
    for(const [member,role] of [[editor.code,'editor'],[viewer.code,'viewer']]){
      await a.fill('#invite input',role==='editor'?'@demoEDITOR':member);
      await a.selectOption('#invite select',role);
      await a.click('#invite button');
      await a.locator('#members').getByText(role==='editor'?'Test Editor (@DemoEditor)':'Test Reader (@DemoReader)').waitFor();
    }
    await a.click('[aria-label="Close sharing"]');
    await openMap(b);
    await openMap(c);
    await a.locator('#presence').filter({hasText:'editor'}).waitFor();
    await a.locator('#presence').filter({hasText:'Test Editor (@DemoEditor)'}).waitFor();
    await rename(b,'NewEditor','Renamed Editor');
    await b.keyboard.press('Escape');
    await a.locator('#presence').filter({hasText:'Renamed Editor (@NewEditor)'}).waitFor();
    assert.equal((await info(b)).maps[0].role,'editor');
    assert.equal((await api(a,{action:'grant',id:map.id,token:owner.token,member:'DemoEditor',role:'viewer'})).status,404);
    console.log('Profile uniqueness, invitation by name, presence and retained access passed');
    assert.equal(await c.isDisabled('#toggleMode'),true);
    assert.equal((await api(c,{action:'update',...map,doc,token:viewer.token})).status,409);
    assert.equal((await api(b,{action:'grant',...map,member:viewer.code,role:'editor',token:editor.token})).status,403);
    assert.equal((await api(b,{action:'delete',...map,token:editor.token})).status,409);
    console.log('Role enforcement, invitation and presence passed');
    await Promise.all([change(a,0,'Revised outline'),change(b,2,'Revised schedule')]);
    for(const p of [a,b,c]){
      await p.getByText('Revised outline',{exact:true}).waitFor({timeout:12000});
      await p.getByText('Revised schedule',{exact:true}).waitFor({timeout:12000});
    }
    console.log('Simultaneous edits propagated to both editors and viewer');
    await c.keyboard.press('Escape');
    await c.click('[data-locked]');
    await c.fill('#branchPassword',password);
    await c.click('#unlockAction');
    await c.getByText('Confidential revised',{exact:true}).waitFor();
    assert.equal(await c.isVisible('#removeLock'),false);
    await c.click('#discardLock');
    assert.equal((await api(a,{action:'revoke',id:map.id,member:viewer.code,token:owner.token})).status,200);
    assert.equal((await info(c)).maps.length,0);
    await c.getByText(/Access ended/).waitFor();
    assert.deepEqual(errors,[]);
    console.log('Viewer unlock and revocation passed');
    await Promise.all([change(a,0,'First draft'),change(b,0,'Second draft')]);
    const detached=await Promise.race([a,b].map(async p=>{
      await p.getByText(/Changes overlap/).waitFor({timeout:8500});
      return p;
    }));
    assert.equal(await node(detached,0).innerText(),detached===a?'First draft':'Second draft');
    const latest=(await info(a)).maps[0];
    const final=(await api(a,{action:'open',...latest,token:owner.token})).body;
    assert.equal(final.nodeList[0].text,detached===a?'Second draft':'First draft');
    console.log('Conflicting text preserved locally without overwriting cloud');
    await detached.click('[data-locked]');
    await detached.fill('#branchPassword',password);
    await detached.click('#unlockAction');
    detached.once('dialog',d=>d.accept());
    await detached.click('#removeLock');
    await detached.waitForSelector('#vaultBar',{state:'hidden'});
    await detached.getByText('Confidential revised',{exact:true}).waitFor();
    assert.equal(await detached.locator('.node').count(),4);
    assert.deepEqual(errors,[]);
    console.log('Explicit password removal restored subtree');
  }catch(e){
    console.log(errors,await a?.locator('body').innerText());
    throw e;
  }finally{await browser.close();site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
