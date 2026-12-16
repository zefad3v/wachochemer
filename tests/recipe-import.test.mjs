import test from 'node:test';
import assert from 'node:assert/strict';
import {extractRecipe,fetchPage,readLimited} from '../supabase/functions/recipe-import/extract.mjs';
import {parseIngredient,parseIngredientLines,repairImportedDraft,canonicalSource,householdRecipe,validateDraft} from '../prototype/household-recipes.mjs';

test('Swissmilk microdata imports ingredients without equipment and preserves uncertain amounts',()=>{
 const properties={name:'Quarkspätzli',recipeYield:'5 Portionen',prepTime:'PT35M',totalTime:'PT35M'};
 const ingredient=(amount,name)=>({tagName:'TR',children:[{textContent:amount},{textContent:name}],
  querySelector:()=>({textContent:amount})});
 const rows=[{tagName:'TR',querySelector:()=>null},ingredient('500\n g','Halbfettquark'),
  ingredient('2 - 2½ TL','Salz'),ingredient('','Butterflocken')];
 const root={querySelector:selector=>{
  const name=/"(.*?)"/.exec(selector)[1];
  return name in properties?{getAttribute:()=>null,textContent:properties[name]}:null;
 },querySelectorAll:selector=>selector.includes('recipeIngredient')?rows:
  [{querySelector:()=>({textContent:'Teig mischen.'})}]};
 const doc={querySelectorAll:()=>[],querySelector:()=>root};
 const recipe=extractRecipe(doc,s=>s);
 assert.equal(recipe.title,'Quarkspätzli');assert.equal(recipe.baseServings,5);
 assert.equal(recipe.prepMinutes,35);assert.equal(recipe.cookMinutes,null);
 assert.deepEqual(recipe.lines,['500 g Halbfettquark','2 - 2½ TL Salz','Butterflocken']);
 assert.deepEqual(recipe.steps,['Teig mischen.']);
 assert.throws(()=>extractRecipe({querySelectorAll:()=>[],querySelector:()=>null},s=>s),/no_recipe/);
});

test('Recipe graph, referenced sections, missing values and multilingual units',()=>{
 const graph=[{'@id':'s','@type':'HowToStep',text:'Umrühren.'},{'@type':['Recipe'],name:'Brei',recipeYield:'4 Personen',
   recipeIngredient:['1 ½ dl Milch','2–3 Äpfel'],recipeInstructions:[{'@type':'HowToSection',itemListElement:[{'@id':'s'}]}]}];
 const result=extractRecipe({querySelectorAll:()=>[{textContent:'invalid'},{textContent:JSON.stringify({'@graph':graph})}]},s=>s);
 assert.deepEqual(result.steps,['Umrühren.']);assert.equal(result.baseServings,4);assert.equal(result.cookMinutes,null);
 assert.equal(parseIngredient('2 kleine Zwiebeln').quantity,2);
 assert.equal(parseIngredient('2 Becher Tomaten').unit,'');
 assert.equal(extractRecipe({querySelectorAll:()=>[{textContent:JSON.stringify({...graph[1],recipeYield:'4 bis 6 Personen'})}]},s=>s).baseServings,null);
 const milk=parseIngredient(result.lines[0]);assert.equal(milk.quantity,150);assert.equal(milk.name,'Milch');assert.equal(milk.unit,'ml');
 assert.deepEqual(parseIngredient(result.lines[1]),{name:'2–3 Äpfel',unit:'',quantity:null,optional:false});
});
test('source normalisation, quantities, stable private recipes and catalog ingredient reuse',()=>{
 const source=canonicalSource('https://fooby.ch/gericht?a=1&utm_source=mail#zutaten');
 assert.equal(source,'https://fooby.ch/gericht?a=1');assert.throws(()=>canonicalSource('http://example.org'));
 const draft={source,title:'Salat',description:'',baseServings:2,prepMinutes:5,cookMinutes:0,
   ingredients:['0,5 kg Reis','Salz nach Geschmack'].map(parseIngredient),steps:['Mischen.']};
 validateDraft(draft);const {recipe,names}=householdRecipe({id:'0123',draft},{salt:'Salz'});
 assert.equal(recipe.ingredients[1].ingredientId,'salt');assert.equal(names[recipe.ingredients[0].ingredientId],'Reis');
 assert.throws(()=>validateDraft({...draft,ingredients:[parseIngredient('2 Becher Kräuter')]}));
});
test('public HTTPS redirects only, source limit and unavailable sites',async()=>{
 let called=0;
 await assert.rejects(fetchPage('https://fooby.ch/r',async()=>{called++;return Response.redirect('https://outside.example/');}),/source/);
 assert.equal(called,1);
 const page=await fetchPage('https://fooby.ch/r',async()=>new Response('Recipe',{headers:{'content-type':'text/html'}}));
 assert.equal(page.html,'Recipe');
 await assert.rejects(readLimited(new Response('abcdefgh').body,3),/size/);
});

test('optional household times, total time, image and pinch survive conversion',()=>{
 const d={title:'Quarkspätzli',description:'',source:'',baseServings:5,prepMinutes:null,cookMinutes:null,
  totalMinutes:35,image:'https://images.example/recipe.jpg',ingredients:[parseIngredient('2 Prisen Muskatnuss')],steps:['Mischen.']};
 assert.equal(d.ingredients[0].unit,'pinch');assert.equal(d.ingredients[0].quantity,2);
 validateDraft(d);
 const {recipe}=householdRecipe({id:'test',draft:d},{});
 assert.equal(recipe.prepMinutes,null);assert.equal(recipe.totalMinutes,35);assert.equal(recipe.image,d.image);
 assert.throws(()=>validateDraft({...d,totalMinutes:-1}));
 assert.throws(()=>validateDraft({...d,image:'javascript:alert(1)'}));
});

test('Swissmilk quantity ranges retain unit, ingredient name and both bounds',()=>{
 const salt=parseIngredient('2 - 2½ TL Salz');
 assert.equal(salt.name,'Salz');assert.equal(salt.unit,'tsp');assert.equal(salt.quantity,2);assert.equal(salt.quantityMax,2.5);
 const water=parseIngredient('2 - 3 l Salzwasser, zum Garen');
 assert.equal(water.quantity,2);assert.equal(water.quantityMax,3);assert.equal(water.unit,'l');
 const d={title:'Spätzli',description:'',source:'',baseServings:5,prepMinutes:null,cookMinutes:null,ingredients:[salt],steps:['Mischen.']};
 validateDraft(d);assert.equal(householdRecipe({id:'range',draft:d},{}).recipe.ingredients[0].quantityMax,2.5);
 assert.throws(()=>validateDraft({...d,ingredients:[{...salt,quantityMax:1}]}));
});

test('quantity ranges scale and aggregate both endpoints',async()=>{
 const {parseAmount}=await import('../prototype/household-recipes.mjs');
 const {ingredientTotals}=await import('../prototype/planner.mjs');
 assert.deepEqual(parseAmount('2–2½'),{quantity:2,quantityMax:2.5});
 assert.deepEqual(parseAmount('2,5'),{quantity:2.5});
 const recipes={r:{baseServings:5,ingredients:[{ingredientId:'salt',unit:'tsp',quantity:2,quantityMax:2.5}]}};
 const total=ingredientTotals({'2026-11-21|lunch':{type:'recipe',recipeId:'r',servings:10}},recipes,'2026-11-21','2026-11-21');
 assert.equal(total.items[0].quantity,4);assert.equal(total.items[0].quantityMax,5);
});

test('ingredients without source quantities can be saved without inventing a measure',()=>{
 const butter=parseIngredient('Butterflocken');
 assert.equal(butter.unit,'unspecified');assert.equal(butter.quantity,null);assert.equal(butter.name,'Butterflocken');
 const draft={title:'Spätzli',description:'',source:'',baseServings:5,prepMinutes:null,cookMinutes:null,ingredients:[butter],steps:['Mit Butterflocken belegen.']};
 validateDraft(draft);assert.equal(householdRecipe({id:'butter',draft},{}).recipe.ingredients[0].quantity,null);
 assert.equal(parseIngredient('2 Becher Milch').unit,'');
 assert.throws(()=>validateDraft({...draft,ingredients:[{...butter,quantity:1}]}));
});

test('Migusto active time stays separate from total and cooking time',()=>{
 const recipe={'@type':'Recipe',name:'Crevetten',totalTime:'PT30M',recipeIngredient:['2 Frühlingszwiebeln'],recipeInstructions:['Braten.']};
 const doc={querySelectorAll:()=>[{textContent:JSON.stringify(recipe)}],
   querySelector:()=>({textContent:'Gesamt: 30 Min. • Aktiv: ca. 30 Minuten'})};
 const result=extractRecipe(doc,s=>s);
 assert.equal(result.totalMinutes,30);assert.equal(result.activeMinutes,30);
 assert.equal(result.cookMinutes,null);assert.equal(result.prepMinutes,null);
});
test('counted vegetables and bunches retain their quantities through persistence and scaling',()=>{
 const rows=['2 Frühlingszwiebeln','1 Pak-Choi','1 Pak Choi','0.5 Bund Koriander','½ Bund Petersilie'].map(parseIngredient);
 assert.deepEqual(rows.map(r=>[r.quantity,r.unit]),[[2,'piece'],[1,'piece'],[1,'piece'],[.5,'bunch'],[.5,'bunch']]);
 assert.equal(rows[0].name,'Frühlingszwiebeln');assert.equal(rows[1].name,'Pak-Choi');
 const draft={title:'Gemüse',description:'',source:'',baseServings:2,prepMinutes:null,cookMinutes:null,totalMinutes:30,activeMinutes:20,ingredients:rows,steps:['Braten.']};
 validateDraft(draft);
 const result=householdRecipe({id:'gemuese',draft},{});
 assert.equal(result.recipe.activeMinutes,20);
 assert.equal(result.recipe.ingredients[3].unit,'bunch');
 assert.equal(parseIngredient('2 Becher Milch').unit,'');
 assert.throws(()=>validateDraft({...draft,activeMinutes:-1}));
});

import {publicAddress} from '../supabase/functions/recipe-import/public-fetch.mjs';
import {publisherUrl} from '../supabase/functions/recipe-import/extract.mjs';
test('publisher independent import accepts public HTTPS and rejects local targets',async()=>{
 assert.equal(publisherUrl('https://kochkarussell.com/gelbes-thai-curry-haehnchen/#x').hostname,'kochkarussell.com');
 for(const address of ['127.0.0.1','10.0.0.1','169.254.169.254','100.64.0.1','192.168.2.1','::1','::ffff:127.0.0.1','fc00::1','fe80::1'])assert.equal(publicAddress(address),false,address);
 assert(publicAddress('8.8.8.8'));assert(publicAddress('2606:4700:4700::1111'));
 for(const url of ['http://kochkarussell.com/r','https://127.1/r','https://[::1]/r','https://user:pw@example.org/r','https://server.local/r'])assert.throws(()=>publisherUrl(url));
 let calls=0;
 const page=await fetchPage('https://kochkarussell.com/r',async()=>++calls===1?Response.redirect('https://another-publisher.org/r'):new Response('recipe',{headers:{'content-type':'text/html'}}));
 assert.equal(calls,2);assert.equal(page.source,'https://another-publisher.org/r');
 await assert.rejects(fetchPage('https://kochkarussell.com/r',async()=>Response.redirect('https://127.0.0.1/')),/source/);
});

test('Chefkoch counts onions and cans, retains unmeasured seasonings and marks optional binder',()=>{
 const ingredients=parseIngredientLines([
  '1 kleine Zwiebel(n) (geschält und klein gewürfelt)',
  '1 kl. Dose/n Erbsen und Möhren',
  'n. B. Salz und Pfeffer',
  'n. B. Schnittlauch',
  'evtl. Saucenbinder (bei Bedarf)'
 ]);
 assert.deepEqual(ingredients.map(({unit,quantity,optional})=>[unit,quantity,optional]),[
  ['piece',1,false],['can',1,false],['to_taste',null,false],['to_taste',null,false],
  ['to_taste',null,false],['to_taste',null,true]
 ]);
 assert.equal(ingredients[0].name,'kleine Zwiebel (geschält und klein gewürfelt)');
 assert.equal(ingredients[1].name,'Erbsen und Möhren (kleine Dose)');
 assert.deepEqual(ingredients.slice(2).map(row=>row.name),['Salz','Pfeffer','Schnittlauch','Saucenbinder']);
});

test('legacy Quarkspätzli recipe restores quantities in the editor draft and scaled shopping totals',async()=>{
 const {ingredientTotals}=await import('../prototype/planner.mjs');
 const draft={title:'Quarkspätzli',description:'',source:'https://www.swissmilk.ch/de/rezepte-kochideen/rezepte/SM2018_DIVE_04/quarkspaetzli/',
  baseServings:5,prepMinutes:35,cookMinutes:null,steps:['Mischen.'],ingredients:[
   {name:'2 - 2½ TL Salz',unit:'tsp',quantity:2,optional:false},
   {name:'2 Prisen Muskatnuss',unit:'to_taste',quantity:null,optional:false},
   {name:'2 - 3 l Salzwasser, zum Garen',unit:'l',quantity:3,optional:false},
   {name:'Mehl',unit:'g',quantity:500,optional:false}
 ]};
 const fixed=validateDraft(repairImportedDraft(draft));
 assert.deepEqual(fixed.ingredients.slice(0,3),parseIngredientLines(draft.ingredients.slice(0,3).map(row=>row.name)));
 assert.equal(fixed.ingredients[3],draft.ingredients[3]);
 assert.equal(repairImportedDraft(fixed),fixed);
 assert.equal(repairImportedDraft({...draft,source:''}).ingredients[0].name,'Salz');
 const unrelated={...draft,source:'https://example.org/another-recipe'};
 assert.equal(repairImportedDraft(unrelated),unrelated);
 const differentQuantity={...draft,ingredients:[{...draft.ingredients[0],quantity:3}]};
 assert.equal(repairImportedDraft(differentQuantity),differentQuantity);
 const {recipe,names}=householdRecipe({id:'spaetzli',draft},{});
 const date='2026-12-04';
 const {items}=ingredientTotals({[date+'|lunch']:{type:'recipe',recipeId:recipe.id,servings:2.5}},{[recipe.id]:recipe},date,date);
 const amounts=Object.fromEntries(items.map(row=>[names[row.ingredientId],[row.quantity,row.quantityMax??null]]));
 assert.deepEqual(amounts,{Salz:[1,1.25],Muskatnuss:[1,null],'Salzwasser, zum Garen':[1,1.5],Mehl:[250,null]});
});

test('ambiguous nested fractional Stück quantities remain visible for correction before scaling',async()=>{
 const {ingredientTotals}=await import('../prototype/planner.mjs');
 for(const name of ['0.5 Koriander','0.5 Stück 0.5 Koriander','½ Stk. 1/2 Koriander']){
  assert.deepEqual(parseIngredient(name),{name,quantity:null,unit:'',optional:false});
 }
 const rows=['½ Bund Koriander','0,5 Bund Koriander','1/2 Stück Limette','0,125 Stück Limette'].map(parseIngredient);
 assert.deepEqual(rows.map(({name,quantity,unit})=>[name,quantity,unit]),[
  ['Koriander',0.5,'bunch'],['Koriander',0.5,'bunch'],['Limette',0.5,'piece'],['Limette',0.125,'piece']
 ]);
 const draft={title:'Salat',description:'',source:'',baseServings:4,prepMinutes:null,cookMinutes:null,ingredients:rows,steps:['Mischen.']};
 const {recipe,names}=householdRecipe({id:'salat',draft},{});
 const {items}=ingredientTotals({'2026-12-16|lunch':{type:'recipe',recipeId:recipe.id,servings:3}},
   {[recipe.id]:recipe},'2026-12-16','2026-12-16');
 assert.deepEqual(items.map(item=>[names[item.ingredientId],item.unit,item.quantity]),[
  ['Koriander','bunch',0.75],['Limette','piece',0.46875]
 ]);
});

test('duplicate candidates use normalised source, title and recipe content from the supplied household only',async()=>{
 const {recipeDuplicateCandidates}=await import('../prototype/household-recipes.mjs');
 const imported={title:'Gemüse, gebraten',source:'https://example.org/r?a=1',steps:['Braten.'],
  ingredients:[parseIngredient('½ Bund Koriander'),parseIngredient('1 Stück Limette')]};
 const row=(id,changes)=>({id,draft:{...imported,title:'Anderer Titel',source:'',ingredients:[],steps:[],...changes}});
 const household=[
  row('source',{source:imported.source+'&utm_source=mail#zutaten'}),
  row('title',{title:'  GEMÜSE,  GEBRATEN '}),
  row('content',{ingredients:[parseIngredient('2 Stück Limette'),parseIngredient('1 Bund Koriander')],steps:imported.steps}),
  row('different',{source:'https://example.org/r?a=2',ingredients:imported.ingredients,steps:['Kochen.']})
 ];
 assert.deepEqual(recipeDuplicateCandidates(imported,household).map(({id,reasons})=>[id,reasons]),[
  ['source',['gleiche Quelle']],['title',['gleicher Titel']],['content',['gleiche Zutaten und Schritte']]
 ]);
 assert.deepEqual(recipeDuplicateCandidates(imported,[]),[]);
});
