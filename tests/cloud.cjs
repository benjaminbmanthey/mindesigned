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
    await p.click('#accountButton');
    await p.click('[data-account='+(key?'login':'create')+']');
    await p.waitForSelector('[data-account=logout]:enabled');
    await p.click('[aria-label="Close account"]');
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
    await p.waitForSelector('#cloudNew:enabled');
  }
  const close=p=>p.click('[aria-label="Close cloud maps"]');
  const saved=p=>p.getByText('Saved to cloud',{exact:true}).waitFor();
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
    await panel(a);
    await a.fill('#cloudTitle','Ocean');
    await a.click('#cloudNew');
    await saved(a);
    await close(a);
    await a.reload();
    await a.locator('.node').first().waitFor();
    await panel(a);
    await a.waitForSelector('#cloudUpdate:visible');
    let {maps:[item],token}= (await api(a,{action:'list'})).body;
    const doc=(await api(a,{action:'open',token,...item})).body;
    assert.equal(doc.nodeList[0].text,'Ocean notes');
    console.log('Saved and retrieved');
    const {p:b}=await device(credential,true);
    await panel(b);
    await b.click('#cloudList button:first-child');
    await b.click('#confirmOpen');
    await b.getByText('Ocean notes',{exact:true}).first().waitFor();
    await panel(b);
    await b.fill('#cloudTitle','Ocean revised');
    await b.click('#cloudUpdate');
    await saved(b);
    console.log('Second browser opened and updated');
    await a.click('#cloudUpdate');
    await a.getByText(/cloud copy changed or was removed/i).waitFor();
    assert.equal((await api(a,{action:'delete',token,...item})).status,409);
    const current=(await api(a,{action:'list'})).body.maps[0];
    assert.equal(current.title,'Ocean revised');
    const {p:other}=await device();
    const outside=(await api(other,{action:'list'})).body;
    assert.deepEqual(outside.maps,[]);
    for(const action of ['open','update','delete']){
      assert.equal((await api(other,{action,...current,token:outside.token,doc})).status,409);
    }
    assert.equal((await api(other,{action:'create',token,doc,title:'Wrong account'})).status,401);
    console.log('Ownership and stale-write protections passed');
    if(!live){
      const large=structuredClone(doc);
      large.nodeList[0].image={src:'x'.repeat(900000)};
      const result=await api(a,{action:'create',doc:large,title:'Parts',token});
      assert.equal(result.status,200);
      assert.deepEqual((await api(a,{action:'open',...result.body,token})).body,large);
      await api(a,{action:'delete',...result.body,token});
      assert.equal((await api(a,{action:'create',doc:{...doc,edgeList:[{}]},title:'Invalid',token})).status,400);
    }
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
