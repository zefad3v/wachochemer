import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../prototype/index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../prototype/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../prototype/styles.css',import.meta.url),'utf8');

test('mobile and desktop navigation have two named icons and Bring remains contextual',()=>{
 for(const position of ['bottom','desktop']){
  const nav=html.split('<nav class="'+position+'-nav primary-nav"')[1]?.split('</nav>')[0]||'';
  assert.equal((nav.match(/data-tab="/g)||[]).length,2);
  assert.match(nav,/data-tab="week"[^>]*aria-label="Wochenplan"[^>]*title="Wochenplan"[^>]*aria-current="page"/);
  assert.match(nav,/data-tab="archive"[^>]*aria-label="Kochbuch"[^>]*title="Kochbuch"/);
  assert.doesNotMatch(nav,/<span|data-tab="shopping"|data-tab="settings"/);
 }
 for(const id of ['prepare-bring','shopping-back','shopping-items'])assert(html.includes('id="'+id+'"'));
 assert.match(js,/byId\("prepare-bring"\)\.addEventListener/);
});
test('day view exposes both lunch and dinner and keeps manual override until day changes',()=>{
 for(const id of ['choose-lunch','choose-dinner','meal-pages'])assert(html.includes('id="'+id+'"'));
 assert.match(js,/const mealForTime=\(\)=>new Date\(\)\.getHours\(\)<14\?"lunch":"dinner"/);
 assert.match(js,/function itemForDay\(date,requestedMeal=null\)/);
 assert.match(js,/state\.selectedMeal=btn\.dataset\.mealPage;renderPlanner\(\)/);
 assert.match(js,/calendarDay!==localToday\(\).*state\.selectedMeal=null/);
 assert.match(js,/openMealEditor\(weekDays\(\)\[state\.current\]\.date,displayedMeal\(\),null,event\.currentTarget\)/);
});
test('compact mobile title and no obsolete image placeholder glyph',()=>{
 assert.match(css,/\.topbar \.brand-block\{display:none\}/);
 assert.match(css,/#screen-week \.screen-heading h1\{font-size:28px;line-height:1\.15;text-align:center\}/);
 assert.doesNotMatch(js,/class="planner-placeholder" aria-hidden="true">✳/);
});
test('search results become text suggestions with stable search header',()=>{
 assert.match(js,/grid\.classList\.toggle\("search-suggestions",searching\)/);
 assert.match(js,/class="archive-suggestion"/);
 assert.match(css,/\.recipe-grid\.search-suggestions\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(js,/grid\.querySelectorAll\("\[data-recipe\]"\)/);
 assert.match(css,/#screen-archive \.section-title h1\{/);
});

test('horizontal swipes target the two meal pages; weekdays remain directly selectable',()=>{
 assert.match(js,/const direction=swipeDirection\(dx,dy\);\s*if\(direction\)\{lastSwipeAt=Date\.now\(\);state\.selectedMeal=direction>0\?"dinner":"lunch";renderPlanner\(\)\}/);
 assert.match(html,/id="week-strip"/);
 assert.match(js,/if\(day\)setDay\(Number\(day\.dataset\.day\)\)/);
 assert.match(html,/class="day-navigation">[^]*?id="week-strip"[^]*?id="show-day-view"/);
 assert.match(html,/class="day-card-shell">[^]*?class="day-week-actions"[^]*?>Wochenansicht<[^]*?>Nächste Woche planen</);
});

test('PWA title and week heading use their requested names across entry points',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../prototype/manifest.webmanifest',import.meta.url),'utf8'));
 assert.equal(manifest.name,'Wa chochemer');
 assert.equal(manifest.short_name,manifest.name);
 assert.equal(manifest.lang,'de-CH');
 assert.match(html,/<title>Wa chochemer<\/title>/);
 assert.match(html,/name="apple-mobile-web-app-title" content="Wa chochemer"/);
 assert.match(html,/id="week-title">Wochenplan</);
 assert.match(html,/id="mobile-page-title"[^>]*>Wochenplan</);
 assert.match(js,/week:"Wochenplan",archive:"Kochbuch"/);
});
