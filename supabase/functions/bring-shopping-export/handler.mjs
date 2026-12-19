const title = 'Wachochemer Einkaufsliste';
const instructions = 'Öffne die Liste in Bring! und wähle dort die gewünschten Artikel aus.';
const units = {g:'g',kg:'kg',ml:'ml',l:'l',piece:'Stück',tbsp:'EL',tsp:'TL',pinch:'Prise',bunch:'Bund',can:'Dose'};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hex256 = /^[0-9a-f]{64}$/;
const tokenPattern = /^([0-9a-f]{64})\.([0-9a-f]{64})$/;
const maxBytes = 65536;
const encoder = new TextEncoder();
const decimal = new Intl.NumberFormat('en-US', {useGrouping:false, maximumSignificantDigits:15});
const escapeHtml = value => value.replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);
const hexToBytes = value => Uint8Array.from(value.match(/../g), byte => parseInt(byte,16));
const bytesToHex = value => Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2,'0')).join('');

const privacyHeaders = {
  'Cache-Control':'no-store',
  'X-Robots-Tag':'noindex, nofollow, noarchive',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};
const ingredientLine = item => {
  const range = item.quantityMax === null ? '' : '–' + decimal.format(item.quantityMax);
  const amount = item.quantity === null ? '' : decimal.format(item.quantity) + range + ' ' + units[item.unit] + ' ';
  const seasoning = item.unit === 'to_taste' ? ' (nach Geschmack)' : '';
  return amount + item.name + seasoning + (item.optional ? ' (optional)' : '');
};

export function exportHtml(items) {
  const lines = items.map(ingredientLine);
  const schema = {
    '@context':'https://schema.org',
    '@type':'Recipe',
    name:title,
    author:{'@type':'Organization', name:'Wa chochemer'},
    recipeYield:'1',
    recipeIngredient:lines,
    recipeInstructions:[{'@type':'HowToStep', text:instructions}],
  };
  const jsonLd = JSON.stringify(schema).replace(/[<>&\u2028\u2029]/g,
    char => '\\u' + char.charCodeAt(0).toString(16).padStart(4,'0'));
  return `<!doctype html>
<html lang="de-CH"><head><meta charset="utf-8"><title>${title}</title>
<script type="application/ld+json">${jsonLd}</script></head>
<body><h1>${title}</h1><p>1 Portion</p><ul>${lines.map(line => '<li>' + escapeHtml(line) + '</li>').join('')}</ul>
<p>${instructions}</p></body></html>`;
}

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError();
  let size = 0;
  let text = '';
  const decoder = new TextDecoder('utf-8', {fatal:true});
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.byteLength;
      if (size > maxBytes) throw new RangeError();
      text += decoder.decode(value,{stream:true});
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function createBringExportHandler({projectUrl, publishableKey, serviceKey, signingKey, publicUrl,
  appOrigin='https://zefad3v.github.io', fetcher=fetch}) {
  // The standard Supabase Functions domain rewrites GET text/html to text/plain.
  const deploymentUrl = URL.canParse(publicUrl) ? new URL(publicUrl) : null;
  const ready = deploymentUrl?.protocol === 'https:' && !deploymentUrl.hostname.endsWith('.supabase.co')
    && !deploymentUrl.username && !deploymentUrl.password && !deploymentUrl.search && !deploymentUrl.hash
    && hex256.test(signingKey ?? '') && projectUrl && publishableKey && serviceKey;
  const key = () => crypto.subtle.importKey('raw',hexToBytes(signingKey),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const rpc = (name, body, apiKey, authorization) => fetcher(new URL('/rest/v1/rpc/' + name,projectUrl), {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(10000),
    headers:{authorization, apikey:apiKey, 'Content-Type':'application/json'}, body:JSON.stringify(body),
  });
  const clientHeaders = {...privacyHeaders, 'Access-Control-Allow-Origin':appOrigin,
    'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
  const error = (status, headers=clientHeaders) => new Response(null,{status,headers});

  return async request => {
    const path = new URL(request.url).pathname;
    const root = path.endsWith('/bring-shopping-export') || path.endsWith('/bring-shopping-export/');
    if (request.method === 'GET' || request.method === 'HEAD') {
      const match = path.match(/\/bring-shopping-export\/([^/]+)$/)?.[1]?.match(tokenPattern);
      if (!ready || !match) return error(404,privacyHeaders);
      try {
        const [,nonce,signature] = match;
        if (!await crypto.subtle.verify('HMAC',await key(),hexToBytes(signature),encoder.encode(nonce))) {
          return error(404,privacyHeaders);
        }
        const response = await rpc('read_bring_export',{export_nonce:nonce},serviceKey,'Bearer ' + serviceKey);
        if (!response.ok) return error(503,privacyHeaders);
        const items = await response.json();
        if (!Array.isArray(items) || !items.length) return error(404,privacyHeaders);
        return new Response(request.method === 'HEAD' ? null : exportHtml(items), {headers:{
          ...privacyHeaders,'Content-Type':'text/html; charset=utf-8',
        }});
      } catch {
        return error(503,privacyHeaders);
      }
    }

    if (!root) return error(404);
    const origin = request.headers.get('origin');
    if (origin && origin !== appOrigin) return error(403);
    if (request.method === 'OPTIONS') return error(204);
    if (request.method !== 'POST') return error(405);
    if (!ready) return error(503);
    const authorization = request.headers.get('authorization');
    if (!authorization?.match(/^Bearer [A-Za-z0-9._-]+$/)) return error(401);
    if (Number(request.headers.get('content-length')) > maxBytes) return error(413);
    let body;
    try { body = await readBody(request); }
    catch (failure) { return error(failure instanceof RangeError ? 413 : 400); }
    if (!body || typeof body !== 'object' || Object.keys(body).some(k => !['householdId','requestId','items'].includes(k))
      || !uuid.test(body.householdId) || !uuid.test(body.requestId) || !Array.isArray(body.items)) return error(400);
    if (!body.items.length || body.items.length > 300) return error(413);
    try {
      const response = await rpc('create_bring_export',{
        target:body.householdId, attempt:body.requestId, ingredients:body.items,
      },publishableKey,authorization);
      if (!response.ok) return error([400,401,403,409,413,429].includes(response.status) ? response.status : 503);
      const {nonce,expiresAt} = await response.json();
      if (!hex256.test(nonce) || !Number.isFinite(Date.parse(expiresAt))) return error(503);
      const signature = bytesToHex(await crypto.subtle.sign('HMAC',await key(),encoder.encode(nonce)));
      const url = new URL(deploymentUrl);
      url.pathname = url.pathname.replace(/\/$/,'') + '/' + nonce + '.' + signature;
      const importUrl = new URL('https://api.getbring.com/rest/bringrecipes/deeplink');
      importUrl.search = new URLSearchParams({url:url.href,source:'web',baseQuantity:'1',requestedQuantity:'1'});
      return Response.json({importUrl:importUrl.href,expiresAt},{headers:clientHeaders});
    } catch {
      return error(503);
    }
  };
}
