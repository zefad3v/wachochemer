// Synthetic recipe and label for #66, with no publisher HTML or photograph.
export const nutritionLabel = 'Nährwerte pro Portion (¼ des Rezepts): 594 kcal, F 18 g, Kh 88 g, E 19 g.';
export const originalNutrition = {
  basis:'serving',source:'original',referenceServings:4,totalWeightG:null,
  kcal:594,proteinG:19,carbohydrateG:88,fatG:18,fiberG:null,sugarG:null,saturatedFatG:null,saltG:null
};
export const aiNutrition = {
  basis:'serving',referenceServings:4,totalWeightG:null,
  kcal:'594 kcal',proteinG:'19 g',carbohydrateG:'88 g',fatG:'18 g',
  fiberG:null,sugarG:null,saturatedFatG:null,saltG:null
};
export const structuredRecipe = {
  '@type':'Recipe',name:'Rosenkohl-Spaghetti',description:'Synthetisches Rezept für den Importtest',
  recipeYield:'4 Portionen',recipeIngredient:['350 g Spaghetti','800 g Rosenkohl'],
  recipeInstructions:['Spaghetti kochen.','Rosenkohl unterheben.'],
  nutrition:{'@type':'NutritionInformation',servingSize:'1 Portion',calories:'594 kcal',
    proteinContent:'19 g',carbohydrateContent:'88 g',fatContent:'18 g'}
};
