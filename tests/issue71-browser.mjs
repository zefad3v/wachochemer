import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname,resolve} from 'node:path';
import {originalNutrition} from './nutrition-fixture.mjs';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = resolve('.');
const types = {
  '.html':'text/html', '.mjs':'text/javascript', '.js':'text/javascript', '.svg':'image/svg+xml',
  '.css':'text/css', '.json':'application/json', '.png':'image/png', '.webp':'image/webp',
};
const server = createServer(async (req,res) => {
  const {pathname} = new URL(req.url,'http://localhost');
  const file = resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
  if (!file.startsWith(root+'/')) return res.writeHead(403).end();
  try {
    const data = await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)] || 'application/octet-stream'}).end(data);
  } catch {
    res.writeHead(404).end();
  }
});

const title = 'Rosenkohl-Spaghetti mit geröstetem Knoblauch und Zitrone';
const recipeRows = [{
  id:'layout', revision:1,
  draft:{
    title, description:'Gerösteter Rosenkohl mit frischer Zitrone.',
    baseServings:4, prepMinutes:20, cookMinutes:30, source:'https://example.org/rezept',
    ingredients:[
      {name:'Spaghetti', quantity:350, unit:'g', optional:false},
      {name:'Rosenkohl', quantity:800, unit:'g', optional:false},
    ],
    steps:['Spaghetti kochen.', 'Rosenkohl und Zitrone unterheben.'],
    nutrition:originalNutrition,
  },
}];
const account = `
  export const cloudEnabled=true;
  export async function startAccount({onSnapshot}){
    onSnapshot({
      householdId:'fixture', recipeRows:${JSON.stringify(recipeRows)},
      plan:{version:2,entries:{
        '2026-12-16|dinner':{type:'recipe',recipeId:'haushalt-layout',cookedServings:4,consumedServings:4}
      }}, revisions:{},
      household:{adults:2,children:0,babies:0,adultsShare:1,childrenShare:1,babiesShare:0}
    });
    document.querySelector('#app').hidden=false;
    document.querySelector('#account-startup').hidden=true;
    return {};
  }
`;
const profiles = [
  ['iphone-portrait',390,844],
  ['iphone-landscape',844,390],
  ['tablet',768,1024],
  ['desktop',1280,800],
  ['schmal',340,800],
];
const shots = process.env.SCREENSHOTS;
if (shots) await mkdir(shots,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});

try {
  await new Promise(done => server.listen(0,'127.0.0.1',done));
  for (const [name,width,height] of profiles) {
    const page = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const el = id => page.locator('#'+id);
    const rect = locator => locator.evaluate(node => {
      const {left,right,top,bottom,width,height} = node.getBoundingClientRect();
      return {left,right,top,bottom,width,height};
    });
    const capture = async view => {
      if (shots && name !== 'schmal') await page.screenshot({path:resolve(shots,name+'-'+view+'.png')});
    };
    const noOverflow = () => page.evaluate(() =>
      document.documentElement.scrollWidth <= innerWidth &&
      document.querySelector('.dialog-scroll').scrollWidth <= document.querySelector('.dialog-scroll').clientWidth);
    await page.clock.setFixedTime(new Date(2026,11,16,12));
    await page.route('**/account.mjs*', route => route.fulfill({contentType:'text/javascript',body:account}));
    await page.goto('http://127.0.0.1:'+server.address().port+'/prototype/');
    await el('help-close').click();

    if (await el('screen-week').getAttribute('data-view') !== 'day') {
      await page.locator('button[data-view=day]').click();
    }
    const card = await rect(el('day-card'));
    const dates = await rect(page.locator('.week-navigation'));
    const weekView = el('day-week-actions').getByRole('button',{name:'Wochenansicht'});
    const nextWeek = el('plan-next-week');
    const [weekAction,nextWeekAction] = await Promise.all([weekView,nextWeek].map(rect));
    assert.equal(dates.left,card.left);
    assert.equal(dates.right,card.right);
    assert.equal(weekAction.left,card.left);
    assert.equal(nextWeekAction.right,card.right);
    assert.equal(weekAction.top,nextWeekAction.top);
    assert(card.bottom<=weekAction.top);
    assert(Math.abs(weekAction.width-nextWeekAction.width)<=1);
    assert(weekAction.height>=44&&nextWeekAction.height>=44&&weekAction.right+8<=nextWeekAction.left);
    assert.equal(await el('show-day-view').isVisible(),false);
    assert(await noOverflow());
    await el('choose-dinner').click();
    assert.match(await el('day-card').innerText(),/Rosenkohl-Spaghetti/);
    const mealSummary = await rect(el('day-card').locator('.day-card-content > span').last());
    const mealControls = await rect(el('meal-pages'));
    assert(mealSummary.bottom<=mealControls.top);
    await capture('wochenplan');
    await el('day-card').click();
    await el('recipe-dialog').waitFor();
    assert.equal(await el('dialog-title').textContent(),title);
    assert.equal(await el('dialog-actions').locator('.plan-recipe-action:visible').count(),0);
    await el('dialog-close').click();
    await weekView.click();
    assert.equal(await el('screen-week').getAttribute('data-view'),'week');
    assert.equal(await el('day-week-actions').isVisible(),false);
    await el('show-day-view').click();
    assert.match(await el('day-card').innerText(),/Rosenkohl-Spaghetti/);
    await nextWeek.click();
    assert.equal(await el('screen-week').getAttribute('data-view'),'week');
    assert.equal(await el('week-overview').locator('.day-select').count(),7);
    assert(await noOverflow());
    await capture('wochenansicht');

    await page.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:'Kochbuch'}).click();
    const archiveCard = page.locator('.archive-card').filter({hasText:title});
    await archiveCard.click();
    const cooking = el('jump-to-ingredients');
    const bring = el('dialog-bring');
    const plan = el('dialog-actions').getByRole('button',{name:'Zum Wochenplan hinzufügen'});
    const edit = el('edit-recipe');
    const print = el('print-recipe');
    const more = el('recipe-more');
    const favourite = el('dialog-favourite');
    const [primary,subA,subB,pencil,printer,ingredients,description,steps,nutrition] =
      await Promise.all([
        cooking,bring,plan,edit,print,el('dialog-ingredients-section'),
        el('dialog-description-section'),el('dialog-instructions-section'),el('dialog-nutrition'),
      ].map(rect));
    assert.equal(primary.left,subA.left);
    assert.equal(primary.left,ingredients.left);
    assert(primary.right<=ingredients.right);
    assert(primary.bottom+8<=subA.top);
    assert(subA.height>=44 && subB.height>=44);
    const moreTarget = await rect(more);
    assert(moreTarget.width>=44 && moreTarget.height>=44);
    const favouriteTarget = await rect(favourite);
    const titleRow = await rect(page.locator('.recipe-title-row'));
    const titleTarget = await rect(el('dialog-title'));
    assert(favouriteTarget.width>=44 && favouriteTarget.height>=44);
    assert(favouriteTarget.right<=titleRow.right && favouriteTarget.left>=titleRow.left);
    assert(titleTarget.right+8<=favouriteTarget.left+.5);
    assert.equal(await favourite.getAttribute('aria-pressed'),'false');
    assert.equal(await favourite.getAttribute('aria-label'),'Favorit');
    assert.equal(await favourite.locator('svg').getAttribute('data-icon'),'favorite');
    await favourite.focus();
    assert(await favourite.evaluate(node=>node===document.activeElement));
    await page.keyboard.press('Space');
    assert.equal(await favourite.getAttribute('aria-pressed'),'true');
    assert.equal(await favourite.getAttribute('aria-label'),'Favorit');
    assert.equal(await favourite.locator('svg').getAttribute('data-icon'),'favorite-selected');
    await page.keyboard.press('Space');
    assert.equal(await favourite.getAttribute('aria-pressed'),'false');
    assert.equal(await favourite.getAttribute('aria-label'),'Favorit');
    assert.equal(subA.width,subB.width);
    if (width>=360) {
      assert.equal(subA.top,subB.top);
      assert(subA.right+8<=subB.left);
    } else {
      assert(subA.bottom+8<=subB.top);
    }
    assert(ingredients.bottom<=description.top && description.bottom<=steps.top && steps.bottom<=nutrition.top);
    assert(await noOverflow());
    await capture('rezept');
    await more.focus();
    await page.keyboard.press('ArrowDown');
    const menuItems = el('recipe-action-menu').getByRole('menuitem');
    const menuItem = el('recipe-action-menu').getByRole('menuitem',{name:'Rezept löschen'});
    assert.equal(await more.getAttribute('aria-expanded'),'true');
    assert.equal(await el('recipe-action-menu').evaluate(node=>getComputedStyle(node).rowGap),'8px');
    assert(await menuItems.first().evaluate(node=>node===document.activeElement));
    await page.keyboard.press('End');
    assert(await menuItem.evaluate(node=>node===document.activeElement));
    await page.keyboard.press('Escape');
    assert.equal(await more.getAttribute('aria-expanded'),'false');
    assert(await more.evaluate(node=>node===document.activeElement));
    await page.keyboard.press('Enter');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    const confirmation = el('recipe-delete-dialog');
    assert(await confirmation.isVisible());
    assert.equal(await el('recipe-delete-question').textContent(),'«'+title+'» endgültig aus dem Haushalt löschen?');
    assert(await el('recipe-delete-cancel').evaluate(node=>node===document.activeElement));
    await capture('rezept-loeschen');
    await page.keyboard.press('Escape');
    await confirmation.waitFor({state:'hidden'});
    await page.waitForFunction(()=>document.activeElement.id==='recipe-more');
    await el('dialog-nutrition').evaluate(node=>node.scrollIntoView({block:'end'}));
    assert(await more.isVisible());
    const toolbar = page.locator('.dialog-toolbar');
    assert((await rect(toolbar)).top>=0);
    await capture('rezeptabschnitte');
    await el('recipe-dialog').locator('.dialog-scroll').evaluate(node=>node.scrollTop=0);

    await page.evaluate(() => window.print = () => {window.recipePrinted=true;});
    await more.click();
    await print.click();
    assert.equal(await page.evaluate(() => window.recipePrinted),true);
    assert.match(await el('recipe-print-portions').innerText(),/4 Portionen/);
    await bring.click();
    assert.equal(await bring.getAttribute('aria-expanded'),'true');
    assert.equal(await el('dialog-bring-link').getAttribute('href'),null);
    assert.equal(await el('recipe-bring-prepare').isVisible(),false);
    assert.match(await el('dialog-bring-notice').innerText(),/kein Bring!-Transfer/);
    await cooking.click();
    await el('cooking-exit').waitFor();
    for (const action of [edit,print,more,bring,plan,el('dialog-bring-options'),el('dialog-description-section'),el('dialog-nutrition')]) {
      assert.equal(await action.isVisible(),false);
    }
    await el('cooking-exit').click();
    await more.click();
    await edit.click();
    await el('house-recipe-editor').waitFor();
    assert.equal(await el('house-recipe-form').locator('[name=title]').inputValue(),title);
    await el('house-editor-close').click();
    await archiveCard.click();
    await plan.click();
    await el('meal-editor').waitFor();
    assert.equal(await el('meal-recipe').inputValue(),'haushalt-layout');
    const iconInventory = await page.locator('.ui-icon').evaluateAll(nodes=>nodes.map(node=>({name:node.dataset.icon,href:node.querySelector('use')?.getAttribute('href')})));
    assert(iconInventory.length>0);
    for(const icon of iconInventory){
      assert(icon.name,'every icon has a semantic name');
      assert.equal(icon.href?.startsWith('./assets/tabler/icons-3.61.0.svg#'),true,icon.name+' uses the pinned local sprite');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+name+' '+width+'×'+height);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
