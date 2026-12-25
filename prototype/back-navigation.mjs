// Keep same-document Back entries for subpages and dialogs. Their content and
// draft guards stay in the view that owns them.
export function backNavigation(win, onChange) {
  const {history} = win;
  const session = Math.random().toString(36);
  const views = [];
  let serial = 0;
  let pending = false;
  let queued = false;

  function historyPath() {
    const marker = history.state?.wachochemerNavigation;
    return marker?.session === session ? marker.path : [];
  }

  function reconcile() {
    if (pending || queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (pending) return;
      const existing = historyPath();
      const desired = views.map(view => view.key);
      const mismatch = existing.findIndex((key, index) => key !== desired[index]);
      if (mismatch !== -1) {
        pending = true;
        history.go(mismatch - existing.length);
        return;
      }
      for (let index = existing.length; index < desired.length; index++) {
        history.pushState({...history.state, wachochemerNavigation: {session, path: desired.slice(0, index + 1)}}, '');
      }
    });
  }

  function pop(restoreFocus) {
    const view = views.pop();
    onChange(views);
    view.close(restoreFocus);
  }

  win.addEventListener('popstate', () => {
    if (pending) {
      pending = false;
      reconcile();
      return;
    }
    const target = historyPath();
    const current = views.map(view => view.key);
    const prefix = target.every((key, index) => key === current[index]);
    if (prefix) {
      while (views.length > target.length) {
        if (views.at(-1).canClose?.() === false) {
          pending = true;
          history.go(views.length - target.length);
          return;
        }
        pop(views.length === target.length + 1);
      }
    }
    // Forward can reach entries whose views were closed or whose data was
    // cleared by an auth transition. Return to the currently visible route.
    reconcile();
  });

  return {
    open(view) {
      views.push({...view, key: ++serial});
      onChange(views);
      reconcile();
    },
    back() {
      if (!views.length || views.at(-1).canClose?.() === false) return false;
      pop(true);
      reconcile();
      return true;
    },
    discard(name, restoreFocus = true) {
      const index = views.findLastIndex(view => view.name === name);
      if (index < 0) return;
      while (views.length > index) pop(restoreFocus && views.length === index + 1);
      reconcile();
    },
    reset() {
      while (views.length) pop(false);
      reconcile();
    },
    top: () => views.at(-1)?.name
  };
}
