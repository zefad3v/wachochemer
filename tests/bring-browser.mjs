import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
let n=0;const check=v=>{assert(v);n++};
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/prototype/');
 await page.waitForFunction(()=>document.querySelector('#day-card').textContent.includes('Noch nichts geplant'));
 await page.locator('#choose-dinner').click();await page.locator('#day-edit').click();
 await page.locator('#meal-recipe-search').fill('Fajitas');await page.locator('[data-pick-recipe]').click();
 await page.locator('#meal-advanced').evaluate(el=>el.open=true);await page.locator('#meal-servings').fill('5.5');await page.locator('#meal-consumed').fill('2.5');await page.locator('#meal-form button[type=submit]').click();
 await page.locator('[data-view=week]').click();await page.locator('#prepare-bring').click();
 const href=await page.locator('#bring-imports a').getAttribute('href');check(new URL(href).searchParams.get('requestedQuantity')==='5.5');
 const items=page.locator('#shopping-items .shopping-row');
 const before=await items.count();
 check(before>0);
 await page.locator('#shopping-optional').check();
 check(await items.count()>before);
 check(await page.locator('#shopping-copy, #shopping-manifest, #bring-imports [data-bring-meal]').count()===0);
 check(await page.locator('#shopping-items input[type=checkbox]').count()===0);
 check(errors.length===0);console.log(n+' Bring browser checks passed');
}finally{await browser.close()}
