import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validNutrition,nutritionForCooking} from '../src/domain/nutrition.mjs';
import {validateRecipe} from '../src/domain/model.mjs';
import {householdRecipe,validateDraft} from '../prototype/household-recipes.mjs';
import {extractRecipe} from '../supabase/functions/recipe-import/extract.mjs';
import {importedAiNutrition} from '../supabase/functions/recipe-import/nutrition.mjs';
import {originalNutrition,aiNutrition,structuredRecipe} from './nutrition-fixture.mjs';

function extract(...nodes) {
  const doc = {querySelectorAll:()=>[{textContent:JSON.stringify({'@graph':nodes})}]};
  return extractRecipe(doc,text=>text);
}

test('structured link import keeps published values and follows NutritionInformation references',()=>{
  const {nutrition,...recipe} = structuredRecipe;
  const result = extract({...recipe,nutrition:{'@id':'n'}},{...nutrition,'@id':'n'});
  assert.equal(result.baseServings,4);
  assert.deepEqual(result.nutrition,originalNutrition);
  assert.equal(result.description,recipe.description);
  assert.equal(extract(recipe).nutrition,undefined);
  assert.equal(extract({...recipe,nutrition:{...nutrition,servingSize:'80 g'}}).nutrition,undefined);
  assert.equal(extract({...recipe,recipeYield:'4–6 Portionen',nutrition:{...nutrition,servingSize:null}}).nutrition,undefined);
  assert.deepEqual(extract({...recipe,nutrition:{...nutrition,servingSize:null}}).nutrition,originalNutrition);
  assert.equal(extract({...recipe,nutrition:{...nutrition,calories:'2485 kJ (594 kcal)'}}).nutrition.kcal,594);
  const per100g=extract({...recipe,nutrition:{servingSize:'100 g',calories:'418,4 kJ',fatContent:'0 g',
    proteinContent:'1,25 g',sodiumContent:'2 g',saltContent:'<1 g',sugarContent:'2-3 g'}}).nutrition;
  assert.deepEqual(per100g,{...originalNutrition,basis:'100g',kcal:418.4/4.184,fatG:0,proteinG:1.25,carbohydrateG:null});
});

test('AI extraction validates basis, explicit units, zero and missing values',()=>{
  assert.deepEqual(importedAiNutrition(aiNutrition),originalNutrition);
  assert.equal(importedAiNutrition({...aiNutrition,basis:null}),null);
  const all = importedAiNutrition({...aiNutrition,basis:'recipe',totalWeightG:'1298,5 g',kcal:'594 kcal / 2485 kJ',
    fiberG:'8,25 g',sugarG:'0 g',saturatedFatG:'2 g',saltG:'1.1 g'});
  assert.deepEqual(all,{...originalNutrition,basis:'recipe',totalWeightG:1298.5,
    fiberG:8.25,sugarG:0,saturatedFatG:2,saltG:1.1});
  for (const value of ['2','< 2 g','2 mg','-2 g','NaN g','Infinity g',2]) {
    assert.equal(importedAiNutrition({...aiNutrition,saltG:value}).saltG,null);
  }
});

test('only recipe totals with known reference servings follow the selected cooking quantity',()=>{
  const totals = {...originalNutrition,basis:'recipe',kcal:2376,fatG:0,totalWeightG:1000};
  assert.deepEqual(nutritionForCooking(totals,2.5),{...totals,kcal:1485,fatG:0,referenceServings:2.5,
    proteinG:11.875,carbohydrateG:55,totalWeightG:625});
  assert.equal(nutritionForCooking(originalNutrition,8),originalNutrition);
  for (const n of [{...totals,basis:'100g'}, {...totals,referenceServings:null}]) {
    assert.equal(nutritionForCooking(n,8),n);
  }
  assert.equal(nutritionForCooking(null,8),null);
});

test('private and bundled recipes accept the same optional nutrition data',()=>{
  const privateDraft = {title:'Test',description:'Alte Nährwertangaben: 594 kcal',source:'',baseServings:4,
    prepMinutes:null,cookMinutes:null,ingredients:[{name:'Rosenkohl',quantity:800,unit:'g',optional:false}],
    steps:['Kochen.']};
  const {recipe} = householdRecipe({id:'fixture',draft:{...privateDraft,nutrition:originalNutrition}},{});
  assert.deepEqual(recipe.nutrition,originalNutrition);
  assert.equal(recipe.description,privateDraft.description);
  assert.equal(householdRecipe({id:'fixture',draft:privateDraft},{}).recipe.nutrition,undefined);
  const legacyPublic = JSON.parse(readFileSync('data/recipes/'+
    JSON.parse(readFileSync('data/recipe-index.json','utf8')).recipes[0].slug+'.json','utf8'));
  const ids = new Set(legacyPublic.ingredients.map(row=>row.ingredientId));
  validateRecipe(legacyPublic,ids);
  validateRecipe({...legacyPublic,nutrition:{basis:'100g',source:'manual',fatG:0}},ids);
  for (const nutrition of [{basis:'100g',source:'manual',fatG:null},{...originalNutrition,kcal:-1},
    {...originalNutrition,saltG:Infinity},{...originalNutrition,kcal:NaN},{...originalNutrition,fatG:'0'},
    {...originalNutrition,referenceServings:0},{...originalNutrition,totalWeightG:-1},
    {...originalNutrition,basis:'unknown'},{...originalNutrition,source:'estimate'}]) {
    assert.equal(validNutrition(nutrition),false);
    assert.throws(()=>validateDraft({...privateDraft,nutrition}),/Nährwerte/);
    assert.throws(()=>validateRecipe({...legacyPublic,nutrition},ids),/nutrition/);
  }
});
