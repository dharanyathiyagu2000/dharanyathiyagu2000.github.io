/* How a fixed sheet meets a window that is not its shape.

   Every chapter is printed at a fixed size — 1672x941 for the cover and the colophon,
   1720x1010 for the spreads — and then scaled into the window. Those are 1.78:1 and
   1.70:1. A maximised browser window is usually nearer 2.05:1, because the browser's own
   chrome takes its bite out of the height and none at all out of the width. So fitting a
   sheet inside that window without touching its proportions ALWAYS leaves bare desk down
   both sides — not a bug, just what those two numbers mean together.

   The only way to close that margin is to let the sheet out of its proportions a little.
   STRETCH is the ceiling on how far:

     1.00  never stretch. The sheet keeps its exact proportions and the side margins
           stay. This is how the issue was originally set.

     1.12  the default here. Closes the margin completely on any window up to about
           1.9:1 — most laptops, and any window not maximised on a wide monitor — and
           narrows it everywhere else. At this size the stretch does not read as
           distortion: the circular seals go about an eighth wider than they are tall.

     1.30  fills the window on essentially any desktop, at the cost of a stretch you can
           see if you look straight at a circle.

   Allowance that is not needed is not spent, so a window that already matches the sheet
   gets no stretch at all. Allowance that is not ENOUGH leaves the rest as margin rather
   than forcing it — the sheet is never cropped and content is never lost.

   Circles drawn outside the sheet — the cursor ring, the loupe — take ring() instead,
   which never stretches, so they stay perfectly round whatever the sheet is doing. */
(function () {
  var STRETCH = 1.12;

  function axes(W, H, vw, vh) {
    vw = vw || window.innerWidth;
    vh = vh || window.innerHeight;
    var base = Math.min(vw / W, vh / H); // the largest the sheet fits undistorted
    var cap = base * STRETCH;            // and the furthest it may be pushed past that
    return { x: Math.min(vw / W, cap), y: Math.min(vh / H, cap), base: base };
  }

  window.SheetFit = {
    STRETCH: STRETCH,
    axes: axes,
    /* Ready-made transform for a sheet of this size. Always a two-argument scale(), so
       it drops into a transform list in place of the scale() that used to be there. */
    scale: function (W, H) {
      var a = axes(W, H);
      return 'scale(' + a.x + ', ' + a.y + ')';
    },
    // the undistorted scale, for anything that has to stay circular
    ring: function (W, H) { return axes(W, H).base; }
  };
})();
