// Decathlon FG Stock - Google Sheets data API
// Reads the DATA tab. Hidden / deleted rows are already left out there.
// Week: Saturday to Friday (Bangladesh)
// Year marks in FIFO text: ~ 2025, - 2026, / 2027 (repeats every 3 years)

var SHEET_ID = "118CfTaZJOYct32VULQQy-dxumvndYZPAA4WEdcqBcoY";
var TZ = "Asia/Dhaka";
var SEASONS = ["AW25", "SS26", "AW26", "SS27"];
var YEAR_MARKS = ["~", "-", "/"];

// JSONP API for the static GitHub Pages frontend.
// Keep the existing Apps Script deployment URL; update it to a new version after saving.
function doGet(e) {
  if (e && e.parameter && e.parameter.api === "1") {
    var callback = String(e.parameter.callback || "");
    if (!/^[A-Za-z_$][0-9A-Za-z_$]{0,100}$/.test(callback)) {
      return ContentService.createTextOutput("Invalid callback")
        .setMimeType(ContentService.MimeType.TEXT);
    }
    try {
      var result = getData(
        String(e.parameter.force || "") === "1",
        String(e.parameter.lastHash || "")
      );
      return ContentService.createTextOutput(callback + "(" + JSON.stringify(result) + ");")
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    } catch (err) {
      var errorResult = { error: String(err && err.message ? err.message : err) };
      return ContentService.createTextOutput(callback + "(" + JSON.stringify(errorResult) + ");")
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
  }

  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("Decathlon FG Stock")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function currentWeekYear_() {
  var p = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd").split("-");
  var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  d.setUTCDate(d.getUTCDate() + 6 - ((d.getUTCDay() + 1) % 7));
  return d.getUTCFullYear();
}

function yearForMark_(mark, currentYear) {
  var base = 2025 + YEAR_MARKS.indexOf(mark);
  return Math.max(base, base + 3 * Math.floor((currentYear - base) / 3));
}

function parseFifo_(text, currentYear) {
  var out = {};
  String(text || "").split(",").forEach(function(part) {
    var m = part.trim().match(/^W\s*(\d{1,2})\s*([-\/~])+\s*(\d+)$/i);
    if (!m) return;
    var key = yearForMark_(m[2], currentYear) + ":" + Number(m[1]);
    out[key] = (out[key] || 0) + Number(m[3]);
  });
  return out;
}

function toNumber_(v) {
  var n = Number(String(v == null ? "" : v).replace(/,/g, ""));
  return isFinite(n) ? n : 0;
}

function buildPayload_(values, currentYear) {
  var head = values[0].map(function(h) { return String(h).trim().toLowerCase(); });

  function col(name) {
    for (var i = 0; i < head.length; i++) {
      if (head[i].indexOf(name) === 0) return i;
    }
    throw new Error("DATA tab column not found: " + name);
  }

  var c = {
    color: col("color"), season: col("season"), cc: col("cc"),
    model: col("model"), item: col("item"), size: col("size"),
    pcb: col("pcb"), boxes: col("in-hand"), pieces: col("pieces"),
    loc: col("location"), source: col("source"), fifo: col("fifo text")
  };

  var stock = [["Season", "Color", "CC", "Model", "Item", "Size",
                "In-Hand Boxes", "Pieces", "Location", "Weeks"]];
  var weeks = {};

  values.slice(1).forEach(function(r) {
    var model = String(r[c.model]).trim();
    if (!model) return;

    var season = String(r[c.source] || r[c.season]).trim();
    var boxes = toNumber_(r[c.boxes]);
    var pieces = toNumber_(r[c.pieces]);
    var perBox = toNumber_(r[c.pcb]) || (boxes ? pieces / boxes : 0);
    var fifo = parseFifo_(r[c.fifo], currentYear);
    var list = [];

    Object.keys(fifo).forEach(function(key) {
      var p = key.split(":");
      var code = p[0] + "-W" + ("0" + p[1]).slice(-2);
      var w = weeks[code] || (weeks[code] = { by: {}, boxes: 0, pieces: 0 });
      w.by[season] = (w.by[season] || 0) + fifo[key];
      w.boxes += fifo[key];
      w.pieces += fifo[key] * perBox;
      list.push(p[0] + ":" + p[1] + ":" + fifo[key]);
    });

    stock.push([
      season, r[c.color], r[c.cc], model, r[c.item] || model, r[c.size],
      boxes, pieces, r[c.loc], list.join(",")
    ].map(String));
  });

  var table = [["Week"].concat(SEASONS, ["Total Boxes", "Total Pieces"])];

  Object.keys(weeks).sort().forEach(function(code) {
    var w = weeks[code];
    table.push([code].concat(
      SEASONS.map(function(s) { return w.by[s] || 0; }),
      [w.boxes, Math.round(w.pieces)]
    ));
  });

  return { stock: stock, weeks: table };
}

function getData(force, lastHash) {
  var sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName("DATA");
  if (!sheet) throw new Error("DATA tab not found");

  var payload = buildPayload_(sheet.getDataRange().getDisplayValues(),
                              currentWeekYear_());

  var hash = Utilities.base64Encode(Utilities.computeDigest(
    Utilities.DigestAlgorithm.MD5,
    JSON.stringify(payload),
    Utilities.Charset.UTF_8
  ));

  if (!force && lastHash === hash) return { same: true };

  payload.h = hash;
  return payload;
}
