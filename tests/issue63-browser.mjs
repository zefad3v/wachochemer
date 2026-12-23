import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname,resolve} from 'node:path';
import {nutritionLabel,originalNutrition} from './nutrition-fixture.mjs';
import {isRecipePhoto} from '../prototype/recipe-photo.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve('.');
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const server=createServer(async(req,res)=>{
  const {pathname}=new URL(req.url,'http://localhost');
  const file=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+'/'))return res.writeHead(403).end();
  try{
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(data);
  }catch{res.writeHead(404).end();}
});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));

const recipe={title:'Rosenkohl-Spaghetti',description:'',baseServings:4,prepMinutes:30,cookMinutes:20,
  lines:['800 g Rosenkohl','350 g Spaghetti','¾ TL Salz'],steps:['Spaghetti kochen.','Rosenkohl unterheben.'],review:[]};
const box={pageIndex:0,x:.1,y:.1,width:.8,height:.4};
const page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const el=id=>page.locator('#'+id);
const go=tab=>page.getByRole('navigation',{name:'Hauptnavigation'}).locator('[data-tab='+tab+']').click();
const previewImage=el('house-preview-image');
const rows=new Map(),entries={},writes=[];
let proposal,lastImport,proposedNutrition;
const screenshotDir=process.env.NUTRITION_SCREENSHOTS;
const nutritionFields=key=>page.locator('#house-nutrition [name='+key+']');
const nutrientValues=id=>el(id).locator('dd').allTextContents();
const snapshot=()=>({householdId:'fixture',recipeRows:[...rows.values()],plan:{version:2,entries},revisions:{},
  household:{adults:2,children:0,babies:0,adultsShare:1,childrenShare:1,babiesShare:0}});

async function syntheticPage(name,colour,rotate=false){
  const encoded=await page.evaluate(({colour,rotate,recipe,nutritionLabel})=>{
    const canvas=document.createElement('canvas');
    canvas.width=800;canvas.height=1000;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,800,1000);
    if(colour){
      ctx.fillStyle=colour;ctx.fillRect(80,100,640,400);
      ctx.fillStyle='#e3d6c4';
      ctx.beginPath();ctx.ellipse(400,300,190,150,0,0,2*Math.PI);ctx.fill();
      for(let i=0;i<12;i++){
        ctx.fillStyle=i%2?'#b0b663':'#eab456';
        ctx.beginPath();ctx.ellipse(330+(i%4)*46,250+Math.floor(i/4)*44,35,19,i,0,2*Math.PI);ctx.fill();
      }
    }
    ctx.fillStyle='#161616';ctx.font='bold 42px sans-serif';ctx.fillText(recipe.title,80,565);
    ctx.font='26px sans-serif';
    [...recipe.lines,...recipe.steps].forEach((line,i)=>ctx.fillText(line,80,625+i*45));
    ctx.fillText(nutritionLabel,80,855,660);
    if(!rotate)return canvas.toDataURL('image/jpeg',.92).split(',')[1];
    const rotated=document.createElement('canvas');
    rotated.width=1000;rotated.height=800;
    const raw=rotated.getContext('2d');
    raw.translate(0,800);raw.rotate(-Math.PI/2);raw.drawImage(canvas,0,0);
    return rotated.toDataURL('image/jpeg',.92).split(',')[1];
  },{colour,rotate,recipe,nutritionLabel});
  const jpeg=Buffer.from(encoded,'base64');
  // A sideways JPEG with EXIF orientation 6 simulates a portrait camera upload.
  const exif=Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000','hex');
  return {name:name+'.jpg',mimeType:'image/jpeg',buffer:rotate?Buffer.concat([jpeg.subarray(0,2),exif,jpeg.subarray(2)]):jpeg};
}

async function inspectImage(locator){
  return locator.evaluate(async image=>{
    await image.decode();
    const width=image.naturalWidth,height=image.naturalHeight;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
    const corners=[[.03,.03],[.97,.03],[.03,.97],[.97,.97]].map(([x,y])=>
      [...ctx.getImageData(Math.floor(width*x),Math.floor(height*y),1,1).data].slice(0,3));
    return {width,height,corners};
  });
}
async function importPhoto(files,dishPhoto,failCrop=false){
  proposal=dishPhoto;
  await el('new-house-recipe').click();
  await el('import-files').setInputFiles(files);
  if(failCrop)await page.evaluate(()=>{
    const encode=HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL=function(...args){
      HTMLCanvasElement.prototype.toDataURL=encode;
      throw Error('Test: JPEG-Kodierung des Ausschnitts fehlgeschlagen');
    };
  });
  await el('house-read-photo').click();
  await el('house-preview').waitFor();
  assert.equal(await el('house-save').isEnabled(),true);
}
async function discard(){
  page.once('dialog',dialog=>dialog.accept());
  await el('house-editor-close').click();
  await el('house-recipe-editor').waitFor({state:'hidden'});
}

try{
  await page.exposeFunction('fixtureSnapshot',snapshot);
  await page.exposeFunction('fixtureImport',input=>{
    lastImport=input;
    return {source:input.url,draft:{...recipe,dishPhoto:proposal,nutrition:proposedNutrition}};
  });
  await page.exposeFunction('fixtureSaveRecipe',(id,revision,draft)=>{
    if(revision!==(rows.get(id)?.revision??0))return false;
    assert.equal(draft.pages,undefined);
    assert.equal(draft.dishPhoto,undefined);
    rows.set(id,{id,revision:revision+1,draft});
    writes.push(draft);
    return true;
  });
  await page.exposeFunction('fixtureSaveMeal',(key,entry)=>{entries[key]=entry;});
  await page.route('**/account.mjs*',route=>route.fulfill({contentType:'text/javascript',body:`
    export const cloudEnabled=true;
    export async function startAccount({onSnapshot}){
      const refresh=async()=>onSnapshot(await window.fixtureSnapshot());
      await refresh();
      document.querySelector('#app').hidden=false;
      document.querySelector('#account-startup').hidden=true;
      return {refresh,importRecipe:(_target,input)=>window.fixtureImport(input),
        saveRecipe:async(_target,id,revision,draft)=>{
          if(!await window.fixtureSaveRecipe(id,revision,draft))throw Object.assign(new Error('Rezept wurde geändert'),{code:'40001'});
          await refresh();
        },
        saveMeal:async(key,entry)=>{await window.fixtureSaveMeal(key,entry);await refresh();}};
    }`}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/prototype/');
  await el('help-close').click();
  await go('archive');

  const green=await syntheticPage('Gericht','#268340');
  const orange=await syntheticPage('Gericht gedreht','#c05021',true);
  const text=await syntheticPage('Textseite',null);
  await importPhoto([green],box);
  const single=await inspectImage(previewImage);
  assert.deepEqual([single.width,single.height],[640,400]);
  assert(single.corners.every(([r,g,b])=>g>115 && r<55 && b<80),JSON.stringify(single.corners));
  assert.equal(writes.length,0);
  await el('house-revise').click();
  await page.locator('#page-crop summary').click();
  await page.waitForFunction(()=>!document.getElementById('crop-use').disabled);
  assert.equal(await el('crop-size').inputValue(),'80');
  await el('crop-size').fill('66');
  await el('crop-use').click();
  await el('house-open-preview').click();
  const corrected=await inspectImage(previewImage);
  assert.deepEqual([corrected.width,corrected.height],[480,300]);
  const manual=await previewImage.getAttribute('src');
  const reimport=async()=>{
    await el('house-revise').click();
    await page.locator('[data-import-mode=photo]').click();
    page.once('dialog',dialog=>dialog.accept());
    await el('house-read-photo').click();
    await el('house-preview').waitFor();
  };
  await reimport();
  assert.equal(await previewImage.getAttribute('src'),manual);
  await el('house-revise').click();
  await el('house-remove-photo').click();
  await el('house-open-preview').click();
  await reimport();
  assert.equal(await previewImage.isVisible(),false);
  await discard();
  assert.equal(writes.length,0);

  for(const [file,value,fail] of [[text,null,false],[text,undefined,false],[green,{...box,y:.85},false],[green,box,true]]){
    await importPhoto([file],value,fail);
    assert.equal(await previewImage.isVisible(),false);
    await discard();
  }
  assert.equal(writes.length,0);

  proposedNutrition=originalNutrition;
  await importPhoto([text,orange],{...box,pageIndex:1});
  const multi=await inspectImage(previewImage);
  assert.deepEqual(await nutrientValues('house-preview-nutrition'),['594 kcal','19 g','88 g','18 g']);
  assert.match(await el('house-preview-nutrition').innerText(),/Pro Portion/);
  if(screenshotDir){
    await mkdir(screenshotDir,{recursive:true});
    await el('house-recipe-editor').screenshot({path:resolve(screenshotDir,'importvorschau.png')});
  }
  assert.deepEqual([multi.width,multi.height],[640,400]);
  assert(multi.corners.every(([r,g,b])=>r>175 && g<95 && b<65),JSON.stringify(multi.corners));
  const savedImage=await previewImage.getAttribute('src');
  assert(isRecipePhoto(savedImage));
  assert.equal(lastImport.pages.length,2);
  assert(!lastImport.pages.includes(savedImage));
  assert.equal(writes.length,0);
  await el('house-revise').click();
  await page.locator('#page-crop summary').click();
  await page.waitForFunction(()=>!document.getElementById('crop-use').disabled);
  assert.match(await el('crop-page').inputValue(),/^Rezeptseite 2/);
  await el('house-open-preview').click();
  await el('house-save').click();
  await el('house-recipe-editor').waitFor({state:'hidden'});
  assert.equal(writes.length,1);
  assert.equal(writes[0].image,savedImage);
  assert.deepEqual(writes[0].nutrition,originalNutrition);

  const card=page.locator('.archive-card').filter({hasText:recipe.title});
  await page.reload();
  await go('archive');
  await card.waitFor();
  assert.equal(await card.locator('img').getAttribute('src'),savedImage);
  await card.click();
  assert.deepEqual(await inspectImage(el('dialog-image')),multi);
  assert.equal(await el('dialog-nutrition').evaluate(details=>details.open),false);
  await el('dialog-nutrition').locator('summary').click();
  await el('portion-plus').click();
  assert.deepEqual(await nutrientValues('dialog-nutrition'),['594 kcal','19 g','88 g','18 g']);
  await el('dialog-close').click();
  await go('week');
  if(await el('screen-week').getAttribute('data-view')!=='day')await page.locator('button[data-view=day]').click();
  await el('day-edit').click();
  await el('meal-kind').selectOption('recipe');
  await el('meal-recipe-search').fill(recipe.title);
  await page.locator('#meal-recipe-options [data-pick-recipe]').click();
  await el('meal-need').fill('2');
  await el('meal-extra-enabled').check();
  await el('meal-extra').fill('3');
  await page.locator('#meal-form button[type=submit]').click();
  await el('meal-editor').waitFor({state:'hidden'});
  assert.equal(await el('day-card').locator('img').getAttribute('src'),savedImage);
  await page.locator('button[data-view=week]').click();
  assert.equal(await el('week-overview').locator('.day-select').filter({hasText:recipe.title}).locator('img').getAttribute('src'),savedImage);

  await go('archive');
  await card.click();
  await el('recipe-more').click();
  await page.getByRole('menuitem',{name:'Rezept bearbeiten',exact:true}).click();
  assert.equal(await el('house-photo-thumb').getAttribute('src'),savedImage);
  assert.equal(await el('page-crop').isVisible(),false);
  await el('house-photo-file').setInputFiles({name:'Ersatz.jpg',mimeType:'image/jpeg',buffer:Buffer.from(manual.split(',')[1],'base64')});
  await page.waitForFunction(previous=>document.getElementById('house-photo-thumb').src!==previous,savedImage);
  await el('house-open-preview').click();
  const replacement=await previewImage.getAttribute('src');
  assert(isRecipePhoto(replacement));
  assert.notEqual(replacement,savedImage);
  await el('house-save').click();
  await el('house-recipe-editor').waitFor({state:'hidden'});
  assert.equal(writes.length,2);
  assert.equal(writes[1].image,replacement);
  await card.click();
  await el('recipe-more').click();
  await page.getByRole('menuitem',{name:'Rezept bearbeiten',exact:true}).click();
  assert.equal(await el('house-photo-thumb').getAttribute('src'),replacement);
  await el('house-remove-photo').click();
  await el('house-open-preview').click();
  await el('house-save').click();
  await el('house-recipe-editor').waitFor({state:'hidden'});
  assert.equal(writes.length,3);
  assert.equal(writes[2].image,'');
  await card.waitFor();
  assert.equal(await card.locator('img').count(),0);
  assert.deepEqual(writes[2].nutrition,originalNutrition);

  // The older built-in recipes stay free of an empty nutrition disclosure.
  await page.locator('.archive-card').filter({hasNotText:recipe.title}).first().click();
  assert.equal(await el('dialog-nutrition').isVisible(),false);
  await el('dialog-close').click();

  async function editSaved(){
    await card.click();
    await el('recipe-more').click();
    await page.getByRole('menuitem',{name:'Rezept bearbeiten',exact:true}).click();
  }
  await editSaved();
  await nutritionFields('nutritionBasis').selectOption('recipe');
  await nutritionFields('kcal').fill('-1');
  assert.equal(await el('house-open-preview').isEnabled(),false);
  await nutritionFields('kcal').fill('2376');
  await nutritionFields('fatG').fill('0');
  await nutritionFields('saltG').fill('1,25');
  if(screenshotDir){
    await page.setViewportSize({width:1280,height:850});
    await el('house-nutrition').scrollIntoViewIfNeeded();
    await nutritionFields('saltG').focus();
    await el('house-recipe-editor').screenshot({path:resolve(screenshotDir,'editor.png')});
    await page.setViewportSize({width:390,height:844});
  }
  await el('house-open-preview').click();
  assert.deepEqual(await nutrientValues('house-preview-nutrition'),['2376 kcal','19 g','88 g','0 g','1.25 g']);
  assert.match(await el('house-preview-nutrition').innerText(),/für 4 Portionen.*Manuell erfasst/s);

  // A concurrent household save returns a conflict and preserves the current draft.
  const saved=rows.values().next().value;
  rows.set(saved.id,{...saved,revision:saved.revision+1,draft:{...saved.draft,description:'Änderung aus dem Haushalt'}});
  await el('house-save').click();
  await el('house-reload-recipe').waitFor();
  assert.equal(writes.length,3);
  assert.equal(await el('house-preview-nutrition').isVisible(),true);
  await el('house-revise').click();
  assert.equal(await nutritionFields('saltG').inputValue(),'1,25');
  page.once('dialog',dialog=>dialog.accept());
  await el('house-reload-recipe').click();
  await page.waitForFunction(()=>document.querySelector('#house-recipe-form [name=description]').value==='Änderung aus dem Haushalt');
  assert.equal(await nutritionFields('kcal').inputValue(),'594');

  await nutritionFields('nutritionBasis').selectOption('recipe');
  await nutritionFields('kcal').fill('2376');
  await nutritionFields('fatG').fill('0');
  await nutritionFields('saltG').fill('1,25');
  await el('house-open-preview').click();
  await el('house-save').click();
  await el('house-recipe-editor').waitFor({state:'hidden'});
  assert.equal(writes[3].nutrition.saltG,1.25);
  assert.equal(writes[3].nutrition.fatG,0);

  await go('week');
  await page.locator('button[data-view=day]').click();
  await el('day-card').click();
  await el('dialog-nutrition').locator('summary').click();
  assert.match(await el('dialog-nutrition').innerText(),/für 5 Portionen/);
  assert.equal((await nutrientValues('dialog-nutrition'))[0],'2970 kcal');
  if(screenshotDir)await el('recipe-dialog').screenshot({path:resolve(screenshotDir,'rezeptdetail.png')});
  await el('portion-plus').click();
  assert.equal((await nutrientValues('dialog-nutrition'))[0],'3267 kcal');
  await el('dialog-close').click();

  await go('archive');
  await editSaved();
  await el('house-nutrition').getByRole('button',{name:'Nährwerte entfernen'}).click();
  await el('house-open-preview').click();
  assert.equal(await el('house-preview-nutrition').isVisible(),false);
  await el('house-save').click();
  await el('house-recipe-editor').waitFor({state:'hidden'});
  assert.equal(writes[4].nutrition,null);
  await card.click();
  assert.equal(await el('dialog-nutrition').isVisible(),false);
  await el('dialog-close').click();

  for(const [ui,mode,button] of [['link','link','house-read-link'],['text','ai','house-read-ai']]){
    proposedNutrition={...originalNutrition,basis:'100g',kcal:null,fatG:0};
    await el('new-house-recipe').click();
    await page.locator('[data-import-mode='+ui+']').click();
    if(mode==='link')await el('house-import-url').fill('https://fooby.ch/fixture');
    else await el('house-ai-text').fill(nutritionLabel);
    await el(button).click();
    await el('house-preview').waitFor();
    assert.equal(lastImport.mode,mode);
    assert.deepEqual(await nutrientValues('house-preview-nutrition'),['19 g','88 g','0 g']);
    assert.match(await el('house-preview-nutrition').innerText(),/Pro 100 g/);
    await discard();
  }
  assert.equal(writes.length,5);
  console.log('PASS nutrition in link, text and photo preview, editing, cooking scale, revisions, removal and cancellation');
  assert.deepEqual(errors,[]);
  console.log('PASS automatic crop, EXIF orientation, later page, fallback, correction, replacement, removal, save, discard, reload and recipe displays');
}finally{
  await browser.close();
  server.close();
}
