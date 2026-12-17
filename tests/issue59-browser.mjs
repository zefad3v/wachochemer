const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
import {detailPhotoCheck} from './detail-photo.mjs';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
const root=resolve(process.env.APP_ROOT||'.');
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const server=createServer((req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  const file=resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+'/')){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');res.end(readFileSync(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
const before=process.env.BASELINE==='1';
const dish={title:'Rosenkohl-Spaghetti',description:'Vegan, laktosefrei. Pro Portion: 594 kcal, Fett 18 g, KH 88 g, Eiweiss 19 g.',
  baseServings:4,prepMinutes:30,cookMinutes:20,activeMinutes:null,totalMinutes:null,
  lines:['800 g Rosenkohl','350 g Spaghetti','2 EL Olivenöl','3 EL Ahornsirup','¾ TL Salz','wenig Pfeffer','2 Knoblauchzehen','3 EL Olivenöl','2 EL Paniermehl','Salzwasser'],
  steps:['Rosenkohl 3 Min. blanchieren.','Mit 2 EL Öl und Ahornsirup mischen. Bei 220 °C Heissluft 20 Min. backen.','Spaghetti im Salzwasser kochen.','Knoblauch und Paniermehl in 3 EL Öl 2 Min. rösten.'],review:[]};
try {
 for(const [width,height] of [[390,844],[768,1024],[1280,800],[844,390]]){
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const shots=process.env.SCREENSHOTS;
  const capture=async name=>{
    if(shots){mkdirSync(shots,{recursive:true});await page.screenshot({path:resolve(shots,(before?'vor':'nach')+'-'+width+'-'+name+'.jpg'),type:'jpeg',quality:75});}
  };
  await page.route('**/account.mjs*',r=>r.fulfill({contentType:'text/javascript',body:`
    export const cloudEnabled=true;
    export async function startAccount({onSnapshot}){
      onSnapshot({householdId:'fixture',recipeRows:[],household:{adults:2,children:0,babies:0,adultsShare:1,childrenShare:1,babiesShare:0}});
      document.querySelector('#app').hidden=false;document.querySelector('#account-startup').hidden=true;
      return {refresh:async()=>{},importRecipe:async(target,input)=>{
        window.lastImport=input;
        if(window.failImport)throw Object.assign(Error(),{code:'ai_failed'});
        return {source:'',draft:${JSON.stringify(dish)}};
      },saveRecipe:async(target,id,revision,draft)=>{window.saved=draft;return {};}}
    }`}));
  await page.goto(base+'/prototype/');
  if(process.env.SIZE_BASELINE==='1'){
    await detailPhotoCheck(page,true);
    break;
  }
  const detailFiles=!before && width===390?await detailPhotoCheck(page):null;
  await page.locator('#help-close').click();
  for(const view of ['day','week']){
    if(await page.locator('#screen-week').getAttribute('data-view')!==view)await page.locator('button[data-view='+view+']').click();
    if(!before){
      const ok=await page.evaluate(()=>{
        const rect=id=>document.querySelector(id).getBoundingClientRect();
        const a=rect('#prepare-bring'),b=rect('#print-week'),h=rect('.topbar'),settings=rect('.header-settings');
        return a.width>=44 && a.height>=44 && a.right<=b.left && b.right<=settings.left+1 &&
          a.top>=h.top-1 && a.bottom<=h.bottom+1 && document.documentElement.scrollWidth<=innerWidth;
      });
      assert(ok,'Header '+width+' '+view);
    }
    await capture(view);
  }
  await page.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:'Kochbuch'}).click();
  await page.locator('#new-house-recipe').click();
  let syntheticPage;
  if(before){
    await page.locator('#house-import summary').click();
    await page.locator('#house-ai-text').fill(dish.title);
    await page.locator('#house-read-ai').click();
  }else{
    const data=await page.evaluate(recipe=>{
      return [[recipe.title,'4 Portionen · 30 Min. + 20 Min. backen',...recipe.lines],
        [recipe.description,...recipe.steps]].map(lines=>{
        const canvas=document.createElement('canvas');
        canvas.width=1600;canvas.height=800;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle='black';ctx.font='24px sans-serif';
        lines.forEach((line,i)=>ctx.fillText(line,25,50+i*46));
        return canvas.toDataURL('image/png').split(',')[1];
      });
    },dish);
    const file=n=>({name:'Seite-'+n+'.png',mimeType:'image/png',buffer:Buffer.from(data[n-1],'base64')});
    const selection=detailFiles||[file(1),file(2)];
    syntheticPage=selection[0];
    if(detailFiles){
      const message=await page.evaluate(async()=>{
        const {preparePage}=await import('/prototype/import-pages.mjs');
        try{await preparePage(new Blob([new Uint8Array(20*1024*1024+1)]));}
        catch(error){return error.message;}
      });
      assert.match(message,/Originaldatei überschreitet 20 MiB/);
    }
    await page.locator('#import-files').setInputFiles({...file(1),buffer:Buffer.from('kein Bild')});
    await page.waitForSelector('#house-import-status[data-error]');
    assert.equal(await page.locator('#house-read-photo').isDisabled(),true);
    await page.getByRole('button',{name:'Erneut versuchen',exact:true}).click();
    await page.waitForSelector('#house-import-status[data-error]');
    await page.getByRole('button',{name:'Rezeptseite 1 entfernen'}).click();
    if(detailFiles){
      // Fail one encoder call, then let the real browser encoder handle retry.
      await page.evaluate(()=>{
        const encode=HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob=function(callback){
          HTMLCanvasElement.prototype.toBlob=encode;callback(null);
        };
      });
    }
    await page.locator('#import-files').setInputFiles(selection);
    if(detailFiles){
      await page.waitForSelector('#house-import-status[data-error]');
      assert.equal(await page.locator('#import-page-list img').count(),3);
      await page.getByRole('button',{name:'Erneut versuchen',exact:true}).click();
    }
    await page.waitForFunction(()=>!document.getElementById('house-read-photo').disabled);
    if(detailFiles){
      await page.locator('#import-camera').setInputFiles(syntheticPage);
      await page.waitForSelector('#house-import-status[data-error]');
      assert.equal(await page.locator('#import-page-list img').count(),4);
    }
    await page.locator('[data-import-mode=photo]').click();
    await capture('fotoimport');
    assert.equal(await page.locator('#house-open-preview').isVisible(),false);
    assert.equal(await page.locator('#import-page-list img').count(),selection.length);
    await page.locator('[data-import-mode=manual]').click();
    assert.equal(await page.locator('#house-open-preview').isDisabled(),true);
    await page.locator('[data-import-mode=photo]').click();
    await page.evaluate(()=>window.failImport=true);
    await page.locator('#house-read-photo').click();
    await page.waitForSelector('#house-import-status[data-error]');
    assert.equal(await page.locator('#import-page-list li').count(),selection.length);
    assert.equal(await page.evaluate(()=>window.saved),undefined);
    await page.evaluate(()=>window.failImport=false);
    await page.locator('#house-read-photo').click();
  }
  await page.locator('#house-preview').waitFor();
  await capture('vorschau');
  if(!before){
    const sent=await page.evaluate(()=>window.lastImport);
    const pages=sent.pages;
    assert.ok(Buffer.byteLength(JSON.stringify({...sent,householdId:'30000000-0000-4000-8000-000000000001'}))<=5604096);
    assert.equal(pages.length,detailFiles?4:2);
    assert.notEqual(pages[0],pages[1]);
    assert.equal(await page.locator('#house-preview-image').isVisible(),false);
    assert.equal(await page.locator('.import-uncertain').count(),2);
    await page.locator('#house-revise').click();
    await page.locator('#page-crop summary').click();
    await page.locator('#crop-use').click();
    await page.locator('#house-photo-thumb').waitFor();
    await page.locator('#house-open-preview').click();
    await page.locator('#house-save').click();
    await page.locator('#house-recipe-editor').waitFor({state:'hidden'});
    const saved=await page.evaluate(()=>window.saved);
    assert.equal(saved.ingredients[4].quantity,.75);
    assert.deepEqual(saved.ingredients.filter(r=>r.name==='Olivenöl').map(r=>r.quantity),[2,3]);
    assert.match(saved.image,/^data:image\/jpeg/);
    assert.equal(saved.pages,undefined);
    await page.locator('#new-house-recipe').click();
    assert.equal(await page.locator('#import-page-list li').count(),0);
    await page.locator('#import-camera').setInputFiles(syntheticPage);
    await page.waitForFunction(()=>!document.getElementById('house-read-photo').disabled);
    assert.equal(await page.locator('#import-page-list img').count(),1);
    await capture('einzelseite');
    assert.ok(await page.locator('#house-recipe-editor').evaluate(d=>d.scrollWidth<=d.clientWidth));
    for(const id of ['pick-camera','pick-files']){
      const rect=await page.locator('#'+id).boundingBox();assert.ok(rect.width>=44 && rect.height>=44);
    }
    await page.locator('#house-read-photo').click();
    await page.locator('#house-preview').waitFor();
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#house-editor-close').click();
    assert.equal(await page.locator('#house-recipe-editor').isVisible(),false);
    assert.deepEqual(await page.evaluate(()=>window.saved),saved);
  }
  if(!before && width===390){
    await page.setViewportSize({width:340,height});
    await page.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:'Wochenplan'}).click();
    assert.equal(await page.locator('#print-week').isVisible(),false);
    await page.locator('#week-more').click();
    await page.locator('#print-week').focus();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#week-more').evaluate(el=>document.activeElement===el),true);
    await page.locator('#week-more').click();
    await page.locator('#prepare-bring').click();
    await page.locator('#screen-shopping.active').waitFor();
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS',width,height,before?'baseline':'photo and header');
 }
}finally{await browser.close();server.close();}
