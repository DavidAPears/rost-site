/* The shared half of the admin page.
 *
 * admin/index.html was one file of just over a thousand lines, and the
 * growth work adds eight more tabs to it. So the page is a shell now, and
 * one script per tab: it keeps the no-build policy, and it makes a new tab
 * a new file rather than another four hundred lines in the same one.
 *
 * Everything here is what more than one tab needs. The client, the DOM
 * helpers, the tooltip, and the registry a tab announces itself to.
 *
 * Load order is set in index.html and it matters: core, then each tab,
 * then boot last, because boot is the one that runs.
 */
window.ADMIN = (function () {
  'use strict';

  var db = window.supabase.createClient(window.ROST.supabaseUrl, window.ROST.supabaseAnonKey);
  var el = function (id) { return document.getElementById(id); };

  var steps = { signin: el('step-signin'), denied: el('step-denied'), dash: el('step-dash') };

  function show(which) {
    Object.keys(steps).forEach(function (k) { steps[k].hidden = k !== which; });
  }
  function say(node, text) { node.textContent = text || ''; }

  /* The order the funnel is read in, which is not the enum's order and
     not alphabetical. It is roughly how a person moves through the app. */
  var ic = function (n, c) { return (window.ROST_ICONS || {}).svg
    ? window.ROST_ICONS.svg(n, c || 'ic') : ''; };

  /* A tooltip is a button so it works on a touch screen, where there
     is no hover and an explanation that only appears on one does not
     exist at all. Hover and keyboard focus are CSS; this is the tap. */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('.tip');
    document.querySelectorAll('.tip[aria-expanded="true"]').forEach(function (o) {
      if (o !== t) o.setAttribute('aria-expanded', 'false');
    });
    if (!t) return;
    e.preventDefault();
    t.setAttribute('aria-expanded', t.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.tip[aria-expanded="true"]')
      .forEach(function (o) { o.setAttribute('aria-expanded', 'false'); });
  });

  function bytes(n) {
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB';
    if (n >= 1048576) return (n / 1048576).toFixed(0) + ' MB';
    return (n / 1024).toFixed(0) + ' KB';
  }

  /* Reports carry free text somebody else wrote. None of it goes near
     innerHTML without passing through here. */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch];
    });
  }
  function when(iso) {
    var d = new Date(iso), mins = Math.round((Date.now() - d) / 60000);
    if (mins < 60) return mins + 'm ago';
    if (mins < 1440) return Math.round(mins / 60) + 'h ago';
    return Math.round(mins / 1440) + 'd ago';
  }

  /* Supabase Free, the two quotas this product actually pushes against.
     Here rather than in a tab, because the moment two tabs each keep their
     own copy one of them is wrong and nothing says which. Mirrors
     FREE_TIER in the app's src/lib/capacity.ts. */
  var FREE_TIER = { audioBytes: 1073741824, databaseBytes: 524288000 };

  /* ---------- the tab registry ---------- */
  /* A tab is a key, a load function, and optionally something to forget
     when somebody signs out. The key matches the markup: data-tab="stats"
     on the button, id="tab-stats" on the panel. Adding a tab is a file, a
     button and a panel, and nothing here learns its name. */
  var tabs = [];

  function register(tab) { tabs.push(tab); }

  function find(key) {
    for (var i = 0; i < tabs.length; i++) if (tabs[i].key === key) return tabs[i];
    return null;
  }

  /* One tab asking another to redraw. Acting on a report changes the
     counts on Stats, and that is the only reason this exists. */
  function reload(key) { var t = find(key); if (t && t.load) t.load(); }

  function loadAll() { tabs.forEach(function (t) { if (t.load) t.load(); }); }

  function signOutAll() { tabs.forEach(function (t) { if (t.signOut) t.signOut(); }); }

  /* Generic, so a tab that registers and has a panel is switchable
     without touching this. It used to name both panels by hand. */
  el('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (!b) return;
    [].forEach.call(el('tabs').children, function (c) {
      c.classList.toggle('on', c === b);
    });
    tabs.forEach(function (t) {
      var panel = el('tab-' + t.key);
      if (panel) panel.hidden = t.key !== b.dataset.tab;
    });
  });

  return {
    db: db, el: el, show: show, say: say, esc: esc, when: when,
    ic: ic, bytes: bytes, FREE_TIER: FREE_TIER,
    register: register, reload: reload, loadAll: loadAll, signOutAll: signOutAll,
  };
})();
