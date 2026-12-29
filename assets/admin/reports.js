/* The Reports tab: the moderation queue, behind a second phrase.
 *
 * Free text somebody else wrote reaches innerHTML only through esc(),
 * which lives in core.js because Stats needs it too. Split out of
 * admin/index.html; core.js says why.
 */
(function (A) {
  'use strict';
  var db = A.db, el = A.el, say = A.say, show = A.show, esc = A.esc, when = A.when;

  var WORDS = {
    harassment:'Harassment', hate_speech:'Hate speech', sexual_content:'Sexual content',
    csae:'CSAE', underage_user:'Underage', self_harm:'Self harm',
    violence_threat:'Threat of violence', impersonation:'Impersonation',
    spam_or_scam:'Spam or scam', other:'Other',
  };
  var ACTIONS = [
    ['no_action','No action, and close it'], ['warning','Warn them'],
    ['content_removed','Take the content down'], ['suspended','Suspend the account'],
    ['banned','Ban the account'], ['reinstated','Reinstate them'],
  ];

  var reportState = 'open';

  /* sessionStorage, not localStorage: it dies with the tab, so the
     phrase is not left sitting on the machine. The database is what
     actually checks it; this only saves retyping. */
  function phrase() {
    try { return sessionStorage.getItem('rost.phrase') || ''; } catch (e) { return ''; }
  }
  function keepPhrase(v) {
    try { if (v === null) sessionStorage.removeItem('rost.phrase');
          else sessionStorage.setItem('rost.phrase', v); } catch (e) {}
  }
  function locked(yes) {
    el('reports-lock').hidden = !yes;
    el('reports-panel').hidden = yes;
  }

  /* Whether anybody has ever chosen one. Until they have, the queue is
     shut to everybody and the first phrase can be set without one. */
  async function phraseIsSet() {
    var out = await db.rpc('report_passphrase_set');
    return out.error ? true : out.data === true;
  }

  el('change-toggle').addEventListener('click', async function () {
    var f = el('change-form');
    f.hidden = !f.hidden;
    if (f.hidden) return;
    var isSet = await phraseIsSet();
    el('old-field').hidden = !isSet;
    el('change-hint').textContent = isSet
      ? 'Changing it needs the current one.'
      : 'Nobody has set one yet, so this first one is free.';
    el('new-phrase').focus();
  });

  el('change-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = el('change-btn');
    say(el('lock-error'), '');
    if (el('new-phrase').value.length < 10) {
      say(el('lock-error'), 'Ten characters or more.');
      return;
    }
    btn.disabled = true; btn.textContent = 'Saving';
    var out = await db.rpc('set_report_passphrase', {
      p_old: el('old-phrase').value,
      p_new: el('new-phrase').value,
    });
    btn.disabled = false; btn.textContent = 'Save it';
    if (out.error) { say(el('lock-error'), out.error.message); return; }
    keepPhrase(el('new-phrase').value);
    el('old-phrase').value = ''; el('new-phrase').value = '';
    el('change-form').hidden = true;
    say(el('lock-error'), '');
    locked(false);
    loadReports();
  });

  el('lock-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = el('lock-btn'), input = el('phrase');
    say(el('lock-error'), '');
    btn.disabled = true; btn.textContent = 'Checking';
    var out = await db.rpc('report_passphrase_ok', { p_try: input.value });
    btn.disabled = false; btn.textContent = 'Unlock';
    if (out.error) { say(el('lock-error'), out.error.message); return; }
    if (out.data !== true) { say(el('lock-error'), 'That is not it.'); return; }
    keepPhrase(input.value);
    input.value = '';
    locked(false);
    loadReports();
  });

  function drawReports(rows) {
    if (!rows.length) {
      el('reports').innerHTML = '<p class="empty">Nothing here. ' +
        (reportState ? 'No reports in that state.' : 'No reports at all.') + '</p>';
      return;
    }
    el('reports').innerHTML = rows.map(function (r) {
      var gone = !r.reported_user_id;
      return '<article class="report' + (r.is_critical ? ' critical' : '') +
             '" data-id="' + esc(r.id) + '">' +
        '<div class="report-head">' +
          (r.is_critical ? '<span class="chip critical">Critical</span>' : '') +
          '<span class="chip reason">' + esc(WORDS[r.reason] || r.reason) + '</span>' +
          '<span class="chip">' + esc(r.subject_type) + '</span>' +
          '<span class="chip state">' + esc(r.state) + '</span>' +
          (r.target_suspended ? '<span class="chip suspended">Suspended</span>' : '') +
          '<time>' + when(r.created_at) + '</time>' +
        '</div>' +
        '<dl>' +
          '<dt>About</dt><dd>' +
            (gone ? 'Account deleted'
                  : esc(r.reported_name || 'No name') +
                    (r.reported_handle ? ' @' + esc(r.reported_handle) : '')) +
            (r.prior_actions ? ' <span class="pct">' + r.prior_actions +
               ' prior action' + (r.prior_actions === 1 ? '' : 's') + '</span>' : '') +
          '</dd>' +
          '<dt>From</dt><dd>' +
            (r.reporter_handle ? '@' + esc(r.reporter_handle) : 'Deleted account') + '</dd>' +
        '</dl>' +
        (r.details ? '<p class="said">' + esc(r.details) + '</p>' : '') +
        '<div class="acts">' +
          (r.state === 'open'
            ? '<button type="button" data-do="triaging">Pick up</button>' : '') +
          (r.state === 'open' || r.state === 'triaging'
            ? '<button type="button" data-do="dismissed">Dismiss</button>' : '') +
          (gone ? '' : '<button type="button" class="danger" data-do="act">Act</button>') +
        '</div>' +
        '<div class="act-form" hidden>' +
          '<div class="row">' +
            '<div><label>What are you doing</label><select data-field="action">' +
              ACTIONS.map(function (a) {
                return '<option value="' + a[0] + '">' + a[1] + '</option>';
              }).join('') +
            '</select></div>' +
            '<div><label>Until (suspensions only)</label>' +
              '<input type="date" data-field="expires"></div>' +
          '</div>' +
          '<label>Why. This is kept, and it is what a review would read</label>' +
          '<textarea data-field="rationale" maxlength="2000" ' +
            'placeholder="What you saw, and why this is the right response."></textarea>' +
          '<p class="count" data-field="count">3 characters minimum</p>' +
          '<div class="acts" style="margin-top:12px">' +
            '<button type="button" class="danger" data-do="commit">Record it</button>' +
            '<button type="button" data-do="cancel">Cancel</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }


  el('report-filter').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-state]');
    if (!b) return;
    reportState = b.dataset.state;
    [].forEach.call(el('report-filter').children, function (c) {
      c.classList.toggle('on', c === b);
    });
    loadReports();
  });

  el('reports').addEventListener('input', function (e) {
    if (e.target.dataset.field !== 'rationale') return;
    var card = e.target.closest('.report');
    var n = e.target.value.trim().length;
    card.querySelector('[data-field="count"]').textContent =
      n < 3 ? '3 characters minimum' : n + ' of 2000';
  });

  el('reports').addEventListener('click', async function (e) {
    var btn = e.target.closest('button[data-do]');
    if (!btn) return;
    var card = btn.closest('.report');
    var id = card.dataset.id;
    var form = card.querySelector('.act-form');
    var todo = btn.dataset.do;

    if (todo === 'act') { form.hidden = false; form.querySelector('textarea').focus(); return; }
    if (todo === 'cancel') { form.hidden = true; return; }

    say(el('reports-error'), '');
    btn.disabled = true;

    var out;
    if (todo === 'commit') {
      var rationale = form.querySelector('[data-field="rationale"]').value.trim();
      if (rationale.length < 3) {
        say(el('reports-error'), 'The reason is what makes the decision reviewable. Write one.');
        btn.disabled = false; return;
      }
      var expires = form.querySelector('[data-field="expires"]').value;
      out = await db.rpc('act_on_report', {
        p_passphrase: phrase(),
        p_report_id: id,
        p_action: form.querySelector('[data-field="action"]').value,
        p_rationale: rationale,
        p_expires_at: expires ? new Date(expires).toISOString() : null,
      });
    } else {
      out = await db.rpc('set_report_state',
        { p_passphrase: phrase(), p_report_id: id, p_state: todo });
    }

    btn.disabled = false;
    if (out.error) { say(el('reports-error'), out.error.message); return; }
    loadReports();
    A.reload('stats');
  });

  async function loadReports() {
    say(el('reports-error'), '');
    var args = { p_passphrase: phrase() };
    if (reportState) args.p_state = reportState;
    var out = await db.rpc('get_report_queue', args);
    if (out.error) {
      /* The phrase was changed, or this is a stale tab. Ask again
         rather than leaving an error nobody can act on. */
      keepPhrase(null); locked(true);
      say(el('lock-error'), out.error.message);
      return;
    }
    drawReports(out.data || []);
  }

  /* The queue is not read until the phrase is in hand, so load() asks
     first and draws nothing if the answer is no. Signing out forgets it,
     which is the only reason the second hook exists. */
  A.register({
    key: 'reports',
    load: function () { locked(!phrase()); if (phrase()) loadReports(); },
    signOut: function () { keepPhrase(null); },
  });
})(window.ADMIN);
