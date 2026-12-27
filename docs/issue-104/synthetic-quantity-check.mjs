import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root = resolve(process.env.WACHOCHEMER_ROOT || '.');
const {parseIngredient, parseIngredientLines, validateDraft, householdRecipe} =
  await import(pathToFileURL(resolve(root, 'prototype/household-recipes.mjs')));
const {cookingTotals} = await import(pathToFileURL(resolve(root, 'src/domain/planning.mjs')));

const source = [
  '½ Bund Koriander', '0,5 Bund Koriander', '0.5 Bund Koriander',
  '1/2 Stück Limette', '0,125 Stück Limette',
  '1 ½ dl Milch', '2–2½ TL Salz', '1 - 3 grosse EL Currypaste',
  '2 Knoblauchzehen, fein gehackt', '1 Dose Kichererbsen, abgetropft',
  '0.5 Koriander'
];
const parsed = parseIngredientLines(source);
const unresolved = parsed.at(-1);
assert.deepEqual(unresolved,{name:'0.5 Koriander',quantity:null,unit:'',optional:false});
const rows = parsed.slice(0,-1);
const draft = {title:'Synthetischer QA-Salat',description:'',source:'',baseServings:4,
  prepMinutes:null,cookMinutes:null,ingredients:rows,steps:['Alles mischen.']};
validateDraft(draft);
const {recipe,names} = householdRecipe({id:'synthetic-qa',draft},{});
const totals = cookingTotals({version:2,entries:{
  '2026-12-27|lunch':{type:'recipe',recipeId:recipe.id,cookedServings:3,consumedServings:3},
  '2026-12-27|dinner':{type:'recipe',recipeId:recipe.id,cookedServings:1,consumedServings:1}
}},{[recipe.id]:recipe},'2026-12-27','2026-12-27');
assert.deepEqual(totals.warnings,[]);
const oneMeal = cookingTotals({version:2, entries:{
  '2026-12-27|lunch':{type:'recipe',recipeId:recipe.id,cookedServings:3,consumedServings:3},
}},{[recipe.id]:recipe},'2026-12-27','2026-12-27');
const corianderPiece = parseIngredient('0.5 Stück Koriander');
assert.equal(corianderPiece.quantity * 3 / draft.baseServings,0.375);
assert.equal(new Intl.NumberFormat('de-CH',{maximumFractionDigits:2}).format(0.375),'0.38');
assert.equal(oneMeal.items.find(row=>names[row.ingredientId]==='Koriander').quantity,1.125);
const byName = Object.fromEntries(totals.items.map(item=>[names[item.ingredientId],[item.unit,item.quantity,item.quantityMax??null]]));
assert.deepEqual(byName.Koriander,['bunch',1.5,null]);
assert.deepEqual(byName.Limette,['piece',0.625,null]);
assert.deepEqual(byName.Milch,['ml',150,null]);
assert.deepEqual(byName.Salz,['tsp',2,2.5]);
assert.deepEqual(byName['Currypaste (grosse EL)'],['tbsp',1,3]);
assert.equal(parseIngredient('2 Knoblauchzehen, fein gehackt').quantity,2);
assert.equal(parseIngredient('2 Knoblauchzehen, fein gehackt').unit,'piece');
assert.equal(parseIngredient('1 Dose Kichererbsen, abgetropft').unit,'can');
console.log(JSON.stringify({parsed:rows.map(({name,quantity,quantityMax,unit,optional})=>({name,quantity,quantityMax,unit,optional})),totals:byName},null,2));
console.log('PASS synthetic import -> validation -> household recipe -> scaled aggregate');
