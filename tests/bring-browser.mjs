import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {extname,resolve} from 'node:path';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve('.');
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer((req,res)=>{
 const {pathname}=new URL(req.url,'http://localhost');
 const file=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
 if(!file.startsWith(root+'/'))return res.writeHead(403).end();
 try{res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'}).end(readFileSync(file));}
 catch{res.writeHead(404).end();}
});
const account=`
 export const cloudEnabled=true;
 export async function startAccount({onSnapshot}){
   onSnapshot({householdId:'test-household',recipeRows:[],revisions:{},extras:[],
     household:{adults:2,children:0,babies:0,adultsShare:1,childrenShare:1,babiesShare:1},
     plan:{version:2,entries:{
       '2026-12-17|dinner':{type:'recipe',recipeId:'poulet-fajitas',cookedServings:5.5,consumedServings:2.5},
       '2026-12-18|lunch':{type:'leftover',sourceKey:'2026-12-17|dinner',portions:1}
     }}
   });
   document.querySelector('#app').hidden=false;
   document.querySelector('#account-startup').hidden=true;
   return {shoppingExportEnabled:true,async createShoppingExport(householdId,items,requestId){
     globalThis.lastShoppingExport={householdId,items,requestId};
     return {importUrl:'https://api.getbring.com/rest/bringrecipes/deeplink?source=web',
       expiresAt:new Date(Date.now()+60000).toISOString()};
   }};
 }
`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
try{
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await context.route('**/account.mjs*',route=>route.fulfill({contentType:'text/javascript',body:account}));
 await context.route('https://api.getbring.com/rest/bringrecipes/deeplink?*',route=>route.fulfill({body:'Synthetic test'}));
 const page=await context.newPage();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.clock.setFixedTime(new Date(2026,11,18,12));
 await page.goto('http://127.0.0.1:'+server.address().port+'/prototype/');
 await page.locator('#help-close').click();
 await page.locator('#prepare-bring').click();
 const items=page.locator('#shopping-items');
 assert.match(await items.innerText(),/Optional\s+Kreuzkümmel/i);
 assert.equal(await items.locator('input[type=checkbox]').count(),0);
 assert.equal(await page.locator('#shopping-copy,#shopping-manifest').count(),0);
 assert.equal(await page.evaluate(()=>window.lastShoppingExport),undefined);
 await page.locator('#shopping-prepare').click();
 await page.locator('#shopping-open').waitFor();
 const data=await page.evaluate(()=>window.lastShoppingExport);
 assert.equal(data.householdId,'test-household');
 assert.equal(data.items.filter(item=>item.optional).length,1);
 assert.equal(data.items.find(item=>item.optional).quantity,0.6875);
 assert.equal(await page.locator('#shopping-single').getAttribute('open'),null);
 await page.locator('#shopping-single summary').click();
 const step=page.locator('#bring-imports li');
 assert.equal(await step.count(),1);
 const href=await step.locator('a').getAttribute('href');
 assert.equal(new URL(href).searchParams.get('requestedQuantity'),'5.5');
 await step.locator('a').click();
 await step.getByRole('button',{name:'Übernahme bestätigen'}).click();
 assert.match(await step.innerText(),/Von dir bestätigt/);
 await page.locator('#shopping-single-finish').click();
 assert.equal(await page.locator('#shopping-single').getAttribute('open'),null);
 assert.doesNotMatch(await step.textContent(),/Von dir bestätigt/);
 assert.deepEqual(errors,[]);
 console.log('PASS Chromium: Bring export preview, optional quantity, leftover, fallback and explicit confirmation');
}finally{
 await browser.close();
 await new Promise(done=>server.close(done));
}
