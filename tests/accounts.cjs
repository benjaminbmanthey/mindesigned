const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const {sandbox}=await import('./account-sandbox.mjs');
  let swap;
  const site=await sandbox(0,async info=>{if(swap && info.options?.user) await swap();});
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(6000);
    const cdp=await p.context().newCDPSession(p);
    await cdp.send('WebAuthn.enable');
    const add=()=>cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'usb',
      hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    const first=await add();
    const click=s=>p.locator(s).click();
    const status=p.locator('#accountDialog [role=status]');
    const action=async name=>{
      await click('[data-account='+name+']');
      await p.waitForFunction(()=>!document.querySelector('[data-account=login]').disabled,null,{timeout:8000});
      console.log(name,await status.innerText());
    };
    await p.goto(site.origin+'/app/');
    await p.locator('.node').waitFor();
    await p.mouse.click(30,30,{delay:610});
    await click('#filesButton');await click('#accountButton');
    await action('create');
    const signed=await status.innerText();
    assert.match(signed,/Signed in as Map .*1 passkey$/);
    const session=(await p.context().cookies()).find(c=>c.name==='__Host-md-session');
    assert.ok(session?.httpOnly && session.secure && session.sameSite==='Strict');
    await action('logout');
    assert.equal(site.sql.prepare('select count(*) n from sessions').get().n,0);
    await action('login');
    assert.equal(await status.innerText(),signed);
    assert.equal(site.sql.prepare('select count(*) n from challenges').get().n,0);
    const profile=async data=>p.evaluate(async body=>{
      const result=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      return {status:result.status,body:await result.json()};
    },data);
    const {profileGuard}=(await profile({action:'status'})).body;
    const data={action:'profile',username:'ProfileA',displayName:'Example'};
    assert.equal((await profile(data)).status,401);
    assert.equal((await profile({...data,profileGuard,username:'bad name'})).status,400);
    assert.equal((await profile({...data,profileGuard,displayName:'@fake'})).status,400);
    assert.equal((await profile({...data,profileGuard})).status,200);
    assert.equal((await profile({...data,profileGuard,username:'profileA'})).body.username,'profileA');
    // Swap virtual security keys after fresh verification, before registration.
    swap=async()=>{
      await cdp.send('WebAuthn.removeVirtualAuthenticator',first);
      await add();
      swap=null;
    };
    await action('backup');
    assert.match(await status.innerText(),/2 passkeys/);
    await action('logout');
    await action('login');
    assert.match(await status.innerText(),/2 passkeys/);
    const second=await browser.newPage();
    await second.goto(site.origin+'/app/');
    const check=q=>q.evaluate(async()=>await (await fetch('/api/account',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'status'})})).json());
    assert.deepEqual(await check(second),{name:null});
    const post=(action,headers={})=>second.request.post(site.origin+'/api/account',{
      headers:{origin:site.origin,'sec-fetch-site':'same-origin',...headers},
      data:{action,credential:{id:'invalid'}}
    });
    assert.equal((await post('create',{origin:'https://example.invalid'})).status(),403);
    assert.equal((await post('backup')).status(),403);
    assert.equal((await post('login')).status(),200);
    site.sql.exec('UPDATE challenges SET expires=0');
    assert.equal((await post('finish')).status(),403);
    assert.equal((await post('login')).status(),200);
    assert.equal((await post('finish')).status(),403);
    assert.equal(site.sql.prepare('SELECT count(*) n FROM challenges').get().n,0);
    assert.equal((await post('finish')).status(),403);
    site.sql.exec('UPDATE sessions SET expires=0');
    assert.deepEqual(await check(p),{name:null});
    assert.equal((await profile({...data,profileGuard})).status,401);
    assert.deepEqual(errors,[]);
    console.log('Virtual passkeys, backup, session isolation, revocation and expiry passed');
  }finally{await browser.close();site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});