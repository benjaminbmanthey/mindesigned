// Local-only test adapter. No account or credential survives a restart.
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {handleAccount} from '../auth/account.mjs';

export async function sandbox(port=0,beforeReply=()=>{}){
  const sql=new DatabaseSync(':memory:');
  sql.exec(readFileSync('auth/schema.sql','utf8'));
  sql.exec(readFileSync('auth/maps.sql','utf8'));
  const db={
    prepare(text){
      const s=sql.prepare(text);
      return {bind:(...values)=>{
        const args=values.map(v=>v instanceof ArrayBuffer ? new Uint8Array(v) : v);
        return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>s.run(...args)};
      }};
    },
    batch(commands){
      sql.exec('BEGIN');
      try{const results=commands.map(q=>({meta:q.run()}));sql.exec('COMMIT');return results;}
      catch(err){sql.exec('ROLLBACK');throw err;}
    }
  };
  const server=createServer(async(req,res)=>{
    try{
      if(req.url==='/app/'){
        res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});
        return res.end(readFileSync('app/index.html'));
      }
      if(!['/api/account','/api/maps'].includes(req.url)){res.writeHead(204);return res.end();}
      const parts=[];
      for await(const part of req) parts.push(part);
      const request=new Request(origin+req.url,{headers:req.headers,method:req.method,
        body:req.method==='POST' ? Buffer.concat(parts) : undefined});
      const answer=await handleAccount(request,db,origin);
      await beforeReply(await answer.clone().json());
      res.writeHead(answer.status,{...Object.fromEntries(answer.headers),'set-cookie':answer.headers.getSetCookie()});
      res.end(await answer.text());
    }catch{res.writeHead(500);res.end();}
  });
  await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
  const origin='http://localhost:'+server.address().port;
  return {origin,sql,close(){server.close();sql.close();}};
}
if(process.argv.includes('--preview')) console.log((await sandbox(8792)).origin+'/app/');
