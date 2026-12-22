(() => {
  const box = document.querySelector('#preferences');
  const preview = !document.querySelector('link[rel="canonical"]');
  if (!box || (!preview && !window.startMeasurement)) return;

  const key = 'portfolio.analytics';
  const version = 2;
  const language = document.documentElement.lang.split('-')[0];
  const lifetime = 90 * 86400000;
  const panel = box.querySelector('details');
  const status = box.querySelector('[role=status]');
  const withdraw = box.querySelector('#withdraw');
  let failed = false;
  let timer;

  function read() {
    if (failed) return null;
    try {
      const record = JSON.parse(localStorage.getItem(key));
      if (!record) return null;
      const age = Date.now() - record.at;
      // A changed purpose invalidates a prior grant, never a valid refusal.
      const refusal = record.allow === false && [1, version].includes(record.version);
      const grant = record.version === version && record.allow === true &&
        ['en', 'de', 'fr'].includes(record.language);
      if ((grant || refusal) &&
          Number.isSafeInteger(record.at) && age >= 0 && age < lifetime) return record;
      localStorage.removeItem(key);
    } catch { failed = true; }
    return null;
  }

  function consentTag() {
    const record = read();
    if (!record?.allow) return null;
    const day = new Date(record.at).toISOString().slice(0, 10).replaceAll('-', '');
    return `optin-v${version}-${record.language}-${day}`;
  }

  function refresh() {
    clearTimeout(timer);
    const record = read();
    const allowed = record?.allow === true;
    panel.open = !record && !failed;
    withdraw.hidden = !allowed;
    status.textContent = failed ? status.dataset.error :
      allowed ? status.dataset.yes : record ? status.dataset.no : '';
    if (record) {
      const remaining = lifetime - (Date.now() - record.at);
      timer = setTimeout(refresh, Math.min(remaining, 2147483647));
    }
    if (allowed && !preview) window.startMeasurement(consentTag);
  }

  box.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    try {
      const allow = button.id === 'accept';
      const decision = {version, allow, at:Date.now()};
      if (allow) decision.language = language;
      localStorage.setItem(key, JSON.stringify(decision));
      failed = false;
    } catch {
      failed = true;
      try { localStorage.removeItem(key); } catch {}
    }
    refresh();
    panel.querySelector('summary').focus();
  });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) refresh();
  });
  window.addEventListener('pageshow', refresh);
  box.querySelector("small").hidden = !preview;
  document.querySelector("#measurement-off").hidden = true;
  box.hidden = false;
  refresh();
})();
