// Generate a magazine-style page from the project's own food image. The seeded
// grain models a detailed camera capture and keeps the regression reproducible.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {validPage} from '../supabase/functions/recipe-import/pages.mjs';
import {parseIngredientLines} from '../prototype/household-recipes.mjs';

export async function detailPhotoCheck(page,legacy=false){
  const pages=[],files=[];
  const sizes=[[1152,1536],[1920,2560],[3024,4032],[2448,3264]];
  for(const [width,height] of sizes){
    const result=await page.evaluate(async({width,height})=>{
      const {preparePage}=await import('/prototype/import-pages.mjs');
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d'), image=new Image();
      image.src='/prototype/assets/recipes/poulet-fajitas.webp';
      await image.decode();
      ctx.drawImage(image,0,0,width,height);
      const paperTop=Math.floor(height*.66);
      ctx.fillStyle='#f3ecdc';ctx.fillRect(0,paperTop,width,height-paperTop);
      ctx.fillStyle='#262018';
      ctx.font='bold '+Math.round(width*.036)+'px serif';
      ctx.fillText('Rosenkohl-Spaghetti',width*.06,height*.72);
      ctx.font=Math.round(width*.019)+'px sans-serif';
      ['800 g Rosenkohl','350 g Spaghetti','3/4 TL Salz','2 EL Olivenöl','3 EL Olivenöl'].forEach((s,i)=>{
        ctx.fillText(s,width*.06,height*(.77+i*.038));
      });
      const pixels=ctx.getImageData(0,0,width,height);
      const paperOffset=4*width*paperTop;
      let seed=23061;
      for(let i=0;i<pixels.data.length;i+=4){
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        const delta=((seed>>>24)-128)*(i<paperOffset ? .63 : .17);
        for(let j=0;j<3;j++)pixels.data[i+j]+=delta;
      }
      ctx.putImageData(pixels,0,0);
      const original=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.91));
      const originalUrl=await new Promise(resolve=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(original);
      });
      const attempts=[];
      const proto=HTMLCanvasElement.prototype,encode=proto.toBlob,url=proto.toDataURL;
      proto.toBlob=function(cb,type,q){
        encode.call(this,blob=>{attempts.push([this.width,this.height,q,23+4*Math.ceil(blob.size/3)]);cb(blob);},type,q);
      };
      proto.toDataURL=function(type,q){
        const data=url.call(this,type,q);attempts.push([this.width,this.height,q,data.length]);return data;
      };
      try{
        return {bytes:original.size,originalUrl,attempts,data:await preparePage(original)};
      }catch(e){return {bytes:original.size,attempts,error:e.message};}
      finally{proto.toBlob=encode;proto.toDataURL=url;}
    },{width,height});
    const {data,originalUrl,...metrics}=result;
    console.log(JSON.stringify({input:[width,height],...metrics}));
    if(legacy){
      if(width===1920)assert.match(result.error,/zu gross/);
      continue;
    }
    assert.ok(validPage(data),'accepted by edge JPEG validator');
    if(width===1920)assert.ok(result.attempts.at(-1)[1]<2560,'adaptive resize exercised');
    if(process.env.CHECK_OCR==='1'){
      const text=execFileSync('tesseract',['stdin','stdout','-l','eng','--psm','11'],{
        input:Buffer.from(data.split(',')[1],'base64'),stdio:['pipe','pipe','ignore']}).toString();
      assert.match(text,/Rosenkohl-Spaghetti/i);
      const lines=text.split(/\r?\n/).map(line=>line.trim());
      const ingredients=parseIngredientLines(lines);
      for(const [name,quantity] of [['Rosenkohl',800],['Spaghetti',350],['Salz',.75]]){
        assert.ok(ingredients.some(row=>row.name===name && row.quantity===quantity),'OCR '+name);
      }
    }
    files.push({name:'Rezept-'+width+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from(originalUrl.split(',')[1],'base64')});
    pages.push(data);
  }
  if(legacy)return;
  const request=JSON.stringify({householdId:'30000000-0000-4000-8000-000000000001',mode:'photo',text:'',url:'',pages});
  console.log('Four-page request bytes',Buffer.byteLength(request));
  assert.ok(Buffer.byteLength(request)<=5604096);
  return files;
}
