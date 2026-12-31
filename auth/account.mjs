import {maps} from './maps.mjs';
import {
  generateRegistrationOptions, generateAuthenticationOptions,
  verifyRegistrationResponse, verifyAuthenticationResponse
} from '@simplewebauthn/server';

const sessionKey='__Host-md-session', flowKey='__Host-md-flow';
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
const encode=value=>new TextEncoder().encode(value);
async function digest(raw){
  const data=await crypto.subtle.digest('SHA-256',encode(raw));
  return btoa(String.fromCharCode(...new Uint8Array(data)));
}
const cookie=(name,value,age)=>name+'='+value+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+age;
const label=id=>'Map '+id.slice(0,10);
const lifetime=12*3600;

export async function handleAccount(request,db,origin){
  const headers=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  const reply=(data,status=200)=>Response.json(data,{status,headers});
  const fail=(status=400)=>reply({error:'Account request unavailable'},status);
  const url=new URL(request.url);
  if(!db || url.origin!==origin) return fail(404);
  if(request.method!=='POST' || request.headers.get('Origin')!==origin ||
    request.headers.get('Content-Type')!=='application/json' ||
    request.headers.get('Sec-Fetch-Site')!=='same-origin') return fail(403);
  const length=Number(request.headers.get('Content-Length'));
  const cloud=url.pathname==='/api/maps';
  if(!length || length>(cloud ? 8*1024*1024+2048 : 32768)) return fail(413);
  const now=Math.floor(Date.now()/1000);
  const query=(sql,...values)=>db.prepare(sql).bind(...values);
  const read=name=>(request.headers.get('Cookie')||'').split(';').map(c=>c.trim())
    .find(c=>c.startsWith(name+'='))?.slice(name.length+1);
  const rpID=url.hostname;
  const sid=read(sessionKey);
  const hash=sid ? await digest(sid) : null;
  const session=()=>hash && query('SELECT owner FROM sessions WHERE digest=? AND expires>?',hash,now).first();
  const keys=async owner=>(await query('SELECT id FROM passkeys WHERE owner=?',owner).all()).results;
  try{
    if(cloud){
      const user=await session();
      if(!user) return fail(401);
      return await maps({request,db,query,owner:user.owner,guard:await digest('maps:'+sid),reply,fail});
    }
    const {action,credential,username,displayName,profileGuard}=await request.json();
    async function identity(id,sessionId){
      const profile=await query('SELECT username,display_name AS displayName FROM profiles WHERE owner=?',id).first();
      return reply({name:profile?.displayName || label(id),...profile,keys:(await keys(id)).length,
        profileGuard:await digest('profile:'+sessionId)});
    }
    if(action==='profile'){
      const user=await session();
      if(!user || profileGuard!==await digest('profile:'+sid)) return fail(401);
      if(typeof username!=='string' || !/^[A-Za-z0-9_]{3,30}$/.test(username) ||
        typeof displayName!=='string' || !displayName.trim() || displayName.length>50 ||
        /[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}@]/u.test(displayName) || !/[\p{L}\p{N}\p{S}]/u.test(displayName)) return fail();
      const saved=await query('INSERT INTO profiles(owner,username,display_name) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE username=? AND owner<>?) ON CONFLICT(owner) DO UPDATE SET username=excluded.username, display_name=excluded.display_name RETURNING owner',
        user.owner,username,displayName.trim(),username,user.owner).first();
      if(!saved) return fail(409);
      return await identity(user.owner,sid);
    }
    if(action==='status'){
      const user=await session();
      return user ? await identity(user.owner,sid) : reply({name:null});
    }
    if(action==='logout'){
      if(hash) await query('DELETE FROM sessions WHERE digest=?',hash).run();
      headers.append('Set-Cookie',cookie(sessionKey,'',0));
      headers.append('Set-Cookie',cookie(flowKey,'',0));
      return reply({name:null});
    }
    if(['create','login','backup'].includes(action)){
      const bucket=await digest((request.headers.get('CF-Connecting-IP')||'local')+':'+Math.floor(now/300));
      const limit=await query('INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET total=total+1 WHERE total<30 RETURNING total',bucket,now+600).first();
      if(!limit) return fail(429);
      const user=await session();
      if(action==='backup' ? !user : user) return fail(403);
      const owner=user?.owner || (action==='create' ? crypto.randomUUID() : null);
      const existing=user ? await keys(owner) : [];
      if(existing.length>=5) return fail(409);
      // Adding a backup starts with a fresh assertion from the current owner.
      const options=action==='create' ? await registration(owner,[]) :
        await generateAuthenticationOptions({rpID,userVerification:'required',timeout:90000,
          allowCredentials:existing});
      return await issue(action,owner,options);
    }
    if(action!=='finish' || !credential?.id || !read(flowKey)) return fail();
    const flow=await query('DELETE FROM challenges WHERE digest=? AND expires>? RETURNING *',
      await digest(read(flowKey)),now).first();
    if(!flow || flow.session!==hash) return fail(403);
    const expected={response:credential,expectedChallenge:flow.challenge,expectedOrigin:origin,
      expectedRPID:rpID,requireUserVerification:true};
    let owner=flow.owner;
    const writes=[];
    if(flow.purpose==='login' || flow.purpose==='backup'){
      const key=await query('SELECT * FROM passkeys WHERE id=?',credential.id).first();
      if(!key || (owner && owner!==key.owner)) return fail(403);
      const result=await verifyAuthenticationResponse({...expected,credential:{
        id:key.id,publicKey:new Uint8Array(key.public_key),counter:key.counter}});
      if(!result.verified) return fail(403);
      owner=key.owner;
      await query('UPDATE passkeys SET counter=max(counter,?) WHERE id=?',result.authenticationInfo.newCounter,key.id).run();
      if(flow.purpose==='backup'){
        if((await session())?.owner!==owner) return fail(403);
        return await issue('attach',owner,await registration(owner,await keys(owner)));
      }
    }else if(flow.purpose==='create' || flow.purpose==='attach'){
      if(flow.purpose==='attach' && ((await session())?.owner!==owner || (await keys(owner)).length>=5)) return fail(403);
      const result=await verifyRegistrationResponse({...expected,supportedAlgorithmIDs:[-7,-257]});
      if(!result.verified) return fail(403);
      const key=result.registrationInfo.credential;
      if(flow.purpose==='create') writes.push(query('INSERT INTO accounts VALUES (?,?)',owner,now));
      writes.push(query('INSERT INTO passkeys VALUES (?,?,?,?,?)',key.id,owner,
        key.publicKey.slice().buffer,key.counter,now));
    }else return fail();
    const token=random();
    if(hash) writes.push(query('DELETE FROM sessions WHERE digest=?',hash));
    writes.push(query('INSERT INTO sessions VALUES (?,?,?)',await digest(token),owner,now+lifetime));
    await db.batch(writes);
    headers.append('Set-Cookie',cookie(sessionKey,token,lifetime));
    headers.append('Set-Cookie',cookie(flowKey,'',0));
    return await identity(owner,token);
  }catch{
    return fail();
  }

  async function registration(owner,excludeCredentials){
    const profile=excludeCredentials.length && await query('SELECT username,display_name FROM profiles WHERE owner=?',owner).first();
    return generateRegistrationOptions({rpName:'Mindesigned',rpID,userName:profile?.username || label(owner),
      userDisplayName:profile?.display_name || label(owner),
      userID:encode(owner),attestationType:'none',timeout:90000,excludeCredentials,
      supportedAlgorithmIDs:[-7,-257],authenticatorSelection:{residentKey:'required',userVerification:'required'}});
  }
  async function issue(purpose,owner,options){
    const secret=random();
    await db.batch([
      ...['sessions','challenges','attempts'].map(table=>query('DELETE FROM '+table+' WHERE expires<=?',now)),
      query('INSERT INTO challenges VALUES (?,?,?,?,?,?)',await digest(secret),purpose,options.challenge,owner,hash,now+180)
    ]);
    headers.append('Set-Cookie',cookie(flowKey,secret,180));
    return reply({options});
  }
}
