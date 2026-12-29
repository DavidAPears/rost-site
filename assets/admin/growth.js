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
