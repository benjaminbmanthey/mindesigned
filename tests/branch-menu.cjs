const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({hasTouch:true,reducedMotion:'reduce'});
    p.setDefaultTimeout(4000);
    const errors=[];
    p.on('pageerror',error=>errors.push(error.message));
    const topics=p.locator('#world .node:visible');
    const positions=()=>topics.evaluateAll(items=>items.map(n=>[n.style.left,n.style.top]));
    const tap=s=>p.locator(s).tap();
    async function separated(selector){
      const boxes=await selector.evaluateAll(items=>items.map(el=>{
        const {x,y,right,bottom}=el.getBoundingClientRect();
        return {x,y,right,bottom,name:el.textContent.trim()};
      }));
      assert(boxes.length>=3);
      for(const [i,a] of boxes.entries()){
        for(const b of boxes.slice(0,i))
          assert(a.right<=b.x || b.right<=a.x || a.bottom<=b.y || b.bottom<=a.y,JSON.stringify({a,b}));
      }
    }
    for(const width of [1100,320]){
      await p.setViewportSize({width,height:width===320 ? 568 : 760});
      await p.goto(new URL('menus/?layout&menu',process.argv[2] || 'http://127.0.0.1:8837/').href);
      await topics.first().waitFor();
      const saved=await positions();
      console.log(width,saved.length,'topics');
      assert(saved.length>=24);
      await tap('#themeButton');
      await tap('#themeCollection summary');
      for(const look of ['cartoon','subway','cartoon']){
        await tap('[data-theme='+look+']');
        await p.waitForTimeout(300);
        await separated(p.locator('#mapTools .categories button:visible,#mapTools .menuGrip,#mapTools .themeGrid button:visible'));
        if(look==='cartoon'){
          await separated(topics);
          assert.notDeepEqual(await positions(),saved);
        }else assert.deepEqual(await positions(),saved);
      }
      for(const id of ['filesButton','controlButton']){
        await tap('#'+id);
        await separated(p.locator('#mapTools .categories button:visible,#mapTools .menuGrip,#mapTools .menuTree button:visible'));
      }
      await tap('#helpButton');
      await tap('#mapHelp button');
      assert(!await p.isVisible('#errorBanner'));
    }
    assert.deepEqual(errors,[]);
    console.log('Menu, Cartoon separation and Subway position restoration passed');
  }finally{await browser.close()}
})();
