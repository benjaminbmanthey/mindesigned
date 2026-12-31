import {landing} from './landing.mjs';
import {cp, mkdir, writeFile} from 'node:fs/promises';

await mkdir('dist/app',{recursive:true});
await writeFile('dist/index.html',landing);
for(const path of ['app/index.html','assets']){
  await cp(path,'dist/'+path,{recursive:true});
}
await writeFile('dist/_routes.json',JSON.stringify({version:1,include:['/api/account','/api/maps'],exclude:[]}));
await writeFile('dist/_headers',`/app/*
  Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`);
