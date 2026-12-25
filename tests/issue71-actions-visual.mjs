// Synthetic visual review fixture; no household data or external services.
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve(process.env.APP_ROOT||'.'), out=resolve(process.env.SCREENSHOTS||'/tmp/issue71-actions');
await mkdir(out,{recursive:true});
const jpeg=await readFile(new URL('./issue71-visual-fixture.jpg',import.meta.url));
const image='data:image/jpeg;base64,'+jpeg.toString('base64');
const flat='data:image/jpeg;base64,'+(await readFile(new URL('./issue71-flat-fixture.jpg',import.meta.url))).toString('base64');
const titles=['Rosenkohl-Spaghetti mit geröstetem Knoblauch und Zitrone','Ei','Fotogericht'];
const rows=titles.map((title,i)=>({id:'visual'+i,revision:1,draft:{title,description:'Synthetisches Testrezept.',baseServings:4,prepMinutes:20,cookMinutes:30,source:'',image:i===2?image:i===1&&process.env.FLAT_IMAGE?flat:'',ingredients:[{name:'Zutat',quantity:1,unit:'g',optional:false}],steps:['Zubereiten.']}}));
const account=`export const cloudEnabled=true; export async function startAccount({onSnapshot}) { onSnapshot(${JSON.stringify({householdId:'fixture',recipeRows:rows,plan:{version:2,entries:{}},revisions:{},household:{adults:2,children:0,babies:0,adultsShare:1,childrenShare:1,babiesShare:0}})}); document.querySelector('#app').hidden=false; document.querySelector('#account-startup').hidden=true; return {}; }`;
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
try{
 console.log('Chromium',browser.version());
 for(const [name,width,height] of (process.env.DETAIL_ONLY?[['portrait',390,844],['landscape',844,390]]:[['schmal',340,800],['portrait',390,844],['landscape',844,390],['tablet',768,1024],['desktop',1280,800],['zoom200',640,400]])){
  const page=await browser.newPage({viewport:{width,height},locale:'de-CH',timezoneId:'Europe/Zurich',reducedMotion:'reduce',deviceScaleFactor:1});
  if(process.env.REDUCED_TRANSPARENCY){const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]});}
  page.on('pageerror',error=>console.error('PAGE ERROR',error));
  await page.clock.setFixedTime(new Date('2026-12-16T16:00:00Z'));
  await page.route('http://fixture.local/**',async route=>{const pathname=new URL(route.request().url()).pathname; if(pathname.endsWith('/account.mjs')) return route.fulfill({contentType:'text/javascript',body:account}); const file=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':'')); if(!file.startsWith(root+'/')) return route.abort(); try {await route.fulfill({contentType:types[extname(file)]||'application/octet-stream',body:await readFile(file)});} catch {await route.fulfill({status:404});}});
  await page.goto('http://fixture.local/prototype/');
  await page.locator('#help-close').click();
  const snap=async label=>page.screenshot({path:resolve(out,`${name}-${label}.png`)});
  if(!process.env.DETAIL_ONLY){
  if(await page.locator('#screen-week').getAttribute('data-view')!=='day') await page.locator('button[data-view=day]').click();
  await snap('tag');
  if(await page.locator('button[data-view=week]').isVisible()) await page.locator('button[data-view=week]').click();
  await snap('woche');
  if(await page.locator('#week-more').isVisible()) await page.locator('#week-more').click();await page.locator('#prepare-bring').click();await snap('einkauf');await page.locator('#shopping-back').click();
  await page.locator('.header-settings').click();await snap('einstellungen');await page.locator('#settings-back').click();
  }
  await page.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:'Kochbuch'}).click();
  if(process.env.WHITE_IMAGE) await page.addStyleTag({content:'.archive-card>img{filter:brightness(0) invert(1)!important}'});
  await page.screenshot({path:resolve(out,`${name}-kochbuch.png`)});
  for(let i=0;i<titles.length;i++){
   await page.locator('.archive-card').filter({hasText:titles[i]}).click();
   await page.locator('#recipe-dialog').waitFor();
   await page.screenshot({path:resolve(out,`${name}-${['lang','kurz','foto'][i]}.png`)});
   const result=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,dialogOverflow:document.querySelector('.dialog-scroll').scrollWidth>document.querySelector('.dialog-scroll').clientWidth,buttons:[...document.querySelectorAll('#dialog-actions button')].filter(x=>x.getClientRects().length).map(x=>({name:x.getAttribute('aria-label')||x.textContent.trim(),rect:(()=>{let r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()})),hero:!document.querySelector('#dialog-hero').hidden,heroRect:(()=>{let r=document.querySelector('#dialog-image').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})(),toolbarRect:(()=>{let r=document.querySelector('.dialog-toolbar').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()}));
   console.log(name,titles[i],JSON.stringify(result));
   if(i===0 && !process.env.DETAIL_ONLY){
    await page.keyboard.press('Tab');await page.locator('#jump-to-ingredients').focus();await snap('fokus');
    const plus=page.locator('#portion-plus');if(await plus.isVisible()){await plus.hover();await page.mouse.down();await snap('stepper-gedrueckt');await page.mouse.up();}
    await page.locator('#recipe-more').click();await snap('menue');await page.locator('#recipe-delete').click();await snap('loeschen');await page.locator('#recipe-delete-cancel').click();
    await page.locator('#recipe-more').click();await page.locator('#edit-recipe').click();await snap('editor');await page.locator('#house-editor-close').click();
    await page.locator('#jump-to-ingredients').click();await snap('kochen');await page.locator('#cooking-exit').click();
   }
   await page.locator('#dialog-close').click();
  }
  await page.close();
 }
}finally{await browser.close();}
