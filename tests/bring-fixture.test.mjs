import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {prepareRecipeImport} from '../src/integrations/bring.mjs';
import {extractRecipe} from '../supabase/functions/recipe-import/extract.mjs';
import {parseIngredient} from '../prototype/household-recipes.mjs';

const html = readFileSync(new URL('./fixtures/bring/synthetic-recipe.html', import.meta.url), 'utf8');
const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)]
  .map(([, textContent]) => ({textContent}));
const expectedLines = [
  '250 g Reis',
  '0.75 Stück Limette',
  '0.5 Stück Limette (optional)',
  '0.375 Bund Koriander (optional)',
];

test('synthetic Bring fixture exposes four separate ingredient rows in HTML and JSON-LD', () => {
  assert.equal(jsonLd.length, 1);
  const data = JSON.parse(jsonLd[0].textContent);
  assert.equal(data['@context'], 'https://schema.org');
  assert.equal(data['@type'], 'Recipe');
  assert.equal(data.name, 'Synthetischer Bring Test');
  assert.deepEqual(data.author, {'@type': 'Person', name: 'Testautor'});
  assert.equal(data.recipeYield, '1');
  assert.deepEqual(data.recipeIngredient, expectedLines);
  assert.deepEqual([...html.matchAll(/<li>([^<]*)<\/li>/g)].map(([, line]) => line), expectedLines);
});

test('local recipe extraction preserves exact quantities and both optional portions', () => {
  const recipe = extractRecipe({
    querySelectorAll: selector => selector === 'script[type="application/ld+json"]' ? jsonLd : [],
    querySelector: () => null,
  }, text => text.trim());
  assert.equal(recipe.baseServings, 1);
  assert.deepEqual(recipe.steps, ['Reis kochen und Zutaten getrennt prüfen.']);
  const ingredients = recipe.lines.map(line => {
    // The review fixture marks optional rows with a suffix in its ingredient text.
    const optional = line.endsWith(' (optional)');
    const {name, quantity, unit} = parseIngredient(line.replace(/ \(optional\)$/, ''));
    return {name, quantity, unit, optional};
  });
  assert.deepEqual(ingredients, [
    {name: 'Reis', quantity: 250, unit: 'g', optional: false},
    {name: 'Limette', quantity: 0.75, unit: 'piece', optional: false},
    {name: 'Limette', quantity: 0.5, unit: 'piece', optional: true},
    {name: 'Koriander', quantity: 0.375, unit: 'bunch', optional: true},
  ]);

  const address = 'https://example.org/wachochemer-test/synthetic-recipe.html';
  const prepared = prepareRecipeImport({
    baseServings: recipe.baseServings,
    ingredients: ingredients.map(({name, ...ingredient}) => ({ingredientId: name, ...ingredient})),
  }, 1, address);
  const url = new URL(prepared.importUrl);
  assert.equal(url.origin + url.pathname, 'https://api.getbring.com/rest/bringrecipes/deeplink');
  assert.deepEqual([...url.searchParams], [
    ['url', address], ['source', 'web'], ['baseQuantity', '1'], ['requestedQuantity', '1'],
  ]);
  assert.equal(prepared.transferVerified, false);
});
