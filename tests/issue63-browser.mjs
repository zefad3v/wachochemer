import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname,resolve} from 'node:path';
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
const go=tab=>page.locator('.bottom-nav [data-tab='+tab+']').click();
const previewImage=el('house-preview-image');
const rows=new Map(),entries={},writes=[];
let proposal,lastImport;
const snapshot=()=>({householdId:'fixture',recipeRows:[...rows.values()],plan:{version:2,entries},revisions:{},
  household:{adults:2,children:0,babies:0,adultsShare:1,childrenShare:1,babiesShare:0}});

async function syntheticPage(name,colour,rotate=false){
  const encoded=await page.evaluate(({colour,rotate,recipe})=>{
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
    if(!rotate)return canvas.toDataURL('image/jpeg',.92).split(',')[1];
    const rotated=document.createElement('canvas');
    rotated.width=1000;rotated.height=800;
    const raw=rotated.getContext('2d');
    raw.translate(0,800);raw.rotate(-Math.PI/2);raw.drawImage(canvas,0,0);
    return rotated.toDataURL('image/jpeg',.92).split(',')[1];
  },{colour,rotate,recipe});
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
    return {source:'',draft:{...recipe,dishPhoto:proposal}};
  });
  await page.exposeFunction('fixtureSaveRecipe',(id,revision,draft)=>{
    assert.equal(revision,rows.get(id)?.revision??0);
    assert.equal(draft.pages,undefined);
    assert.equal(draft.dishPhoto,undefined);
    rows.set(id,{id,revision:revision+1,draft});
    writes.push(draft);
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
        saveRecipe:async(_target,id,revision,draft)=>{await window.fixtureSaveRecipe(id,revision,draft);await refresh();},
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

  await importPhoto([text,orange],{...box,pageIndex:1});
  const multi=await inspectImage(previewImage);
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

  const card=page.locator('.archive-card').filter({hasText:recipe.title});
  await page.reload();
  await go('archive');
  await card.waitFor();
  assert.equal(await card.locator('img').getAttribute('src'),savedImage);
  await card.click();
  assert.deepEqual(await inspectImage(el('dialog-image')),multi);
  await el('dialog-close').click();
  await go('week');
  if(await el('screen-week').getAttribute('data-view')!=='day')await page.locator('button[data-view=day]').click();
  await el('day-edit').click();
  await el('meal-kind').selectOption('recipe');
  await el('meal-recipe-search').fill(recipe.title);
  await page.locator('#meal-recipe-options [data-pick-recipe]').click();
  await page.locator('#meal-form button[type=submit]').click();
  await el('meal-editor').waitFor({state:'hidden'});
  assert.equal(await el('day-card').locator('img').getAttribute('src'),savedImage);
  await page.locator('button[data-view=week]').click();
  assert.equal(await el('week-overview').locator('.day-select').filter({hasText:recipe.title}).locator('img').getAttribute('src'),savedImage);

  await go('archive');
  await card.click();
  await page.getByRole('button',{name:'Rezept bearbeiten',exact:true}).click();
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
  await page.getByRole('button',{name:'Rezept bearbeiten',exact:true}).click();
  assert.equal(await el('house-photo-thumb').getAttribute('src'),replacement);
  await el('house-remove-photo').click();
  await el('house-open-preview').click();
  await el('house-save').click();
  await el('house-recipe-editor').waitFor({state:'hidden'});
  assert.equal(writes.length,3);
  assert.equal(writes[2].image,'');
  await card.waitFor();
  assert.equal(await card.locator('img').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS automatic crop, EXIF orientation, later page, fallback, correction, replacement, removal, save, discard, reload and recipe displays');
}finally{
  await browser.close();
  server.close();
}
