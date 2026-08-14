/* Chapter turning.

   The whole issue turns inside ONE document. A chapter the reader is heading for is
   rendered offscreen first, the leaf turns onto blank paper, and the rendered chapter
   is then promoted into view and set block by block — the same sequence, in the same
   document, as the sub-page turn inside Field Notes. The browser never navigates, so
   there is no tear-down, no blink, and no second beat. */
(function () {
  var DUR = 1180;
  var EASE = 'cubic-bezier(0.62, 0.02, 0.24, 1)';

  /* Spread geometry, in one place because a turn has to be staged at exactly the
     dimensions of the sheet it lifts off — if these drift apart the paper visibly
     changes size the instant the overlay goes up.

     A spread is two printed pages with a blank paper margin outside each. The margin is
     what brings the sheet to the same proportion as the cover (1.78:1), so both meet the
     window the same way; the printed measure is unchanged at 2 x PAGE_W. */
  var PAGE_W = 850, PAGE_H = 1010, EDGE = 48;
  var SHEET_W = EDGE * 2 + PAGE_W * 2; // 1796
  var COVER_W = 1672, COVER_H = 941;

  // where a page sits on the staged sheet: 0 is the left page, 1 the right
  function pageX(i) { return EDGE + i * PAGE_W; }

  // the blank paper either side of the printed pages, drawn onto a staged sheet
  function edges(parent, doc) {
    var side = function (x, deg) {
      el('position:absolute;top:0;left:' + x + 'px;width:' + EDGE + 'px;height:' + PAGE_H +
         'px;background:#e5d2b2;background-image:linear-gradient(' + deg +
         'deg, rgba(70,44,20,0.2), rgba(0,0,0,0) 60%);', parent, doc);
    };
    side(0, 90);
    side(EDGE + PAGE_W * 2, 270);
  }
  /* The issue owns one document: the highest ancestor that is also part of this issue.
     (window.top may be the host application and out of reach — never assume it.) */
  function issueRoot() {
    var w = window;
    try {
      while (w.parent && w.parent !== w && w.parent.PageTurn && w.parent.PageTurn.__issue) w = w.parent;
    } catch (e) {}
    return w;
  }
  var TOP = issueRoot();
  var isTop = (window === TOP);
  var cache = {};

  /* A turn is staged at exactly the fit of the sheet it lifts off — including any
     stretch the sheet is carrying — otherwise the paper visibly changes size the moment
     the overlay goes up. SheetFit is read off TOP so it measures the window the turn is
     actually happening in. The fallback is the old undistorted fit, for the case where
     the module never loaded. */
  function fitOf(W, H) {
    var SF = TOP.SheetFit || window.SheetFit;
    if (SF) return SF.scale(W, H);
    return 'scale(' + Math.min(TOP.innerWidth / W, TOP.innerHeight / H) + ')';
  }

  function el(css, parent, doc) {
    var d = (doc || document).createElement('div');
    d.style.cssText = css;
    if (parent) parent.appendChild(d);
    return d;
  }

  function dress(node) {
    node.style.width = PAGE_W + 'px';
    node.style.height = PAGE_H + 'px';
    node.style.flex = 'none';
    return node;
  }

  // strip everything that carries content: only decorative paper layers survive
  function bare(node) {
    Array.prototype.slice.call(node.children).forEach(function (c) {
      if (c.getAttribute('aria-hidden') !== 'true' || (c.textContent || '').trim() !== '') c.remove();
    });
    return node;
  }

  /* Render a chapter offscreen in the top document and resolve once its spread has
     inked. Started on hover, so by click time it is usually already standing by. */
  function preload(href) {
    if (cache[href]) return cache[href];
    var p = new Promise(function (resolve) {
      var f = TOP.document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true');
      f.setAttribute('tabindex', '-1');
      f.setAttribute('data-chapter', href);
      f.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;border:0;opacity:0;pointer-events:none;z-index:1;';
      f.src = href;
      var settled = false;
      var give = function (doc) { if (!settled) { settled = true; resolve({ frame: f, doc: doc }); } };
      var poll = function (tries) {
        var doc = null;
        try { doc = f.contentDocument; } catch (e) {}
        if (doc) {
          // a chapter is two inked pages; the cover is a single inked sheet
          var pages = doc.querySelectorAll('[data-spread] [data-page]');
          if (pages.length >= 2 && (pages[0].textContent || '').trim().length > 20) return give(doc);
          var sheet = doc.querySelector('[data-stage]');
          if (sheet && (sheet.textContent || '').trim().length > 20) return give(doc);
        }
        if (tries > 45) return give(doc);
        setTimeout(function () { poll(tries + 1); }, 40);
      };
      f.addEventListener('load', function () { poll(0); });
      TOP.document.body.appendChild(f);
      setTimeout(function () { poll(0); }, 120);
    });
    cache[href] = p;
    return p;
  }

  // an idle hover should not leave a chapter running offscreen
  function discard(href) {
    var p = cache[href];
    if (!p) return;
    delete cache[href];
    p.then(function (r) {
      if (r && r.frame && r.frame.parentNode && !r.frame._live) r.frame.parentNode.removeChild(r.frame);
    });
  }

  /* The landed spread sets itself: block by block, in reading order, ink rising
     into focus. Same thresholds and timings as the sub-page turn. */
  function setBlocks(doc) {
    var spread = doc.querySelector('[data-spread]');
    if (!spread) return;
    if (doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var blocks = [];
    spread.querySelectorAll('[data-page]').forEach(function (page) {
      Array.prototype.slice.call(page.children).forEach(function (c) {
        if (c.getAttribute('aria-hidden') === 'true') return;
        if (!(c.textContent || '').trim() && !c.querySelector('img, svg, image-slot')) return;
        var kids = Array.prototype.slice.call(c.children).filter(function (k) {
          return k.getAttribute('aria-hidden') !== 'true';
        });
        if (kids.length > 1 && (c.textContent || '').trim().length > 40) {
          kids.forEach(function (k) { blocks.push(k); });
        } else {
          blocks.push(c);
        }
      });
    });

    /* The inline zero is what holds each block down until its animation takes over, so
       it must NOT be handed back before then. Clearing it first made every block briefly
       fully opaque again — a whole page of ink for one frame — and only the next frame
       did the animation's backwards fill pull it to zero. Hold the zero, let the
       animation own the block while it runs, and give the inline style back only once it
       has finished on its own terms. */
    blocks.forEach(function (b) { b.style.opacity = '0'; });
    blocks.forEach(function (b, i) {
      /* End on what the block ALREADY says, not on absolutes. A filling animation
         outranks the inline style for as long as it exists, so a keyframe of
         transform:none does not merely animate to the untransformed state — it holds the
         block there permanently, discarding whatever the page authored. Selected Work
         sets its masthead to scaleX(0.78) to fit 'SELECTED WORK' into the column
         (work.html:87); flattened to 1.0 it is 864px of text in a 710px page and the K is
         clipped off. filter:blur(0) does the same to the og-ink breathing. */
      var base = b.style.transform || '';
      var a = b.animate([
        { opacity: 0, transform: ('translateY(15px) ' + base).trim(), filter: 'blur(5px)' },
        { opacity: 1, transform: base || 'none', filter: 'blur(0)' }
      ], { duration: 620, delay: 60 + i * 52, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'both' });
      /* Then get out of the way entirely. Because the last keyframe is the authored
         value, cancelling changes nothing on screen — but it hands transform and filter
         back to the stylesheet, so CSS animations the block owns (og-ink) resume instead
         of being pinned at the end state for the life of the page. */
      var clear = function () { b.style.opacity = ''; a.cancel(); };
      if (a.finished && a.finished.then) a.finished.then(clear, clear);
      else a.onfinish = clear;
    });
  }

  /* Turn from the spread currently on screen (which may live in a promoted frame)
     onto the chapter at href. Runs entirely in the top document. */
  function navigate(fromDoc, href, backwards) {
    // the turn must be run by the document that survives it, never by a frame
    // that is about to be retired
    if (window !== TOP && TOP.PageTurn) return TOP.PageTurn.navigate(fromDoc, href, backwards);
    if (TOP._turning && Date.now() - TOP._turning < 5000) return;
    clearStage();
    TOP._turning = Date.now();
    var spread = fromDoc.querySelector('[data-spread]');
    var pages = spread && spread.querySelectorAll('[data-page]');
    if (!pages || pages.length < 2 || !window.Element.prototype.animate) { TOP.location.href = href; return; }
    var D = TOP.document;
    var win = TOP;
    var scale = fitOf(SHEET_W, PAGE_H);
    var fwd = !backwards;
    var ready = preload(href);

    // cover the screen with the CURRENT spread before the stage is assembled
    var ov = el('position:fixed;inset:0;z-index:60;pointer-events:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 100% at 50% 0%, #241a13, #100c09 70%);perspective:2400px;perspective-origin:50% 46%;', null, D);
    var cover = el('position:relative;width:' + SHEET_W + 'px;height:' + PAGE_H + 'px;flex:none;transform:' + scale + ';box-shadow:0 42px 60px rgba(0,0,0,0.6);background:#0f0b08;', ov, D);
    edges(cover, D);
    var clone = function (p) { return dress(D.importNode(p, true)); };
    [pages[0], pages[1]].forEach(function (p, i) {
      var slot = el('position:absolute;top:0;left:' + pageX(i) + 'px;width:' + PAGE_W + 'px;height:' + PAGE_H + 'px;overflow:hidden;', cover, D);
      slot.appendChild(clone(p));
    });
    D.body.appendChild(ov);
    armGuard(ov, href);

    var stage = el('position:relative;width:' + SHEET_W + 'px;height:' + PAGE_H + 'px;flex:none;transform:' + scale + ';transform-style:preserve-3d;', ov, D);
    el('position:absolute;left:0;top:0;width:' + SHEET_W + 'px;height:' + PAGE_H + 'px;box-shadow:0 42px 60px rgba(0,0,0,0.6);background:#0f0b08;', stage, D);
    edges(stage, D);

    var oldL = clone(pages[0]);
    var oldR = clone(pages[1]);

    // the stationary half holds the old chapter until the leaf covers it; everything
    // belonging to the page being turned to is blank paper
    var stayBase = el('position:absolute;top:0;left:' + pageX(fwd ? 0 : 1) + 'px;width:' + PAGE_W + 'px;height:' + PAGE_H + 'px;overflow:hidden;', stage, D);
    stayBase.appendChild(bare(clone(pages[fwd ? 0 : 1])));
    var stay = el('position:absolute;top:0;left:' + pageX(fwd ? 0 : 1) + 'px;width:' + PAGE_W + 'px;height:' + PAGE_H + 'px;overflow:hidden;', stage, D);
    stay.appendChild(fwd ? oldL : oldR);
    stay.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.72 }, { opacity: 0 }],
      { duration: DUR, easing: 'linear', fill: 'forwards' });

    var under = el('position:absolute;top:0;left:' + pageX(fwd ? 1 : 0) + 'px;width:' + PAGE_W + 'px;height:' + PAGE_H + 'px;overflow:hidden;', stage, D);
    under.appendChild(bare(clone(pages[fwd ? 1 : 0])));
    var cast = el('position:absolute;inset:0;pointer-events:none;background:linear-gradient(' + (fwd ? '90deg' : '270deg') + ', rgba(18,11,5,0.7), rgba(18,11,5,0.12) 62%, rgba(18,11,5,0) 100%);', under, D);

    var leaf = el('position:absolute;top:0;left:' + pageX(fwd ? 1 : 0) + 'px;width:' + PAGE_W + 'px;height:' + PAGE_H + 'px;transform-style:preserve-3d;transform-origin:' + (fwd ? 'left' : 'right') + ' center;will-change:transform;', stage, D);

    function face(node, back) {
      var f = el('position:absolute;inset:0;overflow:hidden;isolation:isolate;background:#e5d2b2;backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:rotateY(' + (back ? 180 : 0) + 'deg) translateZ(' + (back ? -0.6 : 0.6) + 'px);box-shadow:0 0 0 1px rgba(60,40,20,0.25), 0 18px 40px rgba(0,0,0,0.34);', leaf, D);
      f.appendChild(node);
      var shade = el('position:absolute;inset:0;pointer-events:none;background:linear-gradient(' + (back ? (fwd ? '270deg' : '90deg') : (fwd ? '90deg' : '270deg')) + ', rgba(24,15,7,0.75), rgba(24,15,7,0.05) 70%);opacity:0;', f, D);
      return { f: f, shade: shade };
    }

    var front = face(fwd ? oldR : oldL, false);
    var back = face(bare(clone(pages[fwd ? 0 : 1])), true);
    back.f.style.opacity = '0';
    front.f.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.505 }, { opacity: 0 }], { duration: DUR, easing: 'linear', fill: 'forwards' });
    back.f.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.505 }, { opacity: 1 }], { duration: DUR, easing: 'linear', fill: 'forwards' });

    var spine = el('position:absolute;top:0;left:' + (pageX(1) - (fwd ? 90 : 0)) + 'px;width:180px;height:' + PAGE_H + 'px;pointer-events:none;background:radial-gradient(60% 100% at 50% 50%, rgba(15,9,4,0.55), rgba(15,9,4,0));opacity:0;', stage, D);

    cover.remove();

    var s = fwd ? -1 : 1;
    var a = leaf.animate([
      { transform: 'rotateY(0deg) translateZ(0px)' },
      { transform: 'rotateY(' + (s * 32) + 'deg) translateZ(14px) scaleY(1.004)', offset: 0.22 },
      { transform: 'rotateY(' + (s * 92) + 'deg) translateZ(30px) scaleY(1.008)', offset: 0.52 },
      { transform: 'rotateY(' + (s * 152) + 'deg) translateZ(12px) scaleY(1.003)', offset: 0.82 },
      { transform: 'rotateY(' + (s * 180) + 'deg) translateZ(0px)' }
    ], { duration: DUR, easing: EASE, fill: 'forwards' });
    front.shade.animate([{ opacity: 0 }, { opacity: 0.16, offset: 0.2 }, { opacity: 0.9 }], { duration: DUR, easing: EASE, fill: 'forwards' });
    back.shade.animate([{ opacity: 0.95 }, { opacity: 0.5, offset: 0.6 }, { opacity: 0 }], { duration: DUR, easing: EASE, fill: 'forwards' });
    cast.animate([{ opacity: 0.95 }, { opacity: 0.7, offset: 0.45 }, { opacity: 0 }], { duration: DUR * 0.92, easing: 'ease-out', fill: 'forwards' });
    spine.animate([{ opacity: 0.15 }, { opacity: 0.65, offset: 0.5 }, { opacity: 0 }], { duration: DUR, easing: EASE, fill: 'forwards' });

    // the leaf has landed: promote the rendered chapter into view behind the overlay,
    // then dissolve the overlay off it while its blocks set themselves
    var land = function () { promote(href, ready, ov, D); };
    if (a.finished && a.finished.then) a.finished.then(land, land); else setTimeout(land, DUR);
  }

  /* Bring the rendered chapter into view behind the overlay, retire what was there
     before, then dissolve the overlay off it while its blocks set themselves. */
  function promote(href, ready, ov, D, retried) {
    // set once the new chapter is on screen; run only after the overlay has gone
    var retire = null;
    var finish = function () {
      clearTimeout(ov._guard);
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      if (retire) { retire(); retire = null; }
      TOP._turning = false;
    };
    ready.then(function (r) {
      var alive = false;
      try {
        alive = !!(r && r.frame && r.frame.parentNode && r.frame.contentDocument &&
          r.frame.contentDocument.querySelector('[data-stage], [data-spread]'));
      } catch (e) {}
      // a cached frame may have been retired by an earlier promotion — render it again
      if (!alive) {
        delete cache[href];
        if (retried) { TOP.location.href = href; return; }
        return promote(href, preload(href), ov, D, true);
      }
      try {
        /* Put the landing chapter into its starting state BEFORE it is shown.
           It was rendered during the preload, so by now every block on it is already
           inked. Showing the frame first and only then calling setBlocks let one frame
           through with the entire page on screen before it was pulled back to be set
           again — that is the flash the reader sees just after the leaf lands. The
           sub-page turns never do this: their blocks are held at zero from before the
           turn begins, so nothing is ever shown and then taken away. */
        var doc = r.frame.contentDocument;
        if (doc) {
          // spreads set themselves block by block; single sheets replay their entry
          if (doc.querySelector('[data-spread]')) setBlocks(doc);
          else replayEntry(doc);
        }

        r.frame._live = true;
        r.frame.style.opacity = '1';
        r.frame.style.pointerEvents = 'auto';
        r.frame.style.zIndex = '2';
        r.frame.removeAttribute('aria-hidden');
        r.frame.removeAttribute('tabindex');

        var prev = TOP._liveFrame;
        TOP._liveFrame = r.frame;
        /* Taking the outgoing chapter out of the layout is deferred until the hand-off
           is over. Doing it here — while the overlay is still dissolving and the frame
           that replaces it may not have rasterised yet — leaves a moment with the old
           document gone and the new one not yet painted, so the whole viewport falls
           through to the page background. That is the full-page flash, and it is worst
           on the FIRST turn, where there is no previous frame to retire and it is the
           host's own spread being pulled out from under the reader.
           Nothing is visible in the meantime: the promoted frame sits above it. */
        retire = function () {
          if (prev && prev !== r.frame && prev.parentNode) {
            var gone = prev.getAttribute('data-chapter');
            if (gone) delete cache[gone];
            prev.parentNode.removeChild(prev);
          }
          if (!prev) {
            var own = D.querySelector('body > [data-fitwrap], body > [data-desk], #dc-root');
            if (own) own.style.display = 'none';
          }
        };
        // one render per destination: drop the cache entry and sweep any cold frame
        // left over from an earlier hover so only the live chapter remains
        delete cache[href];
        Array.prototype.slice.call(TOP.document.querySelectorAll('iframe[data-chapter]')).forEach(function (n) {
          if (n !== r.frame && !n._live && n.parentNode) n.parentNode.removeChild(n);
        });

        /* Only when this document owns the address bar. Inside the React shell it does
           not: TOP is the chapter frame, so this pushed '/chapters/skills.html' onto the
           FRAME's history — entries that belong to no chapter the reader can see, and that
           the browser's Back button consumes before it ever reaches the previous chapter.
           The shell is told by postMessage immediately below and pushes the real route. */
        try {
          if (!TOP.parent || TOP.parent === TOP) {
            TOP.history.pushState({ chapter: href }, '', href);
          }
        } catch (e) {}
        /* The shell hosting the issue keeps the address bar in step with the chapter on
           screen. pushState fires no event a parent can hear, so tell it outright —
           otherwise the only way for it to notice is to poll this document's location
           for the life of the session. */
        try {
          if (TOP.parent && TOP.parent !== TOP) {
            TOP.parent.postMessage({ source: 'page-turn', chapter: href }, TOP.location.origin);
          }
        } catch (e) {}
        try { if (r.doc && r.doc.title) TOP.document.title = r.doc.title; } catch (e) {}

        /* Two frames, not one. The frame underneath has just been switched from
           opacity 0, where a browser need not have rasterised it at all; starting the
           dissolve on the very next tick can uncover it before it has painted. The first
           frame gives it a beat to come up, the second begins the dissolve. */
        ov.style.transition = 'opacity 0.24s linear';
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { ov.style.opacity = '0'; });
        });
      } catch (e) {}
      setTimeout(function () {
        finish();
        try { r.frame.contentWindow.focus(); } catch (e) {}
      }, 300);
    }, finish);
    // never leave the reader behind a stuck overlay
    setTimeout(function () { finish(); }, DUR * 3);
  }

  /* The cover is a front board, not a spread: the whole sheet lifts on its left edge
     and the chapter is revealed underneath. Same clock, shadows and landing as the
     page turn, so opening the issue reads as one gesture with the rest of it.

     The colophon is a single sheet too, and it is the BACK cover — so leaving it is the
     same board gesture mirrored: hinged on the right, swinging the other way. Without
     that, going back from the colophon to Let's Build lifted from the left and read as
     opening the front of the issue while travelling backwards through it. */
  function openCover(fromDoc, sheet, href, backwards) {
    if (window !== TOP && TOP.PageTurn) return TOP.PageTurn.openCover(fromDoc, sheet, href, backwards);
    if (TOP._turning && Date.now() - TOP._turning < 5000) return;
    clearStage();
    TOP._turning = Date.now();
    if (!sheet || !window.Element.prototype.animate) { TOP.location.href = href; return; }
    var D = TOP.document;
    var ready = preload(href);
    // the board must lift at the size it was authored, scaled — not resized to its
    // on-screen box, which would relayout every child and crop the sheet
    var box = sheet.getBoundingClientRect();
    var W = parseFloat(getComputedStyle(sheet).width) || 1672;
    var H = parseFloat(getComputedStyle(sheet).height) || 941;
    // taken from the sheet as it is actually drawn, so it picks up any stretch by itself
    var scX = box.width / W;
    var scY = box.height / H;

    /* Every left/right term below is mirrored together when the board swings the other
       way: the hinge, the rotation sign, the light on both faces, the shadow it casts on
       the paper underneath, and the eye position. Mirroring only some of them is what
       makes a reversed turn read as lit from the wrong side. */
    var m = backwards ? -1 : 1;
    var deg = function (d) { return (m * d) + 'deg'; };
    var side = function (fwdDeg) { return (backwards ? 360 - fwdDeg : fwdDeg) + 'deg'; };

    var ov = el('position:fixed;inset:0;z-index:60;pointer-events:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 100% at 50% 0%, #241a13, #100c09 70%);perspective:2600px;perspective-origin:' + (backwards ? 70 : 30) + '% 46%;', null, D);
    var stage = el('position:relative;width:' + W + 'px;height:' + H + 'px;flex:none;transform:scale(' + scX + ', ' + scY + ');transform-style:preserve-3d;', ov, D);

    // bare paper waiting under the board
    el('position:absolute;inset:0;background:#e5d2b2;background-image:radial-gradient(120% 90% at ' + (backwards ? 20 : 80) + '% 0%, rgba(255,246,228,0.5), rgba(0,0,0,0) 62%);box-shadow:inset 0 0 90px rgba(74,46,20,0.22), 0 42px 60px rgba(0,0,0,0.6);', stage, D);
    var cast = el('position:absolute;inset:0;pointer-events:none;background:linear-gradient(' + side(90) + ', rgba(18,11,5,0.72), rgba(18,11,5,0.12) 62%, rgba(18,11,5,0) 100%);', stage, D);

    var board = el('position:absolute;inset:0;transform-style:preserve-3d;transform-origin:' + (backwards ? 'right' : 'left') + ' center;will-change:transform;', stage, D);
    var faceFront = el('position:absolute;inset:0;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:translateZ(0.6px);box-shadow:0 0 0 1px rgba(60,40,20,0.25), 0 18px 40px rgba(0,0,0,0.34);background:#e8dcc2;', board, D);
    var shot = D.importNode(sheet, true);
    shot.style.transform = 'none';
    shot.style.margin = '0';
    shot.style.position = 'absolute';
    shot.style.left = '0';
    shot.style.top = '0';
    shot.style.width = W + 'px';
    shot.style.height = H + 'px';
    faceFront.appendChild(shot);
    var frontShade = el('position:absolute;inset:0;pointer-events:none;background:linear-gradient(' + side(90) + ', rgba(24,15,7,0.75), rgba(24,15,7,0.05) 70%);opacity:0;', faceFront, D);
    var faceBack = el('position:absolute;inset:0;overflow:hidden;background:#ddcdad;backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:rotateY(180deg) translateZ(0.6px);box-shadow:inset 0 0 80px rgba(74,46,20,0.3);', board, D);
    var backShade = el('position:absolute;inset:0;pointer-events:none;background:linear-gradient(' + side(270) + ', rgba(24,15,7,0.7), rgba(24,15,7,0.05) 70%);opacity:0.9;', faceBack, D);

    D.body.appendChild(ov);
    armGuard(ov, href);

    var a = board.animate([
      { transform: 'rotateY(0deg) translateZ(0px)' },
      { transform: 'rotateY(' + deg(-30) + ') translateZ(16px)', offset: 0.22 },
      { transform: 'rotateY(' + deg(-92) + ') translateZ(34px)', offset: 0.52 },
      { transform: 'rotateY(' + deg(-152) + ') translateZ(14px)', offset: 0.82 },
      { transform: 'rotateY(' + deg(-180) + ') translateZ(0px)' }
    ], { duration: DUR, easing: EASE, fill: 'forwards' });
    frontShade.animate([{ opacity: 0 }, { opacity: 0.16, offset: 0.2 }, { opacity: 0.9 }], { duration: DUR, easing: EASE, fill: 'forwards' });
    backShade.animate([{ opacity: 0.95 }, { opacity: 0.5, offset: 0.6 }, { opacity: 0 }], { duration: DUR, easing: EASE, fill: 'forwards' });
    cast.animate([{ opacity: 0.95 }, { opacity: 0.7, offset: 0.45 }, { opacity: 0 }], { duration: DUR * 0.92, easing: 'ease-out', fill: 'forwards' });

    var land = function () { promote(href, ready, ov, D); };
    if (a.finished && a.finished.then) a.finished.then(land, land); else setTimeout(land, DUR);
  }

  // if a turn cannot finish in time, clear the stage rather than stranding the reader
  // behind a dead overlay; the promotion still completes when its render is ready
  function armGuard(ov, href) {
    ov._guard = setTimeout(function () {
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      TOP._turning = false;
    }, 6000);
  }

  function clearStage() {
    var D = TOP.document;
    Array.prototype.slice.call(D.body.children).forEach(function (n) {
      if (n.style && n.style.perspective && n.style.zIndex === '60' && n.parentNode) n.parentNode.removeChild(n);
    });
    TOP._turning = false;
  }

  function isCover(href) { return /cover/i.test(href); }

  // the cover's entry animations are inline; re-trigger them so a returning reader
  // sees the issue present itself exactly as it does on a first open
  function replayEntry(doc) {
    var nodes = doc.querySelectorAll('[style*="animation:"]');
    Array.prototype.slice.call(nodes).forEach(function (n) {
      var a = n.style.animation;
      if (!a || a.indexOf('mg-') === -1) return;
      n.style.animation = 'none';
      void n.offsetWidth;
      n.style.animation = a;
    });
  }

  /* Closing the issue is the cover board swinging back down over the spread: the
     reader lands on the empty cover sheet, and the cover then sets itself. */
  function closeCover(fromDoc, href) {
    if (window !== TOP && TOP.PageTurn) return TOP.PageTurn.closeCover(fromDoc, href);
    if (TOP._turning && Date.now() - TOP._turning < 5000) return;
    clearStage();
    TOP._turning = Date.now();
    var spread = fromDoc.querySelector('[data-spread]');
    if (!spread || !window.Element.prototype.animate) { TOP.location.href = href; return; }
    var D = TOP.document;
    var ready = preload(href);
    var W = COVER_W, H = COVER_H;
    var sc = fitOf(W, H);

    var ov = el('position:fixed;inset:0;z-index:60;pointer-events:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 100% at 50% 0%, #241a13, #100c09 70%);perspective:2600px;perspective-origin:30% 46%;', null, D);
    var stage = el('position:relative;width:' + W + 'px;height:' + H + 'px;flex:none;transform:' + sc + ';transform-style:preserve-3d;', ov, D);

    // the chapter the reader is leaving, lying underneath
    var beneath = el('position:absolute;inset:0;overflow:hidden;box-shadow:0 42px 60px rgba(0,0,0,0.6);background:#0f0b08;', stage, D);
    // the whole spread, centred on the cover sheet and shrunk to its width; the padding
    // is the same blank outer margin the live spread carries
    var shrink = el('position:absolute;left:50%;top:50%;width:' + SHEET_W + 'px;height:' + PAGE_H +
      'px;margin:' + (-PAGE_H / 2) + 'px 0 0 ' + (-SHEET_W / 2) + 'px;padding:0 ' + EDGE +
      'px;background:#e5d2b2;transform:scale(' + (W / SHEET_W) + ');display:flex;', beneath, D);
    spread.querySelectorAll('[data-page]').forEach(function (p) { shrink.appendChild(dress(D.importNode(p, true))); });
    var cast = el('position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg, rgba(18,11,5,0.75), rgba(18,11,5,0.15) 62%, rgba(18,11,5,0) 100%);opacity:0;', beneath, D);

    var board = el('position:absolute;inset:0;transform-style:preserve-3d;transform-origin:left center;will-change:transform;transform:rotateY(-180deg);', stage, D);
    var faceOut = el('position:absolute;inset:0;overflow:hidden;background:#ddcdad;backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:rotateY(180deg) translateZ(0.6px);box-shadow:inset 0 0 80px rgba(74,46,20,0.3);', board, D);
    var outShade = el('position:absolute;inset:0;pointer-events:none;background:linear-gradient(270deg, rgba(24,15,7,0.7), rgba(24,15,7,0.05) 70%);opacity:0;', faceOut, D);
    // the cover's own empty layout: paper, frame rules, nothing set on it yet
    var faceIn = el('position:absolute;inset:0;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:translateZ(0.6px);background:#e5d2b2;box-shadow:0 0 0 1px rgba(60,40,20,0.25), 0 18px 40px rgba(0,0,0,0.34);', board, D);
    var inShade = el('position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg, rgba(24,15,7,0.75), rgba(24,15,7,0.05) 70%);opacity:0.9;', faceIn, D);

    // the empty cover sheet: paper and furniture only, drawn immediately so the board
    // always closes onto cover stock without waiting on a render
    var blank = el('position:absolute;inset:0;overflow:hidden;background:#e5d2b2;background-image:radial-gradient(120% 90% at 20% 0%, rgba(255,246,228,0.55), rgba(0,0,0,0) 62%), linear-gradient(90deg, rgba(255,250,238,0.3), rgba(0,0,0,0) 30%);box-shadow:inset 0 0 90px rgba(74,46,20,0.22);', faceIn, D);
    el('position:absolute;inset:0;opacity:0.5;mix-blend-mode:multiply;background-image:repeating-linear-gradient(0deg, rgba(120,84,42,0.055) 0 1px, rgba(0,0,0,0) 1px 3px), repeating-linear-gradient(90deg, rgba(120,84,42,0.05) 0 1px, rgba(0,0,0,0) 1px 4px);', blank, D);
    el('position:absolute;left:50px;right:54px;top:9px;bottom:9px;border-top:3px solid rgba(28,20,16,0.62);border-bottom:3px solid rgba(28,20,16,0.62);', blank, D);
    el('position:absolute;left:24px;right:26px;top:17px;height:2px;background:rgba(28,20,16,0.62);', blank, D);
    el('position:absolute;left:56px;right:52px;top:58px;height:2px;background:rgba(28,20,16,0.6);', blank, D);
    el('position:absolute;left:56px;right:52px;top:303px;height:5px;background:#24170f;', blank, D);
    el('position:absolute;left:56px;right:52px;top:310px;height:2px;background:#24170f;', blank, D);
    el('position:absolute;left:350px;top:430px;width:1px;height:370px;background:repeating-linear-gradient(180deg, rgba(28,20,16,0.5) 0 5px, rgba(0,0,0,0) 5px 11px);', blank, D);
    el('position:absolute;left:1292px;top:430px;width:1px;height:370px;background:repeating-linear-gradient(180deg, rgba(28,20,16,0.5) 0 5px, rgba(0,0,0,0) 5px 11px);', blank, D);
    faceIn.appendChild(inShade);

    D.body.appendChild(ov);
    armGuard(ov, href);

    var a = board.animate([
      { transform: 'rotateY(-180deg) translateZ(0px)' },
      { transform: 'rotateY(-152deg) translateZ(14px)', offset: 0.18 },
      { transform: 'rotateY(-92deg) translateZ(34px)', offset: 0.48 },
      { transform: 'rotateY(-30deg) translateZ(16px)', offset: 0.78 },
      { transform: 'rotateY(0deg) translateZ(0px)' }
    ], { duration: DUR, easing: EASE, fill: 'forwards' });
    outShade.animate([{ opacity: 0.9 }, { opacity: 0.45, offset: 0.6 }, { opacity: 0 }], { duration: DUR, easing: EASE, fill: 'forwards' });
    inShade.animate([{ opacity: 0.95 }, { opacity: 0.5, offset: 0.6 }, { opacity: 0 }], { duration: DUR, easing: EASE, fill: 'forwards' });
    cast.animate([{ opacity: 0 }, { opacity: 0.7, offset: 0.55 }, { opacity: 0.95 }], { duration: DUR, easing: EASE, fill: 'forwards' });

    var land = function () { promote(href, ready, ov, D); };
    if (a.finished && a.finished.then) a.finished.then(land, land); else setTimeout(land, DUR);
  }

  function chapterHref(a) {
    var href = a.getAttribute('href');
    if (!href || /^(https?:|mailto:|tel:|#)/.test(href)) return null;
    return href;
  }

  function wire(root) {
    var scope = root || document;
    var sheet = scope.querySelector('[data-stage]');
    if (!scope.querySelector('[data-spread]') && !sheet) return;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    scope.querySelectorAll('a[data-next][href]').forEach(function (a) {
      if (a._turnWired) return;
      a._turnWired = true;
      var href = chapterHref(a);
      if (!href) return;
      var backwards = /previous|←|cover/i.test(a.textContent || '') || a.hasAttribute('data-cover') || a.hasAttribute('data-prev');

      a.addEventListener('pointerenter', function () {
        if (reduced) return;
        clearTimeout(a._dropT);
        try { TOP.PageTurn.preload(href); } catch (e) {}
      });
      // no speculative boot of the whole cover — the swing lands on a sheet built
      // from the chapter's own paper, and the live cover is fetched on hover/click
      a.addEventListener('pointerleave', function () {
        clearTimeout(a._dropT);
        if (a.hasAttribute('data-cover')) return;
        a._dropT = setTimeout(function () {
          if (!a._clicked) { try { TOP.PageTurn.discard(href); } catch (e) {} }
        }, 1500);
      });

      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
        e.preventDefault();
        a._clicked = true;
        clearTimeout(a._dropT);
        if (reduced) { window.location.href = href; return; }
        try {
          // leaving a single sheet, the board lifts; leaving a spread, a leaf turns
          // A single sheet is either the front cover being opened or the colophon being
          // left. Same board, mirrored — so the direction the link already declares has
          // to travel with it, or leaving the back cover lifts from the front-cover edge.
          if (!document.querySelector('[data-spread]') && sheet) TOP.PageTurn.openCover(document, sheet, href, backwards);
          else if (a.hasAttribute('data-cover') || isCover(href)) TOP.PageTurn.closeCover(document, href);
          else TOP.PageTurn.navigate(document, href, backwards);
        }
        catch (err) { window.location.href = href; }
      });
    });
  }

  // a chapter opened directly sets itself on load; one rendered for a turn waits to be
  // promoted, and is set by the top document at the moment the leaf lands
  function arrive(root) {
    var scope = root || document;
    var spread = scope.querySelector('[data-spread]');
    if (!spread || spread._arrived) return;
    spread._arrived = true;
    if (!isTop) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.Element.prototype.animate) return;
    setBlocks(document);
  }

  if (isTop) {
    window.addEventListener('popstate', function () { window.location.reload(); });
  }
  window.PageTurn = {
    __issue: true,
    wire: wire, arrive: arrive, navigate: navigate, openCover: openCover,
    closeCover: closeCover, replayEntry: replayEntry,
    preload: preload, discard: discard, setBlocks: setBlocks, dropCurtain: function () {}
  };
})();
