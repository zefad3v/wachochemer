export const nutrientKeys = Object.freeze([
  'kcal', 'proteinG', 'carbohydrateG', 'fatG', 'fiberG', 'sugarG', 'saturatedFatG', 'saltG'
]);
export const nutritionBases = Object.freeze(['serving', '100g', 'recipe']);
const referenceKeys = ['referenceServings', 'totalWeightG'];
const allowedKeys = new Set(['basis', 'source', ...referenceKeys, ...nutrientKeys]);
const nonnegative = value => Number.isFinite(value) && value >= 0;

export function validNutrition(value) {
  if (value == null) return true;
  return typeof value === 'object' && !Array.isArray(value)
    && nutritionBases.includes(value.basis) && ['original', 'manual'].includes(value.source)
    && Object.keys(value).every(key => allowedKeys.has(key))
    && nutrientKeys.some(key => nonnegative(value[key]))
    && nutrientKeys.every(key => value[key] == null || nonnegative(value[key]))
    && referenceKeys.every(key => value[key] == null || (nonnegative(value[key]) && value[key] > 0));
}

// The selected servings are the cooking quantity. Only recipe totals with a known reference scale.
export function nutritionForCooking(nutrition, servings) {
  if (!nutrition || nutrition.basis !== 'recipe' || !(nutrition.referenceServings > 0)
    || !Number.isFinite(servings) || servings <= 0 || servings === nutrition.referenceServings) return nutrition;
  const factor = servings / nutrition.referenceServings;
  const scaled = Object.fromEntries(nutrientKeys.filter(key => nutrition[key] != null)
    .map(key => [key, nutrition[key] === 0 ? 0 : nutrition[key] * factor]));
  // Keep the original reference if a scaled result is outside the representable range.
  if (Object.entries(scaled).some(([key, value]) => !Number.isFinite(value) || (value === 0 && nutrition[key] > 0))) return nutrition;
  const totalWeightG = nutrition.totalWeightG == null ? null : nutrition.totalWeightG * factor;
  return {...nutrition, ...scaled, referenceServings: servings,
    totalWeightG: Number.isFinite(totalWeightG) && totalWeightG > 0 ? totalWeightG : null};
}
