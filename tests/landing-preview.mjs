import {landing,editor} from '../landing.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';

const port=Number(process.env.PREVIEW_PORT || 8798);
if(process.argv[2]){
  const standalone=landing.replaceAll('href="/app/"','href="http://127.0.0.1:'+port+'/app/"')
    .replace('/assets/hero.gif','data:image/gif;base64,'+readFileSync('assets/hero.gif').toString('base64'));
  writeFileSync(process.argv[2],standalone);
}
else createServer((req,res)=>{
  const file=new URL(req.url,'http://127.0.0.1').pathname;
  // The local editor has no account service or site icon.
  if(file==='/api/account' || file==='/favicon.ico'){res.writeHead(204);return res.end();}
  if(file==='/assets/hero.gif'){
    res.writeHead(200,{'Content-Type':'image/gif'});
    return res.end(readFileSync('assets/hero.gif'));
  }
  const files={'/':landing,'/app/':editor};
  if(file==='/assets/PatrickHand-Regular.ttf'){
    res.writeHead(200,{'Content-Type':'font/ttf'});
    return res.end(readFileSync('assets/PatrickHand-Regular.ttf'));
  }
  if(!Object.hasOwn(files,file)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});
  res.end(files[file]);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
