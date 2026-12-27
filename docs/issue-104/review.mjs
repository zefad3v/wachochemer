import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = resolve(process.env.WACHOCHEMER_ROOT || '.');
const source = fileURLToPath(new URL('.', import.meta.url));
const out = resolve(process.env.REVIEW_OUT || source);
await mkdir(out, {recursive:true});
const photos = await Promise.all(['hell', 'dunkel'].map(async tone => [
  tone, 'data:image/jpeg;base64,' + (await readFile(resolve(source, 'fixture-foto-' + tone + '.jpg'))).toString('base64'),
]));
const account=`export const cloudEnabled=true; export async function startAccount({onSnapshot}) { onSnapshot(${JSON.stringify({householdId:'fixture',recipeRows:[],plan:{version:2,entries:{}},revisions:{},household:{adults:2,children:0,babies:0,adultsShare:1,childrenShare:1,babiesShare:0}})}); document.querySelector('#app').hidden=false; document.querySelector('#account-startup').hidden=true; return {}; }`;
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',headless:true}); const results=[];
for(const [name,width,height] of [['portrait',390,844],['landscape',844,390],['desktop',1280,800]]){
 const page=await browser.newPage({viewport:{width,height},locale:'de-CH',timezoneId:'Europe/Zurich',reducedMotion:'reduce',deviceScaleFactor:1});
 await page.route('http://fixture.local/**',async route=>{const pathname=new URL(route.request().url()).pathname;if(pathname.endsWith('/account.mjs'))return route.fulfill({contentType:'text/javascript',body:account});const file=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));if(!file.startsWith(root+'/'))return route.abort();try{await route.fulfill({contentType:types[extname(file)]||'application/octet-stream',body:await readFile(file)});}catch{await route.fulfill({status:404})}});
 await page.route('**/*', route => {
   const url = route.request().url();
   return url.startsWith('http://fixture.local/') ? route.fallback() : route.abort();
 });
 await page.clock.setFixedTime(new Date('2026-12-27T14:00:00+01:00'));
 await page.goto('http://fixture.local/prototype/');await page.locator('#help-close').click();
 for(const variant of ['ist','soll','vorschlag-scrim']){
  const style=await page.addStyleTag({content:variant==='ist'?'/* ist */':'.nav-action[aria-current=page]::after {content:none!important} .nav-action .ui-icon {filter:none!important}' + (variant==='vorschlag-scrim' ? '.nav-action {background-image:linear-gradient(var(--glass-layer,var(--glass-tint)),var(--glass-layer,var(--glass-tint)));background-color:rgba(0,0,0,.6)!important}' : '') });
  const nav=page.getByRole('navigation',{name:'Hauptnavigation'}).filter({visible:true});
  for(const state of ['Wochenplan','Kochbuch']){
   await nav.getByRole('button',{name:state}).click();
   const values=await nav.locator('button').evaluateAll(buttons=>buttons.map(b=>{const c=getComputedStyle(b),i=b.querySelector('svg'),s=getComputedStyle(i),r=b.getBoundingClientRect(),ir=i.getBoundingClientRect(),p=getComputedStyle(b,'::after');return {name:b.getAttribute('aria-label'),current:b.getAttribute('aria-current'),rect:[r.x,r.y,r.width,r.height],radius:c.borderRadius,background:c.backgroundColor,filter:c.backdropFilter,boxShadow:c.boxShadow,icon:[ir.width,ir.height],stroke:s.strokeWidth,iconFilter:s.filter,marker:p.content,focus:c.outlineColor}}));
   await page.keyboard.press('Tab'); await nav.getByRole('button',{name:state}).focus(); const focus=await nav.getByRole('button',{name:state}).evaluate(b=>{const c=getComputedStyle(b);return {visible:b.matches(':focus-visible'),outline:c.outline,offset:c.outlineOffset,shadow:c.boxShadow}}); await page.screenshot({path:`${out}/${name}-${variant}-${state}-fokus.png`}); await nav.getByRole('button',{name:state}).evaluate(b=>b.blur()); results.push({name,variant,state,values,focus});await page.screenshot({path:`${out}/${name}-${variant}-${state}.png`});
   if(state==='Wochenplan'){
    for(const [tone, url] of photos){
     await page.locator('#app').evaluate((app,url)=>app.style.setProperty('--meal-atmosphere','url("'+url+'")'),url);
     await page.evaluate(async url=>{const image=new Image();image.src=url;await image.decode();},url);
     const file = [name,variant,state,'foto',tone].join('-') + '.png';
     await page.screenshot({path:resolve(out,file)});
    }
    await page.locator('#app').evaluate(app=>app.style.removeProperty('--meal-atmosphere'));
   }
   if(name!=='desktop'){for(const [tone,color] of [['hell','#fff'],['dunkel','#111']]){const backdrop=await page.addStyleTag({content:`.bottom-nav::before{content:'';position:absolute;inset:-18px;z-index:-1;background:${color};}`});await page.screenshot({path:`${out}/${name}-${variant}-${state}-${tone}.png`});await backdrop.evaluate(e=>e.remove());}}
  }
  await style.evaluate(e=>e.remove());
 }
 await page.close();
}
await writeFile(`${out}/measurements.json`,JSON.stringify({browser:browser.version(),results},null,2));await browser.close();
