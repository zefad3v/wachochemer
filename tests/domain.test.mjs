import test from 'node:test';
import assert from 'node:assert/strict';
import {validateIngredientCatalog,validateRecipe,validateRecipes,weekDates,parseCalendarDate,scaleQuantity,validateHousehold,validateMealAssignment} from '../src/domain/model.mjs';
const catalog={schemaVersion:1,ingredients:[{id:'egg',names:{'de-CH':'Eier'},defaultUnit:'piece'},{id:'salt',names:{'de-CH':'Salz'},defaultUnit:'to_taste'}]};
const recipe={schemaVersion:1,id:'egg-recipe',slug:'egg-recipe',locale:'de-CH',title:'Eier',baseServings:3,prepMinutes:5,cookMinutes:10,ingredients:[{ingredientId:'egg',quantity:3,unit:'piece'},{ingredientId:'salt',quantity:null,unit:'to_taste',optional:true}],instructions:{'de-CH':['Kochen.']}};
const clone=x=>structuredClone(x);
test('valid data and schema',()=>{assert.deepEqual(validateRecipes([recipe],catalog),{ingredientCount:2,recipeCount:1});assert.equal(validateRecipe(recipe,validateIngredientCatalog(catalog)),recipe)});
test('duplicate IDs and slugs are rejected',()=>{const c=clone(catalog);c.ingredients.push(clone(c.ingredients[0]));assert.throws(()=>validateIngredientCatalog(c),/duplicate/);assert.throws(()=>validateRecipes([recipe,clone(recipe)],catalog),/duplicate recipe ID/);const duplicate=clone(recipe);duplicate.id='other';assert.throws(()=>validateRecipes([recipe,duplicate],catalog),/duplicate recipe slug/)});
test('unknown references and units fail',()=>{const a=clone(recipe);a.ingredients[0].ingredientId='missing';assert.throws(()=>validateRecipe(a,validateIngredientCatalog(catalog)),/unknown ingredientId/);a.ingredients[0].ingredientId='egg';a.ingredients[0].unit='handful';assert.throws(()=>validateRecipe(a,validateIngredientCatalog(catalog)),/unknown unit/)});
test('invalid quantities, optional flags and instructions fail',()=>{for(const q of [0,-1,Infinity,NaN,null]){const r=clone(recipe);r.ingredients[0].quantity=q;assert.throws(()=>validateRecipe(r,validateIngredientCatalog(catalog)),/invalid quantity/)}const r=clone(recipe);r.ingredients[1].quantity=1;assert.throws(()=>validateRecipe(r,validateIngredientCatalog(catalog)),/to_taste/);r.ingredients[1].quantity=null;r.instructions['de-CH']=[];assert.throws(()=>validateRecipe(r,validateIngredientCatalog(catalog)),/invalid instructions/)});
test('Thursday-to-Wednesday and year boundaries',()=>{assert.deepEqual(weekDates('2026-10-30'),['2026-10-29','2026-10-30','2026-10-31','2026-11-01','2026-11-02','2026-11-03','2026-11-04']);assert.deepEqual(weekDates('2027-01-01'),['2026-12-31','2027-01-01','2027-01-02','2027-01-03','2027-01-04','2027-01-05','2027-01-06'])});
test('all seven configured week starts produce seven consecutive local calendar dates',()=>{
 const anchor='2026-12-31';
 for(let start=0;start<7;start++){
  const days=weekDates(anchor,start);
  assert.equal(days.length,7);
  assert.equal(new Date(days[0]+'T12:00:00Z').getUTCDay(),start);
  assert(days.includes(anchor),`${anchor} belongs to week starting ${start}`);
  for(let i=1;i<7;i++){
   const previous=new Date(days[i-1]+'T12:00:00Z');previous.setUTCDate(previous.getUTCDate()+1);
   assert.equal(days[i],previous.toISOString().slice(0,10),`start ${start}, day ${i}`);
  }
 }
});
test('week dates cross leap day and remain stable across DST calendar boundaries',()=>{
 assert.deepEqual(weekDates('2024-02-29',1),['2024-02-26','2024-02-27','2024-02-28','2024-02-29','2024-03-01','2024-03-02','2024-03-03']);
 assert.deepEqual(weekDates('2027-03-28',0),['2027-03-28','2027-03-29','2027-03-30','2027-03-31','2027-04-01','2027-04-02','2027-04-03']);
});
test('DST and invalid dates',()=>{assert.equal(weekDates('2027-03-28',1)[0],'2027-03-22');for(const d of ['2027-02-29','2026-02-30','2026-13-01'])assert.throws(()=>parseCalendarDate(d),/invalid calendar date/);assert.throws(()=>weekDates('2026-10-30',8),/invalid start/)});
test('precise portion scaling',()=>{assert.equal(scaleQuantity({unit:'g',quantity:200},3,1.5),100);assert.equal(scaleQuantity({unit:'piece',quantity:1},3,2),2/3);assert.equal(scaleQuantity({unit:'to_taste',quantity:null},3,5),null);assert.throws(()=>scaleQuantity({unit:'g',quantity:200},3,0),/invalid servings/)});
test('household and meal assignment contracts',()=>{const h={adults:2,children:1,weekStartsOn:4};assert.equal(validateHousehold(h),h);assert.throws(()=>validateHousehold({...h,adults:-1}),/invalid counts/);const a={date:'2026-10-29',meal:'dinner',recipeId:'egg-recipe',servings:5};assert.equal(validateMealAssignment(a,new Set(['egg-recipe'])),a);assert.throws(()=>validateMealAssignment({...a,recipeId:'missing'},new Set(['egg-recipe'])),/unknown recipe/)});
