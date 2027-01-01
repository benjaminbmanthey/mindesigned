const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({channel:'msedge'});
  try{
    for(const fallback of [false,true]){
      const p=await b.newPage({viewport:fallback?{width:360,height:760}:{width:1100,height:780},hasTouch:true});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(4500);
      await p.addInitScript(legacy=>{
        // Use a real browser file handle in an isolated, temporary origin.
        window.showOpenFilePicker=legacy?undefined:async()=>{
          const root=await navigator.storage.getDirectory();
          const handle=await root.getFileHandle('Agenda.txt',{create:true});
          const w=await handle.createWritable();
          await w.write('Local agenda sample');
          await w.close();
          return [handle];
        };
      },fallback);
      await p.goto(process.argv[2] || 'http://127.0.0.1:8832/app/');
      const click=id=>p.locator('#'+id).click();
      const root=p.locator('.node').first();
      const edit=async n=>{
        await n.click({button:'right'});
        await p.locator('[contenteditable=true]').waitFor();
        await p.keyboard.press('Control+k');
      };
      const choose=async id=>{
        if(!fallback)return click(id);
        const [picker]=await Promise.all([p.waitForEvent('filechooser'),click(id)]);
        await picker.setFiles({name:'Agenda.txt',mimeType:'text/plain',buffer:Buffer.from('Local agenda sample')});
      };
      const save=async()=>{
        await click('addLink');
        await p.keyboard.press('Enter');
        await p.getByText('Saved on this device',{exact:true}).waitFor();
      };
      await edit(root);
      if(process.env.MAP_SHOTS)await p.screenshot({path:process.env.MAP_SHOTS+'/file-link-'+fallback+'.png'});
      await choose('browseLink');
      await p.waitForFunction(()=>document.querySelector('#linkURL').value==='Agenda.txt');
      await save();
      const a=root.locator('a');
      assert.equal(await a.innerText(),'Main Theme');
      const href=await a.getAttribute('href');
      assert.match(href,/^#local-file\/[a-f0-9-]+\/Agenda.txt$/);
      await a.click();
      await p.locator('#linkedPreview pre').waitFor();
      assert.equal(await p.locator('#linkedPreview').innerText(),'Local agenda sample');
      await p.keyboard.press('Escape');
      await root.click({position:{x:12,y:20}});
      await click('addBtn');
      const child=p.locator('.node').nth(1);
      await edit(child);
      await p.fill('#linkURL','agen');
      await p.locator('#linkMatches button').click();
      await save();
      assert.equal(await child.locator('a').innerText(),'Agenda.txt');
      assert.equal(await child.locator('a').getAttribute('href'),href);
      const [download]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Control+s')]);
      const path=await download.path();
      const json=require('node:fs').readFileSync(path,'utf8');
      assert(json.includes(href) && !json.includes('Local agenda sample'));
      if(!fallback)await p.evaluate(async()=>{
        const dir=await navigator.storage.getDirectory();
        const w=await (await dir.getFileHandle('Agenda.txt')).createWritable();
        await w.write('Updated outside the map');
        await w.close();
      });
      await p.reload();
      if(!fallback){
        await root.waitFor();
        await p.mouse.click(28,32,{delay:640});
        await click('filesButton');
        const [picker]=await Promise.all([p.waitForEvent('filechooser'),click('openMap')]);
        await picker.setFiles({name:'sample.mindesigned',mimeType:'application/json',buffer:Buffer.from(json)});
        await click('confirmOpen');
        await p.keyboard.press('Escape');
      }
      await a.tap();
      if(fallback){
        await p.getByText(/Locate this file/).waitFor();
        await choose('locateFile');
      }
      await p.locator('#linkedPreview pre').waitFor();
      assert.equal(await p.locator('#linkedPreview').innerText(),fallback?'Local agenda sample':'Updated outside the map');
      assert.deepEqual(errors,[]);
      await p.close();
      console.log(fallback?'Mobile re-location passed':'Original file and reload passed');
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
