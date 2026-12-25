const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
const root=resolve('.');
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
const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
await context.addInitScript(()=>{
 const original=window.matchMedia.bind(window);
 window.matchMedia=q=>q==='(display-mode: standalone)'?{matches:true,media:q,addEventListener(){},removeEventListener(){}}:original(q);
});
// Chromium has no installed-PWA CSS emulation; activate the same standalone rules in this isolated fixture.
await context.route('**/styles.css?*',r=>r.fulfill({contentType:'text/css',body:readFileSync(root+'/prototype/styles.css','utf8').replaceAll('(display-mode:standalone)','(min-width:0px)')}));
await context.route('**/backend-config.js',r=>r.fulfill({contentType:'text/javascript',body:'export const backendConfig={url:"",publishableKey:""};'}));
const recipe=JSON.parse(readFileSync(root+'/data/recipes/apfel-omeletten.json'));
const fixtures=Array.from({length:25},(_,i)=>({...recipe,id:'test-'+i,slug:'test-'+i,title:'Gericht '+String(i).padStart(2,'0')}));
await context.route('**/data/recipe-index.json',r=>r.fulfill({json:{schemaVersion:1,recipes:fixtures.map(({id,slug})=>({id,slug}))}}));
await context.route('**/data/recipes/test-*.json',r=>r.fulfill({json:fixtures.find(x=>r.request().url().endsWith(x.slug+'.json'))}));
const page=await context.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const navigation=page.getByRole('navigation',{name:'Hauptnavigation'});
const weekNav=navigation.getByRole('button',{name:'Wochenplan'});
const archiveNav=navigation.getByRole('button',{name:'Kochbuch'});
const settings=page.getByRole('button',{name:'Einstellungen',exact:true});
await page.goto(base+'/?invite=test-marker#callback-marker');
await page.waitForURL('**/prototype/?invite=test-marker#callback-marker');
await page.locator('#help-close').click();
await archiveNav.click();
await page.waitForFunction(()=>document.querySelectorAll('.archive-card').length===25);
const geometry=await page.evaluate(()=>{
 const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}};
 return {dock:rect('.bottom-nav'),main:rect('#main'),search:rect('.search-field'),plus:rect('#new-house-recipe')};
});
// Add button is hidden in local-only mode, so verify the production rule separately via computed CSS.
assert(geometry.main.bottom>=geometry.dock.bottom,'Content must continue behind floating dock');
await page.locator('#main').evaluate(e=>e.scrollTop=500);
await page.waitForFunction(()=>document.querySelector('#screen-archive').classList.contains('search-hidden'));
await page.locator('#main').evaluate(e=>e.scrollTop=450);
await page.waitForFunction(()=>!document.querySelector('#screen-archive').classList.contains('search-hidden'));
assert.equal(await page.getByText('Alle Rezepte an einem Ort.').count(),0);
await page.locator('#recipe-search').fill('Gericht 05');
const searchFocus=await page.locator('#recipe-search').evaluate(input=>({
 field:getComputedStyle(input).outlineStyle,
 frame:getComputedStyle(input.closest('.search-field')).outlineStyle
}));
assert.deepEqual(searchFocus,{field:'none',frame:'solid'});
await page.locator('#recipe-search-clear').click();
assert.equal(await page.locator('#recipe-search').inputValue(),'');
assert.equal(await page.locator('#recipe-search').evaluate(input=>input===document.activeElement),true);
await page.locator('#archive-sort').selectOption('title-desc');
assert.equal(await page.locator('.archive-caption strong').first().textContent(),'Gericht 24');
await weekNav.click();
assert.equal(await page.locator('#prepare-bring').isVisible(),true);
assert.equal(await page.locator('#print-week').isVisible(),true);
const before=await page.locator('#week-strip').textContent();
await page.locator('#week-next').click();
assert.notEqual(await page.locator('#week-strip').textContent(),before);
await page.locator('#week-prev').click();
assert.equal(await page.locator('#week-strip').textContent(),before);
await page.locator('[data-view=week]').click();
assert.equal(await page.locator('#week-range').isVisible(),true);
await page.locator('#week-next').focus();
await page.keyboard.press('Enter');
await page.locator('#week-prev').click();
await page.locator('[data-view=day]').click();
assert.equal(await page.locator('#week-strip').textContent(),before);
async function swipe(dx,dy=0){await page.locator('#week-strip').evaluate((el,{dx,dy})=>{
 const fire=(name,touches,changedTouches=[])=>{const event=new Event(name,{bubbles:true});Object.defineProperties(event,{touches:{value:touches},changedTouches:{value:changedTouches}});el.dispatchEvent(event)};
 fire('touchstart',[{clientX:200,clientY:200}]);fire('touchend',[],[{clientX:200+dx,clientY:200+dy}]);
},{dx,dy});}
await swipe(-80);assert.notEqual(await page.locator('#week-strip').textContent(),before);
await swipe(80);assert.equal(await page.locator('#week-strip').textContent(),before);
await swipe(5,90);assert.equal(await page.locator('#week-strip').textContent(),before);
for(const [width,height] of [[340,740],[393,852],[844,390],[768,1024],[1280,900]]){
 await page.setViewportSize({width,height});
 const calendar=await page.locator('.week-navigation').evaluate(el=>{
  const [prev,days,next]=['#week-prev','#week-strip','#week-next'].map(id=>el.querySelector(id).getBoundingClientRect());
  return prev.left>=0&&prev.right<=days.left&&days.right<=next.left&&next.right<=innerWidth;
 });
 assert(calendar,'Calendar arrows misplaced at '+width+' × '+height);
 assert.equal(await navigation.count(),1);
 assert.equal(await navigation.getByRole('button').count(),2);
 assert.equal(await navigation.innerText(),'');
 assert.equal(await weekNav.getAttribute('title'),'Wochenplan');
 assert.equal(await archiveNav.getAttribute('title'),'Kochbuch');
 assert.equal(await weekNav.getAttribute('aria-current'),'page');
 assert.equal(await archiveNav.getAttribute('aria-current'),null);
 assert.equal(await settings.getAttribute('title'),'Einstellungen');
 const [planner,book]=await Promise.all([weekNav.boundingBox(),archiveNav.boundingBox()]);
 assert(planner.width>=44&&planner.height>=44&&book.width>=44&&book.height>=44);
 assert(book.x-planner.x-planner.width>=8);
 assert.equal(planner.y,book.y);
 const navStyle=await navigation.evaluate(el=>{
  const style=getComputedStyle(el);
  const [selected,resting]=[...el.querySelectorAll('button')].map(button=>getComputedStyle(button));
  return {
   desktop:el.closest('header')!==null,position:style.position,background:style.backgroundColor,
   separate:style.borderTopWidth==='0px'&&style.boxShadow==='none',
   activeSurface:selected.backgroundColor!==resting.backgroundColor,
   activeShape:selected.borderRadius===resting.borderRadius,
   activeIndicator:el.querySelector('[aria-current=page]')&&getComputedStyle(el.querySelector('[aria-current=page]'),'::after').content!=='none'
  };
 });
 assert(navStyle.activeSurface&&navStyle.activeShape&&navStyle.activeIndicator&&navStyle.separate);
 assert.equal(navStyle.background,'rgba(0, 0, 0, 0)');
 assert.equal(navStyle.desktop,width>=1100);
 if(width<1100){
  assert.equal(navStyle.position,'fixed');
  assert(planner.y>height*.75&&planner.y+planner.height<=height);
 }
 await weekNav.focus();
 await page.keyboard.press('Tab');
 assert(await archiveNav.evaluate(button=>button===document.activeElement&&button.matches(':focus-visible')&&getComputedStyle(button).outlineStyle==='solid'));
 await page.keyboard.press('Enter');
 assert.equal(await archiveNav.getAttribute('aria-current'),'page');
 assert.equal(await weekNav.getAttribute('aria-current'),null);
 await settings.click();
 assert.equal(await page.locator('#screen-settings').isVisible(),true);
 assert.equal(await page.locator('#settings-back').isVisible(),true);
 assert.equal(await navigation.isVisible(),false);
 await page.locator('#settings-back').click();
 assert.equal(await archiveNav.getAttribute('aria-current'),'page');
 assert(await settings.evaluate(button=>button===document.activeElement));
 await weekNav.click();
 for(const view of ['day','week']){
  if(await page.locator('#screen-week').getAttribute('data-view')!==view)await page.locator('button[data-view='+view+']').click();
  assert.equal(await page.locator('#week-more').isVisible(),width<360);
  if(width<360)await page.locator('#week-more').click();
  await page.locator('#prepare-bring').click();
  assert.equal(await page.locator('#screen-shopping').isVisible(),true);
  assert.equal(await page.getByRole('heading',{name:'Zutatenübersicht'}).isVisible(),true);
  assert.equal(await page.locator('#shopping-prepare').isVisible(),false);
  assert.equal(await navigation.locator('[aria-current]').count(),0);
  await page.locator('#shopping-back').click();
  assert.equal(await page.locator('#screen-week').getAttribute('data-view'),view);
  assert.equal(await weekNav.getAttribute('aria-current'),'page');
  assert.equal(await page.evaluate(()=>document.activeElement.id),width<360?'week-more':'prepare-bring');
 }
 await page.locator('#show-day-view').click();
}
await page.setViewportSize({width:393,height:852});
await page.locator('#day-edit').click();
assert.equal(await page.locator('#meal-recipe-options [data-pick-recipe]').count(),8);
const rowHeights=await page.locator('#meal-recipe-options button').evaluateAll(rows=>rows.map(row=>row.getBoundingClientRect().height));
assert(rowHeights.every(height=>height===72),JSON.stringify(rowHeights));
await page.locator('#meal-recipes-more').click();assert.equal(await page.locator('#meal-recipe-options [data-pick-recipe]').count(),16);
await page.locator('#meal-recipe-search').fill('Gericht 24');
assert.equal(await page.locator('#meal-recipe-options [data-pick-recipe]').count(),1);
await page.locator('#meal-recipe-options [data-pick-recipe]').click();
assert.equal(await page.locator('#meal-recipe').inputValue(),'test-24');
assert.equal(await page.locator('#meal-recipe-search-panel').isVisible(),false);
await page.locator('#meal-recipe-change').click();
assert.equal(await page.locator('#meal-recipe-search').isVisible(),true);
await page.locator('#meal-recipe-change').click();
assert.equal(await page.locator('#meal-balance').isVisible(),false);
assert.equal(await page.locator('#recipe-balance').textContent(),'');
await page.locator('#meal-advanced summary').click();
assert.equal(await page.locator('#recipe-child-share').isVisible(),true);
await page.locator('#meal-advanced summary').click();
await page.locator('#meal-recipe-clear').click();
assert.equal(await page.locator('#meal-recipe').inputValue(),'');
assert.equal(await page.locator('#meal-recipe-search').isVisible(),true);
const layout=await page.locator('.meal-date-row').evaluate(el=>{
 const inputs=[...el.querySelectorAll('input,select')].map(e=>e.getBoundingClientRect());
 const box=el.getBoundingClientRect();
 return {sameRow:Math.abs(inputs[0].top-inputs[1].top)<2,contained:inputs.every(r=>r.left>=box.left&&r.right<=box.right+.5)};
});
assert(layout.sameRow);assert(layout.contained);

await page.locator('#meal-editor-close').click();
await archiveNav.click();

assert.deepEqual(errors,[]);
console.log('PASS Chromium portrait: floating dock, scroll search, 25 recipes, query, incremental choices, week swipes, compact date and root redirect');
console.log(JSON.stringify({geometry,layout}));
await weekNav.click();
await page.locator('#day-edit').click();
for(const width of [340,390,1280]){
 await page.setViewportSize({width,height:740});
 for(const [id,start,key] of [['meal-date','meal-editor-close','Tab'],['meal-type','meal-kind','Shift+Tab']]){
  await page.locator('#'+start).focus();
  await page.keyboard.press(key);
  assert.equal(await page.evaluate(()=>document.activeElement.id),id);
  const focus=await page.locator('#'+id).evaluate(field=>{
   const style=getComputedStyle(field);
   const bounds=field.getBoundingClientRect();
   const parent=field.closest('.meal-date-row').getBoundingClientRect();
   return {
    visible:field.matches(':focus-visible'),
    width:style.outlineWidth,offset:style.outlineOffset,style:style.outlineStyle,
    unclipped:getComputedStyle(field.parentElement).overflow==='visible',
    fits:bounds.left>=parent.left && bounds.right<=parent.right+.5
   };
  });
  assert.deepEqual(focus,{visible:true,width:'2px',offset:'2px',style:'solid',unclipped:true,fits:true});
 }
}
console.log('PASS unclipped keyboard focus on meal date and type at 340, 390 and 1280px');
await page.locator('#meal-editor-close').click();
await page.setViewportSize({width:1280,height:900});
await archiveNav.click();
await page.evaluate(()=>window.scrollTo(0,400));
assert(await navigation.evaluate(el=>el.getBoundingClientRect().top<80));
await page.evaluate(()=>window.scrollTo(0,0));
assert.equal(await page.locator('.archive-card').count(),25);
// Open the real editor handler without a cloud session; this fixture only measures layout.
await page.evaluate(()=>document.getElementById('new-house-recipe').click());
assert.equal(await page.evaluate(()=>document.activeElement.id),'house-recipe-editor');
assert.equal(await page.evaluate(()=>document.getElementById('house-recipe-editor').scrollTop),0);
await page.locator('[data-import-mode=manual]').click();
assert.equal((await page.locator('#house-recipe-editor').boundingBox()).width,900);
await page.locator('#house-add-ingredient').click();
for(const width of [393,340,768]){
 await page.setViewportSize({width,height:900});
 const boxes=await page.locator('#house-recipe-form').evaluate(form=>{
  const rect=el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}};
  const numbers=[...form.querySelectorAll('.recipe-numbers input')].map(rect);
  const measures=[...form.querySelector('.house-ingredient .ingredient-measure').querySelectorAll('input,select')].map(rect);
  const last=rect(form.querySelector('.house-ingredient:last-child'));
  const add=rect(document.getElementById('house-add-ingredient'));
  const bounds=rect(form);
  return {numbers,measures,addGap:add.top-last.bottom,contained:[...numbers,...measures].every(r=>r.left>=bounds.left&&r.right<=bounds.right+.5)};
 });
 assert(boxes.numbers.every(r=>Math.abs(r.height-46)<.5),JSON.stringify({width,boxes}));
 assert(Math.abs(boxes.numbers[0].top-boxes.numbers[1].top)<.5);
 assert(Math.abs(boxes.numbers[1].top-boxes.numbers[2].top)<.5);
 assert(Math.abs(boxes.numbers[3].top-boxes.numbers[4].top)<.5);
 assert(boxes.measures.every(r=>Math.abs(r.height-46)<.5));
 assert(Math.abs(boxes.measures[0].top-boxes.measures[1].top)<.5);
 assert(boxes.addGap>=15.5);assert(boxes.contained);
 console.log('PASS recipe editor geometry',width,JSON.stringify(boxes));
}
assert.deepEqual(errors,[]);
const photo=await page.evaluate(async()=>{
 // Use a raster image produced by the real browser encoder, then decode the stored output.
 const {compressRecipePhoto}=await import('./recipe-photo.mjs');
 const canvas=document.createElement('canvas');
 canvas.width=1000;canvas.height=750;
 const context=canvas.getContext('2d');
 context.fillStyle='#369';context.fillRect(0,0,canvas.width,canvas.height);
 const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 const jpeg=await compressRecipePhoto(png);
 const image=new Image();image.src=jpeg;await image.decode();
 return {jpeg:jpeg.startsWith('data:image/jpeg;base64,'),width:image.naturalWidth,height:image.naturalHeight};
});
assert.deepEqual(photo,{jpeg:true,width:720,height:540});
await page.evaluate(()=>document.getElementById('house-recipe-editor').close());
await page.locator('.archive-card').first().click();
await page.locator('#dialog-bring').click();
await page.locator('#portion-plus').click();
const href=await page.locator('#dialog-bring-link').getAttribute('href');
assert.equal(new URL(href).searchParams.get('requestedQuantity'),String(recipe.baseServings+.5));
await page.evaluate(()=>window.print=()=>{window.printed=true;});
await page.locator('#recipe-more').click();
await page.locator('#print-recipe').click();
assert.equal(await page.evaluate(()=>window.printed),true);
const portions=await page.locator('#portion-count').textContent();
const ingredients=await page.locator('#dialog-ingredients label').allTextContents();
await page.emulateMedia({media:'print'});
await page.pdf({preferCSSPageSize:true});
assert.equal(await page.locator('#recipe-print').isVisible(),true);
assert.equal(await page.locator('#weekly-print').isVisible(),false);
assert.equal(await page.locator('#recipe-print-portions').textContent(),portions);
assert.deepEqual(await page.locator('#recipe-print-ingredients li').allTextContents(),ingredients);
assert((await page.locator('#recipe-print-instructions li').count())>0);
await page.emulateMedia({media:'screen'});
assert.equal(await page.locator('#recipe-print').isVisible(),false);
console.log('PASS recipe print follows the selected portions');
await page.locator('#dialog-close').click();
await weekNav.click();
await page.emulateMedia({media:'print'});
const pdf=await page.pdf({preferCSSPageSize:true});
assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,1);
assert.equal(await page.locator('#weekly-print tbody tr').count(),7);
assert.equal(await page.locator('#weekly-print').isVisible(),true);
assert.equal(await page.locator('#app').isVisible(),false);
await page.emulateMedia({media:'screen'});
assert.equal(await page.locator('#weekly-print').isVisible(),false);
console.log('PASS one-page weekly print in Chromium');
await page.locator('#prepare-bring').click();
assert.equal(await page.locator('#screen-shopping').isVisible(),true);
assert.equal(await page.locator('#shopping-copy, #shopping-manifest').count(),0);
assert.match(await page.locator('#shopping-items').innerText(),/keine Rezeptzutaten/);
assert.notEqual(await page.locator('#shopping-from').inputValue(),'');
assert.notEqual(await page.locator('#shopping-to').inputValue(),'');
assert.deepEqual(errors,[]);
console.log('PASS raster photo compression, Bring link with selected portions and week entry');
await browser.close();await new Promise(resolve=>server.close(resolve));
