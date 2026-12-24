// Who is already in the photo? macOS's own Vision, through osascript, so there is nothing to install.
//   osascript -l JavaScript who.js <photo> <width> <height>   ->   [[x, y, w, h], ...]  0-1, from the top left
// The photo is read whole and again in overlapping tiles, four sizes, because Vision misses small figures.
// It still misses some (half hidden, in deep shade): CAS lets the designer put any changed area back.
ObjC.import('Vision'); ObjC.import('Foundation'); ObjC.import('CoreGraphics');
function run(argv) {
  var url = $.NSURL.fileURLWithPath(argv[0]), W = +argv[1], H = +argv[2], out = [];
  function look(x, y, w, h) {                       // the region, 0-1, from the bottom left as Vision counts
    var body = $.VNDetectHumanRectanglesRequest.alloc.init, half = $.VNDetectHumanRectanglesRequest.alloc.init, face = $.VNDetectFaceRectanglesRequest.alloc.init;
    body.upperBodyOnly = false; half.upperBodyOnly = true;
    var all = [body, half, face], roi = { origin: { x: x, y: y }, size: { width: w, height: h } };
    all.forEach(function (r) { r.regionOfInterest = roi; });
    var err = Ref();
    if (!$.VNImageRequestHandler.alloc.initWithURLOptions(url, $.NSDictionary.dictionary).performRequestsError($(all), err)) throw new Error('Vision could not read the photo');
    all.forEach(function (r) {
      var res = r.results; if (!res || res.isNil()) return;
      for (var i = 0; i < res.count; i++) {
        var o = res.objectAtIndex(i), b = o.boundingBox;   // in the whole photo's terms, not the region's
        if (o.confidence < 0.3) continue;
        out.push([b.origin.x, 1 - b.origin.y - b.size.height, b.size.width, b.size.height]);
      }
    });
  }
  look(0, 0, 1, 1);
  [0.5, 0.25, 0.15, 0.1].forEach(function (f) {
    var s = Math.max(W, H) * f, tw = Math.min(1, s / W), th = Math.min(1, s / H);
    var nx = tw >= 1 ? 1 : Math.ceil((1 - tw) / (tw * 0.6)) + 1, ny = th >= 1 ? 1 : Math.ceil((1 - th) / (th * 0.6)) + 1;
    for (var i = 0; i < nx; i++) for (var j = 0; j < ny; j++) look(nx > 1 ? (1 - tw) * i / (nx - 1) : 0, ny > 1 ? (1 - th) * j / (ny - 1) : 0, tw, th);
  });
  return JSON.stringify(out.map(function (b) { return b.map(function (v) { return Math.round(v * 1e4) / 1e4; }); }));
}
