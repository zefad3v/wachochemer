import {nutrientKeys,nutritionForCooking,validNutrition} from '../src/domain/nutrition.mjs';

const labels = ['Energie','Eiweiss','Kohlenhydrate','Fett','Ballaststoffe','Zucker','Gesättigte Fettsäuren','Salz'];
const basisLabels = {serving:'Pro Portion','100g':'Pro 100 g',recipe:'Gesamtes Rezept'};
const unit = key => key === 'kcal' ? 'kcal' : 'g';
const decimals = new Intl.NumberFormat('de-CH',{maximumFractionDigits:6,useGrouping:false});
const scientific = new Intl.NumberFormat('de-CH',{notation:'scientific',maximumSignificantDigits:6});
const number = value => value !== 0 && (Math.abs(value) < 0.000001 || Math.abs(value) >= 1e9)
  ? scientific.format(value) : decimals.format(value);

export function renderNutrition(section, nutrition, servings) {
  const current = nutritionForCooking(nutrition,servings);
  section.hidden = !current;
  if (!current) return;
  section.querySelector('.nutrition-basis').textContent = basisLabels[current.basis] +
    (current.basis !== 'recipe' ? '' : current.referenceServings == null
      ? ' · Originalmenge, Referenzportionen fehlen'
      : ' · für '+number(current.referenceServings)+(current.referenceServings === 1 ? ' Portion' : ' Portionen'));
  section.querySelector('.nutrition-values').replaceChildren(...nutrientKeys.flatMap((key,index) => {
    if (current[key] == null) return [];
    const cell = document.createElement('div');
    const label = document.createElement('dt');
    const amount = document.createElement('dd');
    label.textContent = labels[index];
    amount.textContent = number(current[key])+' '+unit(key);
    cell.append(label,amount);
    return [cell];
  }));
  const origin = current.source === 'original' ? 'Originalrezept' : 'Manuell erfasst';
  const weight = current.totalWeightG == null ? '' : ' · Gesamtgewicht '+number(current.totalWeightG)+' g';
  section.querySelector('.nutrition-origin').textContent = origin + weight;
}

export function nutritionEditor(section,onChange) {
  const basis = section.querySelector('select');
  const remove = section.querySelector('button');
  const values = section.querySelector('.nutrition-fields');
  const referenceKeys = ['referenceServings','totalWeightG'];
  const fields = Object.fromEntries([...nutrientKeys,...referenceKeys].map((key,index) => {
    const input = document.createElement('input');
    input.name = key;
    input.type = 'text';
    input.inputMode = 'decimal';
    input.pattern = '(?:[0-9]+(?:[.,][0-9]*)?|[.,][0-9]+)(?:[eE](?:[+]|-)?[0-9]+)?';
    const label = document.createElement('label');
    label.textContent = index < labels.length ? labels[index]+' ('+unit(key)+')'
      : key === 'referenceServings' ? 'Referenzportionen' : 'Gesamtgewicht (g)';
    label.append(input);
    values.append(label);
    return [key,input];
  }));
  let initial = null;
  const readNumber = input => input.value === '' ? null : Number(input.value.replace(',','.'));
  const hasValues = () => nutrientKeys.some(key => fields[key].value !== '');
  function refresh() {
    basis.required = hasValues();
    remove.hidden = !basis.value && !Object.values(fields).some(input => input.value !== '');
    for (const [key,input] of Object.entries(fields)) {
      const value = readNumber(input);
      const invalid = value != null && (!Number.isFinite(value) || value < 0
        || (value === 0 && (referenceKeys.includes(key) || /[1-9]/.test(input.value.split(/[eE]/)[0]))));
      input.setCustomValidity(invalid ? 'Bitte gib eine gültige Zahl ein.' : '');
    }
  }
  function set(nutrition) {
    initial = validNutrition(nutrition) ? nutrition : null;
    basis.value = initial?.basis ?? '';
    for (const [key,input] of Object.entries(fields)) input.value = initial?.[key] ?? '';
    section.open = Boolean(initial);
    refresh();
  }
  function read() {
    if (!hasValues()) return null;
    const values = Object.fromEntries(Object.entries(fields).map(([key,input]) => [key,readNumber(input)]));
    const unchanged = initial?.basis === basis.value &&
      Object.keys(values).every(key => (initial[key] ?? null) === values[key]);
    return {basis:basis.value,source:unchanged ? initial.source : 'manual',...values};
  }
  section.addEventListener('input',refresh);
  section.addEventListener('change',refresh);
  remove.onclick = () => {
    set(null);
    section.open = true;
    basis.focus();
    onChange();
  };
  return {set,read};
}
