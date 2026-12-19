import assert from 'node:assert/strict';
import test from 'node:test';
import {createBringExportHandler,exportHtml} from '../supabase/functions/bring-shopping-export/handler.mjs';

const items = [
  {name:'Reis',unit:'g',quantity:250,quantityMax:null,optional:false},
  {name:'Limette',unit:'piece',quantity:.75,quantityMax:null,optional:false},
  {name:'Limette',unit:'piece',quantity:.5,quantityMax:null,optional:true},
  {name:'Koriander',unit:'bunch',quantity:.375,quantityMax:null,optional:true},
];
const edgeUrl = 'https://test.example/functions/v1/bring-shopping-export';
const householdId = '00000000-0000-4000-8000-000000000001';
const requestId = '00000000-0000-4000-8000-000000000002';
const expiresAt = '2026-12-18T12:00:00.000Z';
const submit = (data={householdId,requestId,items}, authorization='Bearer test-session') => new Request(edgeUrl,{
  method:'POST',body:typeof data==='string'?data:JSON.stringify(data),
  headers:authorization?{authorization,'Content-Type':'application/json'}:{},
});
const settings = {
  projectUrl:'https://project.example',publicUrl:edgeUrl,publishableKey:'test-publishable',
  serviceKey:'test-service-role',signingKey:'17'.repeat(32),
};

test('authenticated creation builds the verified single-recipe link and repeated fetches use no-store',async () => {
  const nonce = 'fe'.repeat(32);
  let expired = false;
  const fetcher = async (url,options) => {
    if (url.pathname.endsWith('/create_bring_export')) {
      assert.equal(options.headers.authorization,'Bearer test-session');
      assert.equal(options.headers.apikey,'test-publishable');
      assert.deepEqual(JSON.parse(options.body),{target:householdId,attempt:requestId,ingredients:items});
      return Response.json({nonce,expiresAt});
    }
    assert.equal(url.pathname,'/rest/v1/rpc/read_bring_export');
    assert.equal(options.headers.authorization,'Bearer test-service-role');
    assert.deepEqual(JSON.parse(options.body),{export_nonce:nonce});
    return Response.json(expired?null:items);
  };
  const handler = createBringExportHandler({...settings,fetcher});
  const response = await handler(submit());
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const payload = await response.json();
  assert.equal(payload.expiresAt,expiresAt);
  const link = new URL(payload.importUrl);
  assert.equal(link.origin,'https://api.getbring.com');
  assert.equal(link.pathname,'/rest/bringrecipes/deeplink');
  for (const [name,value] of Object.entries({source:'web',baseQuantity:'1',requestedQuantity:'1'})) {
    assert.equal(link.searchParams.get(name),value);
  }
  assert.deepEqual(await (await handler(submit())).json(),payload);
  const url = link.searchParams.get('url');
  assert.equal(url.slice(0,edgeUrl.length),edgeUrl);
  for (const method of ['GET','HEAD','GET']) {
    const recipe = await handler(new Request(url,{method}));
    assert.equal(recipe.status,200);
    assert.equal(recipe.headers.get('content-type'),'text/html; charset=utf-8');
    assert.equal(recipe.headers.get('cache-control'),'no-store');
    assert.equal(recipe.headers.get('x-robots-tag'),'noindex, nofollow, noarchive');
    assert.equal(recipe.headers.get('referrer-policy'),'no-referrer');
    assert.equal(recipe.headers.get('access-control-allow-origin'),null);
    if (method === 'HEAD') assert.equal(await recipe.text(),'');
    else {
      const html = await recipe.text();
      const jsonLd = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
      assert.deepEqual(jsonLd.recipeIngredient,['250 g Reis','0.75 Stück Limette','0.5 Stück Limette (optional)','0.375 Bund Koriander (optional)']);
      assert.equal(jsonLd.name,'Wachochemer Einkaufsliste');
      assert.equal(jsonLd.recipeYield,'1');
      for (const text of jsonLd.recipeIngredient) assert(html.includes('<li>'+text+'</li>'));
      for (const internal of [householdId,requestId,nonce,'test-session','test-service-role']) assert(!html.includes(internal));
    }
  }
  assert.equal((await handler(new Request(edgeUrl))).status,404);
  assert.equal((await handler(new Request(edgeUrl+'/invalid'))).status,404);
  expired = true;
  const missing = await handler(new Request(url));
  assert.equal(missing.status,404);
  assert.equal(missing.headers.get('cache-control'),'no-store');
});

test('endpoint requires a suitable verified host, authentication and a bounded minimal body',async () => {
  const existingDomain = createBringExportHandler({...settings,
    publicUrl:'https://project.supabase.co/functions/v1/bring-shopping-export',fetcher:() => assert.fail('disabled')});
  assert.equal((await existingDomain(submit())).status,503);
  let calls = 0;
  const handler = createBringExportHandler({...settings,fetcher:() => {
    calls++;
    return new Response(null,{status:429});
  }});
  assert.equal((await handler(submit(undefined,''))).status,401);
  assert.equal((await handler(submit({householdId,requestId,items,email:'test@example.test'}))).status,400);
  assert.equal((await handler(submit(' '.repeat(66000)))).status,413);
  assert.equal((await handler(submit({householdId,requestId,items:Array(301).fill(items[0])}))).status,413);
  assert.equal((await handler(new Request(edgeUrl+'/unknown'))).status,404);
  assert.equal((await handler(new Request(edgeUrl+'/'+'ee'.repeat(32)+'.'+'aa'.repeat(32)))).status,404);
  assert.equal(calls,0);
  assert.equal((await handler(submit())).status,429);
  assert.equal(calls,1);
});

test('HTML keeps ingredient punctuation as text in the visible recipe and in JSON-LD',() => {
  const name = 'Reis & <Mais> "Mischung"';
  const html = exportHtml([{name,unit:'g',quantity:.000000125,quantityMax:.00000025,optional:false}]);
  assert.match(html,/0\.000000125–0\.00000025 g Reis &amp; &lt;Mais&gt; &quot;Mischung&quot;/);
  const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1];
  assert(!jsonLd.includes('<'));
  assert.deepEqual(JSON.parse(jsonLd).recipeIngredient,['0.000000125–0.00000025 g '+name]);
});
