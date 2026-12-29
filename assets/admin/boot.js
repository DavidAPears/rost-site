/* Signing in, and deciding what the page may show.
 *
 * Loaded last, because the last line of it runs. Every tab has registered
 * by the time refresh() asks them all to load.
 */
(function (A) {
  'use strict';
  var db = A.db, el = A.el, say = A.say, show = A.show;

  async function refresh() {
    var res = await db.auth.getSession();
    var session = res.data.session;
    if (!session) { el('head-user').hidden = true; show('signin'); return; }

    /* is_staff() is the same check every staff-only function in the
       database makes. The page asking is a convenience: the gate that
       matters is in the function, not here. */
    el('who-email').textContent = session.user.email;
    el('head-user').hidden = false;

    var staff = await db.rpc('is_staff');
    if (staff.error || staff.data !== true) {
      el('refresh-btn').hidden = true;
      show('denied');
      return;
    }
    el('refresh-btn').hidden = false;
    show('dash');
    A.loadAll();
  }

  el('signin-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = el('signin-btn');
    say(el('signin-error'), '');
    btn.disabled = true; btn.textContent = 'Signing in';
    var out = await db.auth.signInWithPassword({
      email: el('email').value.trim(), password: el('password').value,
    });
    btn.disabled = false; btn.textContent = 'Sign in';
    if (out.error) { say(el('signin-error'), 'That did not match an account.'); return; }
    el('password').value = '';
    refresh();
  });

  el('signout-btn').addEventListener('click', async function () {
    A.signOutAll();
    await db.auth.signOut(); refresh();
  });
  el('refresh-btn').addEventListener('click', function () { A.loadAll(); });

  refresh();
})(window.ADMIN);
