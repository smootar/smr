/**
 * Scenic Mountain Roofing — Color Studio
 * Swatch selection, live summary, and hand-off of choices into the estimate form.
 * Swatches are authored in the HTML so the page still reads correctly without JS.
 */
(function () {
  'use strict';

  var STORE_KEY = 'smr.colors.v1';

  function readStore() {
    try {
      return JSON.parse(window.localStorage.getItem(STORE_KEY)) || {};
    } catch (err) {
      return {};
    }
  }

  function writeStore(state) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (err) {
      /* Private mode or storage disabled — selection still works for this visit. */
    }
  }

  function init() {
    var studio = document.querySelector('.studio');
    if (!studio) return;

    var groups = Array.prototype.slice.call(studio.querySelectorAll('[data-group]'));
    if (!groups.length) return;

    var state = readStore();

    function summaryFor(key) {
      return studio.querySelector('[data-summary="' + key + '"]');
    }

    function hiddenFor(key) {
      return document.querySelector('#estimateForm [data-choice="' + key + '"]');
    }

    function paint(key, name, swatchStyle) {
      var summary = summaryFor(key);
      if (summary) {
        var value = summary.querySelector('.summary-value');
        var dot = summary.querySelector('.summary-dot');
        if (value) {
          value.textContent = name || 'Not selected';
          value.classList.toggle('is-empty', !name);
        }
        if (dot) {
          dot.style.background = name ? swatchStyle : '';
          if (!name) dot.removeAttribute('style');
        }
      }

      var hidden = hiddenFor(key);
      if (hidden) hidden.value = name || '';
    }

    groups.forEach(function (group) {
      var key = group.getAttribute('data-group');
      var swatches = Array.prototype.slice.call(group.querySelectorAll('.swatch'));

      function select(button, persist) {
        swatches.forEach(function (s) { s.setAttribute('aria-pressed', String(s === button)); });

        var name = button.getAttribute('data-name');
        var chip = button.querySelector('.swatch-chip');
        var style = chip ? window.getComputedStyle(chip).backgroundColor : '';

        paint(key, name, style);

        if (persist) {
          state[key] = name;
          writeStore(state);
        }
      }

      swatches.forEach(function (button) {
        button.addEventListener('click', function () { select(button, true); });
      });

      // Restore a prior selection
      if (state[key]) {
        var restored = swatches.filter(function (s) {
          return s.getAttribute('data-name') === state[key];
        })[0];
        if (restored) select(restored, false);
        else { delete state[key]; writeStore(state); }
      }
    });

    initPhotoPreview(studio);

    // "Send these colors with my request" — jump to the form
    var handoff = studio.querySelector('[data-studio-handoff]');
    if (handoff) {
      handoff.addEventListener('click', function () {
        var target = document.getElementById('estimate');
        if (!target) return;
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        // Scoped to `.field` on purpose: the form also carries this studio's three
        // hidden colour inputs, and focus has to land on First name.
        var firstField = document.querySelector('#estimateForm .field input, #estimateForm .field select');
        if (firstField) window.setTimeout(function () { firstField.focus(); }, reduce ? 0 : 600);
      });
    }
  }

  /**
   * Hover preview for photo swatches: a single fixed-position panel showing the
   * hovered shingle at 3x the chip's width. It lives on <body>, not inside the
   * chip, because .studio is `overflow: hidden` and would clip it; being fixed,
   * it also cannot widen the document.
   *
   * Two modes. Mouse: opens on hover, follows the chip while the page scrolls,
   * closes when the pointer leaves. Touch has no hover, so a tap both selects the
   * swatch (the click handler above) and opens the preview wider; any tap or a
   * scroll closes it. While open on touch the panel takes taps, so tapping the
   * photo closes it instead of selecting whatever swatch sits underneath.
   */
  function initPhotoPreview(studio) {
    var chips = studio.querySelectorAll('.swatch-chip--photo');
    if (!chips.length) return;

    var GAP = 12;     // space between chip and preview
    var EDGE = 16;    // keep this far from the viewport edges
    var SCALE = 3;

    var preview = document.createElement('div');
    preview.className = 'swatch-preview';
    preview.setAttribute('aria-hidden', 'true');
    var img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    var caption = document.createElement('span');
    caption.className = 'swatch-preview-name';
    preview.appendChild(img);
    preview.appendChild(caption);
    document.body.appendChild(preview);

    var current = null;
    var mode = 'mouse';

    function place() {
      if (!current) return;
      var r = current.getBoundingClientRect();
      var vw = document.documentElement.clientWidth;
      var vh = window.innerHeight;
      var width = mode === 'touch'
        ? Math.min(520, vw - EDGE * 2)
        : Math.min(r.width * SCALE, 520, vw - EDGE * 2);
      preview.style.width = width + 'px';

      var h = preview.offsetHeight;
      var headerH = parseFloat(getComputedStyle(document.documentElement)
        .getPropertyValue('--header-real')) || 0;

      var left = r.left + r.width / 2 - width / 2;
      left = Math.max(EDGE, Math.min(left, vw - EDGE - width));

      var top = r.top - GAP - h;                       // prefer above
      if (top < headerH + EDGE) top = r.bottom + GAP;  // else below
      top = Math.max(headerH + EDGE, Math.min(top, vh - EDGE - h));

      preview.style.left = left + 'px';
      preview.style.top = top + 'px';
    }

    function show(chip, how) {
      current = chip;
      mode = how || 'mouse';
      preview.classList.toggle('is-touch', mode === 'touch');
      var src = chip.querySelector('.swatch-photo');
      var button = chip.closest('.swatch');
      var label = button && button.querySelector('.swatch-name');
      if (src && img.getAttribute('src') !== src.getAttribute('src')) {
        img.src = src.getAttribute('src');
      }
      caption.textContent = label ? label.textContent : '';
      place();
      preview.classList.add('is-open');
    }

    function hide() {
      current = null;
      preview.classList.remove('is-open', 'is-touch');
    }

    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') show(chip);
      });
      // pointermove reopens it if the page scrolled the chip under a still mouse.
      chip.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'mouse' && current !== chip) show(chip);
      });
      chip.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'mouse') hide();
      });

      // Touch: the whole swatch is the target, label included. pointerup only
      // fires for a tap; a finger that starts a scroll gets pointercancel.
      var button = chip.closest('.swatch');
      if (button) {
        button.addEventListener('pointerup', function (e) {
          if (e.pointerType !== 'mouse') show(chip, 'touch');
        });
      }
    });

    // Touch dismissal: a tap on the open preview, or anywhere outside a photo
    // swatch, closes it. A tap on another swatch just retargets the preview.
    // Close on click, not pointerup: hiding at pointerup drops the panel's
    // pointer-events before the click is dispatched, and the click then lands
    // on (and selects) whichever swatch sits underneath.
    preview.addEventListener('click', function (e) {
      if (mode === 'touch') { e.preventDefault(); e.stopPropagation(); hide(); }
    });
    document.addEventListener('pointerdown', function (e) {
      if (mode !== 'touch' || !current) return;
      if (preview.contains(e.target)) return;
      var sw = e.target.closest && e.target.closest('.swatch');
      if (sw && sw.querySelector('.swatch-chip--photo')) return;
      hide();
    });

    // The panel is fixed, so it has to follow the chip when the page moves.
    // Re-place rather than hide: hiding on scroll closed it for good whenever a
    // wheel scroll carried a chip under the cursor.
    var queued = false;
    function follow() {
      if (!current || queued) return;
      queued = true;
      window.requestAnimationFrame(function () {
        queued = false;
        // Touch: a scroll means the user moved on. Mouse: keep following while
        // the pointer is still over the chip.
        if (mode === 'touch' || !current.matches(':hover')) { hide(); return; }
        place();
      });
    }
    img.addEventListener('load', place);
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('resize', follow);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
