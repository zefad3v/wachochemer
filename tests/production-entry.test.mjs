
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('production entry preserves invitation and recovery callback while retaining the installed PWA identity',()=>{
 const html=readFileSync('index.html','utf8');
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const paths=[];
 new Function('location',script)({search:'?invite=fixture',hash:'#type=recovery&marker=fixture',replace:path=>paths.push(path)});
 assert.deepEqual(paths,['./prototype/?invite=fixture#type=recovery&marker=fixture']);
 const manifest=JSON.parse(readFileSync('prototype/manifest.webmanifest','utf8'));
 assert.equal(manifest.id,'./');assert.equal(manifest.scope,'./');
});

test('root and app suppress referrers before navigation and resource loading', () => {
 for (const path of ['index.html', 'prototype/index.html']) {
  const html = readFileSync(path, 'utf8');
  const firstRequest = html.search(/<(?:link|script|img)\b/i);
  const headBeforeRequests = html.slice(html.indexOf('<head>'), firstRequest);
  assert.match(headBeforeRequests, /<meta name="referrer" content="no-referrer">/, path);
 }
});
