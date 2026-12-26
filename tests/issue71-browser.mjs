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
const sprite = await readFile(resolve(root,'prototype/assets/tabler/icons-3.61.0.svg'),'utf8');
const spriteIds = new Set([...sprite.matchAll(/<symbol\s+id="([^"]+)"/g)].map(match=>match[1]));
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
const limitTitle = 'Testrezept mit grosser Portionszahl';
const flatImage = await readFile(new URL('./issue71-flat-fixture.jpg',import.meta.url),'base64');
recipeRows.push({
  id:'portion-limit', revision:1,
  draft:{...recipeRows[0].draft,title:limitTitle,image:'data:image/jpeg;base64,'+flatImage},
});
const account = `
  export const cloudEnabled=true;
  export async function startAccount({onSnapshot}){
    onSnapshot({
      householdId:'fixture', recipeRows:${JSON.stringify(recipeRows)},
      plan:{version:2,entries:{
        '2026-12-31|dinner':{type:'recipe',recipeId:'haushalt-layout',cookedServings:4,consumedServings:4}
      }}, revisions:{},
      household:{adults:2,children:0,babies:0,adultsShare:1,childrenShare:1,babiesShare:0}
    });
    document.querySelector('#app').hidden=false;
    document.querySelector('#account-startup').hidden=true;
    return {};
  }
`;
const baseColor = 'rgb(38, 61, 48)';
const themeColor = 'meta[name="theme-color"]';
async function checkPageBase(page, selector) {
  const colors = await page.locator(selector).evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).backgroundColor));
  assert(colors.length>0 && colors.every(color=>color===baseColor),selector+' paints the app base: '+colors);
  assert.equal(await page.locator(themeColor).getAttribute('content'),'#263d30');
}

async function stepperLayout(stepper) {
  return stepper.evaluate(node=>{
    const field = node.querySelector('output,input');
    const [minus,plus] = node.querySelectorAll('button');
    const geometry = element=>{
      const rect=element.getBoundingClientRect();
      return [rect.x,rect.width,rect.height];
    };
    return {
      controls:[node,minus,field,plus].map(geometry),
      fits:field.scrollWidth<=field.clientWidth+1,
      numerals:getComputedStyle(field).fontVariantNumeric,
    };
  });
}

function assertFixedStepper(before,after) {
  for (const [index,rect] of before.controls.entries()) {
    assert(rect.every((value,dimension)=>Math.abs(value-after.controls[index][dimension])<1),
      'portion value keeps stepper geometry: '+JSON.stringify({before,after}));
  }
  assert([1,3].every(index=>after.controls[index][1]>=44&&after.controls[index][2]>=44));
  assert.match(after.numerals,/tabular-nums/);
  assert(after.fits);
}

const profiles = [
  ['iphone-portrait',390,844],
  ['iphone-landscape',844,390],
  ['tablet',768,1024],
  ['desktop',1280,800],
  ['schmal',340,800],
];
const shots = process.env.SCREENSHOTS;
if (shots) await mkdir(shots,{recursive:true});
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,headless:true,
  ...(process.env.APP_BASE_URL&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),
});

try {
  await new Promise(done => server.listen(0,'127.0.0.1',done));
  const localBase = 'http://127.0.0.1:'+server.address().port+'/prototype/';
  const appBase = process.env.APP_BASE_URL ? (process.env.APP_BASE_URL.endsWith('/')?process.env.APP_BASE_URL:process.env.APP_BASE_URL+'/') : localBase;
  const appOrigin = new URL(appBase).origin;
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
    await page.clock.setFixedTime(new Date(2026,11,31,12));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== appOrigin) return route.abort();
      if (url.pathname.endsWith('/account.mjs')) return route.fulfill({contentType:'text/javascript',body:account});
      return route.continue();
    });
    await page.goto(appBase);
    await el('app').waitFor({state:'visible'});
    if (await el('help-dialog').isVisible()) await el('help-close').click();
    await checkPageBase(page,'html,body,.topbar');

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
    assert.equal(await el('plan-recipe').isVisible(),false);
    await checkPageBase(page,'#recipe-dialog');
    await el('dialog-close').click();
    await checkPageBase(page,'html,body,.topbar');
    assert.equal(await el('app').evaluate(node=>node.classList.contains('is-subpage')),false);
    await weekView.click();
    assert.equal(await el('screen-week').getAttribute('data-view'),'week');
    assert.equal(await el('day-week-actions').isVisible(),false);
    await el('show-day-view').click();
    assert.match(await el('day-card').innerText(),/Rosenkohl-Spaghetti/);
    await nextWeek.click();
    assert.equal(await el('screen-week').getAttribute('data-view'),'week');
    assert.equal(await el('week-overview').locator('.day-select').count(),7);
    const checkDisplayedWeek = async (startDay,offset=0) => {
      const expected = await page.evaluate(({start,weekOffset}) => {
        const date = new Date(2026,11,31,12);
        date.setDate(date.getDate()-(date.getDay()-start+7)%7+weekOffset*7);
        return Array.from({length:7},(_,i)=>{
          const day = new Date(date); day.setDate(day.getDate()+i);
          return new Intl.DateTimeFormat('de-CH',{weekday:'long'}).format(day)+', '+
            new Intl.DateTimeFormat('de-CH',{day:'numeric',month:'short'}).format(day);
        });
      },{start:startDay,weekOffset:offset});
      const actual = await el('week-strip').locator('button[data-day]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label').split(', ').slice(0,2).join(', ')));
      assert.deepEqual(actual,expected,'configured start '+startDay+' renders seven consecutive local days');
    };
    for (const startDay of [0,1,2,3,4,5,6]) {
      await el('start-day').evaluate((node,value)=>{node.value=String(value);node.dispatchEvent(new Event('change',{bubbles:true}))},startDay);
      await checkDisplayedWeek(startDay);
    }
    await el('start-day').evaluate(node=>{node.value='4';node.dispatchEvent(new Event('change',{bubbles:true}))});
    await el('week-prev').click();
    await el('week-prev').click();
    const browsedWeek = await el('week-strip').locator('button[data-day]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')));
    await el('show-day-view').click();
    await el('plan-next-week').click();
    const afterRelativeNext = await el('week-strip').locator('button[data-day]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')));
    assert.notDeepEqual(afterRelativeNext,browsedWeek);
    await checkDisplayedWeek(4,-1);
    await el('show-day-view').click();
    await el('plan-next-week').click();
    await checkDisplayedWeek(4,0);
    assert(await noOverflow());
    await capture('wochenansicht');

    await page.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:'Kochbuch'}).click();
    const archiveCard = page.locator('.archive-card').filter({hasText:title});
    await archiveCard.click();
    await checkPageBase(page,'#recipe-dialog');
    const picker=el('dialog-portion-picker');
    const whole=await stepperLayout(picker);
    assert.match(await el('portion-count').textContent(),/^4 Portionen$/);
    await el('portion-plus').click();
    assert.match(await el('portion-count').textContent(),/^4[.,]5 Portionen$/);
    assertFixedStepper(whole,await stepperLayout(picker));
    await el('portion-minus').click();
    await el('portion-minus').evaluate(button=>{for(let step=0;step<6;step++)button.click()});
    assert.equal(await el('portion-count').textContent(),'1 Portion');
    assertFixedStepper(whole,await stepperLayout(picker));
    await el('portion-plus').evaluate(button=>{for(let step=0;step<6;step++)button.click()});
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
    assert.equal(primary.left,ingredients.left);
    assert(primary.right<=ingredients.right && primary.height>=44);
    assert(subA.width>=44 && subA.height>=44);
    assert(subB.width>=44 && subB.height>=44);
    assert.equal(await plan.isVisible(),true);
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
    assert.equal(subA.top,subB.top);
    assert(subA.right+8<=subB.left);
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
    assert(await menuItems.evaluateAll(nodes=>nodes.filter(node=>!node.hidden).every(node=>!node.textContent.trim()&&node.querySelector('svg.ui-icon'))));
    await page.keyboard.press('End');
    assert(await menuItem.evaluate(node=>node===document.activeElement));
    assert.notEqual(await menuItem.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(75, 40, 36)');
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
    await checkPageBase(page,'#recipe-dialog.is-cooking');
    assertFixedStepper(whole,await stepperLayout(picker));
    for (const action of [edit,print,more,bring,plan,el('dialog-bring-options'),el('dialog-description-section'),el('dialog-nutrition')]) {
      assert.equal(await action.isVisible(),false);
    }
    await el('cooking-exit').click();
    await more.click();
    await edit.click();
    await el('house-recipe-editor').waitFor();
    assert.equal(await el('house-recipe-form').locator('[name=title]').inputValue(),title);
    await el('house-editor-close').click();
    await el('recipe-dialog').waitFor();
    await plan.click();
    await el('meal-editor').waitFor();
    assert.equal(await el('meal-recipe').inputValue(),'haushalt-layout');
    const mealStepper=page.locator('.portion-stepper');
    const mealLayout=await stepperLayout(mealStepper);
    await el('meal-need').fill('99,5');
    assert.match(await el('meal-total').textContent(),/99\.5 Portionen/);
    assertFixedStepper(mealLayout,await stepperLayout(mealStepper));
    await el('meal-editor-close').click();
    await el('dialog-close').click();
    await checkPageBase(page,'html,body,.topbar');

    await page.getByRole('button',{name:'Einstellungen',exact:true}).click();
    const householdStepper=page.locator('.household-stepper').first();
    const householdLayout=await stepperLayout(householdStepper);
    await el('household-adults').fill('100');
    assertFixedStepper(householdLayout,await stepperLayout(householdStepper));
    assert.equal(await householdStepper.locator('[data-step="1"]').getAttribute('aria-disabled'),'true');
    page.once('dialog', dialog=>dialog.accept());
    await el('settings-back').click();
    const iconInventory = await page.locator('.ui-icon').evaluateAll(nodes=>nodes.map(node=>({name:node.dataset.icon,href:node.querySelector('use')?.getAttribute('href')})));
    assert(iconInventory.length>0);
    for(const icon of iconInventory){
      assert(icon.name,'every icon has a semantic name');
      assert.equal(icon.href?.startsWith('./assets/tabler/icons-3.61.0.svg'),true,icon.name+' uses the pinned local sprite');
      const symbol=icon.href?.split('#')[1];
      assert(spriteIds.has(symbol),icon.name+' exists in the pinned local sprite catalog');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+name+' '+width+'×'+height);
    await page.close();
  }
  const touchContext = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const touchPage = await touchContext.newPage();
  await touchPage.clock.setFixedTime(new Date(2026,11,31,12));
  await touchPage.addInitScript(()=>localStorage.setItem('wachochemer:recipeServings',JSON.stringify({'haushalt-portion-limit':999.5})));
  await touchPage.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==appOrigin)return route.abort();
    if(url.pathname.endsWith('/account.mjs'))return route.fulfill({contentType:'text/javascript',body:account});
    return route.continue();
  });
  await touchPage.goto(appBase);
  await touchPage.locator('#app').waitFor({state:'visible'});
  if(await touchPage.locator('#help-dialog').isVisible())await touchPage.locator('#help-close').click();
  await touchPage.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:'Kochbuch'}).tap();
  await touchPage.locator('.archive-card').filter({hasText:title}).tap();
  const touchMore=touchPage.locator('#recipe-more');
  await touchMore.tap();
  assert.equal(await touchMore.getAttribute('aria-expanded'),'true');
  await touchMore.tap();
  assert.equal(await touchMore.getAttribute('aria-expanded'),'false');
  await touchPage.locator('#dialog-close').tap();
  await checkPageBase(touchPage,'html,body,.topbar');
  const archiveLimit=touchPage.locator('.archive-card').filter({hasText:limitTitle});
  await archiveLimit.tap();
  await touchPage.locator('#dialog-image').evaluate(image=>image.decode());
  const limitPicker=touchPage.locator('#dialog-portion-picker');
  const limitBefore=await stepperLayout(limitPicker);
  const beforeLimitText=await touchPage.locator('#portion-count').textContent();
  assert.match(beforeLimitText,/999[.,]5 Portionen/);
  const plus=touchPage.locator('#portion-plus');
  await plus.scrollIntoViewIfNeeded();
  const button=await plus.boundingBox();
  await touchPage.mouse.move(button.x+button.width/2,button.y+button.height/2);
  await touchPage.mouse.down();
  await touchPage.waitForFunction(()=>document.getElementById('portion-plus').getAttribute('aria-disabled')==='true');
  await touchPage.mouse.up();
  assert.equal(await touchPage.locator('#portion-count').textContent(),'1000 Portionen');
  assert.equal(await plus.getAttribute('aria-disabled'),'true');
  assertFixedStepper(limitBefore,await stepperLayout(limitPicker));
  await touchPage.setViewportSize({width:844,height:390});
  await checkPageBase(touchPage,'#recipe-dialog');
  await touchPage.locator('#jump-to-ingredients').tap();
  await checkPageBase(touchPage,'#recipe-dialog.is-cooking');
  await touchPage.locator('#cooking-exit').tap();
  await touchPage.locator('#dialog-close').tap();
  await checkPageBase(touchPage,'html,body,.topbar');
  await touchPage.setViewportSize({width:390,height:844});
  await archiveLimit.tap();
  await touchPage.waitForFunction(()=>history.state?.wachochemerNavigation?.path?.length===1);
  await touchPage.goBack();
  await touchPage.locator('#recipe-dialog').waitFor({state:'hidden'});
  assert(await archiveLimit.evaluate(node=>node===document.activeElement));
  await checkPageBase(touchPage,'html,body,.topbar');
  console.log('PASS touch, rotation, browser Back, shallow image, and held stepper at 999.5 → 1000');
  await touchContext.close();
} finally {
  await browser.close();
  server.close();
}
