import {aiNutrition,nutritionLabel,originalNutrition,structuredRecipe} from './nutrition-fixture.mjs';
import {strict as assert} from 'node:assert';
import {createRecipeImportHandler} from '../supabase/functions/recipe-import/handler.ts';
import {fetchPage} from '../supabase/functions/recipe-import/extract.mjs';
const handleRecipeImport=createRecipeImportHandler((url:string)=>fetchPage(url,globalThis.fetch));
Deno.test('Import checks access first, bounds AI cost, keeps the API key server side, and only returns a draft', async()=>{
  const originalFetch=globalThis.fetch;
  const env={SUPABASE_URL:'https://project.example',SUPABASE_ANON_KEY:'test-public',OPENAI_API_KEY:'test-only',OPENAI_RECIPE_MODEL:'test-model'};
  const previous=Object.fromEntries(Object.keys(env).map(k=>[k,Deno.env.get(k)]));
  const uuid='30000000-0000-4000-8000-000000000001';
  const post=(mode:string,text='',url='')=>handleRecipeImport(new Request('https://edge.example',{method:'POST',
    headers:{Authorization:'Bearer fixture'},body:JSON.stringify({mode,text,url,householdId:uuid})}));
  let expectedModel='test-model';
  let access=200, calls:string[]=[], includesNutrition=false;
  const microdata=`<div itemscope itemtype="https://schema.org/Recipe">
    <span itemprop="name">Testrezept</span><meta itemprop="recipeYield" content="4 Portionen">
    <div itemprop="recipeIngredient"><span>2</span><span>Äpfel</span></div>
    <div itemprop="recipeInstructions">Schneiden.</div>
    <div itemprop="nutrition" itemscope itemtype="https://schema.org/NutritionInformation">
      <meta itemprop="servingSize" content="100 g"><meta itemprop="calories" content="4.184 kJ">
      <span itemprop="fatContent">0 g</span><span itemprop="sodiumContent">1 g</span>
    </div></div>`;
  const dish={title:'Salat',description:'',baseServings:2,prepMinutes:5,cookMinutes:0,lines:['1 EL Öl'],steps:['Mischen.']};
  try {
    for(const [k,v] of Object.entries(env))Deno.env.set(k,v);
    globalThis.fetch=async(input,options)=>{
      const url=String(input);calls.push(url);
      if(url.startsWith(env.SUPABASE_URL))return Response.json(true,{status:access});
      if(url.startsWith('https://fooby.ch/')){
        assert.equal(new Headers(options?.headers).has('authorization'),false);
        if(url.endsWith('/microdata'))return new Response(microdata,{headers:{'content-type':'text/html'}});
        return new Response('<html><body><script type="application/ld+json">'+JSON.stringify(includesNutrition?structuredRecipe:{'@type':'Recipe',name:'Suppe',recipeIngredient:['1 l Wasser'],recipeInstructions:'Kochen.'})+'</script></body></html>',{headers:{'content-type':'text/html'}});
      }
      assert.equal(url,'https://api.openai.com/v1/responses');
      const payload=JSON.parse(String(options?.body));
      assert.equal(payload.store,false); assert.equal(payload.text.format.strict,true);
      assert(payload.text.format.schema.required.includes('nutrition'));
      assert.deepEqual(payload.text.format.schema.properties.nutrition.type,['object','null']);
      assert.match(payload.instructions,/F, Kh und E/);
      assert.equal(payload.input,includesNutrition?nutritionLabel:'Kopierter Rezepttext'); assert.equal(payload.model,expectedModel);
      assert.equal(new Headers(options?.headers).get('Authorization'),'Bearer test-only');
      return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(includesNutrition?{...dish,baseServings:4,nutrition:aiNutrition}:dish)}]}]});
    };
    access=403;assert.equal((await post('ai','Kopierter Rezepttext')).status,403);assert.equal(calls.length,1);
    access=200;calls=[];
    const ordinary=await post('link','','https://fooby.ch/suppe');
    assert.equal((await ordinary.json()).draft.title,'Suppe');assert.equal(calls.length,2);
    calls=[];
    const structured=await post('ai','','https://fooby.ch/suppe');
    assert.equal((await structured.json()).draft.title,'Suppe');
    assert.equal(calls.length,2);
    const result=await post('ai','Kopierter Rezepttext');
    assert.deepEqual((await result.json()).draft,{...dish,image:''});
    includesNutrition=true;
    for(const [mode,text,url] of [['link','','https://fooby.ch/suppe'],['ai',nutritionLabel,'']]){
      calls=[];
      const response=await post(mode,text,url);
      assert.equal(response.status,200);
      const {draft}=await response.json();
      assert.equal(draft.baseServings,4);
      assert.deepEqual(draft.nutrition,originalNutrition);
      assert.equal(calls.length,2,'one reservation plus one page fetch or one AI call');
      assert.equal(calls.filter(url=>url.startsWith('https://api.openai.com')).length,Number(mode==='ai'));
    }
    calls=[];
    const microdataResponse=await post('link','','https://fooby.ch/microdata');
    const {draft}=await microdataResponse.json();
    assert.equal(microdataResponse.status,200);
    assert.deepEqual(draft.nutrition,{...originalNutrition,basis:'100g',kcal:1,
      fatG:0,proteinG:null,carbohydrateG:null});
    assert.equal(calls.length,2);
    includesNutrition=false;
    Deno.env.delete('OPENAI_RECIPE_MODEL');
    expectedModel='gpt-6-luna';
    assert.equal((await post('ai','Kopierter Rezepttext')).status,200);
    access=429;assert.equal((await post('ai','Kopierter Rezepttext')).status,429);
    access=200;Deno.env.delete('OPENAI_API_KEY');
    assert.equal((await post('ai','','https://fooby.ch/suppe')).status,200);
    assert.equal((await (await post('ai','Kopierter Rezepttext')).json()).code,'ai_setup');
  } finally {
    globalThis.fetch=originalFetch;
    for(const [key,value] of Object.entries(previous))if(value===undefined)Deno.env.delete(key);else Deno.env.set(key,value);
  }
});

Deno.test('Photographs use the household AI quota and return only a reviewable draft',async()=>{
  const fetchSaved=globalThis.fetch, key=Deno.env.get('OPENAI_API_KEY');
  Deno.env.set('OPENAI_API_KEY','fixture');
  // Structurally invalid or oversized uploads must fail before reserving an import.
  const post=(pages:unknown[])=>handleRecipeImport(new Request('https://edge.example',{
    method:'POST',headers:{Authorization:'Bearer fixture'},body:JSON.stringify({
      householdId:'30000000-0000-4000-8000-000000000001',mode:'photo',pages,text:'',url:''
    })
  }));
  let calls=0,allowed=false,readable=false,busy=false;
  let proposed:unknown;
  const page='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AL+AD//Z';
  try{
    globalThis.fetch=async(url,opts)=>{
      calls++;
      const body=JSON.parse(String(opts?.body));
      if(String(url).endsWith('reserve_recipe_import')){
        assert.equal(body.use_ai,true);
        return Response.json(true,{status:allowed?200:403});
      }
      assert.equal(String(url),'https://api.openai.com/v1/responses');
      assert.equal(body.store,false);
      assert.deepEqual(body.input[0].content,[page,page].map(image_url=>({type:'input_image',image_url,detail:'high'})));
      const schema=body.text.format.schema;
      assert.equal(body.text.format.strict,true);
      assert(schema.required.includes('dishPhoto'));
      assert(schema.required.includes('nutrition'));
      assert.deepEqual(schema.properties.dishPhoto.type,['object','null']);
      assert.deepEqual(schema.properties.dishPhoto.required,['pageIndex','x','y','width','height']);
      assert.match(body.instructions,/pageIndex zählt ab 0/);
      if(busy)return new Response(null,{status:429});
      const draft={title:readable?'Pasta':'',lines:['1,5 EL Öl'],steps:['Mischen.'],review:[],dishPhoto:proposed,
        nutrition:proposed==null?{...aiNutrition,basis:null}:aiNutrition};
      return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(draft)}]}]});
    };
    for(const pages of [[],Array(5).fill(page),['https://example.org/photo'],[page.slice(0,-4)],['x'.repeat(1400001)]]){
      assert.equal((await post(pages)).status,400);
    }
    assert.equal(calls,0);
    assert.equal((await post([page,page])).status,403);
    assert.equal(calls,1);
    allowed=true;
    assert.equal((await (await post([page,page])).json()).code,'no_recipe');
    busy=true;
    assert.equal((await (await post([page,page])).json()).code,'ai_busy');
    busy=false;readable=true;
    const valid={pageIndex:1,x:.1,y:.1,width:.8,height:.4};
    for(const value of [valid,null,undefined,{...valid,pageIndex:2},{...valid,pageIndex:.5},
      {...valid,x:-.1},{...valid,y:.8},{...valid,width:0},{...valid,width:'0.8'},
      {...valid,height:Infinity},{pageIndex:1}]){
      proposed=value;
      const before:number=calls;
      const response=await post([page,page]);
      assert.equal(response.status,200);
      const {draft,source}=await response.json();
      assert.equal(draft.title,'Pasta');
      assert.deepEqual(draft.dishPhoto,value===valid?valid:null);
      assert.equal(source,'');
      assert.deepEqual(draft.nutrition,value==null?undefined:originalNutrition);
      assert.equal(calls-before,2,'one quota reservation and one AI request');
    }
  }finally{
    globalThis.fetch=fetchSaved;
    if(key===undefined)Deno.env.delete('OPENAI_API_KEY');else Deno.env.set('OPENAI_API_KEY',key);
  }
});
