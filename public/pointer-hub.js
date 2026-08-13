/* One pointer reading, and one crosshair, for the whole issue.

   Every chapter used to carry its own copy of this: its own [data-cursor] div in the
   markup, its own pointermove listener, its own hover-swell wiring, its own idea of how
   big the mark should be. Seven copies meant seven places to fix anything, and they had
   already drifted — the cover's mark lived inside the scaled sheet and so grew and shrank
   with the window, the spreads' sat in viewport pixels at a fixed size, and the colophon
   had no custom cursor at all. This module is the single description of the mark and the
   single source of pointer events; chapters subscribe rather than re-implement.

   WHY A HUB. A page has several things that want to follow the pointer — the mark, a
   spotlight, a loupe, a halftone mask, a portrait that turns toward it. Bound
   independently, each one costs its own listener and, worse, its own
   getBoundingClientRect, so a single mouse move forced several separate layouts before
   anything could be drawn. Here the position is read once, published once, and every
   subscriber reads the same numbers.

   TWO EVENT RATES, ON PURPOSE. pointermove is coalesced to roughly one delivery per
   rendered frame no matter how fast the mouse actually samples, so during a quick swipe
   it reports positions that are already stale by the time the frame paints — the mark
   steps instead of gliding. pointerrawupdate (Chromium) is not coalesced that way, so the
   last position written before a frame rasterises is fresher and the mark tracks closer
   to the real pointer. It carries ONLY the position: the subscriber callbacks, which
   re-arm timers and write opacities, stay on pointermove where once per frame is already
   correct and where running them 10-15x more often would put work straight back onto the
   input path this exists to keep clear. Listening for an event a browser never fires is a
   harmless no-op, so Firefox and Safari simply fall back to pointermove with no branch.

   Note what this does NOT fix: a mark drawn by the page can never be more current than
   the frame it is painted in, while the real OS pointer is composited independently of
   the page. Some separation during fast movement is inherent to hiding the system cursor
   and drawing your own. This narrows the gap; it cannot close it. */
(function () {
  'use strict';

  /* ---- the one place the mark is described -------------------------------------- */
  var SIZE = 30;         // resting diameter, px
  var HOVER_SIZE = 52;   // diameter while over something interactive
  var INK = 'rgba(109,18,32,0.75)';
  var EASE = 'opacity .2s ease, width .2s ease, height .2s ease, margin .2s ease';
  // above every chapter's own layers (the spreads' loupe sat at 12-13)
  var Z = 2147483000;

  /* ---- and the light that travels with it ---------------------------------------
     The crosshair never travelled alone: the spreads surrounded it with a soft
     spotlight, a halftone loupe, and two blended grain layers. Those lived in each
     chapter's own markup and rAF loop — five copies, and the colophon had none at all,
     which is why its cursor read as a different cursor even once the mark itself
     matched. All of it is built here now, from these numbers, for every page. */
  var LOUPE = 68;        // lens diameter, px
  var SPOT = 1000;       // spotlight diameter, px
  var HALFTONE = 0.4;    // grain opacity while the pointer is live
  var IDLE_MS = 2600;    // how long the pointer must rest before the light settles
  var MASK_STEP = 6;     // px the pointer must travel before the diffuse layers redraw

  /* What counts as interactive, across every chapter. Matched with closest() against a
     delegated listener rather than bound per element, so content that appears later —
     Selected Work and Field Notes both swap their whole spread between views — is covered
     without re-wiring anything. */
  var HOVER_SELECTOR = [
    'a', 'button', 'input', 'textarea', 'select', '[role="link"]', '[tabindex]',
    '[data-chap]', '[data-next]', '[data-box]', '[data-head]', '[data-kicker]',
    '[data-badge-round]', '[data-badge-burst]', '[data-ticket]', '[data-mark]',
    '[data-cert]', '[data-award]', '[data-card]', '[data-chip]', '[data-row]',
    '[data-drawer]', '[data-stamp]', '[data-line]', '[data-field]', '[data-post]',
    '[data-quote]', '[data-slip]', '[data-hobby]', '[data-seal]', '[data-burst]',
    '[data-plates]', 'image-slot'
  ].join(',');

  function layer(doc, attr, css) {
    var d = doc.createElement('div');
    d.setAttribute(attr, '');
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = css;
    return d;
  }

  /* The four light layers, in the order they stack. Written out rather than cloned from
     a chapter's markup so there is exactly one description of them. */
  function buildRig(doc) {
    var filings = layer(doc, 'data-filings',
      'position:fixed;inset:0;pointer-events:none;z-index:' + (Z - 3) + ';opacity:0;' +
      'mix-blend-mode:multiply;transition:opacity .5s ease;background-image:' +
      'repeating-linear-gradient(0deg, rgba(74,36,12,0.20) 0 0.6px, rgba(0,0,0,0) 0.6px 5px),' +
      'repeating-linear-gradient(58deg, rgba(74,36,12,0.10) 0 0.5px, rgba(0,0,0,0) 0.5px 11px),' +
      'repeating-linear-gradient(90deg, rgba(74,36,12,0.05) 0 1px, rgba(0,0,0,0) 1px 96px);');

    var hot = layer(doc, 'data-hot',
      'position:fixed;inset:0;pointer-events:none;z-index:' + (Z - 3) + ';opacity:0;' +
      'mix-blend-mode:multiply;transition:opacity .35s ease;background-image:' +
      'repeating-linear-gradient(0deg, rgba(109,18,32,0.30) 0 0.7px, rgba(0,0,0,0) 0.7px 5px),' +
      'repeating-linear-gradient(58deg, rgba(109,18,32,0.16) 0 0.6px, rgba(0,0,0,0) 0.6px 11px);');

    var spotlight = layer(doc, 'data-spotlight',
      'position:fixed;left:0;top:0;width:' + SPOT + 'px;height:' + SPOT + 'px;' +
      'margin:' + (-SPOT / 2) + 'px 0 0 ' + (-SPOT / 2) + 'px;pointer-events:none;' +
      'z-index:' + (Z - 2) + ';opacity:0;mix-blend-mode:soft-light;will-change:transform;' +
      /* the glow is updated in steps rather than every frame (see the loop below), so it
         is eased between them — short enough to still feel attached to the pointer, long
         enough that the stepping never shows */
      'transition:opacity .45s ease, transform .1s linear;background:radial-gradient(circle,' +
      'rgba(255,248,226,0.95) 0%, rgba(255,244,214,0.5) 32%,' +
      'rgba(255,240,205,0.16) 58%, rgba(255,240,205,0) 74%);');

    var loupe = layer(doc, 'data-loupe',
      'position:fixed;left:0;top:0;width:' + LOUPE + 'px;height:' + LOUPE + 'px;' +
      'margin:' + (-LOUPE / 2) + 'px 0 0 ' + (-LOUPE / 2) + 'px;border-radius:50%;' +
      'pointer-events:none;z-index:' + (Z - 1) + ';opacity:0;overflow:hidden;' +
      'will-change:transform;transition:opacity .3s ease;box-shadow:' +
      '0 0 0 1px rgba(40,26,18,0.55), 0 0 0 3px rgba(229,210,178,0.65),' +
      '0 0 0 4px rgba(40,26,18,0.4), 0 8px 18px rgba(60,34,14,0.22);');
    var rosette = doc.createElement('span');
    rosette.style.cssText = 'position:absolute;inset:-40%;mix-blend-mode:multiply;' +
      'background-size:6px 6px,6px 6px,6px 6px,6px 6px;' +
      'background-position:0 0,2px 3px,4px 1px,3px 5px;background-image:' +
      'radial-gradient(rgba(0,160,190,0.22) 1.2px, rgba(0,0,0,0) 1.7px),' +
      'radial-gradient(rgba(214,0,110,0.2) 1.2px, rgba(0,0,0,0) 1.7px),' +
      'radial-gradient(rgba(250,200,0,0.18) 1.2px, rgba(0,0,0,0) 1.7px),' +
      'radial-gradient(rgba(20,14,10,0.18) 1px, rgba(0,0,0,0) 1.5px);';
    var glint = doc.createElement('span');
    glint.style.cssText = 'position:absolute;inset:0;background:radial-gradient(' +
      'circle at 34% 28%, rgba(255,255,255,0.22), rgba(255,255,255,0) 46%);';
    loupe.appendChild(rosette);
    loupe.appendChild(glint);

    return { filings: filings, hot: hot, spotlight: spotlight, loupe: loupe };
  }

  function build(doc) {
    var el = doc.createElement('div');
    el.setAttribute('data-cursor', '');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText =
      'position:fixed;left:0;top:0;width:' + SIZE + 'px;height:' + SIZE + 'px;' +
      'margin:' + (-SIZE / 2) + 'px 0 0 ' + (-SIZE / 2) + 'px;' +
      'border:1px solid ' + INK + ';border-radius:50%;opacity:0;' +
      'z-index:' + Z + ';pointer-events:none;will-change:transform;transition:' + EASE + ';';
    var v = doc.createElement('span');
    v.style.cssText = 'position:absolute;left:50%;top:30%;width:1px;height:40%;background:' + INK + ';';
    var h = doc.createElement('span');
    h.style.cssText = 'position:absolute;top:50%;left:30%;height:1px;width:40%;background:' + INK + ';';
    el.appendChild(v);
    el.appendChild(h);
    return el;
  }

  function init(opts) {
    opts = opts || {};
    var doc = opts.document || document;
    var win = doc.defaultView || window;
    var root = opts.root || doc;

    var moves = [];
    var leaves = [];
    var ptr = { x: win.innerWidth / 2, y: win.innerHeight / 2 };

    var api = {
      ptr: ptr,
      fine: false,
      onMove: function (fn) { moves.push(fn); return api; },
      onLeave: function (fn) { leaves.push(fn); return api; },
      destroy: function () {}
    };

    var fine = win.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var reduced = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    api.fine = fine;

    /* A touch or coarse pointer keeps the real system cursor and gets no mark. Any
       crosshair still authored into a chapter's markup is removed rather than left
       floating at 0,0. */
    if (!fine || opts.enabled === false) {
      var stale = root.querySelectorAll('[data-cursor]');
      for (var s = 0; s < stale.length; s++) {
        if (stale[s].parentNode) stale[s].parentNode.removeChild(stale[s]);
      }
      return api;
    }

    // exactly one mark per document: drop any authored into the markup and build ours,
    // so every chapter gets the identical element whatever its HTML still says
    var authored = root.querySelectorAll('[data-cursor]');
    for (var a = 0; a < authored.length; a++) {
      if (authored[a].parentNode) authored[a].parentNode.removeChild(authored[a]);
    }
    var el = build(doc);
    doc.body.appendChild(el);
    /* Hiding the system cursor on <html> alone does NOT hide it: `cursor` inherits, but
       any element that sets its own wins. Links and buttons resolve to `pointer`, form
       fields to `text`, and several chapters set `cursor: pointer` inline on their rows —
       so the real arrow reappeared over exactly the things a reader aims at, riding
       alongside the crosshair. A rule with !important is the only thing that beats an
       inline style, so the hiding is done in a stylesheet rather than element-by-element. */
    var hide = doc.createElement('style');
    hide.setAttribute('data-pointer-hub', '');
    hide.textContent = '*, *::before, *::after { cursor: none !important; }';
    (doc.head || doc.documentElement).appendChild(hide);

    /* Any rig a chapter still has in its own markup is removed: the hub's is the only
       one, so a page cannot end up with two spotlights stacked at different opacities. */
    var stale2 = root.querySelectorAll('[data-spotlight],[data-loupe],[data-filings],[data-hot]');
    for (var q = 0; q < stale2.length; q++) {
      if (stale2[q].parentNode) stale2[q].parentNode.removeChild(stale2[q]);
    }

    var rig = null;
    var raf = 0;
    var idleT = 0;
    if (!reduced && opts.light !== false) {
      rig = buildRig(doc);
      doc.body.appendChild(rig.filings);
      doc.body.appendChild(rig.hot);
      doc.body.appendChild(rig.spotlight);
      doc.body.appendChild(rig.loupe);
    }

    /* The lens is part of the mark, not part of the light. It used to be lerped along
       with the spotlight, so it swam behind the crosshair instead of sitting in it —
       two things at the pointer, never quite in the same place. Both are written here,
       from the same reading, in the same event: they cannot come apart. Both are plain
       composited transforms, so writing them per event costs no layout and no repaint. */
    function place(x, y) {
      ptr.x = x;
      ptr.y = y;
      var t = 'translate3d(' + x + 'px, ' + y + 'px, 0)';
      el.style.transform = t;
      if (rig) rig.loupe.style.transform = t;
    }

    var lightX = -1e9, lightY = -1e9;
    var live = false;

    function raise() {
      if (!rig) return;
      if (!live) {
        live = true;
        rig.spotlight.style.opacity = '0.8';
        rig.filings.style.opacity = String(HALFTONE);
        rig.hot.style.opacity = String(hovered ? 1 : 0.75);
        rig.loupe.style.opacity = '0.55';
      }
      clearTimeout(idleT);
      idleT = setTimeout(settle, IDLE_MS);
    }
    function settle() {
      if (!rig) return;
      live = false;
      rig.loupe.style.opacity = '0';
      rig.filings.style.opacity = String(HALFTONE * 0.35);
      rig.hot.style.opacity = '0';
      rig.spotlight.style.opacity = '0.45';
    }

    /* Everything the reader actually watches — the crosshair and its lens — is written in
       place(), on the input event. This loop only carries the diffuse layers, and it is
       deliberately the slow half.

       Those layers are the expensive ones: the spotlight is a 1000px soft-light layer and
       the two grain sheets are viewport-sized multiply layers. A blended layer cannot be
       moved on the compositor alone — the browser has to re-blend it against everything
       beneath — so touching any of them every frame means a full-viewport recomposite
       sixty times a second, competing with the very frames the crosshair needs. Gated on
       the pointer having actually travelled MASK_STEP, that collapses to a handful of
       updates per gesture. None of it is visible: a 6px step in a 1000px glow, or in a
       gradient mask whose softest edge is far wider than that, cannot be seen. */
    function frame() {
      if (Math.abs(ptr.x - lightX) > MASK_STEP || Math.abs(ptr.y - lightY) > MASK_STEP) {
        lightX = ptr.x; lightY = ptr.y;
        rig.spotlight.style.transform = 'translate3d(' + lightX + 'px, ' + lightY + 'px, 0)';
        var m = 'radial-gradient(circle 400px at ' + lightX + 'px ' + lightY +
          'px, rgba(0,0,0,0) 0%, #000 62%, #000 100%)';
        rig.filings.style.maskImage = m;
        rig.filings.style.webkitMaskImage = m;
        var hm = 'radial-gradient(circle 130px at ' + lightX + 'px ' + lightY +
          'px, #000 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0) 100%)';
        rig.hot.style.maskImage = hm;
        rig.hot.style.webkitMaskImage = hm;
        rig.filings.style.backgroundPosition =
          (-lightX * 0.05) + 'px ' + (-lightY * 0.05) + 'px, ' +
          (lightX * 0.09) + 'px ' + (lightY * 0.09) + 'px, ' + (-lightX * 0.03) + 'px 0px';
        rig.hot.style.backgroundPosition = (lightX * 0.03) + 'px ' + (lightY * 0.03) + 'px';
      }
      raf = win.requestAnimationFrame(frame);
    }
    if (rig) raf = win.requestAnimationFrame(frame);

    function onMove(e) {
      place(e.clientX, e.clientY);
      if (el.style.opacity !== '1') el.style.opacity = '1';
      raise();
      for (var i = 0; i < moves.length; i++) moves[i](ptr);
    }

    // position only — see the note at the top of this file
    function onRaw(e) { place(e.clientX, e.clientY); }

    function onGone() {
      el.style.opacity = '0';
      if (rig) { clearTimeout(idleT); settle(); }
      for (var i = 0; i < leaves.length; i++) leaves[i]();
    }

    /* Hover swell. Tracked as the element currently under the pointer rather than a
       boolean, so moving between two nested targets does not shrink the mark on the way
       through. Skipped entirely under reduced-motion, where the size transition is the
       animation. */
    var hovered = null;
    function swell(on) {
      var d = on ? HOVER_SIZE : SIZE;
      el.style.width = d + 'px';
      el.style.height = d + 'px';
      el.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px';
      // the warm layer leans in over something interactive, as it did on the spreads
      if (rig && live) rig.hot.style.opacity = on ? '1' : '0.75';
    }
    function onOver(e) {
      if (reduced) return;
      var t = e.target && e.target.closest ? e.target.closest(HOVER_SELECTOR) : null;
      if (t && t !== hovered) { hovered = t; swell(true); }
    }
    function onOut(e) {
      if (reduced || !hovered) return;
      var to = e.relatedTarget;
      /* pointerout also fires walking between children of the same target — these
         elements are all wrappers around spans — so the question is never "did we leave
         some element" but "is the pointer still inside the one we swelled for". */
      if (to && hovered.contains(to)) return;
      /* Stepping straight from one target onto another: adopt it here rather than
         shrinking and letting the pointerover swell again, which would dip the mark
         mid-transition. */
      var next = to && to.closest ? to.closest(HOVER_SELECTOR) : null;
      if (next) { hovered = next; return; }
      hovered = null;
      swell(false);
    }

    win.addEventListener('pointermove', onMove, { passive: true });
    win.addEventListener('pointerrawupdate', onRaw, { passive: true });
    win.addEventListener('blur', onGone);
    doc.addEventListener('pointerover', onOver, { passive: true });
    doc.addEventListener('pointerout', onOut, { passive: true });
    doc.documentElement.addEventListener('pointerleave', onGone);

    api.destroy = function () {
      win.removeEventListener('pointermove', onMove);
      win.removeEventListener('pointerrawupdate', onRaw);
      win.removeEventListener('blur', onGone);
      doc.removeEventListener('pointerover', onOver);
      doc.removeEventListener('pointerout', onOut);
      doc.documentElement.removeEventListener('pointerleave', onGone);
      // the rig hid the system cursor; leaving without restoring it looks like a freeze
      if (hide.parentNode) hide.parentNode.removeChild(hide);
      doc.documentElement.style.cursor = '';
      if (el.parentNode) el.parentNode.removeChild(el);
      if (raf) win.cancelAnimationFrame(raf);
      clearTimeout(idleT);
      if (rig) {
        for (var k in rig) {
          if (rig[k] && rig[k].parentNode) rig[k].parentNode.removeChild(rig[k]);
        }
      }
      moves.length = 0;
      leaves.length = 0;
    };

    return api;
  }

  window.PointerHub = { init: init, SIZE: SIZE, HOVER_SIZE: HOVER_SIZE, HOVER_SELECTOR: HOVER_SELECTOR };
})();
