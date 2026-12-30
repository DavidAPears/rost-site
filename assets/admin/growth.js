/* Campaign links: what we sent out, and what came back.
 *
 * The first tab added since the page became a shell, and the thing it had
 * to prove: a file, a button and a panel, with nothing in core.js learning
 * its name. Split out of admin/index.html; core.js says why.
 *
 * Counts only, like everything else here. `get_growth_links` has no version
 * that returns who followed a link, and `growth_link_opens` has no column
 * that could tell one follower from another.
 */
(function (A) {
  'use strict';
  var db = A.db, el = A.el, say = A.say, esc = A.esc;

  var BASE = 'https://rost.fyi/l/';

  /* Opens are an upper bound and signups are a floor, so the ratio between
     them is softer than it looks. Shown anyway, because a link with a
     thousand opens and no accounts is a different problem from one with
     neither, and that is the comparison worth making at a glance. */
  function rows(links) {
    if (!links.length) {
      return '<p>No campaign links yet. The form below makes one.</p>';
    }

    return '<div class="tablewrap"><table>' +
      '<thead><tr>' +
        '<th>Link</th><th>Pillar</th><th>Channel</th>' +
        '<th>Opens</th><th>Signups</th><th>Made</th>' +
      '</tr></thead><tbody>' +
      links.map(function (l) {
        var bits = [l.campaign, l.creator, l.variant].filter(Boolean).map(esc).join(' · ');
        return '<tr>' +
          '<td><strong>' + esc(l.label) + '</strong>' +
            (bits ? '<br><span class="util">' + bits + '</span>' : '') +
            '<br><span class="util">' + esc(BASE + l.token) + '</span>' +
            (l.is_revoked ? ' <span class="chip">revoked</span>' : '') +
          '</td>' +
          '<td>' + esc(l.pillar) + '</td>' +
          '<td>' + esc(l.channel || '') + '</td>' +
          '<td>' + l.opens + '</td>' +
          '<td>' + l.signups + '</td>' +
          '<td>' + esc(String(l.created_at || '').slice(0, 10)) + '</td>' +
        '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  /* ---------- the age gate ---------- */
  /* Connect is shut behind an age check, and the question this answers is
     whether that check is the wall. Attempts and people side by side: one
     person trying four times and four people trying once are the same
     attempt count and a completely different problem. */
  function pct(part, whole) {
    if (!whole) return null;
    return Math.round((part / whole) * 100);
  }

  function ageGate(f) {
    if (!f || !f.started) {
      return '<p>Nobody has opened the age check yet. Once they have, this ' +
        'says how many got through, how many were refused, and how many ' +
        'closed the camera and walked away.</p>';
    }

    var through = pct(f.passed, f.started);
    var gone = pct(f.abandoned, f.started);

    var rows = [
      ['Opened', f.started, f.started_7d + ' in the last week'],
      ['Passed', f.passed, through === null ? '' : through + '% of attempts'],
      ['Refused', f.refused, 'permanent, they cannot retry'],
      ['Inconclusive', f.inconclusive, 'gate stays shut, can try again'],
      ['Walked away', f.abandoned, gone === null ? '' : gone + '% of attempts'],
    ];

    var table = '<div class="tablewrap"><table><thead><tr>' +
      '<th>Attempts</th><th></th><th></th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td>' + esc(r[0]) + '</td><td><strong>' + r[1] +
          '</strong></td><td><span class="util">' + esc(r[2]) + '</span></td></tr>';
      }).join('') +
      '</tbody></table></div>';

    var people = '<p><strong>' + f.people_started + '</strong> people have tried it. ' +
      '<strong>' + f.people_passed + '</strong> are through. ' +
      '<strong>' + f.people_blocked + '</strong> are permanently blocked.</p>';

    /* The read, not just the numbers. A dashboard that makes somebody do
       the arithmetic before they can act on it gets looked at once. */
    var verdict;
    if (f.people_blocked > 0) {
      verdict = '<p class="util">' + f.people_blocked + ' blocked ' +
        (f.people_blocked === 1 ? 'account cannot' : 'accounts cannot') +
        ' come back. A refusal outlives every later attempt, so if any of ' +
        'those are adults the gate has cost you them for good.</p>';
    } else if (gone !== null && gone >= 40) {
      verdict = '<p class="util">Most people who open it do not finish. ' +
        'That is a camera problem or a trust problem, not an age problem.</p>';
    } else if (through !== null && through >= 70) {
      verdict = '<p class="util">The gate is letting people through. Not ' +
        'the blocker.</p>';
    } else {
      verdict = '<p class="util">Too few attempts to read anything into yet.</p>';
    }

    return table + people + verdict;
  }

  /* ---------- room to grow ---------- */
  /* capacity-model.md models this from assumptions and says plainly that
     the assumptions are the weak part. This does the same arithmetic from
     what is actually stored, which is the one version that cannot be wrong
     about its own inputs.
     
     It belongs on the Growth tab rather than beside the other numbers
     because it is the number that decides whether to recruit more people
     this week. Succeeding into an outage is a real way to lose a pilot. */
  function roomToGrow(c) {
    if (!c || !c.accounts) {
      return '<p>No accounts yet, so there is nothing to divide by.</p>';
    }

    var perAccount = c.audio_bytes / c.accounts;
    var audioLeft = A.FREE_TIER.audioBytes - c.audio_bytes;
    var dbLeft = A.FREE_TIER.databaseBytes - c.database_bytes;

    /* Audio is the one that binds in every scenario the model ran except
       the extreme one, so it is the headline. The database is shown beside
       it so that the day it stops being true is visible rather than
       assumed. */
    var fits = perAccount > 0 ? Math.max(Math.floor(audioLeft / perAccount), 0) : null;

    return '<p><strong>' + c.accounts + '</strong> accounts, using ' +
      esc(A.bytes(c.audio_bytes)) + ' of audio. That is about ' +
      esc(A.bytes(perAccount)) + ' each.</p>' +
      (fits === null
        ? '<p>Nobody has recorded anything yet, so there is no rate to project from.</p>'
        : '<p>What is left fits roughly <strong>' + fits +
          '</strong> more accounts before audio storage blocks.</p>') +
      '<p class="util">Database has ' + esc(A.bytes(Math.max(dbLeft, 0))) +
      ' free of ' + esc(A.bytes(A.FREE_TIER.databaseBytes)) +
      '. Measured, not modelled: every number here is what is actually stored.</p>';
  }

  async function load() {
    say(el('growth-error'), '');

    var gate = await db.rpc('get_age_check_funnel');
    el('age-gate').innerHTML = gate.error
      ? '<p>Could not read the age check funnel: ' + esc(gate.error.message) + '</p>'
      : ageGate((gate.data || [])[0]);

    var counts = await db.rpc('get_platform_counts');
    el('growth-room').innerHTML = counts.error
      ? '<p>Could not read the counts.</p>'
      : roomToGrow((counts.data || [])[0]);

    var out = await db.rpc('get_growth_links');

    if (out.error) {
      /* Most likely the migration is not applied yet, which is a true
         thing to say rather than a thing to hide behind a spinner. */
      say(el('growth-error'), 'Could not read the campaign links: ' + out.error.message);
      el('growth-links').innerHTML = '';
      return;
    }

    el('growth-links').innerHTML = rows(out.data || []);
  }

  function value(id) {
    var v = el(id).value.trim();
    return v === '' ? null : v;
  }

  el('new-link-form').addEventListener('submit', async function (e) {
    e.preventDefault();

    var btn = el('new-link-btn');
    say(el('new-link-error'), '');
    el('new-link-made').hidden = true;
    btn.disabled = true;

    var out = await db.rpc('create_growth_link', {
      p_label: value('link-label'),
      p_pillar: el('link-pillar').value,
      p_destination: value('link-destination'),
      p_channel: value('link-channel'),
      p_campaign: value('link-campaign'),
      p_creator: value('link-creator'),
      p_variant: value('link-variant'),
    });

    btn.disabled = false;

    if (out.error) {
      say(el('new-link-error'), out.error.message);
      return;
    }

    /* The token is the only thing worth reading back, and it is the one
       thing nobody can reconstruct from what they typed. */
    el('new-link-made').textContent = BASE + out.data;
    el('new-link-made').hidden = false;
    el('new-link-form').reset();
    el('link-destination').value = 'https://rost.fyi/';
    load();
  });

  A.register({ key: 'growth', load: load });
})(window.ADMIN);
