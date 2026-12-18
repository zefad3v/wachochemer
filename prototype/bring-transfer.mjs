const messages = {
  expired: 'Der Bring!-Link ist abgelaufen. Bereite bei Bedarf einen neuen Link vor.',
  failed: 'Der Bring!-Link konnte nicht erstellt werden. Versuche es erneut.',
  forbidden: 'Melde dich erneut an und lade deinen Haushalt, um einen Bring!-Link vorzubereiten.',
  large: 'Die Einkaufsliste ist zu gross. Wähle einen kürzeren Zeitraum.',
  limited: 'Es wurden bereits mehrere Bring!-Links erstellt. Warte kurz und versuche es erneut.',
  invalid: 'Die Zutaten konnten nicht für Bring! vorbereitet werden. Prüfe die Vorschau.',
};

export function bindBringTransfer({prepare, open, status, create}) {
  let selection, attempt, link, message = '', failed = false, expiryTimer, lastOpen = -Infinity;

  function render() {
    const pending = Boolean(attempt?.pending);
    prepare.hidden = !selection?.items.length || Boolean(link && !link.opened);
    prepare.disabled = pending || Boolean(link && !link.opened);
    prepare.classList.toggle('bring-action', Boolean(link));
    prepare.classList.toggle('main-action', !link);
    prepare.textContent = pending ? 'Bring!-Link wird vorbereitet …' :
      link ? 'Neuen Link vorbereiten' : failed ? 'Erneut vorbereiten' : 'Bring!-Link vorbereiten';
    open.hidden = !link;
    open.textContent = link?.opened ? 'Erneut in Bring! öffnen' : 'In Bring! öffnen';
    if (link) open.href = link.url;
    else open.removeAttribute('href');
    status.toggleAttribute('data-error', failed);
    if (status.textContent !== message) status.textContent = message;
  }

  function expire() {
    const restoreFocus = document.activeElement === open;
    clearTimeout(expiryTimer);
    attempt = link = null;
    failed = true;
    message = messages.expired;
    render();
    if (restoreFocus) prepare.focus();
  }

  function select(next) {
    if (selection?.key === next?.key) return;
    clearTimeout(expiryTimer);
    selection = next;
    attempt = link = null;
    message = '';
    failed = false;
    lastOpen = -Infinity;
    render();
  }

  prepare.addEventListener('click', async event => {
    if (!selection?.items.length || prepare.disabled || event.detail > 1) return;
    clearTimeout(expiryTimer);
    link = null;
    attempt ??= {id: crypto.randomUUID()};
    const request = attempt, current = selection;
    const moveFocus = document.activeElement === prepare;
    request.pending = true;
    failed = false;
    message = 'Bring!-Link wird vorbereitet …';
    render();
    try {
      const result = await create(current.householdId, current.items, request.id);
      if (attempt !== request) return;
      const url = new URL(result.importUrl);
      const expires = Date.parse(result.expiresAt);
      if (url.origin !== 'https://api.getbring.com' || url.pathname !== '/rest/bringrecipes/deeplink' ||
          url.username || url.password || !Number.isFinite(expires)) throw Error();
      if (expires <= Date.now()) {expire();return;}
      attempt = null;
      link = {url: url.href, expires, opened: false};
      expiryTimer = setTimeout(expire, expires - Date.now());
      message = 'Der Bring!-Link ist bereit.';
    } catch (error) {
      if (attempt !== request) return;
      failed = true;
      const code = error?.code;
      message = Object.hasOwn(messages, code) ? messages[code] : messages.failed;
      if (code === 'expired') attempt = null;
    } finally {
      request.pending = false;
      if (current === selection) {
        render();
        if (moveFocus && [prepare, document.body].includes(document.activeElement)) {
          (link ? open : prepare).focus();
        }
      }
    }
  });

  open.addEventListener('click', event => {
    if (!link || event.detail > 1 || Date.now() - lastOpen < 800) {event.preventDefault();return;}
    if (link.expires <= Date.now()) {event.preventDefault();expire();return;}
    lastOpen = Date.now();
    link.opened = true;
    message = 'Der Link wurde geöffnet. Prüfe und bestätige die Artikelauswahl in Bring!.';
    render();
  });

  return {select, checkExpiry(){if (link?.expires <= Date.now()) expire();}};
}
