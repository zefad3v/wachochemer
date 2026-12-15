const fields = {
  kcal: 'calories',
  proteinG: 'proteinContent',
  carbohydrateG: 'carbohydrateContent',
  fatG: 'fatContent',
  fiberG: 'fiberContent',
  sugarG: 'sugarContent',
  saturatedFatG: 'saturatedFatContent',
  saltG: 'saltContent'
};
const bases = ['serving', '100g', 'recipe'];
const optionalText = {type:['string','null']};
const aiProperties = {
  basis: {type:['string','null'],enum:[...bases,null]},
  referenceServings: {type:['number','null']},
  totalWeightG: optionalText,
  ...Object.fromEntries(Object.keys(fields).map(key => [key, optionalText]))
};
export const nutritionSchema = {
  type:['object','null'],additionalProperties:false,
  properties:aiProperties,required:Object.keys(aiProperties)
};
export const nutritionInstructions = ' Erfasse vorhandene Nährwerte in nutrition. Verwende basis serving für pro Portion (z. B. ¼ eines Rezepts für 4), 100g für pro 100 g oder recipe für das gesamte Rezept. Wenn mehrere Bezugsgrössen vorliegen, verwende eine eindeutig beschriftete Spalte, bevorzugt pro Portion. Vermische keine Spalten. F, Kh und E bedeuten im Nährwertblock Fett, Kohlenhydrate und Eiweiss. Übernimm Mengen mit ihrer gedruckten Einheit als Text, für Energie kcal oder kJ, für die übrigen Felder g. Bei beiden Energieeinheiten bevorzuge die gedruckten kcal. Nutze referenceServings und totalWeightG nur für ausdrücklich bekannte Referenzportionen bzw. das bekannte Gesamtgewicht in g. Leere oder mehrdeutige Werte sind null. Gib nutrition als null zurück, wenn der Bezug oder alle Werte fehlen. Rechne und schätze nichts, leite Salz nicht aus Natrium ab.';

const decimal = '(?:\\d+(?:[.,]\\d+)?|[.,]\\d+)';
function amount(value, units) {
  if (typeof value !== 'string') return null;
  const match = new RegExp('^('+decimal+')\\s*('+units+')$','i').exec(value.trim());
  if (!match) return null;
  const number = Number(match[1].replace(',','.'));
  if (!Number.isFinite(number) || (number === 0 && /[1-9]/.test(match[1]))) return null;
  const result = match[2].toLowerCase() === 'kj' ? number / 4.184 : number;
  return result === 0 && number > 0 ? null : result;
}
function energy(value, schemaOrg) {
  if (typeof value !== 'string') return null;
  const units = schemaOrg ? 'kcal|kJ|calories' : 'kcal|kJ';
  const single = amount(value,units);
  if (single != null) return single;
  const pair = /^([^/()]+)(?:\/([^/()]+)|\(([^/()]+)\))$/.exec(value.trim());
  if (!pair) return null;
  const left = pair[1], right = pair[2] ?? pair[3];
  if (amount(right,'kJ') != null) return amount(left,'kcal');
  return amount(left,'kJ') != null ? amount(right,'kcal') : null;
}
const positive = value => Number.isFinite(value) && value > 0 ? value : null;

function normalize(raw, schemaOrg = false) {
  if (!bases.includes(raw?.basis)) return null;
  const values = Object.fromEntries(Object.keys(fields).map(key => [
    key, key === 'kcal' ? energy(raw[key],schemaOrg) : amount(raw[key],'g')
  ]));
  if (Object.values(values).every(value => value === null)) return null;
  return {basis:raw.basis,source:'original',referenceServings:positive(raw.referenceServings),
    totalWeightG:positive(amount(raw.totalWeightG,'g')),...values};
}

export function importedAiNutrition(raw) {
  return normalize(raw);
}

export function structuredNutrition(raw, servings, plain) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const text = value => typeof value === 'string' ? plain(value).trim() : '';
  const size = text(raw.servingSize);
  let basis = null;
  if (/^(?:pro |per )?100\s*g$/i.test(size)) basis = '100g';
  else if (/^(?:pro portion|per serving|1\s*(?:portion|serving))$/i.test(size)) basis = 'serving';
  else if (/^(?:(?:ganzes|gesamtes) rezept|(?:entire|whole) recipe)$/i.test(size)) basis = 'recipe';
  // Schema.org represents the nutrition of a serving, unless the publisher specifies its size.
  else if (raw.servingSize == null && servings > 0) basis = 'serving';
  return normalize({
    basis, referenceServings:servings,
    ...Object.fromEntries(Object.entries(fields).map(([key, property]) => [key,text(raw[property])]))
  }, true);
}

export const nutritionProperties = ['servingSize', ...Object.values(fields)];
