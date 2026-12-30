/* The Stats tab. Counts, never people.
 *
 * Every number here comes from a staff-gated function in the database and
 * not one of them returns who. Split out of admin/index.html; core.js says
 * why.
 */
(function (A) {
  'use strict';
  var db = A.db, el = A.el, say = A.say, esc = A.esc, ic = A.ic, bytes = A.bytes;

  /* ---------- tiles ---------- */
  /* Mark, figure, name, note, in that order, so the eye lands on the
     number. Every one carries a tooltip because several of these are
     not what their label suggests: "Spoke this week" counts people
     and "Recordings" counts recordings, which is the kind of thing
     that gets silently misread for a year. */
  function tile(o) {
    return '<div class="tile' + (o.warn ? ' warn' : '') + '">' +
      '<span class="top">' + ic(o.icon) +
        '<button type="button" class="tip" aria-expanded="false" aria-label="What ' +
        esc(o.name) + ' counts"><span aria-hidden="true">?</span>' +
        '<span class="tipbox" role="tooltip">' + o.tip + '</span></button></span>' +
      '<span class="v">' + o.value + '</span>' +
      '<span class="k">' + esc(o.name) + '</span>' +
      (o.note ? '<span class="n">' + o.note + '</span>' : '') +
      '</div>';
  }

  /* ---------- spark cards ---------- */
  /* One path for the line and one for the area under it. The stroke is
     non-scaling, so this is drawn once in a 300x72 box and stretched to
     whatever column it lands in without the line getting fatter. */
  function sparkline(values, id) {
    var W = 300, H = 72, pad = 5;
    var n = values.length;
    if (n < 2) return '<svg class="sparkline" viewBox="0 0 ' + W + ' ' + H +
      '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M0 ' + (H / 2) + ' L' + W + ' ' + (H / 2) + '" fill="none" ' +
      'stroke="var(--dim)" stroke-width="2"/></svg>';

    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values);
    var span = hi - lo || 1;
    var pts = values.map(function (v, i) {
      return [(i / (n - 1)) * W, H - pad - ((v - lo) / span) * (H - pad * 2)];
    });
    var line = pts.map(function (p, i) {
      return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }).join(' ');
    var last = pts[n - 1];

    return '<svg class="sparkline" viewBox="0 0 ' + W + ' ' + H + '" ' +
      'preserveAspectRatio="none" role="img" aria-label="' + n +
      ' days, ending at ' + values[n - 1] + '">' +
      '<defs><linearGradient id="' + id + '-fill" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#E6FF4D" stop-opacity="0.28"/>' +
        '<stop offset="100%" stop-color="#E6FF4D" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      '<path d="' + line + ' L' + W + ' ' + H + ' L0 ' + H + ' Z" ' +
        'fill="url(#' + id + '-fill)" stroke="none"/>' +
      '<path d="' + line + '" fill="none" stroke="#E6FF4D" stroke-width="2" ' +
        'stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" ' +
        'r="3.5" fill="#E6FF4D" stroke="var(--surface)" stroke-width="2"/>' +
    '</svg>';
  }

  /* Across the whole window, not against yesterday: a single quiet day
     is not a trend and a dashboard that shouts about one is noise. */
  function delta(values) {
    if (values.length < 2) return '';
    var first = values[0], last = values[values.length - 1];
    if (!first) return last ? '<span class="delta">new</span>'
                            : '<span class="delta flat">nothing yet</span>';
    var pct = Math.round(((last - first) / first) * 100);
    if (pct === 0) return '<span class="delta flat">level</span>';
    return '<span class="delta' + (pct < 0 ? ' down' : '') + '">' +
           (pct > 0 ? '+' : '') + pct + '%</span>';
  }

  function sparkCard(o) {
    var empty = !o.values || !o.values.some(function (v) { return v > 0; });
    return '<div class="sparktop">' +
        '<span class="sparklabel">' + ic(o.icon) + esc(o.label) +
          '<button type="button" class="tip" aria-expanded="false" aria-label="What ' +
          esc(o.label) + ' means"><span aria-hidden="true">?</span>' +
          '<span class="tipbox" role="tooltip">' + o.tip + '</span></button></span>' +
        '<span class="sparkval">' + o.value + '</span>' +
      '</div>' +
      '<div class="sparkbody">' + sparkline(o.values || [], o.id) +
        (empty ? '' : delta(o.values)) + '</div>' +
      '<p class="sparknote">' + o.note + '</p>';
  }

  function drawActive(rows, fallback) {
    var el2 = el('spark-active');
    var values = (rows || []).map(function (r) { return Number(r.people) || 0; });
    var latest = values.length ? values[values.length - 1] : (fallback || 0);
    var empty = !values.some(function (v) { return v > 0; });
    el2.setAttribute('data-empty', String(empty));
    el2.innerHTML = sparkCard({
      id:'active', icon:'pulse', label:'Active this week', value:latest,
      values:values,
      note: values.length
        ? 'People who recorded or messaged, over the last ' + values.length + ' days'
        : 'People who recorded or messaged in the last 7 days',
      tip:'<b>People</b>, not recordings. Somebody counts if they recorded or ' +
          'sent a message in the seven days ending on that day. The line is ' +
          'that same number asked once for every day of the last month, so ' +
          'the figure beside the label is the last point on it. Nothing here ' +
          'records a login, so a person who only listened is not counted.',
    });
  }

  /* No data, and none invented. A dashboard carrying a plausible
     fabricated number is worse than one carrying none, because the
     fabricated one gets quoted. */
  function drawRevenue() {
    var el2 = el('spark-revenue');
    el2.setAttribute('data-empty', 'true');
    el2.innerHTML = sparkCard({
      id:'revenue', icon:'trending-up', label:'Revenue', value:'Not yet',
      values:[], note:'Nothing is charged and nothing is taken. This is where it will live.',
      tip:'RÖST takes no money today. When Create has a paid marketplace this ' +
          'card fills in, and until then it holds its place rather than ' +
          'showing a zero that could be mistaken for a measurement.',
    });
  }

  function drawCounts(c) {
    el('tiles').innerHTML = [
      tile({ icon:'people', name:'Accounts', value:c.accounts,
             note:c.accounts_new_7d + ' in the last week',
             tip:'Every profile ever created, whether or not it has ever ' +
                 'recorded anything. Deleting an account removes it from here.' }),
      tile({ icon:'mic', name:'Recordings', value:c.recordings,
             note:c.recordings_7d + ' this week &middot; ' + bytes(c.audio_bytes),
             tip:'<b>Recordings</b>, not people, and <b>all time</b>, not this ' +
                 'week. That is the difference between this and the tile ' +
                 'before it. Every voice recording still on the platform, of ' +
                 'every kind.' }),
      tile({ icon:'share-social', name:'Shares', value:c.shares,
             note:c.shares_note,
             tip:'Times somebody pressed share in the app. What happened to ' +
                 'those links afterwards is the Shares section below.' }),
      tile({ icon:'chatbubbles', name:'Messages', value:c.messages,
             note:c.messages_7d + ' in the last week',
             tip:'Voice messages sent to a person and committed. A ' +
                 'recording abandoned before sending is not one.' }),
      tile({ icon:'planet', name:'Rooms', value:c.rooms,
             note:c.posts + ' posts on Discover',
             tip:'Communities that exist, however quiet. The note beside it is ' +
                 'published Discover posts, which is a different thing counted ' +
                 'here because both are about the public side of the app.' }),
      tile({ icon:'hourglass', name:'Waiting', value:c.waiting,
             note:'on the launch list',
             tip:'Email addresses given on rost.fyi to hear when London opens. ' +
                 'A count, never the addresses: this page has no way to read ' +
                 'them and no version of it that does.' }),
    ].join('');

    /* Open reports is not a quantity, it is something to do, so it sits
       on the tab you would do it from rather than in a row of volumes
       where its red fights six tiles that are only ever counting. It
       also takes the cubes to a round six, which fills the row instead
       of leaving one stranded underneath. */
    var badge = el('report-badge');
    badge.textContent = c.reports_open;
    badge.hidden = !c.reports_open;

    /* ---------- capacity ---------- */
    /* A vinyl record filling up, and a database filling up. Both are
       quotas, and a quota is a thing with a bottom and a top rather
       than a bar sitting on a line. */
    var AUDIO_MAX = A.FREE_TIER.audioBytes, DB_MAX = A.FREE_TIER.databaseBytes;
    el('capacity').innerHTML =
      vinyl(c.audio_bytes, AUDIO_MAX) + drum(c.database_bytes, DB_MAX);
  }

  /* Lime groove sweeping round a black record. The sweep is the
     fraction used, so a full gauge is a full revolution. */
  function vinyl(used, max) {
    var p = Math.max(0, Math.min(1, used / max));
    var r = 34, cx = 44, cy = 44, circ = 2 * Math.PI * r;
    return '<div class="gauge">' +
      '<svg viewBox="0 0 88 88" role="img" aria-label="Audio storage, ' +
        Math.round(p * 100) + ' per cent of the free tier">' +
        '<circle cx="44" cy="44" r="40" fill="#07100E"/>' +
        [30, 25, 20].map(function (g) {
          return '<circle cx="44" cy="44" r="' + g + '" fill="none" ' +
                 'stroke="rgba(247,247,241,0.10)" stroke-width="1"/>';
        }).join('') +
        '<circle cx="44" cy="44" r="11" fill="#E6FF4D" opacity="0.9"/>' +
        '<circle cx="44" cy="44" r="2.5" fill="#07100E"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" ' +
          'stroke="rgba(247,247,241,0.08)" stroke-width="5"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" ' +
          'stroke="#E6FF4D" stroke-width="5" stroke-linecap="round" ' +
          'stroke-dasharray="' + (p * circ).toFixed(2) + ' ' + circ.toFixed(2) + '" ' +
          'transform="rotate(-90 44 44)"/>' +
      '</svg>' +
      '<span class="readout"><em>Audio storage</em><b>' + bytes(used) + '</b>' +
        '<span>' + pctOf(p) + ' of 1 GB</span></span>' +
    '</div>';
  }

  /* Three stacked cylinders, filling from the bottom disc up. */
  function drum(used, max) {
    var p = Math.max(0, Math.min(1, used / max));
    var top = 10, bot = 78, fill = bot - (bot - top) * p;
    return '<div class="gauge">' +
      '<svg viewBox="0 0 88 88" role="img" aria-label="Database, ' +
        Math.round(p * 100) + ' per cent of the free tier">' +
        '<defs><clipPath id="drumclip">' +
          '<path d="M14 18 a30 8 0 0 1 60 0 v52 a30 8 0 0 1 -60 0 z"/>' +
        '</clipPath></defs>' +
        '<path d="M14 18 a30 8 0 0 1 60 0 v52 a30 8 0 0 1 -60 0 z" fill="#07100E"/>' +
        '<rect x="10" y="' + fill.toFixed(1) + '" width="68" height="88" ' +
          'fill="#E6FF4D" opacity="0.85" clip-path="url(#drumclip)"/>' +
        ['18', '44'].map(function (y) {
          return '<ellipse cx="44" cy="' + y + '" rx="30" ry="8" fill="none" ' +
                 'stroke="rgba(247,247,241,0.16)" stroke-width="1.5"/>';
        }).join('') +
        '<path d="M14 18 a30 8 0 0 1 60 0 v52 a30 8 0 0 1 -60 0 z" fill="none" ' +
          'stroke="rgba(247,247,241,0.22)" stroke-width="1.5"/>' +
        '<ellipse cx="44" cy="18" rx="30" ry="8" fill="none" ' +
          'stroke="rgba(247,247,241,0.3)" stroke-width="1.5"/>' +
      '</svg>' +
      '<span class="readout"><em>Database</em><b>' + bytes(used) + '</b>' +
        '<span>' + pctOf(p) + ' of 500 MB</span></span>' +
    '</div>';
  }

  /* Under a tenth of a per cent still reads as something rather than
     as zero, because "0% of 1 GB" looks like nothing is stored. */
  function pctOf(p) {
    if (p > 0 && p < 0.01) return '<0.1%';
    return (p < 0.1 ? (p * 100).toFixed(1) : String(Math.round(p * 100))) + '%';
  }

  /* ---------- the journey ---------- */
  /* Four paths off one gate, not one ladder. Somebody can message on
     Connect having never posted to Discover, and the old descending
     bar chart drew that as drop-off: Posted 0, Messaged 1, read top
     to bottom as if the second were a subset of the first. */
  var LANES = [
    { name:'Discover', icon:'musical-notes',
      steps:[['posted','Posted a note'], ['broadcast','Broadcast to followers']] },
    { name:'Rooms', icon:'planet',
      steps:[['room_joined','Joined one'], ['room_made','Started one']] },
    { name:'Connect', icon:'chatbubbles',
      steps:[['connect_on','Turned it on'], ['messaged','Messaged somebody']] },
    { name:'Create', icon:'disc',
      steps:[['commissioned','Commissioned'], ['delivered','Delivered']] },
  ];

  function drawJourney(rows) {
    var by = {};
    rows.forEach(function (r) { by[r.milestone] = r.people; });
    var base = by.onboarded || 0;

    el('journey').innerHTML =
      '<div class="gate">' + ic('people') +
        '<span><b>' + base + '</b>' +
        '<span>finished signing up. Everything below is a share of this</span>' +
        '</span></div>' +
      '<div class="lanes">' + LANES.map(function (lane) {
        return '<div class="lane"><h3>' + ic(lane.icon) + esc(lane.name) + '</h3>' +
          lane.steps.map(function (st) {
            var n = by[st[0]] || 0;
            var pct = base ? Math.round((n / base) * 100) : 0;
            return '<div class="wrap"><div class="step">' +
              '<span class="sname">' + esc(st[1]) + '</span>' +
              '<span class="snum">' + n +
                (base ? '<small>' + pct + '%</small>' : '') + '</span></div>' +
              '<div class="meter">' +
                (n ? '<i style="width:' + Math.max(pct, 2) + '%"></i>' : '') +
              '</div></div>';
          }).join('') +
        '</div>';
      }).join('') + '</div>';
  }

  /* ---------- shares ---------- */
  /* Trapezoids: each step is as wide as its own number at the top and
     as wide as the next one at the bottom, so the narrowing between
     two steps is drawn rather than left to be worked out. */
  function drawShares(f) {
    var sent = f.sent || 0;
    var rows = [
      ['Sent', sent, f.sent_7d + ' this week'],
      ['Opened', f.opened, weekly(f.opened_7d)],
      ['Played', f.played, weekly(f.played_7d)],
      ['Heard out', f.finished, ''],
      ['Wanted the app', f.wanted, ''],
    ];
    /* The ceiling is the biggest number present, not sends: a
       forwarded link is an open with no send behind it, so opens
       legitimately run ahead and a funnel scaled to sends alone would
       sit pinned at full width saying nothing. */
    var top = Math.max.apply(null, rows.map(function (r) { return r[1] || 0; }).concat([1]));
    function w(n) { return Math.max(3, ((n || 0) / top) * 100); }

    el('shares').innerHTML = rows.map(function (r, i) {
      var next = rows[i + 1];
      var a = w(r[1]), b = next ? w(next[1]) : w(r[1]) * 0.94;
      var t = i / (rows.length - 1);
      return '<div class="fstep">' +
        '<span class="flabel">' + esc(r[0]) + '</span>' +
        '<span class="fbody"><span class="shape" style="' +
          '--a:' + a.toFixed(1) + '%;--b:' + b.toFixed(1) + '%;' +
          '--from:' + mix(t) + ';--to:' + mix(t + 1 / (rows.length - 1)) + '"></span></span>' +
        '<span class="fval">' + (r[1] || 0) +
          '<small>' + against(r[1], sent, i) + (r[2] ? ' &middot; ' + r[2] : '') +
          '</small></span>' +
      '</div>';
    }).join('');

    function weekly(n) { return n ? n + ' this week' : ''; }
    function against(n, sent, i) {
      if (i === 0) return 'from the app';
      if (!sent) return 'no sends yet';
      return n > sent ? (n / sent).toFixed(1) + '× per share'
                      : Math.round((n / sent) * 100) + '% of sent';
    }
  }

  /* ---------- the age check ---------- */
  /* The same trapezoids as the shares funnel, because it is the same
     question asked of a different door. Three steps only: a person who
     was refused and a person who gave up are both lost, but they are
     lost for opposite reasons and get said in words underneath rather
     than drawn as a fourth bar that narrows for two causes at once. */
  function drawAgeCheck(f) {
    var begun = f.started || 0;

    /* Nothing has happened, so draw nothing. Every step floors at 3% so a
       collapse is still visible, which at zero means three slivers stacked
       in the middle of an empty panel: a shape that means nothing, drawn
       as though it meant something. A sentence is the honest version. */
    if (!begun) {
      el('agecheck').innerHTML = '';
      el('agecheck-note').classList.add('alone');
      say(el('agecheck-note'),
          'Nobody has reached the age check yet. This fills from the moment '
          + 'somebody is sent to go.cam.');
      return;
    }

    var rows = [
      ['Begun', begun, f.started_7d ? f.started_7d + ' this week' : ''],
      ['Answered', f.answered, ''],
      ['Passed', f.passed, f.passed_7d ? f.passed_7d + ' this week' : ''],
    ];
    var top = Math.max(begun, 1);
    function w(n) { return Math.max(3, ((n || 0) / top) * 100); }

    el('agecheck').innerHTML = rows.map(function (r, i) {
      var next = rows[i + 1];
      var a = w(r[1]), b = next ? w(next[1]) : w(r[1]) * 0.94;
      var t = i / (rows.length - 1);
      return '<div class="fstep">' +
        '<span class="flabel">' + esc(r[0]) + '</span>' +
        '<span class="fbody"><span class="shape" style="' +
          '--a:' + a.toFixed(1) + '%;--b:' + b.toFixed(1) + '%;' +
          '--from:' + mix(t) + ';--to:' + mix(t + 1 / (rows.length - 1)) + '"></span></span>' +
        '<span class="fval">' + (r[1] || 0) +
          '<small>' + against(r[1], i) + (r[2] ? ' &middot; ' + r[2] : '') +
          '</small></span>' +
      '</div>';
    }).join('');

    /* Why the ones that did not pass did not pass. Refused and abandoned
       are the two numbers worth acting on and they call for opposite
       actions, so neither is allowed to hide inside the other. */
    var lost = [];
    if (f.refused) lost.push(said(f.refused, 'refused'));
    if (f.inconclusive) lost.push(said(f.inconclusive, 'came back undecided'));
    if (f.abandoned) lost.push(said(f.abandoned, 'walked away without an answer'));

    /* Built as sentences and joined, not concatenated: when nothing has
       answered yet there is no timing sentence, and a string built by
       addition ends in a space nobody can see and everybody can select. */
    el('agecheck-note').classList.remove('alone');

    var said = [lost.length ? lost.join(', ') + '.' : 'Nobody lost yet.'];
    if (f.answered && f.avg_seconds) {
      said.push('The ones that answered took ' + f.avg_seconds + 's on average, '
                + f.max_seconds + 's at the worst.');
    }

    say(el('agecheck-note'), said.join(' '));

    function said(n, what) { return n + (n === 1 ? ' person ' : ' people ') + what; }
    function against(n, i) {
      return i === 0 ? 'sent to go.cam'
                     : Math.round(((n || 0) / begun) * 100) + '% of begun';
    }
  }

  /* Which challenge people chose, and how many of each got through.
     go.cam's own table, from our side of it. */
  var CHALLENGE = {
    none: 'Chose nothing',
    selfie: 'Selfie',
    scan_id: 'Scanned ID',
    credit_card: 'Credit card',
    passkey: 'Passkey',
    email: 'Email',
    nfc_id: 'NFC ID',
    unknown: 'A step we do not know',
  };

  function drawChallenges(rows) {
    if (!rows || !rows.length) { el('agecheck-challenges').innerHTML = ''; return; }
    var top = Math.max.apply(null, rows.map(function (r) { return r.selected; }).concat([1]));

    el('agecheck-challenges').innerHTML = rows.map(function (r) {
      var chose = (r.selected / top) * 100;
      /* The pass bar is measured against the same ceiling as the choice
         bar, not against its own row. Scaled per row, one person passing
         out of one would draw the same full width as forty out of forty. */
      var won = (r.succeeded / top) * 100;
      return '<div class="chal-row">' +
        '<span class="chal-name">' + esc(CHALLENGE[r.challenge] || r.challenge) + '</span>' +
        '<span class="chal-track">' +
          '<span class="chal-fill" style="width:' + Math.max(1.5, chose).toFixed(1) + '%"></span>' +
          (r.succeeded ? '<span class="chal-won" style="width:' + won.toFixed(1) + '%"></span>' : '') +
        '</span>' +
        '<span class="chal-num">' + r.selected +
          '<small>' + (r.succeeded ? r.succeeded + ' passed' : 'none passed') + '</small>' +
        '</span>' +
      '</div>';
    }).join('');
  }

  /* Lime at the mouth to mint at the spout, the same two colours the
     waveform uses for played audio. */
  function mix(t) {
    t = Math.max(0, Math.min(1, t));
    var a = [0xE6, 0xFF, 0x4D], b = [0x37, 0xDC, 0xCB];
    return 'rgb(' + a.map(function (v, i) {
      return Math.round(v + (b[i] - v) * t);
    }).join(',') + ')';
  }

  /* ---------- recording lengths ---------- */
  function drawLengths(rows) {
    var total = rows.reduce(function (a, r) { return a + r.recordings; }, 0);
    var top = Math.max.apply(null, rows.map(function (r) { return r.recordings; }).concat([1]));
    el('lengths').innerHTML = rows.map(function (r) {
      var over = r.lower_seconds >= 30;
      return '<div class="col' + (over ? ' over' : '') + '">' +
        '<span class="cval">' + r.recordings + '</span>' +
        '<span class="cbar" style="height:' +
          (r.recordings ? Math.max(3, (r.recordings / top) * 100) : 0.8).toFixed(1) +
          '%"></span></div>';
    }).join('');
    el('lengthlabels').innerHTML = rows.map(function (r) {
      return '<span class="clab">' + esc(r.bucket) +
        (total ? '<br>' + Math.round((r.recordings / total) * 100) + '%' : '') +
        '</span>';
    }).join('');
  }

  /* ---------- coming back ---------- */
  function drawCohorts(rows) {
    if (!rows.length) {
      el('cohorts').innerHTML = '<p style="color:var(--dim);margin:0">' +
        'Nobody has finished signing up yet, so there is no cohort to follow.</p>';
      return;
    }
    var newest = rows.reduce(function (a, r) {
      return !a || new Date(r.week_start) > new Date(a.week_start) ? r : a;
    }, null);
    el('cohorts').innerHTML = rows.map(function (r) {
      var pct = r.arrived ? Math.round((r.returned / r.arrived) * 100) : 0;
      var d = new Date(r.week_start);
      var partial = r === newest;
      return '<div class="ring' + (partial ? ' partial' : '') + '"' +
        (partial ? ' title="Still counting: this week\'s people have not had their eight days yet"' : '') +
        '><span class="dial" style="--p:' + pct + '"><b>' + pct + '%</b></span>' +
        '<span class="when">' +
          d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + '</span>' +
        '<span class="of">' + r.returned + ' of ' + r.arrived + '</span></div>';
    }).join('');
  }


  async function load() {
    say(el('dash-error'), '');
    var out = await Promise.all([
      db.rpc('get_funnel'),
      db.rpc('get_platform_counts'),
      db.rpc('get_recording_lengths'),
      db.rpc('get_weekly_cohorts'),
      db.rpc('get_waitlist_count'),
      db.rpc('get_share_funnel'),
      /* New, and the page has to work before the migration that adds it
         is applied. A missing function is an error on this one promise
         and nothing else, and the card falls back to the single number
         it has always had. */
      db.rpc('get_daily_active', { p_days: 30 }),
      /* Same tolerance as the line above, same reason: they arrive with a
         migration, and the page has to work on the days between. */
      db.rpc('get_age_check_funnel'),
      db.rpc('get_age_check_challenges'),
    ]);
    /* The activity series is allowed to be missing: it ships with a
       migration, and the dashboard should not shout about the gap
       between deploying this page and applying that. */
    var bad = out.filter(function (r, i) { return r.error && i !== 6 && i !== 7 && i !== 8; });
    if (bad.length) {
      say(el('dash-error'), 'Could not read some of the numbers: ' + bad[0].error.message);
    }

    /* One row each, or none at all if the caller is not staff. */
    var counts = (out[1].data || [])[0];
    var share = (out[5].data || [])[0];

    /* The tiles are drawn once, from three sources, rather than being
       appended to afterwards. Appending made the order depend on which
       request finished first, which is how "Waiting" and "Shares" ended
       up orphaned on a second row below everything else. */
    if (counts) {
      drawCounts(Object.assign({}, counts, {
        /* A count, never the addresses. This page has no way to read
           them and no version of it that does. */
        waiting: typeof out[4].data === 'number' ? out[4].data : 0,
        shares: share ? share.sent : 0,
        shares_note: share
          ? (share.sent ? share.sent_7d + ' in the last week' : 'none yet')
          : 'unavailable',
      }));
    }
    drawActive(out[6] && !out[6].error ? out[6].data : null,
               counts ? counts.active_7d : 0);
    drawRevenue();
    if (out[0].data) drawJourney(out[0].data);
    if (share) drawShares(share);
    var age = out[7] && !out[7].error ? (out[7].data || [])[0] : null;
    /* An empty panel under a heading reads as broken rather than as
       empty, so the absence gets a sentence of its own. */
    if (age) drawAgeCheck(age);
    drawChallenges(out[8] && !out[8].error ? out[8].data : null);
    if (!age) {
      el('agecheck').innerHTML = '';
      el('agecheck-note').classList.add('alone');
      say(el('agecheck-note'), 'Not counting yet. The migration that counts '
          + 'age checks has not been applied.');
    }
    if (out[3].data) drawCohorts(out[3].data);
    if (out[2].data) drawLengths(out[2].data);
  }

  A.register({ key: 'stats', load: load });
})(window.ADMIN);
