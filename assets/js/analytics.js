(() => {
  const enabled = true;
  const domain = 'antoinebaudrimont-beep.github.io';
  const canonical = document.querySelector('link[rel="canonical"]')?.href;
  if (location.origin !== 'https://' + domain || canonical !== location.origin + location.pathname ||
      !enabled || navigator.webdriver || window.startMeasurement) return;

  const website = '8d8ef9cf-33c8-4d04-b83d-aa141b0c02e6';
  const allowed = /^(language_to_(en|de|fr)|cv_click_(analytics|science)_(en|de|fr)|report_click|repository_(microscopy|retail|taxi)|profile_(github|linkedin|orcid))$/;
  const path = location.pathname;
  let loading = false;
  let counted = false;
  let consentTag;
  window.startMeasurement = check => {
    if (!check()) return; // Recheck before requesting the third-party script.
    consentTag = check;
    if (loading) {
      countView();
      return;
    }
    loading = true;
    load();
  };

  function countView() {
    if (!counted && window.umami && consentTag()) {
      counted = true;
      send();
    }
  }

  async function send(...args) {
    if (!consentTag()) return;
    try { await window.umami?.track(...args); } catch { /* Optional measurement. */ }
  }

  function load() {
    window.portfolioPayload = (type, payload) => {
      const tag = consentTag();
      if (!tag || type !== 'event') return false;
      const clean = { website, hostname: domain, url: path, tag };
      if (payload.name === undefined && document.referrer) {
        try {
          const ref = new URL(document.referrer);
          const host = ref.hostname.replace(/^www\./, '');
          if (ref.protocol === 'https:' && ['linkedin.com', 'github.com', 'orcid.org',
              'google.com', 'google.at', 'google.fr', 'bing.com', 'duckduckgo.com'].includes(host))
            clean.referrer = 'https://' + host + '/';
        } catch { /* Ignore unknown sources. */ }
      }
      if (payload.name !== undefined) {
        if (!allowed.test(payload.name)) return false;
        clean.name = payload.name;
      }
      return clean;
    };

    const script = document.createElement('script');
    script.defer = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://cloud.umami.is/script.js';
    Object.assign(script.dataset, {
      websiteId: website, domains: domain, autoTrack: 'false',
      excludeSearch: 'true', excludeHash: 'true', beforeSend: 'portfolioPayload'
    });
    script.addEventListener('load', () => {
      countView();
      document.addEventListener('click', event => {
        const name = event.target.closest?.('a[data-metric]')?.dataset.metric;
        if (name && allowed.test(name)) send(name);
      });
    }, { once: true });
    document.head.append(script);
  }
})();
