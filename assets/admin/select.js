/*!
 * A dropdown we actually draw.
 *
 * `appearance:none` styles the box a <select> sits in and nothing else. The
 * list it opens is drawn by the operating system: on macOS that is an
 * AppKit menu, which follows the system appearance and ignores the page,
 * so a light-mode Mac opens a grey sheet over a black admin panel however
 * much CSS is pointed at it. `color-scheme: dark` fixes that on Windows
 * and Linux and does nothing here.
 *
 * So the list is ours. The <select> stays in the DOM as the value, hidden
 * from sight and from screen readers, and this drives it: `growth.js` and
 * `reports.js` both read `.value` off the element and neither had to
 * change.
 *
 * Enhancement, not replacement. If this file fails to load the native
 * control is still there and still works, which is the only reason it is
 * safe to hide something somebody needs.
 */
(function () {
  var open = null;

  function build(select) {
    if (select.dataset.enhanced) return;
    select.dataset.enhanced = '1';

    var wrap = document.createElement('div');
    wrap.className = 'pick';

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'pick-button';
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    if (select.id) button.id = select.id + '-button';

    var list = document.createElement('div');
    list.className = 'pick-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    if (select.id) list.id = select.id + '-list';
    button.setAttribute('aria-controls', list.id || '');

    /* The label points at the select, so it has to keep pointing at
       something focusable. Clicking it should open this. */
    var label = select.id && document.querySelector('label[for="' + select.id + '"]');
    if (label) {
      /* stopPropagation, or the click carries on to the handler below,
         which sees a click outside .pick and shuts what we just opened. */
      label.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); button.focus(); toggle();
      });
      /* The select it named is hidden from the accessibility tree now, so
         the name has to be handed to the button or the field loses it. */
      if (!label.id) label.id = select.id + '-label';
      button.setAttribute('aria-labelledby', label.id + ' ' + button.id);
    }

    var options = [];
    Array.prototype.forEach.call(select.options, function (opt, i) {
      var row = document.createElement('div');
      row.className = 'pick-option';
      row.setAttribute('role', 'option');
      row.textContent = opt.textContent;
      row.dataset.value = opt.value;
      row.id = (list.id || 'pick') + '-' + i;
      /* A <label> wrapping the select labels this button now, a button
         being labelable and sitting first. Without this the label
         forwards the option's click straight back to the button and
         the list reopens the moment you pick something. */
      row.addEventListener('click', function (e) { e.preventDefault(); choose(i); });
      list.appendChild(row);
      options.push(row);
    });

    var active = Math.max(0, select.selectedIndex);

    function paint() {
      button.textContent = select.options[select.selectedIndex].textContent;
      options.forEach(function (row, i) {
        var on = i === select.selectedIndex;
        row.setAttribute('aria-selected', on ? 'true' : 'false');
        row.classList.toggle('on', on);
        row.classList.toggle('active', i === active);
      });
      button.setAttribute('aria-activedescendant', list.hidden ? '' : options[active].id);
    }

    function show(on) {
      if (on && open && open !== close) open();
      list.hidden = !on;
      button.setAttribute('aria-expanded', on ? 'true' : 'false');
      wrap.classList.toggle('open', on);
      open = on ? close : null;
      if (on) { active = select.selectedIndex; paint(); options[active].scrollIntoView({ block: 'nearest' }); }
      else paint();
    }
    function close() { show(false); }
    function toggle() { show(list.hidden); }

    function choose(i) {
      select.selectedIndex = i;
      active = i;
      /* The same event the native control fires, so anything listening for
         a change keeps hearing one. */
      select.dispatchEvent(new Event('change', { bubbles: true }));
      close();
      button.focus();
    }

    function move(by) {
      active = Math.min(options.length - 1, Math.max(0, active + by));
      paint();
      options[active].scrollIntoView({ block: 'nearest' });
    }

    button.addEventListener('click', toggle);
    button.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) show(true); else move(k === 'ArrowDown' ? 1 : -1);
      } else if (k === 'Home' || k === 'End') {
        if (list.hidden) return;
        e.preventDefault(); active = k === 'Home' ? 0 : options.length - 1; paint();
      } else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        if (list.hidden) show(true); else choose(active);
      } else if (k === 'Escape') {
        if (!list.hidden) { e.preventDefault(); close(); }
      } else if (k === 'Tab') {
        close();
      } else if (k.length === 1) {
        /* Type-ahead, because the native control has it and somebody who
           uses one expects it. */
        var want = k.toLowerCase();
        for (var n = 1; n <= options.length; n++) {
          var i = (active + n) % options.length;
          if (options[i].textContent.toLowerCase().indexOf(want) === 0) {
            active = i; paint();
            if (list.hidden) choose(i);
            break;
          }
        }
      }
    });

    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(button);
    wrap.appendChild(list);
    wrap.appendChild(select);

    /* Out of sight and out of the accessibility tree, but still in the
       form and still the thing that holds the value. */
    select.classList.add('pick-native');
    select.setAttribute('aria-hidden', 'true');
    select.tabIndex = -1;

    select.addEventListener('change', paint);
    paint();
  }

  function enhance(root) {
    (root || document).querySelectorAll('select:not([data-enhanced])').forEach(build);
  }

  document.addEventListener('click', function (e) {
    if (open && !e.target.closest('.pick')) open();
  });

  /* reports.js writes its rows into the page long after this runs, so
     watch for them rather than asking it to call us. */
  new MutationObserver(function () { enhance(); })
    .observe(document.documentElement, { childList: true, subtree: true });

  enhance();
  window.ROST_SELECT = { enhance: enhance };
})();
