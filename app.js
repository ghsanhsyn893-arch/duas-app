(function () {
  "use strict";

  var APP_BUILD = "__BUILD__";
  var REL_API = "https://api.github.com/repos/ghsanhsyn893-arch/duas-app/releases/latest";
  var REMOTE_URL = "https://raw.githubusercontent.com/ghsanhsyn893-arch/duas-app/main/data.json";
  var DATA = window.DATA;
  var ITEMS = DATA.items;
  var CATS = DATA.categories;
  var BOOKS = DATA.books || [];
  var VERSION = DATA.version || 1;
  var OCC = DATA.occasions || [];
  var MS = parseStarts(DATA.month_starts);

  // أمان: لا نقبل إلا روابط https لأي رابط يأتي من بيانات خارجية
  function httpsOnly(u) { return typeof u === "string" && /^https:\/\//i.test(u) ? u : ""; }
  // روابط الصوت/الحزم القادمة من ملف البيانات: فقط من نطاقات معروفة (https)
  var TRUST_HOSTS = ["raw.githubusercontent.com", "ghsanhsyn893-arch.github.io", "assets.world-federation.org", "mp3quran.net", "yahosein.com"];
  function trustedUrl(u) {
    var m = typeof u === "string" && /^https:\/\/([^\/:?#@\\]+)(?::\d+)?(?:[\/?#]|$)/i.exec(u);
    if (!m) return "";
    var h = m[1].toLowerCase();
    return TRUST_HOSTS.some(function (t) { return h === t || h.slice(-t.length - 1) === "." + t; }) ? u : "";
  }
  // تحقق بنيوي صارم من البيانات الخارجية: أنواع، أطوال، مفاتيح، روابط، ومسارات الملفات
  function validData(d) {
    function isStr(v, max) { return typeof v === "string" && v.length <= max; }
    function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
    function safeF(f) { return isStr(f, 200) && f.length > 0 && !/(^[\/\\])|(\.\.)|(:\/\/)/.test(f); }
    try {
      if (!isObj(d) || typeof d.version !== "number" || !isFinite(d.version) || d.version < 1 || d.version > 1e7) return false;
      if (!isObj(d.items) || !Array.isArray(d.categories) || d.categories.length > 300) return false;
      var ik = Object.keys(d.items);
      if (ik.length > 20000) return false;
      for (var i = 0; i < ik.length; i++) {
        var k = ik[i], it = d.items[k];
        if (!/^[A-Za-z0-9_.:-]{1,80}$/.test(k) || k.indexOf("my:") === 0 || k === "__proto__" || k === "constructor" || k === "prototype") return false;
        if (!isObj(it) || !isStr(it.title, 300) || !isStr(it.text, 500000)) return false;
        if (it.source !== undefined && !isStr(it.source, 1000)) return false;
        if (it.audio !== undefined) {
          if (!Array.isArray(it.audio) || it.audio.length > 20) return false;
          for (var a = 0; a < it.audio.length; a++) {
            var au = it.audio[a];
            if (!isObj(au)) return false;
            if (au.u !== undefined && !trustedUrl(au.u)) return false;
            if (au.f !== undefined && !safeF(au.f)) return false;
            if (au.by !== undefined && !isStr(au.by, 200)) return false;
          }
        }
      }
      for (var c = 0; c < d.categories.length; c++) {
        var cc = d.categories[c];
        if (!isObj(cc) || !isStr(cc.id, 60) || !cc.id || !isStr(cc.name, 200) || !Array.isArray(cc.keys) || cc.keys.length > 20000) return false;
        if (cc.icon !== undefined && !isStr(cc.icon, 16)) return false;
        if (cc.parent !== undefined && !isStr(cc.parent, 60)) return false;
        for (var j = 0; j < cc.keys.length; j++) if (typeof cc.keys[j] !== "string" || !Object.prototype.hasOwnProperty.call(d.items, cc.keys[j])) return false;
      }
      if (d.books !== undefined) {
        if (!Array.isArray(d.books) || d.books.length > 2000) return false;
        for (var b = 0; b < d.books.length; b++) {
          var bk = d.books[b];
          if (!isObj(bk) || !/^[A-Za-z0-9_-]{1,80}$/.test(String(bk.id)) || !isStr(bk.title, 300)) return false;
          if (bk.packBase !== undefined && !trustedUrl(bk.packBase)) return false;
          ["author", "desc", "source", "kind"].forEach(function (f) { if (bk[f] !== undefined && !isStr(bk[f], 3000)) bk.__bad = 1; });
          if (bk.__bad) return false;
          if (bk.kind === "scan" && !Array.isArray(bk.volumes)) return false;
          if (bk.volumes !== undefined) {
            if (!Array.isArray(bk.volumes) || bk.volumes.length > 500) return false;
            for (var v = 0; v < bk.volumes.length; v++) {
              var vo = bk.volumes[v];
              if (!isObj(vo) || !isStr(String(vo.id), 80) || (vo.title !== undefined && !isStr(vo.title, 300))) return false;
              if (vo.pages !== undefined && !(Number.isInteger(vo.pages) && vo.pages >= 0 && vo.pages <= 50000)) return false;
              if (vo.parts !== undefined) {
                if (!Array.isArray(vo.parts) || vo.parts.length > 2000) return false;
                for (var p = 0; p < vo.parts.length; p++) {
                  var pt = vo.parts[p];
                  if (!isObj(pt) || !safeF(pt.f)) return false;
                  // sizes: مصفوفة أعداد صحيحة منطقية (حجم الصفحة ≤ 20MB، مجموع الجزء ≤ 300MB)
                  if (!Array.isArray(pt.sizes) || pt.sizes.length < 1 || pt.sizes.length > 2000) return false;
                  var sum = 0;
                  for (var z = 0; z < pt.sizes.length; z++) {
                    var sz = pt.sizes[z];
                    if (!Number.isInteger(sz) || sz < 1 || sz > 20e6) return false;
                    sum += sz;
                  }
                  if (sum > 300e6) return false;
                }
              }
            }
          }
        }
      }
      if (d.occasions !== undefined) {
        if (!Array.isArray(d.occasions) || d.occasions.length > 2000) return false;
        for (var o = 0; o < d.occasions.length; o++) {
          var oc = d.occasions[o];
          if (!isObj(oc) || !Number.isInteger(oc.m) || oc.m < 1 || oc.m > 12 || !Number.isInteger(oc.d) || oc.d < 1 || oc.d > 31 || !isStr(oc.t, 300)) return false;
        }
      }
      if (d.month_starts !== undefined && !isObj(d.month_starts)) return false;
      return true;
    } catch (e) { return false; }
  }
  function applyData(d) {
    DATA = d; ITEMS = d.items; CATS = d.categories; BOOKS = d.books || []; VERSION = d.version; OCC = d.occasions || []; MS = parseStarts(d.month_starts);
    syncMine();
  }
  // أذكاري: نصوص يكتبها المستخدم بنفسه (تُحفظ محلياً)
  var MINE_MAX = 60000;   // أطول نص مسموح (الأطول من هذا يُبطئ العرض كثيراً)
  function getMine() {
    try {
      var m = JSON.parse(localStorage.getItem("mine") || "[]");
      return Array.isArray(m) ? m.filter(function (x) { return x && typeof x.id === "string" && typeof x.title === "string" && typeof x.text === "string"; }) : [];
    } catch (e) { return []; }
  }
  var mineFail = false;
  function setMine(m) { mineFail = false; try { localStorage.setItem("mine", JSON.stringify(m)); } catch (e) { mineFail = true; toast("تعذّر الحفظ: مساحة التخزين ممتلئة"); } }
  function syncMine() {
    Object.keys(ITEMS).forEach(function (k) { if (k.indexOf("my:") === 0) delete ITEMS[k]; });
    getMine().forEach(function (x) { ITEMS["my:" + x.id] = { title: x.title.slice(0, 200), text: x.text.length > MINE_MAX ? x.text.slice(0, MINE_MAX) + "\n\n… (قُصّ النص لطوله)" : x.text, mine: true }; });
  }
  // آخر نسخة محفوظة من الإنترنت (إن كانت أحدث من المدمجة)
  try {
    var cached = JSON.parse(localStorage.getItem("remoteData") || "null");
    if (validData(cached) && cached.version > VERSION) applyData(cached);
  } catch (e) {}

  /* ---------------- تخزين الإعدادات ---------------- */
  var DEFAULTS = {
    theme: "auto",
    nav: "normal",
    glass: 45,
    bg: true,                              // صورة خلفية التطبيق
    bga: 35,                               // وضوح الصورة (0-100)
    fs: 22,
    lh: 2.1,                               // تباعد الأسطر
    calm: false,                           // وضع القراءة الهادئ
    awake: false,                          // إبقاء الشاشة مضيئة أثناء القراءة
    daily: { on: false, time: "08:00" },   // حديث يومي بوقت الشخص
    away: { on: true },                    // تذكير عند الغياب
    sabah: { on: false, time: "06:00" },   // دعاء الصباح يومياً
    kumil: { on: false, time: "20:00" },   // دعاء كميل ليلة الجمعة (الخميس)
    nudba: { on: false, time: "06:00" },   // دعاء الندبة صباح الجمعة
    cond: { on: true }                     // بطاقة التعزية بذكرى وفاة/شهادة المعصومين
  };

  function loadCfg() {
    var cfg = JSON.parse(JSON.stringify(DEFAULTS));
    try {
      var raw = localStorage.getItem("cfg");
      if (raw) {
        var s = JSON.parse(raw);
        Object.keys(cfg).forEach(function (k) {
          if (s[k] === undefined) return;
          if (typeof cfg[k] === "object") {
            Object.keys(cfg[k]).forEach(function (j) {
              if (s[k][j] !== undefined) cfg[k][j] = s[k][j];
            });
          } else cfg[k] = s[k];
        });
      }
    } catch (e) {}
    // تنظيف القيم: أي قيمة تالفة أو خارج الحدود ترجع للافتراضي/الحد المسموح
    function num(v, lo, hi, d) { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
    cfg.fs = num(cfg.fs, 16, 40, DEFAULTS.fs);
    cfg.lh = num(cfg.lh, 1.6, 3, DEFAULTS.lh);
    cfg.glass = num(cfg.glass, 0, 100, DEFAULTS.glass);
    cfg.bga = num(cfg.bga, 0, 100, DEFAULTS.bga);
    if (["auto", "light", "dark"].indexOf(cfg.theme) < 0) cfg.theme = DEFAULTS.theme;
    if (["normal", "glass"].indexOf(cfg.nav) < 0) cfg.nav = DEFAULTS.nav;
    ["bg", "calm", "awake"].forEach(function (k) { cfg[k] = !!cfg[k]; });
    ["daily", "away", "sabah", "kumil", "nudba"].forEach(function (k) {
      if (!cfg[k] || typeof cfg[k] !== "object") cfg[k] = JSON.parse(JSON.stringify(DEFAULTS[k]));
      cfg[k].on = !!cfg[k].on;
      if (DEFAULTS[k].time && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(String(cfg[k].time))) cfg[k].time = DEFAULTS[k].time;
    });
    return cfg;
  }
  var cfg = loadCfg();

  function saveCfg() {
    try { localStorage.setItem("cfg", JSON.stringify(cfg)); } catch (e) {}
  }

  /* ---------------- أدوات ---------------- */
  var $ = function (id) { return document.getElementById(id); };
  var viewEl = $("view"), titleEl = $("title"), btnBack = $("btnBack"), btnSettings = $("btnSettings");

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  var toastTimer;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  function norm(s) {
    return (s || "")
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C-\u200F]/g, "")
      .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
      .replace(/\u0649/g, "\u064A").replace(/\u06CC/g, "\u064A")
      .replace(/\u0629/g, "\u0647")
      .replace(/\u0624/g, "\u0648").replace(/\u0626/g, "\u064A").replace(/\u0621/g, "")
      .replace(/\u06A9/g, "\u0643")
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/[\u060C\u061B\u061F.,;:!?()\[\]{}"'«»]/g, " ")
      .replace(/\s+/g, " ").trim()
      .toLowerCase();
  }
  // كل الكلمات لازم توجد (بأي ترتيب)
  function has(h, q) {
    var w = q.split(" ");
    for (var i = 0; i < w.length; i++) if (w[i] && h.indexOf(w[i]) === -1) return false;
    return true;
  }
  var INDEX = {}, BINDEX = [];
  function buildIndex() {
    INDEX = {}; BINDEX = [];
    Object.keys(ITEMS).forEach(function (k) {
      INDEX[k] = norm(ITEMS[k].title + " " + ITEMS[k].text);
    });
    BOOKS.forEach(function (b) {
      (b.chapters || []).forEach(function (c, i) {
        BINDEX.push({ id: b.id, i: i, book: b.title, title: c.title, n: norm(c.title + " " + c.text) });
      });
    });
  }
  syncMine();
  buildIndex();

  function applyTheme() {
    var t = cfg.theme;
    if (t === "auto") {
      t = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.setAttribute("data-nav", cfg.nav === "glass" ? "glass" : "normal");
    document.documentElement.setAttribute("data-bg", cfg.bg ? "1" : "0");
    document.documentElement.style.setProperty("--bgv", String(Math.max(0, Math.min(100, +cfg.bga || 0)) / 100));
    document.documentElement.style.setProperty("--ga", String(0.15 + Math.max(0, Math.min(100, +cfg.glass || 0)) / 100 * 2.2));
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", t === "dark" ? "#0b2a20" : "#0f3d2e");
  }
  function applyFont() {
    document.documentElement.style.setProperty("--fs", cfg.fs + "px");
    document.documentElement.style.setProperty("--lh", String(cfg.lh || 2.1));
    document.documentElement.setAttribute("data-calm", cfg.calm ? "1" : "0");
  }

  // إبقاء الشاشة مضيئة أثناء القراءة (إن دعمها الجهاز)
  var wl = null, wlBusy = false;
  function applyAwake() {
    var top = stack[stack.length - 1];
    var want = cfg.awake && top && (top.type === "item" || top.type === "book" || top.type === "vol");
    try {
      if (want && !wl && !wlBusy && navigator.wakeLock && document.visibilityState === "visible") {
        wlBusy = true;
        navigator.wakeLock.request("screen").then(function (sn) {
          wlBusy = false; wl = sn;
          sn.addEventListener("release", function () { if (wl === sn) wl = null; });
        }, function () { wlBusy = false; });
      } else if (!want && wl) { wl.release(); wl = null; }
    } catch (e) { wlBusy = false; }
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") applyAwake(); });

  function copyText(txt) {
    function done() { toast("تم النسخ"); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("تعذّر النسخ"); }
      document.body.removeChild(ta);
    }
  }

  /* ---------------- المفضلة ---------------- */
  var SHAHADA = "أشهد أن لا إله إلا الله وحده لا شريك له، وأشهد أن محمداً عبده ورسوله، وأشهد أن علياً ولي الله";
  function getFavs() {
    try {
      var f = JSON.parse(localStorage.getItem("favs") || "{}") || {};
      return { books: Array.isArray(f.books) ? f.books : [], items: Array.isArray(f.items) ? f.items : [], recs: Array.isArray(f.recs) ? f.recs : [] };
    } catch (e) { return { books: [], items: [], recs: [] }; }
  }
  function isFav(kind, id) { return getFavs()[kind].indexOf(id) !== -1; }
  function toggleFav(kind, id) {
    var f = getFavs(), i = f[kind].indexOf(id);
    if (i >= 0) f[kind].splice(i, 1); else f[kind].unshift(id);
    try { localStorage.setItem("favs", JSON.stringify(f)); } catch (e) {}
    return i < 0;
  }
  function favCount() {
    var f = getFavs();
    return f.books.filter(function (id) { return findBook(id); }).length +
           f.items.filter(function (k) { return ITEMS[k]; }).length + f.recs.length;
  }
  // نجمة صغيرة داخل الصفوف
  function favStar(kind, id, onChange) {
    var b = el("span", "fstar");
    b.setAttribute("role", "button");
    function paint() {
      var on = isFav(kind, id);
      b.textContent = on ? "★" : "☆";
      b.className = "fstar" + (on ? " on" : "");
      b.setAttribute("aria-label", on ? "إزالة من المفضلة" : "إضافة إلى المفضلة");
    }
    paint();
    b.onclick = function (e) {
      e.stopPropagation();
      var on = toggleFav(kind, id); paint();
      toast(on ? "أُضيف إلى المفضلة" : "أُزيل من المفضلة");
      if (onChange) onChange(on);
    };
    return b;
  }
  // زر (شريحة) للأدوات
  function favChip(kind, id) {
    var b = el("button", "chip fav");
    function paint() {
      var on = isFav(kind, id);
      b.textContent = on ? "★ في المفضلة" : "☆ للمفضلة";
      b.className = "chip fav" + (on ? " on" : "");
    }
    paint();
    b.onclick = function () {
      var on = toggleFav(kind, id); paint();
      toast(on ? "أُضيف إلى المفضلة" : "أُزيل من المفضلة");
    };
    return b;
  }

  /* ---------------- سجل القراءة وآخر عنصر ---------------- */
  function getReads() {
    try { var o = JSON.parse(localStorage.getItem("reads") || "{}"); return (o && typeof o === "object" && !Array.isArray(o)) ? o : {}; }
    catch (e) { return {}; }
  }
  function isRead(k) { return !!getReads()[k]; }
  function toggleRead(k) {
    var o = getReads(), on;
    if (o[k]) { delete o[k]; on = false; } else { o[k] = Date.now(); on = true; }
    try { localStorage.setItem("reads", JSON.stringify(o)); } catch (e) {}
    return on;
  }
  function readCount() { return Object.keys(getReads()).filter(function (k) { return ITEMS[k]; }).length; }
  function getLastItem() {
    try {
      var o = JSON.parse(localStorage.getItem("lastItem") || "null");
      if (o && typeof o.k === "string" && ITEMS[o.k]) return { k: o.k, t: +o.t || 0, pct: +o.pct || 0 };
    } catch (e) {}
    return null;
  }
  function setLastItem(k, pct) {
    try { localStorage.setItem("lastItem", JSON.stringify({ k: k, t: Date.now(), pct: pct || 0 })); } catch (e) {}
  }

  /* ---------------- النسخ الاحتياطي ---------------- */
  // يُنسخ تقدّمك وإعداداتك فقط (لا مفاتيح ولا كلمات سر ولا ذاكرة مؤقتة)
  var BK_OK = /^(cfg|favs|hifz|tasbih|tsvib|hijriAdj|hijriAdjBase|pins|lastrec|scanzoom|reads|lastItem|mine|tscustom|splitMode|splitLast|elFav|elProg|elBm|elFlag|elHist|elRead|elQuotes|elStat|elGoal|elLst|ibList|ibLog|rjS|prCity|elHl|elHlC|elHlT|elNotes|elGrp|elLog|elTm|homeCfg|nahjFav|elMode|elGlass|pos:.+|bm:.+)$/;
  function backupText() {
    var d = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (BK_OK.test(k)) d[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return JSON.stringify({ app: "duas", v: 1, t: new Date().toISOString(), data: d });
  }
  function restoreFrom(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { throw new Error("الملف غير صالح"); }
    if (!o || o.app !== "duas" || !o.data || typeof o.data !== "object") throw new Error("هذا ليس ملف نسخة احتياطية لهذا التطبيق");
    var n = 0;
    Object.keys(o.data).forEach(function (k) {
      var val = o.data[k];
      if (BK_OK.test(k) && typeof val === "string" && val.length < 2000000) {
        try { localStorage.setItem(k, val); n++; } catch (e) {}
      }
    });
    if (!n) throw new Error("النسخة فارغة");
    return n;
  }
  function doRestore(text) {
    if (!confirm("سيتم دمج النسخة الاحتياطية مع بياناتك الحالية (وتستبدل المتشابه). متابعة؟")) return;
    try {
      var n = restoreFrom(text);
      toast("تم استرجاع " + n + " عنصر");
      setTimeout(function () { location.reload(); }, 900);
    } catch (e) { toast(e.message || "تعذّر الاسترجاع"); }
  }
  function saveBackupFile() {
    var text = backupText();
    var d = new Date(), fname = "duas-backup-" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + ".json";
    var P = window.Capacitor && window.Capacitor.Plugins || {};
    if (P.Filesystem && P.Share) {
      P.Filesystem.writeFile({ path: fname, data: text, directory: "CACHE", encoding: "utf8" })
        .then(function (r) { return P.Share.share({ title: "نسخة احتياطية", files: [r.uri], dialogTitle: "احفظ النسخة الاحتياطية" }); })
        .catch(function () { copyText(text); toast("تعذّر الحفظ كملف، تم نسخها كنص"); });
      return;
    }
    try {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      a.download = fname; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } catch (e) { copyText(text); }
  }

  /* ---------------- اسأل مكتبتي ---------------- */
  // يبحث فقط في ما داخل التطبيق: عناوين فهارس الكتب، ونصوص الأدعية والأحاديث. لا يؤلّف أي جواب.
  function askTok(s) { return norm(s).split(/[^\u0621-\u064a\u067e\u0686\u0698\u06af0-9a-z]+/).filter(Boolean); }
  // صيغ الكلمة بعد نزع «ال» وما يلتصق بها، والواو والفاء
  // كلمات يغيّر نزعُ الواو أو «ال» معناها
  var ASK_KEEP = /^(والد|والده|والدي|والدين|والديه|والديك|والديهما|والدته|والدتك|والدان|والدهم|اللهم|الي|اليك|اليه|الهي|الذي|التي)$/;
  // كلمات أول حرف فيها (و/ف) من أصلها، فلا يُنزع: «وجود» ليست «جود» و«فقير» ليست «قير»
  var ASK_ROOT = /^(وجود|وجوده|وجوب|وجوبه|وجوبها|وجه|وجهه|وجده|وصول|وصي|وصيه|وصيته|وصايا|وصف|وصفه|وصفته|وصفات|وفاه|وفاته|وقت|وقوع|وقار|وقاص|وقف|ولد|ولده|ولدي|ولاده|ولادتها|ولايه|ولاه|ولي|وليمه|وداع|ودود|وديعه|وسط|وسطه|وسعه|وسعت|وسيله|وسواس|وضع|وضوي|وطن|وعد|وعده|وعظ|وعظه|ورع|ورود|ورقه|وحده|وحي|وزن|وكيل|وكاله|واحد|وارث|واصل|فقير|فقه|فقر|فقره|فضل|فضله|فضلها|فضايل|فضايله|فضايلها|فضاله|فضيله|فعل|فعله|فعلي|فكر|فكره|فرج|فرجا|فرض|فرضا|فرق|فطر|فجر|فخر|فخره|فراس|فراسه|فنون|فلان|فتور|فتن|فتنه|فتح|فتحت|فتاوي|فدك|فوايد|فصاحته)$/;
  function askForms(t) {
    if (ASK_KEEP.test(t)) return [t];
    if (/^[\u0648\u0641]?(\u0627\u0644\u0644\u0647|\u0628\u0627\u0644\u0644\u0647|\u062a\u0627\u0644\u0644\u0647|\u0644\u0644\u0647)$/.test(t)) return t === "\u0627\u0644\u0644\u0647" ? [t] : [t, "\u0627\u0644\u0644\u0647"];
    var out = [t], m = /^[\u0648\u0641]?(?:\u0628\u0627\u0644|\u0643\u0627\u0644|\u0644\u0644|\u0627\u0644)(.{2,})$/.exec(t);
    if (m) out.push(m[1]);
    else if (t.length >= 4 && !ASK_ROOT.test(t) && (t.charAt(0) === "\u0648" || t.charAt(0) === "\u0641")) out.push(t.slice(1));
    return out;
  }
  var ASK_SYN = [["جار", "جيران"], ["رحم", "ارحام"], ["والدين", "والد", "والده", "ابوين"], ["توبه", "تايبين", "استغفار"], ["صبر", "صابرين", "صابر"], ["زياره", "زيارات", "مزار"], ["دعا", "ادعيه"], ["حسد", "حاسد"], ["رزق", "ارزاق"], ["غضب", "غيظ"]];
  // كلمة البحث -> كل صيغها، مع درجة: 2 مطابقة، 1 كلمة قريبة
  function askWant(word, useSyn) {
    var want = {}, forms = askForms(word);
    forms.forEach(function (f) { want[f] = 2; });
    if (useSyn) ASK_SYN.forEach(function (g) {
      var ng = g.map(function (x) { return norm(x); });
      if (!forms.some(function (f) { return ng.indexOf(f) >= 0; })) return;
      ng.forEach(function (x) { if (!want[x]) want[x] = 1; });
    });
    return want;
  }
  function askHit(tokForms, want) {
    var best = 0;
    for (var i = 0; i < tokForms.length; i++) {
      var fs = tokForms[i];
      for (var j = 0; j < fs.length; j++) if (want[fs[j]] > best) { best = want[fs[j]]; if (best === 2) return 2; }
    }
    return best;
  }
  var askIdx = null, askIdxFor = null;
  function askPrep(s) { var t = askTok(s); return { t: t, f: t.map(askForms) }; }
  function askCatName(b) { return b.cat || "بدون تصنيف"; }
  function askIndex() {
    if (askIdx && askIdxFor === DATA) return askIdx;
    var recs = [], nToc = 0, nWithToc = 0, nText = 0, nHad = 0, nDua = 0;
    var hadith = {};
    CATS.forEach(function (c) { if (c.id === "c7") c.keys.forEach(function (k) { hadith[k] = 1; }); });
    Object.keys(ITEMS).forEach(function (k) {
      var it = ITEMS[k], isH = !!hadith[k];
      if (isH) nHad++; else nDua++;
      recs.push({ type: isH ? "hadith" : "dua", key: k, title: it.title, h: askPrep(it.title), body: askPrep(it.text) });
    });
    BOOKS.forEach(function (b) {
      var had = false;
      recs.push({ type: "book", kind: "bname", book: b, title: b.title, h: askPrep(b.title), body: askPrep(b.author || "") });
      (b.volumes || []).forEach(function (vol) {
        (vol.toc || []).forEach(function (e) {
          had = true; nToc++;
          recs.push({ type: "book", kind: "toc", book: b, vol: vol, page: e.p, title: e.t, h: askPrep(e.t) });
        });
      });
      (b.chapters || []).forEach(function (c, i) {
        recs.push({ type: "book", kind: "chap", book: b, ch: i, title: c.title, h: askPrep(c.title), body: askPrep(c.text) });
      });
      if (had) nWithToc++; else if (b.chapters && b.chapters.length) nText++;
    });
    askIdx = { recs: recs, books: BOOKS.length, withToc: nWithToc, withText: nText, toc: nToc, hadith: nHad, dua: nDua };
    askIdxFor = DATA;
    return askIdx;
  }
  // كلمات السؤال التي لا تدخل بالبحث («شنو فضل الصبر» -> «فضل الصبر»)
  var ASK_STOP = /^(ما|هو|هي|هل|شنو|شلون|كيف|ماذا|ليش|لماذا|اريد|عن|في|من)$/;
  function askWords(q, exact) {
    var all = askTok(q);
    if (exact) return all;
    var keep = all.filter(function (w) { return !ASK_STOP.test(w); });
    return keep.length ? keep : all;
  }
  // درجة سجل واحد لعبارة البحث. ترجع null إذا ما طابق
  function askScore(r, words, wants, exact) {
    var i, j, h = r.h, n = words.length;
    if (exact) {
      var seq = function (p) {
        for (var a = 0; a + n <= p.t.length; a++) {
          for (j = 0; j < n; j++) if (askHit([p.f[a + j]], wants[j]) !== 2) break;
          if (j === n) return a;
        }
        return -1;
      };
      var at = seq(h);
      if (at === 0 && h.t.length === n) return { s: 100, where: "title" };
      if (at === 0) return { s: 80, where: "title" };
      if (at > 0) return { s: 60, where: "title" };
      if (r.body && seq(r.body) >= 0) return { s: 20, where: r.kind === "bname" ? "author" : "text" };
      return null;
    }
    var worst = 2, inText = false;
    for (i = 0; i < n; i++) {
      var g = askHit(h.f, wants[i]);
      if (!g && r.body) { g = askHit(r.body.f, wants[i]); if (g) inText = true; }
      if (!g) return null;
      if (g < worst) worst = g;
    }
    if (inText) return { s: worst === 2 ? 20 : 15, where: r.kind === "bname" ? "author" : "text" };
    if (worst < 2) return { s: 25, where: "title" };
    var start = h.t.length >= n;
    for (i = 0; start && i < n; i++) if (askHit([h.f[i]], wants[i]) !== 2) start = false;
    if (start) return { s: h.t.length === n ? 100 : 80, where: "title" };
    return { s: 60, where: "title" };
  }
  // فرز معاني «الغيبة» تقريبياً من كلمات العنوان
  var ASK_G_PPL = /(^| )(و?ال)?(ناس|نميمه|سماع|علاج)( |$)/;
  var ASK_G_IMAM = /(^| )[وفبل]?(ال)?(امام|حجه|قايم|مهدي|صغري|كبري|وقوع|زمن|زمان|حال|منتظر)(ه|ين|ته)?( |$)/;
  function askSense(title) {
    var n = askTok(title).join(" ");
    if (ASK_G_PPL.test(n)) return "ppl";
    if (ASK_G_IMAM.test(n)) return "imam";
    return "";
  }
  function askIsGhiba(words) { return words.length === 1 && askForms(words[0]).indexOf("غيبه") >= 0; }
  // st: {q,type,exact,syn,book,author,cat,sense}
  function askSearch(st) {
    var words = askWords(st.q || "", st.exact);
    if (!words.length || words.join("").length < 2) return { words: [], list: [], sense: false };
    var wants = words.map(function (w) { return askWant(w, st.syn && !st.exact); });
    var idx = askIndex(), out = [], ghiba = askIsGhiba(words);
    idx.recs.forEach(function (r, order) {
      if (st.type && st.type !== "all" && r.type !== st.type) return;
      if ((st.book || st.author || st.cat) && r.type !== "book") return;
      if (st.book && r.book.id !== st.book) return;
      if (st.author && r.book.author !== st.author) return;
      if (st.cat && askCatName(r.book) !== st.cat) return;
      var m = askScore(r, words, wants, st.exact);
      if (!m) return;
      if (ghiba && st.sense && askSense(r.title) !== st.sense) return;
      out.push({ r: r, s: m.s, where: m.where, o: order });
    });
    out.sort(function (a, b) { return b.s - a.s || a.o - b.o; });
    return { words: words, list: out, sense: ghiba };
  }
  // «هل تقصد»: أقرب كلمة موجودة فعلاً في العناوين
  function askDist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function askSuggest(q) {
    var words = askTok(q);
    if (!words.length) return "";
    var voc = {};
    askIndex().recs.forEach(function (r) { r.h.f.forEach(function (fs) { var f = fs[fs.length - 1]; if (f.length >= 3) voc[f] = (voc[f] || 0) + 1; }); });
    var changed = false, out = words.map(function (w) {
      var forms = askForms(w), base = forms[forms.length - 1];
      if (voc[base] || base.length < 3) return w;
      var max = base.length >= 6 ? 2 : 1, best = "", bd = max + 1, bn = 0;
      Object.keys(voc).forEach(function (v) {
        var d = askDist(base, v, max);
        if (d < bd || (d === bd && voc[v] > bn)) { bd = d; best = v; bn = voc[v]; }
      });
      if (!best || bd > max) return w;
      changed = true;
      return w.slice(0, w.length - base.length) + best;
    });
    return changed ? out.join(" ") : "";
  }

  function ftShard(k, n) {
    var h = 2166136261, i;
    for (i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0; }
    return h % n;
  }
  /* ftindex-end */

  // ----- البحث داخل صفحات الكتب المصوّرة (فهرس كلمات من قراءة آلية، يُنزّل منه الجزء المطلوب فقط) -----
  var FT_BASE = REMOTE_URL.replace(/\/main\/[^\/]*$/, "/search-index/");
  var ftMetaP = null, ftMem = {};
  function ftGet(path, key) {
    function stored() { return idbDo("readonly", function (s) { return s.get(key); }).then(function (x) { return x || null; }, function () { return null; }); }
    function net() {
      var ctrl = window.AbortController ? new AbortController() : null;
      var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
      return fetch(FT_BASE + path, ctrl ? { signal: ctrl.signal, cache: "no-cache" } : { cache: "no-cache" }).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.json();
      }).then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
    }
    function keep(j) { idbDo("readwrite", function (s) { s.put(j, key); }).then(null, function () {}); return j; }
    return { stored: stored, net: net, keep: keep };
  }
  function ftMeta() {
    if (ftMetaP) return ftMetaP;
    var g = ftGet("meta.json", "ft:meta");
    ftMetaP = g.net().then(function (m) {
      if (!m || !m.vols || !m.n) throw new Error("meta");
      return g.keep(m);
    }).catch(function (e) {
      return g.stored().then(function (m) { if (m) return m; throw e; });
    });
    ftMetaP.catch(function () { ftMetaP = null; });
    return ftMetaP;
  }
  function ftLoad(m, n) {
    var key = "ft:" + m.built + ":" + m.pages + ":" + n;
    if (ftMem[key]) return Promise.resolve(ftMem[key]);
    var g = ftGet("s/" + n + ".json", key);
    return g.stored().then(function (j) { return j || g.net().then(g.keep); }).then(function (j) { ftMem[key] = j; return j; });
  }
  // صفحات تحتوي كل الكلمات (أو إحدى صيغها). ترجع {books:[{id,pages:[{vol,i}]}], total}
  function ftSearch(words, useSyn, filt) {
    return ftMeta().then(function (m) {
      var common = {}; m.common.forEach(function (w) { common["$" + w] = 1; });
      var groups = [];
      words.forEach(function (w) {
        if (w.length < 2 || /[0-9]/.test(w)) return; // الأرقام غير مفهرسة
        // مفاتيح الفهرس هي الصيغة المجرّدة فقط، فلا داعي لتنزيل غيرها
        var keys = Object.keys(askWant(w, useSyn)).filter(function (k) { var f = askForms(k); return f[f.length - 1] === k; });
        if (keys.some(function (k) { return common["$" + k]; })) return; // كلمة شائعة جداً لا تميّز صفحة
        groups.push(keys);
      });
      if (!groups.length) return { books: [], total: 0, common: true, meta: m };
      return Promise.all(groups.map(function (keys) {
        return Promise.all(keys.map(function (k) {
          return ftLoad(m, ftShard(k, m.n)).then(function (sh) {
            var s = sh["$" + k], out = [], prev = 0;
            if (typeof s === "string") s.split(".").forEach(function (d) { prev += parseInt(d, 36); out.push(prev); });
            return out;
          });
        })).then(function (lists) {
          var set = {};
          lists.forEach(function (l) { l.forEach(function (g) { set[g] = 1; }); });
          return set;
        });
      })).then(function (sets) {
        var hits = Object.keys(sets[0]).map(Number).filter(function (g) {
          return sets.every(function (s) { return s[g]; });
        }).sort(function (a, b) { return a - b; });
        var books = [], byId = {}, vi = 0, start = 0, total = 0;
        hits.forEach(function (g) {
          while (vi < m.vols.length && g >= start + m.vols[vi][2]) { start += m.vols[vi][2]; vi++; }
          if (vi >= m.vols.length) return;
          var bk = findBook(m.vols[vi][0]);
          if (!bk) return;
          if (filt.book && bk.id !== filt.book) return;
          if (filt.author && bk.author !== filt.author) return;
          if (filt.cat && askCatName(bk) !== filt.cat) return;
          var vol = bk.volumes.filter(function (x) { return x.id === m.vols[vi][1]; })[0];
          if (!vol || g - start >= vol.pages) return;
          if (!byId["$" + bk.id]) { byId["$" + bk.id] = { book: bk, pages: [], weak: m.weak.indexOf(bk.id) >= 0 }; books.push(byId["$" + bk.id]); }
          byId["$" + bk.id].pages.push({ vol: vol, i: g - start });
          total++;
        });
        books.sort(function (a, b) { return b.pages.length - a.pages.length; });
        return { books: books, total: total, meta: m };
      });
    });
  }

  function ftDraw(box, st, words, done) {
    var wrap = el("div", "askft");
    box.appendChild(wrap);
    wrap.appendChild(el("div", "sec", "📖 داخل صفحات الكتب"));
    if (st.exact) { wrap.appendChild(el("p", "note asknote", "«العبارة كاملة» تشتغل على العناوين والنصوص المكتوبة فقط. ألغها حتى تبحث داخل صفحات الكتب.")); if (done) done(); return; }
    var msg = el("div", "askcount", "جاري البحث داخل الصفحات…");
    wrap.appendChild(msg);
    ftSearch(words, st.syn, st).then(function (res) {
      if (!wrap.isConnected) return; // تغيّر البحث
      if (res.common) { msg.textContent = "الكلمة شائعة جداً بالكتب؛ أضف كلمة ثانية حتى يبحث داخل الصفحات."; return; }
      msg.textContent = res.total ? res.total + " صفحة في " + res.books.length + " كتاب — صفحات فيها " + (words.length > 1 ? "كل الكلمات" : "الكلمة") : "ما لقينا صفحة بهاي الكلمات. القراءة الآلية قد تفوّت مواضع.";
      wrap.appendChild(el("p", "note asknote", "النص مقروء آلياً من صور الصفحات، فقد يفوته موضع أو يطلّع صفحة غلط. المرجع هو صورة الصفحة نفسها. القرآن الكريم غير مشمول هنا."));
      var shown = st.ftn || 10;
      var list = el("div", "list");
      wrap.appendChild(list);
      function card(g) {
        var c = el("div", "askc askbook");
        var h = el("span", "askc-h");
        h.appendChild(el("span", "askb in", "داخل الصفحات"));
        h.appendChild(el("span", "askt", g.pages.length + " صفحة"));
        c.appendChild(h);
        c.appendChild(el("span", "askc-t", g.book.title));
        if (g.weak) c.appendChild(el("span", "askc-m askweak", "⚠ صور هذا الكتاب تُقرأ بصعوبة، فالنتائج فيه ناقصة."));
        var pr = el("div", "askpg");
        var open = st.ftOpen && st.ftOpen[g.book.id];
        var max = open ? Math.min(g.pages.length, open) : 8;
        g.pages.slice(0, max).forEach(function (p) {
          var pg = i2p(p.vol, p.i);
          var b = el("button", "chip", (g.book.volumes.length > 1 ? p.vol.title + " · " : "") + "ص " + pg);
          b.onclick = function () {
            askRemember(st.q);
            askOpen({ r: { type: "book", kind: "toc", book: g.book, vol: p.vol, page: pg, title: "«" + st.q.trim() + "»" } }, p.i);
          };
          pr.appendChild(b);
        });
        c.appendChild(pr);
        if (g.pages.length > max) {
          var mb = el("button", "chip askmorep", "صفحات أكثر (" + (g.pages.length - max) + ")");
          mb.onclick = function () {
            if (!st.ftOpen) st.ftOpen = {};
            st.ftOpen[g.book.id] = max + 40;
            list.replaceChild(card(g), c);
          };
          c.appendChild(mb);
        }
        return c;
      }
      res.books.slice(0, shown).forEach(function (g) { list.appendChild(card(g)); });
      if (res.books.length > shown) {
        var more = el("button", "chip askmore", "كتب أكثر (" + (res.books.length - shown) + ")");
        more.onclick = function () { var y = window.pageYOffset; st.ftn = shown + 20; wrap.parentNode.removeChild(wrap); ftDraw(box, st, words, function () { window.scrollTo(0, y); }); };
        wrap.appendChild(more);
      }
      if (done) done();
    }).catch(function () {
      if (!wrap.isConnected) return;
      msg.textContent = "البحث داخل الصفحات يحتاج إنترنت أول مرة لكل كلمة. نتائج العناوين والنصوص تشتغل بدون نت.";
      var again = el("button", "chip", "إعادة المحاولة");
      again.onclick = function () { wrap.parentNode.removeChild(wrap); ftDraw(box, st, words); };
      wrap.appendChild(again);
      if (done) done();
    });
  }

  function askHist() { var a = elJ("askHist", []); return Array.isArray(a) ? a.filter(function (x) { return typeof x === "string"; }) : []; }
  function askRemember(q) {
    q = (q || "").trim().slice(0, 80);
    if (askTok(q).join("").length < 2) return;
    var a = askHist().filter(function (x) { return x !== q; });
    a.unshift(q);
    elJS("askHist", a.slice(0, 8));
  }
  function askOpen(x, at) {
    var r = x.r;
    if (r.type !== "book") { go({ type: "item", key: r.key }); return; }
    var b = r.book;
    if (r.kind === "bname") { openBook(b.id); return; }
    bookNotice(b);
    if (r.kind === "chap") { go({ type: "book", id: b.id, jump: r.ch }); return; }
    var vol = r.vol, pg = Math.max(0, Math.min(vol.pages - 1, at !== undefined ? at : p2i(vol, r.page)));
    var from = stack[stack.length - 1];
    isDown(b, vol).then(function (ok) {
      if (stack[stack.length - 1] !== from) return; // غيّر المستخدم الصفحة أثناء الفحص
      if (ok) go({ type: "vol", id: b.id, vol: vol.id, jump: pg });
      else go({ type: "book", id: b.id, want: { vol: vol.id, i: pg, page: r.page, title: r.title } });
    });
  }

  function askCard(x) {
    var r = x.r, b = el("button", "askc" + (x.s >= 100 ? " top" : ""));
    var tag = r.type === "hadith" ? "حديث" : r.type === "dua" ? "دعاء وزيارة" : r.kind === "bname" ? "كتاب" : "";
    var badge = x.where === "text" ? "داخل النص" : x.where === "author" ? "اسم المؤلف" : r.kind === "toc" ? "عنوان فهرس" : "في العنوان";
    var head = el("span", "askc-h");
    head.appendChild(el("span", "askb" + (x.where === "text" ? " in" : ""), badge));
    if (tag) head.appendChild(el("span", "askt", tag));
    b.appendChild(head);
    b.appendChild(el("span", "askc-t", r.title));
    var meta = "";
    if (r.kind === "toc") meta = r.book.title + (r.book.volumes.length > 1 ? " · " + r.vol.title : "") + " · صفحة " + r.page;
    else if (r.kind === "chap") meta = r.book.title;
    else if (r.kind === "bname") meta = r.book.author || "";
    if (meta) b.appendChild(el("span", "askc-m", meta));
    b.onclick = function () { askRemember(askCur.q); askOpen(x); };
    return b;
  }

  var askCur = null;
  function renderAsk(v) {
    titleEl.textContent = "اسأل مكتبتي";
    if (!v.st) v.st = { q: "", type: "all", exact: false, syn: true, book: "", author: "", cat: "", sense: "", limit: 30 };
    var st = v.st; askCur = st;
    var idx = askIndex();
    var hero = el("div", "askhero");
    hero.appendChild(el("div", "askorn", "✦ ❖ ✦"));
    hero.appendChild(el("div", "asks", "من تراث أهل البيت (عليهم السلام)"));
    hero.appendChild(el("div", "asks2", "الكتب والأحاديث والأدعية والزيارات بمكان واحد"));
    viewEl.appendChild(hero);
    var bar = el("div", "askbar");
    var input = el("input", "search askin");
    input.type = "search"; input.value = st.q; input.maxLength = 80;
    input.placeholder = "اكتب موضوعاً: الصبر، التوبة، الوالدين...";
    input.setAttribute("enterkeyhint", "search");
    var fb = el("button", "chip askf", "⚙ تصفية");
    bar.appendChild(input); bar.appendChild(fb);
    viewEl.appendChild(bar);
    var box = el("div", "askbox");
    viewEl.appendChild(box);
    var timer = null;

    function setQ(q) { st.q = q; st.sense = ""; st.limit = 30; st.ftn = 0; st.ftOpen = null; input.value = q; draw(); window.scrollTo(0, 0); }
    function chip(label, on, fn) { var c = el("button", "chip" + (on ? " on" : ""), label); c.onclick = fn; return c; }
    function row(chips) { var w = el("div", "askrow"); chips.forEach(function (c) { w.appendChild(c); }); return w; }
    function filtered() { return st.exact || !st.syn || st.book || st.author || st.cat; }
    function filterNote() {
      var p = [];
      if (st.exact) p.push("العبارة كاملة");
      if (!st.syn) p.push("بدون الكلمات القريبة");
      if (st.book) { var b = findBook(st.book); if (b) p.push(b.title); }
      if (st.author) p.push(st.author);
      if (st.cat) p.push(st.cat);
      return p.join(" · ");
    }
    function clearFilters() { st.exact = false; st.syn = true; st.book = ""; st.author = ""; st.cat = ""; st.limit = 30; }

    function home() {
      var g = el("div", "askstats");
      [[idx.books, "كتاباً"], [idx.hadith, "حديثاً"], [idx.dua, "دعاءً وزيارة"], [idx.toc, "عنوان فهرس"]].forEach(function (p) {
        var c = el("div", "asks-c"); c.appendChild(el("b", null, String(p[0]))); c.appendChild(el("span", null, p[1])); g.appendChild(c);
      });
      box.appendChild(g);
      var h = askHist();
      if (h.length) {
        box.appendChild(el("div", "sec", "آخر ما بحثت عنه"));
        var cl = chip("مسح", false, function () { elJS("askHist", []); draw(); });
        cl.className += " askclr";
        box.appendChild(row(h.map(function (q) { return chip(q, false, function () { setQ(q); }); }).concat([cl])));
      }
      box.appendChild(el("div", "sec", "جرّب"));
      box.appendChild(row(["الصبر", "التوبة", "الوالدين", "الرزق", "الغيبة", "صلة الرحم"].map(function (q) { return chip(q, false, function () { setQ(q); }); })));
      var rest = idx.books - idx.withToc;
      var note = idx.books + " كتاباً بالتطبيق: " + idx.withToc + " منها بيها فهرس ينبحث بعناوينه" +
        (rest ? "، و" + (rest === 1 && idx.withText === 1 ? "كتاب واحد بلا فهرس صفحات وينبحث بنصّه" : rest + " بلا فهرس صفحات") : "") + ".";
      var hn = el("div", "askhon");
      hn.appendChild(el("p", null, note));
      hn.appendChild(el("p", null, "البحث يشمل عناوين الفهارس، ونصوص الأدعية والزيارات والأحاديث، وداخل صفحات الكتب المصوّرة بقراءة آلية قد تفوّت مواضع (عدا القرآن الكريم). بحث الصفحات يحتاج إنترنت أول مرة لكل كلمة."));
      hn.appendChild(el("p", null, "ما يؤلّف جواباً ولا يفتي، ويفتحلك المصدر نفسه. ووجود الرواية بالكتاب لا يعني صحتها."));
      box.appendChild(hn);
    }

    function draw() {
      box.textContent = "";
      fb.className = "chip askf" + (filtered() ? " on" : "");
      if (!st.q.trim()) { home(); return; }
      var res = askSearch(st);
      if (!res.words.length) { box.appendChild(el("div", "empty", "اكتب حرفين على الأقل")); return; }
      box.appendChild(row([["all", "الكل"], ["book", "الكتب"], ["hadith", "الأحاديث"], ["dua", "الأدعية والزيارات"]].map(function (t) {
        return chip(t[1], st.type === t[0], function () { st.type = t[0]; st.limit = 30; if (t[0] !== "all" && t[0] !== "book") { st.book = ""; st.author = ""; st.cat = ""; } draw(); });
      })));
      if (filtered()) {
        var fn = el("div", "askfn");
        fn.appendChild(el("span", null, "تصفية: " + filterNote()));
        fn.appendChild(chip("إلغاء", false, function () { clearFilters(); draw(); }));
        box.appendChild(fn);
      }
      if (res.sense) {
        box.appendChild(el("div", "sec", "شنو تقصد بالغيبة؟"));
        box.appendChild(row([["", "كل المعاني"], ["ppl", "غيبة الناس"], ["imam", "غيبة الإمام"]].map(function (s) {
          return chip(s[1], st.sense === s[0], function () { st.sense = s[0]; st.limit = 30; draw(); });
        })));
        box.appendChild(el("p", "note asknote", "الفرز تقريبي حسب كلمات العنوان، وبعض العناوين تطلع بس تحت «كل المعاني»."));
      }
      if (!res.list.length) {
        box.appendChild(el("div", "empty", "ما لقينا نتيجة بعناوين الفهارس ولا بنصوص الأدعية والأحاديث" + (filtered() || st.type !== "all" || st.sense ? " ضمن هاي التصفية" : "") + "."));
        var sg = askSuggest(st.q), probe = {}, k;
        for (k in st) probe[k] = st[k];
        probe.q = sg;
        if (sg && askSearch(probe).list.length) box.appendChild(row([chip("هل تقصد: " + sg + "؟", false, function () { setQ(sg); })]));
        pagesPart(res.words);
        return;
      }
      var said = res.words.join(" "), typed = askTok(st.q).join(" ");
      box.appendChild(el("div", "askcount", "النتائج: " + res.list.length + (said !== typed ? " — بحثت عن: " + said : "")));
      var list = el("div", "list");
      res.list.slice(0, st.limit).forEach(function (x) { list.appendChild(askCard(x)); });
      box.appendChild(list);
      if (res.list.length > st.limit) {
        var more = el("button", "chip askmore", "عرض المزيد (" + (res.list.length - st.limit) + ")");
        more.onclick = function () { st.limit += 30; var y = window.pageYOffset; draw(); window.scrollTo(0, y); };
        box.appendChild(more);
      }
      pagesPart(res.words);
    }
    function pagesPart(words) {
      if ((st.type !== "all" && st.type !== "book") || st.sense) { restoreY(); return; }
      ftDraw(box, st, words, restoreY);
    }
    var wantY = v.y || 0;
    function restoreY() {
      if (!wantY) return;
      var y = wantY; wantY = 0;
      setTimeout(function () { if (stack[stack.length - 1] === v) window.scrollTo(0, y); }, 0);
    }

    function filterSheet() {
      closeSheet();
      sheetEl = el("div", "sheet");
      sheetEl.onclick = function (e) { if (e.target === sheetEl) closeSheet(); };
      var panel = el("div", "panel");
      var head = el("div", "ph");
      head.appendChild(el("strong", null, "تصفية النتائج"));
      var x = el("button", "chip", "إغلاق"); x.onclick = closeSheet; head.appendChild(x);
      panel.appendChild(head);
      var body = el("div", "pl askfs");
      function check(label, val) {
        var l = el("label", "askck"), c = el("input"); c.type = "checkbox"; c.checked = val;
        l.appendChild(c); l.appendChild(el("span", null, label)); body.appendChild(l); return c;
      }
      var ex = check("العبارة كاملة (بحث دقيق)", st.exact), sy = check("يشمل الكلمات القريبة", st.syn);
      function pick(label, values, cur) {
        body.appendChild(el("div", "sec", label));
        var s = el("select", "search asksel");
        var o0 = el("option", null, "الكل"); o0.value = ""; s.appendChild(o0);
        values.forEach(function (p) { var o = el("option", null, p[1]); o.value = p[0]; s.appendChild(o); });
        s.value = cur; body.appendChild(s); return s;
      }
      function uniq(f) {
        var seen = {}, a = [];
        BOOKS.forEach(function (b) { var k = f(b); if (k && !seen["$" + k]) { seen["$" + k] = 1; a.push([k, k]); } });
        return a.sort(function (p, q) { return p[1].localeCompare(q[1], "ar"); });
      }
      var bs = pick("حسب الكتاب", BOOKS.map(function (b) { return [b.id, b.title]; }).sort(function (p, q) { return p[1].localeCompare(q[1], "ar"); }), st.book);
      var as = pick("حسب المؤلف", uniq(function (b) { return b.author; }), st.author);
      var cs = pick("حسب القسم", uniq(askCatName), st.cat);
      var ok = el("button", "askgo", "اعرض النتائج");
      ok.onclick = function () {
        st.exact = ex.checked; st.syn = sy.checked; st.book = bs.value; st.author = as.value; st.cat = cs.value; st.limit = 30;
        if ((st.book || st.author || st.cat) && (st.type === "hadith" || st.type === "dua")) st.type = "all";
        closeSheet(); draw(); window.scrollTo(0, 0);
      };
      body.appendChild(ok);
      panel.appendChild(body);
      sheetEl.appendChild(panel);
      document.body.appendChild(sheetEl);
    }

    fb.onclick = filterSheet;
    input.addEventListener("input", function () {
      st.q = input.value; st.sense = ""; st.limit = 30; st.ftn = 0; st.ftOpen = null;
      clearTimeout(timer);
      timer = setTimeout(function () { if (stack[stack.length - 1] === v) draw(); }, 220);
    });
    input.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      clearTimeout(timer); st.q = input.value; askRemember(st.q); draw(); input.blur();
    });
    draw();
    if (!st.q.trim()) restoreY();
  }

  /* ---------------- التنقل ---------------- */
  var stack = [{ type: "home" }];
  var query = "";

  function go(v) {
    var prevV = stack[stack.length - 1];
    if (isReader(prevV)) savePos();
    if (prevV.type === "ask") prevV.y = window.pageYOffset;
    stack.push(v); render(); window.scrollTo(0, 0);
  }
  function isReader(v) { return v.type === "book" || v.type === "vol"; }
  function goBack() {
    var bko = document.querySelector(".elwarn[data-bk],.elsheetov[data-bk]"); if (bko) { bko.remove(); return true; }
    if (document.body.classList.contains("np-open")) { closeNP(); return true; }
    if (sheetEl) { closeSheet(); return true; }
    if (stack.length > 1) {
      if (isReader(stack[stack.length - 1])) savePos();
      stack.pop(); render(); return true;
    }
    return false;
  }

  function render() {
    try { var ob = document.querySelector(".elselbar"); if (ob) ob.remove(); } catch (e) {}
    var v = stack[stack.length - 1];
    viewEl.textContent = "";
    elReaderCleanup();
    destroySplit();
    if (io) { io.disconnect(); io = null; }
    btnBack.hidden = stack.length <= 1;
    if (v.type === "home") renderHome();
    else if (v.type === "cat") renderCat(v);
    else if (v.type === "item") renderItem(v);
    else if (v.type === "settings") renderSettings();
    else if (v.type === "lib") renderLib();
    else if (v.type === "ask") renderAsk(v);
    else if (v.type === "nahj") renderNahj(v);
    else if (v.type === "life") renderLife(v);
    else if (v.type === "lifech") renderLifeCh(v);
    else if (v.type === "nahjtx") renderNahjTx(v);
    else if (v.type === "favs") renderFavs();
    else if (v.type === "book") renderBook(v);
    else if (v.type === "vol") renderScan(v);
    else if (v.type === "tasbih") renderTasbih();
    else if (v.type === "hifz") renderHifz();
    else if (v.type === "listen") renderListenHub(v);
    else if (v.type === "lat") renderListenHub({ type: "listen", tab: "l" });
    else if (v.type === "cal") renderCal();
    else if (v.type === "mine") renderMine();
    else if (v.type === "mineEdit") renderMineEdit(v);
    else if (v.type === "elib") renderElib(v);
    else if (v.type === "elibBook") renderElibBook(v);
    else if (v.type === "elibDl") renderElDl();
    else if (v.type === "elibPdf") renderElibPdf(v);
    else if (v.type === "elibFav") renderElFav();
    else if (v.type === "elibQ") renderElQ();
    else if (v.type === "elibLists") renderElLists(v);
    else if (v.type === "elibQuotes") renderElQuotes();
    else if (v.type === "elibStats") renderElStats();
    else if (v.type === "prayer") renderPrayer();
    else if (v.type === "rjourney") renderRjourney();
    else if (v.type === "ibadat") renderIbadat();
    else if (v.type === "elibNotes") renderElNotes(v);
    else if (v.type === "homeCfg") renderHomeCfg();
    updateTabs();
    applyAwake();
  }

  var TABS = [
    ["home", "الرئيسية", '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'],
    ["lib", "المكتبة", '<path d="M4 4h4v16H4zM10 4h4v16h-4zM16.5 5.5l3.5-1 3 14.500-3.500 1z" transform="translate(-1 0)"/>'],
    ["elib", "الإلكترونية", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.200 3 14.800 0 18M12 3c-3 3.200-3 14.800 0 18"/>'],
    ["listen", "الاستماع", '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.500"/><rect x="17" y="14" width="4" height="7" rx="1.500"/>'],
    ["favs", "المفضلة", '<path d="M12 3l2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9z"/>']
  ];
  var tabsEl = null;
  function tabGo(t) {
    if (sheetEl) closeSheet();
    if (isReader(stack[stack.length - 1])) savePos();
    stack = [{ type: "home" }];
    if (t !== "home") stack.push({ type: t });
    render(); window.scrollTo(0, 0);
  }
  function updateTabs() {
    var v = stack[stack.length - 1], show = ["home", "lib", "elib", "elibDl", "elibFav", "elibQ", "elibLists", "elibQuotes", "elibStats", "elibNotes", "homeCfg", "ibadat", "rjourney", "prayer", "listen", "favs", "cal", "tasbih", "hifz", "mine", "lat", "ask"].indexOf(v.type) >= 0;
    if (!tabsEl) {
      tabsEl = el("nav"); tabsEl.id = "tabs";
      var pill = el("div", "tpill");
      TABS.forEach(function (t) {
        var b = el("button", "tab"); b.dataset.t = t[0];
        b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + t[2] + "</svg><span>" + t[1] + "</span>";
        b.onclick = function () { tabGo(t[0]); };
        pill.appendChild(b);
      });
      var sb = el("button", "tsearch"); sb.setAttribute("aria-label", "بحث");
      sb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
      sb.onclick = function () { tabGo("home"); var i = document.querySelector(".search"); if (i) i.focus(); };
      tabsEl.appendChild(pill); tabsEl.appendChild(sb);
      document.body.appendChild(tabsEl);
    }
    tabsEl.hidden = !show;
    document.body.classList.toggle("has-tabs", show);
    Array.prototype.forEach.call(tabsEl.querySelectorAll(".tab"), function (b) { b.classList.toggle("on", b.dataset.t === (/^elib/.test(v.type) ? "elib" : v.type)); });
  }



  /* ---------------- العرض المزدوج (صفحتان معاً) ---------------- */
  var SPLIT = { el: null, io: null, body: null, b: null, v: null, zoom: 100 };
  function splitMode() { return 0; } /* وضع التقسيم أُلغي */
  function setSplitMode(n) { try { localStorage.setItem("splitMode", String(n)); } catch (e) {} }
  function spCur() {
    if (!SPLIT.body || !SPLIT.v) return 0;
    var ch = SPLIT.body.children, top = SPLIT.body.scrollTop, i;
    for (i = 0; i < ch.length; i++) if (ch[i].offsetTop + ch[i].offsetHeight > top + 5) return i;
    return 0;
  }
  function spSave() {
    if (!SPLIT.b || !SPLIT.v) return;
    try { localStorage.setItem("splitLast", JSON.stringify({ b: SPLIT.b.id, v: SPLIT.v.id, i: spCur() })); } catch (e) {}
  }
  function destroySplit() {
    spSave();
    if (SPLIT.io) { SPLIT.io.disconnect(); SPLIT.io = null; }
    if (SPLIT.el) { SPLIT.el.remove(); SPLIT.el = null; }
    SPLIT.body = null;
    document.body.classList.remove("sp-v", "sp-h");
  }
  function spLoad(b, v, idx) {
    SPLIT.b = b; SPLIT.v = v;
    if (SPLIT.io) { SPLIT.io.disconnect(); }
    SPLIT.body.textContent = "";
    SPLIT.title.textContent = b.title + " – " + v.title;
    var pgs = [];
    for (var i = 0; i < v.pages; i++) {
      var d = el("div", "spage"); d.style.aspectRatio = String(v.dims[i] || 0.7); d.style.width = SPLIT.zoom + "%"; d.dataset.i = i;
      pgs.push(d); SPLIT.body.appendChild(d);
    }
    SPLIT.io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var d = e.target;
        if (e.isIntersecting) {
          if (d.firstChild || d._ld) return; d._ld = true;
          idbDo("readonly", function (s) { return s.get(vkey(b, v) + d.dataset.i); }).then(function (bl) {
            d._ld = false; if (!bl || d.firstChild || SPLIT.v !== v) return;
            var im = new Image(); im.alt = ""; im.src = d._url = URL.createObjectURL(bl); d.appendChild(im);
          }, function () { d._ld = false; });
        } else if (d.firstChild) {
          d.removeChild(d.firstChild); if (d._url) { URL.revokeObjectURL(d._url); d._url = null; }
        }
      });
    }, { root: SPLIT.body, rootMargin: "2500px 0px" });
    pgs.forEach(function (p) { SPLIT.io.observe(p); });
    setTimeout(function () { if (pgs[idx]) SPLIT.body.scrollTop = pgs[idx].offsetTop; }, 50);
    spSave();
  }
  function spPick() {
    closeSheet();
    sheetEl = el("div", "sheet");
    sheetEl.onclick = function (e) { if (e.target === sheetEl) closeSheet(); };
    var panel = el("div", "panel"), head = el("div", "ph");
    head.appendChild(el("strong", null, "اختر الكتاب للعرض الثاني"));
    var x = el("button", "chip", "إغلاق"); x.onclick = closeSheet; head.appendChild(x); panel.appendChild(head);
    var list = el("div", "pl"); panel.appendChild(list);
    list.appendChild(el("div", "pgroup", "الكتب المنزّلة فقط"));
    BOOKS.forEach(function (b) {
      if (b.kind !== "scan") return;
      (b.volumes || []).forEach(function (v) {
        isDown(b, v).then(function (ok) {
          if (!ok) return;
          var r = el("button", "pi"); r.appendChild(el("span", null, b.title + (b.volumes.length > 1 ? " – " + v.title : "")));
          r.onclick = function () { closeSheet(); spLoad(b, v, 0); };
          list.appendChild(r);
        });
      });
    });
    sheetEl.appendChild(panel); document.body.appendChild(sheetEl);
  }
  function buildSplit() {
    var mode = splitMode(); if (!mode) return;
    document.body.classList.add(mode === 1 ? "sp-v" : "sp-h");
    var pane = el("div", "splitpane " + (mode === 1 ? "v" : "h")); SPLIT.el = pane;
    if (mode === 2) pane.style.top = ($("bar").offsetHeight) + "px";
    var head = el("div", "sp-head");
    SPLIT.title = el("span", "sp-title", "اختر كتاباً للمقارنة");
    var pk = el("button", "chip", "📚"), zi = el("button", "chip", "🔍+"), zo = el("button", "chip", "🔍−");
    var inp = el("input", "sp-in"); inp.type = "number"; inp.placeholder = "ص"; inp.inputMode = "numeric";
    var gb = el("button", "chip", "اذهب"), cl = el("button", "chip", "✕");
    pk.onclick = spPick;
    function zoom(d) { SPLIT.zoom = Math.max(100, Math.min(300, SPLIT.zoom + d)); [].forEach.call(SPLIT.body.children, function (c) { c.style.width = SPLIT.zoom + "%"; }); }
    zi.onclick = function () { zoom(50); }; zo.onclick = function () { zoom(-50); };
    gb.onclick = function () {
      var n = parseInt(inp.value, 10); if (!n || !SPLIT.v) return;
      var i = Math.max(0, Math.min(SPLIT.v.pages - 1, p2i(SPLIT.v, n))), c = SPLIT.body.children[i];
      if (c) SPLIT.body.scrollTop = c.offsetTop;
    };
    cl.onclick = function () { setSplitMode(0); destroySplit(); render(); };
    [pk, zo, zi, inp, gb, cl].forEach(function (x) { head.appendChild(x); });
    pane.appendChild(SPLIT.title); pane.appendChild(head);
    SPLIT.body = el("div", "sp-body"); pane.appendChild(SPLIT.body);
    document.body.appendChild(pane);
    var last = null; try { last = JSON.parse(localStorage.getItem("splitLast") || "null"); } catch (e) {}
    var lb = last && findBook(last.b), lv = lb && lb.volumes.filter(function (x) { return x.id === last.v; })[0];
    if (lb && lv) isDown(lb, lv).then(function (ok) { if (ok) spLoad(lb, lv, last.i || 0); else spPick(); });
    else spPick();
  }

  /* ---------------- حفظ القرآن ---------------- */
  function hfGet() {
    try {
      var o = JSON.parse(localStorage.getItem("hifz") || "{}") || {};
      return { agree: !!o.agree, plan: Array.isArray(o.plan) ? o.plan : [] };
    } catch (e) { return { agree: false, plan: [] }; }
  }
  function hfSet(o) { try { localStorage.setItem("hifz", JSON.stringify(o)); } catch (e) {} }
  function todayStr() {
    var d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
  }
  function quranVol() {
    var b = findBook("quran"); return b && b.volumes && b.volumes[0] ? { b: b, v: b.volumes[0] } : null;
  }
  function surahAt(page) {
    var q = quranVol(); if (!q) return "";
    var name = "";
    q.v.toc.forEach(function (t) { if (t.p <= page) name = t.t; });
    return name;
  }
  function openQuranAt(page) {
    var q = quranVol();
    if (!q) { alert("المصحف غير موجود في المكتبة."); return; }
    isDown(q.b, q.v).then(function (ok) {
      if (!ok) { alert("حمّل المصحف أولاً من المكتبة، ثم ارجع واضغط فتح."); go({ type: "book", id: q.b.id }); return; }
      var i = Math.max(0, Math.min(q.v.pages - 1, page - q.v.off));
      go({ type: "vol", id: q.b.id, vol: q.v.id, jump: i });
    });
  }
  function renderHifz() {
    titleEl.textContent = "🕋 حفظ القرآن";
    var H = hfGet();
    if (!H.agree) {
      var c = el("div", "hf-agree");
      c.appendChild(el("div", "hf-h", "برنامج حفظ القرآن الكريم"));
      c.appendChild(el("div", "hf-p", "هذا القسم يساعدك على تنظيم حفظك: أنت تضع جدولك بنفسك (التاريخ، ومن أي صفحة إلى أي صفحة)، وتؤشّر على ما أتممته، ويظهر لك تقدمك من المصحف."));
      c.appendChild(el("div", "hf-p", "هل توافق على الدخول في برنامج حفظ القرآن؟"));
      var yes = el("button", "chip hf-yes", "✅ موافق"), no = el("button", "chip", "رجوع");
      yes.onclick = function () { H.agree = true; hfSet(H); render(); };
      no.onclick = function () { goBack(); };
      var row = el("div", "hf-btns"); row.appendChild(yes); row.appendChild(no);
      c.appendChild(row);
      viewEl.appendChild(c);
      return;
    }
    var q = quranVol(), total = q ? q.v.pages : 569;
    var seen = {};
    H.plan.forEach(function (e) { if (e.done) for (var p = e.from; p <= e.to; p++) seen[p] = 1; });
    var done = Object.keys(seen).length, pct = Math.min(100, Math.round(100 * done / total));
    var pr = el("div", "hf-prog");
    pr.appendChild(el("div", "hf-pt", "تقدّمك: " + done + " من " + total + " صفحة (" + pct + "%)"));
    var bar = el("div", "hf-bar"), fill = el("i"); fill.style.width = pct + "%"; bar.appendChild(fill); pr.appendChild(bar);
    viewEl.appendChild(pr);

    // نموذج الإضافة
    var f = el("div", "hf-form");
    f.appendChild(el("div", "hf-h", "➕ أضف مقرراً إلى جدولك"));
    var dt = el("input", "hf-in"); dt.type = "date"; dt.value = todayStr();
    var sel = el("select", "hf-in");
    var o0 = el("option", null, "اختر سورة (اختياري)"); o0.value = ""; sel.appendChild(o0);
    if (q) q.v.toc.forEach(function (t) { var o = el("option", null, t.t); o.value = t.p; sel.appendChild(o); });
    var fr = el("input", "hf-in"); fr.type = "number"; fr.min = 1; fr.max = total; fr.placeholder = "من صفحة";
    var to = el("input", "hf-in"); to.type = "number"; to.min = 1; to.max = total; to.placeholder = "إلى صفحة";
    var nt = el("input", "hf-in"); nt.type = "text"; nt.placeholder = "ملاحظة (اختياري)";
    sel.onchange = function () { if (sel.value) { fr.value = sel.value; if (!to.value) to.value = sel.value; } };
    var add = el("button", "chip hf-yes", "إضافة");
    add.onclick = function () {
      var a = parseInt(fr.value, 10), b = parseInt(to.value, 10);
      if (!dt.value) { alert("اختر التاريخ."); return; }
      if (!(a >= 1 && b >= a && b <= total)) { alert("اكتب الصفحات بشكل صحيح: من ≤ إلى، وضمن 1–" + total + "."); return; }
      H.plan.push({ id: Date.now(), d: dt.value, from: a, to: b, note: nt.value.trim(), done: false });
      hfSet(H); render();
    };
    [dt, sel, fr, to, nt, add].forEach(function (x) { f.appendChild(x); });
    viewEl.appendChild(f);

    // الجدول
    viewEl.appendChild(el("div", "fsec", "📅 جدولك (" + H.plan.length + ")"));
    if (!H.plan.length) viewEl.appendChild(el("div", "favempty", "ما عندك مقررات بعد. أضف أول مقرر من الأعلى."));
    var tdy = todayStr();
    var list = el("div", "list");
    H.plan.slice().sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.from - b.from; }).forEach(function (e) {
      var r = el("div", "hf-row" + (e.done ? " done" : (e.d < tdy ? " late" : (e.d === tdy ? " today" : ""))));
      var ck = el("button", "hf-ck", e.done ? "✔" : "○");
      ck.onclick = function () { e.done = !e.done; hfSet(H); render(); };
      var mid = el("div", "hf-mid");
      mid.appendChild(el("div", "hf-t", "صفحة " + e.from + (e.to !== e.from ? " – " + e.to : "") + (surahAt(e.from) ? " (" + surahAt(e.from) + ")" : "")));
      mid.appendChild(el("div", "hf-s", e.d + (e.d === tdy ? " · اليوم" : (!e.done && e.d < tdy ? " · متأخر" : "")) + (e.note ? " · " + e.note : "")));
      var op = el("button", "chip", "📖 فتح"); op.onclick = function () { openQuranAt(e.from); };
      var dl = el("button", "chip", "🗑"); dl.onclick = function () {
        if (confirm("حذف هذا المقرر؟")) { H.plan = H.plan.filter(function (x) { return x.id !== e.id; }); hfSet(H); render(); }
      };
      [ck, mid, op, dl].forEach(function (x) { r.appendChild(x); });
      list.appendChild(r);
    });
    viewEl.appendChild(list);
  }


  /* ---------------- الاستماع للقرآن ---------------- */
  var SURAHS = "الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس".split("|");
  var recCache = null, audioEl = null;
  function pad3(n) { return (n < 10 ? "00" : n < 100 ? "0" : "") + n; }
  function loadReciters() {
    if (recCache) return Promise.resolve(recCache);
    try { var c = JSON.parse(localStorage.getItem("recs") || "null"); if (Array.isArray(c) && c.length && c.every(function (r) { return r && typeof r.name === "string"; })) { recCache = c; return Promise.resolve(c); } } catch (e) {}
    return fetch("https://mp3quran.net/api/v3/reciters?language=ar").then(function (r) {
      if (!r.ok) throw new Error("http " + r.status); return r.json();
    }).then(function (j) {
      var out = (j.reciters || []).map(function (r) {
        return { id: r.id, name: r.name, m: (r.moshaf || []).map(function (m) {
          return { id: m.id, n: m.name, s: m.server, l: String(m.surah_list || "").split(",").map(Number).filter(Boolean) };
        }).filter(function (m) { return m.s && m.l.length; }) };
      }).filter(function (r) { return r.m.length; });
      if (!out.length) throw new Error("empty");
      recCache = out;
      try { localStorage.setItem("recs", JSON.stringify(out)); } catch (e) {}
      return out;
    });
  }
  function audKey(rid, mid, n) { return "aud:" + rid + ":" + mid + ":" + n; }
  function audGet(rid, mid, n) { return idbDo("readonly", function (s) { return s.get(audKey(rid, mid, n)); }).then(function (x) { return x || null; }, function () { return null; }); }

  /* مشغّل عام يبقى يعمل في كل الصفحات */
  var PL = { a: null, bar: null, t: null, next: null, prev: null };
  var askedN = false;
  function askNotif() {
    if (askedN) return; askedN = true;
    try {
      var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
      if (!ln) return;
      ln.checkPermissions().then(function (p) { if (p.display !== "granted") ln.requestPermissions(); });
    } catch (e) {}
  }
  function nativeMedia() {
    askNotif();
    try {
      if (!(window.NativeAudio && NativeAudio.media) || !PL.a) return;
      var a = PL.a, src = a.getAttribute("src");
      NativeAudio.media(src ? (PL.title || "") : "", PL.artist || "", !a.paused, Math.floor(a.currentTime || 0), isFinite(a.duration) ? Math.floor(a.duration) : 0);
    } catch (e) {}
  }
  window.__mc = function (c) {
    var a = PL.a; if (!a) return;
    if (c === "play") a.play(); else if (c === "pause") a.pause();
    else if (c === "next") { if (PL.next) PL.next(); } else if (c === "prev") { if (PL.prev) PL.prev(); }
    else if (c.indexOf("seek:") === 0) a.currentTime = +c.slice(5);
  };
  function nativeHold(on) { try { if (window.NativeAudio && NativeAudio.hold) NativeAudio.hold(!!on); } catch (e) {} }
  /* حفظ موضع الاستماع لكل تسجيل لاستئنافه لاحقاً */
  var APOS_MAX = 60, aposLast = 0;
  function aposAll() { try { var o = JSON.parse(localStorage.getItem("apos") || "{}"); return (o && typeof o === "object" && !Array.isArray(o)) ? o : {}; } catch (e) { return {}; } }
  function aposSave(force) {
    var a = PL.a; if (!a || !PL.rk || !a.getAttribute("src")) return;
    var now = Date.now(); if (!force && now - aposLast < 4000) return; aposLast = now;
    var t = a.currentTime, d = a.duration;
    if (!isFinite(t) || t < 0) return;
    try {
      var o = aposAll();
      if (t < 5 || (isFinite(d) && d - t < 10)) delete o[PL.rk]; else o[PL.rk] = { t: Math.floor(t), u: now };
      var ks = Object.keys(o); if (ks.length > APOS_MAX) { ks.sort(function (x, y) { return (o[x].u || 0) - (o[y].u || 0); }); ks.slice(0, ks.length - APOS_MAX).forEach(function (k) { delete o[k]; }); }
      localStorage.setItem("apos", JSON.stringify(o));
    } catch (e) {}
  }
  function ensurePlayer() {
    if (PL.a) return;
    var a = document.createElement("audio"); a.preload = "auto"; a.style.display = "none"; document.body.appendChild(a); PL.a = a;
    var bar = el("div", "gplayer"); bar.hidden = true;
    var thumb = el("img", "gp-img"); thumb.alt = ""; coverSrc(thumb, "quran");
    PL.t = el("div", "gp-t");
    var prog = el("i", "gp-prog"); var pbox = el("span", "gp-pb"); pbox.appendChild(prog);
    var pp = el("button", "gp-b", "▶"), x = el("button", "gp-b gp-x", "✕"); pp.setAttribute("aria-label", "تشغيل أو إيقاف مؤقت"); x.setAttribute("aria-label", "إغلاق المشغّل");
    pp.onclick = function (e) { e.stopPropagation(); if (a.paused) a.play(); else a.pause(); };
    x.onclick = function (e) { e.stopPropagation(); a.pause(); aposSave(true); PL.rk = null; a.removeAttribute("src"); a.load(); bar.hidden = true; nativeHold(false); nativeMedia(); closeNP(); };
    bar.onclick = function () { openNP(); };
    PL.pp = pp; PL.prog = prog;
    a.ontimeupdate = function () { syncNP(); aposSave(false); };
    a.onplay = function () { nativeHold(true); nativeMedia(); syncNP(); };
    a.onpause = function () { aposSave(true); nativeHold(false); nativeMedia(); syncNP(); };
    a.onended = function () { if (PL.rk) { try { var o = aposAll(); delete o[PL.rk]; localStorage.setItem("apos", JSON.stringify(o)); } catch (e) {} } PL.rk = null; nativeHold(false); if (PL.next) PL.next(); };
    a.onloadedmetadata = function () { if (PL.resume > 5 && isFinite(a.duration) && a.duration - PL.resume > 10) { try { a.currentTime = PL.resume; } catch (e) {} } PL.resume = 0; nativeMedia(); syncNP(); };
    [thumb, PL.t, pp, x, pbox].forEach(function (b) { bar.appendChild(b); });
    document.body.appendChild(bar); PL.bar = bar;
  }
  function fmtT(t) { if (!isFinite(t) || t < 0) t = 0; t = Math.floor(t); var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (s < 10 ? "0" : "") + s; }
  var SPEEDS = [1, 1.25, 1.5, 2, 0.75], SLEEPS = [0, 15, 30, 60], sleepI = 0, sleepTm = null;
  function svgI(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>"; }
  function buildNP() {
    if (PL.np) return;
    var a = PL.a, np = el("div", "np"); np.hidden = true;
    var top = el("div", "np-top"), cl = el("button", "np-x"); cl.innerHTML = svgI('<path d="M6 9l6 6 6-6"/>'); cl.onclick = closeNP;
    top.appendChild(cl); top.appendChild(el("span", "np-lbl", "قيد التشغيل"));
    var img = el("img", "np-cover"); img.alt = ""; coverSrc(img, "quran");
    var t = el("div", "np-t"), sb = el("div", "np-s");
    var rng = document.createElement("input"); rng.type = "range"; rng.min = 0; rng.max = 1000; rng.value = 0; rng.className = "np-r";
    rng.oninput = function () { if (a.duration) a.currentTime = a.duration * rng.value / 1000; };
    var tm = el("div", "np-times"), t1 = el("span", null, "0:00"), t2 = el("span", null, "-0:00"); tm.appendChild(t1); tm.appendChild(t2);
    var row = el("div", "np-row");
    var bk = el("button", "np-b np-sk"); bk.innerHTML = svgI('<path d="M4 12a8 8 0 1 0 3-6.200M4 4v4h4"/>') + "<b>15</b>";
    var pv = el("button", "np-b"); pv.innerHTML = svgI('<path d="M19 5v14L9 12zM5 5v14"/>');
    var pp = el("button", "np-b np-pp");
    var nx = el("button", "np-b"); nx.innerHTML = svgI('<path d="M5 5v14l10-7zM19 5v14"/>');
    var fw = el("button", "np-b np-sk"); fw.innerHTML = svgI('<path d="M20 12a8 8 0 1 1-3-6.200M20 4v4h-4"/>') + "<b>15</b>";
    bk.onclick = function () { a.currentTime = Math.max(0, a.currentTime - 15); };
    fw.onclick = function () { a.currentTime = a.currentTime + 15; };
    pv.onclick = function () { if (PL.prev) PL.prev(); };
    nx.onclick = function () { if (PL.next) PL.next(); };
    pp.onclick = function () { if (a.paused) a.play(); else a.pause(); };
    [bk, pv, pp, nx, fw].forEach(function (b) { row.appendChild(b); });
    var row2 = el("div", "np-row2");
    var sp = el("button", "np-c", "1×"), sl = el("button", "np-c", "🌙 إيقاف");
    sp.onclick = function () { var k = (SPEEDS.indexOf(a.playbackRate) + 1) % SPEEDS.length; a.playbackRate = SPEEDS[k]; sp.textContent = SPEEDS[k] + "×"; };
    sl.onclick = function () {
      sleepI = (sleepI + 1) % SLEEPS.length; clearTimeout(sleepTm);
      if (SLEEPS[sleepI]) { sleepTm = setTimeout(function () { a.pause(); sleepI = 0; sl.textContent = "🌙 إيقاف"; toast("توقّف التشغيل (مؤقّت النوم)"); }, SLEEPS[sleepI] * 60000); sl.textContent = "🌙 " + SLEEPS[sleepI] + " د"; }
      else sl.textContent = "🌙 إيقاف";
    };
    row2.appendChild(sp); row2.appendChild(sl);
    [top, img, t, sb, rng, tm, row, row2].forEach(function (c) { np.appendChild(c); });
    document.body.appendChild(np);
    PL.np = { el: np, t: t, s: sb, r: rng, t1: t1, t2: t2, pp: pp, img: img };
  }
  function openNP() { buildNP(); PL.np.el.hidden = false; document.body.classList.add("np-open"); syncNP(); }
  function closeNP() { if (PL.np) PL.np.el.hidden = true; document.body.classList.remove("np-open"); }
  function syncNP() {
    var a = PL.a; if (!a) return;
    var d = a.duration, pr = d ? a.currentTime / d : 0;
    if (PL.pp) PL.pp.textContent = a.paused ? "▶" : "⏸";
    if (PL.prog) PL.prog.style.width = (pr * 100) + "%";
    var n = PL.np; if (!n) return;
    n.t.textContent = PL.title || ""; n.s.textContent = PL.artist || "";
    n.pp.innerHTML = a.paused ? svgI('<path d="M7 4l13 8-13 8z" fill="currentColor"/>') : svgI('<path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor"/>');
    if (!n.r.matches(":active")) n.r.value = Math.round(1000 * pr);
    n.t1.textContent = fmtT(a.currentTime); n.t2.textContent = "-" + fmtT(d ? d - a.currentTime : 0);
  }
  function playerLoad(o) {
    ensurePlayer();
    var a = PL.a;
    a.onerror = null;
    if (PL.rk && a.getAttribute("src")) aposSave(true);
    PL.rk = o.rk || null; PL.resume = 0;
    if (PL.rk && !o.fresh) { var sv = aposAll()[PL.rk]; if (sv && sv.t > 5) PL.resume = sv.t; }
    a.src = o.src; PL.title = o.title; PL.artist = o.artist; PL.t.textContent = o.title + " — " + o.artist; PL.bar.hidden = false; syncNP();
    PL.next = o.next; PL.prev = o.prev;
    var p = a.play(); if (p && p.catch) p.catch(function () { toast("تعذّر التشغيل، تحقق من الإنترنت"); });
    var ms = navigator.mediaSession; if (!ms) return;
    try {
      ms.metadata = new MediaMetadata({ title: o.title, artist: o.artist, album: "القرآن الكريم",
        artwork: [{ src: BASE + "covers/quran.jpg", sizes: "260x366", type: "image/jpeg" }] });
      ms.setActionHandler("play", function () { a.play(); });
      ms.setActionHandler("pause", function () { a.pause(); });
      ms.setActionHandler("nexttrack", function () { if (PL.next) PL.next(); });
      ms.setActionHandler("previoustrack", function () { if (PL.prev) PL.prev(); });
      ms.setActionHandler("seekbackward", function () { a.currentTime = Math.max(0, a.currentTime - 10); });
      ms.setActionHandler("seekforward", function () { a.currentTime = a.currentTime + 10; });
    } catch (e) {}
  }
  function renderListen(v, host) {
    host = host || viewEl;
    var st = { rec: null, m: null };
    var q = el("input", "search"); q.type = "search"; q.placeholder = "ابحث عن قارئ: عبد الباسط، الحصري، المنشاوي...";
    try { q.value = localStorage.getItem("lastrec") || ""; } catch (e) {}
    var box = el("div"); host.appendChild(q); host.appendChild(box);
    function play(n, blobUrl) {
      var src = blobUrl || (st.m.s.replace(/\/?$/, "/") + pad3(n) + ".mp3");
      var rec = st.rec, m = st.m;
      playerLoad({
        src: src, rk: "q:" + rec.id + ":" + m.id + ":" + n, title: "سورة " + (SURAHS[n - 1] || n), artist: rec.name,
        next: function () { var k = m.l.indexOf(n); if (k >= 0 && k + 1 < m.l.length) loadSurahOf(rec, m, m.l[k + 1]); },
        prev: function () { var k = m.l.indexOf(n); if (k > 0) loadSurahOf(rec, m, m.l[k - 1]); }
      });
    }
    function loadSurahOf(rec, m, n) {
      audGet(rec.id, m.id, n).then(function (bl) {
        var src = bl ? URL.createObjectURL(bl) : m.s.replace(/\/?$/, "/") + pad3(n) + ".mp3";
        playerLoad({
          src: src, fresh: true, rk: "q:" + rec.id + ":" + m.id + ":" + n, title: "سورة " + (SURAHS[n - 1] || n), artist: rec.name,
          next: function () { var k = m.l.indexOf(n); if (k >= 0 && k + 1 < m.l.length) loadSurahOf(rec, m, m.l[k + 1]); },
          prev: function () { var k = m.l.indexOf(n); if (k > 0) loadSurahOf(rec, m, m.l[k - 1]); }
        });
      });
    }
    function startSurah(n) {
      audGet(st.rec.id, st.m.id, n).then(function (bl) { play(n, bl ? URL.createObjectURL(bl) : null); });
    }
    function drawSurahs() {
      box.textContent = "";
      var back = el("button", "chip", "← القرّاء"); back.onclick = function () { st.rec = null; draw(); };
      box.appendChild(back);
      var hrow = el("div", "favrow"); hrow.appendChild(el("span", "fsec", st.rec.name + (st.m.n ? " — " + st.m.n : "")));
      hrow.appendChild(favStar("recs", st.rec.id, function () {})); box.appendChild(hrow);
      if (st.rec.m.length > 1) {
        var sel = el("select", "hf-in");
        st.rec.m.forEach(function (m, i) { var o = el("option", null, m.n || ("رواية " + (i + 1))); o.value = i; if (m === st.m) o.selected = true; sel.appendChild(o); });
        sel.onchange = function () { st.m = st.rec.m[+sel.value]; drawSurahs(); };
        box.appendChild(sel);
      }
      var list = el("div", "list");
      st.m.l.forEach(function (n) {
        var r = el("div", "hf-row");
        var pl = el("button", "chip hf-yes", "▶"); pl.onclick = function () { startSurah(n); };
        var mid = el("div", "hf-mid"); mid.appendChild(el("div", "hf-t", n + ". سورة " + (SURAHS[n - 1] || "")));
        var dl = el("button", "chip", "⬇ تنزيل");
        function paint() { audGet(st.rec.id, st.m.id, n).then(function (bl) {
          dl.textContent = bl ? "🗑 حذف التنزيل" : "⬇ تنزيل";
          dl.onclick = bl ? function () { idbDo("readwrite", function (s) { return s.delete(audKey(st.rec.id, st.m.id, n)); }).then(paint); } : download;
        }); }
        var bar = el("span", "dlbar"); var fill = el("i"); bar.appendChild(fill); bar.hidden = true;
        mid.appendChild(bar);
        function download() {
          if (!confirm("تنزيل سورة " + SURAHS[n - 1] + "؟ قد يكون حجمها كبيراً (حسب طولها). يفضّل واي فاي.")) return;
          dl.disabled = true; dl.textContent = "0%"; fill.style.width = "0%"; bar.hidden = false;
          fetch(httpsOnly(st.m.s).replace(/\/?$/, "/") + pad3(n) + ".mp3").then(function (r) {
            if (!r.ok) throw new Error("http " + r.status);
            var total = parseInt(r.headers.get("content-length") || "0", 10), got = 0, chunks = [];
            if (!r.body || !r.body.getReader) return r.blob();
            var rd = r.body.getReader();
            function pump() {
              return rd.read().then(function (x) {
                if (x.done) return new Blob(chunks, { type: "audio/mpeg" });
                chunks.push(x.value); got += x.value.length;
                if (total) { var p = Math.min(100, Math.round(100 * got / total)); fill.style.width = p + "%"; dl.textContent = p + "%"; }
                else dl.textContent = (got / 1048576).toFixed(1) + " MB";
                return pump();
              });
            }
            return pump();
          }).then(function (bl) {
            return idbDo("readwrite", function (s) { return s.put(bl, audKey(st.rec.id, st.m.id, n)); });
          }).then(function () { toast("تم التنزيل"); }, function (e) { toast("تعذّر التنزيل: " + (e && e.message || e)); })
            .then(function () { dl.disabled = false; bar.hidden = true; paint(); });
        }
        paint();
        [pl, mid, dl].forEach(function (x) { r.appendChild(x); }); list.appendChild(r);
      });
      box.appendChild(list);
    }
    function draw() {
      box.textContent = "";
      box.appendChild(el("div", "empty", "جاري تحميل قائمة القرّاء…"));
      loadReciters().then(function (recs) {
        box.textContent = "";
        var t = norm(q.value.trim());
        var m = recs.filter(function (r) { return !t || norm(r.name).indexOf(t) !== -1; });
        m = m.filter(function (r) { return isFav("recs", r.id); }).concat(m.filter(function (r) { return !isFav("recs", r.id); })).slice(0, 40);
        if (v && v.rec && !st.rec) {
          var pre = recs.filter(function (r) { return r.id === v.rec; })[0];
          if (pre) { st.rec = pre; st.m = pre.m[0]; v.rec = null; drawSurahs(); return; }
        }
        if (!m.length) { box.appendChild(el("div", "empty", "ما لقينا قارئ بهذا الاسم")); return; }
        var list = el("div", "list");
        m.forEach(function (r) {
          var b = el("button", "row"); b.appendChild(el("span", null, r.name));
          b.appendChild(favStar("recs", r.id, function () { draw(); })); b.appendChild(el("span", "chev", "‹"));
          b.onclick = function () { st.rec = r; st.m = r.m[0]; try { localStorage.setItem("lastrec", q.value); } catch (e) {} drawSurahs(); };
          list.appendChild(b);
        });
        box.appendChild(list);
      }, function (e) {
        box.textContent = "";
        box.appendChild(el("div", "empty", "تعذّر تحميل قائمة القرّاء (" + (e && e.message || e) + "). تحقق من الإنترنت وجرّب مرة ثانية."));
      });
    }
    q.addEventListener("input", function () { if (!st.rec) draw(); });
    draw();
  }


  /* شاشة الاستماع: اختيار بين القرآن واللطميات */
  function renderListenHub(v) {
    titleEl.textContent = "🎧 الاستماع";
    var tab = v && v.rec ? "q" : (v && v.tab) || "";
    if (!tab) { try { tab = localStorage.getItem("listenTab") || "q"; } catch (e) { tab = "q"; } }
    if (tab !== "l") tab = "q";
    var seg = el("div", "lseg"), ind = el("i", "lseg-i"); seg.appendChild(ind);
    var host = el("div");
    var bq = el("button", "", "القرآن"), bl = el("button", "", "لطميات");
    [bq, bl].forEach(function (b) { seg.appendChild(b); });
    var cur = tab, sx = null, moved = false;
    seg.addEventListener("pointerdown", function (e) { sx = e.clientX; moved = false; });
    seg.addEventListener("pointermove", function (e) { if (sx !== null && Math.abs(e.clientX - sx) > 24) moved = true; });
    seg.addEventListener("pointerup", function (e) {
      if (sx !== null && moved) { var dx = e.clientX - sx; var t = dx < 0 ? "l" : "q"; if (t !== cur) show(t); }
      sx = null;
    });
    seg.addEventListener("click", function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    function show(t, vv) {
      try { localStorage.setItem("listenTab", t); } catch (e) {}
      bq.className = t === "q" ? "on" : ""; bl.className = t === "l" ? "on" : ""; seg.setAttribute("data-t", t); cur = t;
      host.textContent = "";
      if (t === "l") renderLat(host); else renderListen(vv || { type: "listen" }, host);
    }
    bq.onclick = function () { show("q"); };
    bl.onclick = function () { show("l"); };
    viewEl.appendChild(seg); viewEl.appendChild(host);
    show(tab, v && v.rec ? v : null);
  }

  /* ---------------- لطميات (روابط من موقع يا حسين؛ استخدام شخصي) ---------------- */
  var LAT_HOME = "https://www.yahosein.com/latom/";
  // باسم الكربلائي: اسم الملف = base + (المعرّف − off) + ".mp3" (تأكّدنا منها). البقية: نستخرج رابط الصوت من صفحة المقطع وقت التشغيل.
  var LAT = [{ id: "basem", n: "باسم الكربلائي", direct: { base: LAT_HOME + "sound-mp3/basem/basem", off: 15811 }, items: [[17420,"يا قلبي يا صابر علي من تكابر بعد ليلة وحده حبيبك يهاجر",20,"إصدار يقلبي يصابر"],[17419,"كل زلمنا الليلة يمنا من يطلع المصباح تطلع مهج وارواح",34,"إصدار يقلبي يصابر"],[17418,"حيرني الدهر بحسين وعلي ثقل همه",8,"إصدار يقلبي يصابر"],[17417,"حسين حسين يا حسين مولى .. جينا نمشي لكربلا مضيعينها",7,"إصدار يقلبي يصابر"],[17416,"يا مهدينا الضلع ما ننسى ثاره .. وعلي جدك علي هجموا لداره",18,"إصدار يا مهدينا الضلع"],[17415,"تندب زينب وتنادي بدمعات العين",4,"إصدار يا مهدينا الضلع"],[17414,"وجمرة السم غيرت هالوالي يا مسموم",9,"إصدار يا مهدينا الضلع"],[17413,"جابر ما دريت شصار بالطف ونواحيه",11,"إصدار يا مهدينا الضلع"],[17412,"ليش العالم احتار والقلب شب بنار",17,"إصدار يا مهدينا الضلع"],[17411,"يا مهدينا الضلع ما ننسى ثاره .. وعلي جدك علي هجموا لداره",28,"إصدار يا مهدينا"],[17410,"حنت وناحت فاطمة",3,"إصدار يا مهدينا"],[17409,"بالأحزان يصرخ علي والعبرات دم تهلي",11,"إصدار يا مهدينا"],[17408,"شكثر تصبر يا من صبرك جزع من عنده بتارك",10,"إصدار يا مهدينا"],[17407,"يا مدرك الثار البدار البدار شن على حرب عداك المغار",18,"إصدار يا مدرك الثار"],[17406,"مصايب شافت الزهرا بعمرها",11,"إصدار يا مدرك الثار"],[17405,"أرى قبراً به الزهرا أم المعصومة الحيرا",19,"إصدار يا مدرك الثار"],[17404,"يحق لمقلتي تهمي الدموعا على من رضضوا منها الضلوعا",15,"إصدار يا لما تنسى ثارك"],[17403,"يا لما تنسى ثارك ملينا انتظارك",27,"إصدار يا لما تنسى ثارك"],[17402,"فاطمة البسمار لمن صابها يا علي وجهت ليك عتابها",5,"إصدار يا لما تنسى ثارك"],[17401,"يا لعفتك بطف كربلا جيتك وياي العايلة",18,"إصدار يا لعفتك بطف"],[17400,"يالرضا بهاي المصيبة كم قلب يسعر لهيبه",28,"إصدار يا لعفتك بطف"],[17399,"دمك للمحب عبرة",5,"إصدار يا لعفتك بطف"],[17398,"هاك قصة هالمصاب وشاهده وانظر لحال العقيلة الماجدة",5,"إصدار يا لعفتك بطف"],[17397,"يا كنز علم المصطفى يا إمام لولاكم دين الهدى ما استقام",36,"إصدار يا كنز علم المصطفى"],[17396,"يا باب الحوائج يا إمام الكون سبع سنين ظليت بسجن هارون",5,"إصدار يا كنز علم المصطفى"],[17395,"يا باب الحوائج حاجتي يمك",9,"إصدار يا كنز علم المصطفى"],[17394,"هذا اللي صار بعد المختار غصبوا حقي وما رحموني وهجموا عالدار",13,"إصدار يا فاطمة"],[17393,"نتأمل يومك يا المهدي وصوتك ننتظره",14,"إصدار يا فاطمة"],[17392,"فضة بحزنها تنادي مظلومة بنت الهادي",15,"إصدار يا فاطمة"],[17391,"هذا صوت حسين ظهر من نحره يخاطب البضعة يقله يا الزهرا",5,"إصدار يا فاطمة"],[17390,"أنوحن والمدامع عالوجن نهرا",6,"إصدار يا فاطمة"],[17389,"أم الحزن زينب يم القتل مرحب",16,"إصدار يا فاطمة"],[17388,"أم أبيها من سينجيها من مآسيها",9,"إصدار يا فاطمة"],[17387,"الواثبين لظلم آل محمد ومحمد ملقى بلا تكفين",7,"إصدار يا فاطمة"],[17386,"مولاي علي خير ولي فارس خيبر",12,"إصدار يا علي"],[17385,"علياً يا علياً يا علياً يا علياً",13,"إصدار يا علي"],[17384,"طول الوداع الوصي",7,"إصدار يا علي"],[17383,"أمير المؤمنين يا شاه مردان",14,"إصدار يا علي"],[17382,"علي يا علي .. رزء به الدين قد هدت قوائمه",10,"إصدار يا علي"],[17381,"جمال الكون بشفافك القلب مفتون باوصافك",9,"إصدار يا علي"],[17380,"انت نبراس الكرامة بس الك تحلى الزعامة",22,"إصدار يا علي"],[17379,"أنا حبي علي وغرامي علي",11,"إصدار يا علي"],[17378,"لو تنشد عن اول زاير بالناس راح وقصده ينول زيارة عباس",16,"إصدار يا عباس"],[17377,"اجيتك والدمع يهمي",14,"إصدار يا عباس"],[17376,"يا ريح الهاب وياك وديني ازور حباب غياب عن عيني",18,"إصدار يا عباس"],[17375,"يا حسين أطفالك بحمايه عطشانة وتنظره",14,"إصدار يا عباس"],[17374,"هاي اطفالي تنظر جودك هاي اطفالي",9,"إصدار يا عباس"],[17373,"العلم عالقاع يا حيدر يا بوي ومنك اتعذر",17,"إصدار يا عباس"],[17372,"يا حِمانا يا رجانا غيبوا بدرك ضيعوا قبرك",40,"إصدار يا حِمانا"],[17371,"كبد الحسن متقطعة بسم المنية",8,"إصدار يا حِمانا"],[17370,"يا بن من دمه جرى بمحرابة الحسن عمك",8,"إصدار يا حِمانا"],[17369,"من البين يا حسين من صغري وشاب الراس",11,"إصدار يا حسين"],[17368,"محتار كم لوعة شفت محتار امشي والتفت",11,"إصدار يا حسين"],[17367,"لا تسل ماذا جرى إنه دمي جرى",13,"إصدار يا حسين"],[17366,"كل قطرة دم بشرياني تهتف باسمك يا حسين",23,"إصدار يا حسين"],[17365,"قلي يا الميمون وين والينا راح ابو السجاد لو يرد لينا",10,"إصدار يا حسين"],[17364,"قد أوهنت جلدي الديار الخالية",8,"إصدار يا حسين"],[17363,"يا موعود يوم الثار هاليوم",15,"إصدار يا بنت موسى"],[17362,"أبكيت عين السما يا بنت موسى فما يبكي بكائي دما اذ انت للجبار من اعظم الاسرار",22,"إصدار يا بنت موسى"],[17361,"رسول الله بغيابه وصى بالعترة",11,"إصدار يا بنت موسى"],[17360,"يا كرار بالشدة طحنا يا كرار أولادك احنا",10,"إصدار يا باب فاطمة"],[17359,"يا شيعتي يا شيعتي ما تطفى نار مصيبتي",13,"إصدار يا باب فاطمة"],[17358,"يا باب فاطمة جريح ندوبه عادت بقلب المسلمين جروحا",6,"إصدار يا باب فاطمة"],[17357,"ضلع الشمس مكسور",13,"إصدار يا باب فاطمة"],[17356,"قل للمغيب تحت أطباق الثرى.. إن كنت تسمع صرختي وندائيا",7,"إصدار يا باب فاطمة"],[17355,"سل أربعاً فطمت أكنافها السحب عن ساكنيها متى عن أفقها غربوا",8,"إصدار يا باب فاطمة"],[17354,"حيدر.. اسم تعشقه الأسماء",9,"إصدار يا باب فاطمة"],[17353,"حرت وعيوني ما ينشف دمعها صدق ام الحسن كسروا ضلها ؟ اريد تجاوبوني",15,"إصدار يا باب فاطمة"],[17352,"يا أم البنين .. لا تدعوني ويك ام البنين",4,"إصدار يا أم البنين"],[17351,"حزناً بكينا لما رأينا مصيبة السجاد",23,"إصدار يا أم البنين"],[17350,"تصيح ام البنين الهم لفاني",10,"إصدار يا أم البنين"],[17349,"أنا ام البنين وعهدي وفيته وبالاربعة قلب الزهرا واسيته",5,"إصدار يا أم البنين"],[17348,"أم البنين بهالاسم بارينا سماها",15,"إصدار يا أم البنين"],[17347,"عشاق الحسين عشاق الحسين .. خذ يا سيدي عهد الوفا والله يشهد",7,"إصدار وينك يا غايبنه"],[17346,"من نوصل لعباس تتعطر الانفاس",25,"إصدار وينك يا غايبنه"],[17345,"صرختها ما بين الجمع يا أبت قد كسروا ضلعي",13,"إصدار ويل لمن عاداها"],[17344,"فاطم الزهراء ستحضر فانتبهوا يا أهل المحشر",22,"إصدار ويل لمن عاداها"],[17343,"آه واويلاه ماتت فاطمة وبالحزن والنوح ظل حامي الحمى",6,"إصدار ويل لمن عاداها"],[17342,"شيعوا نعش الطاهرة المظلومة وداعة الله صيحوا يا مهضومة",7,"إصدار ويل لمن عاداها"],[17341,"يا شايل نعش الوالي ريض مشيتك",11,"إصدار ولي الله"],[17340,"واعليا واشهيدا وامظلوما.. يا سيف الطبر والينا",6,"إصدار ولي الله"],[17339,"آه عليك يا المرتضى",7,"إصدار ولي الله"],[17338,"سيف الله انطبر بالسيف وتخضب بمحرابه",10,"إصدار ولي الله"],[17337,"رأسك أم قلبك المختار قد خضب عرض الجبار",12,"إصدار ولي الله"],[17336,"داحي الباب شلون انصاب",13,"إصدار ولي الله"],[17335,"جينا لارض النجف ودخلناها بقعة من جنة عدن شفناها",9,"إصدار ولي الله"],[17334,"الفضا تغير عقب حيدر قلت يظهر بدا المحشر",9,"إصدار ولي الله"],[17333,"I wanted you to stay .. Ali",8,"إصدار ولي الله"],[17332,"وعدك وينه وعدك وينه صاحت زينب وعدك وينه",32,"إصدار وعدك وينه"],[17331,"زينب وتحشم واليها",7,"إصدار وعدك وينه"],[17330,"آه يا حسين ومصابه.. لاجله العين سكابه",12,"إصدار وعدك وينه"],[17329,"تحلى الراية بس لكفك تحلى الراية",6,"إصدار وعدك وينه"],[17328,"وسط القلب يا حسين نارك وناري شيطفي هالنارين نارك وناري",33,"إصدار وسط القلب"],[17327,"الليلة اندفن جسم الحسن تسبح مدامعنا دموم",16,"إصدار وسط القلب"],[17326,"أغرى اللعين جعدة والسم انبث قطعت كبد الحسن",5,"إصدار وسط القلب"],[17325,"يا الهادي ارد احكيلك مصيبتي يا بوي وارد اشرح هضم محنتي",7,"إصدار وديعة خليلك"],[17324,"وديعة خليلك اجت تشتكيلك حزينة بوجودك يا حامي دخيلك",26,"إصدار وديعة خليلك"],[17323,"تمنيت الأجل يا بوي يلفيني",7,"إصدار وديعة خليلك"],[17322,"سيدتي فاطمة يا زهراء بليل أظلم طلبت يدفنوها",8,"إصدار وديعة خليلك"],[17321,"هذا انت عباس هذا انت يا ابن الكرار",11,"إصدار وحي القوافي"],[17320,"يا دنيا ما ظل والي حتى اطفالي راحوا تالي يا دنيا هضموا حالي",11,"إصدار وحي القوافي"],[17319,"للعباس اجت زينب وطفل حسين وياها",13,"إصدار وحي القوافي"],[17318,"صلى عليك مليك السماء جسم صريع بالعراء",12,"إصدار وحي القوافي"],[17317,"شيعتي يا كرام يا عظام المقام فاندبوا يا حسين بفؤاد حزين",13,"إصدار وحي القوافي"],[17316,"حسين حسين غريب غريب يا ابن البتول الشافعة يا ابن الوديعة تودعه",13,"إصدار وحي القوافي"],[17315,"يا بو السبطين جيت بلا عين يا حيدر بقطع الكفين ما عفت حسين",13,"إصدار وجود الوجود"],[17314,"هل هو سر في ذاتي أم هو صومي وصلاتي",15,"إصدار وجود الوجود"],[17313,"لا السجن يحجبه ولا السجان نار الكليم ونوره صنوان",14,"إصدار وجود الوجود"],[17312,"حسين يا حسين .. سبحان الذي أسرى من مثواك بالأسرى والسجاد في المسرى للشامات",6,"إصدار وجود الوجود"],[17311,"جابر ما دريت شصار بالطف ونواحيه وما تدري خدر زينب راح ومشت مسبية",13,"إصدار وجود الوجود"],[17310,"بالله استعدي للبواكي يا ام البنين ردوا يتامى وانذبح عباس وحسين",7,"إصدار وجود الوجود"],[17309,"وافطمتاه .. واعجبا يستأذن الأمين عليهم ويهجم الخؤون - ورا الباب اختفت فاطم",8,"إصدار وافاطمتاه"],[17308,"ما ننسى مصابك يا الزهرا بنت المختار المعصومة",3,"إصدار وافاطمتاه"],[17307,"حرت وعيوني ما ينشف دمعها صدق ام الحسن كسروا ضلها ؟ اريد تجاوبوني",8,"إصدار وافاطمتاه"],[17306,"تبكيك عيني عبرة ساجمة يا زهرة الفردوس يا فاطمة",6,"إصدار وافاطمتاه"],[17305,"الدهر عقبك غدر بينا يا هادينا يا هادينا",7,"إصدار وافاطمتاه"],[17304,"يا يوم علي حسبنا الله وللقلب نداء واعلياه",13,"إصدار واعليا"],[17303,"يا شايلين النعش رحتوا بالنعش وين ؟ ما تسمعوني الحسن هل يصرخ والحسين",6,"إصدار واعليا"],[17302,"ناعي الموت صاح ونعى الله من هالفاجعة",9,"إصدار واعليا"],[17301,"غيل مولانا غاب رجوانا واعليا واعليا",17,"إصدار واعليا"],[17300,"تهدمت والله أركان الهدى",3,"إصدار واعليا"],[17299,"يا حسين يا شهيد يا تريب الخد في أرض الطفوف",11,"إصدار واحسيناه"],[17298,"واذبيحا غسلته الماضيات واحسينا واقتيلا كفنته الذاريات",8,"إصدار واحسيناه"],[17297,"حسينا واحسينا واحسينا واحسينا",10,"إصدار واحسيناه"],[17296,"حسين حسين حسين حسيناه.. بكتك أملاك السما يا حسين",7,"إصدار واحسيناه"],[17295,"انا الغريب بقيت بين آل امية جيش برجال وخيل داروا علي",10,"إصدار واحسيناه"],[17294,"أناشدكم واريد تجاوبوني إمام بيا شريعة تحاربوني",12,"إصدار واحسيناه"],[17293,"يا حبيبي يا حسين نور عيني نور عيني يا حسين",8,"إصدار هو الروح"],[17292,"هو الروح نادى فأبكى السماء علي توضا بفيض الدماء",24,"إصدار هو الروح"],[17291,"علي خير من صلى وصاما علي باسمه الدين استقاما",22,"إصدار هو الروح"],[17290,"آه واويلاه يا شيعة علي",11,"إصدار هو الروح"],[17289,"يا شيعتي يا شيعتي ما تطفا جمرة لوعتي",9,"إصدار هنا يا جابر"],[17288,"لمن دفن جثة عزيز الزهرا كم طعنة شاف بهالجسد كم طبرة",18,"إصدار هنا يا جابر"],[17287,"هذي جسوم أم أقمار وتلك نار أم أنوار ؟",12,"إصدار هنا يا جابر"],[17286,"عالغاضرية الضعن لمن أشرف بيا حالة وبيا عين صدوا للطف",15,"إصدار هنا يا جابر"],[17285,"يحق لمقلتي تهمي الدموعا على من رضضوا منها الضلوعا",19,"إصدار هل أنبأ المسمار"],[17284,"هل أنبأ المسمار خير الورى هل حدثته الباب عما جرى",28,"إصدار هل أنبأ المسمار"],[17283,"يا الكاظم بحبك هتف وجداني وباسمك يردد قلبي ولساني",7,"إصدار هذا الغريب"],[17282,"وين اليقصد ويسكب الدمعة وبصوت الحزن من بعد ينعى",7,"إصدار هذا الغريب"],[17281,"هذا الغريب منين وين اهله راحوا وين ؟",26,"إصدار هذا الغريب"],[17280,"جينا ننشد كربلا مضيعينها بيها زينب قالوا ميسرينها",5,"إصدار هذا الغريب"],[17279,"آه عليك يا المرتضى",2,"إصدار هاي الادوار"],[17278,"يا معبود متى يعود مهدينا",8,"إصدار نوحي"],[17277,"نوحي على الأولاد يا زهرا الحزينه واحد في كربلا وواحد في المدينة",23,"إصدار نوحي"],[17276,"عترة صاف منبعهم خاسر من لا يتبعهم",31,"إصدار نوحي"],[17275,"صار الفرح نوح ودمع طفوا الشمع طفوا الشمع",22,"إصدار نوح ودمع"],[17274,"وينك يا داحي الباب بوي يا بوي",10,"إصدار نداء الروح"],[17273,"هاك اسمع نداء الروح ما بين العرش والروح",13,"إصدار نداء الروح"],[17272,"رب العرش وياك والمصطفى وصاك",16,"إصدار نداء الروح"],[17271,"ويلي على المسموم ويلي على المهموم",4,"إصدار نجمة سهيل"],[17270,"لا تلومني لو هاجت احزاني يا سلمان",7,"إصدار نار بين الأضلاع"],[17269,"آه واويلاه يا أم البنين جئت من غدر زماني أحتمي",8,"إصدار نار بين الأضلاع"],[17268,"إذا ضاقت بنا الدنيا نناديها وكم من حاجة بالله تقضيها",9,"إصدار نار بين الأضلاع"],[17267,"يا آل قومي عدنا إليكم والدمع يجري حزناً عليكم",24,"إصدار نار"],[17266,"هضموني هضموني يا بوي هضموني سكنة العزيزة وسلوتك",14,"إصدار نار"],[17265,"نار نار قلبي العطشان نار فقد الوليان",20,"إصدار نار"],[17264,"العلم عالقاع يا حيدر يا بوي ومنك اتعذر",14,"إصدار نار"],[17263,"يا الاربعة الطيبين ودعوني ودعوني خل يضل يمي حسين بعيوني بعيوني",17,"إصدار منبع الآهات"],[17262,"يا دنيا مهلاً ودعيني أجري عبراتي لبنيني",7,"إصدار منبع الآهات"],[17261,"أبد والله يا زهرا ما ننسى حسينيا",3,"إصدار منبع الآهات"],[17260,"لفقده مدامعنا دما نجريها وراية حزن عالية نخليها",12,"إصدار مصاب الباقر"],[17259,"ما ننسى مصاب الباقر ما ننسى بفيض الدمع والعبرى نبقى نجدد ذكراه",24,"إصدار مصاب الباقر"],[17258,"دمعي على الخدين حزناً هما لباقر العلم والمسلما",13,"إصدار مصاب الباقر"],[17257,"هذا انت خوي وهاي فضوة خيمنا والشاطي ما هو بعيد ها وينا يمنة",9,"إصدار لن ننسى"],[17256,"عشاق الحسين عشاق الحسين .. خذ يا سيدي عهد الوفا والله يشهد",8,"إصدار لن ننسى"],[17255,"آه واويلاه يا أم البنين جئت من غدر زماني أحتمي",2,"إصدار لن ننسى"],[17254,"أبد والله لن ننسى حسيناً وذا عهد ومعهود علينا",25,"إصدار لن ننسى"],[17253,"يا بو السبطين جيت بلا عين يا حيدر بقطع الكفين ما عفت حسين",36,"إصدار للعباس أجت زينب"],[17252,"قلبي عاشق كربلا شلون افارق كربلا",5,"إصدار للعباس أجت زينب"],[17251,"يا حيدر بباب الدار تسمع صرختي ووني ما تنهض تحاميني شنهو العوقك عني",15,"إصدار لحن الدماء"],[17250,"يا قل هو الله أحد يا با الحسن هاك العهد ما نعوف حبك للأبد",10,"إصدار لحن الدماء"],[17249,"قتلى يحن اليها البيت والحجر شوقاً وتبكيهم الآيات والسور.. أين الحسين وقتلى من بني حسن",9,"إصدار لحن الدماء"],[17248,"يا بحر الدمع حاكيني وين القى الصبر دليني",12,"إصدار لحن الدماء"],[17247,"إلهي باسمك الاعظم واسراره الهي رد غريب الدار لدياره",11,"إصدار لحن الدماء"],[17246,"يا مدرك الثار البدار البدار شن على حرب عداك المغار",9,"إصدار لحن الدماء"],[17245,"أرضي الجراح وكربلاء سمائي ولواء مقطوع اليدين لوائي",6,"إصدار لحن الدماء"],[17244,"مهلاً مهلاً يا ابن الزهرا .. هذا علي المرتضى تبكي له الزهراء",17,"إصدار لبيك يا حسين"],[17243,"عابس يصيح بصوت يا من تسمعوني جنني حب حسين لا لا تلوموني",16,"إصدار لبيك يا حسين"],[17242,"طلعن خوات حسين طلعن يسألنه وحدك اجيت النا وين التكفلنا",13,"إصدار لبيك يا حسين"],[17241,"ريحانة المصطفى يا كعبة للوفا المجد فيك اكتفى يا ساكناً في الروح",18,"إصدار لبيك يا حسين"],[17240,"حيدر يا حيدر حيدر .. لحسين نحن عشقنا وبصوت الحق نطقنا",8,"إصدار لبيك يا حسين"],[17239,"لا تنسوني يا شيعة شكد هضموني يا شيعة",25,"اصدار لا تنسوني يا شيعه"],[17238,"نحبه انقضى وما حضر واحد يمه بس ابن عمه",5,"اصدار لا تنسوني يا شيعه"],[17237,"تلك الأضاحي من بني عمرو العلا قد مزقوها بالقنا في كربلا",18,"اصدار لا تنسوني يا شيعه"],[17236,"جرى سر الإله وليت شعري دماء أم شعاع العرش يجري",17,"اصدار كليم الحسين"],[17235,"هالنوح يا زهرا على منهو تنوحين نوحك على المسموم لو نوحك على حسين",9,"اصدار كليم الحسين"],[17234,"يا من تساق المنايا طوع راحته",9,"اصدار كليم الحسين"],[17233,"ها هي الهيجاء في صدر السماء ونجوم في مضامير الوغا تستبق",9,"اصدار كليم الحسين"],[17232,"أبا الحسن يا علي بن موسى الرضا",8,"اصدار كليم الحسين"],[17231,"أنت القرآن ومعناه وعلى جرحك صلى الله",4,"اصدار كليم الحسين"],[17230,"الليلة اندفن جسم الحسن تسبح مدامعنا دموم",5,"إصدار كلهم أولادي"],[17229,"ما ننسى رقية وهضم لوعتها",9,"إصدار كلهم أولادي"],[17228,"لأبكين عليك بدل الدمع دماً",26,"إصدار كلهم أولادي"],[17227,"هالنوح يا زهرا على منهو تنوحين نوحك على المسموم لو نوحك على حسين",10,"إصدار كلهم أولادي"],[17226,"يا حبيبي يا حسين نور عيني نور عيني يا حسين",11,"إصدار كلهم أولادي"],[17225,"يا تريب الخد في رمضا الطفوف ليتني دونك نهباً للسيوف",10,"إصدار كسروا ضلعها"],[17224,"الوادم لو لفاها الليل تعد الليل للونسة",5,"إصدار كسروا ضلعها"],[17223,"شحالها شافت اخوها بعينها جثته بدم ركبته مغسلينها",21,"إصدار كسروا ضلعها"],[17222,"يا شاطي الموت حاكيني انا العباس تدريني اريد الماي",10,"اصدار كربلاء"],[17221,"والله لن أنساك يا كربلا لو قطعوني مفصلاً مفصلاً",13,"اصدار كربلاء"],[17220,"لبيك يا حسين لبيك يا حسين هالصرخة باسمك سيدي رفعناها حسين حسين",5,"اصدار كربلاء"],[17219,"كربلائي أنا كربلائي أنا بل حسيني أنا بل حسيني أنا",11,"اصدار كربلاء"],[17218,"عشاق الحسين عشاق الحسين .. خذ يا سيدي عهد الوفا والله يشهد",6,"اصدار كربلاء"],[17217,"تنذبح ظامي خابت احلامي وانا كانت ظنتي انت تحضر دفنتي",10,"اصدار كربلاء"],[17216,"بالخيم فرحة وبشاير بالحرب خيل وعساكر وانت يا جسام حاير",14,"اصدار كربلاء"],[17215,"يا حسين من العين حبك ينبع مجراه",10,"اصدار كربلاء"],[17214,"يا حسين ما تنشف بعد دمعتي سهم اللي صابك صابني بكبدتي",11,"إصدار كان موسى"],[17213,"يا المهدي يومك صار تترقبك أنظار عين الطليعة",10,"إصدار كان موسى"],[17212,"يا أيها النبأ العظيم إليك في ابنيك مني أعظم الأنباء",12,"إصدار كان موسى"],[17211,"قسماً بدمائك يا حيدر وبشبلك محزوك المنحر ماض بولائي",12,"إصدار كان موسى"],[17210,"حماي الدخل يا حسين كل الوادم يشهدون",15,"إصدار كان موسى"],[17209,"الك قلبي انفجع عبد الله يا بني احس نحري انقطع عبد الله يا بني",8,"إصدار كان موسى"],[17208,"The Symbol of Streth",7,"إصدار كان موسى"],[17207,"يا شيعتي رغم عداي وقت العطش ذكروني",12,"إصدار قوس السماء"],[17206,"تلطم الناس صدوراً بالكفوف وأنا ألطم رأسي بالسيوف",11,"إصدار قوس السماء"],[17205,"كل قطرة دم بشرياني تهتف باسمك يا حسين روحي شلون تظل بجسمي من اذكر جسمك يا حسين",20,"إصدار قوس السماء"],[17204,"طفح الدمع وقال أنت قوس أم هلال",7,"إصدار قوس السماء"],[17203,"طفلة وشفت حيدر جدي من ارض النجف حاضر عندي",16,"إصدار قوس السماء"],[17202,"حيرني الدهر بحسين وعلي ثقل همه لا أقدر اعوفنه ولا اقدر اظل يمه",11,"إصدار قوس السماء"],[17201,"إن قتلونا أو تركونا فالأمر موحد دمنا قرر لن نتغير عن آل محمد",16,"إصدار قوس السماء"],[17200,"نطبرهامة بسيف وقامة ننزل موكب للتطبير",11,"إصدار قوس السماء"],[17199,"يا شيعتي يا شيعتي ما تطفا نار مصيبتي قلبي حزن لاجل الحسن",26,"إصدار قلبي حزن"],[17198,"يا جفني صب دمعك دما لفقد الحسن ومصيبته",6,"إصدار قلبي حزن"],[17197,"هذا انت خوي وهاي فضوة خيمنا والشاطي ما هو بعيد ها وينا يمنة",12,"إصدار قلبي حزن"],[17196,"لبيك يا حسين لبيك يا حسين هالصرخة باسمك سيدي رفعناها حسين حسين",8,"إصدار قلبي حزن"],[17195,"على المسموم مهمومة حسن مظلوم من يومه",6,"إصدار قلبي حزن"],[17194,"حسين حسين يا ابني الما كنت يمه.. غايب عني نور العين غايب عني",9,"إصدار قلبي حزن"],[17193,"بالطف لو كنت موجود يوم العاشر بعاشور .. تلقى الغايب الموعود يم حسين جده يزور",13,"إصدار قلبي حزن"],[17192,"وصيتي يا أمتي تمسكوا بعترتي",8,"إصدار قد مات محمد"],[17191,"وا أسفاً وا أسفا آه لفقد المصطفى",15,"إصدار قد مات محمد"],[17190,"هذا رسول الله صوت الأسى ينعاه",20,"إصدار قد مات محمد"],[17189,"إن مات محمد أو حجبا تنقلب الأمة منقلباً",31,"إصدار قد مات محمد"],[17188,"عباس قربت ساعة اللترجاها هذي اليتامى تلوج يا ضنواها",12,"إصدار فيه أحتار القلم"],[17187,"فيه احتار القلم عنه يروي العلم يمناه يسراه بحران لله",27,"إصدار فيه أحتار القلم"],[17186,"غيرتك ولواك والنهار ناداك منك يريد الجود هذا ونظر وزنود",25,"إصدار فيه أحتار القلم"],[17185,"يا عباس جيب الماي لسكينة",8,"إصدار فدوى للحسين"],[17184,"يا حسين يا حسين عشاقك يسمونا",10,"إصدار فدوى للحسين"],[17183,"فدوى لحسين أقدم كل بنيني وانسى الهموم لو ان سالم يجيني",15,"إصدار فدوى للحسين"],[17182,"حب حسين يسري بدمي",16,"إصدار فدوى للحسين"],[17181,"يا صاحب الراية سلملي جهدك شلك بالعلقمي ومايه",17,"إصدار فدوى للحسين"],[17180,"أخبرك يا رسول الله الجفن ما فارق العبرة",13,"إصدار فدوى للحسين"],[17179,"لا تلومني لو هاجت احزاني يا سلمان",11,"إصدار فاطم معناها طه"],[17178,"فاطم معناها طه قد أذاه من آذاها",32,"إصدار فاطم معناها طه"],[17177,"إن جن ليلي مقلتي يجري الأسى فيها جمراً يحاكيها يبكي ويبكيها",9,"إصدار فاطم معناها طه"],[17176,"عضيدك انا وابن امك اجيتك للدفن يمك",16,"إصدار غضبة الجبار"],[17175,"يا شيعتي ما تطفا جمرة لوعتي",21,"إصدار غضبة الجبار"],[17174,"ثأر مضى فات الزمن يا ابن الحسن .. صبت مصائب وأنت غائب يا غضبة الجبار",39,"إصدار غضبة الجبار"],[17173,"ابكي على اولادي فنوا بالسيف والسم وابكي على بوهم قتيل لابن ملجم",8,"إصدار غريب طوس"],[17172,"مهمومة هالليلة الروح ما تدري لا وين تروح",43,"إصدار غريب طوس"],[17171,"لمصيبته نواسي الرسول وعترته",12,"إصدار غريب طوس"],[17170,"من مقلتي تجري دما أبكي غريب الدار",26,"إصدار غريب الدار"],[17169,"لبو محمد غريب الدار",6,"إصدار غريب الدار"],[17168,"على الكاظم لنوحن واجذب الونة",7,"إصدار غريب الدار"],[17167,"بلهفة وحنين قصدنا لزيارتك غربة وأخذنا الشوق يم حضرتك يا علي",9,"إصدار غريب الدار"],[17166,"يا حسين هاي عيالك يا حسين هاي اطفالك",11,"إصدار عودة السبايا"],[17165,"من اليسر يا عباس رجعت ضعوني اقعد يا راعي النوماس عاين متوني",15,"إصدار عودة السبايا"],[17164,"قف بالطفوف وجد بفيض الأدمع إن كنت ذا حزن وقلب موجع",13,"إصدار عودة السبايا"],[17163,"ذبيح مسلب ابن امي مشيت وعفته عالغبرا",13,"إصدار عودة السبايا"],[17162,"يومك فجعنا يا بو حسين يا بو حسين",13,"إصدار عالمشرعة خليني"],[17161,"عد من عفتني يا عباس يا عباس",17,"إصدار عالمشرعة خليني"],[17160,"عزتنا عزتنا بالكرار عزتنا",23,"إصدار عالمشرعة خليني"],[17159,"عالمشرعة خليني جسم القمر لمن طاح أدركني يا خوي صاح",7,"إصدار عالمشرعة خليني"],[17158,"صلى عليك مليك السماء جسم صريع بالعراء",39,"إصدار ضمير الجماد"],[17157,"أمسى المسا والنار ما خلت لنا خيام",9,"إصدار ضمير الجماد"],[17156,"أنا زينب وانت راعي الراية من السبي يا با الفضل شكاية",8,"إصدار صوت الراية"],[17155,"نستنكر كل رموز الإرهاب كيف تفجر أضرحة الأطياب",34,"إصدار صبرا يا آل محمد"],[17154,"زينب تلطم على الراس وتنادي يا مهر حسين",15,"إصدار صبرا يا آل محمد"],[17153,"النوايب صوبني عليل ونايبات الطف لوني",14,"إصدار صبرا يا آل محمد"],[17152,"جفت ينابيع الجود فاض الدمع جاريه",14,"إصدار صبر الحسن"],[17151,"بين الأسى والشجن قد غاب بدر السنن مات الإمام الحسن ريحانة المؤتمن",35,"إصدار صبر الحسن"],[17150,"الله يا حامي الشريعة الله أتقر وهي كذا مروعة الله يا حامي الشريعة",12,"إصدار صبر الحسن"],[17149,"قل لابن العسكريين انا عراقي",15,"إصدار صادق القول"],[17148,"أنا جعفر قال لنا صادق القول أنا حجة الله وقلبي قد براه مسجداً",25,"إصدار صادق القول"],[17147,"يا صاحب العصر الأمان الأمان من هذه الدنيا وهذا الزمان",7,"إصدار شهالعجايب"],[17146,"شهالعجايب وانت غايب يا المهدي شفنا غيوم تمطر دمع وهموم",29,"إصدار شهالعجايب"],[17145,"أخاف من اعوفك بعد ما أشوفك إذا ما تجيني أقدر ظروفك",17,"إصدار شهالعجايب"],[17144,"أبد والله يا زهرا ما ننسى حسينيا",8,"إصدار شهالعجايب"],[17143,"يا من بكيت على أم البنين دماً أبشر بجنة عدن تذهب الألما",15,"إصدار شمس العزة"],[17142,"من ذا يعين أم البنين بدموع فيواسي طه أبكى الزهراء بكاها",13,"إصدار شمس العزة"],[17141,"ليش ما وصتهم يشيعوها ويم ولدها الأربع يدفنوها",4,"إصدار شمس العزة"],[17140,"لا تدعوني ويك أم البنين تذكريني بليوث العرين",6,"إصدار شمس العزة"],[17139,"غابت شمس العزة والإيثار نار بين الأضلاع ولهذا صاح الناعي ماتت أم الأربعة الأطهار",19,"إصدار شمس العزة"],[17138,"السلام عليك يا أم البنين",14,"إصدار شمس العزة"],[17137,"يا لوعة الزهرا صاحت يا بو العترة لوعني فرقاك بوي",38,"إصدار شجون فاطمة"],[17136,"حسين حسين يا ابني الما كنت يمه.. غايب عني نور العين غايب عني",11,"إصدار شجون فاطمة"],[17135,"شيعة حسين الغريب بكربلا بساعة الموت اصبحوا انصار اله",20,"إصدار شجون فاطمة"],[17134,"يم الشريعة طايح لواكم بطيحة علمنا حرقوا خيمنا",14,"إصدار شجر الأراك"],[17133,"يا الغايب الك صدرين مكسورة يا مهدينا",10,"إصدار شاء القضاء"],[17132,"وحق اللي على عرشه تفرد بكل كبرياءه",22,"إصدار شاء القضاء"],[17131,"على كمدي على جلدي أعينوني أعينوني",34,"إصدار شاء القضاء"],[17130,"يا مهدينا أدركنا بالله لا تتركنا قم واهتف الثار الثار",13,"إصدار سواد الليل"],[17129,"يا عين جودي فوق الخدود ثم قولي عند المسير السلام على الكفيل",11,"إصدار سواد الليل"],[17128,"آه واويلاه يا أم البنين جئت من غدر زماني أحتمي",7,"إصدار سواد الليل"],[17127,"هايم بحبك انا يا ابن الزكية وما ازل عن حبك ليوم المنية",13,"إصدار سواد الليل"],[17126,"مسلم حاير ضل بالكوفة مسلم حاير ريتك حاضر يا بو الحملة ريتك حاضر",11,"إصدار سواد الليل"],[17125,"ضل يجري دمع العين عالراية والكفين",17,"إصدار سواد الليل"],[17124,"حرم عندي وحق جدي سواد الليل امهلوني",12,"إصدار سواد الليل"],[17123,"يا العايش بوسط الروح يا ساكن اصبي عيني",12,"إصدار سواد الليل"],[17122,"يا أيها المسموم هل أنت الغريب في داره أم جدك الهادي الحبيب",17,"إصدار سهم الغدر"],[17121,"ويلي على المسموم ويلي على المهموم",7,"إصدار سهم الغدر"],[17120,"هذا انت خوي وهاي فضوة خيمنا والشاطي ما هو بعيد ها وينا يمنة",8,"إصدار سهم الغدر"],[17119,"نعش الذي تشيع خله الصبر يجزع كل ما سهم يشرع نبع الغضب ينبع",27,"إصدار سهم الغدر"],[17118,"أغرى اللعين جعدة والسم انبث قطعت كبد الحسن",5,"إصدار سهم الغدر"],[17117,"يا حسين ارخصلك هالاخوة جربهم ساعات النخوة",27,"إصدار سلام على الخد التريب"],[17116,"سلام الله على الخد التريب .. سلام الله على الشيب الخضيب",28,"إصدار سلام على الخد التريب"],[17115,"حسين يا حسين ما بين الصفا ومروى تسعى بالحجيج الناس",11,"إصدار سلام"],[17114,"ما أنسى عاشور ذبحوا زلمنا حرقوا خيمنا",12,"إصدار سلام"],[17113,"لما هوى جسمك في كربلا تجسدت في قتلك الأنبياء",10,"إصدار سلام"],[17112,"عطشانة اليتامى يا شاطي السلامة.. نزلنا يمك ضيوف يريت امواجك تشوف",11,"إصدار سلام"],[17111,"ضيعتك من ايدي عبد الله يا وليدي",11,"إصدار سلام"],[17110,"طفلة وشفت بالنوم جن والدي المظلوم يمي ويحاكيني ويقلي كافي اللوم",12,"إصدار سلام"],[17109,"سلام سلام يا حسين على كل طعنة وكل طبرة بجسمك سلام سلام",9,"إصدار سلام"],[17108,"صحت شيصير ردت تفسير شفت بالطف هاي العجايب",11,"إصدار سلام"],[17107,"يوم راحوا كل هلي وما ظلت خيام وين اخوي حسين وينه",14,"إصدار سلام"],[17106,"المن هالشمع ولمن الحنه جاسم من دما نحره تحنا",10,"إصدار سلام"],[17105,"الجراحات والدم المطلول أين عكف الزمان منها خميل يا حسين",11,"إصدار سلام"],[17104,"إحنا انصارك من أفكار فكرتنا تظهر نرخص دمنا وتعلمنا بجامعة حيدر",9,"إصدار سلام"],[17103,"صوت النبي المصطفى لقبرك ظهر هاتفه يا المجتبى وينعاك",5,"إصدار سراب"],[17102,"صوت المنادي ناعياً أدمى قلوب الناس هذا فراق المجتبى لحسين والعباس",7,"إصدار سراب"],[17101,"هاليوم لاجل الحسن ومصيبته مالوم وتهل الدمع شيعته",8,"إصدار سراب"],[17100,"تسمو لتبكي في ألم ترنو خيالاً من علم روحي فتلثم تربك",3,"إصدار سراب"],[17099,"زينب نادتك يا حسين بهونك رايده تنشدك شيعنا اخوك اليوم",6,"إصدار سراب"],[17098,"قل لابن العسكريين انا عراقي",18,"إصدار سامراء كالبقيع"],[17097,"هي عيني لاحت وفؤادي يتقطع لمصاب الهادي قد أنّ الصخر لبلواه جمرة أحزاني تنعاه",17,"إصدار سامراء كالبقيع"],[17096,"عشاق الحسين عشاق الحسين .. خذ يا سيدي عهد الوفا والله يشهد",5,"إصدار سامراء كالبقيع"],[17095,"أندبوا الموعود بالقلب الفجيع إن سامراء صارت كالبقيع",8,"إصدار سامراء كالبقيع"],[17094,"تحكيلك الزوار ناشدها ناشدها يتلاله بالانوار مرقدها مرقدها طفلة رقية",13,"إصدار زيارات"],[17093,"يا القاصد لقبر حسين اوقف وانحني ببابه هل دمعك على الخدين واسجد قبل اعتابه",14,"إصدار زيارات"],[17092,"يا يوم اشوف اعتابك واوقف حزين بباك وارجع ازورك يا حيدر وارجع ازورك",15,"إصدار زيارات"],[17091,"معصومة هاي اخت الرضا هاي النجيبة ماتت غريبة فاطمة ماتت غريبة",11,"إصدار زيارات"],[17090,"بعينك لو ان ضاق الفضا اقصد يا زاير للرضا",14,"إصدار زيارات"],[17089,"هاي ام الاكبر هاي ساهر جفنها وتعاين من بعيد جثث ابنها",11,"إصدار روح الأمين"],[17088,"صرخة ضمير حشاي تسمع صداها",7,"إصدار روح الأمين"],[17087,"جاءت اليه من السماء وبكفها ثوب البهاء قالت وادمعها دماء خذ ثوب مجدك يا حسين",19,"إصدار روح الأمين"],[17086,"يا بني الضيعتني بضيعتك مني دوهني زماني بك دوهني",9,"إصدار ذكريات 2 - مع قدماء الرواديد"],[17085,"بعد غيبة طويلة رجع ضعن العقيلة يا بو فاضل تلقاها رجع ضعن العقيلة",20,"إصدار ذكريات 2 - مع قدماء الرواديد"],[17084,"علي يا علي أول رجل من الكون صدقت دعوة دينك",10,"إصدار ذكريات 2 - مع قدماء الرواديد"],[17083,"أنا ام البنين ودهري ذبني - مع حمزة الزغير",17,"إصدار ذكريات 2 - مع قدماء الرواديد"],[17082,"نار بدليلي تسعر ما تنطفي يا الاكبر",11,"إصدار ذكريات 1 - مع قدماء الرواديد"],[17081,"لأصرخن صراخاً فوق أعنان السماء لأبكين عليك بدل الدمع دما",14,"إصدار ذكريات 1 - مع قدماء الرواديد"],[17080,"سهم النايبة بعيني وين اللي يدليني درب المشرعة منين يا قطعة الكفين",15,"إصدار ذكريات 1 - مع قدماء الرواديد"],[17079,"يا وليدي خلي الماي لا تطلب الماي",9,"إصدار ذكريات 1 - مع قدماء الرواديد"],[17078,"يا معبود متى يعود مهدينا",4,"إصدار حيدر حضرها"],[17077,"السلام عليك يا أم البنين يا أماً للعباس مقطوع اليمين",9,"إصدار حيدر حضرها"],[17076,"أم الشبيبة ماتت كئيبة بوحشة قبرها حيدر حضرها",17,"إصدار حيدر حضرها"],[17075,"صحنا وبدمع حزين يا أمير المؤمنين يا إمام الأمة يا خير العباد",4,"إصدار جرحك جدد كل جروحي"],[17074,"جرحك جدد كل جروحي هاي الليلة زينب انا ولاجلك نوحي هاي الليلة",22,"إصدار جرحك جدد كل جروحي"],[17073,"دار المرتضى بهاليوم ظل بس الحزن بيها",9,"إصدار جرح علي"],[17072,"بالأحزان يصرخ علي والعبرات دم تهلي",9,"إصدار جرح علي"],[17071,"يا حادي عشر نور بسما العصمة واختارك الباري تاسع اليمة",7,"إصدار جرح جبدك"],[17070,"صوت جبريل ينادي شيعوا نعش الجواد",12,"إصدار جرح جبدك"],[17069,"شكثر تصبر يا من صبرك جزع من عنده بتارك",8,"إصدار جرح جبدك"],[17068,"ذوبت يا بن المصطفى قلبي من بكاك",7,"إصدار جرح جبدك"],[17067,"جرح كبدك حفر لحدك متت وحدك مثل جدك",29,"إصدار جرح جبدك"],[17066,"يا حسين حادي ضعونا عزم على الشيل",6,"إصدار جرح الحبيب"],[17065,"ويلي على المسموم قضى العمر مهموم",5,"إصدار جرح الحبيب"],[17064,"يا حبيبي يا حسين نور عيني نور عيني يا حسين",10,"إصدار جرح الحبيب"],[17063,"زينب بالمعارة تصيح وما ظل من ولي عندي",5,"إصدار ثبت حق لدينا"],[17062,"ثبت الحق لدينا وبذكراك اهتدينا",18,"إصدار ثبت حق لدينا"],[17061,"اسمع ينادي حسين لا تنسوني يا شيعتي بشرب العذب ذكروني",22,"إصدار ثبت حق لدينا"],[17060,"يا حسين للدين انت روحه وذاته دمك كتاب الله حفظ آياته",6,"إصدار ترفق أيها السيف"],[17059,"ترفق أيها السيف الصقيل أتدري يا ترى من ذا قتيل",26,"إصدار ترفق أيها السيف"],[17058,"ترفق أيها السيف الصقيل أتدري يا ترى من ذا قتيل",7,"إصدار ترفق أيها السيف"],[17057,"التفت واصرخ يا حماي الضعينة يا عباس يا عباس",11,"إصدار ترفق أيها السيف"],[17056,"يا شاطي الموت حاكيني انا العباس تدريني اريد الماي",24,"إصدار تأريخ الاحزان"],[17055,"هاك دمع عيني يا أم الحسين .. لك في الأحشاء قبر كلما مر الزمان",19,"إصدار تأريخ الاحزان"],[17054,"لا صبر يا بن العسكري فشرعة الهادي النبي استنصرت انصارها",7,"إصدار تأريخ الاحزان"],[17053,"سوري البنيته طايح لقيته .. يا ابني يا علي من بين ايدي تروح",12,"إصدار تأريخ الاحزان"],[17052,"تاريخ الأحزان جروحي أنا فاطم أم المذبوح",26,"إصدار تأريخ الاحزان"],[17051,"ماذا غدا يجري يا طلعة الفجر لا تهجعي وابك معي يا طلعة الفجر",10,"إصدار بني هاشم"],[17050,"وحرام تستريح أيها الجفن الجريح إن بي قلب يصيح يا حبيبي يا حسين",13,"إصدار بني هاشم"],[17049,"ليلاً ونهاراً من مكة سار حسين ذو اللواء ومصباح السماء",9,"إصدار بني هاشم"],[17048,"سافر عزيز الزهراء للغاضرية ويا بنين الطيبين هاي المسية",8,"إصدار بني هاشم"],[17047,"يا عباس يا ضوى عيوني يا عباس رجعت ضعوني",10,"إصدار بني هاشم"],[17046,"الله الله .. عاشت بنو هاشم بالحسين نفديهم بالروح واليدين",8,"إصدار بني هاشم"],[17045,"الوداع حسين يا بن امي الوداع باشر ابقى محيرة والخيم متوجرة",9,"إصدار بني هاشم"],[17044,"نزلت ضيوم الفاجعة عالمشرعة وراعي العلم جف النهر من منبعه",8,"إصدار بني هاشم"],[17043,"يحق لمقلتي تهمي الدموعا على من رضضوا منها الضلوعا",10,"إصدار بنت محمد"],[17042,"يا الما تنسى ثارك ملينا انتظارك",13,"إصدار بنت محمد"],[17041,"دفعوا باب الدار بوي .. وبصدري المسمار بوي",13,"إصدار بنت محمد"],[17040,"نقسم بالضلع المهشوم يا زهراء لو كنا وياك بهاليوم",11,"إصدار بنت محمد"],[17039,"أماه يا أماه.. للأمهات يشكو الحنان تحت أقدامها الجنان",14,"إصدار بنت محمد"],[17038,"الله قد أرادها لعرشه استعادها قال ارجعي ايتها الزكية لربك راضية مرضية",14,"إصدار بنت محمد"],[17037,"شلون نجمعه دمعة وجمرة لمصابك يا ام العترة",7,"إصدار بنت محمد"],[17036,"دارك يا علي كانت امس دار الإمامة هالليلة صفت يا با الحسن دار اليتامى",11,"إصدار بنت محمد"],[17035,"يا بن امي جارت الدنيا علينا يا اخي انا من الأسر أتينا",13,"إصدار بنت علي"],[17034,"يا الزاير طوف طوف طوف حضرتها وبعينك شوف هيبتها",18,"إصدار بنت علي"],[17033,"يا دهري يا غدار انا العقيلة بت حيدر الكرار حامي دخيله",13,"إصدار بنت علي"],[17032,"من ظلم الدهر قلبي انكسر خوي يا عباس مثلي من صبر عندك خبر خوي يا عباس",17,"إصدار بنت علي"],[17031,"خوي شبيدي يا بن الزكية عنك رحت دمعي يكت يا بن الزكية",13,"إصدار بنت علي"],[17030,"إن كان عندك عبرة تجريها فانزل بأرض الطف كي نسقيها",10,"إصدار بنت علي"],[17029,"ياريح الهاب وياك وديني ازور حباب غياب عن عيني",17,"إصدار بنات الحسين"],[17028,"يا بوي شلي بعمري وتيمت من زغري",20,"إصدار بنات الحسين"],[17027,"قبل ما تروح وتهاجر يا طير الصاف تاليني اخذني وياك لاحبابي وعلى الجنحان خليني",13,"إصدار بنات الحسين"],[17026,"عقب عزنا يا بو سكينة صرنا نتستر بيدينا",12,"إصدار بنات الحسين"],[17025,"تقاسمتي الرزايا مع القوم الضحايا.. سكينة الطهر سلام سلام",10,"إصدار بنات الحسين"],[17024,"هكذا جسم محمد مزقته النصول.. ذا شبيه الرسول بين جرد الخيول",21,"إصدار بكاء السماء"],[17023,"من يطلع المصباح تطلع مهج وارواح.. كل زلمنا الليلة يمنا ليلة عاشر ليلة رهبة",20,"إصدار بكاء السماء"],[17022,"يا الغايب بثارك قوم نامت عين فجارة.. عالمسموم واويلاه",14,"إصدار بعين الشهادة"],[17021,"يا صاحب الزمان يا سيدي الأمان .. يا يوم شمسك بالسماء نشوفها",7,"إصدار بعين الشهادة"],[17020,"دمع الأصول يفيض بعين الشهادة أمسى الحسن مسموم وهذا العهد مرسوم",23,"إصدار بعين الشهادة"],[17019,"بأي ذنب فجروا المرقدين واستكبروا إذ هدموا القبتين",11,"إصدار بعين الشهادة"],[17018,"ويلي على الكرار ويلي على حامي الجار ريضوا بنعش المرتضى",6,"إصدار بعد ما أشوفك"],[17017,"طفلة وتهضموها لمن تعيفوها عد من تخلوها وياكم اخذوها",15,"إصدار بعد ما أشوفك"],[17016,"حسين يا حسين حب القضاء جاري هبت رياح البين والأمر للجبار",7,"إصدار بعد ما أشوفك"],[17015,"أخاف من اعوفك بعد ما أشوفك إذا ما تجيني أقدر ظروفك",13,"إصدار بعد ما أشوفك"],[17014,"أنا علي أنا القتيل من غير جرم دمي يسيل",13,"إصدار بعد ما أشوفك"],[17013,"إن الذي رباني ملقى على الكثبان جداه من يرعاني",12,"إصدار بعد ما أشوفك"],[17012,"هالليلة العباس بوادي وانت بوادي يا علي",11,"إصدار بعد ما أشوفك"],[17011,"يا الغايب لثارك قوم نامت عين فجارة",8,"إصدار بدر الإمامة"],[17010,"أمسى العالم يعيش بظلامه وتغير نظامه هالليلة انفقد بدر الإمامة",33,"إصدار بدر الإمامة"],[17009,"يا جدي تسمع شكوتي.. خانت أيامي والقلب ضامي .. ريتك تشاهد حالتي عالترب دامي",13,"إصدار بحر الزود"],[17008,"لو تجري ليل نهار دمعي يا دمعي ما تطفي هاي النار دمعي يا دمعي",14,"إصدار بحر الزود"],[17007,"يا عباس انا اختك زينب اشكيلك واسمع شكواي",14,"إصدار بحر الزود"],[17006,"انهض وسل بتارك يا المهدي واطلب ثارك والباب قوم انشدها",13,"إصدار بحر الزود"],[17005,"يا شيال بحر الجود ريّض والنعش رده",13,"إصدار بحر الجود"],[17004,"لا تغفل ترى مسافر عضيدك",10,"إصدار بحر الجود"],[17003,"شالوا الجنازة والوديعة تصيح يا حسين بجنازة المسموم ريض يا ضوا العين",9,"إصدار بحر الجود"],[17002,"حادي الضعن نوخ رحلي هاي المدينة ودار أهلي بالطف عفت قبر المظلوم",30,"إصدار بحر الجود"],[17001,"قلي يا الميمون وين والينا راح ابو السجاد لو يرد لينا",6,"إصدار باب النجاة"],[17000,"يا ابني صرخت يا حسين ضلعك وضلعي غيرن وضعي وما نشف دمعي",6,"إصدار باب النجاة"],[16999,"شيعتي يا كرام يا عظام المقام فاندبوا يا حسين بفؤاد حزين",3,"إصدار باب النجاة"],[16998,"يا سائلي عن كربلا ها هي فانظر لها بعينك الباكية",3,"سيدي يا حسين أنت نور اليقين هتفت كربلاء يا منار الإباء"],[16997,"أخذ الأصل والجوهر وتمسك بهالمنظر أخدم بصافي النية ما يخيبك راعيّ",13,"إصدار باب النجاة"],[16996,"يا مهدينا الوعد وينه",17,"إصدار أين الطالب"],[16995,"يا مهدينا الضلع ما ننسى ثاره .. وعلي جدك علي هجموا لداره",14,"إصدار أين الطالب"],[16994,"يا غائباً عنا ولست بغائب لا زلت مثل الشمس بين سحائب",1,"إصدار أين الطالب"],[16993,"طال الوعد طال يا موعود يا موعود",8,"إصدار أين الطالب"],[16992,"أين معز الأولياء.. أين الطالب بدم المقتول بكربلاء",7,"إصدار أين الطالب"],[16991,"أما تدري بما يجري فهل ترضى .. عاف صبري شحمل صدرك يا مهدينا",10,"إصدار أين الطالب"],[16990,"هالدنيا عاشت كلها بخيالك من دمك اخذت صورة جمالك",13,"إصدار آية الصبر"],[16989,"أبد والله لن ننسى حسيناً وذا عهد ومعهود علينا",14,"إصدار آية الصبر"],[16988,"كربلا لا تهجعي ههنا وابكي معي ههنا اقتل صبراً بسيوف الألم",15,"إصدار آية الصبر"],[16987,"صاحب الأمر ضاقت الصدور فينا",4,"إصدار آية الصبر"],[16986,"زينب هالمسية تصيح وين المرتضى وينه ؟",12,"إصدار آية الصبر"],[16985,"إن جن ليلي مقلتي يجري الأسى فيها جمراً يحاكيها يبكي ويبكيها",5,"إصدار آية الصبر"],[16984,"يا مظلوم يا مظلوم بارينا رافع شانك",5,"إصدار أنت ثاري"],[16983,"يا مظلوم يا مظلوم نجري الدمع لمصابك",9,"إصدار أنت ثاري"],[16982,"آه يشكو للمنايا",8,"إصدار أنت ثاري"],[16981,"إمامي وطاعتي واجب أمثل نهيك وأمرك علومي من بحر علمك ثباتي من جبل صبرك",17,"إصدار أنت ثاري"],[16980,"أنت ثاري وثأر الله يا إمامي",10,"إصدار أنت ثاري"],[16979,"أنا المقتول في الطف قطيع الرأس والهفي",24,"إصدار أنت ثاري"],[16978,"أبناؤك الأحرار يا فاطمة نحو ربوع نصرها قادمة",13,"إصدار أنا الزهراء"],[16977,"أنا الزهراء وما أدري كسرك أصعب لو كسري",14,"إصدار أنا الزهراء"],[16976,"أمك أنا يا حسين طفلك وين دليني صار الجرح جرحين بالطفلين واسيني",19,"إصدار أنا الزهراء"],[16975,"يا عيني ابكي ودمعك خل يهل دم على الزهراء وضلعها اللي تهشم",7,"إصدار أمنا الزهراء"],[16974,"يا موت انشدك يا غاية عندك اكشف لي سرها.. قال انا قاصد للزهرا رايد آخذ عمرها",22,"إصدار أمنا الزهراء"],[16973,"يا ديان موتي حان واغوثاه ادركني يا الله",25,"إصدار أمنا الزهراء"],[16972,"يا أمنا الزهرا قومي اهجري القبرا وأنت أدرى.. ما زالت النار تحكي لك الدار",30,"إصدار أمنا الزهراء"],[16971,"ويلي عالزهرا المهمومة انوحن والمدامع عالوجن نهرا",5,"إصدار أمنا الزهراء"],[16970,"كف الدفع باب الدار شوف شترك من آثار",33,"إصدار أم النبي"],[16969,"طلعت من كوكب العرش تقول من يدانيني أنا أم الرسول",10,"إصدار أم النبي"],[16968,"الواثبين لظلم آل محمد ومحمد ملقى بلا تكفين",15,"إصدار أم النبي"],[16967,"ماتت بنت وصي الله فلندعوا إنا لله",36,"إصدار أم المصائب"],[16966,"غريب يا ابن هند كيف تجرا بأن تأتي بنا للشام أسرى",31,"إصدار أم المصائب"],[16965,"أخاف من اعوفك بعد ما أشوفك إذا ما تجيني أقدر ظروفك",33,"إصدار أم المصائب"],[16964,"ليش ما وصتهم يشيعوها ويم ولدها الأربع يدفنوها",5,"إصدار أم البنين الأطهار"],[16963,"يا أم البنين المؤمن يحضره المختار لو نزلوه بقبره وام البنين الاطهار كرمها رب القدرة",22,"إصدار أم البنين الأطهار"],[16962,"السلام عليك يا أم البنين أم البنين الطيبة الطاهرة ماتت حزينة وثاكلة",13,"إصدار أم البنين الأطهار"],[16961,"كل محب بالجنة اطمأنت نفسه لارض وسما الخالق وبدره وشمسه",13,"إصدار أم الأقمار"],[16960,"بعد كسر الضلع هل أغمضت عين ؟ إنني أسأل يا أم الحسين",8,"إصدار أم الأقمار"],[16959,"أم البنين الحرة مهمومة تجري العبرة يم بت محمد هالليلة يم بت محمد",24,"إصدار أم الأقمار"],[16958,"ويلي على المسموم قضى العمر مهموم",7,"إصدار إلهي"],[16957,"عجايب يا رسول الله وغرايب يا ابو العترة الحسن قبره بحماك شلون ترضى ينهدم قبره",7,"إصدار إلهي"],[16956,"إلهي باسمك الاعظم واسراره الهي رد غريب الدار لدياره",31,"إصدار إلهي"],[16955,"هذا علي مع الرسول كل بدمع الأسى يقول يا حسيناً يا ذبيح",11,"إصدار النبي محمد"],[16954,"سيد الرسل يفتح رسل ولأمته يعاتبها ما يضل عذر يوم الحشر والخالق يحاسبها",15,"إصدار النبي محمد"],[16953,"سل كربلا كم من حشى لمحمد نهبت بها وكم استجثت من يد",6,"إصدار النبي محمد"],[16952,"عفت قبري بدمع يجري أنوح ومهجتي تنادي أصيح أنا النبي الهادي",14,"إصدار النبي محمد"],[16951,"مصاب الجرى بعاشور غيب شمس وبدور غيبت بنينك يا الهادي وينك",12,"إصدار النبي محمد"],[16950,"أقمار الغوالب غابت بالحراير يا المصطفى وريحانتك قطعوا وريده",8,"إصدار النبي محمد"],[16949,"ونة وحسرة ونوح ايتام زينب ردت من الشام",7,"إصدار المحكمة"],[16948,"ليش يا دهري شلك عليّ.. مو خلص صبري ارحم شوي",12,"إصدار المحكمة"],[16947,"يا سهم العين احكي وياي انت اصعب لو سهم الماي",13,"إصدار المحكمة"],[16946,"زهراء يا أماه نشكوا إليك الآه بالدمع والأحزان عدنا إلى الأوطان",10,"إصدار المحكمة"],[16945,"جاوب يراس الرمح كل منحر الشايله كم لوعة وشكم جرح شتعرف يا هالعايلة",15,"إصدار المحكمة"],[16944,"يا ثار الله وحامي الملة هالحب كله يصيح حسين",12,"إصدار المحكمة"],[16943,"أسأل وين وانا بحيرة عن حسين مو عن غيره",9,"إصدار المحكمة"],[16942,"يا شيعة لا تلوموني ... مصيبة تهدم الأكوان يوضحها علي السجاد",17,"إصدار الكون يبكي"],[16941,"جابر ما دريت شصار بالطف ونواحيه وما تدري خدر زينب راح ومشت مسبية",13,"إصدار الكون يبكي"],[16940,"أكواننا تبكي على خير الملا أين رسول الله",33,"إصدار الكون يبكي"],[16939,"بعطش قلبي اعتنيتك نبع صافي لقيتك خيالك ساكن بعيني ولا لحظة نسيتك - العباس",11,"إصدار العدل السماوي"],[16938,"عجت العصرين واسود الفضا من طحت يا حسين يا ابن المرتضى",6,"إصدار العدل السماوي"],[16937,"زينب لفت يم حسين لكن قابعة بالهم",11,"إصدار العدل السماوي"],[16936,"جاءت اليه من السماء - بانت مشعشعة الجبين - خذ ثوب مجدك يا حسين",9,"إصدار العدل السماوي"],[16935,"لي حزن يعقوب لا ينفك ذا لهب بصرع نصب عيني لا الدم الكذب",13,"إصدار العدل السماوي"],[16934,"حياتي لست أرضاها إذا ما العز يرعاها حسيناه ثار الله",14,"إصدار العدل السماوي"],[16933,"الله يا حامي الشريعة الله أتقر وهي كذا مروعة الله يا حامي الشريعة",9,"إصدار العدل السماوي"],[16932,"دمك يساوي العدل السماوي وجهك تجسد محمد",12,"إصدار العدل السماوي"],[16931,"شفت بالنار خيمة مستعرة ذكرت الدار وفاطمة الزهرا",22,"إصدار السماء انفطرت"],[16930,"جينا ننعاهد ما نترك نهجك يا القائد.. انت القائد واحنا جنودك",12,"إصدار السماء انفطرت"],[16929,"السماء انفطرت والنجوم انكدرت حينما غاب الحسين - مع زيارة الإمام الحسين عليه السلام",32,"إصدار السماء انفطرت"],[16928,"يا مسموم جينا لدارك صرنا اليوم من زوارك ذكراك يا الكاظم تعيش ويانا",14,"إصدار السم في أحشاء موسى"],[16927,"يا قلب ذوب ويا دمع عين التفجر للذي قضى بسجن الرجس قلبه مفطر",9,"إصدار السم في أحشاء موسى"],[16926,"السم في أحشاء موسى سرى من ذا يواسي اليوم خير الورى",18,"إصدار السم في أحشاء موسى"],[16925,"اخذتي زهرة سنيني يا دنيا.. بعد قولي شتطلبيني يا دنيا",15,"إصدار السم في أحشاء موسى"],[16924,"يا زهرا يا زهرا يا زهرا يا ابنة الهادي ويا أم الهداة",5,"إصدار الزهراء في كربلاء"],[16923,"هذا حسين ههنا قد مزقوه بالقنا يا فاطمة يا فاطمة",10,"إصدار الزهراء في كربلاء"],[16922,"عليل ينادي بالعبرة أظنها حضرت الزهراء",16,"إصدار الزهراء في كربلاء"],[16921,"بيا حالة شافت فاطمة عبد الله مخضوب بدما",12,"إصدار الزهراء في كربلاء"],[16920,"بت حيدر بعبرة تستقبل الزهرا واشتنفع الحسرة",13,"إصدار الزهراء في كربلاء"],[16919,"أم البنين الحرة مهمومة تجري العبرة يم بت محمد هالليلة يم بت محمد",12,"إصدار الزهراء في كربلاء"],[16918,"يا علي وحدك حضرته بايدك دفنته يا علي",12,"إصدار الرزايا"],[16917,"مجروح قلب المختار ويسيل دمع الكرار والزهرا تبكي دموم",17,"إصدار الرزايا"],[16916,"لولا سقوط جنين فاطمة لما أودى لها في كربلاء جنين",10,"إصدار الرزايا"],[16915,"كلما نذكر نوقف بمحراب نذكر نورك اللي غاب",19,"إصدار الرزايا"],[16914,"انقضت ليلة وبعد ليلة تمر بينا تودعنا وتيتمنا يا والينا",15,"إصدار الرزايا"],[16913,"شحسبت من ودعتني انا زينب يا العفتني يوي عقبك يتمتني",14,"إصدار الرزايا"],[16912,"تذكر كسرها بمحنة دهرها تعنى لقبرها وراح حسين",13,"إصدار الرزايا"],[16911,"آه واويلاه يا حيدر علي العالم العلوي انفجع بمصابه",11,"إصدار الآية الكبرى"],[16910,"مولاي علي خير ولي فارس خيبر برجاك بحماك في ساعة المحشر",6,"إصدار الآية الكبرى"],[16909,"يا الطايح بمحرابك اهتز العرش لمصابك هز العرش لمصابك",16,"إصدار الآية الكبرى"],[16908,"يا حيدر قوم واسكب العبرة الحسن مظلوم عاين لقبره",14,"إصدار الامام الحسن المسموم"],[16907,"يا سائلاً أين الإحسان اليوم أمسى في الأكفان قولوا اذا تلك السنن تحيا بمن بعد الحسن ؟",15,"إصدار الامام الحسن المسموم"],[16906,"وسط القلب يا حسين نارك وناري شيطفي هالنارين نارك وناري",14,"إصدار الامام الحسن المسموم"],[16905,"كبدك وكبدي يا ابن الزكية بين سم وسهم والأشد يا ألم",13,"إصدار الامام الحسن المسموم"],[16904,"عالغبرة مطروح يا ابن امي يا ابن امي",9,"إصدار أصرخ ليل نهار ياكرار"],[16903,"يا با الحسن ظليت عقبك غريبة ما تنخمد للموت نار المصيبة",19,"إصدار أصرخ ليل نهار ياكرار"],[16902,"حرت وعيوني ما ينشف دمعها صدق ام الحسن كسروا ضلها ؟ اريد تجاوبوني",16,"إصدار أصرخ ليل نهار ياكرار"],[16901,"أصرخ ليل نهار يا كرار يا كرار",14,"إصدار أصرخ ليل نهار ياكرار"],[16900,"ردت اعرف المظلوم يعود لدياره هالليلة بالقرآن خذت استخارة",31,"إصدار اسأل المظلوم"],[16899,"ذبني الدهر يا جسام قلبي انفطر يا جسام",12,"إصدار اسأل المظلوم"],[16898,"بأي ذنب فجروا المرقدين واستكبروا إذ هدموا القبتين",20,"إصدار اسأل المظلوم"],[16897,"آه واويلاه يا أم البنين جئت من غدر زماني أحتمي",10,"إصدار اسأل المظلوم"],[16896,"جينا لزينب متعنيها بمصيبة أمها نواسيها",18,"إصدار أخذتي زهرة سنيني"],[16895,"تبكيكي عيني زهرة ساجمة يا زهرة الفردوس يا فاطمة",7,"إصدار أخذتي زهرة سنيني"],[16894,"اخذتي زهرة سنيني يا دنيا.. بعد قولي شتطلبيني يا دنيا",29,"إصدار أخذتي زهرة سنيني"],[16893,"يا أيها الأكبر تسقى من الكوثر إذهب إلى المختار ما أقصر الأعمار",18],[16892,"عبد الله يا ابني دهرك سلبني .. يا زهرة سنين العمر عبد الله يبني",12],[16891,"يا ابن يا الأكبر طالت النومة بعدك تراني اليوم مظلومة",9],[16890,"بآهاتي لقوني زينب تعرفوني بالغرب عفتوني للوطن ردوني",17,"أودعكم يا خوتي واسكب العبرة اغص بلوعتي واتلوى بالحسرة"],[16889,"يا من جهلت العدل والصدق أين قم واتجه بالقلب نحو الحسين",5],[16888,"زينب يا التنشدوني عليها بالخرابة منزليها",10],[16887,"تلك الأضاحي من بني عمرو العلا قد مزقوها بالقنا في كربلا",7],[16886,"مر القبر يا كرار وبناتك تعناها شوف شحالها بهالليل من ودعت واليها",15],[16885,"بين الذبيح وبلا دفن بين الرهين وسط السجن.. يا ما صحت يا ما نحت هالمنذبح مظلوم",13],[16884,"غريباً أرى يا غريب الطفوف توسد خديك كثبانها",13,"إصدار للبكاء بقية"],[16883,"لا تعذلونا ههنا كربلاء في دمنا والنحر والمصرع",6,"مشترك مع حمزة الزغير"],[16882,"يا حسين ذا ندائي يا حسين في سمائي يا حسين",9],[16881,"ألا يا حيدر.. منادي المحشر فليت نداك بالطف بهذا المنحر",9],[16880,"ليلى نادت ليش يا وليدي عفتني آه يا بني .. وبسهم هجرك يا الاكبر صوبتني",4],[16879,"يا زوار انحبوا وابكوا علي بنت حسين انا واسمي رقية",8],[16878,"يا وليدي يا دم يسيل بوريدي يا عبد الله يا وليدي",9],[16877,"إنا لله .. ذبح الحسين بكربلا ظام فواويلاه.. إنا لله",8],[16876,"يا غايبنا بخطر أصبح وضعنا وغيابك فجعنا إلك يا ابن الحسن آخر دمعنا",8,"إصدار صوت الراية"],[16875,"قد عدت والأيتام نروي لك الآلام بالرأس جئنا سل أين كنا نروي لك الآلام",13,"إصدار صوت الراية"],[16874,"ثورة وبالطف مولدها زينب صارت قائدها.. ثورة بنت الكرار",9,"إصدار صوت الراية"],[16873,"ليت القيود لها لسان محدِّث تروي لنا ما قد خفا من أنة السجاد",10,"إصدار صوت الراية"],[16872,"وينك يا عباس .. كف الحقد لمن وصل ثغر حسين وينك يا عباس",8,"إصدار صوت الراية"],[16871,"تسيل كل دمعة على خدودي وتصيح .. واحسيناه واحسيناه",8,"إصدار صوت الراية"],[16870,"خذ ولائي كربلائي خذ ولائي كربلائي.. لو تعبن الرجلين اوصل زحف لحسين",12,"إصدار صوت الراية"],[16869,"ألا خذني من الحزن حميم سال من جفني",5],[16868,"نوحي على الأولاد يا زهرا الحزينه واحد في كربلا وواحد في المدينة",6],[16867,"أنت بعدي سر عهدي يا جلال الله .. يا ابن امي كل همي للذي تلقاه .. يا حسين",9],[16866,"ناح على سبط الرسول الندى ومن تخوم العشر جاء الصدى لقد أصيب الحسن المجتبى",7],[16865,"أنا المسموم يا زهراء فقومي وافتحي القبرا",13],[16864,"طفلة وتهضموها لمن تعيفوها عد من تخلوها وياكم اخذوها",17,"مشترك مع الشاعر جابر الكاظمي"],[16863,"اجتنا يا العقيلة رسالة من العليلة تقول الهم لفاني",21,"مشترك مع الشاعر جابر الكاظمي"],[16862,"قبل ما تروح وتهاجر يا طير الصاف تاليني اخذني وياك لاحبابي وعلى الجنحان خليني",19,"مشترك مع الشاعر جابر الكاظمي"],[16861,"يا مسافر ويت تريد لا ترحل عني بعيد ما اقدر اتصبر لا ترحل عني بعيد",21,"مشترك مع الشاعر جابر الكاظمي"],[16860,"تبا لك يا أمتي بدر هوى من عترتي هذا علي هذا علي",14,"مشترك مع الشاعر جابر الكاظمي"],[16859,"يا آل سفيان كفى يا أمة الطغيان هذا شبيه المصطفى يا امة الطغيان",21,"مشترك مع الشاعر جابر الكاظمي"],[16858,"حضر بالطف رسول الله وتحير فقد جاسم اشد لو فقد الاكبر",21,"مشترك مع الشاعر جابر الكاظمي"],[16857,"حضر عندك علي جدك.. سميك يا علي الاكبر ينوح بمصرعك حيدر",23],[16856,"آه لمصابك يا زين عبادها زلزل العالم وسبع شدادها",7],[16855,"قلبك سفينة نوح يا خامس اهل النوح ببحر المصايب شفت العجايب",23],[16854,"راية محمد خليها بايدك سجل ملاحم من دم وريدك",24,"عباس اجت وكبدتي عليك مدمية"],[16853,"يا حسين حادي ضعونا عزم على الشيل",16],[16852,"شلون اصبر على الآه واترك نحيبي بيدي دفنت بالقاع جثة حبيبي",26],[16851,"ويلي على المسموم قضى العمر مهموم",6],[16850,"جاءت اليه من السماء وبكفها ثوب البهاء قالت وادمعها دماء خذ ثوب مجدك يا حسين",26],[16849,"هاي ام الاكبر هاي ساهر جفنها وتعاين من بعيد جثث ابنها",12],[16848,"الله قد أرادها لعرشه استعادها قال ارجعي ايتها الزكية لربك راضية مرضية",13],[16847,"عبرنا الحزن بالتهليل والتسبيح .. نقسم بالضلع المهشوم يا زهراء لو كنا وياك بهاليوم",11],[16846,"يحق لمقلتي تهمي الدموعا على من رضضوا منها الضلوعا",9],[16845,"دارك يا علي كانت امس دار الإمامة هالليلة صفت يا با الحسن دار اليتامى",11],[16844,"شلون انجمعن دمعة وجمرة لمصابك يا ام العترة",7],[16843,"يا الما تنسى ثارك ملينا انتظارك",13],[16842,"حرقوا باب الدار بوي .. وبصدري المسمار بوي",13],[16841,"عايلة وايتام من الشام ردينا خل عندي هموم يا مظلوم خلينا",20],[16840,"عذبني درب الشام ما طبق جفني ونام",20],[16839,"حضر عندك علي جدك.. سميك يا علي الاكبر ينوح بمصرعك حيدر",14,"استديو"],[16838,"الرأس المقطوع يا حيدر يا حيدر.. في رمح مرفوع يا حيدر يا حيدر",11],[16837,"ميعادك صار صار صار يا الاكبر.. مطلوب بثار ثار ثار من حيدر",19],[16836,"سلام الله على الخد التريب .. سلام الله على الشيب الخضيب",15],[16835,"حضر بالطف رسول الله وتحير فقد جاسم اشد لو فقد الاكبر",16],[16834,"يا وليدي كل حن القلب حنيته وعليك ضلعي بالحزن حنيته - القاسم",22],[16833,"هاي امي الربتني ولهذا الموقف رادتني بالمدمع نادتني وياك استشهد وصتني",17],[16832,"حسين حسين حسين.. يا حسين حادي ضعونا عزم على الشيل",6],[16831,"يا سائلي عن فاطمة مصابها ما أعظمه .. ناعي الاسى يصرخ في المدينة",12],[16830,"أقصدوني فأنا اسمي الحسين اقصدوني انا كهف الخائفين",10],[16829,"ناحت سكنة وزينب يمها وانشغلت كل وحدة بهمها",9],[16828,"رقية فزت من النوم مرعوبة وتدير العين مذهولة فكر ظلت تتلفت يسار يمين",9],[16827,"هاي الطاهرة اللي قدمت اربع كواكب لاذت بالايمة وجاورت اربع مراقد",10],[16826,"نارين شبوها القوم نارين تسعر لليوم ضلعين انهشمت للعترة ضلع حسين وضلع الزهرا",9],[16825,"يا الغايب ما تهتم لو عندك انصار ولثارك تتقدم يا صاحب الثار",11],[16824,"بشعوري انرسمت الصورة وبديت انحب اجى المهدي لضريح السيدة زينب",3],[16823,"يا علي.. ما أعلم بيا يوم بيا ساعة أظهر.. وبسافي آخذ ثار دمك يا الاكبر",14],[16822,"يا مهدي بريد القلب وافاك يا مهدي.. سئمت العيش لولاك يا مهدي",9],[16821,"انا المنتظر حجة الباري لثارك يا قمر طال انتظاري",6],[16820,"بالطف لو كنت موجود يوم العاشر بعاشور .. تلقى الغايب الموعود يم حسين جده يزور",11],[16819,"العليلة تنوح على المذبوح بقلب مجروح تحاكي الليل",9],[16818,"يا معبود متى يعود مهدينا",4],[16817,"يا دنيا .. اخذتي زهرة سنيني يا دنيا.. بعد قولي شتطلبيني يا دنيا",17],[16816,"حسين يا شهيد.. يا حسين يا حسين.. أيها الناس اسمعوني وانسبوني جدي محمد والكل يشهد",30],[16815,"يا قلبي يا صابر علي من تكابر بعد ليلة وحده حبيبك يهاجر",15],[16814,"وهج الظما نزف الدما يحكي فما في الحزن واويلاه",8],[16813,"أصلي عليك أبا الفرقدين عراق علي عراق الحسين",9],[16812,"يا مسموم ناح العرش لمصابك.. صاحت عقيلة حيدر يا بن امي دمع اختك جرى",12],[4673,"كل قطرة دم بشرياني تهتف بإسمك يا حسين",21,"(قراءة2)"],[4672,"شفت بالنار خيمة مستعرة ذكرت الدار وفاطمة الزهراء",24,"(قراءة2)"],[4671,"قالوها اصحاب العبر والأمثال أطباع هاي الدنيا كل يوم بحال",7],[4670,"آمنه بحبك يا حسين انت المنقظ دنيا ودين",25],[4669,"حرم عندي وحق جدي سواد الليل أمهلوني",21,"(قراءة2)"],[4668,"الدمع وعيني ما افترقا وليوم مصابك قد خلقا",19],[4667,"ام البنين اليوم تسأل عن المظلوم",26],[4666,"آه يا حسين ومصابه",2],[4665,"يهل تنشد على مسلم قتل وانقتل بالحومة",9],[4664,"يالأكبر يالأكبر يوليدي يالأكبر عاين امك تنحب يمك",21],[4663,"يا سائلي عن كربلاء ها هيا فنظر لها بعينك الباكية",4],[4662,"وأربع بدور الدهر أخفاها أم البنين تنادي",6],[4661,"هجمت العسكر وخيمتنا تسعر بوي يا حيدر",23],[4660,"آه يبني ياالأكبر آه يبني يالأكبر",13],[4659,"وأريد العهد منك يالقلت بحماي ما انت القلت قومي لكربلا وياي",5,"هوسات"],[4658,"ليث المعارك عباس هاك استمع عنوانا هز رايته والسيف",9],[4657,"عبد الله يبني بكربلاء هضمتني دنياي",9],[4656,"زينب نادت ومن قلب ضمي ليته لا كان نهر العلقمي",7],[4655,"زينب صاحت بهالصوت تعنيتك يابو اليمه",5],[4654,"ربيتك يا جاسم وتعبت برباك شهيد تروح مني روح الله وياك",6,"هوسات"],[4653,"دمع العين طفّى شموعك",7],[4652,"آه يوليدي رحت من إيدي وخذت الروح",9],[4651,"الوادم لو لفاها الليل تعد الليل للونسه",10],[4650,"اريد انعاك فلا انساك يا عبد الله اهز مهدك",15],[4649,"ابد والله لن ننسى حسيناه",7],[4648,"عريس وقدم نحره آمنا بهاي الفكره فكره وصارت نبراس معناها الحب للناس",28],[4647,"أمير المؤمنين يا شاه مردان",14,"استديو «يا علي» فارسي"],[4646,"العالم والدنيا هتفا آه لرحيلك و آسفاه",2,"استديو «واعليا» شعر"],[4645,"والاملاك حزن القلب ما عوفك والاملاك",1,"استديو «واعليا» أبوذية"],[4644,"فقدناك أميرا وللحق نصيرا وليا يا وليا وداعاً يا عليا",2,"استديو «واعليا» شعر"],[4643,"اشدد حيازيمك للموت فإن الموت لاقيك",2,"استديو «واعليا» شعر"],[4642,"سلام على اهل القبور الدوارس كانهم لم يجلسوا في المجالس",2,"استديو «النفس اللوامة»"],[4641,"شلون بيه وثقل وزن حسابي وانملى من المعاصي كتابي",14,"استديو «النفس اللوامة»"],[4640,"يا ابن آدم لا تكن ممن يطلب التوبة بطول الأمل",3,"استديو «النفس اللوامة» موعظة"],[4639,"باتو على قلل الأجبال تحرسهم غلب الرجال فلم تنفعهم القلل",2,"استديو «النفس اللوامة» شعر"],[4638,"I wanted you to stay",8,"استديو «ولي الله»انجليزي"],[4637,"علي علي علي يبويه وياك أريدن ينحفر قبري",17,"استديو «في مصاب أبي تراب»"],[4636,"علمنا خبر ما وصل من عندك علمنا ودهرنا على الحزن والهم علمنا",3,"نعي"],[4633,"جوهرة القدس من الكنز الخفي",13,"استديو «جوهرة القدس» مع جليل الكربلائي"],[4632,"خلق الله علياً من نوره + دخلو محراب الرحمن وأصابو رأس القرأن",12,"استديو «جوهرة القدس» مع جليل الكربلائي"],[3893,"كل قطرة دم بشرياني تهتف بإسمك يا حسين",20,"استديو «قوس السماء»"],[3892,"والله لن انساك يا كربلا لو قطعوني مفصلاً مفصلا",13,"استديو"],[3891,"شيعتي يا كرام يا عظام المقام فاندبوا يا حسين",13,"استديو «وحي القوافي»"],[3890,"بنت البتول الشافعة لابن الوديعة تودعه",13,"استديو «وحي القوافي»"],[3889,"كربلائي انا كربلائي انا بل حسينيّ انا بل حسينيّ انا",11,"استديو"],[3888,"يا حسين انصارك تعرفنا",7],[3887,"صلى عليك مليك السماء جسم صريع بالعراء",33],[3886,"صدق الموت حين ماتت ضمائر المآسي تجدد",29],[3885,"هلأمة يهاديها بالعترة اشتوصيها",34],[3884,"الكرار جهز للرسول الأكفان وبكفه وسد جسمه",9,"نعي - 28صفر 1422هـ"],[3883,"باب الحوايج مسموم واحنا نصيح بهاليوم",30],[3882,"آه يا موسى ابن جعفر الكون لمصابك تغيير",12],[3881,"علي ودع حياته وراح يخفي لوعته بصدره",12,"كربلائي - 22رمضان 1421هـ"],[3880,"زينب يم ابوها تهمل الدمعة وبآخر وداع بهالمسا",12],[3879,"عفتك ايام كل يوم بعام قوم وشوف مصابك اصعب",37],[3878,"لا تلوموني لا تلوموني لو فاضت دمعات عيوني",7],[3877,"دريضوا يالتشيعونه ولينا لا تدفنونه",26],[3876,"جابر ما دريت اشصار بالطف ونواحيه",10,"كربلائي - 20صفر 1422هـ"],[3875,"يا بالفضل عفناك غصبا علينا للكوفة ويا عداك",29],[3874,"بعيلة تمحنت والدهر سابيها رجعت بالدمع",5,"نعي - 20صفر 1422هـ"],[3873,"ارحم قلبنا ولوعة غربنا يا غريب",15],[3872,"يالحادي نترجاك للطف إخذنا وياك",37],[3871,"يا حسين يا بن امي خان الدهر بينا",29],[3870,"دعبل الشاعر رسم هالحالة وبالمصيبة للرضا تعناله",7,"نعي - 17صفر 1422هـ"],[3869,"يا حيدر بباب الدار تسمع صرختي ووني",12],[3868,"قل لي يالميمون وين والينا",20],[3867,"نتأمل يومك يالمهدي وصوتك ننتظره",33],[3866,"هذا اللي صار بعد المختار غصبوا حقي",24],[3865,"أم أبيها من سينجيها من مآسيها",5],[3864,"انا ابن الطاهرة الزهرة وابويه الصابته الطبرة",35],[3863,"اطبق الكون بألوان المحن يوم اردى السم غدرا بالحسن",10],[3862,"يا صاحب العصر الأمان الأمان من هذه الدنيا",10],[3861,"بليل أظلم طلبت يدفنونها حتى لا أهل الردى يشيعونها",5],[3860,"ضلعك تهشم منحري يصب دم",5],[3859,"اشهد يا اله الكون وانت مالك القدرة",30],[3858,"ياوادم لا تلوموني لو ان اجري المدمع دم",7,"نعي - 2جماد الثاني 1422هـ"],[3857,"نطبر هامة بسيف وقامة وننزل موكب للتطبير",17],[3856,"عجيب يابن هند كيف تجرا بأن تأتي بنا للشام أسرا",34],[3855,"ضلع المهشوم نحر المظلوم يالمهدي",34],[3854,"لا قمر لاح لاح بسمانا لا ورد فاح فاح بجنانا",37],[3853,"أنوحن والمدامع عالوجن نهران",14],[3852,"صرخة بضمير حشاي تسمع صداها",8],[3851,"لو خفق جنح المنية صافحك كف الأجل",16,"استديو «النفس اللوامة»"],[3850,"ها ها تلقوني زينب تعرفوني بالغرب عفتوني",29],[3849,"ذوبت يابن المصطفى قلبي من بكاك",10],[3848,"لا لا تلوموها خل تبكي خلوها",32],[3847,"ما تفيد اهل الظلم أعذارها لو جهنم باشر تشب نارها",13],[3846,"يا ابو السبطين جيت بلا عين يا حيدر",41],[3845,"كان شاهدت حيدر بالطفوف اليوم بحالة حزن",6,"نعي"],[3844,"للعباس إجت زينب طفل حسين وياها",39],[3843,"للطف وصلنا لقبور اهلنا كم لوعة شفنا",19],[3842,"زينب عودت يا حسين عن قبرك تناشد وين",23],[3841,"يا كرار يا كرار بارينا عظم امرك",7],[3840,"بهاي البوادي تنزف دماكم يم الشريعة طايح لواكم",36],[3839,"بذو الفقارك يا علي تحمي جارك يا علي",21],[3838,"سلام سلام على كل طعنة وكل طبرة بجسمك",16],[3837,"زينب تلطم على الراس وتنادي يا مهر حسين",15,"«صبراً يا آل محمد»"],[3836,"نستنكر كل رموز الإرهاب كيف تفجر أضرحة الاطياب هذا صوت يتجسد",36,"«صبراً يا آل محمد»"],[3835,"النحب والنوح صارن سلوتي بدنياي",6,"«صبراً يا آل محمد» نعي وأبوذيات"],[3834,"النوايب صوبني النوايب صوبني",8,"«صبراً يا آل محمد»"],[3833,"زينب لفت يم حسين لاكن قابعة بالهم",20,"«صبراً يا آل محمد»"],[3832,"حسيناً واحسيناه حسيناً واحسيناه ... عزيزة قلبك",14],[3831,"ابو اليمة كثر همه إجا يودع قبر جده",21],[3830,"لو ان رجلي وايدي تقطعن مني اجي لقبرك زحف يا حسين",8],[3829,"يالهادي ما تخمد نار جمرة مصابي وانرسمت بباب الدار",21],[3828,"في شهر الغفران يا حيدر يا حيدر يا حيدر ابكيت القرآن",16],[3827,"لا لا تخلينا يبوية لا تخلينا منهو اليواسينا يبوية",22],[3826,"يا أيها المرتضى في القلب نار الغضى اليوم مات الرضا",28],[3825,"يا مسموم ما تطفى نارك يا مسموم بالغربة دارك",6],[3824,"يالمختار بحالي اشصار بحالي اشصار يالمختار",26],[3823,"تيتميني تعيفيني بزغر سني",7],[3822,"الواثبين لظلم آل محمد ومحمد ملقى بلا تكفين",11],[3821,"عابس يصيح بصوت يا من تسمعوني جنني حب حسين",16,"استديو «لبيك يا حسين»"],[3820,"خان الدهر خان يالوليان يالوليان",13],[3819,"تاج الفخر صار للأنصار / انظر الأنصار وخذ هالفكرة عنهم",16],[3818,"نحن جئنا للفداء وهتفنا بالدماء سوف نغدوا من ضحايا كربلاء",29],[3817,"لبيك يا حسين لبيك يا حسين",5,"استديو"],[3816,"يا ليل بوداع حسين يا ليل ما تغفل عين",23],[3815,"تنذبح ظامي خابت احلامي وانا كانت ظنتي انت تحضر دفنتي",10,"استديو"],[3814,"يا دنيا ما ظل والي يا دنيا حتى اطفالي",47],[3813,"صحت شيصير ردت تفسير شفت بالطيف هاي العجايب",11,"استديو «سلام»"],[3812,"ما انسى عاشور ذبحوا زلمنا و حركوا خيمنا",12,"استديو «سلام» مع لغة ثانية"],[3811,"يا دنيا ما ظل والي يا دنيا حتى اطفالي",11,"استديو «وحي القوافي»"],[3810,"آه يا ليث المناية وبابها ... انخاك يا ابا الفضل",15],[3809,"للعباس إجت زينب طفل حسين وياها",13,"استديو «وحي القوافي»"],[3808,"هذا انت عباس هذا انت يابن الكرار اول بنيني",11,"استديو «وحي القوافي»"],[3807,"هذا انت خوية وهاي فضوة خيمنا والشاطي ماهو بعيد",7],[3806,"صلى عليك مليك السماء جسم صريع بالعراء",12,"استديو «وحي القوافي»"],[3805,"يا مهدينا الضلع ما ننسى ثاره",29],[3804,"فزعت من نومتي مرعوب واتحسر",7,"نعي"],[3803,"أنوحن والمدامع عالوجن نهران",10,"نعي"],[3802,"فضة بحزنها تنادي مظلومة بنت الهادي",20],[3801,"تترك الجثة الشريفة لو تعوف اهل السقيفة",43],[3800,"يالباري ظلت تنحب سماءك والليلة نزلت كل أنبياءك",45],[3799,"أفجع مصيبة انصبت على الإسلام فقد النبي الهادي",7,"نعي"],[3798,"آه عليك يالمصطفى",14],[3797,"واويلاه يا سيدي مظلوماه يا سيدي ...حفر عين الدمع",14],[3796,"أمسى المسى والنار ما خلت لنا خيام",10],[3795,"حيرني الدهر بحسين وعليّ ثقل همه",9],[3794,"لما هوى جسمك في كربلا تجسدت في قتلك الأنبيا",10],[3793,"تصيح العقيلة يا جدي وينك بسيف السقيفة ذبحوا بنينك",35],[3792,"يمك جيت يا ولياني واتعنيت يا ولياني",18],[3791,"حيدر صحنا وبيه آمنا حيدر محراب الإيمان",13,"استديو"],[3790,"أمسى المسى والنار ما خلت لنا خيام",9,"استديو «قوس السماء»"],[3789,"اصرخ يا حسين طفلك وين وديته",10],[3788,"حيرني الدهر بحسين وعليّ ثقل همه",11,"استديو «قوس السماء»"],[3787,"ان قتلونا أو تركونا فالأمر موحّد",16,"استديو «قوس السماء»"],[3786,"يا شيعتي رغم عداي وقت العطش ذكروني",12,"استديو «قوس السماء»"],[3785,"طفلة وشفت حيدر جدي من ارض النجف حاضر عندي",16,"استديو «قوس السماء»"],[3784,"طفح الدمع وقال انت قوس ام هلال / مثل ما يفتح القاري",6,"استديو «قوس السماء»"],[3783,"حسين يا روح البتول الطاهرة انت يا مولانا دنيا وآخرة",9],[3782,"أنت نبراس الكرامة بس إلك تحلى الزعامة",25],[3781,"بدرك غايب يا حيدر بدرك غايب",21],[3780,"آه عليك يالمرتضى ..يا حيدر من عقب عينك عليّ جارت ايامي",17],[3779,"الهي ان كان ما اردن لعد حيدر اخذ روحي",10],[3778,"اليوم لنا يا ابتاه وغدا عند رسول الله يا حيدر",33],[3777,"نبكيك يا كرار يا رمز الإباء",10],[3776,"فقدناك أميرا وللحق نصيرا وليا يا وليا وداعاً يا عليا",24],[3775,"مولاي علي مولاي علي سلم لمن سالمك حرب لمن حاربك",20],[3774,"تهدمت والله اركان الهدى",10],[3773,"يا سيف الطبر والينا وا اماماه",8],[3772,"يا بويه علتي عله واجر ونّه بأثر ونّه",8],[3771,"يكفي الهضم والنوح روحي يا روحي",20],[3770,"امك انا واصرخ يبني يا مظلوم مثل نحرك جفن عيني يصب دموم",8,"نعي"],[3769,"ما اقدر انساك يا مظلوم يا مظلوم",17],[3768,"ناعي الموت صاح ونعى الله من هالفاجعة",15],[3767,"انا زينب وخل يشهد زماني ويدري اشكم سهم بالطف رماني",21],[3766,"هاك اسمع نداء الروح ما بين العرش واللوح",16],[3765,"انا ام البنين وعهدي وفيته وبالأربعة لقلب الزهرة واسيته",8],[3764,"عبد الله يبني بغيبتك هيجت ناري والدمع جاري",20],[3763,"السلام على المرمل بالدماء السلام على غريب الغرباء",23],[3762,"يا عبد الله انقطع منك نصيبي",30],[3761,"يا مصباح الهدى يا فلك النجاة ما لنا غيرك ذخر بالموزمات",9],[3760,"يا جدي تسمع شكوتي خانت ايامي والقلب ظامي",15],[3759,"هوسات",11,"استديو «يا حسين»"],[3758,"يا طود الهم الك مأتم حزن بينا",9],[3757,"هل يا دمعي هالشهر عاشورها وحزن هاشم وآل امية سرورها",10],[3756,"واقف وحيد حسين بين الأعادي ينظر يسار يمين المن ينادي",26],[3755,"تبكيك عيني عبرة ساجمة يا زهرة الفردوس يا فاطمة",6,"استديو"],[3754,"وا عجبا يستأذن الأمين عليهم ويهجم الخؤون",8,"استديو"],[3753,"يا شاطئ الموت حاكيني أنا العباس تدريني",10,"استديو"],[3752,"يا حسين من العين حبك ينبع مجراه",10,"استديو"],[3751,"عشاق الحسين عشاق الحسين خذ يا سيدي عهد الوفا",6,"استديو"],[3750,"بالخيم فرحة وبشاير بالحرب خيل وعساكر",13,"استديو"],[3749,"طفلة وشفت بالنوم كأن والدي المظلوم يمّي ويحاكيني",12,"استديو «سلام»"],[3748,"ريت لا عشت بحياتي / حسيناه ثار الله / حياتي لست ارضاها",8,"استديو «العدل السماوي»"],[3747,"تسبح باسمك وتحدي بمروج التضحية الأرواح",12,"استديو «العدل السماوي»"],[3615,"جاءت اليه من السماء وبكفها ثوب البهاء/ بانت مشعشعة الجبين",9,"استديو «العدل السماوي»"],[3614,"يوم راحوا كل هلي وما ظلت خيام",13,"استديو «سلام»"],[3613,"سلام سلام على كل طعنة وكل طبرة بجسمك",9,"استديو «سلام»"],[3612,"شرعوا سمر العوالي / حسيناه ثار الله / دماء كيف ننساها",6,"استديو «العدل السماوي»"],[3611,"لما هوى جسمك في كربلا تجسدت في قتلك الأنبياء",10,"استديو «سلام»"],[3610,"حزنا بكينا لما رأينا مصيبة السجاد",21],[3609,"طالت ليالي النايبة وردت حرم وايتام",7],[3608,"ما عوفك حبيبي وساكن بعيني ما عوفك",16],[3607,"من يوم الباب كل يوم مصب",21],[3606,"احتارت الزهرا عقب ابوها المختار",5],[3605,"جينا لزينب نتعنيها بمصيبة امها نواسيها",15],[3604,"ناديت لكن من قلب منفجع لا تنسى يالمحجوب كسر الضلع",6],[3603,"دما ابكيك يا محسن نداء في السما يحزن",27],[3602,"عجت العصرين واسود الفضا من طحت يا حسين يابن المرتضى",6,"استديو «العدل السماوي»"],[3601,"إحنا أنصارك من أفكارك فكرتنا تظهر",9,"استديو «سلام»"],[3600,"لي حزن يعقوب لا ينفك ذا لهب",13,"استديو «العدل السماوي»"],[3599,"زينب لفت يم حسين لاكن قابعة بالهم",11,"استديو «العدل السماوي»"],[3598,"عيوني وعيونك يابن حماي الحمى",14],[3597,"عند من عفتني يا عباس يا عباس",19],[3596,"ساعي البريد انخاك شجايب خبر وياك",38],[3595,"ضيعتك من ايدي عبد الله يا وليدي",11,"استديو «سلام»"],[3594,"بعطش قلبي اعتنيتك نبع صافي لقيتك",11,"استديو «العدل السماوي»"],[3593,"الله يا حامي الشريعة الله أتقر وهي كذا مروعة",9,"استديو «العدل السماوي»"],[3592,"بالاحزان يصرخ علي والعبرات دم تهلي",11],[3591,"اشكثر تصبر يا من صبرك جزع من عنده بتاره",9,"كربلائي"],[3590,"باسمك يا قمر هاشم ميزان الوفا ينقاس",6],[3589,"الفرات شلون بعيوني انظره وابو السجاد ظامي انقطع نحره",11],[3588,"منار في السماء سليل الأنبياء",13],[3587,"معصومة هاي اخت الرضا هاي النجيبة ماتت غريبة فاطمة",11,"استديو"],[3586,"يا حسين ما تنشف بعد دمعتي سهم اللي صابك صابني بكبدتي",11,"استديو - شعر"],[3585,"يا عباس انت كفلتنا يا عباس رحت وعفتنا",14],[3584,"قدوتنا مسلم صار واعي وحمل افكار دعوة محمد",32],[3583,"اولادك تاهوا يا مسلم وامهم تجري دموع العين",20],[3582,"هاي امي لربتني ولهاذا الموقف رادتني",26],[3581,"هاي اطفالي هاي اطفالي تنظر جودك هاي اطفالي",16],[3580,"ابد والله يا زهرا ما ننسا حسيناه / نقسم بمصابك يا زهرا",13],[3579,"عندكم دليلي مودعة هاي البتول البضعة",21],[3578,"هاك استمع عنوانه هز رايتة وشال السيف وتوجه لميدانه",9],[3577,"ظل يجري دمع العين عالراية والكفين + هوسات",34],[3576,"نفذ صبري خلص عمري خلص عمري نفذ صبري",18],[3575,"عباس يا بحر الزود عباس هاك اخذ الجود",23],[3574,"لا تلوم يا زماني يا زماني مذموم يا زماني يا زماني",20],[3573,"لو تجري ليل نهار دمعي يا دمعي ما تطفي هاي النار",18],[3572,"يا صاحب الرأس الذي فوق القنا مرفوع",14],[3571,"انهض وسل بتارك يالمهدي واطلب ثارك والباب قوم انشدها",16],[3570,"يا مليك الدهور حان يوم الظهور",26],[3569,"اصرخ ليل نهار يا كرار يا كرار",13],[3568,"يا صاحب الرأس الذي فوق القنا مرفوع",17,"استديو"],[3567,"لا قمر لاح لاح بسمانا لا ورد فاح فاح بجنانا",9,"استديو «يا باب فاطمة»"],[3566,"قل للمغيب تحت اطباق الثرى ان كنت تسمع صرختي",6,"استديو «يا باب فاطمة»"],[3565,"سل اربعا فطمت اكنافها السحب",7,"استديو «يا باب فاطمة»"],[3564,"حرت وعيوني ما ينشف دمعها صدق أم الحسن",12,"استديو «يا باب فاطمة»"],[3563,"يا شيعتي يا شيعتي ما تطفى نار مصيبتي",13,"استديو «يا باب فاطمة»"],[3562,"يا كرار بالشدة طحنا يا كرار اولادك احنا",8,"استديو «يا باب فاطمة»"],[3561,"حاء وياء ودال وراء حيدر حيدر حيدر",12,"استديو «يا باب فاطمة»"],[3560,"يا باب فاطمة",6,"استديو «يا باب فاطمة»"],[3559,"يا آل قومي عدنا إليكم والدمع يجري حزناً عليكم",18,"استديو"],[3558,"يا ايها الأكبر تسقى من الكوثر",18,"استديو"],[3557,"العلم عالقاع يا حيدر يا بوي ومنك اتعذر",14,"استديو"],[3556,"نار قلب العطشان نار فقد الوليان نار حرق الصيوان",20,"استديو"],[3555,"هضموني هضموني يا بوية هضموني سكنة العزيزة وسلوتك",14,"استديو"],[3554,"انا الوالدة وجوري وقت ذبني",12,"استديو"],[3553,"اودعك وانتظر باشر يريته لا طلع فجره",19],[3552,"المن هالشمع والمن الحنة جاسم من دمة نحره تحنى",10,"استديو «سلام»"],[3551,"ما بين الصفا ومروى تسعي بالحجيج الناس",11,"استديو «سلام»"],[3550,"عطشانة اليتامى يا شاطي السلامة",10,"استديو «سلام»"],[3549,"الجراحات والدم المطلوب اينعت فالزمان منها خميل",11,"استديو «سلام»"],[3548,"مجروح قلب المختار ويسيل دمع الكرار",17,"استديو «الرزايا»"],[3547,"أنا زينب يالعفتني بوي عقبك يتمتني اشحسبت من ودعتني",14,"استديو «الرزايا»"],[3546,"تذكر كسرها ومحنة دهرها اتعنا لقبرها وراح حسين",13,"استديو «الرزايا»"],[3545,"لولا سقوط جنين فاطمة لما اودى لها في كربلاء جنين",9,"استديو «الرزايا»"],[3544,"قضت ليلة بعد ليلة تمر بينا تودعنا وتيتمنا يا والينا",15,"استديو «الرزايا»"],[3543,"كل ما نوقف بمحراب نذكر نورك اللي غاب",19,"استديو «الرزايا»"],[3542,"دنيانا من بعد النبي وحشة ومظلمة بس انت يمة يا علي بس انت يمة",12,"استديو «الرزايا»"],[3541,"بعينك لون ضاق الفضا اقصد يا زاير للرضا",18],[3540,"يالمهدي يومك صار تترقبك انظار عين الطليعة",30],[3539,"انا زينب يا عباس وإليَّ عتاب بيمن يا قمر وصاك داحي الباب",9,"نعي"],[3538,"وينك يا علي وينك يا كرار شبو بالقلب نار",24],[3537,"نار قلب العطشان نار فقد الوليان نار حرق الصيوان",31],[3536,"يبو فاضل قطع بيّه زماني يخي وليت غدر عقبك ولاني",21],[3535,"يابن الاطهار النجباء لا تنسى يوم الزهراء / لبيك يا مهدي",28],[3534,"سائلا بالمصاب من يرد الجواب يابن عم الرسول اين قبر البتول",28],[3533,"الكون ينعاه ويشهد الله حزنا بكيناه لما فقدناه",29],[3532,"يالأكبر قوم حاكيني سلبت النوم من عيني",30],[3531,"نحسب محن يالغايب والدنيا تدري اشبيها بس انت لتصفيها",30],[3530,"مسلم قدم يا برهان جاوب يالعندك ايمان",22],[3529,"الحزن يقطع لي كبدي يا ربي ارجع لي ولدي",23],[3528,"اجيتك للدفن لن شفت يمك حضر جدي علي والزهرا امك",21],[3527,"داحي الباب شلون انصاب شلون انصاب داحي الباب",13,"استديو «ولي الله»"],[3526,"رأسك ام قلب المختار قد خضب عرش الجبار",12,"استديو «ولي الله»"],[3525,"اه عليك يالمرتضى",7,"استديو «ولي الله»"],[3524,"يا علي يا علي يا علي / جينا لارض النجف ودخلناها",9,"استديو"],[3523,"سيف الله انطبر بالسيف وتخضب بمحرابه",10,"استديو"],[3522,"يا شايل نعش الوالي ريض مشيتك تانيني وارحم حالي وانا ارتجيتك",11,"استديو «ولي الله»"],[3521,"الفضا تغير عقب حيدر قلت يظهر عند المحشر",9,"استديو «ولي الله»"],[3520,"وا علياه وا مظلوماه يا سيف الطبر والده وا إماماه",6,"استديو «ولي الله»"],[3519,"داحي الباب شلون انصاب شلون انصاب داحي الباب",22],[3518,"يا ريت الموت يلفيني وسكنت لحود ولا سلمت بيدك يا عباس الجود",7,"نعي"],[3517,"يا كرار يا كرار يا وسفة يا حامي الحمى",9],[3516,"قبرك جمعنا وللطف رجعنا نمشي على جمرة نار",30],[3515,"موقف مذبح اسماعيل بالقرآن يتوضح",6],[3514,"حين طاح الأكبر وبدره اختفى صاح ابو السجاد عالدنيا العفى",14],[3513,"يا زينب خبريني على حسين وبنيني مشوا عنّى وكثر ونّي",23],[3512,"يلما تنسى ثارك ملينا انتظاراك يتأملك يالمنتظر ضلع الوديعة",32],[3511,"هذا الغريب منين وين اهله راحوا وين مات بسجن مظلوم",28],[3510,"يا حيدر اشغيبك محرابك يخاطبك",30],[3491,"يا جراح يا جراح علي اشحالة",17],[3490,"قابلت الشمع نجري الدمع شيصبر العين",23],[3489,"مظلوم حسين حسين حسين حيسن مهموم حسين ..",11],[3488,"هالدنيا عاشت كلها بخيالك من دمك اخذت صورة جمالك",36],[3487,"دنيانا من بعد النبي وحشة ومظلمة بس انت يمة يا علي بس انت يمة",29],[3486,"على كيد همومي والأحزان على جمر الهضم والأشجان",5,"نعي"],[3485,"صحت شيصير ردت تفسير شفت بالطيف هاي العجايب",27],[3484,"هذا علي السجاد اتى لدفن الأجساد العين تبكي والقلب يحكي",26],[3483,"ما ننساكم ما ننساكم نتأسف ما عشنا وياكم",11],[3482,"ليش العوالم مظلمة وتنزف دما عيون القمر",29],[3481,"ننساك ما نقدر ننساك اسمك عايش ويانا حبك يجري ويا دمانا",15],[3480,"ما انسى عاشور ذبحوا زلمنا و حركوا خيمنا بالطف",35],[3479,"وياكم وياكم عشنا بحزن وياكم",3],[3478,"مجروح قلب المختار ويسيل دمع الكرار",39],[3047,"ما بين الصفا ومروى تسعي بالحجيج الناس",5],[3046,"حملني الشهب وبقلبي حملت ناره",12,"كربلائي"],[3045,"يا الله يا الله يا من لا معبود سواه",7],[3044,"يابن خير الخلق خذ مني سلامي يا امامي",4],[3043,"قبل التكوين صار التدوين بالحاء وسين والياء ونون",23],[3042,"انا ام الشهيد ومحزوز الوريد جرى دمع العزاء لمسلوب الرداء",30],[3041,"بقلب دامي وجفن مجروح بالدمعة شفت سيد الرسل",6,"نعي"],[3040,"هاي الوديعة فاطمة من شيعتها وين دفنتها يا علي",25],[3039,"محمد يا محمد يامحمد يا محمد بالحزن تهتف الزهراء",17],[3038,"على من ينحب المظلوم ودمع عيونة يتجارى",11],[3037,"سادس بدر مفقود وشفنا الليالي السود من غابت انوارة",26],[3036,"سايد خطت عين الغزالة تقول سايد مثل فتية بني عدنان",20,"ابوذيات"],[3035,"ويابن البتول وحسبي بها ضمانا على كل ما ادعي",20,"ابوذيات"],[3034,"يمن قطقوا القوم يسارك ويمناك يبو فاضل",6,"نعي"],[3033,"انا زينب وجيت اليوم اقبل منك المنحر",20,"نعي"],[3032,"عفتني وعفت يمي رضع واطفال",22,"نعي"],[3031,"انا بعالم الذر وياك يا حسين كتبت عهدي",23,"نعي"],[3030,"فداءً لمثواك من مضجع تنوّر بالأبلج الأروع",18,"استديو - شعر"],[3029,"تهدمت والله اركان الهدى",3,"استديو «واعليا»"],[3028,"ان كان عندك عبرة تجريها فانزل بأرض الطف كي نسقيها",10,"استديو «بنت علي»"],[3027,"انا الذبيح على الأرض عافوني اتمنى جدي ووالدي يشوفوني",22],[3026,"انا الزهرا وما ادري كسرك اصعب لو كسري",29],[3025,"تنذبح ظامي خابت احلامي وانا كانت ظنتي انت تحضر دفنتي",27],[3024,"يا مسلم اسمع شكوتها طفلة تنادي تهل دمعتها",13],[3023,"ريتك حاضر يا بو الحملة ريتك حاضر مسلم حاير",14],[3022,"علي علي يا علي رزؤ به الدين قد هدت قوائمه",10,"استديو «يا علي»"],[3021,"لا تسل ماذا جرى انه دمي جرى",15,"استديو"],[3020,"طول لوداع الوصي يا ليلها يغادر بصبحك اليحمي دخيلها",7,"استديو"],[3019,"طفلة وتهضموها لمن تعفوها عدمن تخلوها",17,"مشترك مع شاعر"],[3018,"اجتنا يالعقيلة رسالة من العليلة تقول الهم لفاني",21,"مشترك مع شاعر"],[3017,"قبل ما تروح وتهاجر يا طير الصاف تانيني",18,"مشترك مع شاعر"],[3016,"يا مسافر وين تريد لا ترحل عني بعيد",22,"مشترك مع شاعر"],[3015,"تبا لكي يا امتي بدر هوى من امتي هذا علي هذا علي",14,"مشترك مع شاعر"],[3014,"يا آل سفيان كفى يا أمة الطغيان هذا شبيه المصطفى",21,"مشترك مع شاعر"],[3013,"حضر بالطف رسول الله وتحير فقد جاسم أشد لو فقد الأكبر",20,"مشترك مع شاعر"],[3012,"حضر عندك علي جدك علي جدك حضر عندك",23,"مشترك مع شاعر"],[3011,"آه لمصابك يا زين عبادها زلزل العالم وسبع شدادها",7],[3010,"قلبك سفينة نوح يا خامس اهل النوح",23],[3009,"راية محمد خليها بيدك سجل ملاحم من دم وريدك",24],[3008,"شلون اصبر على الآه واترك نحيبي",26],[3007,"ويلي على المسموم قضى العمر مهموم",15],[3006,"جاءت اليه من السماء وبكفها ثوب البهاء",24],[3005,"هاي ام الأكبر هاي ساهر جفنها",12,"كربلائي"],[2906,"الله قد ارادها لعرشه استعادها",14,"استديو «بنت محمد»"],[2905,"يا زهراء نقسم بالضلع المهشوم",11,"استديو «بنت محمد»"],[2904,"يا حسين حادي ضعوننا عزم على الشيل",15,"كربلائي"],[2903,"يحق لمقلتي تهمي الدموعا على من رضضوا منها الضلوعا",9,"استديو «بنت محمد»"],[2902,"دارك يا علي كانت امس دار الإمامة",11,"استديو «بنت محمد»"],[2901,"شلون انجمعن دمعة وجمرة لمصابك يا ام العترة",7,"استديو «بنت محمد»"],[2900,"دفعوا باب الدار بوية وبصدري البسمار بوية",24,"استديو «بنت محمد»"],[2899,"عذبني درب الشام ما طبق جفني ونام",20,"استديو"],[2898,"حضر عندك علي جدك علي جدك حضر عندك",14,"استديو"],[2897,"الرأس المقطوع يا حيدر يا حيدر ياحيدر",11,"استديو"],[2896,"ميعادك صار يالأكبر مطلوب بثار من حيدر",19,"استديو"],[2895,"سلام الله على الخد التريب سلام الله على الشيب الخضيب",15,"استديو"],[2894,"حضر بالطف رسول الله وتحير فقد جاسم أشد لو فقد الأكبر",16,"استديو"],[2893,"يلما تنسى ثارك ملينا انتظاراك يتأملك يالمنتظر ضلع الوديعة",13,"استديو «بنت محمد»"],[2892,"صار الفرح نوح ودمع طفوا الشمع طفوا الشمع",22,"استديو"],[2891,"هاي امي لربتني ولهاذا الموقف رادتني",17,"استديو"],[2890,"حسين حسين حسين .. يا حسين حادي ضعوننا",6,"استديو «اقصدوني» كربلائي"],[2889,"يا سائلي عن فاطمة مصابها ما اعظمه",11,"استديو «اقصدوني»"],[2888,"اقصدوني فأنا اسمي الحسين",10,"استديو «اقصدوني»"],[2887,"ناحت سكنة وزينب يمها",9,"استديو «اقصدوني»"],[2886,"رقية فزت من النوم (حسين وبنتك شصار عليهم بس الخالق يعلم بيهم)",9,"استديو «اقصدوني»"],[2885,"هاي الطاهرة الي قدمت اربع كواكب",9,"استديو «اقصدوني»"],[2884,"نارين شبوها القوم نارين تسعر لليوم",9,"استديو «متى الملتقى»"],[2883,"يالغايب ما تهتم لو عندك انصار",11,"استديو «متى الملتقى»"],[2882,"بشعوري انرسمت الصورة وغديت انحب",3,"استديو «متى الملتقى» شعر عامي"],[2881,"ما اعلم بيا يوم يا ساعة اظهر",14,"استديو «متى الملتقى»"],[2880,"يا مهدي .. بريد القلب وافاك سئمت العيش لولاك",9,"استديو «متى الملتقى»"],[2879,"يم شاطي الصبر تنتظرك رايتي وانا الموعود",5,"استديو «متى الملتقى»"],[2878,"بالطف لو كنت موجود يوم العاشر بعاشور",11,"استديو «متى الملتقى»"],[2877,"العليلة تنوح على المذبوح بقلب مجروح",9,"استديو «اقصدوني»"],[1087,"كل قطرة دم بشرياني تهتف بإسمك يا حسين",35,"(قراءة1)"],[1086,"يا علي يا علي لا فتى إلا علي",9],[1085,"بإسمك ينادي صوت المنادي ما يجري",24],[1084,"مسلم عليك الروح ولهة وحزينة",4],[1083,"رسول الله ونبيه إلك مني هدية",18],[1082,"عشاق الحسين(2) خذ يا سيدي عهد",8],[1081,"لسان الحرب قد كبر بصوت الثأر يا حيدر",25],[1080,"لبيك يا حسين لبيك يا حسين",8],[1079,"بالخيم فرحة وبشاير بالحرب خيل",25],[1078,"من هيبة المنظر ما تفهم العسكر",18],[1077,"الله الله يا حامي الشريعة",11],[1076,"يا ريت تطول لا تخلص يهالليل",6],[1075,"تودع زلمها العايلة تودع زلمها",27],[1074,"هلال شهر الحزن من وافانا",13],[1073,"قسماً بدمائك يا حيدر وبشبلك محزوز",29],[1072,"يالقاصد لقبر حسين اوقف وانحني",9],[1071,"نحرك مذبوح دمك مسفوح ثارك ما يروح",28],[1070,"دمك يا محزوز النحر يجري يظل",5],[1069,"حمّاي الدخل يا حسين كل الواد",14],[1068,"طفلة وشفت بالنوم كأن والدي المظلوم",20],[1067,"إشهد يا تاريخ والدنيا تشهد بالدم تخلد",46],[1066,"أربعة ومن تنخاهم قلعة عزم تلقاهم",11],[1065,"هاي الحزينة الوالهة متوجهة لرب",22],[1064,"يا فرسان الوغى ويا رعد لو دمدم",5],[1063,"يالغايب ما تهتم لو عندك أنصار ولثارك",21],[1062,"يا عباس عقب والينا يا عباس حرم",14],[1061,"يا شاطئ الموت حاكيني أنا العباس",29],[1060,"شمعة ودمع وخيام والآلام تختمها",17],[1059,"جمر مصاب بالقلب يسعر جمر مصاب",8],[1058,"يا روح وأغلى من الروح والله مو هينة",17],[1057,"هذا علي المرتضى تبكي له الزهراء",26],[1056,"كل ما تمر بنا هموم مصدرها من هذا",34],[1055,"يا أبا الحسن أنت الولي يا علي",6],[1054,"كل ما نوقف بمحراب نذكر نورك",24],[1053,"فكري احتار شنهو اللي صار",20],[1052,"علي علي علي علي يا علي",4],[1051,"حاء وياء ودال وراء حيدر(3) إسم تعشقه",23],[1050,"دنيانا أمست مظلمة وانفجعت",6],[1049,"بأبي أنت وأمي يا حسين",12],[1048,"لو ما ينذبح والينا ما حرقوا",7],[1047,"يا طير خبر النبي عما جرى",9],[1046,"شفت بالنار خيمة مستعرة ذكرت الدار وفاطمة الزهراء",33],[1045,"أم البنين الحرة مهمومة تجري العبرة",12,"استديو «الزهراء في كربلاء»"],[1044,"تذكر كسرها ومحنة دهرها اتعنا لقبرها وراح حسين",32],[1043,"عثر الدهر ويرجوا أن يقال تربت كفك من راج محال",15],[1042,"يا مسافر وين تريد لا ترحل عني بعيد",37],[1041,"مكسورة خاطر جيتك تنظر حالي تمنيتك",25],[1040,"ميعادك صار يالأكبر مطلوب بثار من حيدر",47],[1039,"إلك قلبي انفجع عبد الله يا ابني يا ابني",19],[1038,"وعدك وينه صاحت زينب وعدك وينه",17,"استديو"],[1037,"يا حسين هاي عيالك يا حسين هاي اطفالك",10,"استديو «عودة السبايا»"],[1036,"عين الجلالة تنظرك والباري عظم أجرك",29],[1035,"حضر بالطف رسول الله وتحير فقد جاسم أشد لو",34],[1034,"يا آل سفيان كفى يا أمة الطغيان هذا شبيه المصطفى",30],[1033,"حضر عندك علي جدك علي جدك حضر عندك",31],[1032,"صار الفرح نوح ودمع طفوا الشمع طفوا الشمع",34],[1031,"رجع ضعن العقيلة بعد غيبة طويلة",36],[1030,"يا أيها المظلوم قم واستقبل الحوراء",38],[1029,"يا يوم أشوف اعتابك وأقف حزين ببابك",39],[1028,"يا حالة أصعب عند الرسول طبرة علي لو ضلع البتول",21],[1027,"طفلة وتهضموها لمن تعفوها عدمن تخلوها",23],[1026,"يا آل قومي عدنا إليكم والدمع يجري حزناً عليكم",24],[1025,"يا ريح الهاب وياك وديني ازور أحباب غياب عن عيني",28],[1024,"قبل ما تروح وتهاجر يا طير الصاف تانيني",25],[1023,"عابس يصيح بصوت يا من تسمعوني جنني حب حسين",25],[1022,"العلم عالقاع يا حيدر يا بوي ومنك اتعذر",29],[1021,"يا شايل نعش أبوي قبل لا يدفنونه",27],[1020,"اليوم مات جدي الرسول اليوم ماتت أمي البتول",26],[1019,"إحنا أنصارك من أفكارك فكرتنا تظهر",28],[1018,"يلوموني دمعتي عليك أجريها وما يدرون إلك هالروح",14],[1017,"ذبني الدهر يا جسام قلبي انفطر يا جسام / يالعايش بوسط الروح",16],[1016,"سور البنيته طايح لقيته",16],[1015,"لو تنشد عن أول زاير بالناس راح وقصده ينول زيارة عباس",18],[1014,"يا كرار يمك حضرنا يا كرار ويتامى صرنا",18],[1013,"إلك يا حسين جرت كل عين نظل طول العمر ننعاك",19],[1012,"أمك أنا يا حسين طفلك وين دليني",19],[1011,"عباس يا عباس من يروي العطشان",20],[1010,"يا أيها الأكبر تسقى من الكوثر",22],[1009,"يومك يا حامي الجار مثله على مسلم صار",23],[1008,"جاسم يا روحي ودلالي أنا امك قوم انظر حالي",5],[1007,"صوبني مصابك يالأكبر",5],[1006,"يا ابن أمي على التربان عفتك رمية",6],[1005,"يا ابن الحسن خليني اذكر أتعاب سنيني",8],[1004,"الوداع الوداع يا ابن أمي الوداع",9],[1003,"طاح من دار المجد عامودها وآل أمية حصلت مقصودها",9],[1002,"أنوحن والمدامع عالوجن نهران - السيدة الزهراء عليها السلام",9,"نعي"],[1001,"يا شايلين النعش رحتوا بالنعش وين",10],[1000,"وانفجعت أملاك السماء يا كرار يا كرار",10],[999,"يا ما أحلى الوداع بهالمسية",12],[998,"خوي الليل أدري بيك يفجعني",12],[997,"رداديات",11,"استديو"],[996,"يا ولدي يا عبد الله .. يالحرموك من الماي",13],[995,"حالة بحزن ننظرها ونقارن مصادرها الأكبر لو نبي",28],[994,"يا سائلاً أين الإحسان اليوم أمسى في الأكفان",24],[993,"يا عباس فقدك هضمنا يا عباس حرقوا خيمنا",27],[992,"فداءً لمثواك من مضجع تنوّر بالأبلج الأروع",11],[991,"سلام الله على الخد التريب سلام الله",24],[990,"إن كان دين محمد لم يستقم إلا بقتلي",18],[989,"إن كان عندك عبرة تجريها",6],[988,"حرم عندي وحق جدي سواد الليل أمهلوني",25],[987,"كبدك وكبدي يا ابن الزكية بين سم وسهم",13,"استديو «الإمام الحسن المسموم»"],[986,"نمرض كبدي قرب وعدي يا ابو اليمة",11,"استديو"],[985,"وسط القلب يا حسين نارك وناري",13,"استديو «الإمام الحسن المسموم»"],[984,"يا حيدر قوم واسكب العبرة",13,"استديو «الإمام الحسن المسموم»"],[983,"بيا حالة شافت فاطمة عبد الله مخضوب بدماء",12,"استديو «الزهراء في كربلاء»"],[982,"بت حيدر بعبرة تستقبل الزهراء",13,"استديو «الزهراء في كربلاء»"],[981,"عليل ينادي بالعبرة أظنها حضرت الزهراء",15,"استديو «الزهراء في كربلاء»"],[980,"هذا حسين ها هنا قد مزقوه بالقنا",9,"استديو «الزهراء في كربلاء»"],[979,"يا زهرا يا زهرا يا زهرا يا زهرا",4,"استديو «الزهراء في كربلاء»"],[978,"تقاسمت الرزايا مع القوم الضحايا",10,"استديو «بنات الحسين»"],[977,"عقب عزنا يا ابو سكينة صرنا نتستر بدينا",12,"استديو «بنات الحسين»"],[976,"قبل ما تروح وتهاجر يا طير الصاف تانيني",13,"استديو «بنات الحسين»"],[975,"يا ريح الهاب وياك وديني ازور أحباب",16,"استديو «بنات الحسين»"],[974,"يا بوي شلي بعمري وتيتمت من صغري",19,"استديو «بنات الحسين»"],[973,"هذا صوت حسين ظهر من نحره",5,"استديو «يا فاطمة»"],[972,"فضة بحزنها تنادي مظلومة بنت الهادي",15,"استديو «يافاطمة»"],[971,"هذا اللي صار بعد المختار غصبوا حقي",12,"استديو «يا فاطمة»"],[970,"أنوحن والمدامع عالوجن نهران",6,"استديو «يا فاطمة»"],[969,"الواثبين لظلم آل محمد ومحمد ملقى بلا تكفين",7,"استديو «يا فاطمة»"],[968,"أم أبيها من سينجيها من مآسيها",8,"استديو"],[967,"أم الحزن زينب يم اللي قتل مرحب",16,"استديو «يا فاطمة»"],[966,"نتأمل يومك يالمهدي وصوتك ننتظره",13,"استديو «يا فاطمة»"],[965,"بأي ذنب دمي جرى",20,"استديو"],[964,"والله لن انساك يا كربلا لو قطعوني مفصلاً مفصلا",32],[963,"خدام حسين اتسمينا",6],[962,"رأسك يا اين الطهر شمس الصباح",16],[961,"أم البنين بهالإسم بارينا سماها",9],[960,"يا سائلاً عني خذ عبرة مني",31],[959,"حنين الناقة ما يوصل لحني/آه يا ابني يا جسام",17],[958,"أنا الأكبر وخالد يظل إسمي",13],[957,"تباً لك يا أمتي بدر هوى من عترتي هذا علي",31],[956,"حيدر حيدر حيدر حيدر هالصرخة تهز الأكوان",17],[955,"يا سائلاً أين الإحسان اليوم أمسى في الأكفان",16,"استديو «الإمام الحسن المسموم»"],[954,"من ظلم الدهر قلبي انكسر خوي يا عباس",17,"استديو «بنت علي»"],[953,"خوي اشبديّ يا ابن الزكية",13,"استديو «بنت علي»"],[952,"يالزاير طوف حضرتها وبعينك شوف هيبتها",18,"استديو «بنت علي»"],[951,"يا ابن أمي جارت الدنيا علينا",13,"استديو «بنت علي»"],[950,"يا دهري يا غدار أنا العقيلة",12,"استديو «بنت علي»"],[949,"بكتك أملاك السماء يا حسين",7,"استديو"],[948,"أناشدكم واريد تجاوبوني",11,"استديو"],[947,"أنا الغريب بقيت بين آل أمية",9,"استديو"],[946,"حسيناً واحسيناً واحسيناه",10,"استديو"],[945,"يا تريب الخد في أرض الطفوف",11,"استديو"],[944,"واذبيحاً غسلته الماضيات واحسيناه",5,"استديو"],[943,"سيد الرسل يفتح سجل ولأمته يعاتبها",14,"استديو"],[942,"محمد يا محمد نريدك أنت تشهد",13,"استديو"],[941,"هذا علي مع الرسول كل بجمع الأسى يقول",10,"استديو"],[940,"أقمار الغوالب غابت بالحرايب",16,"استديو"],[939,"عفت قبري بدمع يجري",14,"استديو"],[938,"مصاب اللي جرى بعاشور غيّب شمس وبدور",12,"استديو"],[937,"سل كربلا كم من حشاً لمحمد نهبت بها",6,"استديو"],[936,"يا شايلين النعش رحتوا بالنعش وين",6,"استديو «واعليا»"],[935,"يا يوم علي حسبنا الله وللقلب نداء واعلياه",13,"استديو «واعليا»"],[934,"ناعي الموت صاح ونعى الله من هالفاجعة",9,"استديو «واعليا»"],[933,"غيل مولانا غاب رجوانا واعليا واعليا",17,"استديو «واعليا»"],[932,"أين الطالب بدم المقتول بكربلاء",6,"استديو"],[931,"يا مهدينا الضلع ما ننسى ثاره",13,"استديو"],[930,"طال الوعد طال يا موعود يا موعود",7,"استديو"],[929,"يا غائباً عنّا ولست بغائب/أما تدري بما يجري",11,"استديو"],[928,"يا مهدينا الوعد وينه",16,"استديو"],[927,"تصيح أم البنين الهم كفاني",10,"استديو"],[926,"أم البنين بهالإسم بارينا سماها",15,"استديو"],[925,"حزناً بكينا لما رأينا مصيبة السجّاد",23,"استديو"],[924,"أنا أم البنين وعهدي وفيته",4,"استديو"],[923,"يا أم البنين يا أم البنين",3,"استديو"],[922,"انعم جواباً يا حسين أما ترى (نعي) + قف بالطفوف وجد بفيض الأدمع (استديو)",13,"استديو «عودة السبايا»"],[921,"عائلة وأيتام من الشام ردينا",21,"استديو «عودة السبايا»"],[920,"ذبيح مسلّب ابن أمي مشيت وعفته عالغبرة",13,"استديو «عودة السبايا»"],[919,"من اليسر يا عباس رجعت ضعوني",14,"استديو «عودة السبايا»"],[918,"قد أوهن جلدي الديار الخالية",8,"استديو «يا حسين»"],[917,"من البين يا حسين من صغري وشاب الراس",11,"استديو «يا حسين»"],[916,"قل لي يالميمون وين والينا",10,"استديو «يا حسين»"],[915,"محتار كم لوعة شفت محتار أمشي وألتفت",11,"استديو «يا حسين»"],[914,"كل قطرة دم بشرياني تهتف بإسمك يا حسين",23,"استديو «يا حسين» عربي وأوردو"],[913,"طيفك عايش بين عيوني (وين بنعش أبونا تريد بيه ريّض يشياله)",12,"استديو «في مصاب أبي تراب»"],[912,"يا بوي وياك اريدن ينحفر قبري",17,"استديو «في مصاب أبي تراب»"],[911,"علي يا علي علي يا علي",9,"استديو «يا علي»"],[910,"أنت نبراس الكرامة بس إلك تحلى الزعامة",22,"استديو «يا علي»"],[909,"علياً يا علياً يا علياً يا عليا",13,"استديو «يا علي»"],[908,"مولاي علي خير ولي فارس خيبر",12,"استديو «يا علي»"],[907,"جمال الكون بشفافك القلب مفتون بأوصافك",8,"استديو «يا علي»"],[906,"أنا حبي علي وغرامي علي مولاي علي",11,"استديو «يا علي»"],[905,"عفت قبري بدمع يجري",15],[904,"وين أتجه يا عباس حيرني دهري",23],[903,"يا يوم أشوف اعتابك وأقف حزين ببابك",14,"استديو"],[902,"الدهر عقبك غدر بينا يا هادينا",7,"استديو"],[901,"السلام على الدماء السائلات",23],[900,"زينب رجعت قوم اسألها",12],[899,"يا حبيبي يا حسين نور عيني يا حسين",9],[898,"يا هلال ما تانيتك يا هلال غايب ريتك",15],[897,"ريحانة المصطفى يا كعبة للوفى",21],[896,"حنينا لقبرك يا حسين حنينا",4],[895,"لأبكينّ عليك بدل الدمع دما",28],[894,"ليش أبو السجاد شدّ رحاله",11],[893,"ياللي رحتوا بضعينة شعدكم بالمدينة",16],[892,"قلبي عاشق كربلا شلون افارق كربلا",7],[891,"من ظلم الدهر قلبي انكسر خوي يا عباس",13],[890,"يا جاسم أنا حسين عمك وأدير العين",33],[889,"يا خضيباً بالدماء قم فقد حان اللقاء",12],[888,"يالأربعة الطيبين ودعوني ودعوني",23],[887,"مهلاً مهلا يا ابن الزهراء",17,"استديو «لبيك يا حسين»"],[886,"طلعن خوات حسين طلعن يسألنّ",13,"استديو «لبيك يا حسين»"],[885,"حسين يلوموني دمعتي عليك أجريها",8,"استديو «لبيك يا حسين»"],[884,"ريحانة المصطفى يا كعبة للوفى",18,"استديو «لبيك يا حسين» عربي وفارسي"],[883,"حيدر يا حيدر حيدر لحسين نحن عشقنا",7,"استديو"],[882,"قسماً بدمائك يا حيدر وبشبلك محزوز المنحر",11,"استديو"],[881,"حمّاي الدخل يا حسين كل الوادم يشهدون",15,"استديو"],[880,"يالمهدي يومك صار تترقبك أنظار",13,"استديو"],[879,"يآيها النبأ العظيم",11,"استديو"],[878,"إلك قلبي انفجع عبد الله يا ابني",11,"استديو"],[877,"يا ولدي خلي الماي لا تطلب الماي",9,"استديو ، مع حمزة الصغير"],[876,"نار بدليلي تسعر ما تنطفي يالأكبر",11,"استديو ، مع حمزة الصغير"],[875,"سهم النايبة بعيني وين اللي يدليني",17,"استديو ، مع حمزة الصغير"],[874,"يا ابني اللي ضيعتني بضيعتك مني",9,"استديو ، مع حمزة الصغير"],[873,"انا أم البنين ودهري ذبني",17,"استديو ، مع حمزة الصغير"],[872,"علي علي يا علي",9,"استديو"],[871,"تحكيلك الزوار ناشدها ناشدها - السيدة رقية",12,"استديو"],[870,"يا زاير زينب اقصدها تحصل رادتك عندها",12,"استديو"],[869,"يالقاصد لقبر حسين اوقف وانحني ببابه",13,"استديو"],[868,"بعينك لون ضاق الفضا اقصد يا زاير للرضا",14,"استديو"],[867,"العلم عالقاع يا حيدر",20,"مشترك مع شعر"],[866,"قبرك جمعنا وللطف رجعنا",22,"مشترك مع شعر"],[865,"يالمهدي يومك صار تترقبك أنظار",26,"مشترك مع شعر"],[864,"هاي أمي اللي ربتني",23,"مشترك مع شعر"],[863,"يالساكن بعيني يا زهرة سنيني",20,"مشترك مع شعر"],[862,"يا جاسم أنا حسين عمك وأدير العين",20,"مشترك مع شعر"],[861,"ناديت تدري بحالي يا ريت تدري بحالي",10],[860,"سلامي لأبو اليمة أريد ابعث سلامي",20],[859,"يا تريب الخد في أرض الطفوف",10],[858,"ودعتني صدعتني واندعيلك للخيم سالم تجي",28],[857,"أبثّ الهمّ والشكوى ألا يا صاحب الأمر",27],[856,"روحي خلصت ودعوني سهم اليسر بعيوني",24],[855,"حرت وعيوني ما ينشف دمعها صدق أم الحسن",24],[854,"عن محبتك يا بو اليمة",27],[853,"أم الحزن زينب يم اللي قتل مرحب",29],[852,"ان قتلونا أو تركونا فالأمر موحّد",26],[851,"صاحوا فرد صيحة الأهل والأنصار",11],[850,"يا عباس من عقبك وين الحرم",16],[849,"يا حسين أطفالك بحماية عطشانة وتنظر للراية",20],[848,"بأي ذنب دمي جرى والجسم مني فوق الثرى",30],[847,"يا زهرة سنيني يالساكن بعيني",54],[846,"وعدك وينه صاحت زينب وعدك وينه",31],[845,"أنا زينب يالعفتني بوي عقبك يتمتني",21],[844,"علي رمز الشجاعة ومصدر الإيمان",6],[843,"عذبني درب الشام ما طبق جفني ونام",37],[842,"بضعة داحي الباب زينب شافت كم مصاب زينب",26],[841,"من اليسر يا عباس رجعت ضعوني",16],[840,"لست أدري يا من قتلوه ظامي",18],[839,"السلام على المظلومة السلام على المهضومة",18],[838,"حضرنا وياك يا حيدر نقيم النوح ونخبرك",20],[837,"تندب الحوراء وهي باكية أين خير الصالحات الباقية",6],[836,"أنا الكرار يا زهراء لن أنساك ما أحيا",10],[835,"قال الرسول فاطمة بضعة مني",24],[834,"صرخت بالحزن بنت المصطفى",27],[833,"مظلومة يا فاطمة مغصوبة يا فاطمة",10],[832,"ليلة توديع وبكاء وعلي يوصي الأبناء",16],[831,"قد خلقنا للجهاد ولنا صوت ينادي",23],[830,"وسط القلب يا حسين نارك وناري",25],[829,"يا حسين أرخصلك هالإخوة جربهم ساعات النخوة",29],[828,"السماء انفطرت والنجوم انكدرت حينما غاب الحسين",31],[827,"ريض يا حادي بالضعن وخليني اعاتب",8,"استديو ، مع جليل الكربلائي"],[826,"يا حبيبي يا حسين نور عيني يا حسين",19,"مع جليل الكربلائي"],[825,"على من ينحب المظلوم ودمع عيونه يتجارى",13,"مع جليل الكربلائي"],[824,"إحنا غير حسين ما عدنا وسيلة",34,"مع جليل الكربلائي"],[823,"إجن واتجمعن كل الحرم يمك",30,"مع جليل الكربلائي"],[822,"إلك نزحف يا ابو السجاد لو نبكي على أصحابك",7,"مع جليل الكربلائي"],[821,"أيها الناس اسمعوني وانسبوني جدي محمد",44,"مع جليل الكربلائي"],[820,"يالغايب نسيت الثار لو يومك بعد أمره",16,"مع جليل الكربلائي"],[819,"يا حسين نبايع بالدم وبالأرواح",6,"مع جليل الكربلائي"],[818,"قبرك جمعنا وللطف رجعنا",17,"استديو ، مع جليل الكربلائي"],[817,"عالمشرعة العباس صاب السهم عينه",12,"استديو ، مع جليل الكربلائي"],[816,"جيتك يا عباس وجبت هالحرم وياي",9,"استديو ، مع جليل الكربلائي"],[815,"عباس يا درة علي المكنونة",5,"استديو ، مع جليل الكربلائي"],[814,"ما أنا اختك يا عباس ناديتك يا عباس",7,"استديو ، مع جليل الكربلائي"],[813,"اللي يعرف مصابي - الإمام السجّاد ع",15,"استديو ، مع جليل الكربلائي"],[812,"يا زماني هذا حالي - الإمام الباقر ع",13,"استديو ، مع جليل الكربلائي"],[811,"بمصاب الصادق - الإمام الصادق ع",11,"استديو ، مع جليل الكربلائي"],[810,"اسكبوا دمع العيون - الإمام الكاظم ع",15,"استديو ، مع جليل الكربلائي"],[809,"لكل قلبٍ سيدي - الإمام الرضا ع",12,"استديو ، مع جليل الكربلائي"],[808,"يا مناراً للعباد - الإمام الجواد ع",15,"استديو ، مع جليل الكربلائي"],[807,"يا هادي الأنام - الإمام الهادي ع",14,"استديو ، مع جليل الكربلائي"],[806,"أمامنا الحادي عشر-الإمام العسكري ع",9,"استديو ، مع جليل الكربلائي"],[805,"يا ابن أمي انقطع قلبي",10,"استديو ، مع جليل الكربلائي"],[804,"يمه ذكريني من تمر زفة شباب",6,"استديو ، مع جليل الكربلائي"],[803,"يا بحراً يتفجّر أنت علي الأكبر",14,"استديو ، مع جليل الكربلائي"],[802,"قالوا لي عبد الله انفقد ظليت اعاين",14,"استديو ، مع جليل الكربلائي"],[801,"أنا زينب يالتودعوني",16,"استديو ، مع جليل الكربلائي"],[800,"مظلومة مظلومة والزهراء مظلومة",17,"مع جليل الكربلائي"],[799,"دفعوا باب الدار بوي وبصدري البسمار",22,"مع جليل الكربلائي"]] }].concat([{"id":"jalil","n":"جليل الكربلائي","items":[[5020,"زينب تنادي يا حامي الظعينة لأرض المصايب يخويه لفينا",27],[5019,"قال علي في المحراب سمعوه كل الأصحاب",23],[5018,"أرأيت أختاً قدمت لشقيقها فرس المنون",17,"استديو «سر النجاة»"],[5017,"كيف أذل لهذا العسكر الله أكبر وانا أبن المعروف بحيدر",13,"استديو «سر النجاة»"],[5016,"زينب با دل خون باتشتمان كريوم يالرحتو بسلامة وظلت هل اليتامة",8,"استديو «سر النجاة» عربي وفارسي"],[5015,"سل كربلاء تنبيك ما القارعة فاجعة ما مثلها فاجعة",7,"استديو «سر النجاة»"],[5014,"كاروان",9,"استديو «سر النجاة» فارسي"],[5013,"مهمومة فاقدة طفلاً رضيعا وسوف أشكو لوعتي رباً سميعا",10,"استديو «سر النجاة»"],[5012,"سر النجاة مدى الحياة حتى الممات حب الحسين",8,"استديو «سر النجاة»"],[5011,"قوم لثارك لا تتأخر",4],[5010,"طال غيابك يا سيدي يا مهدينا يا مهدينا",7],[5009,"ظنوة حيدر ظنوة حيدر قوم لثارك لا تتأخر",5],[5008,"سهم النايبة بعيني وينه الي يدليني درب المشرعة منين",13,"استديو «وازينباه»"],[5007,"بت حيدر اتعرفوني بالعيلة لا توصوني احرسها بين عيوني",11,"استديو «وازينباه»"],[5006,"انا زينب انا المظلومة يا حسين",8,"استديو «وازينباه»"],[5005,"عمي يا راعي المجد انتظر منك ترد عوف جودك والعلم ما ريد الماي",9,"استديو «صاح ابو فاضل»"],[5004,"يا وليدي اختك ذمة برقبتك انت كافل يا ابو فاضل",7,"استديو «صاح ابو فاضل»"],[5003,"قسماً بالشفع وبالوتر والفجر وليال عشر",13,"استديو «صاح ابو فاضل»"],[5002,"صاح ابو فاضل يا اختي عذريني",8,"استديو «صاح ابو فاضل»"],[5001,"موعد عندي بهاي الحومة انا العباس",9,"استديو «صاح ابو فاضل»"],[5000,"كيف تعذر يا ابن حيدر طايح عضيدك يخوية على الثرى",10,"استديو «صاح ابو فاضل»"],[4999,"عمتي أين أبي",7,"استديو «رقيه في خراب الشام»"],[4998,"بويه بويه يا حسين عمتي سلوبها بسياط الأعادي تعاني من جور آل أمية",3,"استديو «رقيه في خراب الشام»"],[4997,"للطف رجعنا وجبنا الأهل بس طفلة ظلت خذها الأجل",10,"استديو «رقيه في خراب الشام»"],[4996,"ثم وضعت رقيه فمها (نعي)+ يا عمه ردي لهفتي ولا تخليني بحيرتي وين ابوي حسين",15,"استديو «رقيه في خراب الشام»"],[4995,"بابا حسين كجائي",9,"استديو «مدارس آيات» فارسي"],[4994,"مالومة بالحومة وانشد على حسين",10,"استديو «مدارس آيات»"],[4993,"يا ابن أمي انقطع قلبي وعيني ظلت ربيّة وين العلم وين الجود",16,"استديو «مدارس آيات»"],[4992,"دهري حنى ضلوعي وما نشفت دموعي",13,"استديو «مدارس آيات»"],[4991,"قوم حورب لعند عباس المشتر",8,"استديو «مدارس آيات»"],[4990,"تحيرني وتذكرني يا جابر لا تناشدني",10,"استديو «مدارس آيات»"],[4989,"مدارس آيات خلت من تلاوةٍ ومنزل وحي مقفر العرصات",10,"استديو «مدارس آيات»"],[4988,"وينك يا بويه يا علي بغربة ولا واحد ظل يمي",9],[4987,"هالأنصار الي نزلت لميدانها خل نشوف شعملت بعدوانها",8,"نزلة (قراءة2)"],[4986,"نحيا ونموت وياك وبكربلاء منعوفك أبداً يا ابن عقد الولاء",3],[4985,"نار ونور وعزة وعصمة ثورتك يا أبو اليمة",15],[4984,"ما ننساك يا ابو اليمة ما ننساك",8],[4983,"ظعن الفواطم يا حسين طف كربلاء حاديها",15],[4982,"خل يطشون السموم خل يلوم اللي يلوم",18],[4981,"العمر بالذل ما نريده إحنا انصار الإمامة لا حياة بلا كرامة",30],[4980,"إشهد إشهد كربلاء وأثارها وأنشد التاريخ عن أخبارها",8],[4979,"يا أمير المؤمنين انت نور المتقين",7],[4978,"ما كنت حاضر يا علي بالدار يا حيدر الكرار",17],[4977,"حيدر داحيها وحيدر يا واليها مهجة محمد للعدل راعيها",3,"هوسات"],[4976,"انهض يا ولينا بيك احنا انتخينا شمالك حيدرة ما تصد علينا",12],[4975,"انا ام البنين ودهري ذبني حقي لو صحت يا حسين يبني",16],[4974,"ضلعي انكسر ذبني البين يا حماي الحمية",16],[4973,"يا واليها يا واليها يا حسين لزينب حاكيها",10],[4972,"وين الوعد يا راعيها قلبي نمرد يا راعيها",3],[4971,"وقفت زينب عاتبت أحبابها والجسوم",11],[4970,"وشلون عيني تحبس لدمعتي وشلون اداري بغربتي لاخوتي",9],[4969,"ودعته ودعته ويّه الظعن دلالي والكان كل آمالي",14],[4968,"من شافت زينب حال أبوها الكرار مخضوب بدمه",2,"هوسات"],[4967,"من الخيمة طلعت زينب تنشد أثر واليها",12],[4966,"زينب إجت للميدان وتنادي يا ابو اليمة شافت جسمه على التربان",1],[4965,"زينب إجت من الشام ويه الحرم والأيتام قوم وشوف يا ابو فاضل",24],[4964,"إجت لحسين تحكي الحال خوي الموت ما له محال",2],[4963,"حوزتنا العلمية هاي الحسينية منها تخرجنا احرار مدرسة كل الثوار",23],[4962,"التاريخ يعرض حالات التاريخ يكشف غايات لا تعاتب",26],[4961,"مهدك الخالي عذب دليلي والدليل نفطر آه من الدهر",23],[4960,"المهد خالي من الولد والولد وينه والولد وينه",6],[4959,"للحرب يبني طلعت للخيم ليش رجعت بيدك السف وروح",17],[4958,"هالطفلة من الأيتام عفناها بديار الشام صوت الأجل ناداها",25],[4957,"يا ابني الضيعتني بضيعتك مني دوهني زماني بيك دوهني",9],[4956,"هالتجارب واضحة وما نعوفها بين جاسم وابن نوح نشوفها",10],[4955,"انطفت شمعة بليلة من أحلى الليالي وجرت دمعة بزفت الواحد الغالي",21],[4954,"جار الدهر والأيام وانطفت شمعة جسام بدال الحنة بدمه اتحنه",30],[4953,"ثوب العرس هاك روح الله وياك تهنه تحنه روح الله وياك",19],[4952,"بيك هالليلة الملا تهنيني مبارك عروسك يا سلوة عيني",10],[4951,"إلمن الحنّة جاسم تحنّة إلمن شموع الفرح ناح الحمام وصدح",12],[4950,"يا اختي عفتك غصب عني بكربلاء",8],[4949,"بطل بالغاضرية مثال العبقرية",27,"(قراءة2)"],[4948,"هاي الضماير كلها تناصر خوية يالتنشد وين اللي يناصر وين",21],[4947,"قوم يا رسول الله هذا المساءِ قد حل بالإسلام يوم العزاء",15],[4946,"قبل ما يلفك وصيك حيدر بثوب الكفن",11],[4945,"ايها العذّال كفّو للملام قد عشقنا المصطفى خير الكرام",5],[4944,"يمه متقومين طاح اخوي حسين بالغاضرية بالغاضرية",21],[4943,"يجاوبني ودمعته تحفر بخدي شكثر أصبر سنة وسنتين",9],[4942,"يا نزار وآل عدنان ولؤي شدو خيل الثار واطوا الكون طيّ",9],[4941,"يا مسلمين لكم هذا النداء حب الحسين وسيلة السعداء",14],[4940,"يا ليتنا كنا معك فنفوز فوزاً عظيما",11],[4939,"يالمنذبح عطشان يبني آه يبني يالعاري عالتربان يبني آه يبني",21],[4938,"يا عين جودي بالبكاء لا تجمدي وأبكي على سبط النبي أحمد",7],[4937,"يا سيدي يا سيدي يا حسين يا حسين حكمك للعدل يهدينا",5],[4936,"يا روح الزكية قتيل الغاضرية على التربان عفناك",24],[4935,"يا خوي خليناك عالغبرة عاري مغسل بفيض دماك",9],[4934,"يا حسين يلحبك ملك مهجتي انت الوسيلة وخدمتك غايتي",13],[4933,"يا حسين وياك نجاهد يا حسين والموقف واحد",19],[4932,"يا حسين عاهدناك يا حسين بايعناك من المهد هذا العهد",22],[4931,"يا حسين تصور حالتنا يا حسين وداوي علتنا",2],[4930,"يا حسين اليحبك ابد ما ينساك",9],[4929,"يا حسين احنه عاهدناك دنيا واخرة وياك",18,"(قراءة2)"],[4928,"يا حسين احنه عاهدناك دنيا واخرة وياك",22,"(قراءة1)"],[4927,"يا حبيبي يا حسين نور عيني يا حسين يا طايح ظامي جاوبني يا شبل الزهراء",11],[4926,"يبو الأكبر إلك دمع الجفن أهدي",5],[4925,"يا ابن أمي أنقطع قلبي وعيني ظلت ربية وين العلم وين الجود",12],[4924,"يا نزاري حسينكم بالطف ذبيح",11],[4923,"يا كعبة الأحرار اسمع صوت الانصار بالحومة",29],[4922,"وين يا من صبرك يطشر الجبال صبرك اصبح ينضرب بيه الأمثال",11],[4921,"هذا الغريب المظلوم صرخة هضم ناداها",11],[4920,"هالإمامة انفجعت بشبانها حزن يعقوب أشد لو أحزانها",10],[4919,"هاك يالواعي منهج الثورة دم أبو اليمة حبر كتب لأصحاب الفكر",27],[4918,"هاك أسمع نداء الروح ما بين العرش واللوح دمك يا علي مسفوح",8],[4917,"هاشم بيا حالة من جور الايام",14],[4916,"نوحي نمزج بالعبره لمصابك يا ابن الزهراء",18],[4915,"مو للثواب وأجره لمصابك تجري العبره",12],[4914,"موقف الأمة خطير وينهم أهل الضمير",5,"(قراءة2)"],[4913,"موقف الأمة خطير وينهم أهل الضمير",15,"(قراءة1)"],[4912,"من نشوف المحن والهم والهوان نعتب على الدهر ونلوم الزمان",27],[4911,"من صحت يا حسين حي على الفلاح",12],[4910,"مني المدامع هاملة لأبو اليمة بكاي",19],[4909,"مذبوح أخوي حسين بوي يا بوي",34],[4908,"ما ننسى حسين وأيامه",5],[4907,"لو نتوذر لو نتقطع منعوفك نقسم بالمرضع",17],[4906,"لِوَن ما تعوف حج البيت وتحافظ مقام الدار",12],[4905,"ليك تعنينا حامي الضعينة من اليسر جينا حامي الضعينة",23],[4904,"كربلاء لا زلتي كرباً وبلاء ما لقي عندك آل المصطفى",14],[4903,"كربلاء عليها نعاتب نقول هاي رجال وتدَور الغِلب",2],[4902,"كربلاء بيا يوم تقضي غربتنا ولضريح حسين يمتى رجعتنا",27],[4901,"قال الحسين قوله هيهات منا الذلة إن الحياة عقيدة وجهاد",19],[4900,"قال الحسين في يوم عاشوراء إن لم يكن دين لكم فكونو أحرار",22],[4899,"علتي الكامنة بحشاي لقيت اللي يداويها دواها بتربتك يا حسين",5],[4898,"عاشوراء شعارنا كربلاء منارنا وبالدماء نحن فداء يا حسين",23],[4897,"من أرض المدينة طلع نور الهدى حسين",6],[4896,"صوت جبرائيل بالأحزان ضج ومن صداه ارتجت الأكوان رج",9],[4895,"صحبتك يا ابن الزكية صحبتك من صحت يا حسين لبو صيحتك",10],[4894,"روحي خلصت ودعوني سهم اليسر بعيوني",18],[4893,"ردينا ردينا ومن اليسر جينا",18],[4892,"ردينا ردينا ولقبرك ردينا آه يا حسين نور العين ولقبرك ردينا",18],[4891,"ردينا لقبرك درينا يا والينا يا والينا ردينا لقبرك ردينا",5],[4890,"ردونا ردونا لارض الوطن ردونا",9],[4889,"دمعي يا عطشان فاض عليك دم شلون اذوق الماي ريت الماي سم",9],[4888,"خدمتك يا حسين هي أكبر ضمان للتريد تعيش برياض الحنان",3],[4887,"حسين هاي أوصافه وخسر كل من عافه",22],[4886,"بس الحرم ظلينا ولا واحد ينغر لينا من عفناك يا ابو اليمه",14],[4885,"بايعناك بايعناك يا ابو اليمه بايعناك",5],[4884,"بأبي أفدي قتيلا بالطفوف نهبت أحشاءه بيض السيوف",8],[4883,"آه يا حسين ومصابه يا حسين يلذكرك بطرف لساني",4],[4882,"آه يا حسين آه يا حسين نعزيك بمسلم يا حسين",7],[4881,"آه يا حسين آه يا حسين عنك غصب مشونا",8],[4880,"آه والهفا على سبط الأمين قد بقى في الطف معفور الجبين",14],[4879,"نهار العاشر بعاشور بالحومه وحيد حسين",12,"شوط كربلائي"],[4878,"انصارك يا حسين أنصارك انهض واستقبل زوارك",7],[4877,"انصارك هذا واقعنا وأفكارك عالحق تجمعنا",26],[4876,"وانت حي حاضر وياهم كنت بعيونك تشوف",3],[4875,"الله يا دم بالطفوف انسفك ما جرى إلا ووقف مجرى الفلك",10],[4874,"أرد أنشدك بعد يا ناعي المصاب ومنك أطلب تفصح برد الجواب",7],[4873,"أدوّر عالصبر يا حسين وين الصبر دليني",10,"(قراءة2)"],[4872,"أبداً والله لن ننسى حسينا",6],[4871,"يظل ذكرك وحق عمرك على لساني",16],[4870,"يا راس بريّض بهونك وصية وياك اخذ مني",11,"شوط كربلائي"],[4869,"يا فارس بدر وحنين يميدب طواغيها ليش ام الحسن تنخاك وما تسمع بواكيها",6],[4868,"يا علي بيك إعتقدنا وللحشر ثابت عهدنا",25],[4867,"يا علي بايعناك وأنت والينا عالفطرة حبيناك وانت والينا",33],[4866,"نصرخ حيدر دمع العين عليك تفجر",5],[4865,"عقبك يا داحي الباب مظلم صفا المحراب",13],[4864,"قول رسول الله جلي في حق الكرار علي",26],[4863,"ظلمّت الدنيا بمغيب أنوارها يوم طاح المرتضى كرارها",11],[4862,"تنخاك زينب يا حيدر وتريد من عندك تحضر وينك يا حامي الجار",21],[4861,"انت الأول انت الأخر مولاي علي أنت الظاهر انت الباطن مولاي علي",17],[4860,"الإمامة والخلافة تريد راعيها يا حيدر يا شخص غيرك يكفيها",13],[4859,"حيدر يا حليف الزود المحب وجهلك عتابه",23],[4858,"يا دهر ما أظن شافت والدة مثل ضيم أم البنين الفاقدة",6],[4857,"شلك وياي يا دهري خذت ريحانتي بعمري",21],[4856,"انا اللي دهري ذبني مصائب كثرة راواني",12],[4855,"يا فاطمة يا فاطمة قومي إلى الطفوف هذا حسين طعمة السيوف",15],[4854,"يا رب إشهد يا رب إشهد من عقب الهادي ظلموني",6],[4853,"واجب نعرف الأسباب واليسأل يريد جواب",7],[4852,"هاك أخذ هاي الأخبار عن فاطمة ومحنتها",18],[4851,"نارين شبوها القوم نارين تسعر لليوم ضلعين انهشمت للعترة",11],[4850,"مهجة الهادي الزهراء الزكية إلك عقب الصبر بالطفوف الأجر",24],[4849,"مظلومة مظلومة بنت النبي مظلومة",6],[4848,"ماذيها ماذيها يا هضم ماذيها بنت النبي المختار ماتت يا حامي الجار",25],[4847,"يحامي الجار بيك اشصار للزهره ما تحميها",12,"شوط كربلائي"],[4846,"لا تلوموها لا تلوموها كل ما تعتب لا تلومها بضعة محمد مظلومة",30],[4845,"غدروها غدروها والشيعة غدروها",12],[4844,"قال رسول الله فاطمة بضعةٌ مني من آذاها آذاني",19],[4843,"سائلاً بالمصاب من يرد الجواب يا ابن عم الرسول أين قبر البتول",24],[4842,"خطفو عمري وهشمو صدري ناديتك والمدمع يجري",25],[4841,"جوهرة القدس من الكنز الخفي",12],[4840,"بنت محمد والإله اختارها يا سبب هجمو عليها لدارها",10],[4839,"بالليل إدفني يا عقد الولاء وعيون حامي الحمية هاملة",5],[4838,"آه لبنت المصطفى الزاكية كم لوعة أمست بها باكية",10],[4837,"مسموم القائد خبرونا ولدارك جينا وفجعونا",7],[4836,"لوداعك تجري عبرتها ومحتاره يا مسموم",12],[4835,"الليلة جبرائل بالسماء يحوم ينعه روح الدين والحسن مسموم",24],[4834,"يا يمة قعدي وحاكيني من عقبك ياهو يداريني",14],[4833,"أدوّر عالصبر يا حسين وين الصبر دليني",9,"شوط كربلائي (قراءة1)"],[4832,"يا كفيل العائلة شوف شجرالي عقبك بطف كربلاء شوف شجرالي",9],[4831,"يا ابن أمي عالتربان عفتك رميّة",6,"(قراءة3)"],[4830,"يا ابن أمي عالتربان عفتك رميّة",17,"(قراءة2)"],[4829,"يا ابن أمي ردينا اليوم ما بين القبور نحوم يا حسين يا والينا",26],[4828,"يا ليلة التوديع بالغاضرية ما ظن مثلها يصير هاي المسية",6],[4827,"يا دفان يا دفان حان الدفن يا دفان",6],[4826,"ناديتك تدري بحالتنا وما غيرك يحضر شدتنا",25],[4825,"من هجمت عداي غدرتني دنياي",14],[4824,"من صغرها رُبت وياها الجروح ينوح حتى الصخر لو رادت تنوح",8],[4823,"ما ندري يا والينا بهالموقف تخلينا ضيعتنا يا عباس من عفتنا يا عباس",10],[4822,"لا تلوموني لا تلوموني لو فاضت دمعات عيوني",12],[4821,"كفلتوني ونسيتوني يا ولياني",17],[4820,"قلي يالميمون وين والينا راح ابو السجاد لو يرد لينا",17],[4819,"قصدت لخوها حسين صاحت يا نور العين",20],[4818,"زينب يلتنشدوني عليها زينب بالخرابة منزليها",16],[4817,"زينب من الخيمة طلعت بيديها الجود ونخت راعي العلم واليها",3,"هوسات"],[4816,"زينب لفت للعباس وتحشمه للحرم أسرع بالماي مسها الظمى",10],[4815,"زينب ردت من الشام تنشد عن أهاليها",6,"هوسات"],[4814,"زينب تنادي من الخيم يا عباس انت كفلتني وجيت مرفوعة راس",4],[4813,"دلوني دلوني يا ناس دلوني زينب وأريد المشرعة يا ناس دلوني",14],[4812,"درب المشرعة من وين ياه اللي يدلينا أرد أصول لأبو فاضل واخبره شصار",5],[4811,"آلام ما ننساها وروس الاهل جبناها بالأحزان صوتي اعتلى",17],[4810,"حتاريت انا وزماني ظليت انا وزماني يا بويه تدري شصار عقبك يا حامي الجار",25],[4809,"وصل مسلم والرسالة بيمنته وطلعت الكوفة بجمعها تلقته",7],[4808,"من وصلها ومن نزلها مسلم للكوفة تعناها والكوفة مدت يمناها",19],[4807,"مسلم بإيمانه وبشرف وجدانه وِفَى بعهده وبذل جهده سفير إبن الزكية",17],[4806,"للكوفة مسلم راح والغاية للإصلاح خلاها بين اثنين للدينا لو للدين",16],[4805,"للكوفة قصد مسلم على العهد بيمينه لزم الراية",23],[4804,"إجري العبرة إجري العبرة ابكي لمسلم وإجري العبرة",9],[4803,"يا سائلي عن كربلاء ها هي فانظر لها بعينك الباكية",5],[4802,"يا آل بيت رسول الله أنا سلم وولي لمن والاكم انا حربٌ وعدو لم عاداكم",20],[4801,"هلّ المحرم فاستهلت أدمعي وغدوتُ ذا قلب كئيب موجع",3],[4800,"هالأنصار الي نزلت لميدانها خل نشوف شعملت بعدوانها",6,"موشح (قراءة1)"],[4799,"ما ننساكم ما ننساكم نتأسف ما كنا وياكم",5],[4798,"روس هاشم عودت لجسومها ظلت مغسله بفيض دمومها",5],[4797,"بالعلم هل المنبر صار جامعة وتحيي الأفكار",23],[4796,"اخذ الأصل والجوهر وتمسك بهالمنبر",21],[4795,"يمة وبهزّ المهد ذكريني ولولي ليّه بغربتي وناغيني",8],[4794,"يا زهرتي وأمالي يا وسفة مهدك خالي فكري وياك يا عبد الله",18],[4793,"مهدك الخالي عذب دليلي والدليل انفطر اه من الدهر",8],[4792,"عذبتني شيبتني من فرقاك",11],[4791,"عبد الله بنبلة يفطمونه",4],[4790,"اه يا ابني من اشوف المهد خالي تغيب روحي وتسرح بعالم خيالي",25],[4789,"يا وجودي وفرحتي وآمالي أسمك مسجل وسط دلالي",2],[4788,"ليلة نادت ليش يا وليدي عفتني اه يبني",5],[4787,"فقدتك والمصايب هدمن حيلي يسبع الليل",2,"هوسات"],[4786,"علي يبني الدهر ذبني على مصابك",8],[4785,"اه يا ابني يالفرقاك شيبني حنّيت ونّيت",11],[4784,"انت صرخة داوية للشباب الواعية ضحي يالأكبر وجودك",17],[4783,"ويلي عالعليل المات بالسم عقب ذل السير والهضم والهم",12],[4782,"علي السجاد الذي يعرفونه الناس عن أصله واهله ينشدونه",5],[4781,"جمرة مصيبتي زيدت لوعتي وين أتجه بالعائلة يا كربلاء",25],[4780,"جاب عياله جاب عياله شوف السجاد بيا حالة",6],[4779,"وياهم ليالي المزهرة راحت ويّاهم (نعي) + دنت الساعة وانشق القمر",17],[4778,"وياكم أخذوني بوية يا بوية وكنكم تودعوني بوية يا بوية",11],[4777,"طفلة ويسيرة عدوان وميتمة",14],[4776,"طلع ظعن الهواشم طفلة عافو بالمدنية",8],[4775,"يمه شلون اعوفنك مطر يجسام بالترب",10,"هوسات + نعي"],[4774,"يبني الغالي يبني الغالي مبارك عرسك يبني الغالي",27],[4773,"هالليلة الحوفه والحنّة بعروسك جاسم تتهنى",6],[4772,"لا تنسى يا جسام عهد الوصية بالغاضرية",17],[4771,"طفوها طفوها يوليدي طفوها شمعتك يا جسام بدموعي طفوها",8],[4770,"طفوها ولشمعتك طفوها",15],[4769,"شمعت زفافك يبني طفوها بوسط القلب هالليلة علقوها",17],[4768,"سكنة تنادي والدمع يجري من العين",6,"هوسات"],[4767,"واويلاه عرّيس",3,"هوسات"],[4766,"حالة حزن ما بين رملة وجسام مرسومة بعيون الدهر والأيام",5],[4765,"جاسم يا شباب الدين يا ابني ويا ضوى عيني",14],[4764,"يا كعبة الزوار يا سابع الأنوار نهواك وما ننساك",14],[4763,"لارض الكاظمية يا غريب القوم جينا لشوفتك",6],[4762,"مظلوم والغربة صعبة مسموم والغربة صعبة",16],[4761,"يا واليها يا واليها قوم لزينب يا واليها",9],[4760,"يا عباس من يبرة الظعن لو شال",5,"هوسات"],[4759,"يا عباس يا عباس ليك نقدم شكوتنا",7],[4758,"يا قمر التمّ إلى ما السرار ذاب محبوك من الإنتظار",16],[4757,"يا أبا الفضل جيب الماي لأطفالك العطشانة",7],[4756,"وين الوعد يا عباس عفت الحرم عطشانة",16],[4755,"واللي صاب الجود صوّب عيني",9],[4754,"ننخاك يا قمر هاشم بحماك يا قمر هاشم",12],[4753,"قبرك ضمك عن عيوني",5],[4752,"عيوني العلقمي والدمع جارية",5],[4751,"عباس يا بحر الزود عباس هاك اخذ الجود",14],[4750,"سهم النايبة بعيني وينه اللي يدليني درب المشرعة منين",23],[4749,"راعي العلم جيناك رد الظعن بحماك",9],[4748,"تدري شصار يالمهدي هاك أخبار يالمهدي حان الثار يالمهدي",41],[4747,"يالمهدي شصارت هالغيبة",4],[4746,"يالغايب وعدك ننتظره قلبك يا يوم يطق صبره",15],[4745,"نخوة هضم وعتاب يا صاحب الثار",17],[4744,"يمهدينا ننخاك بدموع الحزن طال الوعد ناداك صوت الحزن",7],[4743,"قد كنت في الدهر حمى",6,"هوسات"],[4742,"بيّن شهر المصايب قوم الليلة يالغايب وإبكي على الغريب حسين",8],[4741,"وعدك علينا طال وينك يا غايب ما عدنا مهجة وروح تحمل مصايب",7],[4740,"يالمختار يالمختار شوف شحصل يالمختار",13],[4739,"يالمختار بحالي اشصار بحالي اشصار يالمختار",15],[4738,"هذا تاريخ وندرسه يا محمد والزمان يعيد نفسه يا محمد",19],[4737,"هاي البداية شوف النهاية نار الفتن شبوها ولبضعتك غدروها",24],[4736,"لمصيبتك يالمختار نبكي ونونّ ليل نهار",14],[4735,"عذبونا يا محمد والضلع والباب يشهد",33],[4734,"الليلة بجنة الفردوس أصبح ضيف حامي الجار اجت تستقبله الزهراء",3,"استديو - نعي"],[4733,"حسين جانم در إين عالم غير عشق وغمت إي برادر جون من نميدونم",8,"استديو فارسي"],[4732,"امشب شب قتل حسين سلطان خوبان است",11,"استديو فارسي"],[4731,"يتيمه در دلي در منيتي (نعي) + كوشيه خرابيمون خوش أومدي",12,"استديو فارسي"],[4730,"جينا ننشد كربلاء مضيعينها فيها زينب قالو ميسرينها",3,"استديو"],[4729,"تركت الخلق طراً في هواك وأيتمت العيال لكي أراك",10,"استديو"],[4728,"لا تلومونا على حب الحسين فهو مستقبلنا في النشأتين",8,"استديو"],[4727,"سجل عنوان هالرايه وبيمين العباس تعترف بها الناس",12,"استديو"],[4726,"لفت زينب حشمت واليها قمر عدنان (نعي) + سدو الماي يا ضوا عيوني",12,"استديو"],[4725,"زينب والحسين وقمر هاشم مصيوبين بصواب الفواطم",1,"استديو"],[4724,"احنا غير حسين ما عدنا وسيلة والذنوب هواي كفتها ثقيلة",15,"استديو"],[4723,"يا ابن أمي عالتربان عفتك رميّة",9,"استديو"],[4722,"علي علي أي بسرم",8,"استديو «قافلة آل محمد» فارسي"],[4721,"هزار بار كرفتد بخاك باي تو دستم(نعي) + أي تقيه كاه من",13,"استديو «قافلة آل محمد» فارسي"],[4720,"تمام لاله ها رفتند و تنها مندأم من",11,"استديو «قافلة آل محمد» فارسي"],[4719,"بروي ناقه بكنج محمل",10,"استديو «قافلة آل محمد» فارسي"],[4718,"ماه باري كجاست شيرو خاره كجاست",11,"استديو «قافلة آل محمد» فارسي"],[4717,"مران يك دم",10,"استديو «قافلة آل محمد» فارسي"],[4716,"حين راس حسين",23],[4715,"يالمنذبح عطشان يبني آيبني يلعاري عالتربان يبني آيبني",28],[4714,"إلهي ان كان ما ردن لابو اليمة إخذ روحي",15,"(قراءة2)"],[4713,"إشهد إشهد يا محمد للزهرا الظالم أذاها",18],[4712,"من سقط منك علمنا ومن طحت عالمشرعة",25],[4711,"قوم عباس الخيم حرقوها",13],[4710,"يل تنشد على النجف قلعه ومدينة علم",6,"نعي"],[4709,"هذا اليوم قلب الدين بالهم ذاب",3,"هوسات"],[4708,"موقف مصابك يا علي بالعرش مرسوم",6],[4707,"من لنا غيرك يا علي تدري ما لينا وكاسات البعد بالهم ملينا",2,"نعي"],[4706,"يالوياك ماخذ روحي خوي شلون اقطع نوحي",24],[4705,"سيدي معاك جئنا لأرض كربلاء كلنا فداك جئنا لأرض كربلاء",38],[4704,"حنّة وشموع زفّة زفّة حسرة ودموع وسفة وسفة",26],[4703,"ام البنين تصيح يالتسمعوني لا تلوموني لو عندي عشر أولاد فدوة لأبو السجاد",28],[4702,"اليوم تملكني وتملكني غدا انا لن اكن إن لم تكن لي سيدا يا حسين",19],[4701,"اقصد الكوفة مسلم تشوفه اشرف سفار حضرته",32],[4700,"اتمنى موتي بهاي المسيه ودعت اخوتي وأصفج بإيدي",26],[4699,"بدرٌ هوى فاهتز ركن الله",10,"استديو «طفل مذبوح»"],[4698,"اه يا ابني يالفرقاك شيبني حنّيت ونّيت",11,"استديو «طفل مذبوح»"],[4697,"نار ضماي بين حشاي",16,"استديو «طفل مذبوح»"],[4696,"زينب الليلة غريبة منين إجتني هالمصيبة",5,"استديو «طفل مذبوح»"],[4695,"بالطف ليلة التوديع حضرت فاطمة الزهراء",12,"استديو «طفل مذبوح»"],[4694,"هاك أسمع إشصار بالغاضرية على الأكبر يسيل دمع الزكية",12,"استديو «طفل مذبوح»"],[4693,"على ونيني غفت عيني بدمع مسفوح وتراوالي مهد خالي وطفل مذبوح",11,"استديو «طفل مذبوح»"],[4692,"يا هلي يالتشيعونه ولينا لا تدفنونه",7,"استديو «جوهرة القدس»"],[4691,"أندب يا شيعة انا الوديعة ريحانة الهادي انا الزهرة الزكية",10,"استديو «جوهرة القدس»"],[4690,"هامة السماء كيف التراب يرتقي معقل الرجاء كيف التراب يرتقي",8,"استديو «جوهرة القدس»"],[4689,"يا من تحامي دخيلك قوم لينا يا علي",6,"استديو «جوهرة القدس»"],[4688,"إني رضعت مع الحليب هواك هيهات تجنح مهجتي لسواك",8,"استديو «جوهرة القدس»"],[4687,"نعي + تدريني الموادع صعب يا يمة وين السفر وين يمة",13,"استديو «جوهرة القدس»"],[4686,"عمه جون بيا بيا بيشم بشين",7,"استديو «كيف لا أبكي» فارسي"],[4685,"اليوم تملكني وتملكني غدا انا لن اكن إن لم تكن لي سيدا يا حسين",11,"استديو «كيف لا أبكي»"],[4684,"يا اهل يثرب لا مقام لكم بها + بجاه النبي وفاطمة وعلي اتمنى ترجع يا حسين",12,"استديو «كيف لا أبكي»"],[4683,"كيف لا تبكي عليك كل عين يا إبنة الزهراء يا أخت الحسين",9,"استديو «كيف لا أبكي»"],[4682,"اخذ عن عباس نظرة (موال) + حي ابو فاضل ركب ميمونه شبل حيدر",8,"استديو «كيف لا أبكي»"],[4681,"أميري حسين ونعم الأمير سرور فؤاد البشير النذير",11,"استديو «كيف لا أبكي»"],[4680,"خده على خد وليده لازم دليله بإيده صاح حسين ماي العين",11,"استديو «كيف لا أبكي»"],[4679,"يا عظيم الجاه يا رسول الله عذراً عن الأطفال والنساء",12,"استديو «كيف لا أبكي»"],[4678,"قبرك صار للزوار يا أبا الحسن كعبتها",9,"استديو «أنيس الزوار»"],[4677,"وياكم وياكم أدعولي وياكم يا من تزورون الرضا",13,"استديو «أنيس الزوار»"],[4676,"يا غريب الغرباء يا معين الضعفاء",11,"استديو «أنيس الزوار»"],[4675,"يا ابو محمد إلك زوار إجينا ضيوف لدارك بلهفه إعتنينا",12,"استديو «أنيس الزوار»"],[4674,"أصيح بصوت وبقلبي تشب النار",4,"نعي"],[4635,"جوهرة القدس من الكنز الخفي",13,"استديو «جوهرة القدس» مع باسم الكربلائي"],[4634,"خلق الله علياً من نوره + دخلو محراب الرحمن وأصابو رأس القرأن",12,"استديو «جوهرة القدس» مع باسم الكربلائي"],[3909,"ذبحوك ظامي قبل الفطام فخذ سلامي قلبي فجيع",31],[3908,"يتيمة واصبحت اتكفل يتامى من طاح الولي",16,"استديو"],[1260,"هذا نص للمختار بوصيته للكرار",9,"استديو"],[1259,"للنجاة للنجاة يالله نقصد السفينة",10],[1258,"بين وادي كربلاء وثرى أم القرى",20],[1257,"لا تلومونا بل أنصفونا نحن عشاق",17],[1256,"بوي باشر لو رحت عن سما عيوني",15],[1255,"يا دار حسين حاكيني",12],[1254,"تشهد الناس إبني عباس",17],[1253,"بيا حالة طلعت هالمسية تودعه",8],[1252,"ناس اللي غدروا عمك حيدر ما أظن",29],[1251,"حسين شمعة وما يطفيها الزمان",7],[1250,"يا حسين يا ثار الله نقسم والله",33],[1249,"يا بو فاضل تعنيتك + رداديات",13],[1248,"عباس ما تقعد تحاكيني",11],[1247,"دمي عالنهر مسفوح والناظر إلك",28],[1246,"بطل بالغاضرية مثال العبقرية",23],[1245,"آه يا ابني عباس أحّا",8],[1244,"ودع القلب جسام يا فرحة سنينه",9],[1243,"جسام أنا أمك يا ابني",13],[1242,"شد يا جاسم عالحرب + رداديات",14],[1241,"أنا العقيلة يمّه أنا العقيلة",29],[1240,"بالطف ليلة التوديع حضرت فاطمة",12],[1239,"يا حبيبي يا حسين نور عيني",10],[1238,"كيف تعذر يا ابن حيدر",16],[1237,"هاي الليلة نواسي المهدي",6],[1236,"طلع ظعن السبط من المدينة",12],[1235,"لك حبي واشتياقي كربلا يا كربلا",30],[1234,"طلعت هوادجنا بكرامة وعفة",5],[1233,"لو ما ينذبح والينا ما حرقوا",7],[1232,"من عيني المدمع سال لمن شفتك",15],[1231,"ما لنا في هذه الدنيا سواك",21],[1230,"بالحزن توصي العليلة",19],[1229,"بالفاجعة العالم نعى ماتت رقية",21],[1228,"نور الكواكب عن عيني غايب",16],[1227,"يعلوا أنيني في كل حين",27],[1226,"يالقاصد لقبر حسين أريد أنخاك",16],[1225,"يا مسلم يومك سجل انت المظلوم",22],[1224,"شفت الشمس يم النهر محنية تبكي",17],[1223,"كيف أذل لهذا العسكر الله أكبر",27],[1222,"هالليلة مو ليلة شمع ليلة حزن",18],[1221,"عوف الزفاف وروح يا وليدي",23],[1220,"حزنك يا مظلوم تجدد",6],[1219,"عقبك حزينة الروح آه يا ابني يا مذبوح",19],[1218,"كنت لي سدا منيعا يا عليا يا علي",31],[1217,"الأمة يا نور النبوة وآلها",10],[1216,"يالمهدي وعدك وين صار الضلع ضلعين",21],[1215,"لا أخشى يوم حسابي وولاء السبط كتابي",25],[1214,"هذا نص للمختار بوصيته للكرار",30],[1213,"للطف رجعنا وجبتي الأهل بس طفلة ظلت",16],[1212,"تحيرني وتذكرني يا جابر لا تناشدني",21],[1211,"زينب تشرح هضمها تنحب وتنادي أمها",42],[1210,"حرم عندي وحق جدي سواد الليل امهلوني",9],[1209,"ما ننسى رقية وهضم لوعتها",8],[1208,"إلهي ان كان ما أزورن لبو اليمة إخذ روحي",26,"(قراءة1)"],[1207,"بالفاجعة العالم نعى ماتت رقية بالغرب",13,"استديو «رقيه في خراب الشام»"],[1206,"وين أبوي حسين وينه حرقوا خيمنا علينا",4,"استديو «رقيه في خراب الشام»"],[1205,"عيوني وعيونك يا ابن حامي الحمى",9,"استديو «وازينباه»"],[1204,"بأبي أنت وأمي يا حسين",12],[1203,"يا طير خبر النبي عما جرى",9],[1202,"يا حبيبي يا حسين نور عيني يا حسين",18,"(قراءة1)"],[1201,"ثلاثاً نحن نهواها وفي الأعماق عشناها",24],[1200,"لبيك داعي الحق لبيك قولاً في صدق",30],[1199,"احنا أنصار العقيدة وللمجد نضمن رصيده",30],[1198,"يا حبيبي يا حسين نور عيني يا حسين",15,"(قراءة2)"],[1197,"غير حسين ما عدنا وسيلة",18],[1196,"ضمني في هذا الضريح علّي يا جدي استريح",30],[1195,"لوين يوصل بدي رحت للغاضرية",15],[1194,"راحوا هلي وضليت اصفج بدي",25],[1193,"يا ابني يا ابني غبت عني يا حسين",19],[1192,"متبرعة متبرعة بدم البنين الأربعة",31],[1191,"يا مسلم جرد البتار يومك صار يومك صار",12],[1190,"كل مسلم بهاليوم مثلك صبح مظلوم",23],[1189,"راد بدموع العين يغسل دما الكفين",10],[1188,"قسماً بالشفع وبالوتر والفجر وليال عشر",34],[1187,"عالمشرعة العباس صاب السهم عينه",19],[1186,"بالحسرة علقوا شمعتك بالدمعة عجنوا حنتك",15],[1185,"لو شمع لو دمع يا ابني جاسم",30],[1184,"يا حبيبي يا حسين نور عيني يا حسين (أحرم الحجاج)",21,"(قراءة3)"],[1183,"يا حسين ابنك حزوا نحره لو جدك طايح عالغبرة",39],[1182,"والله لست بطرا وما خرجت أشرا",20],[1181,"مهمومة فاقدة طفلاً رضيعا",33],[1180,"يا حبيبي يا حسين نور عيني يا حسين",19,"استديو"],[1179,"واحسيناه واحسيناه واحسيناً واحسيناه",10,"استديو"],[1178,"راسك يا مظلوم هالليلة يمك",27],[1177,"تركت الخلق طراً في هواك",13],[1176,"أنت رمز التضحيات يا حسين/حب الحسين زادي",27],[1175,"يا حسينا أنت شرعت الفداء حينما عبدت درباً بالدماء",30],[1174,"ودعتك يا حسين بويه وظلت تجري العين بويه",22],[1173,"يا حامي الجار بيك إشصار للزهرا ما تحميها",7],[1172,"مظلومة أم البنين",8],[1171,"خيّرتك نفسي فإختاري ما بين الجنة والنار",28],[1170,"هاج وجدي وإشتياقي يا حسين",26],[1169,"أميري حسين ونعم الأمير سرور فؤاد البشير النذير",28],[1168,"يا عباس ترجينه بالماي تعود لينه",28],[1167,"هو ابن عم الحسين تبكي له كل عين",19],[1166,"بالك تصدق حكيها يشهد العالم عليها",34],[1165,"زلزل الأكبر ميدان الطفوف في تلك الألوف",24],[1164,"يالمعتني للحرب وشلون أصبر القلب",31],[1163,"في الوجود كل أرض كربلاء",24],[1162,"يا ابن أمي عالتربان عفتك رميّة",19,"(قراءة 1 - 3 لطمات)"],[1161,"هكذا قتل الحسين في قلوب المؤمنين أوقد نارا",12],[1160,"في وجه الأشرار صرخة الأنصار يا حسين",23],[1159,"يا ابا الفضل انت الأصل راية محمد رايتك",25],[1158,"وين النهر يا ناس دلّونه عالعباس",17],[1157,"طلع شباب من الخيم قومي يا زينب هلهلي",16],[1156,"تعرف صفاته من تضحياته جاسم بدال العرس",8],[1155,"يالأكبر زماني بيك صوبني وغربني عقب عيناك",8],[1154,"سهم الهضم راميني ولدي انفقد من عيني",15],[1153,"بجمر الحزن شاط القلب للكاظمية",8],[1152,"يا جوهر كنز الأسرار يا مشعل درب الثوار",30],[1151,"من سقط منك علمنا ومن طحت عالمشرعة",15,"استديو"],[1150,"جداه يا سيد الملا اليوم عدنا من كربلا",12,"استديو «وازينباه»"],[1149,"زينب بكل همها تودع قبر أمها",25],[1148,"ورحت لأم البنين أنشدها عن أهلي",15],[1147,"قلبي مألوم ظهري انكسر يا ابا الفضل",12],[1146,"يا عظيم الجاه يا رسول الله عذراً عن الأطفال والنساء",7],[1145,"من مصدر أحكام الوعيد نشرح مضامين",19],[1144,"قالوها أصحاب المثل يا زارع الطيب لا تصدق تخيب",24],[1143,"من يحرس خيمنا لو رحتوا من يمنا",11,"استديو"],[1142,"وصيتك وصيتك بالمظلوم وصيتك",14],[1141,"اشجايب هدية اليوم .. جدك محمد",23],[1140,"يا ابني علي بنار العطش رديت إلي",15],[1139,"يا سماوات ويا أرض إشهدي لم تزل نار الأسى",25],[1138,"يا حسيناً يا حسيناً يا حسين",18],[1137,"حسين دمه بآفاق السماء حسين أبكى عيون الأنبياء",29],[1136,"يا دنيا مهلاً ودعيني أجري عبراتي لبنيني",11],[1135,"بجاه النبي وفاطمة وعلي اتمنى ترجع يا حسين إلي",26],[1134,"يا عبد الله ترى والي أشوفن هالمهد خالي",12],[1133,"بجمرة ألمنا نودع حرمنا عندك أمانة العائلة يا كربلا",36],[1132,"دماء كيف ننساها أسيلت من بني طه",4,"استديو"],[1131,"أنصارك أنصارك إسمع صرخة أنصارك",17],[1130,"إسمع يا ظالم أنت وعبيدك لا ما نسالم",23],[1129,"إجانا ضيوف يا ريت تشوف",15,"استديو"],[1128,"أنا يا ناس العقيلة بت علي حامي الحمية",32],[1127,"الدهر آه الدهر باليسر مشّاني",26],[1126,"قم ناشد الإسلام عن مصابه",12,"استديو"],[1125,"موقف مصابك يا علي بالعرش مرسوم",15,"استديو"],[1124,"قلبي عاشق كربلا شلون أفارق كربلا",14],[1123,"أبا حسن فداك العالم الأكبر",5],[1122,"العالم ينفني بأسره إذا ما كانت الزهراء",14],[1121,"لو قاسينا كل بلاء غايتنا حب الزهراء",30],[1120,"حيدر متميّز تعينه متعيّن بالنص والينا",15],[1119,"قد أقسم ربك بالعصر إنّ الإنسان لفي خسر",27],[1118,"قال علي في المحراب سمعوه كل الأصحاب",14,"استديو"],[1117,"يأيها المخضوب بالدماء",11,"استديو"],[1116,"يا حبيبي يا حسين نور عيني يا حسين",19,"مع باسم الكربلائي"],[1115,"على من ينحب المظلوم ودمع عيونه يتجارى",13,"مع باسم الكربلائي"],[1114,"إحنا غير حسين ما عدنا وسيلة",34,"مع باسم الكربلائي"],[1113,"إجن واتجمعن كل الحرم يمك",30,"مع باسم الكربلائي"],[1112,"إلك نزحف يا ابو السجاد لو نبكي على أصحابك",7,"مع باسم الكربلائي"],[1111,"أيها الناس اسمعوني وانسبوني جدي محمد",44,"مع باسم الكربلائي"],[1110,"يالغايب نسيت الثار لو يومك بعد أمره",16,"مع باسم الكربلائي"],[1109,"يا حسين نبايع بالدم وبالأرواح",6,"مع باسم الكربلائي"],[1108,"قبرك جمعنا وللطف رجعنا",17,"استديو ، مع باسم الكربلائي"],[1107,"عالمشرعة العباس صاب السهم عينه",12,"استديو ، مع باسم الكربلائي"],[1106,"جيتك يا عباس وجبت هالحرم وياي",9,"استديو ، مع باسم الكربلائي"],[1105,"ريض يا حادي بالضعن وخليني اعاتب",8,"استديو ، مع باسم الكربلائي"],[1104,"عباس يا درة علي المكنونة",5,"استديو ، مع باسم الكربلائي"],[1103,"ما أنا اختك يا عباس ناديتك يا عباس",7,"استديو ، مع باسم الكربلائي"],[1102,"اللي يعرف مصابي - الإمام السجّاد ع",15,"استديو ، مع باسم الكربلائي"],[1101,"يا زماني هذا حالي - الإمام الباقر ع",13,"استديو ، مع باسم الكربلائي"],[1100,"بمصاب الصادق - الإمام الصادق ع",11,"استديو ، مع باسم الكربلائي"],[1099,"اسكبوا دمع العيون - الإمام الكاظم ع",15,"استديو ، مع باسم الكربلائي"],[1098,"لكل قلبٍ سيدي - الإمام الرضا ع",12,"استديو ، مع باسم الكربلائي"],[1097,"يا مناراً للعباد - الإمام الجواد ع",15,"استديو ، مع باسم الكربلائي"],[1096,"يا هادي الأنام - الإمام الهادي ع",14,"استديو ، مع باسم الكربلائي"],[1095,"أمامنا الحادي عشر-الإمام العسكري ع",9,"استديو ، مع باسم الكربلائي"],[1094,"يا ابن أمي انقطع قلبي",10,"استديو ، مع باسم الكربلائي"],[1093,"يمه ذكريني من تمر زفة شباب",6,"استديو ، مع باسم الكربلائي"],[1092,"يا بحراً يتفجّر أنت علي الأكبر",14,"استديو ، مع باسم الكربلائي"],[1091,"قالوا لي عبد الله انفقد ظليت اعاين",14,"استديو ، مع باسم الكربلائي"],[1090,"أنا زينب يالتودعوني",16,"استديو ، مع باسم الكربلائي"],[1089,"مظلومة مظلومة والزهراء مظلومة",17,"مع باسم الكربلائي"],[1088,"دفعوا باب الدار بوي وبصدري البسمار",22,"مع باسم الكربلائي"]]},{"id":"nizar","n":"نزار القطري","items":[[5781,"الله أكبر بضلوعي ناري يا ساعة أظهر طال إنتظاري",9],[4631,"يا أم البنين الحرة حلي مشكلتنا دخيلك فاطمة الحرة",8,"استديو «سفرة أم البنين»"],[4630,"هاي الدموع تنادي يا باب الحوائج يا أم البنين",8,"استديو «سفرة أم البنين»"],[4629,"هنا يا أم البنين هنا أعزيك وتعزيني",10,"استديو «سفرة أم البنين»"],[4628,"حسينم يا حسين تارمون اومد وزهراء اعزا دار حسين",4,"استديو «سفرة أم البنين» فارسي"],[4627,"شد بي بسر أم البنين خونين جكر أم البنين",4,"استديو «سفرة أم البنين» فارسي"],[4626,"تبقى على الغبرة يا مدلل الزهرة",6,"استديو «سفرة أم البنين»"],[4625,"ام البنين الأربعة يسموني وخامسهم المظلوم نور عيوني",7,"استديو «سفرة أم البنين»"],[4624,"خذ روحي يا روح الأمين فداك نفسي والبنين يا حسين",9,"استديو «سفرة أم البنين»"],[4623,"يالحادي الخذت مني شبابي ريض بالظعن واسمع عتابي",7,"استديو «سفرة أم البنين»"],[4622,"يشيال رايتنا يعنوان عزتنا",3,"استديو «يالغالي»"],[4621,"ايها الناس شمارو بحق خون حسين",6,"استديو «يالغالي» فارسي"],[4620,"يالغالي جاوبني كافي تعذبني حاكيني اترجاك",13,"استديو «يالغالي»"],[4619,"يا حسين معاهدينك ما نموت إلا على دينك",9,"استديو «عهدا يا سيدي»"],[4618,"بالروح بالروح نحي لك عزانا بالروح محفوظة الأمانة يا حسين",8,"استديو «عهدا يا سيدي»"],[4617,"يا حلم عالجفون يل عايش بناظري",8,"استديو «عهدا يا سيدي»"],[4616,"إنا فتحنا لك فتحاً مبينا يا رب عجل لنا النصر المبين",7,"استديو «عهدا يا سيدي»"],[4615,"يا اصل حي على خير العمل يا مهدي يا مهدينا",8,"استديو «عهدا يا سيدي»"],[4614,"يمجهز أخوي حسين خبرني عن أحواله ياهو الفصل اكفانه",8,"استديو «عهدا يا سيدي»"],[4613,"قال رسول الله نور عيني حسين مني انا من حسيني",7,"استديو «عهدا يا سيدي»"],[4612,"والشام انقضى كل العمر بالحزن والشام (نعي) + جرحين ما ظن تلتام",10,"استديو"],[4611,"ولي جود انا زينب يا قلبي انحب (نعي) + دلوني زينب واريد المشرعة",8,"استديو"],[4610,"ال مو دور از وطن يا ليت قومي يعلمون انا مظلوم حسين",7,"(قراءة2)"],[4609,"بضعة داحي الباب شافت كم مصاب",11,"استديو"],[4608,"واحسيناً واحسيناً واحسين + نعي",10,"عربي وفارسي"],[4607,"يا علي ابن الحسين يا علي انت نور الفرقدين",11,"عربي وفارسي"],[4606,"ندب الكون حزين يا إمامي يا حسين",9,"استديو"],[4605,"مع الأسى في لوعتي انحبُ والكون يبكيك دماً زينبُ",8,"استديو"],[4604,"جابر للعزاء جاء في كربلاء قال في الأربعين يا حبيبي حسين",9,"استديو"],[4603,"قبرك وين يا خوية حسين نظر عيني",7,"استديو"],[4602,"السلام على ذي الشيبة الخضيبة يا أبا عبد الله",8,"استديو"],[4601,"تحيرني تذكرني يا جابر لا تناشدني",6,"استديو"],[4600,"أي شيعة مكر قتل شاه كربُ بلا شد",8,"استديو / فارسي"],[4599,"يا عيني بالدمع جودي حبيبي اللي راح",12],[4598,"ال مو دور از وطن يا ليت قومي يعلمون انا مظلوم حسين",7],[4597,"شبل أمير المؤمنين صاح جيت أنصر الدين كربلاء يا كربلاء",6],[4596,"يا مهدي يا مهدي خذ إذن من الرحمن",6],[4595,"بكتك املاك السماء يا حسين حزناً عليك بالدماء يا حسين",8],[4594,"خوي اموادعك يا حسين يصعب عليّ",13],[4593,"مهلا مهلا يا ابن الزهراء يا ابن الزهراء مهلا مهلا",16],[4592,"انت الأكبر الغالي انت ثمر دلالي",8],[4591,"يا أيها الأكبر تسقى من الكوثر الله اكبر",14],[4590,"يا شبيه المصطفى كنت رمزاً للوفاء",18],[4589,"يا حي شباب الغانمة ويلي وا ويلاه",13],[4588,"قاسم قد زف بين الشهداء في طفوف كربلاء",17],[4587,"عجنوا يا جاسم حنتك بالدم الأحمر الله اكبر",4],[4586,"عرسك يا جاسم مرمر أحولي يا ثمر دلالي",8],[4585,"يا وليدي جاسم نايم على حر الثرى بين الهواشم",19],[4584,"وين الوعد يا كافلي والدمعة تصرخ يا علي يا أبو فاضل",20],[4583,"يا أبا الفضل إنت الشهم وطبعك النشمي وينك يا شيال العلم",24],[4582,"قوم عباس الخيم حرقوها والفواطم لليسر ودوها",10],[4581,"يا ابن خير الأوصياء نحن لبينا النداء الله اكبر على كل من تجبر",22],[4580,"بالروح بالروح نحيي لك عزانا بالروح محفوظة الأمانة يا حسين",21],[4579,"ما بين عدوانه مسلم وحيد وقلت اعوانه",13],[4578,"يا أصل حي على خير العمل يا مهدي يا مهدينا",9],[4577,"أنا أم البنين الفاقدة أربع شباب فدوى لتراب الحسين",20],[4576,"قال رسول الله نور عيني حسين مني انا من حسيني",15],[4575,"مو هو لاجل الثواب بكيت وجرى (نعي) + فدوى لك رقبتي يا حسين",20],[4574,"نجري من الجفن عبرة جينا نواسي الزهرا دموع ونوح على المذبوح",12],[4573,"كربلاء يا كربلاء كربلاء رمز الفداء",12],[4572,"تبقى على الغبرة يا مدلل الزهرة + الله حسين وينه",16],[4571,"ليتني يا سيدي ليتني كنت المصاب",12],[4570,"جبريل نادى في السماء طاح سبط المصطفى",7],[4569,"سلامٌ يا حسين سلام الأنبياء سلامٌ يا قتيلاً بالعراء",16],[4568,"الشمس تبكي وبكى ضحاها إذا السماء أنفطرت",11],[4567,"امشي وياكم ما بيه اتحمل فرقاكم لا تودعوني لا تخلوني",13],[4566,"السلام على ذي الشيبة الخضيبة يا أبا عبد الله",18],[4565,"نام وتهنى يا طير الجنة وتروى من ماي النظر",8,"استديو «أبا الأحرار»"],[4564,"يالغالي يا علي الأكبر خابت حيف أمالي",9,"استديو «أبا الأحرار»"],[4563,"قد علا مني نحيب أبكي بالطف غريب",6,"استديو «أبا الأحرار»"],[4562,"خيمنا موجّره وعنك مشينا خوي وفرقتك تصعب علينا",7,"استديو «أبا الأحرار»"],[4561,"ناله كون أي دلب أعزاي علي كريه كون أي ديد براي علي",3,"استديو «ويبقى علي» فارسي"],[4560,"ايها الباكون لا اهل العزا والحاضرون انا مظلوم حسين",7,"استديو «رمال الطفوف» عربي وفارسي"],[4559,"شفت النجم يتنثر والكون وضعه تغير",8,"استديو «رمال الطفوف»"],[4558,"يا كوكباً في حسنه زفوه نحو عدنه",8,"استديو «رمال الطفوف»"],[4557,"انت الحديت بناقتي وللطف جبتني يلفارقتني عِد مَن عفتني",9,"استديو «رمال الطفوف»"],[4556,"يا رمال الطفوف قصي علينا من جهاد الحسين درساً إلينا",5,"استديو «رمال الطفوف»"],[4555,"عاهدنة يا ابو اليمة نظل شيعة موالين",13],[4554,"ها انا قد جئت اسعى املأ الوديان دمعا صرختي في الأربعين",17],[4553,"حسين يا مظلوم ما تدري بينا الليلة جينا حسين يا مظلوم",14],[4552,"كنت احسب أحضر زفتك (نعي) + عرسك يا جاسم مرمر أحوالي",7,"استديو «جرح قلبي»"],[4551,"Bare in maind",4,"استديو «جرح قلبي» انكليزي"],[4550,"محمل مبن بر أشتبان",10,"استديو «جرح قلبي» فارسي"],[4549,"مولاي صاحب الزمان أين الأمان أين الأمان",5,"استديو «إنت الشهم»"],[4548,"نجري من الجفن عبرة جينا نواسي الزهرا دموع ونوح على المذبوح",8,"استديو «إنت الشهم»"],[4547,"يا ابن خير الأوصياء نحن لبينا النداء الله اكبر على كل من تجبر",8,"استديو «إنت الشهم»"],[4546,"نفشدته بر تنه كلها بربر شهيدان زندن",9,"استديو «إنت الشهم» فارسي"],[4545,"عنك يا مظلوم خذوني ميسرة",4,"استديو «إنت الشهم»"],[4544,"كربلاء يا كربلاء كربلاء رمز الفداء",8,"استديو «إنت الشهم»"],[4543,"ها يالنازلين هناك قبر حسين دلوني",8,"استديو «إنت الشهم»"],[4542,"زياراتي زياراتي من بعيد",6,"استديو «إنت الشهم»"],[4541,"يا أبا الفضل إنت الشهم طبعك النشمي",10,"استديو «إنت الشهم»"],[3907,"أنا أم البنين الفاقدة أربع شباب",8,"استديو «يالغالي»"],[3906,"شيعي أنا و الحزن شعاري والتضحية والفدا قراري",9,"استديو «يالغالي»"],[3905,"حيدر حيدر حيدر حيدر يا حيدر",11,"استديو"],[3904,"حسين يا ابن الزكية",8,"استديو «يالغالي»"],[3903,"يا رب أبكي على من قتلوه وهو ضامي",10,"استديو «يالغالي» عربي وفارسي"],[3902,"غصباً عليّ وأدري ما ينفعك عذري",13,"استديو"],[3901,"أنا العباس أنا العباس قطيع الكف دامي الراس",8,"استديو"],[3900,"يا أبا الفضل الأمين كنت لي نعم المعين",4,"استديو"],[3899,"هالله هالله حسين وينه بالسيوف مقطعينه",5,"استديو"],[3898,"يا جرح قلبي الكبير فكري لمصابك يحير",9,"استديو «جرح قلبي»"],[3897,"الله أكبر جبتني كربلا خوي يا حسين تشوف العايلة",10,"استديو «جرح قلبي»"],[3896,"زينب لخوها هلهلت من شافته بحد الخيم",6,"استديو «جرح قلبي»"],[3895,"إجيت أتعثر بهمي ويم جسمك لقيت أمي",9,"استديو «جرح قلبي»"],[3894,"مشايه ولطف كربلا جينا نزور مولانا",5,"استديو «جرح قلبي»"],[1515,"السلام على الحسين وعلي ابن الحسين",11,"استديو"],[1514,"هتاف الوحي دوّى مطلع الفجر ترى ماذا جرى",8,"استديو «ويبقى علي»"],[1513,"بدموعي يا موالين صاح جبريل الأمين",6,"استديو «ويبقى علي»"],[1512,"إرتفع صوت الهضيمة يا علي زينب يتيمه",9,"استديو «ويبقى علي»"],[1511,"زينب تنادي شلون ليلة تمر علينا",7,"استديو «ويبقى علي»"],[1510,"قلبي يا المفجع نادى بإشتياق يا علي",6,"استديو «ويبقى علي»"],[1509,"صوت حزن ملأ الكون دويّا صوت جبرائيل",2,"استديو «ويبقى علي»"],[1508,"يا ابو فاضل تعنيتك دخيل وقاصد لبيتك",11,"استديو"],[1507,"لاله لاله يا وليدي نايم",10,"استديو"],[1506,"وين الكفين يا سردال الحرب وين الكفين",7,"استديو"],[1505,"يأيها الأكبر تسقى من الكوثر",15,"(قراءة1)"],[1504,"وليدي يا عبد الله شلون سابح بدمك",8,"استديو"],[1503,"يا عيني بالدمع جودي حبيبي وراح من إيدي",13,"استديو «أبا الأحرار»"],[1502,"يا عيني بالدمع جودي حبيبي وراح من إيدي",18,"مشترك (قراءة1)"],[1501,"ضمني عندك يا جداه في هذا الضريح",7],[1500,"خضبوا في الصلاة أعظم الكائنات",11],[1499,"جاسم ينادي عمته",4],[1498,"قوم جيب الماي خوي لليتامى",14],[1497,"شيعتي يوم العزاء إقصدوني لكربلاء",9],[1496,"الحزن في القلب من لوعة الخطب",12],[1495,"واشهيداه وا حسين ابن علي",19],[1494,"دموع ونوح على المذبوح جينا نواسي الزهراء",10],[1493,"خيمنا مهدمة وعنك مشينا",12],[1492,"يا ابن الأئمة طالت الغيبة يا صاحب الهيبة",8],[1491,"آه يا خامس أصحاب الكساء أنت عنوان الإباء",15],[1490,"أقتلوني أقتلوني ذا نداء من علي الأكبر",19],[1489,"آه من طف كربلاء",10],[1488,"تبكي وتنادي فاطمة وينك يا حماي الحمى",7],[1487,"يا مهدي يا مهدي خذ إذن من الرحمان",9,"(قراءة1)"],[1486,"ياللي رحت للمشرعة عَوّد علينا",6],[1485,"يا شمعة الشبان قوم إحمي الحمية",9],[1484,"نار تلهب في كبدي قطعوا نحرك يا ولدي",13],[1483,"عرسك يا جاسم",4],[1482,"يا شيخ الأنصار تهيأ للحرب",8],[1481,"تبقى على الغبرة يا مدلل الزهرة",8]]},{"id":"akraf","n":"حسين الأكرف","items":[[3975,"ما نسيتك يا علي يا حياتي وكل هلي",30],[3974,"جمرة بين ضلوعي دفنت عند البقيع إنها من كل شيعي",28],[3973,"خيم الليل على قلب اليتامى البائسات",9],[3972,"هذه الليلة تصرخ الدنيا واحسينا واذبيحا",61],[3971,"أسود جلبابها + هبينا يا طف",12],[3970,"دم عاشوراء فيكِ يا حوراء",30],[3969,"إنا لك سلمنا يا ثار الله من بيت الله ماض لله في عين الله",56,"« وداع مكة »"],[3968,"لوين قاصد يا عضيدي بهالضعينة غصبنا عليا ارجع بلياك المدينة",17,"« وداع مكة »"],[3967,"حب علي",5,"شعر"],[3966,"فدوة لك روحي يا غالي , فدوة لك مالي وعيالي",16],[3965,"لمن ترى الحب سوى الله",18],[3964,"عليك مني يا اخي السلام",7],[3963,"الحسين الحسين منقظ العالم , وغدا يبدو لنا سداً منيعا",19],[3962,"ليتني كنت فداهُ ... بأبي العافر خده",33],[3961,"يا قدوة الثائرين يا ايها العسكري",18],[3960,"برض النجف اويلي من دفنوه حيدر",2,"نعي"],[3959,"ايها الراكب المجد رويدك",7],[3958,"مآسينا",2,"نعي , استديو « مآسينا »"],[3957,"يَمتَ يالغايب طال الانتظار",6,"استديو « مآسينا »"],[3956,"يا باكياً",7,"استديو « مآسينا »"],[3955,"بنت من زوج من ام من الأ اخبروني",7,"استديو « مآسينا »"],[3954,"لا والي بني ظليت يا بوي , ولا ام عندي بهل البيت يا بوي",7,"استديو « مآسينا »"],[3953,"يحسين حاكينا ينور العين",7,"استديو « مآسينا »"],[3952,"انا المدينة والدمع جاري بعدك حزينة ليلي ونهاري",6,"استديو « مآسينا »"],[3951,"تناديك احبابه , وين عنها مسافر وين",7,"استديو « مآسينا »"],[3950,"حيرتني يا حيرةً في روح العاشقين ضيعتني في حيرتي يا زين العابدين",9,"استديو « مآسينا »"],[3949,"حسين أي جرح من جراحاتك اعظم ومن اين لمحزون بها ان يتكلم",6,"استديو « أي جرح »"],[3948,"مو انت اللي كنت للبشر سقاي , مايك بالثرى يا حيف هماي",6,"استديو « أي جرح »"],[3947,"عذريني عذريني قطعوا العدا كفيني",6,"احمد الاكرف،استديو «أي جرح»"],[3946,"يبني ضلعيني , يضي عيني , إلك ضلعين",8,"استديو « أي جرح »"],[3945,"تلا جبينك الأعظم قرآنه بالدم جرحاً ملهم",8,"استديو « أي جرح »"],[3944,"داريها داريها حيرانه داريها يا راس ابوها",8,"استديو « أي جرح »"],[3943,"حسين قلبك المدينة الامينة فمن اباحها وروع المدينة",7,"استديو « أي جرح »"],[3942,"صلاة الليل ذكريني من الدمعات غسليني صلاة الليل",9,"استديو « أي جرح »"],[3941,"بأبي الظامي على نهر الفرات",6,"استديو « أي جرح »"],[3940,"كل الفخر",2,"نعي , استديو « فداك »"],[3939,"انت يا سفينة النجاة خذ بنا لشاطئ الحياة",9,"استديو « فداك »"],[3938,"احن منك بشر ما مر مثل يومك ما يتكرر",11,"استديو « فداك »"],[3937,"يا مفجعي ناشدتك الله أرخ معي في يومك الآه",9,"استديو « فداك »"],[3936,"يا شيعتي نصبوا العزا ونوحوا عليّ",2,"نعي ، استديو « فداك »"],[3935,"عيني من انصارك ثارك تحمله والمدمع نارك تهمله",11,"استديو « فداك »"],[3934,"هلي الدمع يا عين صبح ومسية بانت ليالي حسين بأعظم رزية",10,"استديو « فداك »"],[3933,"ابدّي منين حرت يا حسين",8,"استديو « فداك »"],[3932,"لا تعاتبنا يل توادعنا ترى عتابك حركنا من مصارعنا يا حسين",10,"استديو « وقفة ألم »"],[3931,"آه يبني يل يومه ذوبني محتاره جاوبني آه يبني",7,"استديو « وقفة ألم »"],[3930,"ياعبد الله جاوبني يل حاله عذبني يا بدري الي راح",8,"استديو « وقفة ألم »"],[3929,"صلت على جسم الحسين سيوفهم فغدا لساجدة الضبى محرابا",7,"استديو « وقفة ألم »"],[3928,"يل طفيت بشفته احلى ابتسامة علمتنا وقفته معنى الكرامة",11,"استديو « وقفة ألم »"],[3927,"عليك عولت يا أملي وكنت لي غاية فكيف عجلت في مقتلي يا علي",9,"استديو « وقفة ألم »"],[3926,"اللوا والامانة وين والكفين ضاعت أمالي خوي",11,"استديو « وقفة ألم »"],[3925,"آ يا الصادق",5],[3924,"علويون مع الزمان آهو يا حيدر",39],[3923,"قد رسمنا الدرب من دم علي واخذنا الفداء منك يا مقتدى",83],[3922,"من جراحات الهدى السائلة قد حملنا الثار في القافلة يا علي يا علي",28],[3921,"قلبنا يكتوي بالنار لأذا بضعت المختار",45],[3920,"يا صاحب القبة البيضاء في النجف من زار قبرك واستشفى لديك شفي",5,"استديو « اولياء »"],[3919,"صبرك لله يمطول صبرنا يا بو المنتظر ياما انتظرنا",9,"استديو « اولياء »"],[3918,"على رغم العادي زوار .. وفي خط الهادي احرار",12,"استديو « اولياء »"],[3917,"انا وقلبي والف دمعه ليفينا لبن الرضا نودعه",9,"استديو « اولياء »"],[3916,"يا مسجون وغايب عن كل الحبايب بعدك للمصايب ظلينا",9,"استديو « اولياء »"],[3915,"ليتني كنت على قبرك ظلاً ليتني انحني والدمع في محراب عيني ينحني",10,"استديو « اولياء »"],[3914,"ازور الباقر بقيعه الطاهر يم قبره خلوني انثر إله عيوني",12,"استديو « اولياء »"],[3913,"صبت علي مصائب لو انها صبت على الايام صرنا لياليا",9,"استديو « اولياء »"],[3912,"دماء الشهيد : وسيبقى دمهم يجري",30,"« دماء الشهيد »"]]},{"id":"walid","n":"وليد المزيدي","items":[[5656,"يا زينب عن نهجك والله شبرا لا نحيد",17],[5655,"سوف ابقى حيدريا حيدري",7],[5654,"طاح شيال العلم طاح حماي الحرم",5],[5653,"يا خير المرسلين يا ضياء الفرقدين",11],[5652,"ما انتظار الدمع ان لا يستهل",14],[5651,"يا ابن بنت المصطفى يا بنت حيدر",8],[5650,"اجرنا من لظى النيران يا رحمن يا راحم",5],[5649,"حسيناه كربلاء إن تنكروني أنا نجل الحسن حسيناه كربلاء",6],[5648,"طلائع الولاء تضج بالبكاء تندب نجل المصطفى",10],[5647,"عبرات السنين لا لن تستكين",9],[5646,"يا عباس جيب الماء لسكينة",13],[5645,"قال احمد دمهم في كل مكان دماء تثور على مر العصور",13],[5644,"اشلون بي لو قرب مني الاجل",6],[5643,"لقاء الإمام الحجه (نعي) + يا امام العصر قل لي اي هم فيك يغلي",21],[5642,"ايام عزاء يا محمد موسم بكاء يا محمد",3],[5641,"عندما برز وهب للقتال (نعي) + (ارخصت الدمع الغالي)",11],[5640,"السلام على مكسورة الضلوع",6],[5639,"الإمام زين العابدين يبكي ويمزج الطعام بدموعه (نعي)",3],[5638,"طأطِئو الرؤوس إن راس حسين رفعوه على القنا الخطار (نعي)",3],[5637,"ينقل ان طفلة للإمام الحسين رأته في عالم الرؤيا (نعي)",6],[5636,"زينب يا علي تنادي راح كفيلي وعمادي",6],[5635,"انا زينب بنت علي واخت الشهيد",5],[5634,"يمة لا تبكين علي إني شهيدٌ شهيد",9],[5633,"يمة ذكريني من تمر زفة شباب",11],[5632,"حسين حسين نصرخ للأبد",2],[5631,"نعي+يا زينب اعذريني يا زينب سامحيني",29],[5630,"ياوريث الانبياء ياحسين يا إمام الشهداء",5],[5629,"ياشيعة الحسين قد هلّ المحرم جودي علية دمعك",14],[5628,"ياشباب الطف يا رمز الاباء جددوها كربلاء",6],[5627,"يارسول الله هلا زرت ارض الرافدين",3],[5626,"يا رسول الله سيد الامم",2],[5625,"ابا صالح شبابٌ جاؤو للحج",4],[5624,"يا لهيباً يشعل الثورة + يالله تنفتح كربلاء + من زيارة الإمام الحسين",8],[5623,"ياحسين تبكيك دموعي ياحسين نارك بضلوعي",12],[5622,"يا ابنة الزهراء قومي واحضري يوم الوداع",14],[5621,"صحت ياحسين دموع العين على الخدين تواسيني",8],[5620,"يحسين بضمايرنا صحنا بيك آمنا",16],[5619,"يا علي يا علي يا علي زينب احتارت هالشهر",7],[5618,"يابن ابي قم يا عباس",14],[5617,"وامامي وا حسين",5],[5616,"افعالكم يا ظالمين مسجلة",4],[5615,"ذكرى الطف تبقى فينا حبلا للايمان متينا",17],[5614,"تركت الخلق طراً في هواك",13],[5613,"سبحان من توحد بالعز والبقاء",4],[5612,"شعلة الحق ستبقى للقيامة يا محمد يا صراط الإستقامة",18],[5611,"جئنا شهر العزاء شهر حزن وبكاء",17],[5610,"سل بعاشوراء ما حل بوادي كربلاء",11],[5609,"لهفي على السجاد اذ يدفنو الاجساد",29],[5608,"رنين السيوف يدوي يدوي بسمعي",10],[5607,"قاسماه تتهادى دمعة من عيون الأم تبكيك دما",11],[5606,"اختاه هذي وصايا اسمعيها طبقيها",9],[5605,"واختفى النجم وعاد الليل يقتاد سكونه",7],[5604,"لنبكي يا علي بلوعة ودمع على رزء الحسين",10],[5603,"ايها الناعي اجبني ما جرى في كربلاء",16],[5602,"عهدا سيدي عهدا سيدي نجدد الذكرى 3",17],[5601,"من كربلاء سار بالقلب مع الحافلة",6],[5600,"من قال الممات يفني الذات",5],[5599,"في المدينة حسين اصدر بيان",17],[5598,"زينب لولاكي ماعرفنا معنى الصمود",12],[5597,"عبراتي سرمدية لكي انت يا ابية",10],[5596,"كل دم في الدنيا يجف الا كربلاء",11],[5595,"كوفة الغدر كفى مسلم اين اختفى",13],[5594,"كربلا لا زلتي كرباً وبلاء",7],[5593,"جروح الإمام نزفها هدار",5],[5592,"اذا رمت النجاة فزر حسيناه",6],[5591,"هدمت اركان للهدى صاح جبريل مرددا وا حيدر",14],[5590,"قد هلّ هلال محرم فالبس ثوب الأحزان",22],[5589,"يا قمر هاشم هاي الفواطم",18],[5588,"هلّ المحرم فاندبي ياشيعة الزهراء",9],[5587,"هدمو الاضرحة المثلى لدى الزوار",7],[5586,"فجر الاحزان ياقلب ونادي بالاسى",4],[5585,"فيض محرم ينطق بالدم واحسناه وا شهيدا",14],[5584,"اوليدي يا عبد الله اشلون سابح ابدمك",17],[5583,"الامة يا علي بعد عينك في غمة",4],[5582,"دم تفجر للاسلام يثار بنداء الله اكبر",12],[5581,"احنا يابوعلي نحمل رايتك",6],[5580,"بالخلد قد طابو بالقلب احبابُ",4],[5579,"بالطف ينادي من الاعادي",2],[5578,"هذا الذي تعرفه البطحاء وطأتة",6],[5577,"اتاك المحرم ينعى الابات",13],[5576,"ارضعتني امي حبا للحسين",11],[5575,"انا الحوراء يااماه اليكي اشتكي الالم",21],[5574,"الروح فاضت ألم",10],[5573,"القلب تفطر يا ليلى",7],[5572,"الله اكبر صرخة تقهر",9],[5571,"علي الأكبر (نعي) + (ياابن الاسلام)",16],[5570,"ابو الفضل (نعي) + (اخي الاحزان كما النيران)",29],[5569,"يا راحل عنا افجعتنا اذ كنت نور للدنى",6],[5568,"يا ابا صالح يا ابا صالح مات التصبر بإنتضارك",2],[5567,"سل ابا الفضل بهاتيك الربوع اذ له زينب جائت في اهتضام",17],[5566,"صبت علينا مصائب لو انها صبت على الأيام",8],[5565,"صرختي طول حياتي يا حسين يا قتيل العبرات",7],[5564,"حب الحسين أجنني",12],[5563,"اي عيد نراه بعدك حيدر",22],[5562,"يا حوراء يا حوراء أمك الزهراء توصيك وتبكي",23],[5561,"حوراؤنا تقاسي في ظلمة المأسي",11],[5560,"حار بالقلب سؤال",17],[5559,"ليلة وداع ويه الحبايب يا حسين",7],[5558,"بالطف ينادي من للأعادي",8],[5557,"يا طبيب جمع الطب دواء",9],[5556,"طبق الأفق ظلام اقدم",9],[5555,"عدت يا شهر المحرم جئتنا بالحزن والغم",14],[5554,"عظم الله لكي الاجر بنية بالحسين",24],[5553,"عربد الدهر علينا يا امامي",8],[5552,"يا سائل عن الحسين هو الفداء هو الإباء",14],[5551,"عمتي جئت اشكو حالتي",16],[5550,"علي يا علي علي يا علي",1],[5549,"عهدا سيدي عهدا سيدي نجدد الذكرى 2",12],[5548,"عهدا سيدي عهدا سيدي نجدد الذكرى",5],[5547,"عادت الذكرى تسكب العبرى",11],[5546,"عباس انت الجبتني قوم ردني للوطن",4],[5545,"يا ليتك ترجع والكف لا تقطع اخيه عباس",10],[5544,"علي وينه تنشديني يا زينب لا تذكريني",8],[5543,"هذه طف المنايا فأستعدي للرزايا يا زينب يا زينب",8],[5542,"قتيل الطف في أعماق وجداني",33],[5541,"فاطمة يا حسين انا امك يا شهيد كربلاء",8],[5540,"إلهي بحق السبط المنحور إلهي عجل ظهور المنصور",24],[5539,"تقسم الشيعة أبدا والله ما ننسى الحسين",10],[5538,"كربلاء نأتيك شوقاً وحباً نحيك فكرا ودرباً",15],[5537,"ابا الفضل يا صاحب الوفاء",15],[5536,"يا بشر أخبرني عن حالة المولى 2",9],[5535,"يا بشر أخبرني عن حالة المولى 1",12],[5534,"يا حيدر اتمرمر قلبي لمصابك ونمرد",7],[5533,"دخيلك ترحم ونيني يتيمه لا تخليني كفايه مصاب يا حيدر",10],[5532,"فكر بنتك غدا مذهول (عليما جيت إلي محمول)",8],[5531,"الأكبر بعزمه يأتي كبركان إلى أبيه قائلاً يا تاج عدنان",14],[5530,"محفور بقلبي حبي للحسين يا ثائراً في الله يا أبا عبد الله",29],[5529,"بالقلوب شاهدوها زينب لما رأت امها بالطف 2",27],[5528,"بالقلوب شاهدوها زينب لما رأت امها بالطف 1",24],[5527,"عريس والثوب أحمر بالنزف الله اكبر",16],[5526,"سلم لم سالمك حرب لمن حاربك مولى حسين مولى",6],[5525,"كلنا لك فداء يا ابن خير الأوصياء",5],[5524,"يا صحبة الحسين حق لكم وديّن",24],[5523,"السلام على الخيام والفرات (السلام على القباب النيرات)",24],[5522,"زينبنا العقيلة همومنا ثقيلة",18],[5521,"شوقا إليك يا أبا عبد الله",7],[5520,"باعلامكم زي الأسى والمدمع الساجم 2",10],[5519,"باعلامكم زي الأسى والمدمع الساجم 1",9],[5518,"يا رافع اللواء علمتنا الولاء",27],[5517,"هذه ليلى تنادي انت يا نور فؤادي",17],[5516,"اسمعيني في أنيني إنني اوصيك اختاه افهميني",17],[5515,"يا حسين بضمايرنا صحنا بيك أمنا 2",18],[5514,"يا حسين بضمايرنا صحنا بيك أمنا 1",3],[5513,"بالعناء بالرخاء لذ به أخية صح أيا حسينا",8],[5512,"قلبي كسرته يا غريب الغاضرية 2",6],[5511,"قلبي كسرته يا غريب الغاضرية 1",3],[5510,"ودع قبر جده ورجع والقلب ممرود 2",16],[5509,"ودع قبر جده ورجع والقلب ممرود 1",4],[5508,"يا حسين كلنا نعتني لك كربلاء نزور",12],[5507,"ابث الهم والشكوى آلا يا صاحب الأمر 2",3],[5506,"ابث الهم والشكوى آلا يا صاحب الأمر 1",8],[5505,"اينكم يا من تحرمون العزاء انكم لا تفهمو معنى الولاء",3],[5504,"غسلوني بدم السبط الشهيد",12],[5503,"خويه لاوين لو رحت عني يا خويه القوم يذلوني",15],[5502,"انها قصة منهاج الفلاح (يا حيدر علي)",10],[5501,"لفاطم الحزينة جئت إلى المدينة اين البتول بنت الرسول",28],[5500,"كفانا هم كفانا غم أبا صالح",35],[5499,"عدت من بعدي لك يا جدي اشكو آلامي",24],[5498,"انا ابن مكة ومنى (نعي) + (هذا الذي تعرف البطحاء وطأته)",6],[5497,"يا زينب قومي ودعيني بعد ساعة تفقديني 2",14],[5496,"يا زينب قومي ودعيني بعد ساعة تفقديني 1",2],[5495,"يا كربلاء يا كربلاء متى متى الزيارة",4],[5494,"يم طوعة مسلم صار حاير يدير أفكار 2",6],[5493,"يم طوعة مسلم صار حاير يدير أفكار 1",9],[5492,"من قفا بالضما ذبحوني (واحسيناه واحسناه)",7],[5491,"يا الولي وياك خذني لكربلاء تدري بعدك قلبي ما يتحمله",9],[5490,"حيدريون يا علي كل الكروب في هواك تنجلي",17],[5489,"صارت صوايح للبنات الهاشمية من صاح حيدر ودعوة الزهراء",5],[5488,"نعي+خوي صبري على اللي يجري صبر حسين العقيلة",15],[5487,"يا أيها النازلون في البلاء هذه الديار تسمى كربلاء",10],[5486,"ليس الغريب غريب الشام واليمن",13],[5485,"عد إلينا يا حبيب أنت عنوان القضية",11],[5484,"اشتقنا للزيارة أبا عبد الله",6],[5483,"احنا غير حسين ما عدنا وسيلة",12],[5482,"كفيلي وين يالوالي كفيلي وين قلي يحسين يا ابن امي",11],[5481,"باعلامكم زي الأسى والمدمع الساجم",13],[5480,"اتعلم اتعلم (يا مسلم اتعلم)",6,"استديو «الراية»"],[5479,"من حامل الراية الحسينية يا مسلم تعلم",6,"استديو «الراية»"],[5478,"من هذا الذي نزل إلى ساحة الحرب (يا كف ابو فضل)",8,"استديو «الراية»"],[5477,"بدر السماء مفجوع ودمعه يسيله",6,"استديو «الراية»"],[5476,"شلون اشرب (حديث العباس للماء) + (ما اشرب من مايك)",8,"استديو «الراية»"],[5475,"يا عباس انا الماء (حديث الماء للعباس) + ( يا عباس أغرفني بيدك)",10,"استديو «الراية»"],[5474,"يا إله الورى يا عظيم (مناجاة الجروح)",7,"استديو «نينوى»"],[5473,"يا ربي الثار بحق الأطهار (شكاية الثأر)",9,"استديو «نينوى»"],[5472,"حايره ومن بعد ما سلبوها (غربة لقاء)",9,"استديو «نينوى»"],[5471,"خذني إلى جنب الشريعة فلك اليوم فجيعة (استنهاض)",10,"استديو «نينوى»"],[5470,"الوه على عضيده ودماه مطشره (إنكسار)",9,"استديو «نينوى»"],[5469,"ودعوني ودعوني من قبل تفقدوني (بقايا ليل)",10,"استديو «نينوى»"],[5468,"وصلنا كربلا وزحف جيش البلا",7,"استديو «نينوى»"],[5467,"ضمني يا جدي عزمت عنك اشيل (الرحيل)",10,"استديو «نينوى»"],[5466,"ذات يوم كسفت شمس الشعوب",5,"استديو «الناعي»"],[5465,"لا تدعوني ويك ام البنين (نعي) + (دموعنا اليوم)",7,"استديو «الناعي»"],[5464,"عاد يوم الأربعين فيه قلبنا حزين",4,"استديو «الناعي»"],[5463,"عبراتي سرمدية لكي انت يا ابية",6,"استديو «الناعي»"],[5462,"زينب جئناكِ نحي ذكرى يوم الأربعين",4,"استديو «الناعي»"],[5461,"سرت والأسى يصاحبني (الناعي)",7,"استديو «الناعي»"],[5460,"زينبُ زينب جئناك من بعد جئناك نبكي",6,"استديو «الناعي»"],[5459,"دموع حسين تتجارى على الكفين والراية",9,"استديو «الساقي»"],[5458,"فدا زينب يا سيوف الفناءِ علي اهجمي وارتوي من دماءِ",5,"استديو «الساقي»"],[5457,"عباس يا ضي عيني اليوم يومك يا القمر",5,"استديو «الساقي»"],[5456,"يا عباس استمع مني وصيتي زين",5,"استديو «الساقي»"],[5455,"يا درع حسين تشوف العين مثيلك وين يابو فضل",11,"استديو «الساقي»"],[5454,"قلي يا نور العين وش قصة الكفين (المهد)",6,"استديو «الساقي»"],[5453,"عتابك يا زينب مرد دلالي (نعي) + (يا زينب حقك تعتبي)",11,"استديو «عادت زينب»"],[5452,"يا خوي ما اجيت الطف علامة (نعي) + (يا محمد يا سبع الكون)",6,"استديو «عادت زينب»"],[5451,"جيتك اجر بين المصايب يا ابن عمي (نعي) + (تلقاني يابن جعفر)",6,"استديو «عادت زينب»"],[5450,"يا منازلنا الخليه جيتك بعبره جريه",8,"استديو «عادت زينب»"],[5449,"اماه يا ام سلمه قومي انحبي",6,"استديو «عادت زينب»"],[5448,"لما وصلت زينب إلى مدينة رسول الله (نعي) + (يمه عادة كل مسافر)",9,"استديو «عادت زينب»"],[5447,"لما قرب موكب السبايا (نعي) + (للمدية رجعت الحوراء)",8,"استديو «عادت زينب»"],[5446,"يروى انه لما وصل موكب السبايا (نعي) + (جيتك يا خوي)",13,"استديو «عادت زينب»"],[5445,"رملةٌ صاحت قلبها ذاب اين القاسم ابني",11,"محرم1427"],[5444,"كسرت ظهري وزدت همي اخي ابا الفضل",28,"محرم1427"],[5443,"الوداع الوداع يا أهل بيتي",7,"محرم1427"],[5442,"حبيبك ثار يحامي الجار",22,"محرم1427"],[5441,"انوح عليك يبني من ينوح وياي (نعي) + هذه طف المنايا",9,"محرم1427"]]},{"id":"hamza","n":"حمزة الصغير","items":[[1327,"يمه ذكريني من تمر زفة شباب من العرس محروم",21],[1326,"يا ما أحلى الوداع بهالمسية وعلوم المنية",14],[1325,"إحنا غير حسين ما عدنا وسيلة",9],[1324,"يا ابن أمي عالتربان عفتك رمية بالغاضرية",13],[1323,"باليسر زينب عالحرم ظلها ردت بالعيال وبروس أهلها",32],[1322,"دار المخيم هاي والخدر وينه بالعلم والكفين مين يدلينا",29],[1321,"يا ابني وثمر دلالي مني غايب هلالي",16],[1320,"نار بدليلي تسعر ما تنطفي يالأكبر",17],[1319,"ليش حسين متكسرة ضلوعه",15],[1318,"من خان الدهر بحسين",18],[1317,"مسموم القلب وانهدم حيلي من طف كربلا",20],[1316,"زينب والحسين وقمر هاشم مصيوبين بمصاب الفواطم",31],[1315,"جابر يا جابر ما دريت بكربلا إشصار",22],[1314,"يا هلي تودعوني ونرسم بعيوني كني مسبية",10],[1313,"يا هلي إشصار إشصار ما تدلوني",16],[1312,"من سدوا الماي عالفاطمية",7],[1311,"صفاها صفاها للحومة صفاها",15],[1310,"يا ابن أمي اليسر فضت أيامه ورديت بحرمكم واليتامى",15],[1309,"راحة الدارين بالخدمة الحسينية",15],[1308,"يا دهر زينب زينب يا دهر زينب",14],[1307,"ليلى تنادي ومنين أجيب النوم أنا لعيني",7],[1306,"وليدي شبيدي حان الأجل ما بينك وبيني",7],[1305,"زينب تناديك يا صبي عيني",9],[1304,"إنشد العين العين ليش سهرانة",22],[1303,"يا عبد الله",15],[1302,"طاحن كفوف الوفى للشرف والعاطفة",10],[1301,"جينا ننشد كربلا مضيعينها",8],[1300,"أنا أم البنين ودهري ذبني",15],[1299,"تعنت ليه للحومة",5],[1298,"قل لي يالميمون وين والينا",15],[1297,"جابر ما دريت إشصار بالطف",7],[1296,"حيدر من الوحي عينه هاك إخذ من براهينه",15],[1295,"زينب بالأرامل واليتامى ردت من يسرها",14],[1294,"إلمن الصيوان منصوب يا ابني",21],[1293,"أم البنين تنادي يا ابني ويا روح الهادي",18],[1292,"من الشام ردينا مين يدلينا",15],[1291,"سورة التوحيد تحرير العقول ثورة إنسانية فجرها الرسول",20],[1290,"أيها السائل عن آل الرسول",5],[1289,"منصورة منصورة رايتنا منصورة",16],[1288,"شمعة حياتي تضوي بمماتي شعدكم وصية لفاطمة",9],[1287,"رايتنا آية آية رايتنا آية",6],[1286,"نريد ننشدها على زينب وينها",8],[1285,"ديني وأساسي حربي وسياسي من نشأت الروح",30],[1284,"يالرايد تزور الرضا وما يطح بيديك",14],[1283,"رداديات",9],[1282,"منشور منشور العلم تلقاه منشور",6],[1281,"شلون بيي وثقل وزن حسابي",13],[1280,"أنحب وأنشد من الناس",7],[1279,"يهالرحتوا بسلامة وبُقت هاي اليتامى",11],[1278,"نادت زينب الحرة",7],[1277,"ودع أهل بيته حسين",14],[1276,"يا حسين أخبرك من طحت عالغبرة",5],[1275,"يا ولدي خلي الماي لا تطلب الماي",9,"مشترك"],[1274,"نار بدليلي تسعر ما تنطفي يالأكبر",11,"مشترك"],[1273,"يا ابني اللي ضيعتني بضيعتك مني",9,"مشترك"],[1272,"تنادي الوديعة منين الشريعة بعيني يا عباس",10],[1271,"الليلة زينب هم تغمض عيونها",5],[1270,"زينب لفت يم حسين",5],[1269,"آه يا ابني من أشوف المهد خالي",16],[1268,"يا حسين وهبت للعالم حياتك",20],[1267,"يا عرّيس يا عرّيس",11],[1266,"شلون ليلة شلون ليلة يودع حسين العقيلة",23],[1265,"يا مظلوم يا محروم يا ابني خابت ظنوني",20],[1264,"شحالها اللي شافت أخوها بعينها",16],[1263,"لو بيدي يا حسين كنت اظل يمك وأتوسد وياك وأسبح بدمك",25],[1262,"سدوا الماي الماي يا ضوا عيوني",23],[1261,"آه يا ليل ما تم حيل",20]]},{"id":"abobashir","n":"أبو بشير النجفي","items":[[1415,"يا ليل طول ساعاتك يا ليل احمل آهاتك",28],[1414,"أنا البتول الطاهرة اللي ظلموني",20],[1413,"زينب محتارة بهالليلة بين أطفال وبين العيلة",22],[1412,"شطت للتل يا بوي بحرقتي وناديت يا ليث الحرب",5],[1411,"كربلا لا زلت كربا وبلاء + أنا ابن",9],[1410,"يا ابن امي لصوب النهر وديني يا حسين",9],[1409,"ألا أكرم بحامي الدين والشرعة",5],[1408,"زينب تنخت بالقمر كافلها وهاك اسمع",9],[1407,"الأكبر في الميدان",6],[1406,"طلع شبل حسين من مخيمه مسرع",5],[1405,"كفين طاحن عالنهر لو شمس طاحت والقمر",30],[1404,"أعظمت مقام العباس + قوم يا عباس وانشر رايتك",11],[1403,"للشدد يا ابني جنيتك تالي بالمصرع لقيتك",24],[1402,"يا شبان أوصيكم أمكم واجب عليكم",22],[1401,"للطف ساعة اللي توصل روح لقبر أبو السجاد",8],[1400,"هاك القلب يا حسين أخذه وياك يا بوي",13],[1399,"أهاج الضيم أحزاني أبي والهجر آذاني",12],[1398,"يا ناعي لمسلم مصاب أخذ من منحره جواب",20],[1397,"خان الزمان بنا فشتتنا كما خانت بنو صخر ببيعة",4],[1396,"سجلها مسلم ملحمة",7],[1395,"طلعت مثل سرب القطه من خيمها",22],[1394,"صار الأسى عنواني يا ليلة الأحزان",11],[1393,"صحت وأصفق بديّ يا حماي الحمية",15],[1392,"إلهي عليك نقسم بالغريب حسين وبعين القمر",6],[1391,"عالغبرة زلمنا والنار بخيمنا يا حيدر صبري ودعته",14],[1390,"إلك نية تقوم لو أمشي بيسر يا عباس",5],[1389,"حسيناً حسينا حسيناً يا حسين",14],[1388,"ودعوني ودعوني يا الزكية وفارقوني",26],[1387,"سمعت ضعنك رجع يا ابني",6],[1386,"حين شد على الحرب جسامها",5],[1385,"بدموعي حنيتك حنيتك وللحومة زفيتك زفيتك",29],[1384,"أنقل لك لسان الحال عن جسام",5],[1383,"شمر زنودك يا جسام بيين زودك يا جسام",6],[1382,"الحزن والألام في مهجة الإسلام في غيبة الكرار",24],[1381,"خالتحضر لتشيعه تشيع أمل هالشيعة",9],[1380,"ردتك لهشدة تحضر للشدد تحضر يا حيدر",30],[1379,"يا حيدر بباب الدار تسمع صرختي ووني",13],[1378,"فاطم نور السماء فاطم خير النساء",18],[1377,"قد حلت فينا الأرزاء من يوم فقد الزهراء",6],[1376,"يا بضعة المختار يا سلوة الكرار",7],[1375,"غيرك ما عدنا يالزهراء",9],[1374,"حيدر علي يا شيعته غمّض وسكنت ونّته",30],[1373,"عالصلاة الطاحت بمحرابها",12],[1372,"حيدره حامي الدخيل بالخلق ما له مثيل",18],[1371,"حيدر علي بهداي يالتغسلونه وبرضى ديروا الماي",40],[1370,"الله الله أكبر الله الله أكبر",17,"بحق أمير المؤمنين"],[1369,"مفجوعة شيعة حيدره والدمع سكاب",5],[1368,"لأرض النجف يا ابو حسين هالليلة مشبوحة العين",24],[1367,"ردتك تقوم بسلامة بوي يا والي اليتامى",30],[1366,"نصبر نقطع الظنه ثقلك يا علي الونّة",31],[1365,"يا حيدر جزا حدوده صبرنا بالهم والحزن خلّص عمرنا",39],[1364,"يا أمير المؤمنين يا أمير المؤمنين",13],[1363,"يا حيدر يا والينا بلوعة قلب نادينا",30],[1362,"يا حيدر بالهضم والنوح أودعك والقلب مجروح",30],[1361,"والله ساعة التندب علي والله كل همومك تنجلي",28],[1360,"منهاج علي خير السبل",27],[1359,"إلك يا عباس نشكي الحالة من غدر هذا الزمن",5],[1358,"تنشد أخته على كافلها وأخوها بحيرة شيقلها",22],[1357,"يا من على الناقة بيمينك ركبتني",22],[1356,"والله إن قطعتم يميني إني أحامي أبداً عن ديني",14],[1355,"مثلك دليلي يا ولدي مطبر اسم الله على طولك",7],[1354,"بالك تبخس الميزان وانصف واحكم بوجدان",24],[1353,"صاح الأكبر بين العسكر",10],[1352,"هاي المسية يا ابن الزكية لو ودعتني",18],[1351,"كل عام اللي يمر يا حسين احنا على العهد وياك",22],[1350,"يا أميري يا حسين يا أميري يا حسين",9],[1349,"يا حسين يا ابن الزهراء يا حسين",21],[1348,"نحن أنصار الحسين فإشهدي يا كربلاء",27],[1347,"يا حسين وياك اتعاهدنا",9],[1346,"يا خوي حسين عضيضك وين رجعت لوحدك ليّ",27],[1345,"يا عباس يا عباس شلي بعمري يا عباس",7],[1344,"يا مسلم يا نعم سفير للكوفة ما زلت أمير",23],[1343,"مسلم بدايتها هذا أول مصاب",12],[1342,"فليحيا الليث المغوار فليحيا الليث المغوار",7],[1341,"يا غايب زينب انشدها جوابك والخبر عدها",29],[1340,"ياهلي اشيوقع بدي وهذا اللي مقدر عليّ",27],[1339,"لو ردنا الظلم ينزاح نبذل للعقيدة أرواح",30],[1338,"أمك يا عباس القمر ما أنصف وياها الدهر",30],[1337,"اليوم يوم وفائكم يا أيها الأنصار",30],[1336,"مسلم سفير حسين إلمن يدير العين",31],[1335,"جيتك طايح بحيرة يا زينب راح أبو الغيرة",28],[1334,"يا شمعة الشبان يا جسام يا ولدي",30],[1333,"من يشتد حنيني شلون اقطع ونيني",30],[1332,"يا حيدر الليلة محتارة العقيلة تريدك تحضر لها",18],[1331,"زينب تناديك .. وين صارت طيحتك",12],[1330,"زينب بعد غيبتها قصدت قبور إخوتها",29],[1329,"أربعين الطف بالأحزان عاد",26],[1328,"قصدن كربلا بهذا المساء قلبين",10,"استديو"]]},{"id":"hasan","n":"حسن الكربلائي","items":[[3911,"يمن للزهرا متعني امانة وياك اخذ مني",14,"استديو"],[3910,"يكفيني فخرا يكفيني لحسين افنيت سنيني",24],[1480,"ما ننسى مصابك يالزهراء",7],[1479,"الدهر عقبك غدر بينا يا هادينا",7],[1478,"جريح وجرحي ما طاب على الصاحت",25],[1477,"يا ابني حسين بأمرك حايرة وبأمري",12],[1476,"على ضلع ابني يصب دمعي",18],[1475,"يا حيدر بباب الدار تسمع صرختي",13],[1474,"يالغايب طالت هالغيبة",10],[1473,"كم لوعة وكم مصاب شافتها عيني",23],[1472,"بنت النبي من الدهر والزمرة",10],[1471,"دلوني أتوجه وين دلوني وين الصبر",28],[1470,"كل أرض كربلاء في الوجود كل يوم عاشوراء",20],[1469,"بالنحيب والبكاء رددوا هذا النداء",28],[1468,"خدام حسين اتسمّنا",14],[1467,"بعيون احبابك مرسوم خدام حسين المظلوم",40],[1466,"دليلي بهم دمعتي دم",23],[1465,"ذكروني ذكروني ياشيعة لا تنسوني",34],[1464,"يا زينب خبريني على حسين وبنيني",28],[1463,"أربع بنين انطيتك سالم ترد يا ريتك",26],[1462,"يا ابو اليمة حريمه ما عرفت قدره",15],[1461,"أنصار وبالدم بايعنا كل العالم خل يسمعنا",26],[1460,"إلهي بفقد أبو اليمة انكسر ظهري",29],[1459,"سلامي عال كفل زينب",30],[1458,"يا جسام كم بيي إلك حسرة",19],[1457,"جسام يا روح امك حنيت كفي بدمك",65],[1456,"يكفيني فخراً يكفيني لحسين أفنيت سنيني",24],[1455,"ذبحوك ظامي قبل الفطام فخذ سلامي",29],[1454,"يا فاطمة قومي إلى الطفوف",17],[1453,"هالليلة يودعوني وباشر يفجعوني",61],[1452,"عالنهر خليتك ورجعت ما لقيتك",7],[1451,"عالغبرة خليت بدور جيت وشفت بس قبور",32],[1450,"يا طير خبر النبي عما جرى في كربلا",14],[1449,"أنا يا شيعتي الحرة أنا اسمي زينب الكبرى",30],[1448,"غريبة وأهمل العين على الراية وعلى حسين",29],[1447,"السلام على الحوراء زينب السلام على القلب المعذب",17],[1446,"الهي انجان ما ردن لبو اليمة",28],[1445,"حزنك يا مظلوم تجدد",7],[1444,"كربلاء كربلاء ، كربلاء رمز الفداء",19],[1443,"هذا حسين شنهو تعرف عنه",19],[1442,"ربنا هب لنا في كل حين حب الحسين",26],[1441,"شكثر اصبر وتاني سهم فقدك عماني",5],[1440,"لا تلوموني أهلي عافوني",29],[1439,"ما على حاله يهل مسلم دمع",8],[1438,"صوت السفير عبر الأثير",31],[1437,"من المرضع إحنا وياك",11],[1436,"إسمعونا يا طغاة ثورة حتى الممات",30],[1435,"اريد اقعد بباب الصحن",23],[1434,"دلوني دلوني وين القمر",50],[1433,"نهتف بإسمك من نتطبر حيدر حيدر حيدر حيدر",15],[1432,"ربيتك وأحسب أيام ظنيت افرح يا جسام",23],[1431,"يا ابني جاسم ربيتك يا ابني وعيني تحرسك",45],[1430,"لا خيمة لا وليان وأنت على التربان",10],[1429,"لو بيدي يا حسين كنت اظل يمك",14],[1428,"اسمع اسمع يا هارون تحداك بصبره المسجون",27],[1427,"على المسموم في السجن تموت النفس من حزن",9],[1426,"اشتد حناني يا زماني غربتني وروعتني",16],[1425,"خمسة أهل بيت العبا أنا وبنيني خمسة",5],[1424,"أولادي بالشدة تحرسك وما حسبت دهر يمسك",26],[1423,"يا حسين يا امام فلكم مني السلام",24],[1422,"يا خوي يا عباس اتخلينا بعدك بين الأمل والياس",34],[1421,"لا والله لا والله لن تمحوا لنا ذكرا",26],[1420,"زينب تراني ودهري رماني",19],[1419,"دلوني دلوني وين القمر",14,"استديو"],[1418,"يا ابني جاسم ربيتك يا ابني وعيني تحرسك",13,"استديو"],[1417,"اندعيلك اندعيلك وأنتظر يا ابني تجيني",17,"استديو"],[1416,"يا قلبي لا تلوم نوحي وونيني",15,"استديو"]]},{"id":"abothar","n":"أبو ذر الحلواجي","items":[[5099,"لست انساه طريدا عن جوار المصطفى واحسينا",33],[5098,"مرحبا بابو الفضل ساقي عطاشا كربلاء(يراعي المرجله)",5,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5097,"يعباس شيل العلم جيب الماي لسكينه",3,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5096,"من حنت اطفالك ذوبتني ويلاه يمظلوم",6,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5095,"عباس جيب الماي عباس ذاب حشاي",3,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5094,"عباس يا عباس أنكسر ظهري",6,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5093,"يا حسين دمي صوبين يا ضيا العين",6,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5092,"عباس يحسين وحدي تخلوني",4,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5091,"شيل الراية يا عباس وانزل عالمعسكر",4,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5090,"يحسين شيال العلم ميكون (طاحت رايته)",5,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5089,"يعمي وعدك وينه انا العزيزه سكينه",4,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5088,"زينب يختي إعذريني السهم في عيني (قطعوا يميني)",5,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5087,"شيال العلم ليش العلم عافيته",6,"استديو «شيال العلم» مع مرتضى الحلواجي"],[5086,"اطيلي النوح - 3",7,"شهادة السيدة الزهراء 1424هـ مع غازي العابد"],[5085,"اطيلي النوح - 2",9,"شهادة السيدة الزهراء 1424هـ مع غازي العابد"],[5084,"اطيلي النوح - 1",9,"شهادة السيدة الزهراء 1424هـ مع غازي العابد"],[5083,"بيرق المظلوم شيله ياحبيب",4,"استديو «رضيع الحسين»"],[5082,"عند الله يعبد الله يرونك (حيدر والبتول)",6,"استديو «رضيع الحسين»"],[5081,"وحدي تخليني يا (زهرة سنيني)",10,"استديو «رضيع الحسين»"],[5080,"عباس لتعوفه ظامي وانت المحامي",11,"استديو «رضيع الحسين»"],[5079,"هالطفل عطشان",6,"استديو «رضيع الحسين»"],[5078,"عبد الله يا (الغالي)",8,"استديو «رضيع الحسين»"],[5077,"بالروح بالدم نفديك يا مظلوم (دمي)",7,"استديو «رضيع الحسين»"],[5076,"عبد الله يبني حالك فجعني",11,"استديو «رضيع الحسين»"],[5075,"الخيل الخيل إجتنا (خويه يحسين)",3,"استديو «الظليمة» مع مرتضى الحلواجي"],[5074,"وداعك الله يحسين يلوالي (الوداع يا حسين)",3,"استديو «الظليمة» مع مرتضى الحلواجي"],[5073,"اصحى واسمع يا يزيد ما يجف دم الشهيد",6,"استديو «الظليمة» مع مرتضى الحلواجي"],[5072,"إلا الحسين ينذبح عطشان (يا ماي)",6,"استديو «الظليمة» مع مرتضى الحلواجي"],[5071,"يابن امي يحسين تنتظرك (أيتامك)",7,"استديو «الظليمة» مع مرتضى الحلواجي"],[5070,"يا مهدي عجل (لثارات الحسين)",6,"استديو «الظليمة» مع مرتضى الحلواجي"],[5069,"الله اكبر يا حيدر ذبح الحسين يا حيدر (الله اكبر)",7,"استديو «الظليمة» مع مرتضى الحلواجي"],[5068,"صوت علا من كربلاء يا حسين (صوت بكربلا)",7,"استديو «الظليمة» مع مرتضى الحلواجي"],[5067,"يعيوني بالأيتام والالام عفتوني(ليش عفتوني)",7,"استديو «الظليمة»"],[5066,"بعد عيني يزينب تكفلي بعيالي",6,"استديو «الظليمة» مع حسين الحلواجي"],[5065,"حيرني زماني بالمحنه رماني(يدلالي على الغالي)",7,"استديو «الظليمة» مع حسين الحلواجي"],[5064,"لا تسالوني شفت المهر خالي (دمعت عيوني)",5,"استديو «الظليمة» مع حسين الحلواجي"],[5063,"الظليمة قد قتلو حسينا",5,"استديو «الظليمة» مع حسين الحلواجي"],[5062,"أيدك الله يا علي آزرك الله (يا أملي)",9,"استديو «حروف القرآن»"],[5061,"يا ابا الحسن علي علي (نجوم السعد)",7,"استديو «حروف القرآن»"],[5060,"يا أمير البشر كل حياتك عبر يا علي",7,"استديو «حروف القرآن»"],[5059,"من دمع يعقوب ويحيى",8,"استديو «حروف القرآن»"],[5058,"علي مولانا (علي مولى علي)",7,"استديو «حروف القرآن»"],[5057,"ذاك النجم الثاقب (أسد الله الغالب)",6,"استديو «حروف القرآن»"],[5056,"حيدر يا ابو حسين (يمزلزل الكونين)",6,"استديو «حروف القرآن»"],[5055,"من دمك سالت حروف القرآن (أنت القرآن)",11,"استديو «حروف القرآن»"],[5054,"لا تسلني يا جابر الأحزان فكربلاء جرحي",26],[5053,"يلتلوموني وتطيلون العتاب+ يامدد الشهادة يا دوحه القيادة",45],[5052,"وحدي وسواد الليل خيم اتعثر وكم جثه ودم",15]]},{"id":"saleh","n":"صالح الدرازي","items":[[4012,"موكب العقيلة",41],[4011,"يا شعب حيدر الدم كبر ذوبوا جميعاً في حب حيدر",16],[4010,"يا زهراء عن نهجكي ولله شبراً لا نحيد",46],[4009,"يا ليلة القدر الحزينة محراب حيدر في الليل كبر",45],[4008,"حبي يبقى للحشري يا ربي بالكرار اغفر لي",36],[4007,"يبو صالح ترى الغيبه علينا طالت وطات مآسيها",6],[4006,"انا الذي سمتني امي حيدره حامي حماها ومبيد الكفره",9],[4005,"أميري علي حياتي علي يا رب فإحشرني مع الكرار حيدر",56],[4004,"بين المئاسي عادت الذكرة فاستقبلينا كربلاء بين الأسى",59],[4003,"اعطيناك الكوثر لن تفنى يا حيدر يا در ويا جوهر في الخلد يا حيدر",44],[4002,"ودعناك بنار الحرقة والاحزان يا باب الرحمان",34],[4001,"لله دموعي لله ظلوعي والحب إلى يوم القيامة",47],[4000,"عهداً يا عاشوراء إني حب ووفاء بجراحاتي وعطائاتي",54],[3999,"حسين واحسيناه غريب واغريباه شهيد وا شهيدا",10,"استديو"],[3998,"حبك يا حيدر",18],[3997,"السلام عليك من بعيد المدى يا امل المستضعفين",66],[3996,"ايا ساقي الورا يوم الوعيدي يا علي الا فاشفع لنا عند الورود",25],[3995,"قصة الكاظم درس للبشر خلدوها واحملوها للقيامة",53],[3994,"ليتنا كنا معك ليتنا كنا فداك يا ابا عبد الله",42],[3993,"يا زينب انت ثأراً للجراحات البعيدة",24],[3992,"يا بذور الطهر حيدر اطلب الثأر المظفر",21],[3991,"يا أبا الزهراء خذنا نحن قصمنا سنينا",42],[3990,"نار وضياع بعدك ياحيدر يا حامينا لا تخلينا",10],[3989,"من قلعة الاحزان ثورة من كسرة الظلعين ثورة يا زهراء",11],[3988,"من ظلوع الحق ثورة تطلب الثار يا زهراء",25],[3987,"حبكم ال الرسول",4],[3986,"كسروها ضلوع الشريعة فندبوها",40],[3985,"قيود الأسر يا سجان فعال الجبناء",14],[3984,"سهامٌ أمويه على نعش الامام",19],[3983,"جئنا بالجراحات الدميه جئنا بالشعارات الأبيه , في العزاء والبكاء",30],[3982,"تضحيات وشعائر ونداءٌ في الظمائر يتعالى حسين واحسين",22],[3981,"ايها القيد تكسر فعلي قد تحرر , بالدعاءِ والبكاءِ",29],[3980,"الا يا قلعة الاصرار يا زينب",55],[3979,"أصبح في الأمة شرخاً لا لن يبقى طويلا , اينك مهدي",26],[3978,"أذني كعبة الإصرار والثار محرابٌ ومنبر يبكون لحيدر",45],[3977,"دم عاشوراء فيك يا حوراء جمرتٌ مشتعلة",45,"« ثأر الله الأعظم »،مشترك مع جعفر"]]},{"id":"shobbar","n":"علي شبر","items":[[5231,"زهرة يا ام الحسن حايرين بهالزمن (كلنا ننشد)",6],[5230,"يا المهدي قوم برايتك",5],[5229,"يا الحنينة تودعينا قومي يا يمه حضنيني",14],[5228,"يا ابن الحسن دم حسين نامت عين فُجّاره (شوط كربلائي)",12],[5227,"قلي يالميمون وين والينا راح ابو السجاد",11],[5226,"آه يحسين ومصابه+ خدمتك يحسين عنوان الفخر",5],[5225,"نخيتك نخوة اختك زينب الحرة يا عباس",11],[5224,"يا حسين زينب هضموها وبالسوط اختك ضربوها",13],[5223,"انا فاطمة ياحسين انا امك",6],[5222,"وين تنام العيلة يا خوي بهالليلة",15],[5221,"ناديتك يا بوي بقلب مهضوم (بدون لطم)",17],[5220,"حاير باشر بمنجاي (حماي الدخل ياحسين) (نزله)",7],[5219,"ايا بنت الهدى في كربلاء ينحر (المقتل)",13],[5218,"يا محلا الوداع بهالمسيه",12],[5217,"لك تبكي بالدماء عين السماء",18],[5216,"يبني يلغالي شفتك قبالي بالنبله مذبوح",13],[5215,"يمه يا زهرة الحزينة زينب بفقدك حزينة",7,"استديو «قال سليم»"],[5214,"قال سليم قلت يا سلمان هل دخلو ولم يك استإذان",10,"استديو «قال سليم»"],[5213,"يمه يمه انكسر ضلعك يا زهرة",9,"استديو «قال سليم»"],[5212,"شدها بنات الفكر من بلواي (أبوذيات)",5],[5211,"بايعنا يا حامي الحمه بايعنا يا عقد الولا",7],[5210,"العشق بنا دم يجري عشق الكرار (نزله)",6],[5209,"يا علي انت رمز للحياة",10],[5208,"يا حسن يا حسين هالنعش لاوين شايلينة",17],[5207,"بارينا ارتجت اكوانه (نزله)",4],[5206,"هالليلة الزكيه قاصده الكوفة للوالد تعنت فاطمة تشوفه",7],[5205,"لتودعنا ولتفارقنا يا والينا",10],[5204,"صاح جبريل شجيا افجع الخطب",20],[5203,"يا مولاتي يا فاطمة اغيثيني اغيثيني",5,"استديو «بنت الهدى2» مع محمد الحجرات"],[5202,"بويه يا حيدر نخيتك تحضر الساعة رجيتك سقطوني",6,"استديو «بنت الهدى2» مع محمد الحجرات"],[5201,"صبت علي مصائبأ لو أنها",10,"استديو «بنت الهدى2» مع محمد الحجرات"],[5200,"زهراء ضلعك تكسر لو ضلعي",12,"استديو «بنت الهدى2» مع محمد الحجرات"],[5199,"لا تلومونا على حب البتول",9,"استديو «بنت الهدى2» مع محمد الحجرات"],[5198,"يا سامراء افتحي بابك وخلينا نوصل لقبة هادينا",12,"استديو «سامراء»"],[5197,"سامراء باكية تنعاه ضج الوادي غاب الهادي",16,"استديو «سامراء»"],[5196,"حضره قبر عودك وجدك (نعي) + هذا المعتقد رايت فخرنا",13,"استديو «سامراء» مع السيد يوسف الموسوي"],[5195,"قد سار بمناهج علي (نزله)",14],[5194,"زينب تنادي ياحيدر من وقع عالغبره الأكبر",18],[5193,"شبلاك يخوي حسين شنه الجرى (نعي)",2],[5192,"يلأكبر هالمنبر من دمك خالد يبقى",14],[5191,"جسام واويلاه يا عريس الزفته سيوف (نزله)",12],[5190,"جاسم يبني يالغالي",19],[5189,"وجاسم إجا لقلبي جرح يبني (نعي)",2],[5188,"يا رمله هلي دموع (طفي الشمع)",11],[5187,"طبعه القمر من يطلع يجن الليل (نزلات)",14],[5186,"ليش الكفوف مقطعة يمك يليث المشرعة",19],[5185,"بلا دين قوم اللي غدرت الكافل (نعي)",4],[5184,"عشطانه عطشانه عيالك خويه",13],[5182,"صوت المنحر بالطف كبر أحنه انصارك",11],[5181,"يا فرسان الهيجاء صرتم فوق البوغاء",18],[5180,"وشدو زلم عقدو محازمهم وشدو (نعي)",2],[5179,"يا حسين عاهدناك يا حسين بايعناك للموت وياك",12],[5178,"ابن عقيل جاء سفيرا يبغي البيعه من كوفان",7],[5177,"مسلم بسيف الإيمان يحصد رقاب الطغيان",20],[5176,"ولا هل اختفت شهر الحزن (نعي)",3],[5175,"ما يتعوض حضنك يابه فقدك جمراته لهابه",10],[5174,"إني أنا أم البنين ابكي على رزئ الحسين",7],[5173,"منهو لعنده مثلي قلب (اربع بنين على الترب)",20],[5172,"ولاجال تحوم همومي يولادي (نعي)",2],[5171,"واسوها للحرة موقف مشهور قدمت للزهرة",11],[5170,"تجري دموعي وعيني أربيه (نزله)",5],[5169,"دمعة مخنوقة بالعين تفجرت بوداع حسين",16],[5168,"وسيلي يا عيني الدمع دم صبي وسيلي (نعي)",3],[5167,"ايها الشهر الذي ساد الشهور (واحسينا)",9],[5166,"يا اولادي حدا الحادي لتنسوني (نزله)",6],[5165,"خيم بالطفوف حسين (شوط كربلائي)",11],[5164,"ركب سبط المصطفى حاملا اهل الوفا",16],[5163,"واجرى ما تدري السده على حسين (نعي)",2]]},{"id":"hoseini","n":"محمد الحسيني","items":[[5420,"وين عباس قلبي يسالني ويناشدني وينه عمي",7],[5419,"يا عباس تصرخ كل الأطفال جيب الماي",8],[5418,"ولاني دهري حيرني بأمري",19,"مع فارسي"],[5417,"عبرات دمعات تجري على الخدين",17,"مع فارسي"],[5416,"جيت ليلى تصيح الأكبر والدموع منثره (2)",2],[5415,"جيت ليلى تصيح الأكبر والدموع منثره (1)",6],[5414,"عندي عتاب وياك يلي تركت بنتك",14],[5413,"يا ابني الولد قوم بسك من النوم",8],[5412,"قوم يا ابني شمعتك طفوها",6],[5411,"يبو اليمه يا ضي عيني وامل عمري",7],[5410,"بالقلب مطبوع اسمك كربلاء",3,"مع فارسي"],[5409,"انصار انصار إلك ونقدم دمانا هدية",10],[5408,"ما جاني خبر يا بوي والهم غير الواني",12],[5407,"زينب انا ام المصايب",8],[5406,"عفتنا بحيرة يا حيدر نصب دمعات ونتحسر",6],[5405,"وانضرب حامي الحمى الدنيا صارت مظلمة",9],[5404,"امان أي دل بيا أي باد سبا (شعر)",3,"استديو «يا والدي» فارسي"],[5403,"قتلو حبيب المصطفى ويلي واويلاه",5,"استديو «يا والدي»"],[5402,"شلون يوم على النبوه وآلها",5,"استديو «يا والدي»"],[5401,"وين عمي بوي يحسين",5,"استديو «يا والدي»"],[5400,"يا نهر الحزن والنوح (نعي) + ام البنين",13,"استديو «يا والدي»"],[5399,"اه يا ابن الولد يا ابني",5,"استديو «يا والدي»"],[5398,"عباس عباس شايب غدا الراس",7,"استديو «يا والدي»"],[5397,"فزعت اليوم الهواشم يا علي",3,"استديو «يا والدي»"],[5396,"قومي يا زينب هلهلي طلع شباب من الخيم",5,"استديو «يا والدي»"],[5395,"حديث بين الإمام الحسين والسيده رقيقه + يا والدي",15,"استديو «يا والدي»"],[5394,"هاللية أنضرب حامي الحمة وركن الإمامة",3,"استديو «وغابت الشمس»"],[5393,"اليتامى تصيح وينه سيدنا",10,"استديو «وغابت الشمس»"],[5392,"تنادي زينب الكبرى اخذني يا علي يمك (نعي) + عفتنا بحيرة يا حيدر",16,"استديو «وغابت الشمس»"],[5391,"زينب أز به علي",11,"استديو «وغابت الشمس» فارسي"],[5390,"كافي لوعه وعذاب يلي ناوي الغياب",8,"استديو «وغابت الشمس»"],[5389,"يبوي أنخاك يا علي الكرار",8,"استديو «وغابت الشمس»"],[5388,"ظلت خيمنه موجره وين شيال العلم",5,"استديو «بنت مسلم»"],[5387,"الله أكبر كبرو هذا أبن حيدر",4,"استديو «بنت مسلم»"],[5386,"عمه بابايم كجاست",8,"استديو «بنت مسلم» فارسي"],[5385,"وسط خيمة حزن زينب (مأساتي يالوديعة)",10,"استديو «بنت مسلم»"],[5384,"عندي عتاب وياك يلي تركت بنتك",8,"استديو «بنت مسلم»"],[5383,"ظامي ظل يتجاره دمك يبني اشرب دمعة امك",9,"استديو «بنت مسلم»"],[5382,"انا حميدة بنت مسلم يتيمه",6,"استديو «بنت مسلم»"],[5381,"يا يوم انظر قبتك",3,"استديو «قصة هموم»"],[5380,"شهريال دو عالم",7,"استديو «قصة هموم» فارسي"],[5379,"وداع القمر وي حسين محتار اعبره وحسن يصبره",6,"استديو «قصة هموم»"],[5378,"يا وليدي يا عبد الله يا محلى دمع عيناك",7,"استديو «قصة هموم»"],[5377,"انعم الله على الآل بعز وجلال",3,"استديو «قصة هموم»"],[5376,"مهدي مهدي كنك نسيت الثار عجل عجل",7,"استديو «قصة هموم»"],[5375,"اليوم يوم البكاء",14,"استديو «قصة هموم»"],[5374,"كوشكن با جان و دل",9,"استديو «يا عراق» فارسي"],[5373,"علي مولا مولا علي ينوح القلب كل صبح حيدر",9,"استديو «يا عراق» مع فارسي"],[5372,"زينب بعين القمر للحزن شافت صور",5,"استديو «يا عراق»"],[5371,"بدموعي انادي والجمرة بفؤادي",6,"استديو «يا عراق»"],[5370,"الم واهات لأبو الحملات",8,"استديو «يا عراق»"],[5369,"يا علي دمك نزف (صوت الأمين)",10,"استديو «يا عراق»"],[5368,"فاطمة يا حسين انا امك (يا شهيد كربلاء)",3,"استديو «أبكي لفقدك»"],[5367,"عمية ليت وما نظرتك تقصد لسوح المنية (آهات)",11,"استديو «أبكي لفقدك» مع فارسي"],[5366,"عبرات دمعات تجري على الخدين",6,"استديو «أبكي لفقدك»"],[5365,"يا أبا عبد الله الحسين",6,"استديو «أبكي لفقدك»"],[5364,"آه يا ولدي اترجاك تظل بقربي",8,"استديو «أبكي لفقدك»"],[5363,"يا مهر الولي خالي إجيتلي",8,"استديو «أبكي لفقدك»"]]},{"id":"ghassan","n":"غسان الكربلائي","items":[[1548,"حديث يدور ما بين الكواكب عن العباس",12],[1547,"من المدينة يالجبتنا عد من بغربة عفتنا",9],[1546,"خيل وعسكر ونيران كلها إنجمعت علينا",6],[1545,"يا حيدر صدري تكسر قوم انظر لحالي",12,"استديو"],[1544,"يا طفلي يا مظلوم شنهوا اللي جنيته",13,"استديو"],[1543,"زينب وآلامي آلامي ترويها أيامي أيامي",11,"استديو"],[1542,"نور حسين ما ينطفي",9],[1541,"نورت الأكوان بدمك يا حسين",32],[1540,"حاء وسين وياء ونون أحرف معالي",36],[1539,"هذا حسين أبو السجاد",8],[1538,"بالدمع أكتب كتابي كتابي",10],[1537,"آني وانت والفاجعة عينك وعيني دامعة",23],[1536,"طفلة وتهل دمع الهضم وتنادي يا بوي",6],[1535,"ناحت صاحت ريض بهونك بالله يالحادي",12],[1534,"بالطف جفت سنيني يمك أبث ونيني",28],[1533,"يا ابن أمي انقطع قلبي",12],[1532,"أولادك تاهوا يا مسلم",9],[1531,"مسلم ضحالك يا مسلم سير بأهدافه",30],[1530,"وكل ما مرت الأجيال يا ابن الزهراء",10],[1529,"ساحات العزة تعرفنا لو حان الثار",29],[1528,"لبيك يا ثار الله",6],[1527,"طلع من خيمته القائد حبيبي",13],[1526,"رداديات",16,"مشترك_7محرم1424"],[1525,"وين أبو فاضل وينه دار الزمان علينا",16],[1524,"يا عباس شاب الراس واحتاريت",36],[1523,"علقوا الشمع يا شبان",16],[1522,"يا ابني جاسم خاللي الليلة نحني كفوفك",29],[1521,"يالمذبوح بليلة عرسك",6],[1520,"هذي دماك على فمي تتكلم",10],[1519,"نور الهدى لما بدى من ظلمة الحرب",30],[1518,"أنا أمك المفجوعة",15],[1517,"بعيون الأطياب دمع الفجيعة",33],[1516,"الوداع الوداع + رداديات",30]]},{"id":"balady","n":"عبد الأمير البلادي","items":[[5051,"انزلو أعلامكم (آهات فاطمة) (المقطع 2) + قال سليمٌ",31],[5050,"انزلو أعلامكم رحل اليوم ابو الزهراء (آهات فاطمة) (المقطع 1)",31],[5049,"ان قتلونا او تركونا فالأمر موحد (الركب الحزين)",43],[5048,"يا قتيل العداء يا حسين يا سليب الرداء يا حسين (المقطع 4)",31],[5047,"يا قتيل العداء يا حسين يا سليب الرداء يا حسين (المقطع 3)",31],[5046,"يا قتيل العداء يا حسين يا سليب الرداء يا حسين (المقطع 2)",31],[5045,"يا قتيل العداء يا حسين يا سليب الرداء يا حسين (المقطع 1)",31],[5044,"واقاسماه نظرت بعين بدا منا إجمرارُ (المقطع 4)",45],[5043,"واقاسماه نظرت بعين بدا منا إجمرارُ (المقطع 3)",45],[5042,"واقاسماه نظرت بعين بدا منا إجمرارُ (المقطع 2)",45],[5041,"واقاسماه نظرت بعين بدا منا إجمرارُ (المقطع 1)",45],[5040,"يا شمر تدري انا سبط النبي وريحانته",4,"استديو «طفلة الحسين»"],[5039,"كفلها دموع العين ما يمكن كفلها(يالفارقتني عدمن عفتني)",9,"استديو «طفلة الحسين»"],[5038,"وحني ينكبات الدهر(حنة العرس وينه)",10,"استديو «طفلة الحسين»"],[5037,"زينب يا عمة انشعب قلبي وصار شطرين",6,"استديو «طفلة الحسين» الشبل علي السعيد"],[5036,"حسين حسين حسين شيعتي نصبو المأتم والعزاء لمصيبتي",6,"استديو «طفلة الحسين»"],[5035,"طفلة المظلوم خرت فوق راسه تقبله",7,"استديو «طفلة الحسين»"],[5034,"زينب حايره الليلة بالايتام تصيح الملتجا وين",1,"استديو «يتيمة»"],[5033,"عباس يا ذخري يا غالي ما تقوم تندهلك عيالي",10,"استديو «يتيمة»"],[5032,"يا روحي يا جسام خانت بيك الأيام",7,"استديو «يتيمة»"],[5031,"هالسيف الشرق هامتك يبني",5,"استديو «يتيمة»"],[5030,"ما شفنا بعد عريس يمشي بغير زفافه",5,"استديو «يتيمة»"],[5029,"شال طفله حسين بيده يخاطب جموع العداء",5,"استديو «يتيمة»"],[5028,"زينب على ظيم الدهر صبري",6,"استديو «يتيمة»"],[5027,"دون الشبان وليدي تفصيل اكفان بيومه",7,"استديو «يتيمة»"],[5026,"يتيمة وضايعة بهالبر يعمة لا تخلوني",8,"استديو «يتيمة»"],[5025,"ليث الغاب راسه نصاب يم المشرعة",4,"استديو «الله أي دم»"],[5024,"يا ام عريس دون اعراس الورى(زفاف المنيه)",7,"استديو «الله أي دم»"],[5023,"هلا بحاديها وشايل لواها(لاهوب المنايا)",3,"استديو «الله أي دم»"],[5022,"بينت ارض الفجيعة هلت(دموع الوديع)",15,"استديو «الله أي دم»"],[5021,"الله أي دم في كربلا سفك",8,"استديو «الله أي دم»"]]},{"id":"hkadhim","n":"حسين كاظم","items":[[5312,"إلى الزيارة قاصدين إلى الزيارة",4,"استديو «زهراء الأربعين»"],[5311,"بجبال الحزن والهم انا جيتك يجدي",7,"استديو «زهراء الأربعين»"],[5310,"سلام الله عليها زهراء ام الحسن (لحن2)",9,"استديو «زهراء الأربعين»"],[5309,"رواية عن السيدة الزهراء(ع)",8,"استديو «زهراء الأربعين»"],[5308,"يلذي عندك حوائج هالمساء انخه وتوسل بأصحاب الكساء",8,"استديو «زهراء الأربعين»"],[5307,"بكتك املاك السماء يا حسين",10,"استديو «زهراء الأربعين»"],[5306,"السلام عليك يا ابا عبد الله",5,"استديو «زهراء الأربعين»"],[5305,"دادي هو إز زينب",5,"استديو «زهراء الأربعين» إنكليزي"],[5304,"يا حسين صرت اندب يا حسين",5,"استديو «أناشيد كربلاء»"],[5303,"اخي يا نور عيني يا شقيقي",3,"استديو «أناشيد كربلاء»"],[5302,"حسين حسيناه رسالة بسالة عدالة أصالة",7,"استديو «أناشيد كربلاء»"],[5301,"هذا حسين وبحر الهم محتدم",6,"استديو «أناشيد كربلاء»"],[5300,"لديارنا جينا من غير والينا",8,"استديو «أناشيد كربلاء»"],[5299,"واحسيناه شيعتي ما إن شربتم عذب ماء فاذكروني",6,"استديو «أناشيد كربلاء»"],[5298,"كربلاء كربلاء يا ارض الحسين",5,"استديو «أناشيد كربلاء»"],[5297,"يالذي همك يطول اندب الزهراء البتول",9,"استديو «نخوات 2»"],[5296,"يل تريد الحاجة من راعيها(نخوة العباس)",5,"استديو «نخوات 2»"],[5295,"نخوة يا صاحب الغيبة الفرج بإيدك تجيبة",6,"استديو «نخوات 2»"],[5294,"ارد اطب حضرة الحورا وأنتخيها",6,"استديو «نخوات 2»"],[5293,"لا تشكي للناس همك اشكي للزهرا",7,"استديو «نخوات 2»"],[5292,"توسلينا ونتخينا وبأئمتنا دعينا",12,"استديو «نخوات 2»"],[5291,"بالشدة نادوا علي حيدر يعطيني مرادي",5,"استديو «نخوات 2»"],[5290,"يا وجيهاً عند الله اشفع لنا عند الله",17,"استديو «نخوات 1»"],[5289,"ام الأئمة فاطمة بجاه الحسين ومأتمه مولاتي أنخاك",6,"استديو «نخوات 1»"],[5288,"حاجتي عندك يا بنت حيدر علي",7,"استديو «نخوات 1»"],[5287,"باب الحوائج بو الفضل وبحضرتك تشفي العلل",10,"استديو «نخوات 1»"],[5286,"انا لا اعلم كيف ام البنين (نعي) + ذائب فؤادي واطلب مرادي",8,"استديو «نخوات 1»"],[5285,"يا حسين قال المصطفى تراب قبرك فيه شفا",8,"استديو «نخوات 1»"],[5284,"حلال المشاكل حل مشاكلنا",4,"استديو «نخوات 1»"],[5283,"عباس يا عباس خوي حسين يسبوني وشمتت بينا الناس",6,"استديو «صرخة حزن»"],[5282,"جسام عمي ما تحاكيني وانت نظر عيني",5,"استديو «صرخة حزن»"],[5281,"بين المحسن والرضيع صرخت حزن نسمعها",13,"استديو «صرخة حزن»"],[5280,"يمه حسين انا الزهراء",10,"استديو «صرخة حزن»"],[5279,"عبد الله يا عبد الله يا وليدي يا عبد الله",8,"استديو «صرخة حزن»"],[5278,"دخيل يا الزهراء دخيل يالزهراء يا ستي",7,"استديو «آنين الأربعين»"],[5277,"يا ابن امي جينا نودعك",9,"استديو «آنين الأربعين»"],[5276,"فاطمة بنت الزكية",14,"استديو «آنين الأربعين»"],[5275,"مشهد في غربة الشام",9,"استديو «آنين الأربعين»"],[5274,"سلام الله عليها زهراء ام الحسن (لحن1)",5,"استديو «آنين الأربعين»"],[5273,"سابينا سابينا يا بوي الليلة سابينا",15,"استديو «آنين الأربعين»"],[5272,"راسٌ حضنته رقية صاحت ابه رد عليّ",10,"استديو «آنين الأربعين»"],[5271,"مشهد تمثيل عن رقية (ع)",6,"استديو «آنين الأربعين»"],[5270,"من طبروا الكرار قد ايتموا الأقمار",13,"استديو «وغابة الشمس»"],[5269,"علي يا عروة الوثقى",17,"استديو «وغابة الشمس»"],[5268,"لعين الأصل للجرم تأهب(ملحمة امير المؤمنين ع)",31,"استديو «وغابة الشمس»"],[5267,"اشدد حيازيمك للموت فإن الموت لاقيك",4,"استديو «أركان الهدى»"],[5266,"يا وليدا وسط بيت الله",7,"استديو «أركان الهدى»"],[5265,"هالليلة ليلة نوح ليلة احزان",8,"استديو «أركان الهدى»"],[5264,"فاض دمع الحنين يابنة الطاهرين",10,"استديو «أركان الهدى»"],[5263,"حيدر حيدر انت الدهر انت الوتر",8,"استديو «أركان الهدى»"],[5262,"آه لليل يا بوي(آه يا بويه)",10,"استديو «أركان الهدى»"],[5261,"إلهي إن كان ما ردن لعد حيدر اخذ روحي على فراقه",10,"استديو «أركان الهدى»"],[5260,"يا فاطمة-مالي وقفت على القبور مسلماً(نثر)",10,"استديو «مكسورة الضلع»"],[5259,"وينك يا حامي الحمه تنادي فاطمة بجمرة دمعها",6,"استديو «مكسورة الضلع»"],[5258,"قال النبي فداك ابوك يا زهرا يا زهرا",3,"استديو «مكسورة الضلع»"],[5257,"ضلع هشيم والحمل مطروح",9,"استديو «مكسورة الضلع»"],[5256,"سيدتي يا زهراء(نثر)",2,"استديو «مكسورة الضلع»"],[5255,"جوهرة القدس من الكنز الخفي",11,"استديو «مكسورة الضلع»"],[5254,"ايا مسكورة الضلع سيبقى جاريا دمعي",13,"استديو «مكسورة الضلع»"]]},{"id":"hamadi","n":"علي حمادي","items":[[5162,"حبيبي يا حسين (2) + يا أمير المؤمنين هزت الأهل شجون + يا هلا الحزن",19],[5161,"هلال الحزن والهم والقهر- حبيبي يا حسين يميزان العدالة (1)",31],[5160,"ماجورة يا زينب بفقد علي الأكبر",23],[5159,"شردوها من المدينة + حزينة من ردت للدار بعد الجرى وصار",43],[5158,"لا انسى إبن فاطم والعداء (نعي) + اريد اطفي الجمر (الركب الحزين)",46],[5157,"أجنني حب الحسين فداء عيني واليدين",15,"الأربعين1427هـ"],[5156,"يلتركتوني غريبة أجرع آلام المصيبة هم وآلام سفرة الشام",31,"الأربعين1427هـ"],[5155,"عرج بنا لكربلاء عرج بنا يا حادينا للمنقطع نحرا",14,"الأربعين1427هـ"],[5154,"فداءٌ لمثواك من مضجعِ تنور بالأبلج الأروع",11,"الأربعين1427هـ"],[5153,"هذه روضة أحزاني كربلاء هذه الخطفة إخواني (نعي)",2,"الأربعين1427هـ"],[5152,"يلي على الغبرة (نعي) + ماي الشط قال + جمرة الحنين من دم الحسين",45],[5151,"انصارٌ كحبيب ابن مظاهر وزهير ابن القين (3)",31],[5150,"انصارٌ كحبيب ابن مظاهر وزهير ابن القين (2)",46],[5149,"انصارٌ كحبيب ابن مظاهر وزهير ابن القين (1)",46],[5148,"واذبيحاً من قفاه (نعي) + يحيدر ما حضرت مسلم + إن كان دين محمد",54],[5147,"انت روحي وانيني يا قطيع الودجين (2) + هلال شهر الحزن من وافانا",23],[5146,"بأبي انت وامي يا حسين + انت روحي وانيني يا قطيع الودجين (1)",31],[5145,"يا ابن أمي الخيم يحسين محروقه (نعي) + يا ابن امي الوفى شيمه",39],[5144,"النصر آتٍ من زينبَ الصبر والثبات الله اكبر يا جند خيبر (2)",11],[5143,"النصر آتٍ من زينبَ الصبر والثبات الله اكبر يا جند خيبر (1)",11],[5142,"ايا رسول الأمه مظلومة محرومه مظلومة يا جداه",9],[5141,"يا ام البنين نوح وانين في فقد مقطوع الوتين (2)",22],[5140,"يا ام البنين نوح وانين في فقد مقطوع الوتين (1)",25],[5139,"قسما بالضلوع سوف نبكي وننادي لعن الله الأعادي",91],[5138,"حسنيون حسينيون بالولاء والوفاء",100],[5137,"قد اقسمنا بالعباس حتى يوم المحشر ان نحيا احرار",126,"السابع من محرم"],[5136,"على خيام الحرم يا حسين هجمت خيل أبن سفيان",52,"ليلة 10 محرم"],[5135,"قم ناشد الإسلام في مصابه (نعي) + أسمع يا حيدر صرختنا",36],[5134,"يتامى وما تراعونا يتامى احنى وتذبحونا",79],[5133,"امسه المساء والنار ما خلت لنا خيام (اقبل علي الليل وازدادت الوحشه)",92],[5132,"اشتكي بهالحاله (نعي) + عظم الله لكي الأجر بالجواد اه يا زهراء",40],[5131,"شيعو بالحزن نعش زينب شيعو الصرح الممرد علي ومحمد (2)",30],[5130,"شيعو بالحزن نعش زينب شيعو الصرح الممرد علي ومحمد (1)",30],[5129,"جمرة الحنين من دم الحسين اشعللتها بالفداء زينب",26],[5128,"يا قتيل العداء يا حسين يا سليب الرداء يا حسين (المقطع 4)",31],[5127,"يا قتيل العداء يا حسين يا سليب الرداء يا حسين (المقطع 3)",31],[5126,"يا قتيل العداء يا حسين يا سليب الرداء يا حسين (المقطع 2)",31],[5125,"يا قتيل العداء يا حسين يا سليب الرداء يا حسين (المقطع 1)",31]]},{"id":"abdalreda","n":"عبد الرضا النجفي","items":[[1607,"زينب الليلة تحرس العيلة",21],[1606,"زينب يا غريبة الله اشمصيبة",24],[1605,"يا حيدر ما تدري اشصار يا بوي",33],[1604,"بيّن أسراره واضح شعاره",25],[1603,"من راح أخونا",11],[1602,"وقفت زينب عالتل تندب",4],[1601,"يا خوي يا حسين",21],[1600,"تدري يا ابو السبطين حرقوا خيمنا",17],[1599,"سلّبونا روّعونا سلّبونا روّعونا",22],[1598,"الله ليل أحزاني الله يا ولياني",26],[1597,"انقلبت الناس علينا غايتها تغدر بينا",29],[1596,"أطفال ونساوين ظلت يا ابو حسين",22],[1595,"يا علي يا أبا الحسن",3],[1594,"الليلة شفت الدار وحشة ومظلمة",2],[1593,"تنتظرك يا عباس هالعيلة بضماها",10],[1592,"يا عباس إصبر على هذا الخبر",2],[1591,"قوم يا حامي الجار قوم حامينا",15],[1590,"والينا وينه مين يحامينا وينك يا حامي الجار",16],[1589,"يا بوي انهضمنا من ذبحوا زلمنا",19],[1588,"زينب تنادي من يظل يمها",29],[1587,"صرخة وتوحد بشر خل يسمعوها",9],[1586,"روح طيبة معانيها تعرف الحسن راعيها",28],[1585,"ذاب الحسن قلبه",19],[1584,"ليش هالوادم صارت علينا",24],[1583,"حسين ما يخفاك بالطف حاله",16],[1582,"من راح أخونا واللي ياويلونا",12],[1581,"خانوا بمسلم وين العهد صار",15],[1580,"الله شهاليوم علينا",16],[1579,"يا حسين الخيم يا حسين",4],[1578,"وين عني اليتامى والحرم",18]]},{"id":"jdarazi","n":"جعفر الدرازي","items":[[3976,"دم عاشوراء فيك يا حوراء جمرتٌ مشتعلة",45,"« ثأر الله الأعظم »،مشترك مع صالح"],[1577,"أتاني في المنام فرصت في هيام",9],[1576,"الحسين شمعة لا تنطفي تنير الثائرين",2,"استديو"],[1575,"الركب يمضي بإسم الإمام ينعى عليا",9,"استديو"],[1574,"طفلي من العطش ظمآن + الله وياك يا ابني",6,"استديو"],[1573,"إننا نشتكي من غربة يا أبا الفضل املأ القربة",31],[1572,"تبكيك عيني كيف لا تبكيك عين",8,"استديو"],[1571,"دم عاشوراء فيك يا حوراء",24,"استديو"],[1570,"زينب أنشودة الثائر حطمت مناوئ الجائر",10,"استديو"],[1569,"إنه محرم يا ولدي",4,"استديو"],[1568,"عباس إنت اللي جبتي وقوم ردني للوطن",7,"استديو"],[1567,"غايتي منيتي أوصلك يا حسين",4,"استديو"],[1566,"قالت زينب لإبن زياد لن نركع إلا لله",5,"استديو"],[1565,"لا الصوت يرهبني ولا طاغوت حزبك",2,"استديو"],[1564,"لا لا تقل أنك حزت الفخر يا طاغوت",2,"استديو"],[1563,"لعن الله الذين أسروك يا علي",17,"استديو"],[1562,"مأساتي مأساة الشريعة آلامي تبقى",3,"استديو"],[1561,"نداء من حسين الدم يصيح بالعباد",7,"استديو"],[1560,"ما أسولف لك على قلبي اشتحمل",9,"استديو"],[1559,"يا أهل الخيم جاكم علي قوموا له",3,"استديو"],[1558,"يا حسين بايع اليوم يزيد",3,"استديو"],[1557,"يا لهيباً يشعل الثورة يا زينب",5,"استديو"],[1556,"يوم المآسي عاد إلينا",9,"استديو"],[1555,"بعدها مصبيتك عندي يا بوي وهجموا الدار",3,"استديو"],[1554,"بين المآسي عادت الذكرى فإستقبلينا كربلا",13],[1553,"خيموا إن هذي كربلاء",13],[1552,"دم تفجر للإسلام يثأر بنداء الله أكبر",9,"استديو"],[1551,"عين زينب ما تنام بالغاضرية + تبت يد",5,"استديو"],[1550,"قالوا من ذا قلت حيدري + نذوب في الولاء",8],[1549,"كربلا ضمي الشهادة قدمي دماءها قربان",30]]},{"id":"sahwan","n":"جعفر سهوان","items":[[5337,"بين الغريب واخته الغريبة (ضرجوك بالسيوف)",85],[5336,"نعي+ ارق دمعي على السبط المطهر (2)",31],[5335,"نعي+ ارق دمعي على السبط المطهر (1)",31],[5334,"سيرحل للسماء شهيدا في الدماء (2)",23],[5333,"سيرحل للسماء شهيدا في الدماء (1)",30],[5332,"حسين يا حسين خيم الحزن عليها",10],[5331,"من أراضي الرزايا",3],[5330,"صرختي دوت يا سبط القيادة علم الشيعة قاموس الشهادة",49],[5329,"يا مفضوخ الهام تنعاك الأيتام",6],[5328,"قد صنعت عاشوراء بالرجل الحسيني والمرأه الزينبيه",20],[5327,"قد خيم الحزن والآهات",19],[5326,"يا دمائي كبري زلزلي المستكبرين",15],[5325,"بينما الركب يسر حومت عين الحسين",10],[5324,"من مكة خرج الضعن الحسيني",17],[5323,"يا حسين السماء قد بكتك دماء",44],[5322,"مذ اسقطوا راس الحسين يا امنا زينب (2)",23,"مع عبد الشهيد الثور"],[5321,"مذ اسقطوا راس الحسين يا امنا زينب (1)",32,"مع عبد الشهيد الثور"],[5320,"الأنصار الأنصار يوم الثار تطلق بركان الحرية (2)",23],[5319,"الأنصار الأنصار يوم الثار تطلق بركان الحرية (1)",28],[5318,"قسما بالمصاب الفاطمي الفضيع (2)",10],[5317,"قسما بالمصاب الفاطمي الفضيع (1)",25],[5316,"أروي الرزايا لمن للجرح ام للكفن (2)",4],[5315,"أروي الرزايا لمن للجرح ام للكفن (1)",24],[5314,"ماجت الأرض بدمع الثقلين",25],[5313,"يا محمد يا صراط الإستقامة",25]]},{"id":"hujayrat","n":"محمد الحجيرات","items":[[5362,"يا عباس جيب الماي لسكينة(يا أبا الفضل)",8,"استديو «وجه الصباح»"],[5361,"ام حسبت ان اصحاب الكهف(راس من فوق القنا)",7,"استديو «وجه الصباح»"],[5360,"وجه الصباح علي ليلٌ مظلم",10,"استديو «وجه الصباح»"],[5359,"وداعاً قد دنى صبح الرزايا",15,"استديو «وجه الصباح»"],[5358,"يا عمي نجمعت الظلام كلها بكربلا ضدك(نعي)",3,"استديو «وجه الصباح»"],[5357,"انا حبيب وحبيب ظاهر(يا مهجة الزهراء)",11,"استديو «وجه الصباح»"],[5356,"لا ليلي ليل الناس لا تغمض العين(ليلى تنادي)",6,"استديو «تراث عاشوراء»"],[5355,"زينب حشمت عباس وتنادي يا ابن حيدر",7,"استديو «تراث عاشوراء»"],[5354,"يا محلا الوداع بهالمسيه",11,"استديو «تراث عاشوراء»"],[5353,"يحسين اخبرك من طحت على الغبره",10,"استديو «تراث عاشوراء»"],[5352,"قلي يالميمون وين والينا",6,"استديو «تراث عاشوراء»"],[5351,"نار ابدليلي تسعر ما تنطفي يا الأكبر",10,"استديو «تراث عاشوراء»"],[5350,"يمه ذكريني من تمر زفة شباب",8,"استديو «تراث عاشوراء»"],[5349,"يحسين بضمايرنا صحنا بيك آمنا",12,"استديو «تراث عاشوراء»"],[5348,"في كل زمان صرخات(اين الطالب بالثارات)",6,"استديو «المسبيات»"],[5347,"وينك يا شيال العلم يلي كفلتني",7,"استديو «المسبيات»"],[5346,"يوليدي يا مذبوح عبد الله",10,"استديو «المسبيات»"],[5345,"يبني يا جاسم انا امك عنك امشي ميسره",9,"استديو «المسبيات»"],[5344,"جينه ننشد كربلاء مضيعينها",8,"استديو «المسبيات»"],[5343,"خدر وأيتام بغربتنا من يسمع بالطف صرختنا",7,"استديو «المسبيات»"],[5342,"يا مولاتي يا فاطمة اغيثيني اغيثيني",5,"استديو «بنت الهدى2» مع علي شبر"],[5341,"بويه يا حيدر نخيتك تحضر الساعة رجيتك سقطوني",6,"استديو «بنت الهدى2» مع علي شبر"],[5340,"صبت علي مصائبأ لو أنها",10,"استديو «بنت الهدى2» مع علي شبر"],[5339,"زهراء ضلعك تكسر لو ضلعي",12,"استديو «بنت الهدى2» مع علي شبر"],[5338,"لا تلومونا على حب البتول",9,"استديو «بنت الهدى2» مع علي شبر"]]},{"id":"adheed","n":"علي العضيد","items":[[5124,"قسما بالشفع وبالوتر والفجر وليال عشر اسقي الأطفال",6],[5123,"اليوم مات جدي الرسول اليوم ماتت امي البتول",13],[5122,"الوداع الوداع يا ابن امي الوداع",6],[5121,"يالأكبر بسمك صحت يالأكبر",2],[5120,"حالة ابحزن ننظرها ونقارن مصادرها",11],[5119,"جسام آنا أمك يبني جسام داقعد جاوبني",13],[5118,"آنا ام البنين وعهدي وفيته (قراءة 2)",4],[5117,"بجاه النبي وفاطمة وعلي اتمنه ترجع يحسين إلي",16],[5116,"أنصار إلك والتاريخ يشهد علينا",17],[5115,"آنا ام البنين وعهدي وفيته (قراءة 1)",6],[5114,"محرابك لو بابك ننشدها على صوابك(يا حيدر بغيابك)",10],[5113,"رحال أم الحزن ما وقف بالسيف(علي مولى يا كرار)",5],[5112,"آه عليك يالمرتضى",3],[5111,"شمس وأقمار إجت ثوار بني عمك",17],[5110,"تناغيني تسليني يا عبد الله يا عبد الله",6],[5109,"يوم الطف صاحت زينب اللهم تقبل يا رب 2",3],[5108,"يوم الطف صاحت زينب اللهم تقبل يا رب 1",9],[5107,"يا عبد الله القلب مقطوع سباحة",3],[5106,"حين طاح الأكبر وبدره اختفى",2],[5105,"جري دمك مثل دمي يالأكبر 2",7],[5104,"جري دمك مثل دمي يالأكبر 1",9],[5103,"إجري العبرة أذكر مسلم وإجري العبرة",7],[5102,"يا شباني انهدم حيلي",12],[5101,"هاي ام البنين الطاهرة الحرة",6],[5100,"يا دار اهلك عافوني يا دار بالهم خلوني",10]]},{"id":"rumi","n":"يوسف الرومي","items":[[5679,"وزجو فيك فلسفةً من التفريق والمكر (علي أيها البركان4)",30],[5678,"وإن جلست تقول علي (علي أيها الركان3)",30],[5677,"ولأن الجبهة ناصعتٌ قد هب السيف إلى التقبيل (علي أيها البركان2)",30],[5676,"صباح محمد وحسين والزهراء والحسن (علي أيها البركان1)",30],[5675,"يا شيخ الأنصار اقدم للأحرار علمهم كيف يثور الدم (2)",45],[5674,"يا شيخ الأنصار اقدم للأحرار علمهم كيف يثور الدم (1)",39],[5673,"عاد ركب الحزن يوم الأربعين بالسبايا واليتامى (2)",36],[5672,"عاد ركب الحزن يوم الأربعين بالسبايا واليتامى (1)",44],[5671,"هود الليل بسكونه ينزع الآلام (محراب حيدر بالفجر كبر2)",27],[5670,"اسمعُ الورقاء تشدو حبك حيدر (محراب حيدر بالفجر كبر1)",41],[5669,"رتلي أيام عاشوراء صرخات زينبية من نحور فاطمية (2)",22],[5668,"رتلي أيام عاشوراء صرخات زينبية من نحور فاطمية (1)",20],[5667,"يا كربلاء زين العباد فيك دمعاً بإتقاد",46],[5666,"قد اتاكِ خبر المصير فاعقدي العزم على المسير (2)",25],[5665,"قد اتاكِ خبر المصير فاعقدي العزم على المسير (1)",19],[5664,"وازينباه صرخة وازينباه ضمي جروحي بين الضريح (2)",31],[5663,"وازينباه صرخة وازينباه ضمي جروحي بين الضريح (1)",27],[5662,"أيها السائل عن ركب الحسين يمضي إلى أين كربلاء ستجيب",41],[5661,"هلي يا دموعي وواسي فاطمة (نعي) + السلام على زينب الصابرة",39],[5660,"يكفي يا زينب ترحال من مآسي إلى أهوال+هوسات",43],[5659,"ترجل مهر عباس فضم النهر واشتمله",33],[5658,"لا تسأل عن يمنى العباس عن يسراه عن جرح الراس (2)",43],[5657,"لا تسأل عن يمنى العباس عن يسراه عن جرح الراس (1)",44]]},{"id":"hasanisa","n":"حسن عيسى","items":[[5253,"يا قبور الشهداء لك جئنا",7],[5252,"من انا حتى تسلم علي زينب",25],[5251,"ذكرى الطف اورى في قلب الرزايا",3],[5250,"ارحل بحزبك يا يزيد فكلنا جند الشهيد",12],[5249,"يا دموعي للخبايا ترجمي اقصوصة الأحزان",3],[5248,"فاز بالجنة من والاكم وهوى في النار من عاداكم",14],[5247,"آت لكم يا قبور الآل إلى الزيارة",8],[5246,"الأكبر وقع وين يا فجعة حسين",23],[5245,"يا ليلة الرزايا يا ليلة المنايا",35],[5244,"تبكيك عيني بما بليت يا أخي",28],[5243,"ما خاب من والاكم متقربا 2",30],[5242,"ما خاب من والاكم متقربا 1",21],[5241,"جاءنا ناعي ليل الأسى للإمام الشهيد",6],[5240,"ضاقت علي الوسيعة واطلب الرخصة عمي يا حسين 3",10],[5239,"ضاقت علي الوسيعة واطلب الرخصة عمي يا حسين 2",25],[5238,"ضاقت علي الوسيعة واطلب الرخصة عمي يا حسين 1",18],[5237,"وين يا حسين تروح عني لتغيب يا بعد الورح",22],[5236,"ليلة حزن ما هي ليلة اعراس 2",5],[5235,"ليلة حزن ما هي ليلة اعراس 1",40],[5234,"ناحت الأحباب لك يا داحي الباب 2",12],[5233,"ناحت الأحباب لك يا داحي الباب 1",24],[5232,"كرمكم ربي بالشهادة والقتل للأحرار عاده",38]]},{"id":"mumin","n":"صالح المؤمن","items":[[5440,"يا حسين يالإسمك لحن عشق (أغلا من الروح)",10,"استديو «يا قتيل العبرات»"],[5439,"عبد الله تشاوينه ما أسمع ونينه",8,"استديو «يا قتيل العبرات»"],[5438,"يا وليدي شنه جرى خبرني يبني اشصار (آهات محمد)",11,"استديو «يا قتيل العبرات»"],[5437,"يا قتيل العبرات انت عزم وثبات",11,"استديو «يا قتيل العبرات»"],[5436,"طولي يا ليلة الوحشة وزيدي بصوابك علي (إجيتك)",11,"استديو «يا قتيل العبرات»"],[5435,"تركت الخلق طرا في هواك (إلهي)",5,"استديو «يا قتيل العبرات»"],[5434,"من طوحو عني الظعن (حن يالأبو)",9,"استديو «إلك دمعة»"],[5433,"يا رضيعي انحب عليك وانوح",9,"استديو «إلك دمعة»"],[5432,"بعد شأترجة من بعدك (اسمع عتابي) (نثر)",8,"استديو «إلك دمعة»"],[5431,"كعبة الوفاد انت يا حسين",6,"استديو «إلك دمعة»"],[5430,"آه يابني يا تعب عمري وربايه غربتني",6,"استديو «إلك دمعة»"],[5429,"عافوني خلاني بالدمعة والنوح",6,"استديو «إلك دمعة»"],[5428,"اسد على فلك وفي يده مريخ قاني الون محمر",8,"استديو «إلك دمعة»"],[5427,"يا حسين وياك انا من الذر يا مظلوم لا تنساني يوم المحشر",5,"استديو «آلام الحسين»"],[5426,"يا قلب يتحمل آلم طيف الحبايب عن عينه غايب",10,"استديو «آلام الحسين»"],[5425,"محبوبي يلي مسافر",8,"استديو «آلام الحسين»"],[5424,"عين حسين بآخر نظرة (ملاك الآلام)",10,"استديو «آلام الحسين»"],[5423,"ابا الفضل عباس إجيتك للنهر شكايه",12,"استديو «آلام الحسين»"],[5422,"حيرني الدهر بحسين وعلي ثقل همي",14,"استديو «آلام الحسين»"],[5421,"صنوان راسك فوق الرمح و القمر",7,"استديو «آلام الحسين»"]]},{"id":"qashqash","n":"نصرات قشاقش","items":[[5784,"وين السيف اليقطع راس الكفر بحده ، حيدر وينه حيدر وينه",2,"استديو"],[5783,"أنت الشمس وضحاها والليل إذا يغشاها",9],[5782,"يا أمير المؤمنين الكون ضجّ حينما السيف بنافوخك لجّ",4],[1621,"إنني بنت طه الأمين ، أسقط القوم مني جنيني",15],[1620,"يا شهيداً صاغ للمجد شعارا",12],[1619,"يا ريح الهاب وياك وديني",14],[1618,"يا حسين بضمايرنا وصحنا بيك آمنا",3],[1617,"وانطفت شمعة جسام",10],[1616,"أمك أنا يا حسين طفلك وين دليني",2],[1615,"علي علي أنت عماد الدين",9],[1614,"بايعناك يا إمامي - يا صانع المجد",6],[1613,"أيها الراجي نجاة في غدٍ بل كل حين",3,"استديو"],[1612,"رحم الله من هلّ الدمع على حسين",4,"استديو"],[1611,"عهدا منا حتى الموت لا لن نوالي غير حيدر",5,"استديو"],[1610,"في أرضك يا طفوف",7,"استديو"],[1609,"زينب يا غريبة الله اشمصيبة",7,"استديو"],[1608,"يمه ذكريني من تمر زفة شباب",1,"استديو"]]}]);
  var latTok = 0;
  var LAT_CATB = {"basem":1,"jalil":2,"nizar":3,"akraf":88,"walid":133,"hamza":32,"abobashir":33,"hasan":34,"abothar":123,"saleh":89,"shobbar":126,"hoseini":131,"ghassan":35,"balady":122,"hkadhim":128,"hamadi":125,"abdalreda":37,"jdarazi":36,"sahwan":129,"hujayrat":130,"adheed":124,"rumi":134,"hasanisa":127,"mumin":132,"qashqash":38};
  LAT.forEach(function (r) { r.c = LAT_CATB[r.id]; });
  function latHttpText(url) {
    var H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
    if (H && H.get) {
      return H.get({ url: url, responseType: "text", headers: { "Referer": LAT_HOME } }).then(function (r) {
        if (!r || r.status < 200 || r.status >= 300) throw new Error("http " + (r && r.status));
        return typeof r.data === "string" ? r.data : "";
      });
    }
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.text(); });
  }
  function latFind(html) {
    var u = "", m = /(?:https?:)?\/\/(?:www\.)?yahosein\.com\/latom\/sound-mp3\/[A-Za-z0-9_\-\/.%]{1,200}?\.mp3/i.exec(html);
    if (m) { u = m[0]; if (u.indexOf("//") === 0) u = "https:" + u; u = u.replace(/^http:/i, "https:"); }
    else {
      m = /["'(=\s]((?:\.\/|\/latom\/)?sound-mp3\/[A-Za-z0-9_\-\/.%]{1,200}?\.mp3)/i.exec(html);
      if (m) { var p = m[1].replace(/^\.\//, ""); u = p.indexOf("/latom/") === 0 ? "https://www.yahosein.com" + p : LAT_HOME + p; }
    }
    return u && trustedUrl(u) ? u : "";
  }
  function latCache(id, url) {
    try {
      var o = JSON.parse(localStorage.getItem("latres") || "{}"); if (!o || typeof o !== "object" || Array.isArray(o)) o = {};
      if (url === undefined) { var c = o[id]; return typeof c === "string" && /\.mp3$/i.test(c) && trustedUrl(c) ? c : ""; }
      o[id] = url; var ks = Object.keys(o); if (ks.length > 800) ks.slice(0, ks.length - 800).forEach(function (k) { delete o[k]; });
      localStorage.setItem("latres", JSON.stringify(o));
    } catch (e) {}
    return "";
  }
  function latResolve(r, it) {
    if (r.direct && it[0] >= 17371 && it[0] <= 17420) return Promise.resolve(r.direct.base + (it[0] - r.direct.off) + ".mp3");
    var c = latCache(it[0]); if (c) return Promise.resolve(c);
    return latHttpText(LAT_HOME + "index.php?file=" + it[0]).then(function (html) {
      var u = latFind(String(html).slice(0, 400000)); if (!u) throw new Error("no link");
      latCache(it[0], u); return u;
    });
  }
  function latItems(r) { return r.items; }
  function latName(it) { return it[1] || "لطمية"; }
  function renderLat(host) {
    host = host || viewEl;
    var q = el("input", "search"); q.type = "search"; q.placeholder = "ابحث عن رادود أو لطمية...";
    var box = el("div"); host.appendChild(q); host.appendChild(box);
    var st = { r: null, shown: 100 };
    function playIt(r, list, i, fresh) {
      var it = list[i], tok = ++latTok;
      audGet("lat", r.id, it[0]).then(function (bl) {
        if (bl) return URL.createObjectURL(bl);
        toast("جاري التحضير…");
        return latResolve(r, it);
      }).then(function (src) {
        if (tok !== latTok) return;
        playerLoad({
          src: src, fresh: !!fresh, rk: "l:" + r.id + ":" + it[0], title: latName(it) + " (" + it[2] + " د)", artist: r.n,
          next: function () { if (i + 1 < list.length) playIt(r, list, i + 1, true); },
          prev: function () { if (i > 0) playIt(r, list, i - 1, true); }
        });
        if (PL.a) PL.a.onerror = function () { toast("تعذّر تشغيل المقطع. قد يمنع الموقع التشغيل من التطبيق أو الإنترنت ضعيف."); };
      }, function () { if (tok === latTok) toast("تعذّر الوصول لرابط الصوت. تحقق من الإنترنت وجرّب مرة ثانية."); });
    }
    function drawR(r) {
      box.textContent = "";
      var allItems = latItems(r);
      var back = el("button", "chip", "← الرواديد"); back.onclick = function () { st.r = null; draw(); }; box.appendChild(back);
      box.appendChild(el("div", "fsec", r.n + " (" + allItems.length + ")"));
      var t = norm(q.value.trim());
      var list = allItems.filter(function (it) { return !t || norm(latName(it)).indexOf(t) !== -1; });
      var wrap = el("div", "list");
      list.slice(0, st.shown).forEach(function (it, i) {
        var row = el("div", "hf-row");
        var pl = el("button", "chip hf-yes", "▶"); pl.onclick = function () { playIt(r, list, i, false); };
        var mid = el("div", "hf-mid"); mid.appendChild(el("div", "hf-t", latName(it) + (it[2] ? " (" + it[2] + " د)" : "") + (it[1] ? "" : " #" + it[0]) + (it[3] ? " · " + it[3] : "")));
        var bar = el("span", "dlbar"), fill = el("i"); bar.appendChild(fill); bar.hidden = true; mid.appendChild(bar);
        var dl = el("button", "chip", "⬇ تنزيل");
        function paint() { audGet("lat", r.id, it[0]).then(function (bl) {
          dl.textContent = bl ? "🗑 حذف التنزيل" : "⬇ تنزيل";
          dl.onclick = bl ? function () { idbDo("readwrite", function (s) { return s.delete(audKey("lat", r.id, it[0])); }).then(paint); } : download;
        }); }
        function download() {
          if (!confirm("تنزيل «" + latName(it) + "» (" + it[2] + " د)؟ يفضّل واي فاي.")) return;
          dl.disabled = true; dl.textContent = "…"; fill.style.width = "0%"; bar.hidden = false;
          var ctl = new AbortController(), stall = setTimeout(function () { ctl.abort(); }, 45000);
          function viaFetch(u) {
            return fetch(httpsOnly(u), { signal: ctl.signal }).then(function (rs) {
              if (!rs.ok) throw new Error("http " + rs.status);
              var total = parseInt(rs.headers.get("content-length") || "0", 10), got = 0, chunks = [];
              if (!rs.body || !rs.body.getReader) return rs.blob();
              var rd = rs.body.getReader();
              function pump() {
                return rd.read().then(function (x) {
                  clearTimeout(stall); stall = setTimeout(function () { ctl.abort(); }, 45000);
                  if (x.done) { if (total && got !== total) throw new Error("incomplete"); return new Blob(chunks, { type: "audio/mpeg" }); }
                  chunks.push(x.value); got += x.value.length;
                  if (total) { var p = Math.min(100, Math.round(100 * got / total)); fill.style.width = p + "%"; dl.textContent = p + "%"; }
                  else dl.textContent = (got / 1048576).toFixed(1) + " MB";
                  return pump();
                });
              }
              return pump();
            });
          }
          // إن منع الموقع التنزيل من داخل الصفحة (CORS) نستعمل طلب الجهاز المباشر؛ يحمّل الملف دفعة واحدة فنحدّه بالمقاطع المتوسطة
          function viaNative(u) {
            var H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
            if (!H || !H.get || it[2] > 60) throw new Error("no native");
            dl.textContent = "…"; fill.style.width = "100%";
            return H.get({ url: httpsOnly(u), responseType: "blob", headers: { "Referer": LAT_HOME }, readTimeout: 120000, connectTimeout: 30000 }).then(function (rs) {
              if (!rs || rs.status < 200 || rs.status >= 300 || typeof rs.data !== "string" || rs.data.length < 1000) throw new Error("http " + (rs && rs.status));
              return new Blob([b64Blob(rs.data)], { type: "audio/mpeg" });
            });
          }
          latResolve(r, it).then(function (u) {
            if (it[2] <= 60) { var nh = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp; if (nh && nh.get) return viaNative(u).catch(function () { return viaFetch(u); }); }
            return viaFetch(u);
          }).then(function (bl) {
            return idbDo("readwrite", function (s) { return s.put(bl, audKey("lat", r.id, it[0])); });
          }).then(function () { toast("تم التنزيل"); }, function () { toast(it[2] > 60 ? "المقطع طويل (" + it[2] + " د) وما ينزّل بهالطريقة. يمكنك الاستماع مباشرة." : "تعذّر التنزيل. يمكنك الاستماع مباشرة."); })
            .then(function () { clearTimeout(stall); dl.disabled = false; bar.hidden = true; paint(); });
        }
        paint();
        [pl, mid, dl].forEach(function (x) { row.appendChild(x); }); wrap.appendChild(row);
      });
      if (!list.length) wrap.appendChild(el("div", "empty", "ما لقينا نتيجة"));
      box.appendChild(wrap);
      if (list.length > st.shown) {
        var more = el("button", "chip", "عرض المزيد (" + (list.length - st.shown) + " متبقي)");
        more.onclick = function () { st.shown += 100; drawR(r); };
        box.appendChild(more);
      }
    }
    function draw() {
      if (st.r) { drawR(st.r); return; }
      box.textContent = "";
      var t = norm(q.value.trim());
      var m = LAT.filter(function (r) { return !t || norm(r.n).indexOf(t) !== -1 || latItems(r).some(function (it) { return norm(latName(it)).indexOf(t) !== -1; }); });
      if (!m.length) { box.appendChild(el("div", "empty", "ما لقينا نتيجة")); return; }
      var list = el("div", "list");
      m.forEach(function (r) {
        var b = el("button", "row"); b.appendChild(el("span", null, r.n + " (" + latItems(r).length + ")")); b.appendChild(el("span", "chev", "‹"));
        b.onclick = function () { st.r = r; drawR(r); };
        list.appendChild(b);
      });
      box.appendChild(list);
    }
    q.addEventListener("input", function () { st.shown = 100; draw(); });
    draw();
  }

  /* ---------------- التقويم الهجري والمناسبات ---------------- */
  var HM = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "شهر رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
  var WD = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  var hfmt = null;
  function parseStarts(o) {
    var out = [];
    Object.keys(o || {}).forEach(function (k) {
      var m = /^(\d{4})-(\d{1,2})$/.exec(k), g = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(o[k]));
      if (m && g) out.push({ y: +m[1], m: +m[2], t: new Date(+g[1], +g[2] - 1, +g[3]).getTime() });
    });
    out.sort(function (a, b) { return a.t - b.t; });
    return out;
  }
  /* اليوم الهجري الفلكي (أم القرى) كما يحسبه الجهاز */
  function umq(date) {
    if (!hfmt) { try { hfmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" }); } catch (e) { hfmt = null; } }
    if (!hfmt) return null;
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12), o = {};
    hfmt.formatToParts(d).forEach(function (p) { if (p.type === "day" || p.type === "month" || p.type === "year") o[p.type] = parseInt(p.value, 10); });
    return o;
  }
  /* آخر شهر أُعلنت بدايته (month_starts) قبل هذا التاريخ أو فيه */
  function officialAt(date) {
    if (!MS || !MS.length) return null;
    var t = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(), best = null;
    MS.forEach(function (s) { if (s.t <= t) best = s; });
    return best;
  }
  /* كم يوماً يختلف الحساب الفلكي عن البداية المعلنة؛ يبقى الفرق معتمداً إلى أن تُضاف بداية أحدث */
  function officialShift(s) {
    if (!s) return 0;
    for (var k = -3; k <= 3; k++) { var h = umq(addDays(new Date(s.t), k)); if (h && h.year === s.y && h.month === s.m && h.day === 1) return k; }
    return 0;
  }
  /* ضبط المستخدم (−1/+1) مربوط بالبداية المعلنة وقت ضبطه، حتى لا يُحسب التصحيح مرتين */
  function adjBase(date) { var s = officialAt(date); return s ? s.y + "-" + s.m : ""; }
  function hAdj(date) {
    try {
      if ((localStorage.getItem("hijriAdjBase") || "") !== adjBase(date || new Date())) return 0;
      return parseInt(localStorage.getItem("hijriAdj") || "0", 10) || 0;
    } catch (e) { return 0; }
  }
  function hSet(n) { try { localStorage.setItem("hijriAdj", String(n)); localStorage.setItem("hijriAdjBase", adjBase(new Date())); } catch (e) {} }
  function hijriOf(date) { return umq(addDays(date, officialShift(officialAt(date)) + hAdj(date))); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function occOn(m, d) { return OCC.filter(function (o) { return o.m === m && o.d === d; }); }
  function firstOfMonth(today, h) { return addDays(today, -(h.day - 1)); }
  function nextMonthStart(first) {
    for (var n = 28; n <= 31; n++) { var x = addDays(first, n), hx = hijriOf(x); if (hx && hx.day === 1) return x; }
    return addDays(first, 30);
  }
  function prevMonthStart(first) {
    for (var n = 28; n <= 31; n++) { var x = addDays(first, -n), hx = hijriOf(x); if (hx && hx.day === 1) return x; }
    return addDays(first, -30);
  }
  function upcoming(today, days) {
    var out = [];
    for (var i = 0; i <= days; i++) {
      var dt = addDays(today, i), h = hijriOf(dt); if (!h) break;
      occOn(h.month, h.day).forEach(function (o) { out.push({ dt: dt, h: h, o: o, left: i }); });
    }
    return out;
  }
  function renderCal() {
    titleEl.textContent = "📅 التقويم والمناسبات";
    var today = new Date(), th = hijriOf(today);
    if (!th) { viewEl.appendChild(el("div", "empty", "هذا الجهاز لا يدعم التقويم الهجري.")); return; }
    var head = el("div", "cal-head");
    head.appendChild(el("div", "cal-d", WD[today.getDay()] + " " + th.day + " " + HM[th.month - 1] + " " + th.year + "هـ"));
    head.appendChild(el("div", "cal-g", today.toLocaleDateString("ar-IQ", { day: "numeric", month: "long", year: "numeric" })));
    var te = occOn(th.month, th.day);
    te.forEach(function (o) { head.appendChild(el("div", "cal-today " + o.k, "اليوم: " + o.t)); });
    viewEl.appendChild(head);

    var cur = firstOfMonth(today, th);
    var adjRow = el("div", "cal-adj");
    adjRow.appendChild(el("span", null, "ضبط اليوم الهجري (حسب رؤية الهلال):"));
    var mi = el("button", "chip", "−1"), pl = el("button", "chip", "+1"), val = el("span", "cal-av", (hAdj() > 0 ? "+" : "") + hAdj());
    mi.onclick = function () { hSet(hAdj() - 1); render(); };
    pl.onclick = function () { hSet(hAdj() + 1); render(); };
    adjRow.appendChild(mi); adjRow.appendChild(val); adjRow.appendChild(pl);
    viewEl.appendChild(adjRow);
    var off = officialAt(today);
    if (off) viewEl.appendChild(el("div", "ainote", "التاريخ معدّل حسب إعلان " + (DATA.month_starts_src || "مكتب المرجعية") + " لبداية " + HM[off.m - 1] + " " + off.y + "هـ."));

    var gridBox = el("div", "cal-box"), detail = el("div", "cal-detail");
    viewEl.appendChild(gridBox); viewEl.appendChild(detail);
    function drawMonth() {
      gridBox.textContent = "";
      var h1 = hijriOf(cur);
      var nav = el("div", "cal-nav");
      var pv = el("button", "chip", "›"), nx = el("button", "chip", "‹");
      pv.onclick = function () { cur = prevMonthStart(cur); drawMonth(); detail.textContent = ""; };
      nx.onclick = function () { cur = nextMonthStart(cur); drawMonth(); detail.textContent = ""; };
      nav.appendChild(pv); nav.appendChild(el("div", "cal-mt", HM[h1.month - 1] + " " + h1.year + "هـ")); nav.appendChild(nx);
      gridBox.appendChild(nav);
      var g = el("div", "cal-grid");
      WD.forEach(function (w) { g.appendChild(el("div", "cal-w", w.slice(0, 3))); });
      for (var i = 0; i < cur.getDay(); i++) g.appendChild(el("div", "cal-c empty"));
      var n = nextMonthStart(cur), len = Math.round((n - cur) / 86400000);
      for (var d = 1; d <= len; d++) (function (d) {
        var dt = addDays(cur, d - 1), oc = occOn(h1.month, d);
        var isT = dt.toDateString() === today.toDateString();
        var c = el("button", "cal-c" + (isT ? " today" : "") + (oc.length ? " has " + oc[0].k : ""));
        c.appendChild(el("b", null, String(d)));
        c.appendChild(el("small", null, String(dt.getDate())));
        c.onclick = function () {
          detail.textContent = "";
          detail.appendChild(el("div", "fsec", d + " " + HM[h1.month - 1] + " " + h1.year + "هـ — " + dt.toLocaleDateString("ar-IQ", { day: "numeric", month: "long" })));
          if (!oc.length) detail.appendChild(el("div", "favempty", "لا توجد مناسبة مسجّلة لهذا اليوم."));
          oc.forEach(function (o) { detail.appendChild(el("div", "cal-ev " + o.k, o.t)); });
        };
        g.appendChild(c);
      })(d);
      gridBox.appendChild(g);
    }
    drawMonth();
    var up = upcoming(today, 45);
    viewEl.appendChild(el("div", "fsec", "⏳ المناسبات القادمة (45 يوماً)"));
    if (!up.length) viewEl.appendChild(el("div", "favempty", "لا توجد مناسبات قريبة."));
    up.forEach(function (u) {
      var r = el("div", "cal-up " + u.o.k);
      r.appendChild(el("div", "cal-ut", u.o.t));
      r.appendChild(el("div", "cal-us", u.h.day + " " + HM[u.h.month - 1] + " — " + (u.left === 0 ? "اليوم" : u.left === 1 ? "غداً" : "بعد " + u.left + " يوماً")));
      viewEl.appendChild(r);
    });
    viewEl.appendChild(el("div", "ainote", (DATA.occasions_note || "") + " اليوم الهجري محسوب بالتقويم الفلكي، فاضبطه بـ(−1/+1) ليوافق رؤية الهلال عندكم."));
  }

  /* ---------------- المسبحة ---------------- */
  var TSB = [
    { n: "تسبيح الزهراء (ع)", seq: [["الله أكبر", 34], ["الحمد لله", 33], ["سبحان الله", 33]] },
    { n: "سبحان الله", seq: [["سبحان الله", 100]] },
    { n: "الحمد لله", seq: [["الحمد لله", 100]] },
    { n: "الله أكبر", seq: [["الله أكبر", 100]] },
    { n: "لا إله إلا الله", seq: [["لا إله إلا الله", 100]] },
    { n: "أستغفر الله", seq: [["أستغفر الله", 100]] },
    { n: "اللهم صلِّ على محمد وآل محمد", seq: [["اللهم صلِّ على محمد وآل محمد", 100]] },
    { n: "حرّة (بدون هدف)", seq: [["", 0]] }
  ];
  function tsGet() {
    try { var o = JSON.parse(localStorage.getItem("tasbih") || "null"); if (o && typeof o.c === "number") return o; } catch (e) {}
    return { m: 0, st: 0, c: 0, tot: 0 };
  }
  function tsSet(o) { try { localStorage.setItem("tasbih", JSON.stringify(o)); } catch (e) {} }
  function tsCustom() {
    try {
      var c = JSON.parse(localStorage.getItem("tscustom") || "[]");
      return Array.isArray(c) ? c.filter(function (x) { return x && typeof x.n === "string" && x.n && typeof x.g === "number"; }).slice(0, 30) : [];
    } catch (e) { return []; }
  }
  function tsAll() {
    return TSB.concat(tsCustom().map(function (x) { return { n: x.n, seq: [[x.n, x.g]], custom: true }; }));
  }
  function renderTasbih() {
    titleEl.textContent = "المسبحة";
    var ALL = tsAll();
    var S = tsGet();
    if (!ALL[S.m] || !ALL[S.m].seq[S.st]) { S = { m: 0, st: 0, c: 0, tot: S.tot || 0 }; }
    var box = el("div", "tsb2");

    var card = el("div", "tcard");
    var cn = el("div", "tcn");
    var big = el("span", "tbig", "0"), of = el("span", "tof", "");
    cn.appendChild(of); cn.appendChild(big);
    var name = el("div", "tname2", "");
    card.appendChild(cn); card.appendChild(name);
    box.appendChild(card);
    var tot = el("div", "tgoal", "");
    box.appendChild(tot);

    var mid = el("div", "tmid");
    var snd = el("button", "tsmall", "");
    var cnt = el("button", "tbtn2");
    cnt.innerHTML = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10l5.2 1.2a2 2 0 0 1 1.5 2.300L18 18a3 3 0 0 1-3 2.500h-3.300a3 3 0 0 1-2.400-1.200L6 15.500a1.500 1.500 0 0 1 2.400-1.800L9 14.300"/></svg><span>اضغط هنا</span>';
    var rs = el("button", "tsmall", "↺");
    rs.setAttribute("aria-label", "تصفير");
    snd.setAttribute("aria-label", "الاهتزاز");
    mid.appendChild(snd); mid.appendChild(cnt); mid.appendChild(rs);
    box.appendChild(mid);

    var chips = el("div", "tchips");
    var addb = el("button", "tchip tplus", "+");
    chips.appendChild(addb);
    box.appendChild(chips);
    var form = el("div", "tform"); form.hidden = true;
    var fn = el("input", "search"); fn.type = "text"; fn.maxLength = 60; fn.placeholder = "اسم الذكر";
    var fg = el("input", "search"); fg.type = "number"; fg.min = 1; fg.max = 100000; fg.placeholder = "العدد المطلوب (اختياري)";
    var fs = el("button", "chip on", "✓ إضافة");
    form.appendChild(fn); form.appendChild(fg); form.appendChild(fs);
    box.appendChild(form);
    viewEl.appendChild(box);

    var vibOn = true;
    try { vibOn = localStorage.getItem("tsvib") !== "0"; } catch (e) {}
    function buzz(ms) { if (vibOn && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }
    function drawChips() {
      Array.prototype.slice.call(chips.querySelectorAll(".tchip:not(.tplus)")).forEach(function (n) { n.remove(); });
      ALL.forEach(function (t, i) {
        var c = el("button", "tchip" + (i === S.m ? " on" : ""), t.n);
        c.onclick = function () { S.m = i; S.st = 0; S.c = 0; drawChips(); paint(); };
        if (t.custom) {
          var x = el("span", "tx", "×");
          x.onclick = function (ev) {
            ev.stopPropagation();
            if (!window.confirm("حذف «" + t.n + "»؟")) return;
            var cu = tsCustom(); cu.splice(i - TSB.length, 1);
            try { localStorage.setItem("tscustom", JSON.stringify(cu)); } catch (e) {}
            if (S.m === i) { S.m = 0; S.st = 0; S.c = 0; }
            else if (S.m > i) S.m--;
            ALL = tsAll(); drawChips(); paint();
          };
          c.appendChild(x);
        }
        chips.insertBefore(c, addb);
      });
    }
    function paint() {
      var t = ALL[S.m], q = t.seq[S.st];
      name.textContent = q[0] || (t.n);
      big.textContent = S.c;
      of.textContent = q[1] ? "/ " + q[1] : "";
      var p = q[1] ? Math.min(100, Math.round(100 * S.c / q[1])) : 0;
      cnt.style.setProperty("--p", p + "%");
      tot.textContent = (t.seq.length > 1 ? "المرحلة " + (S.st + 1) + " من " + t.seq.length + " — " : "") + "المجموع الكلي: " + S.tot;
      snd.textContent = vibOn ? "📳" : "🔇";
      tsSet(S);
    }
    cnt.onclick = function () {
      var q = ALL[S.m].seq[S.st];
      S.c++; S.tot++;
      if (q[1] && S.c >= q[1]) {
        buzz([120, 60, 120]);
        if (S.st < ALL[S.m].seq.length - 1) { S.st++; S.c = 0; toast("المرحلة التالية: " + ALL[S.m].seq[S.st][0]); }
        else { toast("اكتمل التسبيح ✓"); S.c = 0; S.st = 0; }
      } else buzz(15);
      paint();
    };
    rs.onclick = function () { if (S.c > 0 && !confirm("تصفير العداد؟")) return; S.c = 0; S.st = 0; paint(); };
    snd.onclick = function () { vibOn = !vibOn; try { localStorage.setItem("tsvib", vibOn ? "1" : "0"); } catch (e) {} paint(); };
    addb.onclick = function () { form.hidden = !form.hidden; if (!form.hidden) fn.focus(); };
    fs.onclick = function () {
      var n = fn.value.trim(), g = Math.floor(+fg.value || 0);
      if (!n) { toast("اكتب اسم الذكر"); return; }
      if (g < 0 || g > 100000) { toast("العدد غير صالح"); return; }
      var cu = tsCustom(); if (cu.length >= 30) { toast("الحد الأقصى 30 ذكراً مخصصاً"); return; } cu.push({ n: n, g: g });
      try { localStorage.setItem("tscustom", JSON.stringify(cu)); } catch (e) {}
      ALL = tsAll(); S.m = ALL.length - 1; S.st = 0; S.c = 0;
      fn.value = ""; fg.value = ""; form.hidden = true;
      drawChips(); paint();
    };
    drawChips(); paint();
  }

  /* ---------------- الرئيسية ---------------- */
  function renderMine() {
    titleEl.textContent = "✍️ أذكاري";
    var m = getMine().sort(function (x, y) { return (y.t || 0) - (x.t || 0); });
    var add = el("button", "chip on", "＋ إضافة دعاء / ذكر");
    add.onclick = function () { go({ type: "mineEdit" }); };
    var tl = el("div", "reader-tools"); tl.appendChild(add); viewEl.appendChild(tl);
    if (!m.length) {
      var em = el("div", "favempty");
      em.appendChild(el("div", "fe-i", "✍️"));
      em.appendChild(el("div", "fe-t", "لا توجد أذكار محفوظة بعد"));
      em.appendChild(el("div", "fe-s", "احفظ أدعيتك وأذكارك هنا لتجدها بسهولة في أي وقت."));
      viewEl.appendChild(em);
      return;
    }
    var list = el("div", "list");
    m.forEach(function (x) { list.appendChild(itemRow("my:" + x.id)); });
    viewEl.appendChild(list);
  }

  function renderMineEdit(v) {
    var cur = v.id ? getMine().filter(function (x) { return x.id === v.id; })[0] : null;
    titleEl.textContent = cur ? "تعديل" : "إضافة دعاء / ذكر";
    viewEl.appendChild(el("div", "flab", "العنوان"));
    var ti = el("input", "search"); ti.type = "text"; ti.maxLength = 120;
    ti.placeholder = "عنوان الدعاء"; ti.value = cur ? cur.title : "";
    viewEl.appendChild(ti);
    viewEl.appendChild(el("div", "flab", "النص"));
    var tx = el("textarea", "bk-ta"); tx.style.minHeight = "280px";
    tx.placeholder = "اكتب نص الدعاء أو الذكر هنا..."; tx.value = cur ? cur.text : "";
    viewEl.appendChild(tx);
    var sv = el("button", "chip on", "✓ حفظ");
    sv.onclick = function () {
      var t = ti.value.trim(), body = tx.value.replace(/\s+$/, "");
      if (!t) { toast("اكتب عنواناً"); return; }
      if (!body.trim()) { toast("اكتب النص"); return; }
      if (body.length > MINE_MAX) { toast("النص طويل جداً (الحد " + MINE_MAX + " حرف)"); return; }
      var m = getMine();
      if (cur) {
        m.forEach(function (x) { if (x.id === cur.id) { x.title = t; x.text = body; x.t = Date.now(); } });
      } else {
        m.push({ id: Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), title: t, text: body, t: Date.now() });
      }
      setMine(m); syncMine(); buildIndex();
      if (mineFail) return;
      toast("تم الحفظ");
      stack.pop(); render(); window.scrollTo(0, 0);
    };
    var wrap = el("div", "reader-tools"); wrap.appendChild(sv); viewEl.appendChild(wrap);
  }

  /* ---------- بطاقة التعزية (من مناسبات التقويم التي فيها الحقل c) ---------- */
  function condClosed() { try { return String(localStorage.getItem("condX") || "").split("\n"); } catch (e) { return []; } }
  function condNow() {
    try {
      var now = new Date(), cands = [{ dt: now, night: false }], closed = condClosed();
      if (now.getHours() >= 17) cands.push({ dt: addDays(now, 1), night: true });
      for (var i = 0; i < cands.length; i++) {
        var h = hijriOf(cands[i].dt); if (!h) continue;
        var hit = occOn(h.month, h.day);
        if (h.day === 29) { var nx = hijriOf(addDays(cands[i].dt, 1)); if (nx && nx.day === 1) hit = hit.concat(occOn(h.month, 30)); }  // شهر ناقص: مناسبة يوم 30 تُذكر في آخر يوم
        if (h.month === 2 && h.day === 30) hit = hit.concat(occOn(2, 29));   // شهادة الإمام الرضا (ع) «آخر صفر»
        hit = hit.filter(function (o) { return o.c; });
        if (!hit.length) continue;
        var o = hit[0], dt = cands[i].dt, key = dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate() + "|" + o.c;
        if (closed.indexOf(key) < 0) return { o: o, night: cands[i].night, key: key, h: h };
      }
    } catch (e) {}
    return null;
  }
  function condCard() {
    if (!cfg.cond || !cfg.cond.on) return null;
    var c = condNow(); if (!c) return null;
    var box = el("div", "condcard");
    var x = el("button", "condx", "✕"); x.setAttribute("aria-label", "إغلاق");
    x.onclick = function () {
      try { localStorage.setItem("condX", condClosed().concat(c.key).slice(-6).join("\n")); } catch (e) {}
      if (box.parentNode) box.parentNode.removeChild(box);
    };
    box.appendChild(x);
    box.appendChild(el("div", "condh", "تعزية"));
    box.appendChild(el("div", "condt", "أعظم الله أجورنا وأجوركم بمصابنا ب" + c.o.c));
    var sub = (c.night ? "ليلة " : "ذكرى ") + (/رسول الله/.test(c.o.c) ? "وفاة " : "شهادة ") + c.o.c + " — " + c.h.day + " " + HM[c.h.month - 1];
    if (c.o.r || /على رواية/.test(c.o.t)) sub += " (على رواية)";
    box.appendChild(el("div", "conds", sub));
    return box;
  }

  function renderHome() {
    titleEl.textContent = "أدعية وزيارات";
    var hh = new Date().getHours();
    var gr = hh < 5 ? "ليلة مباركة" : hh < 12 ? "صباح الخير" : hh < 17 ? "نهارك سعيد" : hh < 20 ? "مساء الخير" : "ليلة مباركة";
    viewEl.appendChild(el("div", "bigh", gr));
    viewEl.appendChild(el("div", "bigs", "تقبّل الله أعمالكم"));
    var cc = condCard(); if (cc) viewEl.appendChild(cc);
    var search = el("input", "search");
    search.type = "search";
    search.placeholder = "ابحث: كميل، عاشوراء، الثقلين...";
    search.value = query;
    search.setAttribute("enterkeyhint", "search");
    viewEl.appendChild(search);

    var box = el("div");
    viewEl.appendChild(box);

    function draw() {
      box.textContent = "";
      var q = norm(query.trim());
      if (q) {
        var keys = Object.keys(ITEMS).filter(function (k) { return has(INDEX[k], q); });
        var bh = BINDEX.filter(function (x) { return has(x.n, q); }).slice(0, 30);
        var bks = BOOKS.filter(function (b) {
          return has(norm(b.title + " " + (b.author || "") + " " + (b.desc || "")), q) ||
            (b.volumes || []).some(function (v) { return has(norm(v.title || ""), q); });
        }).slice(0, 12);
        if (!keys.length && !bh.length && !bks.length) { box.appendChild(el("div", "empty", "ما لقينا نتيجة")); return; }
        if (bks.length) {
          box.appendChild(el("div", "sec", "الكتب"));
          var bl = el("div", "list");
          bks.forEach(function (b) { bl.appendChild(bookRow(b, function () {})); });
          box.appendChild(bl);
          if (keys.length || bh.length) box.appendChild(el("div", "sec", "الأدعية والنصوص"));
        }
        var list = el("div", "list");
        keys.forEach(function (k) { list.appendChild(itemRow(k)); });
        bh.forEach(function (x) {
          var b = el("button", "row");
          b.appendChild(el("span", null, "📚 " + x.book + " — " + x.title));
          b.appendChild(el("span", "chev", "‹"));
          b.onclick = function () { go({ type: "book", id: x.id, jump: x.i }); };
          list.appendChild(b);
        });
        box.appendChild(list);
        return;
      }
      var last = lastRead();
      var li = getLastItem();
      var cfg = homeCfg(), SEC = {};
      box.className = "hmode-" + cfg.mode;
      SEC.ask = function () {
        var a = el("button", "askhome");
        a.appendChild(el("span", "ah-arch"));
        a.appendChild(el("span", "ah-orn", "✦ ❖ ✦"));
        a.appendChild(el("span", "ah-t", "اسأل مكتبتي"));
        a.appendChild(el("span", "ah-s", "فتّش في تراث أهل البيت (عليهم السلام)"));
        a.appendChild(el("span", "ah-f", "🔍 الكتب · الأحاديث · الأدعية والزيارات"));
        a.onclick = function () { go({ type: "ask" }); };
        box.appendChild(a);
      };
      SEC.resume = function () {
      var rcards = [];
      if (last) {
        var rb = el("button", "resume");
        rb.appendChild(el("span", "rt", "📖 تابع القراءة"));
        rb.appendChild(el("span", "rn", last.book.title));
        rb.appendChild(el("span", "rp", last.chTitle + (last.pct ? " — \u2066" + last.pct + "%\u2069" : "")));
        rb.onclick = function () { openBook(last.book.id); };
        rcards.push({ t: last.t || 0, n: rb });
      }
      if (li) {
        var ib = el("button", "resume");
        var ipct = (li.pct > 0 && li.pct < 98) ? li.pct : 0;
        ib.appendChild(el("span", "rt", "📖 تابع القراءة"));
        ib.appendChild(el("span", "rn", ITEMS[li.k].title));
        ib.appendChild(el("span", "rp", ipct ? "\u2066" + ipct + "%\u2069" : (isRead(li.k) ? "✓ قرأتها" : "اضغط للمتابعة")));
        ib.onclick = function () { go({ type: "item", key: li.k, restore: ipct }); };
        rcards.push({ t: li.t, n: ib });
      }
      rcards.sort(function (a, b) { return b.t - a.t; }).forEach(function (c) { box.appendChild(c.n); });
      };
      SEC.mine = function () {
      var mc = el("button", "resume");
      mc.appendChild(el("span", "rt", "✍️ أذكاري"));
      mc.appendChild(el("span", "rn", getMine().length ? getMine().length + " محفوظ" : "أضف أدعيتك وأذكارك"));
      mc.appendChild(el("span", "rp", "نصوص تكتبها بنفسك وتقرأها بأي وقت"));
      mc.onclick = function () { go({ type: "mine" }); };
      box.appendChild(mc);
      };
      SEC.hadith = function () {
      var hcat = CATS.filter(function (c) { return c.id === "c7"; })[0];
      var hks = hcat ? hcat.keys.filter(function (k) { return ITEMS[k]; }) : [];
      if (hks.length) {
        var hk = hks[Math.floor(Date.now() / 86400000) % hks.length], hi = ITEMS[hk];
        var hw = el("div", "hday");
        hw.appendChild(el("div", "hd-h", "🌿 حديث اليوم"));
        var hbody = el("button", "hd-b");
        hbody.appendChild(el("div", "hd-t", hi.title));
        var htx = hi.text.length > 170 ? hi.text.slice(0, 170).replace(/\s+\S*$/, "") + "…" : hi.text;
        hbody.appendChild(el("div", "hd-x", htx));
        if (hi.source) hbody.appendChild(el("div", "hd-s", hi.source));
        hbody.onclick = function () { go({ type: "item", key: hk }); };
        var hfull = hi.title + "\n\n" + hi.text + (hi.source ? "\n\nالمصدر: " + hi.source : "");
        var hrow = el("div", "hd-r");
        var hc = el("button", "chip", "نسخ"), hs = el("button", "chip", "مشاركة");
        hc.onclick = function () { copyText(hfull); };
        hs.onclick = function () {
          if (navigator.share) navigator.share({ title: hi.title, text: hfull }).catch(function () {});
          else copyText(hfull);
        };
        hrow.appendChild(hc); hrow.appendChild(hs);
        hw.appendChild(hbody); hw.appendChild(hrow);
        box.appendChild(hw);
      }
      };
      SEC.daily = function () {
      var dks = Object.keys(ITEMS);
      if (dks.length && !last && !li) {
        var dn = Math.floor(Date.now() / 86400000);
        var dk = dks[dn % dks.length];
        var dc = el("button", "resume daily");
        dc.appendChild(el("span", "rt", "✨ من أدعيتنا اليوم"));
        dc.appendChild(el("span", "rn", ITEMS[dk].title));
        dc.appendChild(el("span", "rp", "اضغط للقراءة"));
        dc.onclick = function () { go({ type: "item", key: dk }); };
        box.appendChild(dc);
      }
      };
      SEC.cats = function () {
      box.appendChild(el("div", "sec", "الأقسام"));
      var grid = el("div", "hlist");
      CATS.forEach(function (c) {
        if (c.parent) return;
        var n = c.keys.length + CATS.reduce(function (m, x) { return m + (x.parent === c.id ? x.keys.length : 0); }, 0);
        var b = el("button", "hcard");
        b.appendChild(el("span", "hbadge", c.icon));
        var tx = el("span", "htx");
        tx.appendChild(el("span", "hnm", c.name));
        tx.appendChild(el("span", "hct", n + " عنوان"));
        b.appendChild(tx);
        b.appendChild(el("span", "hchev", "‹"));
        b.setAttribute("data-i", c.id);
        b.onclick = function () { go({ type: "cat", id: c.id }); };
        grid.appendChild(b);
      });
      applyOrd(grid, cfg.catOrd);
      box.appendChild(grid);
      };
      SEC.tools = function () {
      box.appendChild(el("div", "sec", "أدوات"));
      var tools = el("div", "hgrid");
      function tile(ic, nm, ct, fn) {
        var t = el("button", "htile");
        t.appendChild(el("span", "hbadge", ic));
        t.appendChild(el("span", "hnm", nm));
        t.appendChild(el("span", "hct", ct));
        t.setAttribute("data-i", nm);
        t.onclick = fn;
        tools.appendChild(t);
      }
      tile("🕌", "عباداتي", ibList().length ? ibList().length + " عبادة" : "دفترك اليومي", function () { go({ type: "ibadat" }); });
      tile("🕋", "مواقيت الصلاة", "والقبلة", function () { go({ type: "prayer" }); });
      tile("🧭", "رحلتي مع القراءة", elJ("rjS", []).length + " جلسة", function () { go({ type: "rjourney" }); });
      tile("📿", "المسبحة", "عدّاد التسبيح", function () { go({ type: "tasbih" }); });
      tile("🕋", "حفظ القرآن", "جدولك الخاص", function () { go({ type: "hifz" }); });
      tile("📅", "التقويم", "هجري ومناسبات", function () { go({ type: "cal" }); });
      tile("🎧", "الاستماع", "قرآن ولطميات", function () { go({ type: "listen" }); });
      tile("⭐", "المفضلة", favCount() ? favCount() + " عنصر" : "محفوظاتك", function () { go({ type: "favs" }); });
      tile("🕌", "حياة الإمام علي", "٧ فصول من الكتب", function () { go({ type: "life" }); });
      if (findBook("nahj_subhi")) tile("📜", "نهج البلاغة", "خطب ورسائل وحكم", function () { go({ type: "nahj" }); });
      if (BOOKS.length) tile("📚", "المكتبة", BOOKS.length + " كتاب", function () { go({ type: "lib" }); });
      applyOrd(tools, cfg.toolOrd);
      box.appendChild(tools);
          };
      SEC.prayer = function () { box.appendChild(homePrayer()); };
      SEC.ibadat = function () { box.appendChild(homeIbadat()); };
      SEC.stats = function () { var w = homeStats(); if (w) box.appendChild(w); };
      SEC.quotes = function () { var w = homeQuotes(); if (w) box.appendChild(w); };
      SEC.notes = function () { var w = homeNotes(); if (w) box.appendChild(w); };
      SEC.dls = function () { var w = homeDls(); if (w) box.appendChild(w); };
      var SKIP = { hadith: 1, stats: 1, quotes: 1, notes: 1, dls: 1 };
      cfg.order.forEach(function (k) {
        if (cfg.hide[k] || (cfg.mode === "focus" && SKIP[k]) || !SEC[k]) return;
        var n0 = box.children.length; SEC[k]();
        if (box.children.length === n0) return;
        var w = el("div", "hsec"); w.setAttribute("data-k", k);
        var kids = [].slice.call(box.children, n0); box.appendChild(w); kids.forEach(function (c) { w.appendChild(c); });
      });
      homeDrag(box, cfg);
      var cz = el("button", "chip hcust", "⚙ تخصيص الرئيسية"); cz.onclick = function () { go({ type: "homeCfg" }); };
      box.appendChild(cz);
}
    search.addEventListener("input", function () { query = search.value; draw(); });
    draw();
  }

  function itemRow(k) {
    var b = el("button", "row irow");
    var rdn = isRead(k);
    b.appendChild(el("span", "ibadge" + (rdn ? " done" : ""), rdn ? "✓" : "❖"));
    b.appendChild(el("span", "it", ITEMS[k].title));
    b.appendChild(el("span", "chev", "‹"));
    b.onclick = function () { go({ type: "item", key: k }); };
    return b;
  }

  function renderCat(v) {
    var c = CATS.filter(function (x) { return x.id === v.id; })[0];
    titleEl.textContent = c.icon + " " + c.name;
    var hd = el("div", "cathead");
    hd.appendChild(el("span", "chi", c.icon));
    hd.appendChild(el("span", "chn", c.name));
    hd.appendChild(el("span", "chc", c.keys.length + " عنوان"));
    viewEl.appendChild(hd);
    var list = el("div", "list");
    CATS.filter(function (x) { return x.parent === c.id; }).forEach(function (sc) {
      var b = el("button", "row book");
      var bx = el("span", "bk");
      bx.appendChild(el("span", "bt", sc.icon + " " + sc.name));
      bx.appendChild(el("span", "ba", sc.keys.length + " عنوان"));
      b.appendChild(bx);
      b.appendChild(el("span", "chev", "‹"));
      b.onclick = function () { go({ type: "cat", id: sc.id }); };
      list.appendChild(b);
    });
    c.keys.forEach(function (k) { list.appendChild(itemRow(k)); });
    viewEl.appendChild(list);
  }

  /* ---------------- القراءة ---------------- */
  /* ---------------- بطاقة صورة للمشاركة ---------------- */
  function makeCard(title, text, source) {
    var W = 1080, P = 90, FS = 44, LH = 82, max = 760;
    text = text.replace(/\s+/g, " ").trim();
    if (text.length > max) {
      var cut = text.lastIndexOf(" ", max);
      text = text.slice(0, cut > 300 ? cut : max) + " ...";
    }
    var FONT = '"Noto Naskh Arabic","Traditional Arabic","Amiri",serif';
    var c = document.createElement("canvas"), x = c.getContext("2d");
    function wrap(str, size, weight) {
      x.font = weight + " " + size + "px " + FONT;
      var words = str.split(" "), lines = [], cur = "";
      words.forEach(function (w) {
        var t = cur ? cur + " " + w : w;
        if (x.measureText(t).width > W - 2 * P && cur) { lines.push(cur); cur = w; } else cur = t;
      });
      if (cur) lines.push(cur);
      return lines;
    }
    var tl = wrap(title, 54, "bold"), bl = wrap(text, FS, "normal");
    var sl = source ? wrap("المصدر: " + source, 30, "normal") : [];
    var H = 140 + tl.length * 90 + 70 + bl.length * LH + (sl.length ? 70 + sl.length * 50 : 0) + 190;
    c.width = W; c.height = Math.max(H, 900);
    var g = x.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, "#0f3d2e"); g.addColorStop(1, "#0b2a20");
    x.fillStyle = g; x.fillRect(0, 0, W, c.height);
    x.strokeStyle = "#d9b86a"; x.lineWidth = 4; x.strokeRect(34, 34, W - 68, c.height - 68);
    x.strokeStyle = "rgba(217,184,106,.45)"; x.lineWidth = 2; x.strokeRect(50, 50, W - 100, c.height - 100);
    x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "alphabetic";
    var y = 170;
    x.fillStyle = "#f3d98b"; x.font = "bold 54px " + FONT;
    tl.forEach(function (l) { x.fillText(l, W / 2, y); y += 90; });
    y += 10; x.fillStyle = "#d9b86a"; x.fillRect(W / 2 - 80, y, 160, 4); y += 70;
    x.fillStyle = "#ffffff"; x.font = FS + "px " + FONT; x.textAlign = "right";
    bl.forEach(function (l) { x.fillText(l, W - P, y); y += LH; });
    if (sl.length) {
      y += 30; x.fillStyle = "#b9c9bf"; x.font = "30px " + FONT; x.textAlign = "center";
      sl.forEach(function (l) { x.fillText(l, W / 2, y); y += 50; });
    }
    x.fillStyle = "#d9b86a"; x.font = "28px " + FONT; x.textAlign = "center";
    x.fillText("تطبيق أدعية وزيارات", W / 2, c.height - 95);
    return c;
  }

  function shareCard(title, text, source) {
    var c = makeCard(title, text, source);
    c.toBlob(function (blob) {
      if (!blob) { toast("تعذّر إنشاء الصورة"); return; }
      var P = window.Capacitor && window.Capacitor.Plugins || {};
      var fname = "dua-card-" + Date.now() + ".png";
      if (P.Filesystem && P.Share) {
        var fr = new FileReader();
        fr.onload = function () {
          var b64 = String(fr.result).split(",")[1];
          P.Filesystem.writeFile({ path: fname, data: b64, directory: "CACHE" })
            .then(function (r) { return P.Share.share({ title: title, files: [r.uri], dialogTitle: "مشاركة البطاقة" }); })
            .catch(function (e) { if (!e || !/cancel/i.test(String(e.message || e))) toast("تعذّرت المشاركة"); });
        };
        fr.readAsDataURL(blob);
        return;
      }
      var file; try { file = new File([blob], fname, { type: "image/png" }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: title }).catch(function () {});
        return;
      }
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = fname;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      toast("تم حفظ الصورة");
    }, "image/png");
  }

  function renderItem(v) {
    var it = ITEMS[v.key];
    titleEl.textContent = it.title;

    var tools = el("div", "reader-tools");
    var plus = el("button", "chip", "A+");
    var minus = el("button", "chip", "A−");
    plus.onclick = function () { cfg.fs = Math.min(40, cfg.fs + 2); applyFont(); saveCfg(); };
    minus.onclick = function () { cfg.fs = Math.max(16, cfg.fs - 2); applyFont(); saveCfg(); };
    var cp = el("button", "chip", "نسخ");
    var full = it.title + "\n\n" + it.text + (it.source ? "\n\nالمصدر: " + it.source : "");
    cp.onclick = function () { copyText(full); };
    var sh = el("button", "chip", "مشاركة");
    sh.onclick = function () {
      if (navigator.share) navigator.share({ title: it.title, text: full }).catch(function () {});
      else copyText(full);
    };
    var im = el("button", "chip on", "🖼 بطاقة صورة");
    im.onclick = function () {
      var sel = "";
      try { sel = String(window.getSelection() || "").trim(); } catch (e) {}
      shareCard(it.title, sel || it.text, it.source);
    };
    var rdb = el("button", "chip" + (isRead(v.key) ? " on" : ""), isRead(v.key) ? "✓ قرأتها" : "قرأتها");
    rdb.onclick = function () {
      var on = toggleRead(v.key);
      rdb.className = "chip" + (on ? " on" : "");
      rdb.textContent = on ? "✓ قرأتها" : "قرأتها";
      toast(on ? "تم تسجيلها ضمن ما قرأت" : "أُلغي التسجيل");
    };
    [plus, minus, rdb, cp, sh, im, favChip("items", v.key)].forEach(function (b) { tools.appendChild(b); });
    setLastItem(v.key, v.restore || 0);
    if (v.restore) {
      setTimeout(function () {
        var hh2 = document.documentElement.scrollHeight - window.innerHeight;
        if (hh2 > 0) window.scrollTo(0, hh2 * v.restore / 100);
      }, 90);
    }
    if (it.mine) {
      var eb = el("button", "chip", "✎ تعديل");
      eb.onclick = function () { go({ type: "mineEdit", id: v.key.slice(3) }); };
      var db = el("button", "chip", "🗑 حذف");
      db.onclick = function () {
        if (!window.confirm("حذف «" + it.title + "» نهائياً؟")) return;
        var id = v.key.slice(3);
        setMine(getMine().filter(function (x) { return x.id !== id; }));
        syncMine(); buildIndex();
        if (!mineFail) toast("تم الحذف");
        stack.pop(); render();
      };
      tools.appendChild(eb); tools.appendChild(db);
    }
    viewEl.appendChild(tools);

    if (it.audio && it.audio.length) {
      var ar = el("div", "reader-tools");
      it.audio.forEach(function (au) {
        var ab = el("button", "chip on", "🎧 استماع" + (au.by ? " — " + au.by : ""));
        ab.onclick = function () {
          playerLoad({ src: (au.u ? trustedUrl(au.u) : (BASE + String(au.f || "").replace(/^[\/.]+/, ""))), rk: "d:" + String(it.id || it.title) + ":" + String(au.u || au.f || au.by || "").slice(0, 120), title: it.title, artist: au.by || "تسجيل صوتي" });
          var a = PL.a, tried = 0, url = a.src;
          a.onerror = function () {
            var code = a.error ? a.error.code : "?";
            if (tried === 0) {
              tried = 1;
              fetch(url).then(function (r) {
                if (!r.ok) throw new Error("HTTP " + r.status);
                return r.blob();
              }).then(function (b) {
                a.src = URL.createObjectURL(new Blob([b], { type: "audio/mpeg" }));
                var p = a.play(); if (p && p.catch) p.catch(function () {});
              }).catch(function (e) {
                toast("خطأ صوت " + code + " | " + (e && e.message ? e.message : e) + " | " + url.split("/").pop());
              });
            } else {
              toast("خطأ صوت " + code + " | " + url.split("/").pop());
            }
          };
        };
        ar.appendChild(ab);
      });
      viewEl.appendChild(ar);
    }

    var paper = el("article", "paper");
    paper.appendChild(el("h2", null, it.title));
    paper.appendChild(el("div", "text", it.text));
    if (it.source) paper.appendChild(el("div", "source", "📚 المصدر: " + it.source));
    viewEl.appendChild(paper);
  }

  // حفظ موضع القراءة داخل الدعاء/الزيارة (لبطاقة "تابع القراءة")
  var itemScrollT = 0;
  window.addEventListener("scroll", function () {
    var top = stack[stack.length - 1];
    if (!top || top.type !== "item") return;
    clearTimeout(itemScrollT);
    itemScrollT = setTimeout(function () {
      if (stack[stack.length - 1] !== top) return;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? Math.round(window.scrollY / h * 100) : 0;
      setLastItem(top.key, Math.max(0, Math.min(100, p)));
    }, 400);
  }, { passive: true });


  /* ---------------- المكتبة ---------------- */
  function getPos(id) {
    try { return JSON.parse(localStorage.getItem("pos:" + id) || "null"); } catch (e) { return null; }
  }
  function setPos(id, p) {
    try { localStorage.setItem("pos:" + id, JSON.stringify(p)); } catch (e) {}
  }
  function getBm(id) {
    try { var a = JSON.parse(localStorage.getItem("bm:" + id) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function setBm(id, a) {
    try { localStorage.setItem("bm:" + id, JSON.stringify(a)); } catch (e) {}
  }
  function findBook(id) { return BOOKS.filter(function (b) { return b.id === id; })[0]; }

  // آخر كتاب مقروء (لبطاقة "تابع القراءة")
  function lastRead() {
    var best = null;
    BOOKS.forEach(function (b) {
      var p = getPos(b.id);
      if (p && p.t && (!best || p.t > best.p.t)) best = { book: b, p: p };
    });
    if (!best) return null;
    if (best.book.kind === "scan") {
      var vv = (best.book.volumes || []).filter(function (x) { return x.id === best.p.vol; })[0];
      if (!vv) return null;
      return { book: best.book, chTitle: vv.title + " – صفحة " + i2p(vv, best.p.ch || 0), pct: best.p.pct || 0, t: best.p.t };
    }
    var i = Math.min(best.p.ch || 0, best.book.chapters.length - 1);
    return { book: best.book, chTitle: best.book.chapters[i].title, pct: best.p.pct || 0, t: best.p.t };
  }

  /* ---------------- تثبيت الكتب ---------------- */
  var MAXPIN = 5;
  function getPins() {
    try { var a = JSON.parse(localStorage.getItem("pins") || "[]"); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function togglePin(id) {
    var p = getPins(), i = p.indexOf(id);
    if (i >= 0) p.splice(i, 1);
    else {
      if (p.length >= MAXPIN) { alert("الحد الأقصى " + MAXPIN + " كتب مثبّتة. أزل تثبيت كتاب أولاً."); return false; }
      p.push(id);
    }
    try { localStorage.setItem("pins", JSON.stringify(p)); } catch (e) {}
    return true;
  }
  function pinBtn(id) {
    var on = getPins().indexOf(id) !== -1;
    var b = el("span", "pinb" + (on ? " on" : ""), "📌");
    b.setAttribute("role", "button");
    b.setAttribute("aria-label", on ? "إلغاء التثبيت" : "تثبيت الكتاب");
    b.onclick = function (e) {
      e.stopPropagation();
      if (togglePin(id)) render();
    };
    return b;
  }

  function bookRow(b, onFav) {
    var btn = el("button", "row book");
    var box = el("span", "bk");
    box.appendChild(el("span", "bt", b.title));
    box.appendChild(el("span", "ba", b.author));
    var p = getPos(b.id);
    if (b.kind === "scan") box.appendChild(el("span", "bp", b.volumes.length + " جزء"));
    else if (p && p.pct) box.appendChild(el("span", "bp", "تمت قراءة \u2066" + p.pct + "%\u2069"));
    var cv = el("img", "bcov"); cv.alt = ""; cv.loading = "lazy";
    cv.onerror = function () { cv.remove(); };
    coverSrc(cv, b.id);
    btn.appendChild(cv);
    btn.appendChild(box);
    btn.appendChild(pinBtn(b.id));
    btn.appendChild(favStar("books", b.id, onFav));
    btn.appendChild(el("span", "chev", "‹"));
    btn.onclick = function () { go({ type: "book", id: b.id }); };
    return btn;
  }

  var NAHJ=[["خ",1,39,"ابتداء خلق السماء والأرض وخلق آدم وذكر الحج"],["خ",2,46,"بعد انصرافه من صفين، حال الناس قبل البعثة وصفة آل النبي"],["خ",3,48,"الشقشقية"],["خ",4,51,"وعظ الناس وهدايتهم من ضلالهم"],["خ",5,52,"عند قبض رسول الله ص، وخطاب العباس وأبي سفيان"],["خ",6,53,"لما أشير عليه ألا يتبع طلحة والزبير"],["خ",7,53,"في ذم اتباع الشيطان"],["خ",8,54,"في الزبير حين اقتضت الحال ذلك"],["خ",9,54,"في صفة خصومه"],["خ",10,54,"يريد الشيطان أو يكني به عن قوم"],["خ",11,55,"لابنه محمد بن الحنفية لما أعطاه الراية يوم الجمل"],["خ",12,55,"لما أظفره الله بأصحاب الجمل"],["خ",13,55,"في ذم أهل البصرة بعد وقعة الجمل"],["خ",14,56,"في مثل ذلك"],["خ",15,57,"فيما رده على المسلمين من قطائع عثمان"],["خ",16,57,"لما بويع في المدينة، يخبر الناس بعلمه بما تؤول إليه أحوالهم"],["خ",17,59,"في صفة من يتصدى للحكم بين الناس"],["خ",18,60,"في ذم اختلاف العلماء في الفتيا"],["خ",19,61,"للأشعث بن قيس وهو على منبر الكوفة"],["خ",20,62,"ينفر من الغفلة وينبه إلى الفرار لله"],["خ",21,62,"كلمة جامعة للعظة والحكمة"],["خ",22,63,"حين بلغه خبر الناكثين ببيعته"],["خ",23,64,"تهذيب الفقراء بالزهد وتأديب الأغنياء بالشفقة"],["خ",24,66,"كلمة جامعة، تسويغ قتال المخالف والدعوة إلى طاعة الله"],["خ",25,66,"فيها ذكر الكوفة"],["خ",26,68,"يصف العرب قبل البعثة ثم يصف حاله قبل البيعة"],["خ",27,69,"يستنهض بها الناس حين ورد خبر غزو الأنبار"],["خ",28,71,"فصل من الخطبة «الحمد لله غير مقنوط من رحمته»"],["خ",29,72,"بعد غارة الضحاك بن قيس، قصة الحكمين"],["خ",30,73,"في معنى قتل عثمان"],["خ",31,74,"لما أنفذ ابن عباس إلى الزبير يستفيئه إلى طاعته قبل حرب الجمل"],["خ",32,74,"يصف زمانه بالجور ويقسم الناس خمسة أصناف"],["خ",33,76,"عند خروجه لقتال أهل البصرة، حكمة مبعث الرسل"],["خ",34,78,"في استنفار الناس إلى أهل الشام بعد فراغه من أمر الخوارج"],["خ",35,79,"بعد التحكيم وما بلغه من أمر الحكمين"],["خ",36,80,"في تخويف أهل النهروان"],["خ",37,80,"يجري مجرى الخطبة، ويذكر فضائله"],["خ",38,81,"علة تسمية الشبهة شبهة، وبيان حال الناس فيها"],["خ",39,81,"عند علمه بغزوة النعمان بن بشير، ويستنهض الناس"],["خ",40,82,"في الخوارج لما سمع قولهم «لا حكم إلا لله»"],["خ",41,83,"ينهى عن الغدر ويحذر منه"],["خ",42,83,"يحذر من اتباع الهوى وطول الأمل في الدنيا"],["خ",43,84,"وقد أشار عليه أصحابه بالاستعداد لحرب أهل الشام"],["خ",44,85,"لما هرب مصقلة بن هبيرة الشيباني إلى معاوية"],["خ",45,85,"بعض خطبة طويلة خطبها يوم الفطر، يحمد الله ويذم الدنيا"],["خ",46,86,"عند عزمه على المسير إلى الشام، ودعاء عند وضع رجله في الركاب"],["خ",47,86,"في ذكر الكوفة"],["خ",48,87,"عند المسير إلى الشام، خطب بها وهو بالنخيلة"],["خ",49,87,"جملة من صفات الربوبية والعلم الإلهي"],["خ",50,88,"بيان ما يخرب به العالم من الفتن وبيان هذه الفتن"],["خ",51,88,"لما غلب أصحاب معاوية على شريعة الفرات بصفين"],["خ",52,89,"في التزهيد في الدنيا وثواب الله للزاهد"],["خ",53,90,"في ذكرى يوم النحر وصفة الأضحية"],["خ",54,90,"يصف أصحابه بصفين حين طال منعهم من قتال أهل الشام"],["خ",55,91,"وقد استبطأ أصحابه إذنه لهم في القتال بصفين"],["خ",56,91,"يصف أصحاب رسول الله يوم صفين حين أمر الناس بالصلح"],["خ",57,92,"في صفة رجل مذموم، ثم في فضله عليه السلام"],["خ",58,92,"كلم به الخوارج حين اعتزلوا الحكومة"],["خ",59,93,"لما عزم على حرب الخوارج"],["خ",60,93,"لما قتل الخوارج وقيل له هلك القوم بأجمعهم"],["خ",61,94,"لا تقاتلوا الخوارج بعدي"],["خ",62,94,"لما خوّف من الغيلة"],["خ",63,94,"يحذر من فتنة الدنيا"],["خ",64,95,"في المبادرة إلى صالح الأعمال"],["خ",65,96,"مباحث لطيفة من العلم الإلهي"],["خ",66,97,"في تعليم الحرب والمقاتلة"],["خ",67,97,"لما انتهت إلى أمير المؤمنين أنباء السقيفة"],["خ",68,98,"لما قلد محمد بن أبي بكر مصر فهلك"],["خ",69,98,"في توبيخ بعض أصحابه"],["خ",70,99,"في سحرة اليوم الذي ضرب فيه"],["خ",71,100,"في ذم أهل العراق"],["خ",72,100,"علّم فيها الناس الصلاة على النبي، وبيان صفات الله وصفة النبي"],["خ",73,102,"قاله لمروان بن الحكم بالبصرة"],["خ",74,102,"لما عزموا على بيعة عثمان"],["خ",75,103,"لما بلغه اتهام بني أمية له بالمشاركة في دم عثمان"],["خ",76,103,"في الحث على العمل الصالح"],["خ",77,104,"حين منعه سعيد بن العاص حقه"],["خ",78,104,"دعاء: اللهم اغفر لي ما أنت أعلم به مني"],["خ",79,105,"لبعض أصحابه لما عزم على المسير إلى الخوارج"],["خ",80,105,"بعد فراغه من حرب الجمل، في ذم النساء"],["خ",81,106,"في الزهد"],["خ",82,106,"في ذم صفة الدنيا"],["خ",83,107,"الخطبة العجيبة (الغراء): نعوت الله، الوصية بتقواه، الدنيا والقيامة"],["خ",84,115,"في ذكر عمرو بن العاص"],["خ",85,115,"صفات ثمان من صفات الجلال"],["خ",86,116,"صفات الحق جل جلاله، ثم عظة الناس بالتقوى"],["خ",87,118,"صفات المتقين وصفات الفساق، والتنبيه إلى العترة الطيبة"],["خ",88,121,"بيان الأسباب التي تهلك الناس"],["خ",89,121,"في الرسول الأعظم صلى الله عليه وآله وبلاغ الإمام عنه"],["خ",90,122,"قدم الخالق وعظم مخلوقاته، ويختمها بالوعظ"],["خ",91,124,"خطبة الأشباح"],["خ",92,136,"لما أراده الناس على البيعة بعد قتل عثمان"],["خ",93,137,"ينبه فيها على فضله وعلمه ويبين فتنة بني أمية"],["خ",94,138,"يصف الله تعالى، ثم فضل الرسول وأهل بيته، ثم يعظ الناس"],["خ",95,140,"يقرر فضيلة الرسول الكريم"],["خ",96,140,"في الله وفي الرسول الأكرم"],["خ",97,141,"في أصحابه وأصحاب رسول الله"],["خ",98,143,"يشير فيه إلى ظلم بني أمية"],["خ",99,144,"في التزهيد في الدنيا"],["خ",100,145,"في رسول الله وأهل بيته"],["خ",101,146,"إحدى الخطب المشتملة على الملاحم"],["خ",102,147,"ذكر يوم القيامة وأحوال الناس المقبلة"],["خ",103,148,"في التزهيد في الدنيا"],["خ",104,150,"في البعثة النبوية"],["خ",105,151,"بعض صفات الرسول الكريم وتهديد بني أمية وعظة الناس"],["خ",106,153,"فضل الإسلام وذكر الرسول الكريم ثم يلوم أصحابه"],["خ",107,155,"في بعض أيام صفين"],["خ",108,155,"من خطب الملاحم"],["خ",109,158,"في بيان قدرة الله وانفراده بالعظمة وأمر البعث"],["خ",110,163,"في أركان الدين"],["خ",111,164,"في ذم الدنيا"],["خ",112,167,"ذكر ملك الموت وتوفية النفس وعجز الخلق عن وصف الله"],["خ",113,167,"في ذم الدنيا"],["خ",114,169,"مواعظ للناس"],["خ",115,171,"في الاستسقاء"],["خ",116,173,"ينصح أصحابه"],["خ",117,174,"يوبخ البخلاء بالمال والنفس"],["خ",118,175,"في الصالحين من أصحابه"],["خ",119,175,"وقد جمع الناس وحضهم على الجهاد فسكتوا"],["خ",120,176,"يذكر فضله ويعظ الناس"],["خ",121,177,"بعد ليلة الهرير وقد قام إليه رجل من أصحابه"],["خ",122,178,"قاله للخوارج وقد خرج إلى معسكرهم"],["خ",123,179,"لأصحابه في ساحة الحرب بصفين"],["خ",124,180,"في حث أصحابه على القتال"],["خ",125,182,"في التحكيم وذلك بعد سماعه أمر الحكمين"],["خ",126,183,"لما عوتب على التسوية في العطاء"],["خ",127,184,"يبين بعض أحكام الدين ويكشف للخوارج الشبهة"],["خ",128,185,"فيما يخبر به عن الملاحم بالبصرة"],["خ",129,187,"في ذكر المكاييل والموازين"],["خ",130,188,"لأبي ذر لما أخرج إلى الربذة"],["خ",131,188,"يبين سبب طلبه الحكم ويصف الإمام الحق"],["خ",132,189,"يعظ فيها ويزهد في الدنيا"],["خ",133,191,"يعظم الله ويذكر القرآن والنبي ويعظ الناس"],["خ",134,192,"وقد شاوره عمر بن الخطاب في الخروج إلى غزو الروم"],["خ",135,193,"وقد وقعت مشاجرة بينه وبين عثمان"],["خ",136,194,"في أمر البيعة"],["خ",137,194,"في شأن طلحة والزبير وفي البيعة له"],["خ",138,195,"يومئ فيها إلى ذكر الملاحم"],["خ",139,196,"في وقت الشورى"],["خ",140,197,"في النهي عن غيبة الناس"],["خ",141,197,"في النهي عن سماع الغيبة وفي الفرق بين الحق والباطل"],["خ",142,198,"عن واضع المعروف في غير أهله"],["خ",143,199,"في الاستسقاء وتنبيه العباد إلى وجوب استغاثة رحمة الله"],["خ",144,200,"في مبعث الرسل وفضل آل البيت"],["خ",145,202,"في ذم الدنيا"],["خ",146,203,"وقد استشاره عمر بن الخطاب في الشخوص لقتال الفرس"],["خ",147,204,"مواعظ للناس"],["خ",148,206,"في ذكر أهل البصرة"],["خ",149,207,"قبل موته"],["خ",150,208,"يومئ فيها إلى الملاحم ويصف فئة من أهل الضلال"],["خ",151,209,"يحذر من الفتن"],["خ",152,211,"في صفات الله جل جلاله وصفات أئمة الدين"],["خ",153,213,"في عظة الغافلين"],["خ",154,215,"يذكر فيها فضائل أهل البيت"],["خ",155,216,"يذكر فيها بديع خلقة الخفاش"],["خ",156,218,"خاطب بها أهل البصرة على جهة اقتصاص الملاحم"],["خ",157,221,"يحث الناس على التقوى"],["خ",158,223,"ينبه فيها على فضل الرسول الأعظم وفضل القرآن، ثم حال دولة بني أمية"],["خ",159,224,"يبين فيها حسن معاملته لرعيته"],["خ",160,224,"مواعظ للناس وذكر للأنبياء"],["خ",161,229,"في صفة النبي وأهل بيته وأتباع دينه، ويعظ بالتقوى"],["خ",162,231,"لبعض أصحابه وقد سأله: كيف دفعكم قومكم عن هذا المقام"],["خ",163,232,"في عظمة الخالق عز وجل"],["خ",164,234,"لما اجتمع الناس إليه وشكوا ما نقموه على عثمان"],["خ",165,235,"يذكر فيها عجيب خلقة الطاووس"],["خ",166,240,"يذكر بني أمية ويصف آخر الزمان"],["خ",167,242,"في أوائل خلافته"],["خ",168,242,"بعدما بويع بالخلافة وقد قال له قوم: لو عاقبت من أجلب على عثمان"],["خ",169,243,"عند مسير أصحاب الجمل إلى البصرة"],["خ",170,244,"في وجوب اتباع الحق عند قيام الحجة"],["خ",171,245,"لما عزم على لقاء القوم بصفين"],["خ",172,246,"يذكر يوم الشورى وأصحاب الجمل"],["خ",173,247,"في رسول الله ومن هو جدير بأن يكون للخلافة، وفي هوان الدنيا"],["خ",174,249,"في معنى طلحة بن عبيد الله حين بلغه خروجه إلى البصرة"],["خ",175,250,"في الموعظة وبيان قرباه من رسول الله"],["خ",176,251,"يعظ فيها ويبين فضل القرآن وينهى عن البدعة"],["خ",177,256,"في معنى الحكمين"],["خ",178,256,"في الشهادة والتقوى"],["خ",179,258,"وقد سأله ذعلب اليماني: هل رأيت ربك"],["خ",180,258,"في ذم العاصين من أصحابه"],["خ",181,259,"وقد أرسل رجلاً يعلم له علم أحوال قوم من جند الكوفة"],["خ",182,260,"خطبة نوف البكالي"],["خ",183,265,"في قدرة الله وفي فضل القرآن وفي الوصية بالتقوى"],["خ",184,268,"قاله للبرج بن مسهر الطائي حين قال «لا حكم إلا لله»"],["خ",185,269,"يحمد الله ويثني على رسوله ويصف خلقاً من الحيوان"],["خ",186,272,"في التوحيد، وتجمع هذه الخطبة من أصول العلم"],["خ",187,277,"في ذكر الملاحم"],["خ",188,278,"في الوصية بالتقوى"],["خ",189,279,"في الإيمان ووجوب الهجرة"],["خ",190,280,"يحمد الله ويثني على نبيه ويعظ بالتقوى"],["خ",191,283,"يحمد الله ويثني على نبيه ويوصي بالزهد والتقوى"],["خ",192,285,"القاصعة، وتتضمن ذم إبليس"],["خ",193,303,"يصف فيها المتقين"],["خ",194,307,"يصف فيها المنافقين"],["خ",195,308,"يحمد الله ويثني على نبيه ويعظ"],["خ",196,310,"في بعثة النبي"],["خ",197,311,"ينبه فيه على فضيلته لقبول قوله وأمره ونهيه"],["خ",198,312,"ينبه على إحاطة علم الله بالجزئيات، ثم يحث على التقوى ويبين فضل الإسلام والقرآن"],["خ",199,316,"كان يوصي به أصحابه"],["خ",200,318,"في معاوية"],["خ",201,319,"يعظ بسلوك الطريق الواضح"],["خ",202,319,"عند دفن سيدة النساء فاطمة عليها السلام، كالمناجي به رسول الله عند قبره"],["خ",203,320,"في الترهيد في الدنيا والترغيب في الآخرة"],["خ",204,321,"كان كثيراً ما ينادي به أصحابه"],["خ",205,321,"كلم به طلحة والزبير بعد بيعته بالخلافة"],["خ",206,323,"وقد سمع قوماً من أصحابه يسبون أهل الشام أيام حربهم بصفين"],["خ",207,323,"في بعض أيام صفين وقد رأى الحسن ابنه يتسرع إلى الحرب"],["خ",208,323,"لما اضطرب عليه أصحابه في أمر الحكومة"],["خ",209,324,"بالبصرة وقد دخل على العلاء بن زياد الحارثي يعوده"],["خ",210,325,"وقد سأله سائل عن أحاديث البدع وعما في أيدي الناس من اختلاف الخبر"],["خ",211,328,"عجيب صنعة الكون"],["خ",212,329,"يستنهض بها أصحابه إلى جهاد أهل الشام"],["خ",213,329,"في تمجيد الله وتعظيمه"],["خ",214,330,"يصف جوهر الرسول ويصف العلماء ويعظ بالتقوى"],["خ",215,332,"دعاء كان يدعو به كثيراً"],["خ",216,332,"خطبها بصفين"],["خ",217,336,"في التظلم والتشكي من قريش"],["خ",218,336,"في ذكر السائرين إلى البصرة لحربه"],["خ",219,337,"لما مر بطلحة بن عبيد الله وعبد الرحمن بن عتاب وهما قتيلان يوم الجمل"],["خ",220,337,"في وصف السالك الطريق إلى الله سبحانه"],["خ",221,338,"بعد تلاوته «ألهاكم التكاثر»"],["خ",222,342,"عند تلاوته «يسبح له فيها بالغدو والآصال رجال»"],["خ",223,344,"عند تلاوته «يا أيها الإنسان ما غرك بربك الكريم»"],["خ",224,346,"يتبرأ من الظلم"],["خ",225,347,"دعاء يلتجئ إلى الله أن يغنيه"],["خ",226,348,"في التنفير من الدنيا"],["خ",227,349,"دعاء يلجأ فيه إلى الله ليهديه إلى الرشاد"],["خ",228,350,"يريد به بعض أصحابه"],["خ",229,350,"في وصف بيعته بالخلافة"],["خ",230,351,"في فضل العمل والجد"],["خ",231,353,"خطبها بذي قار وهو متوجه إلى البصرة"],["خ",232,353,"كلم به عبد الله بن زمعة وهو من شيعته"],["خ",233,354,"بعد أن أقدم أجدهم على الكلام فحصر، وهو في فضل أهل البيت ووصف فساد الزمان"],["خ",234,354,"رواه ذعلب اليماني عن أحمد بن قتيبة"],["خ",235,355,"وهو يلي غسل رسول الله وتجهيزه"],["خ",236,356,"اقتص فيه ذكر ما كان منه بعد هجرة النبي ثم لحاقه به"],["خ",237,356,"في المسارعة إلى العمل"],["خ",238,357,"في شأن الحكمين وذم أهل الشام"],["خ",239,357,"يذكر فيها آل محمد صلى الله عليه وآله"],["خ",240,358,"لعبد الله بن العباس وقد جاءه برسالة من عثمان وهو محصور يسأله الخروج إلى ماله بينبع"],["خ",241,358,"يحث به أصحابه على الجهاد"],["ر",1,363,"إلى أهل الكوفة عند مسيره من المدينة إلى البصرة"],["ر",2,364,"إليهم بعد فتح البصرة"],["ر",3,364,"لشريح بن الحارث قاضيه"],["ر",4,366,"إلى بعض أمراء جيشه"],["ر",5,366,"إلى الأشعث بن قيس عامل أذربيجان"],["ر",6,366,"إلى معاوية"],["ر",7,367,"إليه أيضاً"],["ر",8,368,"إلى جرير بن عبد الله البجلي لما أرسله إلى معاوية"],["ر",9,368,"إلى معاوية"],["ر",10,369,"إليه أيضاً"],["ر",11,371,"وصية أوصى بها جيشاً بعثه إلى العدو"],["ر",12,372,"وصية أوصى بها معقل بن قيس الرياحي حين أنفذه إلى الشام في ثلاثة آلاف"],["ر",13,372,"إلى أميرين من أمراء جيشه"],["ر",14,373,"وصية لعسكره قبل لقاء العدو بصفين"],["ر",15,373,"دعاء كان يدعو به إذا لقي العدو محارباً"],["ر",16,374,"كان يقوله لأصحابه عند الحرب"],["ر",17,374,"إلى معاوية جواباً عن كتاب منه إليه"],["ر",18,375,"إلى عبد الله بن عباس وهو عامله على البصرة"],["ر",19,376,"إلى بعض عماله"],["ر",20,377,"إلى زياد بن أبيه وهو خليفة عامله عبد الله بن عباس على البصرة"],["ر",21,377,"إلى زياد أيضاً"],["ر",22,378,"إلى عبد الله بن العباس"],["ر",23,378,"قاله قبل موته على سبيل الوصية لما ضربه ابن ملجم"],["ر",24,379,"وصية بما يعمل في أمواله، كتبها بعد منصرفه من صفين"],["ر",25,380,"وصية كان يكتبها لمن يستعمله على الصدقات"],["ر",26,382,"عهد إلى بعض عماله وقد بعثه على الصدقة"],["ر",27,383,"عهد إلى محمد بن أبي بكر حين قلده مصر"],["ر",28,385,"إلى معاوية جواباً"],["ر",29,389,"إلى أهل البصرة"],["ر",30,390,"إلى معاوية"],["ر",31,391,"وصية للحسن بن علي كتبها إليه بحاضرين عند انصرافه من صفين"],["ر",32,406,"إلى معاوية"],["ر",33,406,"إلى قثم بن العباس وهو عامله على مكة"],["ر",34,407,"إلى محمد بن أبي بكر لما بلغه توجده من عزله بالأشتر عن مصر"],["ر",35,408,"إلى عبد الله بن العباس بعد مقتل محمد بن أبي بكر"],["ر",36,409,"إلى أخيه عقيل بن أبي طالب في ذكر جيش أنفذه إلى بعض الأعداء"],["ر",37,410,"إلى معاوية"],["ر",38,410,"إلى أهل مصر لما ولى عليهم الأشتر"],["ر",39,411,"إلى عمرو بن العاص"],["ر",40,412,"إلى بعض عماله"],["ر",41,412,"إلى بعض عماله"],["ر",42,414,"إلى عمر بن أبي سلمة المخزومي وكان عامله على البحرين فعزله"],["ر",43,415,"إلى مصقلة بن هبيرة الشيباني وهو عامله على أردشير خرة"],["ر",44,415,"إلى زياد بن أبيه وقد بلغه أن معاوية كتب إليه يريد خديعته باستلحاقه"],["ر",45,416,"إلى عثمان بن حنيف الأنصاري وكان عامله على البصرة"],["ر",46,420,"إلى بعض عماله"],["ر",47,421,"وصية للحسن والحسين لما ضربه ابن ملجم"],["ر",48,423,"إلى معاوية"],["ر",49,423,"إلى معاوية أيضاً"],["ر",50,424,"إلى أمرائه على الجيش"],["ر",51,425,"إلى عماله على الخراج"],["ر",52,426,"إلى أمراء البلاد في معنى الصلاة"],["ر",53,426,"عهده للأشتر النخعي لما ولاه على مصر"],["ر",54,445,"إلى طلحة والزبير"],["ر",55,446,"إلى معاوية"],["ر",56,447,"وصية أوصى بها شريح بن هانئ لما جعله على مقدمته إلى الشام"],["ر",57,447,"إلى أهل الكوفة عند مسيره من المدينة إلى البصرة"],["ر",58,448,"إلى أهل الأمصار يقص فيه ما جرى بينه وبين أهل صفين"],["ر",59,449,"إلى الأسود بن قطبة صاحب جند حلوان"],["ر",60,449,"إلى العمال الذين يطأ الجيش عملهم"],["ر",61,450,"إلى كميل بن زياد النخعي"],["ر",62,451,"إلى أهل مصر مع مالك الأشتر لما ولاه إمارتها"],["ر",63,453,"إلى أبي موسى الأشعري وهو عامله على الكوفة"],["ر",64,454,"إلى معاوية جواباً"],["ر",65,455,"إليه أيضاً"],["ر",66,456,"إلى عبد الله بن العباس"],["ر",67,457,"إلى قثم بن العباس وهو عامله على مكة"],["ر",68,458,"إلى سلمان الفارسي قبل أيام خلافته"],["ر",69,459,"إلى الحارث الهمداني"],["ر",70,461,"إلى سهل بن حنيف الأنصاري وهو عامله على المدينة"],["ر",71,461,"إلى المنذر بن الجارود العبدي وقد خان في بعض ما ولاه"],["ر",72,462,"إلى عبد الله بن العباس"],["ر",73,463,"إلى معاوية"],["ر",74,463,"حلف كتبه بين ربيعة واليمن"],["ر",75,464,"إلى معاوية في أول ما بويع له"],["ر",76,465,"وصية لعبد الله بن العباس عند استخلافه إياه على البصرة"],["ر",77,465,"وصية لعبد الله بن العباس لما بعثه للاحتجاج على الخوارج"],["ر",78,465,"إلى أبي موسى الأشعري جواباً في أمر الحكمين"],["ر",79,466,"إلى أمراء الأجناد لما استخلف"]],NAHJW=[[469,"صدر العالم صندوق سره"],[471,"الفرصة تمر مر السحاب"],[473,"من عرف العبرة فكأنما كان في الأولين"],[475,"ما أخسر المشقة وراءها العقاب"],[477,"احذروا صولة الكريم إذا جاع واللئيم إذا شبع"],[479,"فقد الأحبة غربة"],[481,"الحكمة ضالة المؤمن"],[483,"إن هذه القلوب تمل كما تمل الأبدان"],[485,"نوم على يقين خير من صلاة في شك"],[487,"رب عالم قد قتله جهله وعلمه معه لا ينفعه"],[489,"إضاعة الفرصة غصة"],[491,"من قصر في العمل ابتلي بالهم"],[493,"الدنيا دار ممر لا دار مقر"],[495,"الهم نصف الهرم"],[497,"المرء مخبوء تحت لسانه"],[499,"لكل امرئ عاقبة حلوة أو مرة"],[501,"الناس أعداء ما جهلوا"],[503,"إن القلب إذا أكره عمي"],[505,"إن الأجل جنة حصينة"],[507,"الخلاف يهدم الرأي"],[509,"خيار خصال النساء شرار خصال الرجال"],[511,"إذا ازدحم الجواب خفي الصواب"],[513,"الحدة ضرب من الجنون"],[517,"إن للخصومة قحماً"],[519,"اعذبوا عن النساء ما استطعتم"],[521,"أحسنوا في عقب غيركم تحفظوا في عقبكم"],[523,"مال الله أكل بعضه بعضاً"],[525,"قطع العلم عذر المتعللين"],[527,"لا تصحب الماذق فإنه يزين لك فعله"],[529,"كفى بالأجل حارساً"],[531,"الفقر منقصة للدين"],[533,"الغالب بالشر مغلوب"],[535,"من العصمة ترك المعاصي"],[537,"يا أسرى الرغبة أقصروا"],[539,"العلم يهتف بالعمل فإن أجابه وإلا ارتحل عنه"],[541,"من كثرت نعم الله عليه كثرت حوائج الناس إليه"],[543,"رب كلمة سلبت نعمة وجلبت نقمة"],[545,"رب قول أنفذ من صول"],[547,"من أومأ إلى متفاوت خذلته الحيل"],[549,"الاستغفار درجة العليين"],[551,"كل يوم لا يعصى الله فيه فهو عيد"],[553,"الناس أعداء ما جهلوا"],[555,"من عظم صغار المصائب ابتلاه الله بكبارها"],[557,"الدنيا خلقت لغيرها ولم تخلق لنفسها"],[559,"القناعة مال لا ينفد"]];
  /* ---------- قسم نهج البلاغة (طبعة صبحي الصالح) ---------- */
  var NAHJ_ID = "nahj_subhi";
  var NAHJA_BASE = "https://raw.githubusercontent.com/ghsanhsyn893-arch/Shia-Library/main/audio/";
  /* العناوين والقرّاء منقولة من بيانات الملفات الصوتية نفسها؛ g=1 من نهج البلاغة، g=2 مرويات أخرى */
  var NAHJA = [
    { f: "nb11.mp3", t: "الخطبة الشقشقية", by: "", m: 8, g: 1, p: 48, tx: 1 },
    { f: "nb01.mp3", t: "الخطبة الغراء", by: "", m: 14, g: 1, p: 107 },
    { f: "nb02.mp3", t: "رسالة رقم 31 – إلى ابنه الإمام الحسن", by: "", m: 18, g: 1, p: 391 },
    { f: "nb03.mp3", t: "في بيان قدرة الله", by: "", m: 9, g: 1 },
    { f: "nb04.mp3", t: "في صفات الغافلين وعظة للناس", by: "", m: 3, g: 1 },
    { f: "nb05.mp3", t: "الحث على العمل والتوبة", by: "", m: 3, g: 1 },
    { f: "nb06.mp3", t: "في التنفير من الدنيا", by: "", m: 2, g: 1 },
    { f: "nb07.mp3", t: "ومن خطبة له ع وفيها يحذر من اتباع الهوى وطول الأمل في الدنيا", by: "يوسف الجزائري", m: 2, g: 1, p: 83 },
    { f: "nb08.mp3", t: "خطبة الإمام علي (ع) الخالية من الألف", by: "السيد محمد باقر الفالي", m: 14, g: 2 },
    { f: "nb09.mp3", t: "خطبة الإمام علي (ع) في شهر شعبان", by: "ميرزا حسين كاظم", m: 16, g: 2 },
    { f: "nb10.mp3", t: "مقطع بدون عنوان", by: "", m: 11, g: 2 }
  ];
  var NAHJT = {"nb11.mp3":{"w":["اللّهُمَّ","صَلِّ","عَلى","مُحَمَّدٍ","وَآلِ","مُحَمَّدٍ","اَمَا","وَ","اللَّهِ","لَقَدْ","تَقَمَّصَهَا","فُلَانٌ","وَ","اِنَّهُ","لَيَعْلَمُ","اَنَّ","مَحَلِّي","مِنْهَا","مَحَلُّ","الْقُطْبِ","مِنَ","الرَّحَي","يَنْحَدِرُ","عَنِّي","السَّيْلُ","وَ","لَا","يَرْقَي","اِلَيَّ","الطَّيْرُ","فَسَدَلْتُ","دُونَهَا","ثَوْباً","وَ","طَوَيْتُ","عَنْهَا","كَشْحاً","وَ","طَفِقْتُ","اَرْتَئِي","بَيْنَ","اَنْ","اَصُولَ","بِيَدٍ","جَذَّاءَ","اَوْ","اَصْبِرَ","عَلَي","طَخْيَةٍ","عَمْيَاءَ","يَهْرَمُ","فِيهَا","الْكَبِيرُ","وَ","يَشِيبُ","فِيهَا","الصَّغِيرُ","وَ","يَكْدَحُ","فِيهَا","مُؤْمِنٌ","حَتَّي","يَلْقَي","رَبَّهُ","فَرَاَيْتُ","اَنَّ","الصَّبْرَ","عَلَي","هَاتَا","اَحْجَي","فَصَبَرْتُ","وَ","فِي","الْعَيْنِ","قَذًي","وَ","فِي","الْحَلْقِ","شَجًا","اَرَي","تُرَاثِي","نَهْباً","حَتَّي","مَضَي","الْاَوَّلُ","لِسَبِيلِهِ","فَاَدْلَي","بِهَا","اِلَي","فُلَانٍ","بَعْدَهُ","ثُمَّ","تَمَثَّلَ","بِقَوْلِ","الْاَعْشَي","شَتَّانَ","مَا","يَوْمِي","عَلَي","كُورِهَاوَ","يَوْمُ","حَيَّانَ","اَخِي","جَابِرِ","فَيَا","عَجَباً","بَيْنَا","هُوَ","يَسْتَقِيلُهَا","فِي","حَيَاتِهِ","اِذْ","عَقَدَهَا","لِآخَرَ","بَعْدَ","وَفَاتِهِ","لَشَدَّ","مَا","تَشَطَّرَا","ضَرْعَيْهَا","فَصَيَّرَهَا","فِي","حَوْزَةٍ","خَشْنَاءَ","يَغْلُظُ","كَلْمُهَا","وَ","يَخْشُنُ","مَسُّهَا","وَ","يَكْثُرُ","الْعِثَارُ","فِيهَا","وَ","الِاعْتِذَارُ","مِنْهَا","فَصَاحِبُهَا","كَرَاكِبِ","الصَّعْبَةِ","اِنْ","اَشْنَقَ","لَهَا","خَرَمَ","وَ","اِنْ","اَسْلَسَ","لَهَا","تَقَحَّمَ","فَمُنِيَ","النَّاسُ","لَعَمْرُ","اللَّهِ","بِخَبْطٍ","وَ","شِمَاسٍ","وَ","تَلَوُّنٍ","وَ","اعْتِرَاضٍ","فَصَبَرْتُ","عَلَي","طُولِ","الْمُدَّةِ","وَ","شِدَّةِ","الْمِحْنَةِ","حَتَّي","اِذَا","مَضَي","لِسَبِيلِهِ","جَعَلَهَا","فِي","جَمَاعَةٍ","زَعَمَ","اَنِّي","اَحَدُهُمْ","فَيَا","لَلَّهِ","وَ","لِلشُّورَي","مَتَي","اعْتَرَضَ","الرَّيْبُ","فِيَّ","مَعَ","الْاَوَّلِ","مِنْهُمْ","حَتَّي","صِرْتُ","اُقْرَنُ","اِلَي","هَذِهِ","النَّظَائِرِ","لَكِنِّي","اَسْفَفْتُ","اِذْ","اَسَفُّوا","وَ","طِرْتُ","اِذْ","طَارُوا","فَصَغَا","رَجُلٌ","مِنْهُمْ","لِضِغْنِهِ","وَ","مَالَ","الْآخَرُ","لِصِهْرِهِ","مَعَ","هَنٍ","وَ","هَنٍ","اِلَي","اَنْ","قَامَ","ثَالِثُ","الْقَوْمِ","نَافِجاً","حِضْنَيْهِ","بَيْنَ","نَثِيلِهِ","وَ","مُعْتَلَفِهِ","وَ","قَامَ","مَعَهُ","بَنُو","اَبِيهِ","يَخْضَمُونَ","مَالَ","اللَّهِ","خِضْمَةَ","الْاِبِلِ","نِبْتَةَ","الرَّبِيعِ","اِلَي","اَنِ","انْتَكَثَ","عَلَيْهِ","فَتْلُهُ","وَ","اَجْهَزَ","عَلَيْهِ","عَمَلُهُ","وَ","كَبَتْ","بِهِ","بِطْنَتُهُ","فَمَا","رَاعَنِي","اِلَّا","وَ","النَّاسُ","كَعُرْفِ","الضَّبُعِ","اِلَيَّ","يَنْثَالُونَ","عَلَيَّ","مِنْ","كُلِّ","جَانِبٍ","حَتَّي","لَقَدْ","وُطِئَ","الْحَسَنَانِ","وَ","شُقَّ","عِطْفَايَ","مُجْتَمِعِينَ","حَوْلِي","كَرَبِيضَةِ","الْغَنَمِ","فَلَمَّا","نَهَضْتُ","بِالْاَمْرِ","نَكَثَتْ","طَائِفَةٌ","وَ","مَرَقَتْ","اُخْرَي","وَ","قَسَطَ","آخَرُونَ","كَاَنَّهُمْ","لَمْ","يَسْمَعُوا","اللَّهَ","سُبْحَانَهُ","يَقُولُ","تِلْكَ","الدَّارُ","الْآخِرَةُ","نَجْعَلُها","لِلَّذِينَ","لا","يُرِيدُونَ","عُلُوًّا","فِي","الْاَرْضِ","وَ","لا","فَساداً","وَ","الْعاقِبَةُ","لِلْمُتَّقِينَ","بَلَي","وَ","اللَّهِ","لَقَدْ","سَمِعُوهَا","وَ","وَعَوْهَا","وَ","لَكِنَّهُمْ","حَلِيَتِ","الدُّنْيَا","فِي","اَعْيُنِهِمْ","وَ","رَاقَهُمْ","زِبْرِجُهَا","اَمَا","وَ","الَّذِي","فَلَقَ","الْحَبَّةَ","وَ","بَرَاَ","النَّسَمَةَ","لَوْ","لَا","حُضُورُ","الْحَاضِرِ","وَ","قِيَامُ","الْحُجَّةِ","بِوُجُودِ","النَّاصِرِ","وَ","مَا","اَخَذَ","اللَّهُ","عَلَي","الْعُلَمَاءِ","اَلَّا","يُقَارُّوا","عَلَي","كِظَّةِ","ظَالِمٍ","وَ","لَا","سَغَبِ","مَظْلُومٍ","لَاَلْقَيْتُ","حَبْلَهَا","عَلَي","غَارِبِهَا","وَ","لَسَقَيْتُ","آخِرَهَا","بِكَاْسِ","اَوَّلِهَا","وَ","لَاَلْفَيْتُمْ","دُنْيَاكُمْ","هَذِهِ","اَزْهَدَ","عِنْدِي","مِنْ","عَفْطَةِ","عَنْزٍ","قَالُوا","وَ","قَامَ","اِلَيْهِ","رَجُلٌ","مِنْ","اَهْلِ","السَّوَادِ","عِنْدَ","بُلُوغِهِ","اِلَي","هَذَا","الْمَوْضِعِ","مِنْ","خُطْبَتِهِ","فَنَاوَلَهُ","كِتَاباً","قِيلَ","اِنَّ","فِيهِ","مَسَائِلَ","كَانَ","يُرِيدُ","الْاِجَابَةَ","عَنْهَا","فَاَقْبَلَ","يَنْظُرُ","فِيهِ","فَلَمَّا","فَرَغَ","مِنْ","قِرَاءَتِهِ","قَالَ","لَهُ","ابْنُ","عَبَّاسٍ","يَا","اَمِيرَ","الْمُؤْمِنِينَ","لَوِ","اطَّرَدَتْ","خُطْبَتُكَ","مِنْ","حَيْثُ","اَفْضَيْتَ","فَقَالَ","هَيْهَاتَ","يَا","ابْنَ","عَبَّاسٍ","تِلْكَ","شِقْشِقَةٌ","هَدَرَتْ","ثُمَّ","قَرَّتْ","قَالَ","ابْنُ","عَبَّاسٍ","فَوَاللَّهِ","مَا","اَسَفْتُ","عَلَي","كَلَامٍ","قَطُّ","كَاَسَفِي","عَلَي","هَذَا","الْكَلَامِ","اَلَّا","يَكُونَ","اَمِيرُ","الْمُؤْمِنِينَ","عليه","السّلام","بَلَغَ","مِنْهُ","حَيْثُ","اَرَادَ."],"t":[0.0,1.19,1.78,2.57,4.07,4.73,5.55,6.21,6.54,7.76,8.6,10.07,11.5,11.82,12.47,13.83,14.4,15.34,16.29,17.05,18.64,19.52,21.71,22.5,23.02,24.56,25.07,25.83,28.04,28.67,29.62,31.13,32.43,33.51,34.46,35.42,36.39,37.35,37.74,38.71,39.86,40.99,41.51,42.38,43.08,43.95,44.47,45.81,46.87,49.03,49.91,50.64,52.17,53.51,53.89,54.84,55.8,57.64,58.03,58.99,59.95,60.91,61.68,63.49,64.46,65.92,67.21,68.16,68.8,70.01,70.89,71.95,72.3,73.48,74.82,75.72,76.99,77.52,78.6,79.32,80.03,81.56,82.73,83.67,85.37,86.46,87.73,88.82,90.08,90.86,91.83,92.8,94.0,94.9,95.81,97.08,97.98,98.53,99.97,100.7,101.96,102.68,103.59,104.31,105.21,105.94,106.84,108.49,109.22,111.41,112.6,113.45,113.87,115.19,116.3,117.61,118.95,119.85,120.93,122.01,123.77,124.92,125.42,126.25,127.59,128.66,130.25,130.68,131.76,132.85,133.89,134.71,135.86,136.68,137.01,139.11,140.22,142.37,143.44,144.69,145.6,146.68,148.01,148.67,149.0,149.49,150.92,151.78,152.85,153.92,155.21,157.09,157.78,158.47,158.74,159.9,160.37,161.52,161.99,164.43,165.47,166.17,166.87,167.92,168.27,169.43,171.28,172.02,172.77,174.05,176.53,177.77,178.39,180.13,180.79,181.45,183.3,184.21,185.9,186.26,187.51,188.22,189.29,190.36,190.89,192.16,193.41,194.45,195.67,196.46,197.45,199.13,199.9,201.42,202.37,203.51,204.08,205.23,205.61,206.77,207.36,208.54,209.97,210.56,211.3,212.64,213.06,213.91,215.87,216.99,217.55,218.11,218.49,219.05,219.8,220.36,221.11,222.86,224.01,225.15,226.87,227.88,229.41,230.55,231.67,231.99,233.17,233.85,234.52,235.37,237.39,238.22,239.26,240.29,241.94,242.79,243.98,244.65,245.16,246.79,247.76,248.72,249.11,250.08,251.63,252.62,253.02,253.81,254.41,255.6,256.4,257.59,258.38,258.78,259.97,261.34,262.82,264.59,265.83,266.44,266.9,267.37,268.14,269.21,270.01,270.81,272.41,272.81,274.13,275.33,277.4,278.24,279.42,280.86,283.09,284.0,285.91,286.86,288.0,288.38,289.87,290.84,291.23,292.0,293.58,294.6,295.1,296.29,297.14,298.32,299.17,300.54,301.62,302.89,304.68,306.14,306.87,309.13,310.07,310.64,311.77,312.14,312.71,313.84,314.22,316.46,317.87,318.71,319.13,320.17,321.0,322.46,322.88,324.13,324.55,325.8,326.84,328.3,329.35,330.67,331.91,332.87,334.0,334.65,335.33,336.32,337.83,339.21,340.29,340.94,342.08,342.56,343.05,344.74,346.15,346.75,348.89,350.0,351.11,352.99,353.31,353.79,354.97,356.0,356.81,358.45,359.27,360.71,361.53,362.83,363.71,364.06,364.58,365.28,366.9,368.41,370.08,370.8,372.07,372.9,373.83,375.15,376.24,377.55,377.99,380.33,381.62,382.36,383.92,384.81,385.35,386.24,386.96,388.03,388.39,389.57,390.48,391.22,391.76,392.5,394.31,395.17,396.46,397.31,398.17,399.67,400.32,402.1,403.54,404.57,405.25,405.77,406.45,407.48,408.16,409.44,411.98,412.98,414.18,415.17,416.36,417.36,418.17,419.4,420.26,421.38,422.0,422.82,423.84,424.45,425.48,427.81,428.28,429.85,431.14,432.23,432.99,434.14,435.09,436.23,436.8,437.57,439.2,439.93,441.03,441.95,442.5,443.23,444.42,445.19,446.16,447.52,448.11,449.08,449.85,450.83,451.88,453.12,453.94,454.77,456.22,457.05,458.08,459.9,461.32,462.11,464.1,464.86,465.62,466.38]}};
  var NZC = [
    [["a1", "الإرشاد ج١ ص٦", 6], ["a2", "الإرشاد ج١ ص٧", 7], ["a3", "الإرشاد ج١ ص٨", 8], ["a4", "الإرشاد ج١ ص٩", 9]],
    [["b1", "الإرشاد ج١ ص٢٤٦", 246], ["b2", "الإرشاد ج١ ص٢٥٠", 250], ["b3", "الإرشاد ج١ ص٢٥٦", 256]],
    [["c1", "الإرشاد ج١ ص٢٦٠", 260]],
    [["d1", "الإرشاد ج١ ص١٧", 17], ["d2", "الإرشاد ج١ ص١٨", 18]],
    [["a4", "الإرشاد ج١ ص٩", 9], ["e1", "الإرشاد ج١ ص١٩", 19], ["e2", "الإرشاد ج١ ص٢٠", 20]]
  ];
  var NAHJE = [["السقيفة", "مرحلة السقيفة والبيعة", "خطب ورسائل ترتبط بوفاة النبي وما بعدها وبيعته بالخلافة", "", "🏛", [["في حياة النبي (ص)", ["خ236"]], ["بعد وفاة النبي (ص)", ["خ5", "خ235", "خ67", "خ202"]], ["زمن الخلفاء قبله والشورى", ["خ74", "خ130", "خ134", "خ135", "خ139", "خ146", "خ164", "خ240"]], ["بيعته بالخلافة", ["خ15", "خ16", "خ92", "خ136", "خ137", "خ167", "خ168", "خ205", "خ229", "ر75"]]], [["الإرشاد ج١ ص٦–٨", 6], ["الإرشاد ج١ ص٩", 9]]], ["الجمل", "وقعة الجمل", "قبل الجمل وبعدها", "", "🐪", [["", ["خ6", "خ22", "خ31", "خ33", "خ169", "خ174", "خ218", "خ219", "خ231", "خ11", "خ12", "خ13", "خ80", "ر1", "ر57", "ر54", "ر2"]]], [["الإرشاد ج١ ص٢٤٦", 246], ["الإرشاد ج١ ص٢٥٠", 250], ["الإرشاد ج١ ص٢٥٦", 256]]], ["صفين", "وقعة صفين", "مواقف الإمام وخطبه في صفين", "", "⚔️", [["صفين", ["خ43", "خ46", "خ48", "خ51", "خ54", "خ55", "خ56", "خ107", "خ121", "خ123", "خ171", "خ206", "خ207", "خ216", "ر8", "ر12", "ر14", "ر56", "ر58"]], ["التحكيم", ["خ35", "خ125", "خ177", "خ208", "خ238", "ر78"]]], [["الإرشاد ج١ ص٢٦٠", 260]]], ["النهروان", "النهروان", "الخطب المرتبطة بالخوارج", "", "🛡", [["", ["خ40", "خ58", "خ59", "خ60", "خ61", "خ79", "خ122", "خ127", "خ184", "خ36", "خ34", "ر77"]]], [["الإرشاد ج١ ص١٧–١٨", 17]]], ["الضربة", "أواخر حياة الإمام", "الأحداث والخطب الأخيرة", "", "🗡", [["مصر والغارات", ["خ27", "خ29", "خ39", "خ44", "خ68", "ر27", "ر34", "ر35", "ر38", "ر53", "ر62"]], ["ليلة الضربة وما بعدها", ["خ149", "خ70", "ر23", "ر47"]]], [["الإرشاد ج١ ص٩", 9], ["الإرشاد ج١ ص٢٠–٢٢", 20]]]];
  function nahjIrshadOpen(p) {
    var b = findBook("irshad"), v = b && b.volumes[0];
    if (!v) { toast("كتاب الإرشاد غير متوفر"); return; }
    isDown(b, v).then(function (ok) {
      if (ok) go({ type: "vol", id: b.id, vol: v.id, jump: Math.max(0, Math.min(v.pages - 1, p2i(v, p))) });
      else if (confirm("كتاب الإرشاد (الجزء 1) غير محمّل. تفتح صفحة التحميل؟")) go({ type: "book", id: b.id });
    });
  }
  function nahjPlay(i) {
    var a = NAHJA[i];
    if (a.tx && NAHJT[a.f]) go({ type: "nahjtx", i: i });
    playerLoad({
      src: NAHJA_BASE + a.f, rk: "na:" + a.f, title: a.t, artist: a.by || "نهج البلاغة",
      next: function () { if (i + 1 < NAHJA.length) nahjPlay(i + 1); },
      prev: function () { if (i > 0) nahjPlay(i - 1); }
    });
  }
  function nahjOpen(p) {
    var b = findBook(NAHJ_ID), vol = b && b.volumes[0];
    if (!vol) { toast("الكتاب غير متوفر، حدّث المحتوى من المكتبة"); return; }
    isDown(b, vol).then(function (ok) {
      if (ok) { go({ type: "vol", id: b.id, vol: vol.id, jump: Math.max(0, Math.min(vol.pages - 1, p2i(vol, p))) }); return; }
      if (confirm("الكتاب غير محمّل على جهازك (حوالي " + vol.mb + " ميغا). تفتح صفحة التحميل؟")) go({ type: "book", id: b.id });
    });
  }
  function nahjKind(k) { return k === "خ" ? "الخطبة" : "الرسالة"; }
  function nahjFavs() { return elJ("nahjFav", []); }
  function nahjFavToggle(key) {
    var a = nahjFavs(), i = a.indexOf(key);
    if (i >= 0) a.splice(i, 1); else a.unshift(key);
    try { localStorage.setItem("nahjFav", JSON.stringify(a)); } catch (e) {}
    return i < 0;
  }
  function nahjRow(e) {
    var b = el("button", "row nrow");
    var t = el("span", "nrt");
    t.appendChild(el("b", null, nahjKind(e[0]) + " " + e[1]));
    t.appendChild(el("span", "nrs", e[3]));
    b.appendChild(t);
    b.appendChild(el("span", "nrp", "ص " + e[2]));
    b.onclick = function () { nahjOpen(e[2]); };
    return nahjWrap(b, e[0] + e[1]);
  }
  function nahjWrap(b, key) {
    var w = el("div", "nrwrap"), st = el("button", "nrstar");
    var paint = function () { var on = nahjFavs().indexOf(key) >= 0; st.textContent = on ? "🔖" : "🏷"; st.className = "nrstar" + (on ? " on" : ""); st.title = on ? "إزالة من المحفوظات" : "حفظ"; };
    st.onclick = function (ev) { ev.stopPropagation(); var on = nahjFavToggle(key); paint(); toast(on ? "تم الحفظ" : "أُزيل من المحفوظات"); if (w.parentNode && w.parentNode.getAttribute("data-saved") === "1" && !on) w.parentNode.removeChild(w); };
    paint(); w.appendChild(b); w.appendChild(st);
    return w;
  }
  function nahjWRow(w) {
    var b = el("button", "row nrow");
    var t = el("span", "nrt");
    t.appendChild(el("span", "nrs nrw", "«" + w[1] + "»"));
    b.appendChild(t);
    b.appendChild(el("span", "nrp", "ص " + w[0]));
    b.onclick = function () { nahjOpen(w[0]); };
    return nahjWrap(b, "w" + w[0]);
  }
  function nahjDaily() {
    var day = Math.floor(Date.now() / 86400000), w = NAHJW[day % NAHJW.length], key = "w" + w[0];
    var c = el("div", "hday nhday");
    c.appendChild(el("div", "hd-h", "✨ حكمة اليوم"));
    var body = el("button", "hd-b");
    body.appendChild(el("div", "hd-x nhq", "«" + w[1] + "»"));
    body.appendChild(el("div", "hd-s", "نهج البلاغة — حِكَم أمير المؤمنين (ع) — ص " + w[0]));
    body.onclick = function () { nahjOpen(w[0]); };
    c.appendChild(body);
    var r = el("div", "hd-r");
    var bm = el("button", "chip", nahjFavs().indexOf(key) >= 0 ? "🔖 محفوظة" : "🔖 حفظ");
    bm.onclick = function () { var on = nahjFavToggle(key); bm.textContent = on ? "🔖 محفوظة" : "🔖 حفظ"; toast(on ? "حُفظت" : "أُزيلت"); };
    var sh = el("button", "chip", "📤 مشاركة");
    sh.onclick = function () {
      var txt = "«" + w[1] + "»\n\nنهج البلاغة — حِكَم أمير المؤمنين (ع) — ص " + w[0] + " (طبعة صبحي الصالح)";
      try { if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; } } catch (e) {}
      try { navigator.clipboard.writeText(txt).then(function () { toast("انتسخت"); }); } catch (e) { toast("المشاركة غير متاحة"); }
    };
    r.appendChild(bm); r.appendChild(sh); c.appendChild(r);
    return c;
  }
  function renderNahjTx(v) {
    var a = NAHJA[v.i], T = NAHJT[a.f];
    titleEl.textContent = a.t;
    var top = el("div", "nhsub");
    top.appendChild(el("div", "nht", a.t));
    top.appendChild(el("div", "nhc", "النص يتبع الصوت تقريباً. اضغط أي كلمة لتنتقل إليها."));
    viewEl.appendChild(top);
    var box = el("div", "nxbox"); viewEl.appendChild(box);
    var spans = [], cur = -1;
    T.w.forEach(function (w, j) {
      var sp = el("span", "nxw", w);
      sp.onclick = function () { if (PL && PL.a) { PL.a.currentTime = T.t[j]; var p = PL.a.play(); if (p && p.catch) p.catch(function () {}); } };
      spans.push(sp); box.appendChild(sp); box.appendChild(document.createTextNode(" "));
    });
    var tick = function () {
      if (!document.body.contains(box)) { clearInterval(iv); return; }
      if (!PL || !PL.a || String(PL.a.getAttribute("src") || "").indexOf(a.f) < 0) return;
      var t = PL.a.currentTime, lo = 0, hi = T.t.length - 1;
      while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (T.t[mid] <= t) lo = mid; else hi = mid - 1; }
      if (lo === cur) return;
      if (cur >= 0) spans[cur].className = "nxw";
      for (var k = 0; k < lo; k++) if (spans[k].className !== "nxw nxd") spans[k].className = "nxw nxd";
      for (var q = lo; q < spans.length; q++) if (spans[q].className !== "nxw") spans[q].className = "nxw";
      cur = lo; spans[lo].className = "nxw nxc";
      var r = spans[lo].getBoundingClientRect();
      if (r.top < 120 || r.bottom > window.innerHeight - 160) window.scrollTo({ top: window.pageYOffset + r.top - window.innerHeight / 3, behavior: "smooth" });
    };
    var iv = setInterval(tick, 250);
    tick();
    if (a.p) { var rb = el("button", "chip", "📖 اقرأها بالكتاب (ص " + a.p + ")"); rb.style.margin = "12px 0"; rb.onclick = function () { nahjOpen(a.p); }; viewEl.appendChild(rb); }
  }
  function renderNahj(v) {
    titleEl.textContent = "نهج البلاغة";
    var tab = v.tab || "";
    var nf = norm;
    if (tab === "ز") {
      var hh = el("div", "nzhero");
      hh.appendChild(el("div", "nzh1", "نهج البلاغة"));
      hh.appendChild(el("div", "nzh2", "الخطب على خط حياة الإمام علي (عليه السلام)"));
      viewEl.appendChild(hh);
      viewEl.appendChild(el("div", "nznote", "تقرأ الخطب في سياقها، وتعرف الظرف الذي قيلت فيه، من خلال محطات مهمة في حياة الإمام. المواضع هنا مأخوذة من عناوين فهرس الكتاب فقط. العنوان يوضّح المناسبة ولا يثبت دائماً تاريخاً دقيقاً، وترتيب الفهرس ليس دليلاً تاريخياً قاطعاً."));
      var fr = el("div", "nznote2");
      fr.textContent = "قال الشيخ المفيد: كانت إمامة أمير المؤمنين (ع) بعد النبي (ص) ثلاثين سنة، منها أربع وعشرون سنة وأشهر ممنوعاً من التصرف بأحكامها يستعمل التقية والمداراة، ومنها خمس سنين وأشهر ممتحناً بجهاد الناكثين والقاسطين والمارقين.";
      var fb = el("button", "chip", "📖 الإرشاد ج١ ص٩"); fb.onclick = function () { nahjIrshadOpen(9); };
      viewEl.appendChild(fr); viewEl.appendChild(fb);
      var used = {};
      var find = function (k) { var kd = k.charAt(0), nn = parseInt(k.slice(1), 10), r = null; NAHJ.forEach(function (e) { if (e[0] === kd && e[1] === nn) r = e; }); return r; };
      var tl = el("div", "nztl");
      NAHJE.forEach(function (ph) {
        var item = el("div", "nzit");
        item.appendChild(el("div", "nzchip", ph[0]));
        var card = el("div", "nzcard");
        var hd = el("button", "nzhd");
        hd.appendChild(el("span", "nzico", ph[4]));
        var tt = el("span", "nzt"); tt.appendChild(el("b", null, ph[1])); tt.appendChild(el("span", "nrs", ph[2]));
        var cnt = 0; ph[5].forEach(function (g) { cnt += g[1].length; });
        tt.appendChild(el("span", "nzbadge", "✓ مواضع محددة من عناوين الفهرس • " + cnt));
        hd.appendChild(tt); hd.appendChild(el("span", "nrp", "▾"));
        var bd = el("div", "nzbody"); bd.hidden = true;
        var sr = el("div", "nzsrc");
        ph[6].forEach(function (x) { var sb = el("button", "chip", "📖 " + x[0]); sb.onclick = function () { nahjIrshadOpen(x[1]); }; sr.appendChild(sb); });
        bd.appendChild(sr);
        ph[5].forEach(function (g) {
          if (g[0]) bd.appendChild(el("div", "sec", g[0]));
          var lst = el("div", "list"); bd.appendChild(lst);
          var rows = [];
          g[1].forEach(function (k) { var e = find(k); if (e) { rows.push(e); used[k] = 1; } });
          rows.sort(function (x, y) { return x[2] - y[2]; });
          rows.forEach(function (e) { lst.appendChild(nahjRow(e)); });
        });
        hd.onclick = function () { bd.hidden = !bd.hidden; };
        card.appendChild(hd); card.appendChild(bd); item.appendChild(card); tl.appendChild(item);
      });
      viewEl.appendChild(tl);
      var un = el("div", "nzcard nzun");
      var uh = el("button", "nzhd");
      uh.appendChild(el("span", "nzico", "❔"));
      var ut = el("span", "nzt"); ut.appendChild(el("b", null, "خطب لم يُحدَّد ظرفها")); ut.appendChild(el("span", "nrs", "خطب ورسائل لم يذكر عنوانها مناسبة تاريخية واضحة — «لم يُحدَّد موضعها التاريخي»"));
      uh.appendChild(ut); uh.appendChild(el("span", "nrp", "▾"));
      var ub = el("div", "nzbody"); ub.hidden = true;
      var built = false;
      uh.onclick = function () {
        ub.hidden = !ub.hidden;
        if (built) return; built = true;
        var ul = el("div", "list"); ub.appendChild(ul);
        var n = 0;
        NAHJ.forEach(function (e) { if (!used[e[0] + e[1]]) { ul.appendChild(nahjRow(e)); n++; } });
        ub.insertBefore(el("div", "nznote2", n + " من أصل " + NAHJ.length + " (من الخطب والرسائل) لم يُحدَّد موضعها التاريخي. وهي نصوص صحيحة تقرؤها بالخطب والرسائل، لكنها لا تدخل في التسلسل الزمني. تشمل مراسلاته مع معاوية، لأن عناوينها لا تحدد وقتاً."), ul);
      };
      un.appendChild(uh); un.appendChild(ub); viewEl.appendChild(un);
      viewEl.appendChild(el("div", "nznote", "المصدر: كتاب الإرشاد للشيخ المفيد (ت 413هـ) الموجود في مكتبة التطبيق. كل شرح منقول بمعناه من الصفحات المذكورة، ويفتح الزر الصفحة نفسها. ما لم يُدرج بعد سيُضاف من المناقب وكشف الغمة وإعلام الورى."));
      return;
    }
    if (tab === "ص") {
      viewEl.appendChild(el("div", "nht", "🎧 المسموعات"));
      viewEl.appendChild(el("div", "nhc", "تشتغل مباشرة من الإنترنت وتكمل من حيث وقفت. تحتاج اتصالاً."));
      [1, 2].forEach(function (g) {
        viewEl.appendChild(el("div", "sec", g === 1 ? "من نهج البلاغة" : "مرويات أخرى عن أمير المؤمنين (ع)"));
        var al = el("div", "list"); viewEl.appendChild(al);
        NAHJA.forEach(function (a, i) {
          if (a.g !== g) return;
          var w = el("div", "nrwrap"), b = el("button", "row nrow"), t = el("span", "nrt");
          t.appendChild(el("b", null, a.t));
          t.appendChild(el("span", "nrs", (a.by ? a.by + " • " : "") + a.m + " دقيقة"));
          b.appendChild(t); b.appendChild(el("span", "nrp", "▶"));
          b.onclick = function () { nahjPlay(i); };
          w.appendChild(b);
          if (a.p) { var rb = el("button", "nrstar", "📖"); rb.title = "اقرأها بالكتاب"; rb.style.opacity = "1"; rb.onclick = function () { nahjOpen(a.p); }; w.appendChild(rb); }
          al.appendChild(w);
        });
      });
      return;
    }
    if (tab === "م") {
      viewEl.appendChild(el("div", "nht", "🔖 المحفوظات"));
      var sl = el("div", "list"); sl.setAttribute("data-saved", "1"); viewEl.appendChild(sl);
      var keys = nahjFavs(), cnt = 0;
      keys.forEach(function (k) {
        var row = null;
        if (k.charAt(0) === "w") { var pg = parseInt(k.slice(1), 10); NAHJW.forEach(function (w) { if (w[0] === pg) row = nahjWRow(w); }); }
        else { var kd = k.charAt(0), nn = parseInt(k.slice(1), 10); NAHJ.forEach(function (e) { if (e[0] === kd && e[1] === nn) row = nahjRow(e); }); }
        if (row) { sl.appendChild(row); cnt++; }
      });
      if (!cnt) sl.appendChild(el("div", "empty", "ما محفوظ شي بعد. اضغط 🏷 جنب أي خطبة أو رسالة أو حكمة لتحفظها."));
      return;
    }
    if (tab) {
      var hd = el("div", "nhsub");
      hd.appendChild(el("div", "nht", tab === "خ" ? "الخطب" : tab === "ر" ? "الرسائل" : "الحكم والمواعظ"));
      hd.appendChild(el("div", "nhc", tab === "خ" ? "241 خطبة وكلاماً — ص 37 إلى 359" : tab === "ر" ? "79 رسالة وعهداً ووصية — ص 361 إلى 466" : "حِكَم أمير المؤمنين (ع) — ص 469 إلى 560 (عناوين مختارة من فهرس الكتاب)"));
      viewEl.appendChild(hd);
      var pgr = el("button", "chip", tab === "خ" ? "📖 افتح الكتاب عند أول الخطب" : tab === "ر" ? "📖 افتح الكتاب عند أول الرسائل" : "📖 افتح الكتاب عند أول الحكم");
      pgr.style.margin = "6px 0"; pgr.onclick = function () { nahjOpen(tab === "خ" ? 37 : tab === "ر" ? 361 : 467); };
      viewEl.appendChild(pgr);
      var bi = el("input", "search"); bi.type = "search"; bi.placeholder = tab === "ح" ? "ابحث في الحكم…" : "ابحث بالاسم أو الرقم…";
      viewEl.appendChild(bi);
      var lb = el("div", "list"); viewEl.appendChild(lb);
      var drawT = function () {
        lb.textContent = "";
        var q = nf(bi.value.trim()), n = 0, num = /^\d+$/.test(q) ? parseInt(q, 10) : 0;
        if (tab === "ح") {
          NAHJW.forEach(function (w) { if (!q || has(nf(w[1]), q)) { lb.appendChild(nahjWRow(w)); n++; } });
        } else {
          NAHJ.forEach(function (e) {
            if (e[0] !== tab) return;
            if (!q || (num ? e[1] === num : has(nf(e[3]), q))) { lb.appendChild(nahjRow(e)); n++; }
          });
        }
        if (!n) lb.appendChild(el("div", "empty", "ما لقينا نتيجة"));
      };
      bi.oninput = drawT; drawT();
      return;
    }
    var hero = el("div", "nhero");
    hero.appendChild(el("div", "nhh1", "نهج البلاغة"));
    hero.appendChild(el("div", "nhh2", "من كلام أمير المؤمنين علي بن أبي طالب (ع)"));
    hero.appendChild(el("div", "nhh3", "جمع الشريف الرضي — طبعة الدكتور صبحي الصالح"));
    viewEl.appendChild(hero);
    var si = el("input", "search"); si.type = "search"; si.placeholder = "ابحث عن خطبة أو حكمة أو رسالة…";
    viewEl.appendChild(si);
    var box = el("div"); viewEl.appendChild(box);
    function drawM() {
      box.textContent = "";
      var q = nf(si.value.trim());
      if (q) {
        var num = /^\d+$/.test(q) ? parseInt(q, 10) : 0, res = [];
        var kq = /^(خطبه|رساله)\s*(\d+)$/.exec(q);
        NAHJ.forEach(function (e) {
          var ok = kq ? (e[1] === parseInt(kq[2], 10) && ((kq[1].charAt(0) === "خ") === (e[0] === "خ"))) : (num ? e[1] === num : has(nf(e[3]), q));
          if (ok) res.push(nahjRow(e));
        });
        if (!kq && !num) NAHJW.forEach(function (w) { if (has(nf(w[1]), q)) res.push(nahjWRow(w)); });
        if (!res.length) { box.appendChild(el("div", "empty", "ما لقينا نتيجة")); return; }
        var rl = el("div", "list"); res.slice(0, 60).forEach(function (x) { rl.appendChild(x); }); box.appendChild(rl);
        return;
      }
      box.appendChild(el("div", "sec", "أقسام نهج البلاغة"));
      var g = el("div", "nhgrid");
      var card = function (ic, nm, sub, fn, soon) {
        var c = el("button", "nhcard" + (soon ? " soon" : ""));
        c.appendChild(el("span", "nhci", ic)); c.appendChild(el("span", "nhcn", nm)); c.appendChild(el("span", "nhcs", sub));
        c.onclick = fn; g.appendChild(c);
      };
      card("📜", "الخطب", "قراءة • 241 خطبة", function () { go({ type: "nahj", tab: "خ" }); });
      card("✉️", "الرسائل", "العهود والوصايا • 79", function () { go({ type: "nahj", tab: "ر" }); });
      card("💎", "الحكم", "حكم ومواعظ", function () { go({ type: "nahj", tab: "ح" }); });
      card("🎧", "المسموعات", "خطب صوتية", function () { go({ type: "nahj", tab: "ص" }); });
      box.appendChild(g);
      var tl = el("button", "nhcard nhsaved");
      tl.appendChild(el("span", "nhci", "🕰")); tl.appendChild(el("span", "nhcn", "الخطب على خط حياة الإمام"));
      tl.onclick = function () { go({ type: "nahj", tab: "ز" }); };
      box.appendChild(tl);
      var sv = el("button", "nhcard nhsaved");
      sv.appendChild(el("span", "nhci", "🔖")); sv.appendChild(el("span", "nhcn", "المحفوظات (" + nahjFavs().length + ")"));
      sv.onclick = function () { go({ type: "nahj", tab: "م" }); };
      box.appendChild(sv);
      box.appendChild(nahjDaily());
      var ob = el("button", "chip", "📖 فتح الكتاب كاملاً"); ob.style.margin = "10px 0";
      ob.onclick = function () { var b = findBook(NAHJ_ID); if (b) openBook(b.id); else toast("حدّث المحتوى من المكتبة"); };
      box.appendChild(ob);
    }
    si.oninput = drawM; drawM();
  }

  var NZT = {"n136_30_8_97": "والذين أتوا من اليمن مع عليّ (أمير المؤمنين) وأبي موسى.\n\nأصبح صلّى الله عليه وآله يوم الأحد بيلملم، ثم راح فتعشّى بشرف السيالة، وصلّى هناك المغرب والعشاء، ثم صلّى الصبح بعرق الظبية، ثم نزل الروحاء، ثم سار من الروحاء فصلّى العصر بالمنصرف، وصلّى المغرب والعشاء بالمتعشّى وتعشّى به، وصلّى الصبح بالأثابة، وأصبح يوم الثلاثاء بالعرج واحتجم بلحي جمل «وهو عقبة الجحفة» ونزل السقياء يوم الأربعاء، وأصبح بالأبواء، وصلّى هناك ثم راح من الأبواء ونزل يوم الجمعة الجحفة، ومنها إلى قديد وسبت فيه، وكان يوم الأحد بعسفان، ثم سار فلمّا كان بالغميم اعترض المشاة فصفّوا صفوفاً فشكوا إليه المشي، فقال: استعينوا بالنسلان «مشيٌ سريعٌ دون العدو» ففعلوا فوجدوا لذلك راحة، وكان يوم الإثنين بمرّ الظهران فلم يبرح حتى أمسى وغربت له الشمس بسرف فلم يصلّ المغرب حتى دخل مكة، ولمّا انتهى إلى الثنيّتين بات بينهما فدخل مكة نهار الثلاثاء.\n\nفلمّا قضى مناسكه وانصرف راجعاً إلى المدينة ومعه من كان من الجموع المذكورات ووصل إلى غدير خُمّ من الجحفة التي تتشعّب فيها طرق المدنيّين والمصريّين والعراقيّين، وذلك يوم الخميس الثامن عشر من ذي الحجّة نزل إليه جبرئيل الأمين عن الله بقوله: يا أيّها الرّسول بلّغ ما انزل إليك من ربّك، الآية. وأمره أن يقيم علياً علماً للناس ويبلّغهم ما نزل فيه من الولاية وفرض الطاعة على كل أحد، وكان أوائل القوم قريباً من الجحفة فأمر رسول الله أن يردّ من تقدّم منهم ويحبس من تأخّر عنهم في ذلك المكان ونهى عن سمرات خمس متقاربات دوحات عظام أن لا ينزل تحتهن أحد حتى إذا أخذ القوم منازلهم فقُمّ ما تحتهنّ حتى إذا نودي بالصلاة صلاة الظهر عمد إليهنّ فصلّى بالناس تحتهنّ،", "n30_323_5_60": "فصعدت على منكبيه. قال: فنهض بي. قال: فإنّه تخيّل إليّ أنّي لو شئت لنلت أفق السماء، حتّى صعدت على البيت وعليه تمثال صفر أو نحاس، فجعلت أزاوله عن يمينه وعن شماله، وبين يديه ومن خلفه، حتّى إذا استمكنت منه، قال لي رسول الله (ص): اقذف به. فقذفت به فتكسّر كما تتكسّر القوارير، ثمّ نزلت وانطلقت أنا ورسول الله (ص) نستبق حتّى توارينا بالبيوت خشية أن يلقانا أحد من النّاس.\n\nومنه من حديث آخر في آخر المجلد الأوّل عن عليّ (ع) أنّه قال: «اللهمّ لا أعرف أنّ عبداً لك من هذه الأمّة عبدك قبلي غير نبيّك ــ ثلاث مرّات ــ، لقد صلّيت قبل أن يصلّي الناس سبعاً».\n\nومنه عن حبّة العرني قال: سمعت علياً (ع) يقول: «أنا أوّل من صلّى مع …", "n82_26_33_81": "فكانت إمامةُ أمير المؤمنين عليه السلام بعد النبيّ صلّى الله عليه وآله ثلاثين سَنَةً، منها أربعٌ وعشرون سنة وأشهرُ ممنوعاً من التصرّف على أحكامها، مستعملاً للتقيّة والمُداراة. ومنها خمس سنين وأشهر مُمْتَحَناً بجهاد المنافقين من الناكثين والقاسطين والمارقين، مُضطَهَداً بفِتَن الضالّين، كما كان رسولُ الله صلّى الله عليه وآله ثلاث عشرة سنة من نبوّته ممنوعاً من أحكامها، خائفاً ومحبوساً وهارباً ومطروداً، لا يتمكّن من جهاد الكافرين، ولا يستطيع دفعاً عن المؤمنين، ثمّ هاجر وأقام بعد الهجرة عشر سنين مجاهداً للمشركين مُمْتَحَناً بالمنافقين، إلى أن قبضه الله ـ تعالى ـ إليه وأسكنه جنات النعيم.\n\nوكانت وفاةُ أمير المؤمنين عليه السلام قبلَ الفجر من ليلة الجمعة ليلة إحدى وعشرين من شهر رمضان سنة أربعين من الهجرة قتيلاً بالسيف، قتله ابنُ مُلْجَم المُرادي ـ لعنه الله ـ في مسجد الكوفة؛ وقد خرج …"};
  var NZB = NAHJA_BASE.replace("audio/", "nz/");
  var NZMAN = {"1": [["n4_130_5_97", "مناقب آل أبي طالب — ابن شهرآشوب", 130, "ج٣"], ["n82_22_12_97", "الإرشاد — الشيخ المفيد، ج١", 5, "ج١"], ["n144_10_9_74", "بحار الأنوار — العلامة المجلسي", 5, "ج٣٥"], ["n144_11_9_72", "بحار الأنوار — العلامة المجلسي", 6, "ج٣٥"], ["n133_207_12_97", "منتهى الآمال — الشيخ عباس القمي", 205, "ج١"], ["n7_307_4_72", "إعلام الورى بأعلام الهدى — الطبرسي", 306, "ج١"], ["n30_298_5_60", "كشف الغمة في معرفة الأئمة — الإربلي", 132, "ج١"], ["n6_196_27_97", "مناقب آل أبي طالب — ابن شهرآشوب", 196, "ج٢"], ["n6_197_4_60", "مناقب آل أبي طالب — ابن شهرآشوب", 197, "ج٢"], ["n74_15_30_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 14, ""], ["n74_16_5_92", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 15, ""], ["n74_20_50_95", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 19, ""], ["n74_23_3_95", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 22, ""]], "2": [["n20_220_9_77", "بحار الأنوار — العلامة المجلسي", 215, "ج٣٨"], ["n20_250_9_80", "بحار الأنوار — العلامة المجلسي", 245, "ج٣٨"], ["n102_14_4_79", "الإمام علي رائد العدالة الاجتماعية والسياسية", 13, ""], ["n30_318_5_60", "كشف الغمة في معرفة الأئمة — الإربلي", 152, "ج١"], ["n30_323_5_60", "كشف الغمة في معرفة الأئمة — الإربلي", 157, "ج١"], ["n74_21_17_56", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 20, ""], ["n74_36_17_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 35, ""], ["n74_37_4_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 36, ""], ["n74_39_3_95", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 38, ""], ["n74_47_3_95", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 46, ""]], "3": [["n138_6_44_90", "الغدير في الكتاب والسنة والأدب — العلامة الأميني", 6, "ج٢"], ["n4_160_5_86", "مناقب آل أبي طالب — ابن شهرآشوب", 160, "ج٣"], ["n73_10_9_77", "بحار الأنوار — العلامة المجلسي", 5, "ج٣٩"], ["n144_190_8_78", "بحار الأنوار — العلامة المجلسي", 185, "ج٣٥"], ["n144_250_8_70", "بحار الأنوار — العلامة المجلسي", 245, "ج٣٥"], ["n144_270_8_63", "بحار الأنوار — العلامة المجلسي", 265, "ج٣٥"], ["n144_290_8_66", "بحار الأنوار — العلامة المجلسي", 285, "ج٣٥"], ["n6_206_35_97", "مناقب آل أبي طالب — ابن شهرآشوب", 206, "ج٢"], ["n7_262_4_97", "إعلام الورى بأعلام الهدى — الطبرسي", 261, "ج١"], ["n7_375_4_97", "إعلام الورى بأعلام الهدى — الطبرسي", 374, "ج١"], ["n30_515_30_97", "كشف الغمة في معرفة الأئمة — الإربلي", 349, "ج١"], ["n30_558_8_97", "كشف الغمة في معرفة الأئمة — الإربلي", 392, "ج١"], ["n30_587_5_97", "كشف الغمة في معرفة الأئمة — الإربلي", 421, "ج١"], ["n30_594_5_97", "كشف الغمة في معرفة الأئمة — الإربلي", 428, "ج١"], ["n136_30_8_97", "الغدير في الكتاب والسنة والأدب — العلامة الأميني", 28, "ج١"], ["n136_18_10_93", "الغدير في الكتاب والسنة والأدب — العلامة الأميني", 16, "ج١"], ["n133_140_10_95", "منتهى الآمال — الشيخ عباس القمي", 138, "ج١"], ["n31_130_4_62", "بحار الأنوار — العلامة المجلسي", 125, "ج٣٧"], ["n74_51_5_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 50, ""], ["n74_66_10_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 65, ""], ["n74_95_10_95", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 94, ""]], "4": [["n41_99_13_90", "الإمام علي (ع) سيرته وقيادته — د. محمد حسين علي الصغير", 97, ""], ["n3_292_5_62", "مناقب آل أبي طالب — ابن شهرآشوب", 292, "ج١"], ["n3_351_5_88", "مناقب آل أبي طالب — ابن شهرآشوب", 351, "ج١"], ["n7_269_4_97", "إعلام الورى بأعلام الهدى — الطبرسي", 268, "ج١"], ["n7_314_4_97", "إعلام الورى بأعلام الهدى — الطبرسي", 313, "ج١"], ["n125_434_6_97", "الغدير في الكتاب والسنة والأدب — العلامة الأميني", 434, "ج٥"], ["n125_444_6_97", "الغدير في الكتاب والسنة والأدب — العلامة الأميني", 444, "ج٥"], ["n125_446_6_97", "الغدير في الكتاب والسنة والأدب — العلامة الأميني", 446, "ج٥"], ["n6_229_30_97", "مناقب آل أبي طالب — ابن شهرآشوب", 229, "ج٢"], ["n6_237_42_97", "مناقب آل أبي طالب — ابن شهرآشوب", 237, "ج٢"], ["n82_23_41_84", "الإرشاد — الشيخ المفيد، ج١", 6, "ج١"], ["n82_24_6_36", "الإرشاد — الشيخ المفيد، ج١", 7, "ج١"], ["n82_25_16_59", "الإرشاد — الشيخ المفيد، ج١", 8, "ج١"], ["n82_26_33_81", "الإرشاد — الشيخ المفيد، ج١", 9, "ج١"], ["n74_217_30_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 216, ""], ["n74_229_30_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 228, ""], ["n74_238_15_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 237, ""]], "5": [["n4_190_5_88", "مناقب آل أبي طالب — ابن شهرآشوب", 190, "ج٣"], ["n4_220_5_88", "مناقب آل أبي طالب — ابن شهرآشوب", 220, "ج٣"], ["n102_46_4_79", "الإمام علي رائد العدالة الاجتماعية والسياسية", 45, ""], ["n137_190_5_80", "بحار الأنوار — العلامة المجلسي", 189, "ج٣٢"], ["n41_267_13_90", "الإمام علي (ع) سيرته وقيادته — د. محمد حسين علي الصغير", 265, ""], ["n41_287_13_90", "الإمام علي (ع) سيرته وقيادته — د. محمد حسين علي الصغير", 285, ""], ["n41_298_13_90", "الإمام علي (ع) سيرته وقيادته — د. محمد حسين علي الصغير", 296, ""], ["n30_596_5_97", "كشف الغمة في معرفة الأئمة — الإربلي", 430, "ج١"], ["n30_607_5_97", "كشف الغمة في معرفة الأئمة — الإربلي", 441, "ج١"], ["n74_246_17_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 245, ""], ["n82_263_40_80", "الإرشاد — الشيخ المفيد، ج١", 246, "ج١"], ["n82_267_34_70", "الإرشاد — الشيخ المفيد، ج١", 250, "ج١"], ["n82_273_26_68", "الإرشاد — الشيخ المفيد، ج١", 256, "ج١"], ["n74_280_17_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 279, ""], ["n82_277_30_83", "الإرشاد — الشيخ المفيد، ج١", 260, "ج١"], ["n74_291_17_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 290, ""], ["n82_34_37_82", "الإرشاد — الشيخ المفيد، ج١", 17, "ج١"], ["n82_35_5_17", "الإرشاد — الشيخ المفيد، ج١", 18, "ج١"]], "6": [["n83_160_9_87", "بحار الأنوار — العلامة المجلسي", 155, "ج٤٠"], ["n83_190_9_84", "بحار الأنوار — العلامة المجلسي", 185, "ج٤٠"], ["n83_220_9_81", "بحار الأنوار — العلامة المجلسي", 215, "ج٤٠"], ["n83_340_9_76", "بحار الأنوار — العلامة المجلسي", 335, "ج٤٠"], ["n102_56_4_87", "الإمام علي رائد العدالة الاجتماعية والسياسية", 55, ""], ["n30_426_5_97", "كشف الغمة في معرفة الأئمة — الإربلي", 260, "ج١"], ["n30_483_5_55", "كشف الغمة في معرفة الأئمة — الإربلي", 317, "ج١"], ["n74_114_10_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 113, ""], ["n74_121_4_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 120, ""], ["n74_313_17_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 312, ""], ["n74_89_3_95", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 88, ""], ["n74_140_61_95", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 139, ""], ["n102_100_33_90", "الإمام علي رائد العدالة الاجتماعية والسياسية", 99, ""]], "7": [["n141_220_5_78", "بحار الأنوار — العلامة المجلسي", 215, "ج٤٢"], ["n141_250_5_78", "بحار الأنوار — العلامة المجلسي", 245, "ج٤٢"], ["n133_244_57_97", "منتهى الآمال — الشيخ عباس القمي", 242, "ج١"], ["n7_310_4_97", "إعلام الورى بأعلام الهدى — الطبرسي", 309, "ج١"], ["n7_390_4_97", "إعلام الورى بأعلام الهدى — الطبرسي", 389, "ج١"], ["n82_36_36_82", "الإرشاد — الشيخ المفيد، ج١", 19, "ج١"], ["n82_37_12_35", "الإرشاد — الشيخ المفيد، ج١", 20, "ج١"], ["n74_322_17_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 321, ""], ["n74_335_17_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 334, ""], ["n74_340_17_93", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 339, ""], ["n74_347_53_95", "الإمام علي من المهد إلى اللحد — السيد محمد كاظم القزويني", 346, ""], ["n41_356_5_93", "الإمام علي (ع) سيرته وقيادته — د. محمد حسين علي الصغير", 354, ""]]};
  var NZQ = {"n4_130_5_97": [{"q": "في القول المنقول بصيغة «قيل»: حين كان العربي يقول «إن ابني هذا عليّ»، ماذا كان يريد إن لم يقصد اسمه؟", "a": ["العلو", "يريد العلو", "به العلو"]}, {"q": "من معاني «العَلِيّ» أنه حيوان شديد الجري. ما هو؟", "a": ["الفرس", "فرس"]}, {"q": "مَن صاحب البيت «هو المثل الأعلى كفاك باسمه»؟", "a": ["العوني"]}], "n82_22_12_97": [{"q": "توسّد النبي (ص) في قبر فاطمة بنت أسد لتأمن بذلك من ماذا؟", "a": ["ضغطة القبر", "من ضغطة القبر", "الضغطة"]}, {"q": "لقّن النبي (ص) فاطمة بنت أسد الإقرار بولاية ابنها لتجيب به في أي موقف بعد الدفن؟", "a": ["المساءلة", "عند المساءلة", "المسائلة", "سؤال القبر", "الملكين"]}, {"q": "ربّت فاطمة بنت أسد النبيَّ (ص) في حجرها، فكان شاكراً لأي شيء منها؟", "a": ["برّها", "لبرّها"]}], "n144_10_9_74": [{"q": "في رواية «التهذيب»: كم ليلة كانت باقية من شهر رمضان حين قُبض أمير المؤمنين (ع)؟", "a": ["9", "تسع", "تسع ليال"]}, {"q": "في رواية «التهذيب»: قُبض (ع) ليلة أي يوم من الأسبوع؟", "a": ["الجمعة", "ليلة الجمعة"]}, {"q": "في رواية «التهذيب»: قبره «بالـ...» من نجف الكوفة. أكمل.", "a": ["الغري", "بالغري"]}], "n144_11_9_72": [{"q": "رُدّ في «البيان» قولُ «أول هاشمي»، لأن جماعة كانوا كذلك وأكبر منه. مَن هم؟", "a": ["إخوته", "اخوته", "أخوته", "إخوانه"]}, {"q": "اقترح «البيان» حمل «الأوّلية» على أي نوع حتى يمكن قبولها؟", "a": ["الإضافية", "الأولية الإضافية", "اضافية"]}, {"q": "لمّا بشّرت فاطمة أبا طالب بما قالت آمنة، أخبرها أنها ستلد مَن؟ (بصفتين للنبي)", "a": ["وصيه ووزيره", "بوصيه ووزيره", "وصي ووزير"]}], "n133_207_12_97": [{"q": "ما نوع الأخوّة بين أبي طالب وعبد الله والد النبي (ص) كما نصّت الصفحة؟", "a": ["شقيق", "أخ شقيق", "أخا شقيقا", "شقيقا", "أشقاء"]}, {"q": "في دعاء فاطمة بنت أسد عند البيت، ماذا كان المولود يفعل معها وهو في أحشائها ويؤنسها بحديثه؟", "a": ["يكلمني", "يكلمها", "الكلام", "التكلم"]}, {"q": "من أي جهة من البيت رأى العباس ويزيد أنه انفتح؟", "a": ["ظهره", "من ظهره", "الخلف", "من الخلف"]}], "n7_307_4_72": [{"q": "بأي وصف وصف الطبرسي شهر رجب؟ «شهر الله ...»", "a": ["الأصم"]}, {"q": "عند الطبرسي: كفّن النبي (ص) فاطمة بنت أسد بقميصه ليدرأ به عنها هوامّ ماذا؟", "a": ["القبر"]}, {"q": "استند الطبرسي في خبر تلقين فاطمة بنت أسد الإقرار بالولاية إلى ماذا؟ «كما اشتهرت به ...»", "a": ["الرواية"]}], "n30_298_5_60": [], "n6_196_27_97": [{"q": "حسب أبيات أمية بن الصلت: كم يوماً أُحصيت لمن نزلوا في عرس أبي طالب؟", "a": ["7", "سبعة", "سبع", "سبعة أيام"]}], "n6_197_4_60": [{"q": "لمّا بشّر الراهبُ أبا طالب، أيَّ برهان طلبه أبو طالب ليكون في وقته؟", "a": ["طعام من الجنة", "طعاما من الجنة", "طعام الجنة"]}, {"q": "ما اسم الراهب الذي بشّر أبا طالب؟", "a": ["المثرم", "المثرم بن دعيب"]}, {"q": "كم سنة كان ذلك الراهب قد عبد الله ولم يسأله حاجة؟ اكتب العدد.", "a": ["190", "مائة وتسعين", "مائة وتسعون"]}], "n74_15_30_93": [{"q": "حسب المؤلف: انشقّ الجدار ولم ينفتح الباب حتى لا يمكن إسناد الأمر إلى ماذا؟", "a": ["الصدفة"]}, {"q": "ماذا فعلت فاطمة حول الكعبة قبل أن تقف للدعاء؟", "a": ["طافت", "الطواف", "طافت حول الكعبة"]}, {"q": "ما اسم الجانب من الكعبة الذي انشق جداره؟", "a": ["المستجار", "بالمستجار"]}], "n74_16_5_92": [{"q": "في أي كتاب للشيخ الطوسي روى خبر الولادة عن الإمام الصادق (ع)؟", "a": ["الأمالي", "أماليه", "امالي"]}, {"q": "كم من الوقت جلست فاطمة بنت أسد على الرخامة الحمراء حتى وضعت وليدها؟", "a": ["ساعة"]}, {"q": "علّلت فاطمة بنت أسد اختيار الله لآسية بأنها عبدته كيف، في موضع لا يحب أن يُعبد فيه إلا اضطراراً؟", "a": ["سرا", "سراً", "بالسر"]}], "n74_20_50_95": [{"q": "ماذا كان النبي (ص) يفعل بالشيء قبل أن يُلقمه علياً (ع)؟", "a": ["يمضغه", "يمضغ", "المضغ"]}, {"q": "أكمل: «أنا وضعت في الصغر بـ... العرب».", "a": ["كلاكل", "بكلاكل"]}, {"q": "كم كان عمر أمير المؤمنين (ع) في نهاية المدة التي عاشها مع الرسول (ص)؟", "a": ["33", "ثلاثا وثلاثين", "ثلاث وثلاثين"]}], "n74_23_3_95": [{"q": "ذكر المؤلف أن تولّي الرسول تأديب عليّ (ع) إما أن يكون بوحي، أو على ماذا؟", "a": ["التفرس", "التفرس فيه", "الفراسة"]}, {"q": "حين طلب النبي من عمّه أحد أولاده، ماذا وعده أن يفعل ببلائه عنده؟", "a": ["أشكر", "يشكره", "الشكر", "أشكر لك بلاءك", "يشكر له"]}, {"q": "أكمل: «وتهدّلت أغصانه عن نبعة ...».", "a": ["الإمامة"]}], "n20_220_9_77": [{"q": "في «بيان» المجلسي: قول القوم «بعد هذا وهذه» متعلّق بأي قولين لهم؟ (كلمتان)", "a": ["نجدد ونشهد", "نجدد الإسلام ونشهد"]}], "n20_250_9_80": [], "n102_14_4_79": [{"q": "على ملّة أي نبي كان (ع) يتهجّد مع الرسول؟", "a": ["إبراهيم", "ابراهيم الخليل"]}, {"q": "في نص العهد أعلى الصفحة: أعطه من المنزلة ما لا يطمع فيه غيره، ليأمن بذلك ماذا؟", "a": ["اغتيال الرجال", "اغتيال الرجال له", "اغتيال الرجال له عندك"]}], "n30_318_5_60": [], "n30_323_5_60": [], "n74_21_17_56": [{"q": "مَن هو العَلَم الذي قال المؤلف إنه روى خبر مهد علي (ع) في «كشف اليقين»؟", "a": ["العلامة الحلي", "الحلي"]}, {"q": "ماذا قال النبي (ص) لعلي: «إلا أنك لست بنبي، ولكنك ...» (الكلمة التالية)", "a": ["وزير", "لوزير"]}, {"q": "كان النبي (ص) «يوجره» ماذا عند شربه؟", "a": ["اللبن"]}], "n74_36_17_93": [{"q": "اكتب رقم آية سورة البقرة التي افتتح بها المؤلف الحديث عن ليلة المبيت.", "a": ["207", "آية 207"]}, {"q": "عمّن ذكر المؤلف أنه تكلم في دفاعه عن النبي في «الليلة الماضية»؟", "a": ["أبو طالب", "ابي طالب", "ابا طالب"]}, {"q": "حسب المؤلف: خلق الله علياً (ع) ليكون أحسن ماذا؟", "a": ["وزير"]}], "n74_37_4_93": [{"q": "مَن الذي بارزه (ع) وناداه «يا قضم»؟", "a": ["طلحة بن أبي طلحة", "طلحه"]}, {"q": "بمَن أغرى المشركون حين لم يجسروا على النبي (ص)؟", "a": ["الصبيان", "بالصبيان"]}, {"q": "عن أي إمام رُويت قصة «القضم»؟", "a": ["الصادق", "جعفر الصادق", "ابو عبد الله", "أبي عبد الله"]}], "n74_39_3_95": [{"q": "بأي برد أمره النبي (ص) أن يشتمل؟ «ببردي ...»", "a": ["الحضرمي", "حضرمي"]}, {"q": "أكمل وصية النبي: «فأشدّ الناس بلاءً الأنبياء ثم ...» (كلمتان)", "a": ["الأمثل فالأمثل", "امثل فالامثل"]}, {"q": "مَن النبيّان اللذان ذكرهما النبي (ص) مثلاً لامتحان علي: خليله وذبيحه؟ اكتب اسم الذبيح.", "a": ["إسماعيل", "اسماعيل"]}], "n74_47_3_95": [{"q": "مَن الذي بعث به النبي (ص) بكتابه إلى علي يأمره بالمسير؟", "a": ["أبو واقد الليثي", "ابو واقد", "أبا واقد الليثي", "أبا واقد"]}, {"q": "إلى أين وصل أبو بكر مسايراً النبي خارج المدينة حسب مناقشة المؤلف؟", "a": ["قباء"]}, {"q": "اكتب رقم آية سورة النساء «ومن يخرج من بيته مهاجراً».", "a": ["100", "آية 100"]}], "n138_6_44_90": [], "n4_160_5_86": [{"q": "بأي لقب كان يُلقّب عمرو بن عبد ود؟ «... العرب».", "a": ["عماد", "عماد العرب"]}, {"q": "لماذا سُمّي عمرو «فارس ...»؟ اكتب اسم الوادي الذي سُمّي به.", "a": ["يليل", "فارس يليل"]}, {"q": "بكم «كور» عمّم النبي (ص) علياً بعمامته السحاب؟ اكتب العدد.", "a": ["9", "تسعة", "تسع", "تسعة أكوار"]}], "n73_10_9_77": [], "n144_190_8_78": [{"q": "لمّا استيقظ النبي (ص) ووجد الحية، ماذا أمر أبا رافع؟", "a": ["اقتلها", "بقتلها", "قتلها", "أن يقتلها"]}, {"q": "أكمل دعاء النبي لأبي رافع: «إن لكل نبي أميناً وإن أميني ...».", "a": ["أبو رافع", "ابو رافع"]}], "n144_250_8_70": [{"q": "في أعلى الصفحة: الضمير في «حبّه» على القول الظاهر يعود إلى مَن؟", "a": ["الله", "الله تعالى", "إلى الله"]}], "n144_270_8_63": [{"q": "في «بيان» الصفحة: ما معنى «الخميلة»؟", "a": ["القطيفة", "قطيفة"]}], "n144_290_8_66": [{"q": "عند أي موضع أتبع النبيُّ (ص) أبا بكر بعليٍّ (ع) ليأخذ منه براءة؟", "a": ["ذي الحليفة", "ذا الحليفة", "ذو الحليفة"]}, {"q": "مَن الذي لقيه الحارث بن مالك بمكة فسأله عن منقبة لعلي (ع)؟", "a": ["سعد بن مالك", "سعد"]}, {"q": "مما بلّغه علي: «ولا يطوف بالبيت ...». أكمل بكلمة.", "a": ["عريان", "عريانا"]}], "n6_206_35_97": [{"q": "اكتب رقم آية سورة الفرقان «وهو الذي خلق من الماء بشراً».", "a": ["54", "آية 54"]}, {"q": "أكمل قول كعب بن زهير: «... النبي وخير الناس كلهم».", "a": ["صهر"]}], "n7_262_4_97": [{"q": "مَن الرجل الذي قال للنبي (ص): «ألعامنا هذا أم للأبد؟»", "a": ["سراقة بن مالك", "سراقة", "سراقة بن مالك بن جعشم"]}, {"q": "من أي قبيلة كان الرجل الذي قال: «أنخرجنّ إلى منى ورؤوسنا تقطر»؟", "a": ["عدي", "بني عدي"]}, {"q": "في أي يوم خطب النبي (ص) الناس بمنى فودّعهم؟ «يوم ...»", "a": ["النفر", "يوم النفر"]}], "n7_375_4_97": [{"q": "مع مَن كانت راية الأنصار حسب رواية ابن عباس؟", "a": ["سعد بن عبادة", "سعد"]}, {"q": "ما معنى «التضوّر» الذي فعله علي ليلة المبيت حسب الهامش؟ «التلوّي من وجع ...»", "a": ["الضرب"]}, {"q": "كم راحلة استأجر علي (ع) للنبي وصاحبه ودليلهما؟ اكتب العدد.", "a": ["3", "ثلاث", "ثلاثة", "ثلاث رواحل"]}], "n30_515_30_97": [], "n30_558_8_97": [], "n30_587_5_97": [{"q": "ما اسم أسقف نجران الوافد على النبي (ص)؟", "a": ["أبو حارثة", "ابي حارثة", "ابا حارثة"]}, {"q": "في كم رجلاً من النصارى جاء؟ اكتب العدد.", "a": ["30", "ثلاثين", "ثلاثون"]}, {"q": "بعد أي صلاة جاؤوا إلى النبي (ص) يسألونه عن المسيح؟", "a": ["العصر", "صلاة العصر"]}], "n30_594_5_97": [{"q": "في هامش الصفحة: ما معنى «خفق النجم»؟", "a": ["غاب"]}, {"q": "لماذا لم يكن غدير خم موضع نزول؟ «لعدم ... و...»", "a": ["الماء والمرعى", "لعدم الماء والمرعى", "عدم الماء والمرعى"]}, {"q": "أكمل وصف ذلك اليوم: «وكان يوماً ... شديد الحرّ».", "a": ["قائضا", "قائظا"]}], "n136_30_8_97": [], "n136_18_10_93": [], "n133_140_10_95": [{"q": "عن أي عالمين يروي المؤلف خبر الغدير أول الصفحة؟ (الشيخ المفيد و...)", "a": ["الطبرسي"]}, {"q": "بماذا نادى منادي رسول الله (ص) في الناس؟", "a": ["الصلاة جامعة"]}, {"q": "أكمل: «قد دُعيت ويوشك أن ...».", "a": ["أجيب", "اجيب"]}], "n31_130_4_62": [{"q": "في أي موضع ناشد علي (ع) الناس: مَن سمع النبي يقول يوم الغدير ما قال؟", "a": ["الرحبة", "في الرحبة"]}, {"q": "كم رجلاً قام فشهد في رواية أول الصفحة؟ اكتب العدد.", "a": ["13", "ثلاثة عشر"]}, {"q": "في رواية عميرة بن سعد من الأمالي: كم قام فشهدوا؟ «... عشر»", "a": ["بضعة", "بضعة عشر"]}], "n74_51_5_93": [{"q": "في أي ليلة من الليالي جاء فصل «اقتران النورين»؟ «الليلة ...»", "a": ["الخامسة"]}, {"q": "اكتب رقم آية سورة النور «وأنكحوا الأيامى منكم».", "a": ["32", "آية 32"]}, {"q": "حسب المؤلف: النكاح كـ«...» يحفظ الإنسان من فساد الخلاعة (كلمة واحدة).", "a": ["الحصن", "حصن", "كالحصن"]}], "n74_66_10_93": [{"q": "مَن الإمام الذي روى خبر خروج علي ليلة بدر إلى الماء؟", "a": ["الباقر", "محمد الباقر", "أبي جعفر"]}, {"q": "مَن المَلَك الذي مرّ ثانياً بعد جبرئيل في ألف من الملائكة؟", "a": ["ميكائيل", "ميكال"]}, {"q": "كم «فضيلة» اختُص بها أمير المؤمنين تلك الليلة حسب المؤلف؟ اكتب العدد.", "a": ["3003", "ثلاثة آلاف وثلاث", "ثلاثة الاف وثلاث"]}], "n74_95_10_95": [], "n41_99_13_90": [{"q": "مَن الذي قرّع الممتنعين بالتعنيف بعد السقيفة حسب الصفحة، غير الذي تناولهم بالدرّة؟", "a": ["أبو عبيدة", "ابو عبيدة"]}, {"q": "مَن عمّ النبي الذي كان يرشّح علياً؟", "a": ["العباس"]}, {"q": "أبو سفيان يريد البيعة في بني مَن، مكيدةً أو حمية؟", "a": ["عبد مناف", "بني عبد مناف", "عبدمناف"]}], "n3_292_5_62": [{"q": "ما اسم الرجل الذي طلب من النبي (ص) القصاص؟", "a": ["سوادة بن قيس", "سوادة"]}, {"q": "ما الذي طلب النبي (ص) من بلال أن يأتي به من منزل فاطمة؟", "a": ["القضيب الممشوق", "القضيب"]}, {"q": "ما اسم ناقة النبي (ص) المذكورة في كلام الرجل؟", "a": ["العضباء"]}], "n3_351_5_88": [{"q": "مَن الذي سأله عبد الملك عن أمر المنادى باسمه من السماء؟", "a": ["الزهري"]}, {"q": "في جواب السؤال عن المنادى: مَن الإمام الذي قال الراوي إنه أخبره أن المهدي من ولد فاطمة؟", "a": ["علي بن الحسين", "زين العابدين", "السجاد", "الإمام السجاد"]}], "n7_269_4_97": [{"q": "اكتب رقم آية سورة آل عمران التي أمر النبي (ص) ابنته أن تقولها.", "a": ["144", "آية 144"]}, {"q": "أي يدَي أمير المؤمنين كانت تحت حنك النبي (ص) حين قُبض؟", "a": ["اليمنى", "اليمين", "يده اليمنى"]}, {"q": "أكمل ما أسرّه النبي (ص) إلى ابنته: أنها أوّل أهل بيته ... به.", "a": ["لحوقا", "لحوقاً"]}], "n7_314_4_97": [{"q": "ما رقم الباب الذي ذُكرت فيه النصوص على إمامته (ع)؟ اكتب العدد.", "a": ["2", "الثاني"]}, {"q": "استُدل على وجوب الإمامة في كل زمان بكونها ... في فعل الواجبات (كلمة).", "a": ["لطفا", "لطفاً"]}, {"q": "ما الشرط الذي ثبت وجوبه للإمام قطعاً ولا يُعرف إلا بالنص أو المعجز؟", "a": ["العصمة", "معصوما", "أن يكون معصوما"]}], "n125_434_6_97": [], "n125_444_6_97": [], "n125_446_6_97": [], "n6_229_30_97": [{"q": "عن أي إمام روي أن «عباد الرحمن» هم الأوصياء؟", "a": ["أبو جعفر", "الباقر", "أبي جعفر"]}, {"q": "اكتب رقم آية سورة الفرقان «وعباد الرحمن».", "a": ["63", "آية 63"]}, {"q": "أكمل: «اللهم فإني ... على قريش». (كلمة)", "a": ["أستعديك"]}], "n6_237_42_97": [{"q": "مَن الذي سأل الإمام الصادق عن آية المستضعفين؟", "a": ["عثمان بن أبان"]}, {"q": "أكمل قول الصادق: «والله ما منا إلا مقتول ...».", "a": ["شهيد"]}, {"q": "اكتب رقم آية سورة النساء التي سُئل عنها الإمام.", "a": ["98", "آية 98"]}], "n82_23_41_84": [{"q": "كم سنة كان مقامه (ع) مع رسول الله بعد البعثة؟ اكتب العدد.", "a": ["23", "ثلاثا وعشرين", "ثلاث وعشرين", "ثلاثة وعشرين"]}, {"q": "كم سنة منها كانت بمكة قبل الهجرة؟ اكتب العدد.", "a": ["13", "ثلاث عشرة", "ثلاثة عشر"]}, {"q": "كم كان عمره (ع) حين مضى رسول الله (ص)؟ اكتب العدد.", "a": ["33", "ثلاثا وثلاثين", "ثلاث وثلاثين", "ثلاثة وثلاثين"]}], "n82_24_6_36": [{"q": "بماذا حاز علي (ع) مع إخوته أنه أول من ولده هاشم ...؟ أكمل بكلمة.", "a": ["مرتين"]}, {"q": "مِن شيعته يوم وفاة النبي: خزيمة بن ثابت. بماذا لُقّب في النص؟", "a": ["ذو الشهادتين", "ذي الشهادتين"]}], "n82_25_16_59": [{"q": "في حديث المنزلة: عند توجهه (ص) إلى أين قال «أنت مني بمنزلة هارون من موسى»؟", "a": ["تبوك"]}, {"q": "أكمل: «ألست أولى بكم منكم ...؟».", "a": ["بأنفسكم"]}], "n82_26_33_81": [{"q": "كم سنة كانت إمامة أمير المؤمنين بعد النبي؟ اكتب العدد.", "a": ["30", "ثلاثين", "ثلاثون"]}, {"q": "كم سنة وأشهراً منها كان ممتحناً بجهاد المنافقين؟ اكتب عدد السنين.", "a": ["5", "خمس", "خمسة"]}, {"q": "في أي ليلة من أيام الأسبوع كانت وفاته (ع)؟", "a": ["الجمعة", "ليلة الجمعة"]}], "n74_217_30_93": [{"q": "كم كان عمر رسول الله (ص) حين مرض حسب المؤلف؟ اكتب العدد.", "a": ["63", "ثلاثا وستين", "ثلاث وستين"]}, {"q": "مِن خصائصه المذكورة: حديث الطائر المشوي وسدّ ماذا؟", "a": ["الأبواب", "سد الأبواب"]}, {"q": "اكتب رقم آية سورة آل عمران «وما محمد إلا رسول».", "a": ["144", "آية 144"]}], "n74_229_30_93": [{"q": "في أي يوم من شهر صفر كانت وفاة النبي (ص)؟ اكتب العدد.", "a": ["28", "الثامن والعشرين", "ثمانية وعشرين"]}, {"q": "بأي شيء كان (ع) يصلح قبر رسول الله (ص)؟", "a": ["بمسحاته", "مسحاته", "المسحاة", "بمسحاة"]}, {"q": "مَن روى عنه (ع) قوله «أنتظر أشقاها»؟", "a": ["ابن نباتة", "الأصبغ بن نباتة"]}], "n74_238_15_93": [{"q": "لمّا أُشير على عمر بابنه للخلافة، ما اسم ابنه؟", "a": ["عبد الله", "عبدالله", "عبد الله بن عمر"]}, {"q": "كم عدد من رشّحهم عمر للشورى؟ اكتب العدد.", "a": ["6", "ستة"]}, {"q": "مَن من الستة اسمه «عبد الرحمن بن ...»؟ أكمل.", "a": ["عوف", "عبد الرحمن بن عوف"]}], "n4_190_5_88": [{"q": "إلى دار مَن ذُهب بعائشة بعد الجمل؟ (ابن خلف)", "a": ["عبد الله بن خلف", "عبد الله بن خلف الخزاعي", "عبدالله بن خلف"]}, {"q": "كم عدد البدريين الذين كانوا مع أمير المؤمنين يوم الجمل؟ اكتب العدد.", "a": ["80", "ثمانون", "ثمانين"]}, {"q": "في أي موضع كانت وقعة الجمل؟", "a": ["الخريبة", "بالخريبة"]}], "n4_220_5_88": [{"q": "ما اسم أول خارجي خرج للقتال (ابن العيزار الطائي)؟", "a": ["أخنس", "أخنس بن العيزار", "الأخنس"]}, {"q": "كم عدد الذين انفلتوا من الخوارج؟ اكتب العدد.", "a": ["9", "تسعة", "تسع"]}, {"q": "في أي سنة هجرية كان ذلك حسب آخر الصفحة؟ اكتب العدد.", "a": ["38", "ثمان وثلاثين", "ثمان وثلاثون", "ثمانية وثلاثين"]}], "n102_46_4_79": [], "n137_190_5_80": [], "n41_267_13_90": [{"q": "مَن الذي وعظ القوم قائلاً «ما أنصفتم نبيكم»؟", "a": ["عمار بن ياسر", "عمار"]}, {"q": "قُتل أخ لرجل من أصحاب الإمام فحمله إليه. ما اسم هذا الرجل (ابن بديل)؟", "a": ["عبد الله بن بديل", "عبد الله", "عبدالله بن بديل"]}, {"q": "قال طلحة والزبير: بايعناك ...؟ أكمل.", "a": ["كارهين", "مكرهين"]}], "n41_287_13_90": [{"q": "المشرعة التي امتلكها علي (ع) بصفين كانت على أي نهر؟", "a": ["الفرات"]}, {"q": "في أي سنة كان ذو الحجة الذي جُعل للمحاورة؟ اكتب العدد.", "a": ["36", "ستة وثلاثين", "ست وثلاثين"]}, {"q": "كم كان جيش علي (ع) حسب ما «يزعمون»؟ اكتب العدد.", "a": ["100000", "مائة ألف", "مئة ألف", "100 ألف"]}], "n41_298_13_90": [{"q": "في أي موضع اجتمع الحكمان؟", "a": ["دومة الجندل", "بدومة الجندل"]}, {"q": "مَن كان على الصلاة في الوفد الذي مع أبي موسى؟", "a": ["ابن عباس", "عبد الله بن عباس"]}, {"q": "مَن كان أمير ذلك الوفد؟", "a": ["شريح بن هانئ", "شريح بن هاني", "شريح"]}], "n30_596_5_97": [], "n30_607_5_97": [], "n74_246_17_93": [{"q": "كم كانت مدة خلافة عثمان؟ اكتب عدد السنين.", "a": ["11", "إحدى عشرة", "احد عشر"]}, {"q": "وكم شهراً زيادة على السنين؟ اكتب العدد.", "a": ["11", "أحد عشر", "احد عشر"]}, {"q": "مَن من الصحابة المشيرين بعلي غير عمار وأبي أيوب؟", "a": ["أبو الهيثم بن التيهان", "ابو الهيثم", "ابن التيهان"]}], "n82_263_40_80": [{"q": "قال (ع): لا يدّعي طلحة الخلافة إلا أنه ابن عم ...؟", "a": ["عائشة"]}, {"q": "ولا يدّعيها الزبير إلا أنه صهر ...؟ (مَن المقصود؟)", "a": ["أبيها", "أبوها", "أبي بكر", "ابو بكر"]}, {"q": "وصف (ع) عائشة بأنها الراكبة ماذا؟", "a": ["الجمل"]}], "n82_267_34_70": [{"q": "لماذا استأذنه طلحة والزبير حسب خطبته؟ للخروج إلى ...", "a": ["العمرة"]}, {"q": "مَن الذين قالوا: «نحن أنصارك وأعوانك على عدوك»؟ «أهل ...»", "a": ["الكوفة", "أهل الكوفة"]}, {"q": "أكمل دعاءه: «فاحلل ما عقدا ولا تحكم ما ...».", "a": ["أبرما"]}], "n82_273_26_68": [{"q": "مَن الذي خرج «في عنقه المصحف» يزعم أنه ناصر أمه؟", "a": ["كعب بن سور", "كعب"]}, {"q": "أكمل قوله (ع) عن طلحة: «هذا ... بيعتي».", "a": ["الناكث"]}, {"q": "أكمل: «ثم استفتح وخاب كل جبار ...».", "a": ["عنيد"]}], "n74_280_17_93": [{"q": "مَن الذي شارك معاوية وأعانه على أن تكون مصر له؟", "a": ["عمرو بن العاص", "عمرو"]}, {"q": "من أي مدينة رجع الإمام بعد الجمل قبل أن يكتب لمعاوية؟ (أين انتهت الغزوة)", "a": ["البصرة"]}, {"q": "إلى أي مدينة رجع الإمام مظفراً؟", "a": ["الكوفة"]}], "n82_277_30_83": [{"q": "أكمل: «ألا وإن الرعية الفاجرة تهلك بالإمام ...».", "a": ["الفاجر"]}, {"q": "أكمل: «وتكأكأتم عليّ تكأكؤ الإبل على ...».", "a": ["حياضها"]}, {"q": "أكمل: «وقد أصبح معاوية ... لما في يديه من حقي».", "a": ["غاصبا"]}], "n74_291_17_93": [{"q": "كم ألفاً صار عدد الخوارج بعد انضمام الجماعة الأخرى؟ اكتب العدد.", "a": ["12000", "12", "اثنا عشر ألفا", "اثني عشر ألفا", "اثنا عشر"]}, {"q": "في أي موضع نزلوا؟", "a": ["حروراء", "الحروراء"]}, {"q": "مَن أمير القتال الذي نادى به مناديهم؟", "a": ["شبث بن ربعي", "شبث"]}], "n82_34_37_82": [{"q": "أين اجتمع النفر من الخوارج فتذاكروا الأمراء؟", "a": ["مكة", "بمكة"]}, {"q": "عند انقضاء أي شعيرة تعاهدوا على التنفيذ؟", "a": ["الحج"]}, {"q": "ما اسم أبي مخنف كما في الصفحة (ابن يحيى)؟", "a": ["لوط", "لوط بن يحيى"]}], "n82_35_5_17": [{"q": "مَن تكفّل بقتل معاوية؟", "a": ["البرك بن عبد الله", "البرك", "البرك التميمي"]}, {"q": "مَن تكفّل بقتل عمرو بن العاص؟", "a": ["عمرو بن بكر", "عمرو بن بكر التميمي"]}], "n83_160_9_87": [{"q": "حسب أخبار أبي رافع: أين جمع علي (ع) كتاب الله قبل أن يمضي به إلى منزله؟ «في ...»", "a": ["ثوب", "في ثوب"]}, {"q": "حسب أخبار أهل البيت: آلى ألا يضع رداءه على عاتقه إلا لماذا حتى يؤلّف القرآن؟", "a": ["للصلاة", "الصلاة"]}], "n83_190_9_84": [{"q": "أكمل قوله (ع): «كنت إذا سألت رسول الله أعطاني وإذا سكت ...».", "a": ["ابتدأني", "إبتدأني"]}, {"q": "مَن الذي كان عند أمير المؤمنين فسأله: «هل ترى ما أرى؟»", "a": ["الحارث الأعور", "الحارث", "حارث الأعور"]}, {"q": "ما معنى «الترعة» حسب البيان؟", "a": ["الباب", "باب"]}], "n83_220_9_81": [{"q": "من أي بئر أمر النبي (ص) أن يُغسّل بسبع قرب؟", "a": ["غرس", "بئر غرس"]}, {"q": "مَن راوية الخبر من زوجات النبي: «ادعوا لي خليلي»؟", "a": ["أم سلمة", "ام سلمة"]}, {"q": "قال (ع): «حدّثني ... حديث، كل حديث يفتح ... باب». ما العدد المحذوف؟", "a": ["1000", "ألف", "الف"]}], "n83_340_9_76": [{"q": "مِمَّن مِن النساء كان أمير المؤمنين (ع) يكره أن يسلّم عليها؟ «... منهن»", "a": ["الشابة"]}, {"q": "أكمل تعليله: «فيدخل عليّ أكثر مما ... من الأجر».", "a": ["أطلب"]}], "n102_56_4_87": [{"q": "مَن الذي ولّاه (ع) مصر وكتب إليه العهد؟ (اسمه الكامل أو الأول والأب)", "a": ["مالك بن الحارث الأشتر", "مالك الأشتر", "الأشتر", "مالك بن الحارث"]}, {"q": "أي منظمة دولية ذكرت الصفحة أن تقريرها اقتبس من العهد؟", "a": ["الأمم المتحدة", "منظمة الأمم المتحدة"]}, {"q": "مَن شارح العهد الذي نقلت الصفحة قوله (كمال الدين ...)؟", "a": ["البحراني", "كمال الدين البحراني"]}], "n30_426_5_97": [], "n30_483_5_55": [], "n74_114_10_93": [{"q": "في أي ليلة جاء بحث «علي والعلم»؟ «الليلة ...»", "a": ["الثامنة"]}, {"q": "اكتب رقم آية سورة الزمر «هل يستوي الذين يعلمون».", "a": ["9", "آية 9"]}, {"q": "أكمل الحديث: «طلب العلم ... على كل مسلم».", "a": ["فريضة"]}], "n74_121_4_93": [{"q": "أكمل: «هذا ... العلم، هذا لعاب رسول الله».", "a": ["سفط"]}, {"q": "مَن روى عنه (ع): «عندي علم المنايا والبلايا»؟", "a": ["سلمان"]}, {"q": "مَن روى كتاب خطب أمير المؤمنين عن زيد بن وهب؟", "a": ["إسماعيل بن مهران السكوني", "إسماعيل بن مهران", "السكوني"]}], "n74_313_17_93": [{"q": "مَن والي البصرة الذي كتب إليه (ع) الكتاب المذكور؟", "a": ["عثمان بن حنيف"]}, {"q": "اكتب رقم آية سورة القيامة «بل الإنسان على نفسه بصيرة».", "a": ["14", "آية 14"]}, {"q": "حسب المؤلف: كان الإمام رئيس حكومة يحكم على أي جزء من الأرض؟", "a": ["نصف الكرة الأرضية", "نصف الأرض", "النصف"]}], "n74_89_3_95": [{"q": "في أي ليلة جاء بحث «علي والقرآن»؟ «الليلة ...»", "a": ["السابعة"]}, {"q": "ماذا قرن الرسول بالقرآن في حديث الثقلين؟", "a": ["العترة", "عترته", "أهل بيته"]}, {"q": "أكمل: «وإنهما لن يفترقا حتى يردا عليّ ...».", "a": ["الحوض"]}], "n74_140_61_95": [{"q": "اكتب رقم آية سورة البقرة «ومن يؤتى الحكمة».", "a": ["269", "آية 269"]}, {"q": "أكمل: «أنا مدينة ... وعلي بابها» (حسب هذه الصفحة تحديداً).", "a": ["الحكمة"]}, {"q": "مَن المفسر الذي ذكر في تفسير الآية وجوهاً؟", "a": ["الطبرسي"]}], "n102_100_33_90": [], "n141_220_5_78": [], "n141_250_5_78": [], "n133_244_57_97": [{"q": "مَن ابنته (ع) التي روت حاله ليلة تسع عشرة؟", "a": ["أم كلثوم", "ام كلثوم"]}, {"q": "خبز قرصَي الإفطار كان من أي حبوب؟", "a": ["الشعير"]}, {"q": "بأي إدام أكل قرصاً واحداً بعد أن رُفع الآخر؟", "a": ["الملح", "الملح الجريش", "ملح"]}], "n7_310_4_97": [{"q": "اكتب رقم الفصل الذي فيه وقت وفاته (ع) وتاريخ عمره.", "a": ["3", "الثالث"]}, {"q": "إلى نحو أي جزء من الليل من ليلة الحادي والعشرين قضى نحبه؟", "a": ["الثلث", "ثلث", "ثلث الليل"]}, {"q": "كان لا يزيد في عشائه على كم لقم؟ اكتب العدد.", "a": ["3", "ثلاث", "ثلاثة"]}], "n7_390_4_97": [{"q": "من أي قبيلة كان أصحاب ابن ملجم الذين زارهم فصادف قطام؟ «تيم ...»", "a": ["الرباب", "تيم الرباب"]}, {"q": "كم ألف درهم كان صداق قطام؟ اكتب العدد.", "a": ["3000", "3", "ثلاثة آلاف", "ثلاثة"]}, {"q": "في أي مدينة اجتمع النفر من الخوارج؟", "a": ["مكة", "بمكة"]}], "n82_36_36_82": [{"q": "مَن ألقى إليه القوم ما في نفوسهم فواطأهم عليه؟", "a": ["الأشعث بن قيس", "الأشعث", "الاشعث"]}, {"q": "أي صحابي كان بائتاً في المسجد تلك الليلة؟ (ابن عدي)", "a": ["حجر", "حجر بن عدي"]}, {"q": "في ليلة أي يوم من أيام الأسبوع أتوا قطام آخر مرة؟", "a": ["الأربعاء", "ليلة الأربعاء"]}], "n82_37_12_35": [{"q": "مَن الأزدي الذي قال: إني لأصلي تلك الليلة في المسجد الأعظم؟", "a": ["محمد بن عبد الله بن محمد", "عبد الله بن محمد الأزدي", "محمد الأزدي", "محمد بن عبد الله"]}, {"q": "قريباً من أي موضع رأى رجالاً يصلّون؟", "a": ["السدة"]}, {"q": "مَن أراد أن يمضي إلى أمير المؤمنين ليحذّره؟", "a": ["حجر", "حجر بن عدي"]}], "n74_322_17_93": [{"q": "اكتب رقم آية سورة الأحزاب «من المؤمنين رجال صدقوا».", "a": ["23", "آية 23"]}, {"q": "خطب النبي (ص) بشأن رمضان في آخر جمعة من أي شهر؟", "a": ["شعبان"]}, {"q": "ما أفضل الأعمال في شهر رمضان حسب جواب النبي لعلي؟ «... عن محارم الله»", "a": ["الورع"]}], "n74_335_17_93": [{"q": "كيف صلّى الإمام صلاة الصبح بعد الضربة؟ «من ...»", "a": ["جلوس", "من جلوس", "جالسا"]}, {"q": "مَن من ابنيه قال: «يا أبتاه من لنا بعدك؟»", "a": ["الحسين"]}, {"q": "إلى أين طلب (ع) أن يحملوه بعد الصلاة؟", "a": ["منزلي", "إلى منزلي", "المنزل", "منزله", "بيته"]}], "n74_340_17_93": [{"q": "ما اسم الطبيب الذي نظر في جرح الإمام (ابن عمرو بن هاني)؟", "a": ["أثير", "أثير بن عمرو", "أثير بن عمرو السكوني"]}, {"q": "رئة أي حيوان طلب الطبيب؟", "a": ["شاة", "الشاة", "خروف"]}, {"q": "مَن الذي روى وصيته لأولاده ليلة إحدى وعشرين؟", "a": ["محمد بن الحنفية", "ابن الحنفية", "محمد"]}], "n74_347_53_95": [{"q": "مَن الذي قام يؤبّن الإمام بعد دفنه؟", "a": ["صعصعة بن صوحان", "صعصعة"]}, {"q": "أكمل التأبين: «فلقد طاب مولدك، وقوي ...».", "a": ["صبرك"]}, {"q": "وأكمل: «وعظم جهادك وظفرت ...».", "a": ["برأيك"]}], "n41_356_5_93": [{"q": "مَن الذي قبض على ابن ملجم وصرعه؟ (ابن نوفل)", "a": ["المغيرة", "المغيرة بن نوفل"]}, {"q": "بكم قال ابن ملجم إنه اشترى سيفه؟ اكتب العدد.", "a": ["1000", "ألف"]}, {"q": "في أي سجدة أهوى عليه بالسيف؟ اكتب رقمها.", "a": ["2", "الثانية", "السجدة الثانية"]}]};
  function lifeNorm(s) {
    return String(s).replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 1632); }).replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 1776); })
      .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ئ/g, "ي").replace(/ؤ/g, "و").replace(/ء/g, "").replace(/عبد الله/g, "عبدالله").replace(/(^| )(ابي|ابا)(?= )/g, "$1ابو").replace(/[.،؟!«»()"':]/g, " ").replace(/\s+/g, " ").replace(/^ | $/g, "").replace(/(^| )ال/g, "$1");
  }
  // تصحيح متساهل بقواعد ثابتة: كلمات الحشو، صيغ الأعداد، وغلطة إملائية بسيطة
  var LIFE_FILL = { "هو": 1, "هي": 1, "هم": 1, "انه": 1, "اسمه": 1, "اسمها": 1, "جواب": 1, "يعني": 1, "سيدنا": 1, "صحابي": 1, "امام": 1, "سيده": 1, "عليه": 1, "سلام": 1, "ص": 1, "ع": 1, "رض": 1 };
  var LIFE_UNIT = { "سنه": 1, "سنين": 1, "سنوات": 1, "عاما": 1, "عام": 1, "شهر": 1, "شهرا": 1, "اشهر": 1, "يوم": 1, "يوما": 1, "ايام": 1, "رجل": 1, "رجلا": 1, "رجال": 1, "مره": 1, "مرات": 1, "درهم": 1, "ثوب": 1, "اثواب": 1, "صاع": 1, "صاعا": 1, "اصوع": 1, "باب": 1, "تكبيره": 1, "تكبيرات": 1, "آيه": 1, "ايه": 1, "رقم": 1, "صفر": 1, "موضع": 1, "موضعا": 1, "فضيله": 1, "كور": 1, "اكوار": 1, "لقم": 1, "راحله": 1, "رواحل": 1 };
  var LIFE_NUM = { "واحد": 1, "واحده": 1, "اثنان": 2, "اثنين": 2, "اثنتين": 2, "اثنا": 2, "اثني": 2, "ثلاث": 3, "ثلاثه": 3, "ثلاثا": 3, "اربع": 4, "اربعه": 4, "خمس": 5, "خمسه": 5, "ست": 6, "سته": 6, "سبع": 7, "سبعه": 7, "سبعا": 7, "ثمان": 8, "ثماني": 8, "ثمانيه": 8, "تسع": 9, "تسعه": 9, "عشر": 10, "عشره": 10, "احد": 1, "احدي": 1, "عشرون": 20, "عشرين": 20, "ثلاثون": 30, "ثلاثين": 30, "اربعون": 40, "اربعين": 40, "خمسون": 50, "خمسين": 50, "ستون": 60, "ستين": 60, "سبعون": 70, "سبعين": 70, "ثمانون": 80, "ثمانين": 80, "تسعون": 90, "تسعين": 90, "مايه": 100, "ميه": 100, "مايتان": 200, "مايتين": 200 };
  function lifeNumber(words) {
    var total = 0, cur = 0, got = false, i, w, digits = false;
    for (i = 0; i < words.length; i++) {
      w = words[i];
      if (/^[0-9]+$/.test(w)) { if (got) return null; cur = +w; got = true; digits = true; continue; }
      if (w !== "ف" && w !== "اف" && !LIFE_NUM.hasOwnProperty(w) && w.charAt(0) === "و") w = w.slice(1);
      if (LIFE_UNIT[w] === 1) continue;
      if (w === "ف" || w === "اف") { if (digits && cur >= 1000) return null; total += (cur || 1) * 1000; cur = 0; got = true; }
      else if (LIFE_NUM.hasOwnProperty(w)) { if (digits) return null; cur += LIFE_NUM[w]; got = true; }
      else if (!LIFE_FILL[w]) return null;
    }
    return got ? total + cur : null;
  }
  function lifeCore(t) { return t.split(" ").filter(function (w) { return !LIFE_FILL[w]; }).join(" "); }
  function lifeTypo(typed, want) {
    if (typed === want) return true;
    if (/[0-9]/.test(want) || LIFE_NUM.hasOwnProperty(want) || LIFE_NUM.hasOwnProperty(typed)) return false;
    if (typed === want + "ا" || typed + "ا" === want) return want.length >= 4;
    var i = 0, a = typed, b = want;
    while (i < a.length && a.charAt(i) === b.charAt(i)) i++;
    // حرف مكرر بالغلط
    if (b.length >= 4 && a.length === b.length + 1 && a.slice(0, i) + a.slice(i + 1) === b && (a.charAt(i) === a.charAt(i - 1))) return true;
    if (b.length < 6 || a.length < 5 || /^(سليمان|سلمان)$/.test(b) || /^(سليمان|سلمان)$/.test(a)) return false;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a.charAt(i) === b.charAt(i + 1) && a.charAt(i + 1) === b.charAt(i) && a.slice(i + 2) === b.slice(i + 2));
    if (a.length === b.length + 1) return a.slice(i + 1) === b.slice(i);
    if (a.length + 1 === b.length) return a.slice(i) === b.slice(i + 1);
    return false;
  }
  function lifeMatch(input, answers) {
    var v = lifeNorm(input), core = lifeCore(v), k, a, ac, x, y, i, typos, n;
    if (!v) return false;
    for (k = 0; k < answers.length; k++) {
      a = lifeNorm(answers[k]); if (a === v) return true;
      // الأعداد: لا تساهل بالقيمة
      if (/^[0-9]+$/.test(a)) { n = lifeNumber(v.split(" ")); if (n === +a) return true; continue; }
      ac = lifeCore(a); if (!ac || !core) continue;
      if (core.replace(/ /g, "") === ac.replace(/ /g, "")) return true;
      x = core.split(" "); y = ac.split(" "); if (x.length !== y.length) continue;
      for (i = 0, typos = 0; i < x.length; i++) if (x[i] !== y[i]) { if (!lifeTypo(x[i], y[i])) { typos = 2; break; } typos++; }
      if (typos <= 1) return true;
    }
    return false;
  }
  function lifeShuffle(a) { var i, j, t; a = a.slice(); for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var lifeSeen = {};
  try { lifeSeen = JSON.parse(localStorage.getItem("lifeSeen") || "{}") || {}; } catch (e) { lifeSeen = {}; }
  function lifeMark(q, ok) { lifeSeen[q.q] = ok ? 1 : 0; try { localStorage.setItem("lifeSeen", JSON.stringify(lifeSeen)); } catch (e) {} }
  function lifeFresh(q) { return !lifeSeen.hasOwnProperty(q.q); }
  // الصفحة بثلاثة أسئلة فأكثر: الأخير محجوز للاختبار النهائي حتى لا يتكرر سؤال
  function lifePagePart(list) { return list.length > 2 ? list.slice(0, -1) : list; }
  function lifeWrongRow(box, w, src) {
    box.appendChild(el("div", "lfqr", "• " + w.q));
    box.appendChild(el("div", "lfqr", "✔️ الجواب: " + w.a[0] + (src ? " 📖 " + src : "")));
  }
  // يطرح الأسئلة واحداً بعد الآخر ولا يكشف الصح والغلط إلا في النهاية ولا يكشف الصح والغلط إلا في النهاية
  function lifeRun(box, items, done) {
    var i = 0, wrong = [];
    function step() {
      var it = items[i], used = false;
      lifeMark(it.q, false);
      box.innerHTML = "";
      box.appendChild(el("div", "lfqr", "السؤال " + (i + 1) + " من " + items.length));
      box.appendChild(el("div", "lfqt", "❓ " + it.q.q));
      var inp = el("input", "lfqi"); inp.type = "text"; inp.placeholder = "اكتب الجواب هنا"; inp.setAttribute("autocomplete", "off");
      var send = el("button", "lfqn", i + 1 < items.length ? "التالي ⬅" : "صحّح");
      var check = function () {
        if (used || !lifeNorm(inp.value)) return;
        used = true;
        var ok = lifeMatch(inp.value, it.q.a); lifeMark(it.q, ok); if (!ok) wrong.push(it);
        i++; if (i < items.length) step(); else done(wrong);
      };
      send.onclick = check; inp.onkeydown = function (e) { if (e.keyCode === 13) check(); };
      box.appendChild(inp); box.appendChild(send);
    }
    step();
  }
  function lifeQuiz(list, src) {
    var box = el("div", "lfq");
    function live(on) {
      var host = box.parentNode && box.parentNode.parentNode; if (!host) return;
      host.classList.toggle("quizzing", on); box.classList.toggle("live", on);
      box.scrollIntoView({ block: "center" });
    }
    var mine = lifePagePart(list);
    function start() {
      var left = mine.filter(lifeFresh);
      if (!left.length) { ready(); return; }
      live(true);
      lifeRun(box, lifeShuffle(left).map(function (q) { return { q: q }; }), function () { live(false); ready(); });
    }
    function ready() {
      var left = mine.filter(lifeFresh).length;
      box.innerHTML = "";
      if (left) {
        var st = el("button", "lfqn", "📝 اختبر نفسك بهذه الصفحة"); st.onclick = start;
        box.appendChild(st);
        box.appendChild(el("div", "lfqr", "عدد الأسئلة: " + left + "، وكل سؤال يظهر مرة واحدة فقط. الصفحة تختفي أثناء الاختبار."));
        return;
      }
      var wrong = mine.filter(function (q) { return !lifeSeen[q.q]; });
      box.appendChild(el("div", "lfqt", wrong.length ? "❌ لم تعبر: أصبت " + (mine.length - wrong.length) + " من " + mine.length + "." : "✅ أحسنت، عبرت الصفحة " + mine.length + " من " + mine.length + "."));
      wrong.forEach(function (w) { lifeWrongRow(box, w); });
      box.appendChild(el("div", "lfqr", "📖 " + src));
    }
    ready(); return box;
  }
  function lifeExam() {
    var N = 20, PASS = 18, box = el("div", "lfq"), pool = [];
    LIFE.forEach(function (c) {
      (NZMAN[c[0]] || []).forEach(function (it) {
        (NZQ[it[0]] || []).slice(lifePagePart(NZQ[it[0]] || []).length).forEach(function (q) {
          pool.push({ q: q, src: c[1] + " — " + it[1] + (it[3] && it[1].indexOf(it[3]) < 0 ? "، " + it[3] : "") + "، ص" + it[2] });
        });
      });
    });
    function fresh() { return pool.filter(function (p) { return lifeFresh(p.q); }); }
    function start() { var f = fresh(); if (f.length < N) { ready(); return; } lifeRun(box, lifeShuffle(f).slice(0, N), end); box.scrollIntoView({ block: "center" }); }
    function ready() {
      box.innerHTML = "";
      box.appendChild(el("div", "lfqt", "🎓 الاختبار النهائي"));
      box.appendChild(el("div", "lfqr", N + " سؤالاً عشوائياً من الفصول السبعة، بلا ذكر الفصل ولا المصدر. النجاح من " + PASS + "."));
      if (fresh().length < N) { box.appendChild(el("div", "lfqr", "انتهت أسئلة الاختبار النهائي، ولا يتكرر سؤال.")); return; }
      var st = el("button", "lfqn", "ابدأ الاختبار"); st.onclick = start; box.appendChild(st);
    }
    function end(wrong) {
      var ok = N - wrong.length;
      box.innerHTML = "";
      box.appendChild(el("div", "lfqt", (ok >= PASS ? "✅ نجحت: " : "❌ لم تنجح: ") + ok + " من " + N + "."));
      if (wrong.length) box.appendChild(el("div", "lfqr", "راجع هذه المواضع:"));
      wrong.forEach(function (w) { lifeWrongRow(box, w.q, w.src); });
      var nx = el("button", "lfqn", "اختبار جديد ⬅"); nx.onclick = start; box.appendChild(nx);
    }
    ready(); return box;
  }
  var LIFE = [
    [1, "ولادته ونشأته", "ولادته في جوف الكعبة ونشأته في بيت النبي (ص)", "🕋", [["خ192"]]],
    [2, "إسلامه ومواقفه", "سبقه إلى الإسلام ومبيته على فراش النبي (ص)", "🌙", [["خ236"]]],
    [3, "حياته مع النبي", "زواجه من الزهراء وجهاده معه ومشاهده", "🕌", []],
    [4, "أحداث ما بعد وفاة النبي", "وفاة النبي والسقيفة وما جرى بعدها", "📜", "P4"],
    [5, "خلافته والمعارك", "بيعته بالخلافة والجمل وصفين والنهروان", "⚔️", "P5"],
    [6, "علمه وخطبه وحكمه", "علمه وخطابته وبلاغته", "📚", []],
    [7, "شهادته وسيرته الأخيرة", "ضربة ابن ملجم ووصاياه واستشهاده", "🗡", "P7"]
  ];

  function lifeKeys(c) {
    var g = c[4];
    if (g === "P4") return [["بعد وفاة النبي (ص)", NAHJE[0][5][1][1]], ["زمن الخلفاء قبله والشورى", NAHJE[0][5][2][1]]];
    if (g === "P5") return [["بيعته بالخلافة", NAHJE[0][5][3][1]], ["الجمل", NAHJE[1][5][0][1]], ["صفين", NAHJE[2][5][0][1]], ["التحكيم", NAHJE[2][5][1][1]], ["النهروان", NAHJE[3][5][0][1]]];
    if (g === "P7") return [["مصر والغارات", NAHJE[4][5][0][1]], ["ليلة الضربة وما بعدها", NAHJE[4][5][1][1]]];
    return g.length ? [["", g[0]]] : [];
  }
  function lifeZoom(src, cap) {
    var ov = el("div", "lfzoom");
    var bar = el("div", "lfzbar");
    var cb = el("button", "chip", "✕ إغلاق"); cb.onclick = function () { document.body.removeChild(ov); };
    bar.appendChild(cb); bar.appendChild(el("span", null, cap));
    var wr = el("div", "lfzwrap"); var im = el("img"); im.src = src; wr.appendChild(im);
    ov.appendChild(bar); ov.appendChild(wr); document.body.appendChild(ov);
  }
  function renderLife(v) {
    titleEl.textContent = "حياة الإمام علي";
    var hero = el("div", "lfhero");
    hero.appendChild(el("div", "lfh1", "حياة الإمام علي"));
    hero.appendChild(el("div", "lfh2", "عليه السلام"));
    hero.appendChild(el("div", "lfh3", "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ"));
    viewEl.appendChild(hero);
    viewEl.appendChild(el("div", "nznote", "كل فصل هنا صور مقتطعة من صفحات كتب شيعية كما هي، مع اسم الكتاب ورقم الصفحة، وليس فيها كلام من عندنا. ويزداد عدد المصادر في كل تحديث."));
    LIFE.forEach(function (c) {
      var n = (NZMAN[c[0]] || []).length;
      var b = el("button", "lfrow");
      b.appendChild(el("span", "lfico", c[3]));
      var t = el("span", "lft"); t.appendChild(el("b", null, c[1])); t.appendChild(el("span", "nrs", n ? (n + " مقطع من الكتب") : "قيد الإعداد"));
      b.appendChild(t); b.appendChild(el("span", "nrp", "‹"));
      b.onclick = function () { go({ type: "lifech", n: c[0] }); };
      viewEl.appendChild(b);
    });
    viewEl.appendChild(lifeExam());
  }
  function renderLifeCh(v) {
    var c = null; LIFE.forEach(function (x) { if (x[0] === v.n) c = x; });
    if (!c) { go({ type: "life" }); return; }
    titleEl.textContent = c[1];
    var items = NZMAN[c[0]] || [];
    var hd = el("div", "lfcard");
    hd.appendChild(el("div", "lfct", c[3] + " " + c[1]));
    hd.appendChild(el("div", "nrs", c[2]));
    hd.appendChild(el("span", "nzbadge", items.length + " مقطع مصوّر من الكتب"));
    viewEl.appendChild(hd);
    var tabs = el("div", "lftabs"); var body = el("div");
    var cur = v.tab || "t";
    [["t", "النصوص والمقاطع"], ["s", "الدليل والمصدر"]].forEach(function (x) {
      var tb = el("button", "lftab" + (cur === x[0] ? " on" : ""), x[1]);
      tb.onclick = function () { go({ type: "lifech", n: c[0], tab: x[0] }); };
      tabs.appendChild(tb);
    });
    viewEl.appendChild(tabs); viewEl.appendChild(body);
    if (cur === "t") {
      if (!items.length) body.appendChild(el("div", "nznote2", "قيد الإعداد: لم نضف بعد مقاطع من الكتب لهذا الفصل. لا نكتب فيه شيئاً من عندنا."));
      var gb = []; items.forEach(function (it) { var last = gb.length ? gb[gb.length - 1] : null; if (last && last.k === it[1]) last.a.push(it); else gb.push({ k: it[1], a: [it] }); });
      gb.forEach(function (g) {
        var card = el("div", "lfex");
        var hh = el("div", "lfexh"); hh.appendChild(el("span", "lfexb", "📖"));
        hh.appendChild(el("span", "lfext", "نصوص من كتاب «" + g.k + "»"));
        card.appendChild(hh);
        g.a.forEach(function (it, ix) {
          if (ix) card.appendChild(el("div", "lfsep", "❖"));
          var im = el("img"); im.src = NZB + it[0] + ".jpg"; im.alt = g.k; im.loading = "lazy";
          im.onclick = function () { lifeZoom(NZB + it[0] + "f.jpg", g.k + " — ص" + it[2]); };
          var tx = NZT[it[0]];
          if (tx) {
            var tg = el("div", "lftg"), bi = el("button", "lftgb on", "🖼 صورة"), bt = el("button", "lftgb", "📝 نص");
            var tb = el("div", "lftxt");
            tb.appendChild(el("div", "lftxb", tx.replace(/\n/g, "\n")));
            tb.appendChild(el("div", "lftxs", "المصدر: " + g.k + (it[3] ? "، " + it[3] : "") + "، ص" + it[2] + ". مقطع منقول بالقراءة من الصفحة المصوّرة، فقارنه بالصورة."));
            tb.style.display = "none";
            bi.onclick = function () { bi.className = "lftgb on"; bt.className = "lftgb"; im.style.display = ""; tb.style.display = "none"; };
            bt.onclick = function () { bt.className = "lftgb on"; bi.className = "lftgb"; im.style.display = "none"; tb.style.display = ""; };
            tg.appendChild(bi); tg.appendChild(bt); card.appendChild(tg); card.appendChild(tb);
          }
          card.appendChild(im);
          var ft = el("div", "lfexf");
          var zb = el("button", "lfzb2", "👁 عرض الصفحة الأصلية"); zb.onclick = function () { lifeZoom(NZB + it[0] + "f.jpg", g.k + " — ص" + it[2]); };
          ft.appendChild(zb);
          ft.appendChild(el("span", "lfpg", "🔖 " + (it[3] ? it[3] + " " : "") + "ص" + it[2]));
          card.appendChild(ft);
          if (NZQ[it[0]] && NZQ[it[0]].length) card.appendChild(lifeQuiz(NZQ[it[0]], g.k + (it[3] && g.k.indexOf(it[3]) < 0 ? "، " + it[3] : "") + "، ص" + it[2]));
        });
        body.appendChild(card);
      });
      var groups = lifeKeys(c);
      var find = function (k) { var kd = k.charAt(0), nn = parseInt(k.slice(1), 10), r = null; NAHJ.forEach(function (e) { if (e[0] === kd && e[1] === nn) r = e; }); return r; };
      var any = false; groups.forEach(function (g) { if (g[1].length) any = true; });
      if (any) {
        body.appendChild(el("div", "sec", "الخطب المرتبطة (من عناوين فهرس نهج البلاغة)"));
        groups.forEach(function (g) {
          if (!g[1].length) return;
          if (g[0]) body.appendChild(el("div", "sec", g[0]));
          var lst = el("div", "list"); body.appendChild(lst);
          var rows = []; g[1].forEach(function (k) { var e = find(k); if (e) rows.push(e); });
          rows.sort(function (x, y) { return x[2] - y[2]; });
          rows.forEach(function (e) { lst.appendChild(nahjRow(e)); });
        });
      }
    } else {
      var seen = {};
      body.appendChild(el("div", "nznote2", "كل مقطع هو صورة مقتطعة من صفحة الكتاب نفسها، دون إعادة كتابة. اضغط «عرض الصفحة الأصلية» لترى الصفحة كاملة. المصادر المستعملة في هذا الفصل:"));
      items.forEach(function (it) { var k = it[1] + (it[3] ? "، " + it[3] : ""); if (!seen[k]) seen[k] = []; seen[k].push(it[2]); });
      Object.keys(seen).forEach(function (k) { body.appendChild(el("div", "nzsrc2", "📖 " + k + " — الصفحات: " + seen[k].join("، "))); });
      body.appendChild(el("div", "nznote2", "المصادر شيعية فقط. التسلسل التاريخي مأخوذ من الكتب نفسها، وليس من ترتيب الفهرس."));
    }
  }

  function renderLib() {
    titleEl.textContent = "📚 المكتبة";
    var rb = el("button", "chip", "🔄 تحديث المحتوى (نسخة " + VERSION + ")");
    rb.style.margin = "8px 12px";
    rb.onclick = function () { checkUpdate(true); };
    viewEl.appendChild(rb);
    var nb = el("p", "note", "الكتب معروضة كما ألّفها أصحابها، ووجود الرواية فيها لا يعني صحتها. ارجع إلى أهل العلم في العقيدة والأحكام.");
    nb.style.cssText = "margin:4px 12px 10px;padding:10px 12px;border:1px solid var(--muted);border-radius:12px";
    viewEl.appendChild(nb);
    var list = el("div", "list");
    var pins = getPins().filter(function (id) { return findBook(id); });
    var ordered = pins.map(findBook).concat(BOOKS.filter(function (b) { return pins.indexOf(b.id) === -1; }));
    var cats = [];
    ordered.forEach(function (b) { if (!b.cat) list.appendChild(bookRow(b)); else if (cats.indexOf(b.cat) < 0) cats.push(b.cat); });
    cats.forEach(function (c) {
      list.appendChild(el("div", "fsec", c));
      ordered.forEach(function (b) { if (b.cat === c) list.appendChild(bookRow(b)); });
    });
    if (!BOOKS.length) list.appendChild(el("div", "empty", "لا توجد كتب بعد"));
    viewEl.appendChild(list);
  }

  function renderFavs() {
    titleEl.textContent = "⭐ المفضلة";
    var ban = el("div", "shahada");
    ban.appendChild(el("div", "orn", "✦ ❖ ✦"));
    ban.appendChild(el("div", "sh-t", SHAHADA));
    ban.appendChild(el("div", "orn", "✦"));
    viewEl.appendChild(ban);
    var f = getFavs();
    var bks = f.books.map(findBook).filter(Boolean);
    var its = f.items.filter(function (k) { return ITEMS[k]; });
    var recsF = f.recs || [];
    if (!bks.length && !its.length && !recsF.length) {
      var em = el("div", "favempty");
      em.appendChild(el("div", "fe-i", "☆"));
      em.appendChild(el("div", "fe-t", "ما عندك شيء بالمفضلة بعد"));
      em.appendChild(el("div", "fe-s", "اضغط ☆ جنب أي كتاب في المكتبة، أو ☆ للمفضلة داخل أي دعاء أو زيارة، وتظهر هنا."));
      viewEl.appendChild(em);
      return;
    }
    if (bks.length) {
      viewEl.appendChild(el("div", "fsec", "📚 الكتب (" + bks.length + ")"));
      var l1 = el("div", "list");
      bks.forEach(function (b) { l1.appendChild(bookRow(b, function () { render(); })); });
      viewEl.appendChild(l1);
    }
    if (recsF.length) {
      viewEl.appendChild(el("div", "fsec", "🎧 القرّاء المفضلون (" + recsF.length + ")"));
      var l3 = el("div", "list"); viewEl.appendChild(l3);
      loadReciters().then(function (all) {
        recsF.forEach(function (id) {
          var r = all.filter(function (x) { return x.id === id; })[0]; if (!r) return;
          var b = el("button", "row"); b.appendChild(el("span", null, r.name));
          b.appendChild(favStar("recs", id, function () { render(); })); b.appendChild(el("span", "chev", "‹"));
          b.onclick = function () { go({ type: "listen", rec: id }); };
          l3.appendChild(b);
        });
      }, function () { l3.appendChild(el("div", "empty", "تعذّر تحميل القرّاء (تحقق من الإنترنت).")); });
    }
    if (its.length) {
      viewEl.appendChild(el("div", "fsec", "📜 أدعية وزيارات (" + its.length + ")"));
      var l2 = el("div", "list");
      its.forEach(function (k) {
        var b = el("button", "row");
        b.appendChild(el("span", null, ITEMS[k].title));
        b.appendChild(favStar("items", k, function () { render(); }));
        b.appendChild(el("span", "chev", "‹"));
        b.onclick = function () { go({ type: "item", key: k }); };
        l2.appendChild(b);
      });
      viewEl.appendChild(l2);
    }
  }

  /* ===== المكتبة الإلكترونية: شبكة الفكر (alfeker.net) — مكتبة شيعية ===== */
  var EL_HOST = "alfeker.net", EL_BASE = "https://alfeker.net";
  function elDls() { try { return JSON.parse(localStorage.getItem("elDl") || "{}") || {}; } catch (e) { return {}; } }
  function elSetDls(o) { try { localStorage.setItem("elDl", JSON.stringify(o)); return true; } catch (e) { return false; } }
  function elAbs(u) {
    if (!u) return "";
    try {
      var a = new URL(u, EL_BASE + "/");
      if (a.protocol !== "https:" || a.hostname.replace(/^www\./, "") !== EL_HOST) return "";
      return a.href;
    } catch (e) { return ""; }
  }
  function elCap() { return (window.Capacitor && window.Capacitor.Plugins) || {}; }
  var elMemo = {};
  function elGetText(url) {
    if (url.indexOf("fk_dl") < 0 && elMemo[url] && Date.now() - elMemo[url].t < 600000) return Promise.resolve(elMemo[url].v);
    return elGetText0(url).then(function (t) { if (url.indexOf("fk_dl") < 0 && t && t.length < 800000) { elMemo[url] = { t: Date.now(), v: t }; } return t; });
  }
  function elGetText0(url) {
    var P = elCap();
    function viaFetch() { return fetch(url).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.text(); }); }
    if (P.CapacitorHttp) {
      return P.CapacitorHttp.get({ url: url, responseType: "text", connectTimeout: 20000, readTimeout: 30000 }).then(function (r) {
        if (r.status !== 200) throw new Error("http " + r.status);
        return typeof r.data === "string" ? r.data : JSON.stringify(r.data);
      }).catch(viaFetch);
    }
    return viaFetch();
  }
  function elIds(node) {
    var s = {}, n = 0;
    Array.prototype.forEach.call(node.querySelectorAll('a[href*="/b/"]'), function (a) {
      var m = /\/b\/(\d+)\/?/.exec(a.getAttribute("href") || "");
      if (m && !s[m[1]]) { s[m[1]] = 1; n++; }
    });
    return n;
  }
  function elCard(a) {
    var n = a, best = a.parentElement;
    for (var i = 0; i < 7 && n.parentElement; i++) {
      n = n.parentElement;
      if (n === document.body || elIds(n) > 1) break;
      best = n;
      if (n.querySelector('a[href*="fk_dl="]')) break;
    }
    return best || a;
  }
  function elParseList(html) {
    var doc = new DOMParser().parseFromString(html, "text/html"), by = {}, order = [];
    Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/b/"]'), function (a) {
      var m = /\/b\/(\d+)\/?/.exec(a.getAttribute("href") || "");
      if (!m) return;
      var id = m[1], b = by[id];
      if (!b) { b = by[id] = { id: id, t: "", c: "", au: "", dl: "", pg: 0, _a: a }; order.push(id); }
      var img = a.querySelector("img");
      if (img && !b.c) {
        var s = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-lazy-src") || "";
        if (/uploads\/pictures/.test(s)) b.c = elAbs(s);
        var al = (img.getAttribute("alt") || "").trim();
        if (al.length > b.t.length && al.length < 220) b.t = al;
      }
      var tx = (a.textContent || "").replace(/\s+/g, " ").trim();
      if (tx.length > b.t.length && tx.length < 220) b.t = tx;
    });
    var out = [];
    order.forEach(function (id) {
      var b = by[id], card = elCard(b._a);
      var wa = card.querySelector('a[href*="/writer/"], a[href*="/author/"]');
      if (wa) b.au = (wa.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120);
      var dl = card.querySelector('a[href*="fk_dl="]'), dm = dl && /fk_dl=(\d+)/.exec(dl.getAttribute("href") || "");
      if (dm) b.dl = dm[1];
      var pm = /(\d{1,5})\s*صفح/.exec(card.textContent || "");
      if (pm) b.pg = +pm[1];
      if (!b.c) b.c = EL_BASE + "/uploads/pictures/.thumb/b" + id + ".jpg";
      delete b._a;
      if (b.t) out.push(b);
    });
    var nx = doc.querySelector('a[rel~="next"]');
    return { books: out, next: nx ? elAbs(nx.getAttribute("href")) : "" };
  }
  function elPageUrl(n) { return EL_BASE + "/books/" + (n > 1 ? "?pg=" + n : ""); }
  function elDlUrl(dl, i) { return /^\d+$/.test(dl || "") ? EL_BASE + "/?fk_dl=" + dl + "&i=" + (i || 0) : ""; }
  function elFmt(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " KB"; }
  var EL_ORD = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"];
  function elPartLabel(i) { return "الجزء " + (EL_ORD[i] || (i + 1)); }
  function elPartKey(b, i) { return i ? b.id + "_" + i : b.id; }

  var EL_SUNNI = ["البخاري","صحيح مسلم","مسلم بن الحجاج","ابن تيمية","ابن كثير","النووي","ابن القيم","الذهبي","الألباني","الالباني","ابن باز","ابن عثيمين","السيوطي","الغزالي","ابن حجر","ابن حزم","محمد بن عبد الوهاب","ابن عبد الوهاب","الشافعي","أحمد بن حنبل","احمد بن حنبل","مالك بن أنس","مالك بن انس","الترمذي","أبو داود","ابو داود","النسائي","ابن ماجه","ابن الجوزي","ابن عساكر","ابن قدامة","سيد قطب","حسن البنا","المودودي","الدارمي","البيهقي","ابن حبان","ابن خزيمة","الطحاوي","ابن عبد البر","القرطبي","الزمخشري","ابن العربي","ابن رجب","ابن أبي شيبة","ابن ابي شيبة","الصنعاني","ابن سعد","ابن هشام","ابن إسحاق","ابن اسحاق","البغوي","الشوكاني","ابن الأثير","ابن الاثير","الجويني","الماوردي","السرخسي","الكاساني","ابن نجيم","ابن عابدين","ابن رشد","العسقلاني","الشعراوي","القرضاوي","السلفية","السلفي","الوهابية","أهل السنة","اهل السنة","الصحابة كلهم","الخلفاء الراشدين","رياض الصالحين","فتاوى اللجنة الدائمة","صحيح البخاري","سنن أبي داود","مسند أحمد","ابن الصلاح","ابن خلدون","الجوهري","الصابوني","ابن بطوطة","الألوسي","الالوسي","أبو حنيفة","ابو حنيفة","ابن الهيثم","الخطيب البغدادي","ابن مفلح","ابن كثير الدمشقي","الزركشي","الشاطبي","ابن العماد","المناوي","القسطلاني","العيني","ابن بطة","اللالكائي","الآجري","الاجري"];
  var EL_SHIA = ["الكليني","الصدوق","الطوسي","المفيد","المرتضى","الحلي","العلامة","المجلسي","الطباطبائي","الخوئي","السيستاني","الخميني","الصدر","مطهري","الطبرسي","الحر العاملي","النراقي","الأميني","الاميني","شرف الدين","الحكيم","فضل الله","الشيرازي","الخامنئي","المظفر","كاشف الغطاء","الأصفهاني","الاصفهاني","القمي","العياشي","ابن طاووس","ابن بابويه","النعماني","الصفار","البرقي","الراوندي","الكراجكي","ابن شهرآشوب","ابن شهر اشوب","الأحسائي","الاحسائي","البحراني","الجواهري","السبزواري","التستري","المامقاني","النمازي","البهبهاني","الصافي","مكارم","السبحاني","الغروي","الحسيني","الميلاني","التيجاني","المنتظري","الكاظمي","الزنجاني","الجزائري","الشهيد الأول","الشهيد الثاني","أهل البيت","اهل البيت","أمير المؤمنين","امير المؤمنين","الإمام الحسين","الامام الحسين","الزهراء","المهدي","الأئمة","الائمة","الغدير","عاشوراء","الشيعة","الإمامية","الامامية","الإمامة","الامامة","الاثنا عشر","الاثني عشر","كربلاء","الصحيفة السجادية","نهج البلاغة","الكافي","بحار الأنوار","بحار الانوار","وسائل الشيعة","مفاتيح الجنان","التشيع","الجعفري"];
  function elNorm2(t) { return elNorm(t); }
  function elHas(list, txt) { var n = elNorm(txt); for (var i = 0; i < list.length; i++) { if (n.indexOf(elNorm(list[i])) >= 0) return true; } return false; }
  // 'sunni' | 'shia' | 'unk'
  function elClassify(b) {
    // المصدر (مكتبة فكر) شيعي فقط؛ نحجب فقط إذا كان المؤلف معروفاً بأنه سنّي
    if (b.au && elHas(EL_SUNNI, b.au) && !elHas(EL_SHIA, b.au)) return "sunni";
    var t = (b.t || "") + " " + (b.au || "");
    if (elHas(EL_SUNNI, t) && !elHas(EL_SHIA, t)) return "check";
    return "shia";
  }
  function elMazhab(b) {
    var c = elClassify(b);
    if (c === "sunni") return el("span", "elmz sunni", "🔴 كتاب سنّي");
    if (c === "check") return el("span", "elmz unk", "🟡 تحقّق من مذهب الكتاب");
    return el("span", "elmz shia", "🟢 كتاب شيعي — مكتبة فكر");
  }

  // يجلب صفحة الكتاب ويستخرج الأجزاء (روابط التنزيل)
  function elParts(b) {
    return elGetText(EL_BASE + "/b/" + b.id + "/").then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html"), seen = {}, out = [];
      var wa = doc.querySelector('a[href*="/writer/"]'); if (wa && !b.au) b.au = (wa.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120);
      var cs = doc.querySelectorAll('a[href*="/cat"], a[rel~="tag"], a[href*="/tag/"], a[href*="/subject"], a[href*="/section"]'), ct = [];
      for (var q = 0; q < cs.length; q++) ct.push((cs[q].textContent || "").trim());
      b._cat = ct.join(" ").slice(0, 400);
      var as = doc.querySelectorAll('a[href*="fk_dl="]');
      for (var k = 0; k < as.length; k++) {
        var m = /fk_dl=(\d+)(?:&(?:amp;)?i=(\d+))?/.exec(as[k].getAttribute("href") || "");
        if (!m) continue;
        var i = m[2] ? parseInt(m[2], 10) : 0, key = m[1] + "_" + i;
        if (seen[key]) continue; seen[key] = 1;
        var lb = (as[k].textContent || "").replace(/\s+/g, " ").trim();
        if (!lb || lb.length > 60 || /^(تنزيل|تحميل|download|حمل)/i.test(lb)) {
          var p = as[k].closest("li,tr,div"), t = p ? (p.textContent || "").replace(/\s+/g, " ").trim() : "";
          lb = (t && t.length <= 60 && !/^(تنزيل|تحميل)/.test(t)) ? t : "";
        }
        out.push({ dl: m[1], i: i, label: lb });
      }
      out.sort(function (x, y) { return x.i - y.i; });
      if (out.length > 1) out.forEach(function (x) { if (!x.label) x.label = elPartLabel(x.i); });
      else if (out.length === 1) out[0].label = "";
      return out;
    }).catch(function () { return []; });
  }

  var EL_MAX_B64 = 260000000, EL_MAX_FILE = 1200000000;
  function elTrustedUrl(u) {
    try { var x = new URL(u); return x.protocol === "https:" && !x.username && !x.password && (x.hostname === "alfeker.net" || /\.alfeker\.net$/.test(x.hostname)); } catch (e) { return false; }
  }
  function elFetchPdf(P, url, ref, tries) {
    return P.CapacitorHttp.get({ url: url, responseType: "blob", headers: { Referer: ref }, connectTimeout: 30000, readTimeout: 300000 }).then(function (r) {
      if (r.status !== 200 || typeof r.data !== "string") throw new Error("http " + r.status);
      if (r.data.length > EL_MAX_B64) throw new Error("toolarge");
      var head = ""; try { head = atob(r.data.slice(0, 8)); } catch (e) {}
      if (head.indexOf("%PDF") === 0) return r.data;
      if (tries > 0 && r.data.length < 400000) {
        var txt = ""; try { txt = decodeURIComponent(escape(atob(r.data))); } catch (e) { try { txt = atob(r.data); } catch (e2) {} }
        var m = /href=["']([^"']+(?:\.pdf|fk_dl=[^"']+)[^"']*)["']/i.exec(txt);
        if (m) { var u = m[1].replace(/&amp;/g, "&"); if (u.charAt(0) === "/") u = EL_BASE + u; if (elTrustedUrl(u)) return elFetchPdf(P, u, ref, tries - 1); }
      }
      throw new Error("notpdf");
    });
  }

  // قراءة أول بايتات الملف فقط (بدون تحميله كله بالذاكرة). null = تعذّر الفحص التقني فلا نُفشل التنزيل
  function elPdfHead(P, path) {
    return P.Filesystem.getUri({ path: path, directory: "DATA" }).then(function (u) {
      var C = window.Capacitor, src = C && C.convertFileSrc ? C.convertFileSrc(u.uri) : u.uri;
      return fetch(src, { headers: { Range: "bytes=0-7" } }).then(function (r) {
        if (!r.body || !r.body.getReader) return null;
        var rd = r.body.getReader();
        return rd.read().then(function (x) { try { rd.cancel(); } catch (e) {} var a = x.value ? x.value.subarray(0, 5) : []; return String.fromCharCode.apply(null, a); });
      });
    }).catch(function () { return null; });
  }
  function elDownload(b, part, done, onProg) {
    var url = elDlUrl(part.dl, part.i), P = elCap(), key = elPartKey(b, part.i), path = "elib/" + key + ".pdf";
    if (!url) { toast("رابط التنزيل غير متوفر"); return done(false); }
    if (!P.Filesystem) { toast("التنزيل غير متاح على هذا الجهاز"); return done(false); }
    var ref = EL_BASE + "/b/" + b.id + "/";
    function finish(sz) {
      var d = elDls();
      d[key] = { id: key, base: b.id, t: b.t + (part.label ? " — " + part.label : ""), au: b.au, c: b.c, pg: b.pg, sz: sz, ts: Date.now() };
      if (!elSetDls(d)) { toast("⚠️ المساحة ممتلئة — لم يُسجَّل الكتاب. احذف شيئاً وأعد المحاولة"); return done(false); }
      toast("تم التنزيل ✓"); done(true);
    }
    function viaHttp() {
      if (!P.CapacitorHttp) { toast("التنزيل غير متاح على هذا الجهاز"); return done(false); }
      onProg && onProg(-1, 0);
      elFetchPdf(P, url, ref, 1).then(function (data) {
        return P.Filesystem.writeFile({ path: path, data: data, directory: "DATA", recursive: true }).then(function () { finish(Math.round(data.length * 0.75)); });
      }).catch(function (e) {
        var m = String(e && e.message || e);
        toast(m.indexOf("notpdf") >= 0 ? "الموقع لم يعطِ ملف PDF لهذا الكتاب" : "تعذّر التنزيل (" + m.slice(0, 40) + ")"); done(false);
      });
    }
    if (!P.Filesystem.downloadFile || !P.Filesystem.addListener) return viaHttp();
    var lh = null;
    function stopL() { try { lh && lh.remove && lh.remove(); } catch (e) {} }
    Promise.resolve(P.Filesystem.addListener("progress", function (e) {
      if (e && e.url === url && onProg) onProg(e.bytes || 0, e.contentLength || 0);
    })).then(function (h) { lh = h; }, function () {}).then(function () {
      onProg && onProg(0, 0);
      return P.Filesystem.downloadFile({ url: url, path: path, directory: "DATA", recursive: true, progress: true, headers: { Referer: ref } });
    }).then(function () {
      stopL();
      return P.Filesystem.stat({ path: path, directory: "DATA" });
    }).then(function (st) {
      var sz = st.size || 0;
      if (sz > EL_MAX_FILE) { toast("الملف كبير بشكل غير طبيعي، أُلغي التنزيل"); return P.Filesystem.deleteFile({ path: path, directory: "DATA" }).then(function () { done(false); }, function () { done(false); }); }
      if (sz > 400000) return elPdfHead(P, path).then(function (h) {
        if (h === null || h.indexOf("%PDF") === 0) return finish(sz);
        return P.Filesystem.deleteFile({ path: path, directory: "DATA" }).then(viaHttp, viaHttp);
      });
      // ملف صغير: تأكد أنه PDF وليس صفحة HTML
      return P.Filesystem.readFile({ path: path, directory: "DATA" }).then(function (r) {
        var head = ""; try { head = atob(String(r.data).slice(0, 8)); } catch (e) {}
        if (head.indexOf("%PDF") === 0) return finish(sz);
        return P.Filesystem.deleteFile({ path: path, directory: "DATA" }).then(viaHttp, viaHttp);
      });
    }).catch(function () {
      stopL();
      P.Filesystem.deleteFile({ path: path, directory: "DATA" }).then(viaHttp, viaHttp);
    });
  }
  function scOpenKey(k, p) {
    var a = k.slice(3).split("|"), b = findBook(a[0]), v = b && b.volumes.filter(function (x) { return x.id === a[1]; })[0];
    if (!v) return toast("الكتاب غير متوفر");
    go({ type: "vol", id: b.id, vol: v.id, jump: Math.max(0, Math.min(v.pages - 1, p2i(v, p))) });
  }
  function elOpen(id) { go({ type: "elibPdf", id: id }); }
  function elRemove(id, done) {
    var P = elCap();
    function fin() { var d = elDls(), r0 = d[id]; if (r0) { var lg = elJ("elLog", {}); lg[id] = { id: id, base: r0.base, t: r0.t, au: r0.au, c: r0.c, pg: r0.pg, sz: r0.sz, ts: Date.now() }; elJS("elLog", lg); } delete d[id]; elSetDls(d); toast("تم الحذف"); done && done(); }
    if (!P.Filesystem) return fin();
    P.Filesystem.deleteFile({ path: "elib/" + id + ".pdf", directory: "DATA" }).then(fin, fin);
  }
  function elJ(k, d) { try { var x = localStorage.getItem(k); return x ? JSON.parse(x) : d; } catch (e) { return d; } }
  function elJS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function elFavs() { return elJ("elFav", {}); }
  function elIsFav(id) { return !!elFavs()[id]; }
  function elToggleFav(b) { var f = elFavs(); if (f[b.id]) delete f[b.id]; else f[b.id] = { id: b.id, t: b.t, au: b.au || "", c: b.c, dl: b.dl || "", pg: b.pg || 0, ts: Date.now() }; elJS("elFav", f); return !!f[b.id]; }
  function elFlags() { return elJ("elFlag", {}); }
  function elProgAll() { return elJ("elProg", {}); }
  function elSaveProg(key, page, n) { var p = elProgAll(); var o = p[key] || {}; o.page = page; o.n = n; o.ts = Date.now(); p[key] = o; elJS("elProg", p); }
  function elBmAll() { return elJ("elBm", {}); }
  function elHist() { return elJ("elHist", []); }
  function elAddHist(q) { if (!q) return; var h = elHist().filter(function (x) { return x !== q; }); h.unshift(q); elJS("elHist", h.slice(0, 8)); }
  function elBumpRead(key) { var r = elJ("elRead", {}); r[key] = (r[key] || 0) + 1; elJS("elRead", r); }
  function elTopRead() {
    var r = elJ("elRead", {}), d = elDls();
    return Object.keys(r).filter(function (k) { return d[k]; }).sort(function (a, b) { return r[b] - r[a]; }).slice(0, 6).map(function (k) { return { id: d[k].base || k, key: k, t: d[k].t, au: d[k].au, c: d[k].c, dl: "", pg: d[k].pg }; });
  }
  var elShelfCache = {};
  function elShelf(title, loader, ckey) {
    var box = el("div", "elshelf"); box.appendChild(el("div", "elsht", title));
    var sc = el("div", "elshsc"); box.appendChild(sc);
    function paint(bs) {
      sc.innerHTML = "";
      if (!bs.length) { box.style.display = "none"; return; }
      bs.forEach(function (b) {
        var c = el("button", "elsc"), w = el("div", "elscw"); w.appendChild(elCover(b.c));
        c.appendChild(w); c.appendChild(el("div", "elsct", b.t));
        c.onclick = function () { go({ type: "elibBook", book: b }); };
        sc.appendChild(c);
      });
    }
    if (ckey && elShelfCache[ckey]) paint(elShelfCache[ckey]);
    else { sc.appendChild(el("div", "elda", "…")); loader().then(function (bs) { bs = (bs || []).filter(function (b) { return elClassify(b) !== "sunni"; }).slice(0, 12); if (ckey) elShelfCache[ckey] = bs; paint(bs); }, function () { box.style.display = "none"; }); }
    return box;
  }
  function elBackup() {
    var o = { fav: elFavs(), prog: elProgAll(), bm: elBmAll(), flag: elFlags(), hist: elHist(), read: elJ("elRead", {}), quotes: elJ("elQuotes", []), stat: elJ("elStat", {}), goal: elJ("elGoal", 10), hl: elJ("elHl", {}), notes: elNotesAll(), grp: qGroups(), log: elJ("elLog", {}), tm: elJ("elTm", {}) };
    var txt = JSON.stringify(o);
    try { if (navigator.clipboard) navigator.clipboard.writeText(txt); } catch (e) {}
    var P = elCap();
    if (P.Share) P.Share.share({ title: "نسخة المكتبة الإلكترونية", text: txt }).catch(function () {});
    else prompt("انسخ هذا النص واحفظه:", txt);
    toast("تم نسخ النسخة الاحتياطية");
  }
  function elRestore() {
    var t = prompt("الصق نص النسخة الاحتياطية هنا:"); if (!t) return;
    if (!confirm("سيتم استبدال مفضلتك وعلاماتك وتقدّمك الحالي بالنسخة الملصوقة. متابعة؟")) return;
    try {
      var o = JSON.parse(t);
      if (!o || typeof o !== "object" || Array.isArray(o) || t.length > 6000000) throw new Error("bad");
      var MAP = { fav: "elFav", prog: "elProg", bm: "elBm", hl: "elHl", notes: "elNotes", grp: "elGrp", log: "elLog", tm: "elTm", quotes: "elQuotes", stat: "elStat", goal: "elGoal", flag: "elFlag", hist: "elHist", read: "elRead" };
      Object.keys(MAP).forEach(function (k) {
        if (o[k] === undefined) return;
        var cur = elJ(MAP[k], null);
        if (o[k] === null || typeof o[k] !== "object" || (cur !== null && Array.isArray(cur) !== Array.isArray(o[k]))) throw new Error("bad");
      });
      if (o.fav) elJS("elFav", o.fav); if (o.prog) elJS("elProg", o.prog); if (o.bm) elJS("elBm", o.bm);
      if (o.hl) elJS("elHl", o.hl); if (o.notes) elJS("elNotes", o.notes); if (o.grp) elJS("elGrp", o.grp); if (o.log) elJS("elLog", o.log); if (o.tm) elJS("elTm", o.tm);
      if (o.quotes) elJS("elQuotes", o.quotes); if (o.stat) elJS("elStat", o.stat); if (o.goal) elJS("elGoal", o.goal);
      if (o.flag) elJS("elFlag", o.flag); if (o.hist) elJS("elHist", o.hist); if (o.read) elJS("elRead", o.read);
      toast("تم الاسترجاع ✓");
    } catch (e) { toast("النص غير صالح"); }
  }
  function elDownloadAll(b, parts, paintCb) {
    var todo = parts.filter(function (p) { return !elDls()[elPartKey(b, p.i)]; });
    if (!todo.length) return toast("كل الأجزاء منزّلة");
    todo.forEach(function (p) { elQAdd(b, p); });
    toast("أُضيفت " + todo.length + " أجزاء لقائمة التنزيل"); paintCb();
  }

  // ---------- إشعار ----------
  function elNotify(title, body) {
    try {
      var ln = LN(); if (!ln) return;
      ln.checkPermissions().then(function (p) { return p.display === "granted" ? p : ln.requestPermissions(); }).then(function (p) {
        if (p && p.display === "granted") ln.schedule({ notifications: [{ id: 7000 + Math.floor(Math.random() * 900), title: title, body: body, schedule: { at: new Date(Date.now() + 400) } }] });
      }).catch(function () {});
    } catch (e) {}
  }
  // ---------- قائمة انتظار التنزيل ----------
  var elQ = [], elQRun = false;
  function elQFind(key) { for (var i = 0; i < elQ.length; i++) if (elQ[i].key === key && (elQ[i].state === "wait" || elQ[i].state === "run")) return elQ[i]; return null; }
  function elQEmit(it) { it.cbs = it.cbs.filter(function (f) { return f(it) !== false; }); }
  function elQAdd(b, part) {
    var key = elPartKey(b, part.i), it = elQFind(key);
    if (it) return it;
    it = { key: key, b: b, part: part, state: "wait", got: 0, total: 0, cbs: [] };
    try { var ln = LN(); if (ln) ln.checkPermissions().then(function (p) { if (p.display !== "granted") ln.requestPermissions(); }); } catch (e) {}
    elQ.push(it); elQPump(); return it;
  }
  function elQCount() { return elQ.filter(function (x) { return x.state === "wait" || x.state === "run"; }).length; }
  function elQPump() {
    if (elQRun) return;
    var it = null; for (var i = 0; i < elQ.length; i++) if (elQ[i].state === "wait") { it = elQ[i]; break; }
    if (!it) return;
    elQRun = true; it.state = "run"; elQEmit(it);
    var fin = false, wd = null, last = Date.now();
    function wdTick() { if (fin) return; if (Date.now() - last > 150000) { fin = true; it.state = "err"; elQRun = false; elQEmit(it); elNotify("تعذّر التنزيل", it.b.t); elQPump(); return; } wd = setTimeout(wdTick, 10000); }
    wd = setTimeout(wdTick, 10000);
    elDownload(it.b, it.part, function (ok) {
      if (fin) return; fin = true; clearTimeout(wd);
      it.state = ok ? "done" : "err"; elQRun = false; elQEmit(it);
      var nm = it.b.t + (it.part.label ? " — " + it.part.label : "");
      if (ok) elNotify("اكتمل التنزيل ✓", nm); else elNotify("تعذّر التنزيل", nm);
      elQPump();
    }, function (g, t) { last = Date.now(); it.got = g; it.total = t; elQEmit(it); });
  }
  // بطاقة تقدم: غلاف + عنوان + "جاري التحميل %" + شريط
  function elBindProg(box, it, onEnd) {
    var card = el("div", "elpc"), cw = el("div", "elpcw"); cw.appendChild(elCover(it.b.c));
    var k = el("div", "elpck"), nm = it.b.t + (it.part.label ? " — " + it.part.label : "");
    var st = el("div", "elpcs", "في الانتظار…"), bar = el("span", "dlbar elpbig"), fill = el("i"), sub = el("div", "elpcn", "");
    bar.appendChild(fill);
    k.appendChild(el("div", "elpct", nm)); k.appendChild(st); k.appendChild(bar); k.appendChild(sub);
    card.appendChild(cw); card.appendChild(k); box.appendChild(card);
    function upd(x) {
      if (!document.body.contains(bar)) return false;
      if (x.state === "done" || x.state === "err") { onEnd && onEnd(x); return false; }
      if (x.state === "wait") { st.textContent = "⏳ في قائمة الانتظار"; fill.className = ""; fill.style.width = "0%"; sub.textContent = ""; return; }
      if (x.total > 0 && x.got >= 0) { fill.className = ""; var pc = Math.min(100, Math.round(x.got * 100 / x.total)); fill.style.width = pc + "%"; st.textContent = "جاري التحميل " + pc + "%"; sub.textContent = elFmt(x.got) + " من " + elFmt(x.total); }
      else { fill.className = "ind"; st.textContent = "جاري التحميل…"; sub.textContent = x.got > 0 ? elFmt(x.got) : "يرجى الانتظار"; }
    }
    it.cbs.push(upd); upd(it);
  }
  // ---------- قوائم القراءة ----------
  var EL_LISTS = [["want", "📌 أريد أقرأه"], ["reading", "📖 قيد القراءة"], ["done", "✅ خلصته"], ["study", "🎓 للدراسة"]];
  function elLstAll() { return elJ("elLst", {}); }
  function elLstName(st) { for (var i = 0; i < EL_LISTS.length; i++) if (EL_LISTS[i][0] === st) return EL_LISTS[i][1]; return ""; }
  function elSetLst(b, st) {
    var a = elLstAll();
    if (!st) delete a[b.id]; else a[b.id] = { id: b.id, st: st, t: b.t, au: b.au || "", c: b.c, dl: b.dl || "", pg: b.pg || 0, ts: Date.now() };
    elJS("elLst", a);
  }
  function elPickList(b, after) {
    var ov = el("div", "elwarn"), bx = el("div", "elwbox"), cur = (elLstAll()[b.id] || {}).st;
    bx.appendChild(el("div", "elwt", "📂 أضف إلى قائمة"));
    EL_LISTS.forEach(function (L) {
      var x = el("button", "elbtn" + (cur === L[0] ? "" : ""), (cur === L[0] ? "✓ " : "") + L[1]); x.style.cssText = "width:100%;margin-top:8px";
      x.onclick = function () { elSetLst(b, L[0]); ov.remove(); after && after(); };
      bx.appendChild(x);
    });
    if (cur) { var rm = el("button", "elbtn danger", "إزالة من القوائم"); rm.style.cssText = "width:100%;margin-top:8px"; rm.onclick = function () { elSetLst(b, null); ov.remove(); after && after(); }; bx.appendChild(rm); }
    var cl = el("button", "elbtn", "إلغاء"); cl.style.cssText = "width:100%;margin-top:8px;opacity:.7"; cl.onclick = function () { ov.remove(); };
    bx.appendChild(cl); ov.appendChild(bx); document.body.appendChild(ov);
  }
  // ---------- قراءة مريحة ----------
  var elWake = null;
  function elReaderCleanup() {
    document.body.classList.remove("elfs");
    if (window.__elOnScroll) { window.removeEventListener("scroll", window.__elOnScroll); window.__elOnScroll = null; }
    try { if (window.__elPdf && window.__elPdf.destroy) window.__elPdf.destroy(); } catch (e) {} window.__elPdf = null;
    try { if (elWake && elWake.release) elWake.release(); } catch (e) {} elWake = null;
  }
  function elKeepAwake() {
    try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request("screen").then(function (w) { elWake = w; }, function () {}); } catch (e) {}
  }

  function elHero(sub) {
    var h = el("div", "elhero");
    h.appendChild(el("div", "elh1", "🌐 المكتبة الإلكترونية"));
    h.appendChild(el("div", "elh2", sub || "كتب شيعية من شبكة الفكر — نزّل واحذف براحتك"));
    return h;
  }
  function elCover(src) {
    var im = el("img", "elcov"); im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.alt = "";
    im.onerror = function () { im.style.visibility = "hidden"; };
    im.src = src; return im;
  }

  function elDecode(h) { try { return (new DOMParser().parseFromString(h || "", "text/html").documentElement.textContent || "").replace(/\s+/g, " ").trim(); } catch (e) { return h || ""; } }
  function elNorm(t) { return norm(String(t || "")); }
  function elNormOld(t) { return String(t || "").replace(/[ً-ْـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim().toLowerCase(); }
  function elRest(q, n) {
    var url = EL_BASE + "/wp-json/wp/v2/book?search=" + encodeURIComponent(q) + "&per_page=20&page=" + n + "&_fields=id,link,title";
    return elGetText(url).then(function (t) {
      var arr = JSON.parse(t), out = [];
      if (!Array.isArray(arr)) throw new Error("bad");
      arr.forEach(function (x) {
        var m = x && /\/b\/(\d+)/.exec(x.link || "");
        if (!m || !x.title) return;
        var tt = elDecode(x.title.rendered);
        if (tt) out.push({ id: m[1], t: tt, c: EL_BASE + "/uploads/pictures/.thumb/b" + m[1] + ".jpg", au: "", dl: String(x.id), pg: 0 });
      });
      return { books: out, more: arr.length >= 20 };
    });
  }
  var elIndex = null;
  function elCrawl(q) {
    var nq = elNorm(q), words = nq.split(" ");
    function hit(b) { var h = elNorm(b.t + " " + (b.au || "")); return words.every(function (w) { return h.indexOf(w) >= 0; }); }
    var found = [], seen = {}, page = 1, empty = 0;
    function step() {
      if (page > 25 || found.length >= 20) return Promise.resolve(found);
      return elGetText(elPageUrl(page)).then(function (html) {
        var r = elParseList(html), fresh = 0;
        r.books.forEach(function (b) { if (!seen[b.id]) { seen[b.id] = 1; fresh++; if (hit(b)) found.push(b); } });
        page++; if (!fresh) return found; return step();
      }).catch(function () { return found; });
    }
    return step();
  }
  function elSearch(q, n) {
    return elRest(q, n).catch(function () { return { books: [], more: false }; }).then(function (r) {
      if (r.books.length || n > 1) return r;
      var q2 = elNorm(q);
      return (q2 !== q.toLowerCase() ? elRest(q2, 1).catch(function () { return { books: [], more: false }; }) : Promise.resolve(r)).then(function (r2) {
        if (r2.books.length) return r2;
        return elCrawl(q).then(function (list) { return { books: list, more: false }; });
      });
    });
  }

  var elAgreed = false;
  function elDeclined() { try { return localStorage.getItem("elDecl") === "1"; } catch (e) { return false; } }
  function elSetDecl(x) { try { if (x) localStorage.setItem("elDecl", "1"); else localStorage.removeItem("elDecl"); } catch (e) {} }
  function elClearOv() { Array.prototype.forEach.call(document.querySelectorAll(".elwarn,.elblockov"), function (x) { x.remove(); }); }
  function elWarn(onOk) {
    elClearOv();
    var ov = el("div", "elwarn"), bx = el("div", "elwbox");
    bx.appendChild(el("div", "elwt", "⚠️ تنبيه مهم بشأن الكتب"));
    bx.appendChild(el("div", "elwp", "نود إعلامكم بأن المكتبة الإلكترونية قد تحتوي على كتب من المذهب السني، وهي كتب تُجلب من مصادر خارجية، ولا تمثل بالضرورة عقيدة التطبيق أو توجهه المذهبي."));
    bx.appendChild(el("div", "elwp", "إن إدارة التطبيق غير مسؤولة عن المحتوى العقائدي لهذه الكتب أو ما قد تتضمنه من آراء وروايات ومعتقدات مخالفة للمذهب الشيعي الإمامي."));
    bx.appendChild(el("div", "elwp", "لذا نرجو من المستخدمين توخي الحذر، وعدم اعتماد هذه الكتب مصدراً للعقيدة أو الأحكام الدينية دون الرجوع إلى العلماء والمصادر المعتمدة لدى المذهب الشيعي الإمامي."));
    bx.appendChild(el("div", "elwp", "يرجى الانتباه والتحقق قبل القراءة والاعتماد على أي معلومة."));
    var row = el("div", "elpb");
    var ok = el("button", "elbtn", "موافق"); ok.onclick = function () { elAgreed = true; elSetDecl(false); ov.remove(); onOk && onOk(); };
    var no = el("button", "elbtn danger", "غير موافق"); no.onclick = function () { elSetDecl(true); elAgreed = false; ov.remove(); goBack(); };
    row.appendChild(ok); row.appendChild(no); bx.appendChild(row); ov.appendChild(bx); document.body.appendChild(ov);
  }
  function elGate(v) {
    // يعيد true إذا مسموح العرض
    if (elAgreed) return true;
    if (elDeclined()) {
      elClearOv();
      var ov = el("div", "elblockov"), bx = el("div", "elwbox");
      bx.appendChild(el("div", "elwt", "🚫 لم توافق على الشروط"));
      bx.appendChild(el("div", "elwp", "لم توافق على شروط وإخلاء مسؤولية المكتبة الإلكترونية."));
      bx.appendChild(el("div", "elwp", "لا يمكنك رؤية محتوى المكتبة أو التفاعل معه إلا بعد الموافقة."));
      var row = el("div", "elpb"), ok = el("button", "elbtn", "عرض الشروط والموافقة"), bk = el("button", "elbtn danger", "رجوع");
      ok.onclick = function () { ov.remove(); elWarn(function () { render(); }); };
      bk.onclick = function () { ov.remove(); goBack(); };
      row.appendChild(ok); row.appendChild(bk); bx.appendChild(row); ov.appendChild(bx); document.body.appendChild(ov);
      return false;
    }
    elWarn(function () { render(); });
    return false;
  }
  function elApplyGlass() { try { if (elJ("elGlass", false)) document.documentElement.setAttribute("data-elglass", "1"); else document.documentElement.removeAttribute("data-elglass"); } catch (e) {} }
  function renderElib(v) {
    elApplyGlass();
    titleEl.textContent = "المكتبة الإلكترونية";
    viewEl.innerHTML = "";
    var top = el("div", "eltop"), tt = el("div", "eltt");
    tt.appendChild(el("div", "eltt1", "📚 المكتبة الإلكترونية")); tt.appendChild(el("div", "eltt2", "كتب شيعية من شبكة الفكر"));
    var mb = el("button", "eltmore", "⋯"); mb.setAttribute("aria-label", "المزيد");
    top.appendChild(tt); top.appendChild(mb); viewEl.appendChild(top);
    var note = el("div", "elnote", "⚠️ تنبيه: كتب هذا القسم من موقع خارجي (شبكة الفكر) وليست من اختيار المطوّر، وقد يكون بعضها ضعيفاً أو غير صحيح. المطوّر غير مسؤول عن محتواها — راجع العلماء والمصادر المعتمدة.");
    note.className += " clamp"; note.onclick = function () { note.classList.toggle("clamp"); };
    viewEl.appendChild(note);
    if (!elGate(v)) { viewEl.innerHTML = ""; viewEl.appendChild(elHero()); return; }
    var offShown = false;
    if (navigator.onLine === false) { viewEl.appendChild(el("div", "eloffn", "📴 لا يوجد اتصال بالإنترنت — يمكنك قراءة كتبك المنزّلة")); elOffBlock(viewEl); offShown = true; }
    var sb = el("div", "elsearch"), inp = el("input"), sbtn = el("button", "elsbtn", "بحث");
    inp.type = "search"; inp.placeholder = "🔍  ابحث عن كتاب أو مؤلف…"; inp.value = v.q || ""; inp.setAttribute("enterkeyhint", "search");
    sb.appendChild(inp); sb.appendChild(sbtn); viewEl.appendChild(sb);
    var bar = el("div", "eltiles"), dls = elDls(), nd = Object.keys(dls).length, nf = Object.keys(elFavs()).length;
    function tile(ic, lb, n, fn) { var t = el("button", "eltile"); t.appendChild(el("span", "ti", ic)); t.appendChild(el("span", "tl", lb)); if (n !== "") t.appendChild(el("span", "tn", String(n))); t.onclick = fn; bar.appendChild(t); }
    tile("📥", "تنزيلاتي", nd, function () { go({ type: "elibDl" }); });
    tile("⭐", "مفضلتي", nf, function () { go({ type: "elibFav" }); });
    tile("📂", "قوائمي", "", function () { go({ type: "elibLists", tab: "reading" }); });
    tile("💬", "اقتباساتي", elQuotesAll().length, function () { go({ type: "elibQuotes" }); });
    tile("📝", "ملاحظاتي", elNotesAll().length, function () { go({ type: "elibNotes", k: "" }); });
    tile("🧭", "رحلتي", elJ("rjS", []).length ? elJ("rjS", []).length + " جلسة" : "", function () { go({ type: "rjourney" }); });
    tile("📊", "إحصائياتي", "", function () { go({ type: "elibStats" }); });
    if (elQCount()) tile("⏳", "قائمة التنزيل", elQCount(), function () { go({ type: "elibQ" }); });
    viewEl.appendChild(bar);
    mb.onclick = function () {
      var ov = el("div", "elsheetov"), sh = el("div", "elsheet"); ov.setAttribute("data-bk", "1");
      function close() { ov.remove(); }
      ov.onclick = function (e) { if (e.target === ov) close(); };
      sh.appendChild(el("div", "elsheeth", "خيارات المكتبة"));
      var on = elJ("elGlass", false);
      var r1 = el("button", "elsrow", v.selMode ? "✖ إلغاء وضع التحديد" : "☑ تحديد عدة كتب وتنزيلها"); r1.onclick = function () { close(); v.selMode = !v.selMode; v.sel = {}; render(); };
      var r2 = el("button", "elsrow", on ? "💧 إيقاف الزجاج السائل" : "💧 تشغيل الزجاج السائل"); r2.onclick = function () { elJS("elGlass", !on); elApplyGlass(); close(); toast(!on ? "تم تشغيل الزجاج السائل" : "تم إيقافه"); };
      var r3 = el("button", "elsrow", "💾 نسخ احتياطي واسترجاع (من تنزيلاتي)"); r3.onclick = function () { close(); go({ type: "elibDl" }); };
      var r4 = el("button", "elsrow alt", "إغلاق"); r4.onclick = close;
      [r1, r2, r3, r4].forEach(function (x) { sh.appendChild(x); });
      ov.appendChild(sh); document.body.appendChild(ov);
    };
    elQ.forEach(function (qi) { if (qi.state === "wait" || qi.state === "run") { var qb = el("div", "elpb"); qb.style.flexDirection = "column"; elBindProg(qb, qi, function () { render(); }); viewEl.appendChild(qb); } });
    var tp = el("div", "elbar eltopics");
    [["الكل", ""], ["عقائد", "عقائد"], ["تفسير", "تفسير"], ["فقه", "فقه"], ["سيرة", "سيرة"], ["تاريخ", "تاريخ"], ["أخلاق", "أخلاق"], ["أدعية", "دعاء"], ["حديث", "حديث"], ["رجال", "رجال"], ["أصول", "اصول"], ["لغة", "لغة"]].forEach(function (t) {
      var c = el("button", "chip elchip" + ((v.q || "") === t[1] ? " on" : ""), t[0]);
      c.onclick = function () { inp.value = t[1]; doSearch(); };
      tp.appendChild(c);
    });
    viewEl.appendChild(tp);
    var hs = elHist();
    if (hs.length && !v.q) {
      var hb = el("div", "elbar");
      hs.forEach(function (h) { var c = el("button", "chip elchip", "🕘 " + h); c.onclick = function () { inp.value = h; doSearch(); }; hb.appendChild(c); });
      viewEl.appendChild(hb);
    }
    if (!v.q) {
      // تابع القراءة
      var pr = elProgAll(), dd = elDls(), last = null;
      Object.keys(pr).forEach(function (k) { if (dd[k] && (!last || pr[k].ts > pr[last].ts)) last = k; });
      if (last) {
        var cr = el("button", "elcont"), cw = el("div", "elcw2"); cw.appendChild(elCover(dd[last].c));
        var ck = el("div", "elk"); ck.appendChild(el("div", "elsht", "📖 تابع القراءة"));
        ck.appendChild(el("div", "elct", dd[last].t));
        ck.appendChild(el("div", "elca", "وقفت عند صفحة " + pr[last].page + (pr[last].n ? " من " + pr[last].n : "")));
        cr.appendChild(cw); cr.appendChild(ck); cr.onclick = function () { elOpen(last); };
        viewEl.appendChild(cr);
      }
      var tr = elTopRead(); if (tr.length) viewEl.appendChild(elShelf("🔥 الأكثر قراءة عندك", function () { return Promise.resolve(tr); }, null));
      viewEl.appendChild(elShelf("🆕 الأحدث", function () { return elGetText(elPageUrl(1)).then(function (h) { return elParseList(h).books; }); }, "new"));
      [["📿 العقائد", "عقائد"], ["📖 التفسير", "تفسير"], ["🕋 السيرة والتاريخ", "سيرة"], ["🤲 الأدعية والزيارات", "دعاء"], ["⚖️ الفقه والأحكام", "فقه"]].forEach(function (sh) {
        viewEl.appendChild(elShelf(sh[0], function () { return elRest(sh[1], 1).then(function (r) { return r.books; }); }, "s_" + sh[1]));
      });
      viewEl.appendChild(el("div", "elsht allh", "📚 كل الكتب"));
    }
    var grid = el("div", "ellist"), more = el("div", "elmore"), msg = el("div", "empty", "");
    viewEl.appendChild(grid); viewEl.appendChild(msg); viewEl.appendChild(more);
    function row(b) {
      var c = el("button", "elrow2"), w = el("div", "elcw2"); w.appendChild(elCover(b.c));
      var k = el("div", "elk");
      k.appendChild(el("div", "elct", b.t));
      if (b.au) k.appendChild(el("div", "elca", b.au));
      k.appendChild(elMazhab(b));
      if (dls[b.id]) k.appendChild(el("span", "elbadge2", "✓ منزّل"));
      c.appendChild(w); c.appendChild(k); c.appendChild(el("span", "elch", "‹"));
      if (v.selMode && v.sel && v.sel[b.id]) c.className += " sel";
      c.onclick = function () {
        if (v.selMode) { v.sel = v.sel || {}; if (v.sel[b.id]) delete v.sel[b.id]; else v.sel[b.id] = b; c.classList.toggle("sel"); selUpd(); return; }
        go({ type: "elibBook", book: b });
      };
      return c;
    }
    var selBar = null;
    function selUpd() {
      if (!v.selMode) { if (selBar) { selBar.remove(); selBar = null; } return; }
      if (!selBar) { selBar = el("div", "elselbar"); document.body.appendChild(selBar); v.selBar = selBar; }
      try { var gp = document.querySelector(".gplayer"); selBar.style.bottom = (gp && !gp.hidden && gp.offsetHeight ? "calc(160px + env(safe-area-inset-bottom))" : ""); } catch (e) {}
      var ids = Object.keys(v.sel || {}); selBar.innerHTML = "";
      selBar.appendChild(el("span", "elselc", ids.length + " محدد"));
      var bd = el("button", "elbtn", "⬇ تنزيل"), bf = el("button", "elbtn alt", "⭐ مفضلة"), bx = el("button", "elbtn alt", "✖");
      bd.onclick = function () {
        if (!ids.length) return toast("حدّد كتباً أولاً");
        toast("جارٍ تجهيز " + ids.length + " كتاب…"); var n = 0, left = ids.slice();
        (function nx() {
          var id = left.shift();
          if (!id) { toast(n ? "أُضيف " + n + " ملف لقائمة التنزيل" : "كلها منزّلة مسبقاً"); v.sel = {}; v.selMode = false; return render(); }
          var b = v.sel[id];
          elParts(b).then(function (parts) { parts.forEach(function (p) { if (!elDls()[elPartKey(b, p.i)]) { elQAdd(b, p); n++; } }); }).catch(function () {}).then(nx);
        })();
      };
      bf.onclick = function () { if (!ids.length) return; ids.forEach(function (id) { if (!elIsFav(id)) elToggleFav(v.sel[id]); }); toast("أُضيف للمفضلة"); v.sel = {}; v.selMode = false; render(); };
      bx.onclick = function () { v.sel = {}; v.selMode = false; render(); };
      selBar.appendChild(bd); selBar.appendChild(bf); selBar.appendChild(bx);
    }
    selUpd();
    function paint() {
      grid.innerHTML = "";
      var bl = (v.books || []).slice(); if (v.sort) bl.sort(function (a, b) { return a.t.localeCompare(b.t, "ar"); });
      if (bl.length > 3) { var st = el("button", "chip elchip", v.sort ? "↕ ترتيب: أبجدي" : "↕ ترتيب: الأحدث"); st.style.margin = "0 0 8px"; st.onclick = function () { v.sort = !v.sort; paint(); }; grid.appendChild(st); }
      bl.forEach(function (b) { grid.appendChild(row(b)); });
      more.innerHTML = "";
      if (v.books && v.books.length && !v.end) { var mb = el("button", "chip elchip", "عرض المزيد"); mb.onclick = load; more.appendChild(mb); }
    }
    function fail() {
      v.busy = false;
      if (v.books && v.books.length) { v.end = true; msg.textContent = ""; return paint(); }
      msg.textContent = v.q ? "لا توجد نتائج، أو تعذّر الاتصال بالموقع." : "تعذّر قراءة بيانات الموقع (تأكد من الإنترنت).";
      if (!offShown && !v.q) { offShown = true; elOffBlock(viewEl); }
      var rt = el("button", "chip elchip", "إعادة المحاولة"); rt.onclick = load; more.appendChild(rt);
    }
    function load() {
      if (v.busy) return; v.busy = true; msg.textContent = "جارٍ التحميل…"; more.innerHTML = "";
      var tok = v.tok = (v.tok || 0) + 1, mine = tok;
      var n = (v.page || 0) + 1, seen = {};
      (v.books || []).forEach(function (b) { seen[b.id] = 1; });
      var p = v.q ? elSearch(v.q, n) : elGetText(v.nextUrl || elPageUrl(n)).then(function (html) { var r = elParseList(html); v.nextUrl = r.next || ""; return { books: r.books, more: true }; });
      load.mine = mine;
      p.then(function (r) {
        if (v.tok !== mine || stack[stack.length - 1] !== v) return;
        var fresh = r.books.filter(function (b) { return !seen[b.id] && elClassify(b) !== "sunni"; });
        if (!fresh.length && r.books.length && !r.end && r.more) { v.page = n; v.busy = false; return load(); }
        if (!fresh.length) { v.end = true; if (!(v.books || []).length) return fail(); }
        if (!r.more) v.end = true;
        v.books = (v.books || []).concat(fresh); v.page = n; msg.textContent = ""; v.busy = false; paint();
      }).catch(function () { if (v.tok === mine) fail(); });
    }
    function doSearch() {
      v.q = inp.value.trim(); elAddHist(v.q); v.books = null; v.page = 0; v.end = false; v.nextUrl = ""; v.busy = false; v.tok = (v.tok || 0) + 1;
      render();
    }
    sbtn.onclick = doSearch;
    inp.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); inp.blur(); doSearch(); } };
    if (v.books && v.books.length) paint(); else load();
  }

  function elPdfLib() {
    if (window.__elPdf) return window.__elPdf;
    window.__elPdf = import("./pdfjs/pdf.min.mjs").then(function (m) {
      m.GlobalWorkerOptions.workerSrc = new URL("./pdfjs/pdf.worker.min.mjs", document.baseURI).href;
      return m;
    });
    window.__elPdf.catch(function () { window.__elPdf = null; });
    return window.__elPdf;
  }
  function elPdfData(id) {
    var P = elCap();
    return P.Filesystem.readFile({ path: "elib/" + id + ".pdf", directory: "DATA" }).then(function (r) {
      var slow = function () { var bin = atob(r.data), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
      if (typeof fetch !== "function") return slow();
      return fetch("data:application/pdf;base64," + r.data).then(function (x) { return x.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); }).catch(slow);
    });
  }
  // مسار مباشر للملف (يقرأ pdf.js الصفحات المطلوبة فقط) — null إن لم يتوفر
  function elPdfUrl(id) {
    var P = elCap(), C = window.Capacitor;
    if (!P.Filesystem || !P.Filesystem.getUri || !C || !C.convertFileSrc) return Promise.resolve(null);
    return P.Filesystem.getUri({ path: "elib/" + id + ".pdf", directory: "DATA" }).then(function (r) { return r && r.uri ? C.convertFileSrc(r.uri) : null; }).catch(function () { return null; });
  }
  function renderElibPdf(v) {
    var d = elDls()[v.id] || {}, key = v.id;
    titleEl.textContent = d.t || "كتاب";
    viewEl.innerHTML = "";
    var night = elJ("elNight", false), zoom = 1;
    var tb = el("div", "elrtb"), box = el("div", "elpdf"), info = el("div", "elpg", ""), wrapS = el("div", "elpscroll");
    function tbtn(t, f) { var x = el("button", "elrb2", t); x.onclick = f; tb.appendChild(x); return x; }
    var holders = [], N = 0, curPage = 1, flipOn = false, flipCur = 1, flipFn = null, setFlipFn = null;
    function goPage(n) { n = Math.max(1, Math.min(N, n)); if (flipOn && flipFn) return flipFn(n, 0); var h = holders[n - 1]; if (h) window.scrollTo(0, h.el.getBoundingClientRect().top + (window.pageYOffset || 0) - barH() - 8); }
    tbtn("↦ صفحة", function () { var n = parseInt(prompt("رقم الصفحة (1 - " + N + ")", curPage), 10); if (n) goPage(n); });
    var bmb = tbtn("🔖", function () {
      var all = elBmAll(), l = all[key] || [], i = l.indexOf(curPage);
      if (i >= 0) { l.splice(i, 1); toast("أُزيلت العلامة"); } else { l.push(curPage); l.sort(function (x, y) { return x - y; }); toast("عُلّمت صفحة " + curPage); }
      all[key] = l; elJS("elBm", all);
    });
    tbtn("☰ العلامات", function () {
      var l = (elBmAll()[key] || []);
      if (!l.length) return toast("لا توجد علامات");
      var ov = el("div", "elwarn"), bx = el("div", "elwbox");
      bx.appendChild(el("div", "elwt", "🔖 العلامات المرجعية"));
      l.forEach(function (pg) {
        var r = el("div", "elpb"), g = el("button", "elbtn", "صفحة " + pg), x = el("button", "elbtn danger", "🗑"); x.style.flex = "0 0 50px"; r.style.marginTop = "6px";
        g.onclick = function () { ov.remove(); goPage(pg); };
        x.onclick = function () { var all = elBmAll(); all[key] = (all[key] || []).filter(function (z) { return z !== pg; }); elJS("elBm", all); r.remove(); };
        r.appendChild(g); r.appendChild(x); bx.appendChild(r);
      });
      var cl = el("button", "elbtn", "إغلاق"); cl.style.cssText = "width:100%;margin-top:12px"; cl.onclick = function () { ov.remove(); };
      bx.appendChild(cl); ov.appendChild(bx); document.body.appendChild(ov);
    });
    tbtn("☀", function () {
      var ov = el("div", "elwarn"), bx = el("div", "elwbox"), cur = elJ("elBright", 100);
      bx.appendChild(el("div", "elwt", "☀ سطوع الصفحة"));
      var rg = el("input"); rg.type = "range"; rg.min = 30; rg.max = 100; rg.value = cur; rg.style.cssText = "width:100%;margin:14px 0";
      rg.oninput = function () { elJS("elBright", +rg.value); applyBright(); };
      var cl = el("button", "elbtn", "تم"); cl.style.width = "100%"; cl.onclick = function () { ov.remove(); };
      bx.appendChild(rg); bx.appendChild(cl); ov.appendChild(bx); document.body.appendChild(ov);
    });
    var mode = elJ("elMode", night ? 2 : 0), MODES = [["", "نهاري"], [" sepia", "ورقي (مريح للعين)"], [" night", "ليلي"], [" mint", "أخضر هادئ"], [" gray", "رمادي"], [" amber", "ليلي دافئ"]];
    if (typeof mode !== "number" || mode < 0 || mode >= MODES.length) mode = 0;
    function applyMode() { box.className = "elpdf" + MODES[mode][0]; }
    tbtn("🎨", function () {
      var d2 = dlgBox("🎨 لون الصفحة والراحة"), bx2 = d2.bx;
      chipSet(bx2, MODES.map(function (m, i) { return [i, m[1]]; }), false, [mode], function (sel) { mode = sel[0]; elJS("elMode", mode); applyMode(); });
      bx2.appendChild(el("div", "v2lbl", "السطوع"));
      var rg = el("input"); rg.type = "range"; rg.min = 30; rg.max = 100; rg.value = elJ("elBright", 100); rg.style.width = "100%"; rg.oninput = function () { elJS("elBright", +rg.value); applyBright(); }; bx2.appendChild(rg);
      bx2.appendChild(el("div", "v2n", "الكتب هنا مصوّرة كصفحات، فحجم الخط يتحكم به التكبير (＋ －) أو القرص بإصبعين."));
      var ok = el("button", "elbtn", "تم"); ok.style.cssText = "width:100%;margin-top:10px"; ok.onclick = function () { d2.ov.remove(); }; bx2.appendChild(ok);
    });
    // ----- تظليل بالألوان مع ملاحظات -----
    var HLC = [["#ffe135", "أصفر"], ["#5be38c", "أخضر"], ["#ff8fb8", "وردي"], ["#58c4ff", "أزرق"]], HLT = [["0.018", "رفيع"], ["0.027", "وسط"], ["0.045", "سميك"]];
    var hlOn = false, hlCol = elJ("elHlC", 0), hlThk = elJ("elHlT", 1);
    function hlAll() { return elJ("elHl", {}); }
    function hlOf() { return hlAll()[key] || []; }
    function hlSave(l) { var a = hlAll(); a[key] = l; elJS("elHl", a); }
    function hlPaint(h) {
      [].slice.call(h.el.querySelectorAll(".elhl")).forEach(function (x) { x.remove(); });
      hlOf().forEach(function (r) {
        if (r.p !== h.n) return;
        var o = el("div", "elhl" + (r.n ? " hn" : "")); o.style.cssText = "left:" + r.x * 100 + "%;top:" + r.y * 100 + "%;width:" + r.w * 100 + "%;height:" + r.h * 100 + "%;background:" + r.c;
        o.onclick = function (e) { if (hlOn) return; e.stopPropagation(); hlEdit(r, h); };
        h.el.appendChild(o);
      });
    }
    function hlEdit(r, h) {
      var d3 = dlgBox("🖍 تظليل — ص " + r.p), bx3 = d3.bx, ta2 = el("textarea", "elqta"); ta2.rows = 4; ta2.placeholder = "ملاحظتك على هذا التظليل…"; ta2.value = r.n || ""; bx3.appendChild(ta2);
      var cs = [r.c]; chipSet(bx3, HLC.map(function (c) { return [c[0], c[1]]; }), false, cs);
      var sv2 = el("button", "elbtn", "حفظ"), dl2 = el("button", "elbtn danger", "🗑 حذف التظليل"), qt = el("button", "elbtn alt", "✂ حفظ ملاحظتي كاقتباس");
      [sv2, qt, dl2].forEach(function (b) { b.style.cssText = "width:100%;margin-top:8px"; bx3.appendChild(b); });
      sv2.onclick = function () { var l = hlOf(); l.forEach(function (z) { if (z.id === r.id) { z.n = ta2.value.trim().slice(0, 600); z.c = cs[0]; } }); hlSave(l); hlPaint(h); d3.ov.remove(); };
      dl2.onclick = function () { hlSave(hlOf().filter(function (z) { return z.id !== r.id; })); hlPaint(h); d3.ov.remove(); };
      qt.onclick = function () { var t2 = ta2.value.trim(); if (!t2) return toast("اكتب ملاحظة أولاً"); elQuoteAdd({ x: t2, n: "", t: d.t || "كتاب", a: d.au || "", p: r.p, id: key, g: [], tg: [], ts: Date.now() }); toast("حُفظ في اقتباساتي ✓"); };
    }
    tbtn("🖍", function () {
      var d4 = dlgBox("🖍 التظليل"), bx4 = d4.bx;
      bx4.appendChild(el("div", "v2lbl", "اللون")); var c1 = [hlCol]; chipSet(bx4, HLC.map(function (c, i) { return [i, c[1]]; }), false, c1, function () { hlCol = c1[0]; elJS("elHlC", hlCol); });
      bx4.appendChild(el("div", "v2lbl", "سماكة الشريط")); var t1 = [hlThk]; chipSet(bx4, HLT.map(function (c, i) { return [i, c[1]]; }), false, t1, function () { hlThk = t1[0]; elJS("elHlT", hlThk); });
      bx4.appendChild(el("div", "v2n", "فعّل الوضع ثم اسحب بإصبعك أفقياً فوق السطر (التمرير العمودي يبقى شغال). اضغط على أي تظليل لإضافة ملاحظة أو تغيير لونه."));
      var on = el("button", "elbtn", hlOn ? "⏹ إيقاف وضع التظليل" : "▶ تفعيل وضع التظليل"), ls = el("button", "elbtn alt", "📋 تظليلات هذا الكتاب (" + hlOf().length + ")");
      on.style.cssText = ls.style.cssText = "width:100%;margin-top:10px";
      on.onclick = function () { hlOn = !hlOn; wrapS.style.touchAction = hlOn ? "pan-y" : ""; box.classList.toggle("hlmode", hlOn); d4.ov.remove(); toast(hlOn ? "وضع التظليل مفعّل" : "تم إيقاف التظليل"); };
      ls.onclick = function () {
        d4.ov.remove(); var d5 = dlgBox("📋 تظليلاتي"), bx5 = d5.bx, l = hlOf().slice().sort(function (a, b) { return a.p - b.p || a.y - b.y; });
        if (!l.length) bx5.appendChild(el("div", "empty", "لا توجد تظليلات بعد."));
        l.forEach(function (r) { var b = el("button", "elbtn alt", "ص " + r.p + (r.n ? " — " + r.n.slice(0, 40) : "")); b.style.cssText = "width:100%;margin-top:6px;border-right:8px solid " + r.c; b.onclick = function () { d5.ov.remove(); goPage(r.p); }; bx5.appendChild(b); });
        var x5 = el("button", "elbtn", "إغلاق"); x5.style.cssText = "width:100%;margin-top:10px"; x5.onclick = function () { d5.ov.remove(); }; bx5.appendChild(x5);
      };
      bx4.appendChild(on); bx4.appendChild(ls);
    });
    (function () {
      var dn = null;
      wrapS.addEventListener("pointerdown", function (e) {
        if (!hlOn || !e.target.closest) return; var pg = e.target.closest(".elpage"); if (!pg || e.target.classList.contains("elhl")) return;
        var r = pg.getBoundingClientRect(), th = parseFloat(HLT[hlThk][0]);
        dn = { pg: pg, h: pg.__h, x0: (e.clientX - r.left) / r.width, y: Math.max(0, Math.min(1 - th, (e.clientY - r.top) / r.height - th / 2)), th: th, pv: el("div", "elhl pv") };
        dn.pv.style.background = HLC[hlCol][0]; pg.appendChild(dn.pv);
      });
      wrapS.addEventListener("pointermove", function (e) {
        if (!dn) return; var r = dn.pg.getBoundingClientRect(), x1 = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), a = Math.min(dn.x0, x1), w = Math.abs(x1 - dn.x0);
        dn.pv.style.cssText += ";left:" + a * 100 + "%;top:" + dn.y * 100 + "%;width:" + w * 100 + "%;height:" + dn.th * 100 + "%"; dn.a = a; dn.w = w;
      });
      function up() {
        if (!dn) return; var o = dn; dn = null; o.pv.remove();
        if (o.w > 0.04) { var l = hlOf(); l.push({ id: uid(), p: o.h.n, x: o.a, y: o.y, w: o.w, h: o.th, c: HLC[hlCol][0], n: "", ts: Date.now() }); hlSave(l); hlPaint(o.h); try { navigator.vibrate && navigator.vibrate(8); } catch (x) {} }
      }
      wrapS.addEventListener("pointerup", up); wrapS.addEventListener("pointercancel", function () { if (dn) { dn.pv.remove(); dn = null; } });
    })();
    var pdfDoc = null;
    tbtn("✂", function () {
      if (!pdfDoc) return toast("انتظر فتح الكتاب");
      var pn = curPage, ov = el("div", "elwarn"), bx = el("div", "elwbox"); ov.setAttribute("data-bk", "1");
      bx.appendChild(el("div", "elwt", "✂ اقتباس من الصفحة " + pn));
      var ta = el("textarea", "elqta"); ta.placeholder = "حدّد الجزء الذي تريد حفظه من نص الصفحة، أو اكتب الاقتباس…"; ta.rows = 8;
      var nt = el("input", "search"); nt.placeholder = "ملاحظتك (اختياري)"; nt.style.margin = "8px 0";
      pdfDoc.getPage(pn).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
        var t = tc.items.map(function (x) { return x.str; }).join(" ").replace(/\s+/g, " ").trim();
        if (t.length > 20) ta.value = t; else ta.placeholder = "هذه الصفحة مصوّرة (بلا نص) — اكتب الاقتباس بنفسك…";
      }).catch(function () {});
      var sv = el("button", "elbtn", "حفظ الاقتباس"), cl = el("button", "elbtn alt", "إلغاء"); sv.style.cssText = "width:100%;margin-top:6px"; cl.style.cssText = "width:100%;margin-top:6px";
      sv.onclick = function () {
        var sel = ""; try { sel = ta.value.substring(ta.selectionStart, ta.selectionEnd).trim(); } catch (e) {}
        var x = (sel || ta.value).trim(); if (!x) return toast("اكتب أو حدّد نصاً");
        var qr = qgf(); elQuoteAdd({ x: x.slice(0, 2000), n: nt.value.trim().slice(0, 300), t: d.t || "كتاب", a: d.au || "", p: pn, id: key, g: qr.g, tg: qr.tg, ts: Date.now() }); toast("تم حفظ الاقتباس ✓"); ov.remove();
      };
      cl.onclick = function () { ov.remove(); };
      bx.appendChild(ta); bx.appendChild(nt); var qgf = qForm(bx, {}); bx.appendChild(sv); bx.appendChild(cl); ov.appendChild(bx); document.body.appendChild(ov); sv.__gf = qgf;
    });
    tbtn("⏱", function () { if (rjAct()) rjPanel(); else rjStart(key, d.t || "كتاب"); });
    if (window.__rjAuto) { window.__rjAuto = false; if (!rjAct()) setTimeout(function () { rjStart(key, d.t || "كتاب"); }, 600); }
    tbtn("📝", function () {
      if (!pdfDoc) return toast("انتظر فتح الكتاب");
      var pn2 = curPage;
      noteDlg({ k: key, t: d.t || "كتاب", p: pn2, getText: function () { return pdfDoc.getPage(pn2).then(function (pg) { return pg.getTextContent(); }).then(function (tc) { return tc.items.map(function (x) { return x.str; }).join(" ").replace(/\s+/g, " ").trim(); }); } }, null);
    });
    tbtn("🔎", function () {
      if (!pdfDoc) return toast("انتظر فتح الكتاب");
      var ov = el("div", "elwarn"), bx = el("div", "elwbox"); ov.setAttribute("data-bk", "1");
      bx.appendChild(el("div", "elwt", "🔎 بحث داخل الكتاب"));
      var qi = el("input", "search"); qi.type = "search"; qi.placeholder = "اكتب كلمة…"; qi.style.margin = "10px 0";
      var out = el("div", "elsres"), cl = el("button", "elbtn", "إغلاق"); cl.style.cssText = "width:100%;margin-top:10px"; cl.onclick = function () { stop = true; ov.remove(); };
      var stop = false;
      function run() {
        var q = elNorm(qi.value); out.innerHTML = ""; stop = true; if (q.length < 2) return;
        var my = stop = false, found = 0, scanned = 0, withText = 0; stop = false; var tokn = {};
        var tk = tokn; run.tk = tk;
        out.textContent = "جارٍ البحث…";
        (function step(i) {
          if (run.tk !== tk || stop || i > pdfDoc.numPages || found >= 40) { if (run.tk === tk && !found) out.textContent = withText ? "لا نتائج." : "هذا الكتاب مصوّر (بدون نص) فلا يمكن البحث داخله."; return; }
          pdfDoc.getPage(i).then(function (pg) { return pg.getTextContent().then(function (tc) { try { pg.cleanup(); } catch (e) {} return tc; }); }).then(function (tc) {
            if (run.tk !== tk) return;
            var txt = tc.items.map(function (x) { return x.str; }).join(" "); if (txt.trim().length > 20) withText++;
            var n = elNorm(txt), at = n.indexOf(q);
            if (at >= 0) {
              if (!found) out.innerHTML = "";
              found++; var raw = txt.replace(/\s+/g, " ");
              var r = el("button", "elsr", "ص " + i + " — …" + n.slice(Math.max(0, at - 25), at + 45) + "…");
              r.onclick = function () { stop = true; ov.remove(); goPage(i); };
              out.appendChild(r);
            }
            step(i + 1);
          }).catch(function () { step(i + 1); });
        })(1);
      }
      qi.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); qi.blur(); run(); } };
      bx.appendChild(qi); bx.appendChild(out); bx.appendChild(cl); ov.appendChild(bx); document.body.appendChild(ov); qi.focus();
    });
    tbtn("📖", function () { if (!setFlipFn) return toast("انتظر فتح الكتاب"); setFlipFn(!flipOn); toast(flipOn ? "وضع تقليب الصفحات (اسحب يميناً/يساراً أو المس الحافة)" : "وضع التمرير"); });
    tbtn("＋", function () { setZoom(zoom + 0.25); });
    tbtn("－", function () { setZoom(zoom - 0.25); });
    viewEl.appendChild(tb); wrapS.appendChild(box); viewEl.appendChild(wrapS); viewEl.appendChild(info);
    applyMode();
    box.appendChild(el("div", "empty", "جارٍ فتح الكتاب…"));
    var P = elCap();
    if (!P.Filesystem) { box.textContent = "غير متاح على هذا الجهاز"; return; }
    elBumpRead(key);
    var redrawAll = function () {};
    function applyBright() { var b = elJ("elBright", 100); box.style.filter = b < 100 ? "brightness(" + (b / 100) + ")" : ""; }
    applyBright();
    elKeepAwake();
    // أوّل فتح: ضعه في "قيد القراءة" إن لم يكن في أي قائمة
    (function () { var base = d.base || key; if (!elLstAll()[base]) elSetLst({ id: base, t: d.t || "", au: d.au || "", c: d.c || "", dl: "", pg: d.pg || 0 }, "reading"); })();
    // لمسة واحدة تخفي/تُظهر الأزرار
    var tx0 = 0, ty0 = 0, tt0 = 0;
    wrapS.addEventListener("touchstart", function (e) { if (e.touches.length === 1) { tx0 = e.touches[0].clientX; ty0 = e.touches[0].clientY; tt0 = Date.now(); } else tt0 = 0; }, { passive: true });
    wrapS.addEventListener("touchend", function (e) {
      if (!tt0 || e.changedTouches.length !== 1) return;
      var t = e.changedTouches[0];
      if (Date.now() - tt0 < 300 && Math.abs(t.clientX - tx0) < 10 && Math.abs(t.clientY - ty0) < 10) tapAt(t.clientX);
    }, { passive: true });
    function tapAt(x) {
      if (flipOn && !hlOn && zoom === 1 && flipFn) { var w = window.innerWidth; if (x < w * 0.3) return flipFn(flipCur + 1, 1); if (x > w * 0.7) return flipFn(flipCur - 1, -1); }
      document.body.classList.toggle("elfs");
    }
    wrapS.addEventListener("click", function (e) { if (e.pointerType === "mouse" || (e.detail && !("ontouchstart" in window))) tapAt(e.clientX); });
    function setZoom(z) { zoom = Math.max(1, Math.min(3, Math.round(z * 4) / 4)); box.classList.toggle("fz", zoom > 1); box.style.width = (zoom * 100) + "%"; wrapS.style.touchAction = (flipOn && zoom === 1) ? "none" : (flipOn ? "pan-x pan-y" : ""); redrawAll(); toast("التكبير " + Math.round(zoom * 100) + "٪"); }
    box.textContent = "⏳ جاري فتح الكتاب…";
    Promise.all([elPdfLib(), elPdfUrl(key)]).then(function (a) {
      var u = function (dd) { return new URL("./pdfjs/" + dd + "/", document.baseURI).href; };
      function open(src) { var o = { wasmUrl: u("wasm"), standardFontDataUrl: u("standard_fonts"), iccUrl: u("iccs"), cMapUrl: u("cmaps"), cMapPacked: true, isOffscreenCanvasSupported: false, isImageDecoderSupported: false, useWorkerFetch: false }; for (var k in src) o[k] = src[k]; return a[0].getDocument(o).promise; }
      function viaData() { return elPdfData(key).then(function (dt) { return open({ data: dt }); }); }
      if (!a[1]) return viaData();
      var t, to = new Promise(function (_, rj) { t = setTimeout(function () { rj(new Error("slow")); }, 7000); });
      return Promise.race([open({ url: a[1], rangeChunkSize: 262144, disableAutoFetch: true, disableStream: false }), to]).then(function (p) { clearTimeout(t); return p; }, function () { clearTimeout(t); return viaData(); });
    }).then(function (pdf) {
      box.innerHTML = ""; N = pdf.numPages; pdfDoc = pdf; window.__elPdf = pdf;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      function width() { return Math.max(260, box.clientWidth || window.innerWidth - 24); }
      function draw(h) {
        if (h.busy || h.done) return; h.busy = true;
        pdf.getPage(h.n).then(function (pg) {
          var vp0 = pg.getViewport({ scale: 1 }), sc = width() / vp0.width, vp = pg.getViewport({ scale: Math.min(sc * dpr, 1400 / vp0.width) });
          var cv = h.cv; cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
          cv.style.width = "100%"; cv.style.height = "auto";
          h.el.style.aspectRatio = vp0.width + "/" + vp0.height;
          return pg.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise.then(function () { h.done = true; h.busy = false; try { pg.cleanup(); } catch (e) {} });
        }).catch(function (e) { h.busy = false; h.err = (h.err || 0) + 1; if (h.err === 1) { setTimeout(function () { draw(h); }, 800); } else { h.el.textContent = "تعذّر عرض الصفحة " + h.n + ": " + String(e && e.message || e).slice(0, 100); h.el.style.aspectRatio = "auto"; h.el.style.padding = "20px"; h.el.style.color = "#900"; h.done = true; } });
      }
      function drop(h) { if (h.done) { h.cv.width = 1; h.cv.height = 1; h.done = false; } }
      var obs = ("IntersectionObserver" in window) ? new IntersectionObserver(function (es) {
        es.forEach(function (e) { var h = e.target.__h; if (e.isIntersecting) draw(h); else drop(h); });
      }, { rootMargin: "1100px 0px" }) : null;
      for (var i = 1; i <= N; i++) {
        var hd = el("div", "elpage"), cv = document.createElement("canvas");
        hd.style.aspectRatio = "1/1.4"; hd.appendChild(cv);
        var h = { n: i, el: hd, cv: cv, busy: false, done: false }; hd.__h = h; holders.push(h); hlPaint(h);
        box.appendChild(hd); if (obs) obs.observe(hd); else draw(h);
      }
      redrawAll = function () {
        holders.forEach(function (h) { h.done = false; h.cv.width = 1; h.cv.height = 1; });
        setTimeout(function () {
          var H = window.innerHeight;
          holders.forEach(function (h) { var r = h.el.getBoundingClientRect(); if (r.bottom > -1100 && r.top < H + 1100) draw(h); });
          goPage(curPage);
        }, 60);
      };
      function upd() {
        var mid = window.innerHeight / 2, cur = 1;
        if (flipOn) cur = flipCur; else
        for (var j = 0; j < holders.length; j++) { var r = holders[j].el.getBoundingClientRect(); if (r.top <= mid) cur = j + 1; else break; }
        curPage = cur; var spp = rjSpp(), rem = N - cur;
        info.textContent = "ص " + cur + " / " + N + (spp && rem > 0 ? " • متبقي للكتاب ≈ " + fmtRem(rem * spp) : rem <= 0 ? " • 🎉 النهاية" : "");
        bmb.textContent = (elBmAll()[key] || []).indexOf(cur) >= 0 ? "🔖✓" : "🔖";
      }
      var st = null;
      if (window.__elOnScroll) window.removeEventListener("scroll", window.__elOnScroll);
      window.__elOnScroll = function () { upd(); clearTimeout(st); st = setTimeout(function () { elSaveProg(key, curPage, N); elTrack(key, curPage);
        if (N > 5 && curPage >= Math.floor(N * 0.97)) { var bs = d.base || key, cl0 = elLstAll()[bs]; if (!cl0 || cl0.st !== "done") { elSetLst({ id: bs, t: d.t || "", au: d.au || "", c: d.c || "", dl: "", pg: d.pg || 0 }, "done"); toast("🎉 أنهيت الكتاب — نُقل لقائمة «خلصته»"); } }
      }, 1200); };
      window.addEventListener("scroll", window.__elOnScroll, { passive: true });
      upd();
      flipFn = function (n, dir) {
        n = Math.max(1, Math.min(N, n)); if (n === flipCur && holders[n - 1].el.classList.contains("cur")) return;
        holders.forEach(function (h) { h.el.classList.remove("cur", "tn", "tp"); });
        var h = holders[n - 1]; flipCur = n; h.el.classList.add("cur"); if (dir) h.el.classList.add(dir > 0 ? "tn" : "tp");
        draw(h); window.scrollTo(0, 0); window.__elOnScroll();
      };
      setFlipFn = function (on) {
        flipOn = on; elJS("elFlip", on); wrapS.style.touchAction = (on && zoom === 1) ? "none" : ""; box.classList.toggle("flip", on); document.body.classList.toggle("elflip", on);
        if (on) { flipFn(curPage, 0); } else { holders.forEach(function (h) { h.el.classList.remove("cur", "tn", "tp"); }); redrawAll(); setTimeout(function () { goPage(flipCur); }, 120); }
      };
      var fx0 = 0, fy0 = 0, ft0 = 0;
      wrapS.addEventListener("touchstart", function (e) { if (e.touches.length === 1) { fx0 = e.touches[0].clientX; fy0 = e.touches[0].clientY; ft0 = Date.now(); } else ft0 = 0; }, { passive: true });
      wrapS.addEventListener("touchend", function (e) {
        if (!ft0 || !flipOn || hlOn || zoom !== 1 || !e.changedTouches.length) return;
        var t = e.changedTouches[0], dx = t.clientX - fx0, dy = t.clientY - fy0, quick = Date.now() - ft0 < 900; ft0 = 0;
        if (quick && Math.abs(dx) > 40 && Math.abs(dy) < Math.abs(dx) * 0.8) { if (dx > 0) flipFn(flipCur + 1, 1); else flipFn(flipCur - 1, -1); }
      }, { passive: true });
      document.addEventListener("keydown", function kd(e) { if (!viewEl.contains(wrapS)) { document.removeEventListener("keydown", kd); return; } if (!flipOn) return; if (e.key === "ArrowLeft") flipFn(flipCur + 1, 1); else if (e.key === "ArrowRight") flipFn(flipCur - 1, -1); });
      if (elJ("elFlip", false)) { curPage = flipCur = 1; setFlipFn(true); var sp0 = (elProgAll()[key] || {}).page; if (sp0 > 1) setTimeout(function () { flipFn(sp0, 0); }, 150); }
      // استرجاع آخر صفحة
      var sp = (elProgAll()[key] || {}).page; if (sp > 1) setTimeout(function () { goPage(sp); }, 120);
      // قرص بالإصبعين للتكبير
      var d0 = 0, z0 = 1;
      function dist(t) { var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy); }
      wrapS.addEventListener("touchstart", function (e) { if (e.touches.length === 2) { d0 = dist(e.touches); z0 = zoom; } }, { passive: true });
      wrapS.addEventListener("touchend", function (e) {
        if (d0 && e.touches.length < 2 && e.changedTouches.length) { d0 = 0; }
      }, { passive: true });
      wrapS.addEventListener("touchmove", function (e) {
        if (e.touches.length === 2 && d0) { var r = dist(e.touches) / d0; if (r > 1.25 || r < 0.8) { var nz = z0 * r; d0 = 0; setZoom(nz); } }
      }, { passive: true });
    }).catch(function () { box.innerHTML = ""; box.appendChild(el("div", "empty", "تعذّر فتح الكتاب. جرّب حذفه وتنزيله مرة ثانية.")); });
  }


  function renderElibBook(v) {
    var b = v.book; titleEl.textContent = b.t;
    viewEl.innerHTML = "";
    var wrap = el("div", "eldet"), im = elCover(b.c.replace("/.thumb/", "/"));
    im.onerror = function () { if (im.src.indexOf(".thumb") < 0) im.src = b.c; };
    wrap.appendChild(im);
    wrap.appendChild(el("h2", "eldt", b.t));
    if (b.au) wrap.appendChild(el("div", "elda", "✍️ " + b.au));
    if (b.pg) wrap.appendChild(el("div", "elda", "📄 " + b.pg + " صفحة"));
    var mzH = el("div", "elmzw"); wrap.appendChild(mzH); mzH.appendChild(elMazhab(b));
    var tools = el("div", "elbar"); wrap.appendChild(tools);
    var fv = el("button", "chip elchip", elIsFav(b.id) ? "⭐ في المفضلة" : "☆ أضف للمفضلة");
    fv.onclick = function () { var on = elToggleFav(b); fv.textContent = on ? "⭐ في المفضلة" : "☆ أضف للمفضلة"; toast(on ? "أُضيف للمفضلة" : "أُزيل من المفضلة"); };
    var fg = el("button", "chip elchip", elFlags()[b.id] ? "⚠️ أزل علامة الشك" : "⚠️ علّم كمشكوك فيه");
    function flagBanner() { var old = wrap.querySelector(".elflagb"); if (old) old.remove(); if (elFlags()[b.id]) { var fb = el("div", "elblock elflagb", "⚠️ علّمتَ هذا الكتاب كمشكوك فيه. تحقّق منه قبل الاعتماد عليه."); wrap.insertBefore(fb, tools.nextSibling); } }
    fg.onclick = function () { var f = elFlags(); if (f[b.id]) delete f[b.id]; else f[b.id] = 1; elJS("elFlag", f); fg.textContent = f[b.id] ? "⚠️ أزل علامة الشك" : "⚠️ علّم كمشكوك فيه"; flagBanner(); };
    var lb = el("button", "chip elchip", "");
    function lbT() { var c = elLstAll()[b.id]; lb.textContent = c ? "📂 " + elLstName(c.st) : "📂 أضف لقائمة"; }
    lbT(); lb.onclick = function () { elPickList(b, lbT); };
    tools.appendChild(fv); tools.appendChild(lb); tools.appendChild(fg);
    function addAuth() { if (b.au && !tools.querySelector(".elauth")) { var ab = el("button", "chip elchip elauth", "✍️ كتب المؤلف"); ab.onclick = function () { go({ type: "elib", q: b.au }); }; tools.appendChild(ab); } }
    addAuth();
    flagBanner();
    wrap.appendChild(el("div", "elsrc", "المصدر: شبكة الفكر. المطوّر غير مسؤول عن محتوى الكتاب — تحقّق قبل الاعتماد."));
    var act = el("div", "elact"); wrap.appendChild(act);
    var parts = null;
    function btnRow(part) {
      var key = elPartKey(b, part.i), d = elDls()[key], row = el("div", "elpart");
      if (part.label) row.appendChild(el("div", "elpl", part.label));
      var bx = el("div", "elpb"), qi = elQFind(key);
      if (!d && qi) { bx.style.flexDirection = "column"; elBindProg(bx, qi, function () { paintAct(); }); }
      else if (d) {
        var o = el("button", "elbtn", "📖 فتح"); o.onclick = function () { elOpen(key); };
        var x = el("button", "elbtn danger", "🗑 حذف"); x.onclick = function () { if (confirm("حذف هذا الملف من جهازك؟")) elRemove(key, paintAct); };
        bx.appendChild(o); bx.appendChild(x);
      } else {
        var g = el("button", "elbtn", "⬇ تنزيل" + (part.label ? "" : " الكتاب"));
        g.onclick = function () { elQAdd(b, part); toast("أُضيف لقائمة التنزيل"); paintAct(); };
        bx.appendChild(g);
      }
      row.appendChild(bx); return row;
    }
    function paintAct() {
      act.innerHTML = "";
      if (!parts) { act.appendChild(el("div", "elda", "جارٍ تحميل الأجزاء…")); return; }
      if (parts.length > 1) {
        var all = el("button", "elbtn", "⬇ نزّل كل الأجزاء (" + parts.length + ")"); all.style.width = "100%"; all.style.marginBottom = "8px";
        all.onclick = function () { elDownloadAll(b, parts, paintAct); }; act.appendChild(all);
      }
      parts.forEach(function (p) { act.appendChild(btnRow(p)); });
    }
    paintAct(); viewEl.appendChild(wrap);
    elParts(b).then(function (ps) {
      mzH.innerHTML = ""; mzH.appendChild(elMazhab(b)); addAuth();
      if (b.au && !wrap.querySelector(".elrel")) {
        var rel = elShelf("📚 كتب ذات صلة", function () { return elRest(b.au, 1).then(function (r) { return r.books.filter(function (x) { return x.id !== b.id; }); }); }, null);
        rel.className += " elrel"; wrap.appendChild(rel);
      }
      if (elClassify(b) === "sunni") { parts = []; act.innerHTML = ""; act.appendChild(el("div", "elblock", "⛔ تم حجب هذا الكتاب لأنه من كتب أهل السنة، والقسم مخصّص لكتب الشيعة فقط.")); return; }
      if (!ps.length) { var u = /^\d+$/.test(b.dl || "") ? [{ dl: b.dl, i: 0, label: "" }] : []; ps = u; }
      parts = ps; paintAct();
      if (!ps.length) act.appendChild(el("div", "elda", "تعذّر جلب روابط التنزيل لهذا الكتاب."));
    });
  }

  function renderElQ() {
    titleEl.textContent = "قائمة التنزيل";
    viewEl.innerHTML = "";
    viewEl.appendChild(elHero("التنزيلات الجارية والمنتظرة"));
    if (!elQ.length) { viewEl.appendChild(el("div", "empty", "لا توجد تنزيلات حالياً.")); return; }
    var list = el("div", "ellist");
    elQ.slice().reverse().forEach(function (it) {
      var r = el("div", "elpart"), nm = it.b.t + (it.part.label ? " — " + it.part.label : "");
      r.appendChild(el("div", "elpl", nm));
      if (it.state === "done") r.appendChild(el("div", "elda", "✓ اكتمل"));
      else if (it.state === "err") r.appendChild(el("div", "elda", "✗ فشل التنزيل"));
      else {
        var bx = el("div", "elpb"); bx.style.flexDirection = "column"; elBindProg(bx, it, function () { renderElQ(); }); r.appendChild(bx);
        if (it.state === "wait") { var x = el("button", "elbtn danger", "إلغاء"); x.style.marginTop = "8px"; x.onclick = function () { elQ.splice(elQ.indexOf(it), 1); renderElQ(); }; r.appendChild(x); }
      }
      list.appendChild(r);
    });
    viewEl.appendChild(list);
  }
  function renderElLists(v) {
    titleEl.textContent = "قوائمي";
    viewEl.innerHTML = "";
    viewEl.appendChild(elHero("نظّم كتبك حسب حالتك معها"));
    var tabs = el("div", "elbar"), all = elLstAll(), dls = elDls();
    EL_LISTS.forEach(function (L) {
      var n = Object.keys(all).filter(function (k) { return all[k].st === L[0]; }).length;
      var c = el("button", "chip elchip" + (v.tab === L[0] ? " on" : ""), L[1] + " (" + n + ")");
      c.onclick = function () { v.tab = L[0]; renderElLists(v); }; tabs.appendChild(c);
    });
    viewEl.appendChild(tabs);
    var ids = Object.keys(all).filter(function (k) { return all[k].st === v.tab; }).sort(function (a, b) { return all[b].ts - all[a].ts; });
    if (!ids.length) { viewEl.appendChild(el("div", "empty", "القائمة فاضية. افتح أي كتاب واضغط 📂 لإضافته.")); return; }
    var list = el("div", "ellist");
    ids.forEach(function (id) {
      var b = all[id], c = el("button", "elrow2"), w = el("div", "elcw2"); w.appendChild(elCover(b.c));
      var k = el("div", "elk"); k.appendChild(el("div", "elct", b.t)); if (b.au) k.appendChild(el("div", "elca", b.au));
      if (dls[id]) k.appendChild(el("span", "elbadge2", "✓ منزّل"));
      c.appendChild(w); c.appendChild(k); c.appendChild(el("span", "elch", "‹"));
      c.onclick = function () { go({ type: "elibBook", book: b }); };
      list.appendChild(c);
    });
    viewEl.appendChild(list);
  }

  function renderElFav() {
    titleEl.textContent = "المفضلة";
    viewEl.innerHTML = "";
    viewEl.appendChild(elHero("كتبك المفضلة"));
    var f = elFavs(), ids = Object.keys(f).sort(function (a, b) { return f[b].ts - f[a].ts; });
    if (!ids.length) { viewEl.appendChild(el("div", "empty", "ما أضفت كتباً للمفضلة بعد. افتح أي كتاب واضغط ☆.")); return; }
    var list = el("div", "ellist"), dls = elDls();
    ids.forEach(function (id) {
      var b = f[id], c = el("button", "elrow2"), w = el("div", "elcw2"); w.appendChild(elCover(b.c));
      var k = el("div", "elk"); k.appendChild(el("div", "elct", b.t)); if (b.au) k.appendChild(el("div", "elca", b.au));
      if (dls[id]) k.appendChild(el("span", "elbadge2", "✓ منزّل"));
      c.appendChild(w); c.appendChild(k); c.appendChild(el("span", "elch", "‹"));
      c.onclick = function () { go({ type: "elibBook", book: b }); };
      list.appendChild(c);
    });
    viewEl.appendChild(list);
  }


  // ===== اقتباسات =====
  function elQuotesAll() { return elJ("elQuotes", []); }
  function elQuoteAdd(q) { var a = elQuotesAll(); a.unshift(q); elJS("elQuotes", a.slice(0, 500)); }
  function elShareText(t) {
    try { if (navigator.share) { navigator.share({ text: t }).catch(function () {}); return; } } catch (e) {}
    copyText(t);
  }
  // ===== إحصائيات وأهداف القراءة =====
  function elDay(d) { d = d || new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  var elSeenPg = {};
  function elTrack(key, page) {
    var k = key + ":" + page; if (elSeenPg[k]) return; elSeenPg[k] = 1;
    var st = elJ("elStat", {}), d = elDay(); st[d] = (st[d] || 0) + 1; elJS("elStat", st);
    rjPage();
    var goal = elJ("elGoal", 10);
    if (st[d] === goal) { try { toast("🎉 أنجزت هدف اليوم: " + goal + " صفحة"); } catch (e) {} }
  }
  function elStreak(st) {
    var n = 0, d = new Date();
    if (!st[elDay(d)]) d.setDate(d.getDate() - 1);
    while (st[elDay(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function renderElStats() {
    titleEl.textContent = "إحصائياتي";
    viewEl.innerHTML = "";
    viewEl.appendChild(elHero("قراءتك وأهدافك"));
    var st = elJ("elStat", {}), goal = elJ("elGoal", 10), today = st[elDay()] || 0, total = 0, k;
    for (k in st) total += st[k];
    var c1 = el("div", "elqc");
    c1.appendChild(el("div", "elqx", "هدف اليوم: " + today + " / " + goal + " صفحة"));
    var bar = el("div", "dlbar elpbig"), fill = el("i"); fill.style.width = Math.min(100, Math.round(today / goal * 100)) + "%"; bar.appendChild(fill); c1.appendChild(bar);
    var gb = el("button", "chip elchip", "🎯 تغيير الهدف"); gb.style.marginTop = "10px";
    gb.onclick = function () { var v = parseInt(prompt("كم صفحة تريد تقرأ يومياً؟", goal), 10); if (v > 0 && v <= 1000) { elJS("elGoal", v); renderElStats(); } };
    c1.appendChild(gb); viewEl.appendChild(c1);
    var g = el("div", "elstg");
    [["🔥", elStreak(st), "يوم متتالي"], ["📖", total, "صفحة قرأتها"], ["📚", Object.keys(elProgAll()).length, "كتاب بدأته"]].forEach(function (x) {
      var b = el("div", "elstb"); b.appendChild(el("div", "elsti", x[0])); b.appendChild(el("div", "elstn", String(x[1]))); b.appendChild(el("div", "elstl", x[2])); g.appendChild(b);
    });
    viewEl.appendChild(g);
    elStatsExtra(viewEl);
    var wk = el("div", "elqc"); wk.appendChild(el("div", "elqs", "آخر 7 أيام"));
    var ch = el("div", "elwk"), days = [], mx = 1, i;
    for (i = 6; i >= 0; i--) { var dd = new Date(); dd.setDate(dd.getDate() - i); days.push([elDay(dd), ["ح", "ن", "ث", "ر", "خ", "ج", "س"][dd.getDay()]]); }
    days.forEach(function (d) { if ((st[d[0]] || 0) > mx) mx = st[d[0]]; });
    days.forEach(function (d) {
      var v = st[d[0]] || 0, col = el("div", "elwkc"), br = el("div", "elwkb"); br.style.height = Math.max(3, Math.round(v / mx * 70)) + "px";
      if (v >= goal) br.className += " ok";
      col.appendChild(el("div", "elwkv", String(v))); col.appendChild(br); col.appendChild(el("div", "elwkd", d[1])); ch.appendChild(col);
    });
    wk.appendChild(ch); viewEl.appendChild(wk);
    var pr = elProgAll(), dl = elDls(), ids = Object.keys(pr).filter(function (x) { return pr[x].n > 0; }).sort(function (a, b) { return pr[b].ts - pr[a].ts; }).slice(0, 12);
    if (ids.length) {
      viewEl.appendChild(el("div", "elsht", "تقدّمك بالكتب"));
      ids.forEach(function (id) {
        var p = pr[id], pc = Math.min(100, Math.round(p.page / p.n * 100)), r = el("button", "elrow2"), kk = el("div", "elk");
        kk.appendChild(el("div", "elct", (dl[id] && dl[id].t) || "كتاب"));
        var b = el("div", "dlbar"), f = el("i"); f.style.width = pc + "%"; b.appendChild(f); kk.appendChild(b);
        kk.appendChild(el("div", "elca", "ص " + p.page + " من " + p.n + " — " + pc + "%"));
        r.appendChild(kk); if (dl[id]) r.onclick = function () { elOpen(id); }; viewEl.appendChild(r);
      });
    }
  }
  function elOffBlock(parent) {
    var d = elDls(), ids = Object.keys(d).sort(function (a, b) { return d[b].ts - d[a].ts; });
    var box = el("div", "eloff");
    box.appendChild(el("div", "elsht", "📴 كتبك المنزّلة — تعمل بدون إنترنت"));
    if (!ids.length) { box.appendChild(el("div", "empty", "لا توجد كتب منزّلة بعد.")); parent.appendChild(box); return; }
    ids.forEach(function (id) {
      var x = d[id], c = el("button", "elrow2"), w = el("div", "elcw2"); w.appendChild(elCover(x.c));
      var k = el("div", "elk"); k.appendChild(el("div", "elct", x.t)); if (x.au) k.appendChild(el("div", "elca", x.au));
      k.appendChild(el("span", "elbadge2", "📴 جاهز للقراءة"));
      c.appendChild(w); c.appendChild(k); c.onclick = function () { elOpen(id); }; box.appendChild(c);
    });
    parent.appendChild(box);
  }
  // ===== v2: مجموعات/وسوم/ملاحظات/بطاقات/PDF/تخصيص/تنزيلات =====
  function uid() { return Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36); }
  var QG_DEF = [["g1", "العقائد"], ["g2", "الأخلاق"], ["g3", "التاريخ"], ["g4", "الأدب"], ["g5", "الفكر"]];
  function qGroups() {
    var g = elJ("elGrp", null);
    if (!g) { g = QG_DEF.map(function (x) { return { id: x[0], n: x[1], d: "" }; }); elJS("elGrp", g); }
    return g;
  }
  function tagKey(t) { return norm(String(t || "").replace(/^#/, "")).replace(/^ال/, ""); }
  function parseTags(s) {
    var seen = {}, out = [], known = allTags();
    String(s || "").split(/[,،\n#]+|\s{2,}/).forEach(function (x) {
      x = x.replace(/\s+/g, " ").trim(); if (!x) return;
      var k = tagKey(x); if (!k || seen[k]) return; seen[k] = 1;
      out.push(known[k] || x.slice(0, 30));
    });
    return out.slice(0, 12);
  }
  function allTags() {
    var m = {};
    elQuotesAll().forEach(function (q) { (q.tg || []).forEach(function (t) { var k = tagKey(t); if (k && !m[k]) m[k] = t; }); });
    elNotesAll().forEach(function (q) { (q.tg || []).forEach(function (t) { var k = tagKey(t); if (k && !m[k]) m[k] = t; }); });
    return m;
  }
  function elNotesAll() { return elJ("elNotes", []); }
  var NOTE_TY = [["idea", "💡", "فكرة سريعة"], ["q", "❓", "سؤال للمراجعة"], ["sum", "📋", "تلخيص"], ["crit", "🧐", "تعليق نقدي"]];
  function noteTy(k) { for (var i = 0; i < NOTE_TY.length; i++) if (NOTE_TY[i][0] === k) return NOTE_TY[i]; return NOTE_TY[0]; }
  function fmtDate(ts) { var d = new Date(ts || Date.now()); return d.getFullYear() + "/" + (d.getMonth() + 1) + "/" + d.getDate(); }

  // ----- حفظ/مشاركة ملف -----
  function saveOut(name, b64, mime, title) {
    var P = elCap();
    if (P.Filesystem && P.Share) {
      P.Filesystem.writeFile({ path: name, data: b64, directory: "CACHE" }).then(function (r) {
        P.Share.share({ title: title || name, url: r.uri, dialogTitle: title || name }).catch(function () {});
      }, function () { toast("تعذّر حفظ الملف"); });
      return;
    }
    var a = document.createElement("a"); a.href = "data:" + mime + ";base64," + b64; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function u8b64(u) { var s = "", i, n = 0x6000; for (i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n)); return btoa(s); }
  function dlgBox(title) {
    var ov = el("div", "elwarn"), bx = el("div", "elwbox"); ov.setAttribute("data-bk", "1"); bx.classList.add("v2box");
    bx.appendChild(el("div", "elwt", title)); ov.appendChild(bx); document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    return { ov: ov, bx: bx };
  }
  function chipSet(parent, items, multi, sel, onChange) {
    var row = el("div", "v2chips");
    function paint() {
      row.textContent = "";
      items.forEach(function (it) {
        var on = multi ? sel.indexOf(it[0]) >= 0 : sel[0] === it[0];
        var c = el("button", "chip" + (on ? " on" : ""), it[1]);
        c.onclick = function () {
          if (multi) { var i = sel.indexOf(it[0]); if (i >= 0) sel.splice(i, 1); else sel.push(it[0]); }
          else sel[0] = it[0];
          paint(); onChange && onChange(sel);
        };
        row.appendChild(c);
      });
    }
    paint(); parent.appendChild(row); return row;
  }
  function tagInput(parent, init) {
    var inp = el("input", "search"); inp.placeholder = "وسوم: الصبر، العدالة…  (افصل بفاصلة)"; inp.style.margin = "8px 0 0";
    inp.value = (init || []).join("، "); inp.setAttribute("list", "v2tags");
    var dl = document.getElementById("v2tags");
    if (!dl) { dl = el("datalist"); dl.id = "v2tags"; document.body.appendChild(dl); }
    dl.textContent = ""; var m = allTags(); Object.keys(m).forEach(function (k) { var o = el("option"); o.value = m[k]; dl.appendChild(o); });
    var sg = el("div", "v2chips"); parent.appendChild(inp); parent.appendChild(sg);
    function sug() {
      sg.textContent = "";
      var parts = inp.value.split(/[,،]/), last = tagKey(parts[parts.length - 1]), cur = parseTags(inp.value).map(tagKey);
      if (!last) return;
      Object.keys(m).filter(function (k) { return k.indexOf(last) === 0 && cur.indexOf(k) < 0 && k !== last; }).slice(0, 5).forEach(function (k) {
        var c = el("button", "chip", "＋ " + m[k]);
        c.onclick = function () { parts[parts.length - 1] = " " + m[k]; inp.value = parts.join("،").replace(/^[،\s]+/, "") + "، "; sug(); };
        sg.appendChild(c);
      });
    }
    inp.oninput = sug;
    return function () { return parseTags(inp.value); };
  }
  // نموذج مجموعات + وسوم (للاقتباس)
  function qForm(parent, q) {
    var sel = (q.g || []).slice();
    parent.appendChild(el("div", "v2lbl", "📁 المجموعات"));
    chipSet(parent, qGroups().map(function (g) { return [g.id, g.n]; }), true, sel);
    parent.appendChild(el("div", "v2lbl", "🏷 الوسوم"));
    var gt = tagInput(parent, q.tg);
    return function () { return { g: sel.slice(), tg: gt() }; };
  }

  // ----- بطاقة اقتباس (صورة) -----
  var QFONT = "'Amiri','Noto Naskh Arabic','Droid Arabic Naskh',serif";
  var QT = {
    classic: { n: "كلاسيكي", bg: "#f3e9cf", fg: "#2b2418", ac: "#946a14", frame: 1 },
    modern: { n: "حديث", bg: "#ffffff", fg: "#1d2b24", ac: "#17694f" },
    dark: { n: "داكن", bg: "#0d1511", fg: "#e8efe9", ac: "#d6b25a" },
    light: { n: "فاتح", bg: "#e8f6ee", fg: "#0b3b2c", ac: "#17694f" },
    paper: { n: "هامش ورقي", bg: "#fbf7ee", fg: "#3a3226", ac: "#8a6d3b", lines: 1 }
  };
  var QS = { sq: [1080, 1080, "مربع"], story: [1080, 1920, "ستوري"], wide: [1600, 900, "عرضي"] };
  function wrapLines(c, text, maxW) {
    var words = text.split(/\s+/), lines = [], cur = "";
    words.forEach(function (w) { var t = cur ? cur + " " + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  function srcLine(q, o) {
    var p = []; if (o.bk) p.push(q.t || "كتاب"); if (o.au && q.a) p.push(q.a); if (o.pg && q.p) p.push("ص " + q.p);
    return p.join(" — ");
  }
  function drawCard(cv, q, o) {
    var s = QS[o.sz], T = QT[o.tp], W = s[0], H = s[1]; cv.width = W; cv.height = H;
    var c = cv.getContext("2d"); c.fillStyle = T.bg; c.fillRect(0, 0, W, H);
    if (T.lines) { c.strokeStyle = "rgba(138,109,59,.2)"; c.lineWidth = 2; for (var y = 150; y < H - 80; y += 70) { c.beginPath(); c.moveTo(70, y); c.lineTo(W - 70, y); c.stroke(); } c.strokeStyle = "rgba(180,60,60,.35)"; c.beginPath(); c.moveTo(W - 120, 0); c.lineTo(W - 120, H); c.stroke(); }
    if (T.frame) { c.strokeStyle = T.ac; c.lineWidth = 6; c.strokeRect(34, 34, W - 68, H - 68); c.lineWidth = 2; c.strokeRect(52, 52, W - 104, H - 104); }
    c.direction = "rtl"; c.textBaseline = "alphabetic";
    var pad = 120, maxW = W - pad * 2, fs = o.fs, txt = "«" + q.x.slice(0, 700) + "»", sl = srcLine(q, o), foot = sl ? 120 : 40, lines, lh;
    for (;;) { c.font = "600 " + fs + "px " + QFONT; lines = wrapLines(c, txt, maxW); lh = fs * 1.75; if (lines.length * lh <= H - pad * 1.5 - foot || fs <= 24) break; fs -= 2; }
    var top = Math.max(pad * 0.8, (H - foot - lines.length * lh) / 2);
    c.fillStyle = T.fg; c.textAlign = o.al === "center" ? "center" : "right";
    var x = o.al === "center" ? W / 2 : W - pad;
    lines.forEach(function (l, i) { c.fillText(l, x, top + (i + 1) * lh - lh * 0.25); });
    if (sl) {
      c.fillStyle = T.ac; c.font = "700 34px " + QFONT; c.textAlign = o.al === "center" ? "center" : "right";
      var fy = top + lines.length * lh + 50; if (fy > H - 60) fy = H - 60;
      c.fillText(sl, x, fy);
    }
  }
  function qCard(q) {
    var d = dlgBox("🖼 بطاقة اقتباس"), bx = d.bx, o = elJ("qCardOpt", { tp: "classic", sz: "sq", fs: 58, al: "right", bk: 1, au: 1, pg: 1 });
    var cv = el("canvas", "v2cv"); bx.appendChild(cv);
    function paint() { drawCard(cv, q, o); }
    bx.appendChild(el("div", "v2lbl", "القالب"));
    var a = [o.tp]; chipSet(bx, Object.keys(QT).map(function (k) { return [k, QT[k].n]; }), false, a, function () { o.tp = a[0]; paint(); });
    bx.appendChild(el("div", "v2lbl", "المقاس"));
    var b = [o.sz]; chipSet(bx, Object.keys(QS).map(function (k) { return [k, QS[k][2]]; }), false, b, function () { o.sz = b[0]; paint(); });
    bx.appendChild(el("div", "v2lbl", "المحاذاة"));
    var al = [o.al]; chipSet(bx, [["right", "يمين"], ["center", "وسط"]], false, al, function () { o.al = al[0]; paint(); });
    bx.appendChild(el("div", "v2lbl", "حجم الخط"));
    var rg = el("input"); rg.type = "range"; rg.min = 30; rg.max = 90; rg.value = o.fs; rg.style.width = "100%"; rg.oninput = function () { o.fs = +rg.value; paint(); }; bx.appendChild(rg);
    bx.appendChild(el("div", "v2lbl", "بيانات المصدر"));
    var sh = []; if (o.bk) sh.push("bk"); if (o.au) sh.push("au"); if (o.pg) sh.push("pg");
    chipSet(bx, [["bk", "اسم الكتاب"], ["au", "المؤلف"], ["pg", "الصفحة"]], true, sh, function () { o.bk = sh.indexOf("bk") >= 0 ? 1 : 0; o.au = sh.indexOf("au") >= 0 ? 1 : 0; o.pg = sh.indexOf("pg") >= 0 ? 1 : 0; paint(); });
    var sv = el("button", "elbtn", "📤 حفظ ومشاركة الصورة"), cl = el("button", "elbtn alt", "إغلاق"); sv.style.cssText = cl.style.cssText = "width:100%;margin-top:10px";
    sv.onclick = function () { elJS("qCardOpt", o); var u = cv.toDataURL("image/png"); saveOut("quote-" + Date.now() + ".png", u.split(",")[1], "image/png", "بطاقة اقتباس"); };
    cl.onclick = function () { elJS("qCardOpt", o); d.ov.remove(); };
    bx.appendChild(sv); bx.appendChild(cl);
    (document.fonts && document.fonts.load ? document.fonts.load("600 40px " + QFONT).catch(function () {}) : Promise.resolve()).then(paint); paint();
  }

  // ----- تصدير PDF -----
  function pdfBuild(jpgs) {
    var parts = [], off = 0, xr = [];
    function w(s) { var b = s; if (typeof s === "string") { b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; } parts.push(b); off += b.length; }
    function ob(n, body) { xr[n] = off; w(n + " 0 obj\n" + body + "\nendobj\n"); }
    var N = jpgs.length, kids = [], i;
    for (i = 0; i < N; i++) kids.push((3 + i * 3) + " 0 R");
    w("%PDF-1.4\n");
    ob(1, "<< /Type /Catalog /Pages 2 0 R >>");
    ob(2, "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + N + " >>");
    for (i = 0; i < N; i++) {
      var p = 3 + i * 3, cs = "q 595 0 0 842 0 0 cm /Im0 Do Q";
      ob(p, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 " + (p + 2) + " 0 R >> >> /Contents " + (p + 1) + " 0 R >>");
      ob(p + 1, "<< /Length " + cs.length + " >>\nstream\n" + cs + "\nendstream");
      xr[p + 2] = off;
      w((p + 2) + " 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpgs[i].length + " >>\nstream\n");
      w(jpgs[i]); w("\nendstream\nendobj\n");
    }
    var total = 3 + N * 3, xo = off;
    w("xref\n0 " + total + "\n0000000000 65535 f \n");
    for (i = 1; i < total; i++) w(("0000000000" + xr[i]).slice(-10) + " 00000 n \n");
    w("trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xo + "\n%%EOF");
    var out = new Uint8Array(off), pos = 0; parts.forEach(function (b) { out.set(b, pos); pos += b.length; });
    return out;
  }
  function qPdf(list, o) {
    var W = 1240, H = 1754, M = 110, cv = el("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    var gm = {}; qGroups().forEach(function (g) { gm[g.id] = g.n; });
    var secs = [], none = o.by === "none", cmp = o.st === "cmp";
    if (none) secs.push({ t: "", qs: list });
    else {
      var map = {}, order = [];
      list.forEach(function (q) {
        var ks = o.by === "grp" ? ((q.g || []).length ? q.g.map(function (g) { return gm[g] || "بدون مجموعة"; }) : ["بدون مجموعة"]) : [q.t || "كتاب"];
        ks.forEach(function (k) { if (!map[k]) { map[k] = []; order.push(k); } map[k].push(q); });
      });
      order.forEach(function (k) { secs.push({ t: k, qs: map[k] }); });
    }
    var fsz = cmp ? 28 : 36, lh = fsz * 1.75, mw = W - M * 2, pages = [[]], y = M + 40, ci = 0;
    function np() { pages.push([]); y = M + 40; }
    function put(txt, font, col, size, gap) { c.font = font; var ls = wrapLines(c, txt, mw); ls.forEach(function (l) { if (y + size * 1.7 > H - M) np(); pages[pages.length - 1].push({ s: l, f: font, c: col, y: y + size * 1.4 }); y += size * 1.7; }); y += gap || 0; return ls.length; }
    c.direction = "rtl";
    secs.forEach(function (s) {
      if (s.t) { if (y + 160 > H - M) np(); s.pg = pages.length; put(s.t, "800 46px " + QFONT, "#0b3b2c", 46, 14); }
      s.qs.forEach(function (q) {
        var need = lh * 3 + 60; if (y + need > H - M) np();
        put("«" + q.x.slice(0, 1500) + "»", "600 " + fsz + "px " + QFONT, "#1d2b24", fsz, 4);
        if (q.n) put("ملاحظتي: " + q.n, "500 " + (fsz - 6) + "px " + QFONT, "#555555", fsz - 6, 4);
        var meta = "— " + (q.t || "") + (q.p ? "، ص " + q.p : "") + (q.a ? " (" + q.a + ")" : "");
        var gs = (q.g || []).map(function (g) { return gm[g]; }).filter(Boolean);
        if (gs.length) meta += "  |  " + gs.join("، ");
        if (q.tg && q.tg.length) meta += "  |  #" + q.tg.join(" #");
        meta += "  |  " + fmtDate(q.ts);
        put(meta, "500 " + (fsz - 10) + "px " + QFONT, "#946a14", fsz - 10, cmp ? 18 : 40);
      });
      if (!cmp) y += 20;
    });
    var tocN = (!none && secs.length) ? Math.ceil(secs.length / 34) : 0, all = [], cover = [];
    cover.push({ s: "اقتباساتي", f: "800 90px " + QFONT, c: "#0b3b2c", y: 640, ctr: 1 });
    cover.push({ s: list.length + " اقتباس — " + fmtDate(Date.now()), f: "500 38px " + QFONT, c: "#946a14", y: 740, ctr: 1 });
    all.push(cover);
    for (ci = 0; ci < tocN; ci++) {
      var tp = [{ s: "الفهرس", f: "800 56px " + QFONT, c: "#0b3b2c", y: M + 80 }];
      secs.slice(ci * 34, ci * 34 + 34).forEach(function (s, j) { tp.push({ s: s.t, f: "600 32px " + QFONT, c: "#1d2b24", y: M + 180 + j * 1.0 * 1.9 * 32 }); tp.push({ s: String(s.pg + 1 + tocN), f: "600 32px " + QFONT, c: "#946a14", y: M + 180 + j * 1.9 * 32, left: 1 }); });
      all.push(tp);
    }
    pages.forEach(function (p) { all.push(p); });
    var jpgs = [];
    all.forEach(function (pg, idx) {
      c.fillStyle = "#fffdf8"; c.fillRect(0, 0, W, H); c.direction = "rtl";
      pg.forEach(function (it) {
        c.font = it.f; c.fillStyle = it.c;
        if (it.ctr) { c.textAlign = "center"; c.fillText(it.s, W / 2, it.y); }
        else if (it.left) { c.textAlign = "left"; c.fillText(it.s, M, it.y); }
        else { c.textAlign = "right"; c.fillText(it.s, W - M, it.y); }
      });
      if (idx > 0) { c.font = "500 26px " + QFONT; c.fillStyle = "#888"; c.textAlign = "center"; c.fillText(String(idx + 1), W / 2, H - 50); }
      var u = cv.toDataURL("image/jpeg", 0.82).split(",")[1], bin = atob(u), arr = new Uint8Array(bin.length), k;
      for (k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
      jpgs.push(arr);
    });
    saveOut("quotes-" + Date.now() + ".pdf", u8b64(pdfBuild(jpgs)), "application/pdf", "اقتباساتي");
    return all.length;
  }
  function qPdfDlg(list) {
    var d = dlgBox("🧾 تصدير الاقتباسات PDF"), bx = d.bx, o = { by: "book", st: "read" };
    bx.appendChild(el("div", "v2n", list.length + " اقتباس سيُصدَّر (حسب الفلتر الحالي)"));
    bx.appendChild(el("div", "v2lbl", "التنظيم"));
    var a = [o.by]; chipSet(bx, [["book", "حسب الكتاب"], ["grp", "حسب المجموعة"], ["none", "بدون تقسيم"]], false, a, function () { o.by = a[0]; });
    bx.appendChild(el("div", "v2lbl", "الشكل"));
    var b = [o.st]; chipSet(bx, [["read", "مرتّب للقراءة"], ["cmp", "مضغوط للطباعة"]], false, b, function () { o.st = b[0]; });
    var go1 = el("button", "elbtn", "إنشاء الملف"), cl = el("button", "elbtn alt", "إلغاء"); go1.style.cssText = cl.style.cssText = "width:100%;margin-top:10px";
    go1.onclick = function () { o.by = a[0]; o.st = b[0]; go1.textContent = "جارٍ الإنشاء…"; setTimeout(function () { try { var n = qPdf(list, o); toast("تم إنشاء ملف (" + n + " صفحة)"); d.ov.remove(); } catch (e) { toast("تعذّر إنشاء الملف"); go1.textContent = "إنشاء الملف"; } }, 60); };
    cl.onclick = function () { d.ov.remove(); };
    bx.appendChild(go1); bx.appendChild(cl);
  }

  // ----- المجموعات -----
  function qGroupsDlg(after) {
    var d = dlgBox("📁 مجموعات الاقتباسات"), bx = d.bx, box = el("div");
    function paint() {
      box.textContent = "";
      var qs = elQuotesAll();
      qGroups().forEach(function (g) {
        var n = qs.filter(function (q) { return (q.g || []).indexOf(g.id) >= 0; }).length;
        var r = el("div", "v2row"), t = el("div", "v2rt"); t.appendChild(el("b", null, g.n + " (" + n + ")")); if (g.d) t.appendChild(el("div", "v2n", g.d));
        var e = el("button", "chip", "✏️"), x = el("button", "chip", "🗑");
        e.onclick = function () { var nn = prompt("اسم المجموعة", g.n); if (!nn) return; var dd = prompt("وصف مختصر (اختياري)", g.d || "") || ""; var a = qGroups(); a.forEach(function (z) { if (z.id === g.id) { z.n = nn.slice(0, 30); z.d = dd.slice(0, 80); } }); elJS("elGrp", a); paint(); };
        x.onclick = function () { if (!confirm("حذف المجموعة؟ تبقى الاقتباسات نفسها.")) return; elJS("elGrp", qGroups().filter(function (z) { return z.id !== g.id; })); var qq = elQuotesAll(); qq.forEach(function (q) { q.g = (q.g || []).filter(function (z) { return z !== g.id; }); }); elJS("elQuotes", qq); paint(); };
        r.appendChild(t); r.appendChild(e); r.appendChild(x); box.appendChild(r);
      });
    }
    paint(); bx.appendChild(box);
    var add = el("button", "elbtn", "＋ مجموعة جديدة"), cl = el("button", "elbtn alt", "تم"); add.style.cssText = cl.style.cssText = "width:100%;margin-top:10px";
    add.onclick = function () { var nn = prompt("اسم المجموعة"); if (!nn) return; var dd = prompt("وصف مختصر (اختياري)") || ""; var a = qGroups(); a.push({ id: "g" + uid(), n: nn.slice(0, 30), d: dd.slice(0, 80) }); elJS("elGrp", a); paint(); };
    cl.onclick = function () { d.ov.remove(); after && after(); };
    bx.appendChild(add); bx.appendChild(cl);
  }
  function qEdit(q, after) {
    var d = dlgBox("✏️ تعديل الاقتباس"), bx = d.bx;
    var ta = el("textarea", "elqta"); ta.rows = 6; ta.value = q.x;
    var nt = el("input", "search"); nt.placeholder = "ملاحظتك (اختياري)"; nt.value = q.n || ""; nt.style.margin = "8px 0";
    bx.appendChild(ta); bx.appendChild(nt); var gf = qForm(bx, q);
    var sv = el("button", "elbtn", "حفظ"), cl = el("button", "elbtn alt", "إلغاء"); sv.style.cssText = cl.style.cssText = "width:100%;margin-top:10px";
    sv.onclick = function () {
      var x = ta.value.trim(); if (!x) return toast("النص فارغ");
      var r = gf(), all = elQuotesAll();
      all.forEach(function (z) { if (z.ts === q.ts && z.id === q.id) { z.x = x.slice(0, 2000); z.n = nt.value.trim().slice(0, 300); z.g = r.g; z.tg = r.tg; } });
      elJS("elQuotes", all); d.ov.remove(); after && after();
    };
    cl.onclick = function () { d.ov.remove(); };
    bx.appendChild(sv); bx.appendChild(cl);
  }
  function qReview(list) {
    if (!list.length) return toast("لا اقتباسات للمراجعة");
    var d = dlgBox("🔁 مراجعة الاقتباسات"), bx = d.bx, i = 0, card = el("div", "v2rev"), cnt = el("div", "v2n");
    list = list.slice().sort(function () { return Math.random() - 0.5; });
    function paint() { var q = list[i]; card.textContent = ""; card.appendChild(el("div", "elqx", "«" + q.x + "»")); card.appendChild(el("div", "elqs", "— " + q.t + (q.p ? "، ص " + q.p : ""))); cnt.textContent = (i + 1) + " / " + list.length; }
    bx.appendChild(card); bx.appendChild(cnt);
    var nx = el("button", "elbtn", "التالي ›"), pv = el("button", "elbtn alt", "‹ السابق"), cl = el("button", "elbtn alt", "إغلاق");
    nx.style.cssText = pv.style.cssText = cl.style.cssText = "width:100%;margin-top:8px";
    nx.onclick = function () { i = (i + 1) % list.length; paint(); }; pv.onclick = function () { i = (i - 1 + list.length) % list.length; paint(); }; cl.onclick = function () { d.ov.remove(); };
    bx.appendChild(nx); bx.appendChild(pv); bx.appendChild(cl); paint();
  }
  var qFil = { g: "", tg: [] };
  function renderElQuotes() {
    titleEl.textContent = "اقتباساتي";
    viewEl.innerHTML = "";
    viewEl.appendChild(elHero("ما حفظته من الكتب"));
    var a0 = elQuotesAll();
    if (!a0.length) { viewEl.appendChild(el("div", "empty", "لا توجد اقتباسات. أثناء القراءة اضغط زر ✂ لحفظ اقتباس من الصفحة.")); return; }
    var bar = el("div", "elbar"), bg = el("button", "chip elchip", "📁 المجموعات"), bp = el("button", "chip elchip", "🧾 تصدير PDF"), br = el("button", "chip elchip", "🔁 مراجعة");
    bar.appendChild(bg); bar.appendChild(bp); bar.appendChild(br); viewEl.appendChild(bar);
    var inp = el("input", "search"); inp.type = "search"; inp.placeholder = "ابحث في اقتباساتك…"; viewEl.appendChild(inp);
    var fb = el("div"); viewEl.appendChild(fb);
    var box = el("div", "elqlist"); viewEl.appendChild(box);
    function filtered() {
      var f = elNorm(inp.value);
      return elQuotesAll().filter(function (q) {
        if (qFil.g && (q.g || []).indexOf(qFil.g) < 0) return false;
        for (var i = 0; i < qFil.tg.length; i++) { var ok = false; (q.tg || []).forEach(function (t) { if (tagKey(t) === qFil.tg[i]) ok = true; }); if (!ok) return false; }
        if (f && elNorm(q.x + " " + q.t + " " + (q.n || "") + " " + (q.tg || []).join(" ")).indexOf(f) < 0) return false;
        return true;
      });
    }
    function paintF() {
      fb.textContent = "";
      var gr = el("div", "v2chips"), all = el("button", "chip" + (qFil.g ? "" : " on"), "كل المجموعات"); all.onclick = function () { qFil.g = ""; paintF(); paint(); }; gr.appendChild(all);
      qGroups().forEach(function (g) { var c = el("button", "chip" + (qFil.g === g.id ? " on" : ""), g.n); c.onclick = function () { qFil.g = qFil.g === g.id ? "" : g.id; paintF(); paint(); }; gr.appendChild(c); });
      fb.appendChild(gr);
      var m = allTags(), ks = Object.keys(m);
      if (ks.length) {
        var tr = el("div", "v2chips");
        ks.slice(0, 40).forEach(function (k) { var on = qFil.tg.indexOf(k) >= 0, c = el("button", "chip" + (on ? " on" : ""), "#" + m[k]); c.onclick = function () { var i = qFil.tg.indexOf(k); if (i >= 0) qFil.tg.splice(i, 1); else qFil.tg.push(k); paintF(); paint(); }; tr.appendChild(c); });
        fb.appendChild(tr);
      }
    }
    function paint() {
      box.innerHTML = ""; var cur = filtered(), gm = {}; qGroups().forEach(function (g) { gm[g.id] = g.n; });
      cur.forEach(function (q) {
        var c = el("div", "elqc");
        c.appendChild(el("div", "elqx", "«" + q.x + "»"));
        if (q.n) c.appendChild(el("div", "elqn", "📝 " + q.n));
        c.appendChild(el("div", "elqs", "— " + q.t + (q.p ? "، ص " + q.p : "")));
        var tg = (q.g || []).map(function (g) { return gm[g]; }).filter(Boolean).map(function (n) { return "📁 " + n; }).concat((q.tg || []).map(function (t) { return "#" + t; }));
        if (tg.length) c.appendChild(el("div", "v2tg", tg.join("  ")));
        var r = el("div", "elrb"), full = "«" + q.x + "»\n— " + q.t + (q.p ? "، ص " + q.p : "");
        var b1 = el("button", "chip", "نسخ"); b1.onclick = function () { copyText(full); };
        var b2 = el("button", "chip", "مشاركة"); b2.onclick = function () { elShareText(full); };
        var b4 = el("button", "chip", "🖼"); b4.onclick = function () { qCard(q); };
        var b5 = el("button", "chip", "✏️"); b5.onclick = function () { qEdit(q, function () { paintF(); paint(); }); };
        var b3 = el("button", "chip", "🗑"); b3.onclick = function () { if (confirm("حذف الاقتباس؟")) { elJS("elQuotes", elQuotesAll().filter(function (z) { return !(z.ts === q.ts && z.id === q.id); })); paintF(); paint(); } };
        [b1, b2, b4, b5, b3].forEach(function (b) { r.appendChild(b); }); c.appendChild(r); box.appendChild(c);
      });
      if (!cur.length) box.appendChild(el("div", "empty", "لا نتائج."));
      box.insertBefore(el("div", "v2n", cur.length + " اقتباس"), box.firstChild);
    }
    bg.onclick = function () { qGroupsDlg(function () { paintF(); paint(); }); };
    bp.onclick = function () { qPdfDlg(filtered()); };
    br.onclick = function () { qReview(filtered()); };
    inp.oninput = paint; paintF(); paint();
  }

  // ----- الملاحظات -----
  function noteDlg(ctx, after, edit) {
    var d = dlgBox(edit ? "✏️ تعديل الملاحظة" : "📝 ملاحظة على الصفحة " + (ctx.p || "")), bx = d.bx, ty = [edit ? edit.ty : "idea"];
    chipSet(bx, NOTE_TY.map(function (t) { return [t[0], t[1] + " " + t[2]]; }), false, ty);
    var ex = el("textarea", "elqta"); ex.rows = 3; ex.placeholder = "مقتطف قصير من النص كمرجع (اختياري)"; ex.value = edit ? edit.x || "" : "";
    var nt = el("textarea", "elqta"); nt.rows = 4; nt.placeholder = "اكتب ملاحظتك…"; nt.value = edit ? edit.n : ""; nt.style.marginTop = "8px";
    bx.appendChild(ex); bx.appendChild(nt);
    var gt = tagInput(bx, edit && edit.tg);
    if (!edit && ctx.getText) ctx.getText().then(function (t) { if (t && !ex.value) ex.value = t.slice(0, 200); }, function () {});
    var sv = el("button", "elbtn", "حفظ"), cl = el("button", "elbtn alt", "إلغاء"); sv.style.cssText = cl.style.cssText = "width:100%;margin-top:10px";
    sv.onclick = function () {
      var n = nt.value.trim(); if (!n) return toast("اكتب الملاحظة");
      var all = elNotesAll();
      if (edit) all.forEach(function (z) { if (z.id === edit.id) { z.ty = ty[0]; z.x = ex.value.trim().slice(0, 400); z.n = n.slice(0, 2000); z.tg = gt(); } });
      else all.unshift({ id: uid(), k: ctx.k, t: ctx.t, p: ctx.p, x: ex.value.trim().slice(0, 400), n: n.slice(0, 2000), ty: ty[0], tg: gt(), ts: Date.now() });
      elJS("elNotes", all.slice(0, 1000)); toast("تم حفظ الملاحظة ✓"); d.ov.remove(); after && after();
    };
    cl.onclick = function () { d.ov.remove(); };
    bx.appendChild(sv); bx.appendChild(cl);
  }
  var nFil = { ty: "", k: "" };
  function renderElNotes(v) {
    titleEl.textContent = "ملاحظاتي";
    viewEl.innerHTML = "";
    viewEl.appendChild(elHero("ملاحظاتك الخاصة — محفوظة على جهازك فقط"));
    if (v && v.k !== undefined) nFil.k = v.k || "";
    var all = elNotesAll();
    if (!all.length) { viewEl.appendChild(el("div", "empty", "لا توجد ملاحظات. أثناء القراءة اضغط زر 📝 لإضافة ملاحظة مرتبطة بالصفحة.")); return; }
    var inp = el("input", "search"); inp.type = "search"; inp.placeholder = "ابحث في ملاحظاتك…"; viewEl.appendChild(inp);
    var tys = el("div", "v2chips"); viewEl.appendChild(tys);
    var bkf = el("div"); viewEl.appendChild(bkf);
    var box = el("div", "elqlist"); viewEl.appendChild(box);
    function paint() {
      var f = elNorm(inp.value), cur = elNotesAll().filter(function (n) {
        if (nFil.ty && n.ty !== nFil.ty) return false; if (nFil.k && n.k !== nFil.k) return false;
        return !f || elNorm(n.n + " " + (n.x || "") + " " + n.t + " " + (n.tg || []).join(" ")).indexOf(f) >= 0;
      });
      tys.textContent = "";
      var a = el("button", "chip" + (nFil.ty ? "" : " on"), "الكل"); a.onclick = function () { nFil.ty = ""; paint(); }; tys.appendChild(a);
      NOTE_TY.forEach(function (t) { var c = el("button", "chip" + (nFil.ty === t[0] ? " on" : ""), t[1] + " " + t[2]); c.onclick = function () { nFil.ty = nFil.ty === t[0] ? "" : t[0]; paint(); }; tys.appendChild(c); });
      bkf.textContent = ""; if (nFil.k) { var cb = el("button", "chip on", "✖ كتاب محدّد: " + (cur[0] ? cur[0].t : "")); cb.onclick = function () { nFil.k = ""; paint(); }; bkf.appendChild(cb); }
      box.innerHTML = ""; box.appendChild(el("div", "v2n", cur.length + " ملاحظة"));
      cur.forEach(function (n) {
        var tt = noteTy(n.ty), c = el("div", "elqc");
        c.appendChild(el("div", "elqs", tt[1] + " " + tt[2] + " • " + n.t + (n.p ? "، ص " + n.p : "") + " • " + fmtDate(n.ts)));
        if (n.x) c.appendChild(el("div", "elqx v2ex", "«" + n.x + "»"));
        c.appendChild(el("div", "elqn", n.n));
        if ((n.tg || []).length) c.appendChild(el("div", "v2tg", "#" + n.tg.join(" #")));
        var r = el("div", "elrb"), full = tt[2] + " — " + n.t + (n.p ? "، ص " + n.p : "") + "\n" + (n.x ? "«" + n.x + "»\n" : "") + n.n;
        var b1 = el("button", "chip", "نسخ"); b1.onclick = function () { copyText(full); };
        var b2 = el("button", "chip", "مشاركة"); b2.onclick = function () { elShareText(full); };
        var b3 = el("button", "chip", "✏️"); b3.onclick = function () { noteDlg({}, paint, n); };
        var b4 = el("button", "chip", "📚 الكتاب"); b4.onclick = function () { if (n.k.indexOf("sc:") === 0) return scOpenKey(n.k, n.p); if (elDls()[n.k]) elOpen(n.k); else toast("الكتاب غير منزّل — نزّله من سجل التنزيلات"); };
        var b5 = el("button", "chip", "🗑"); b5.onclick = function () { if (confirm("حذف الملاحظة؟")) { elJS("elNotes", elNotesAll().filter(function (z) { return z.id !== n.id; })); paint(); } };
        [b1, b2, b3, b4, b5].forEach(function (b) { r.appendChild(b); }); c.appendChild(r); box.appendChild(c);
      });
      if (!cur.length) box.appendChild(el("div", "empty", "لا نتائج."));
    }
    inp.oninput = paint; paint();
  }
  // وقت القراءة
  setInterval(function () {
    try {
      var t = stack[stack.length - 1]; if (!t || (t.type !== "elibPdf" && t.type !== "vol") || document.hidden) return;
      var m = elJ("elTm", {}), d = elDay(); m[d] = (m[d] || 0) + 10; elJS("elTm", m);
    } catch (e) {}
  }, 10000);

  // ----- إحصائيات إضافية -----
  function fmtMin(s) { return s < 3600 ? Math.round(s / 60) + " د" : (s / 3600).toFixed(1) + " س"; }
  function elDone(p) { return p && p.n > 0 && p.page / p.n >= 0.97; }
  function elStatsExtra(parent) {
    var tm = elJ("elTm", {}), tt = 0, k, pr = elProgAll(), fin = 0;
    for (k in tm) tt += tm[k];
    for (k in pr) if (elDone(pr[k])) fin++;
    var g = el("div", "elstg");
    [["⏱", fmtMin(tm[elDay()] || 0), "وقت اليوم"], ["⏳", fmtMin(tt), "إجمالي الوقت"], ["✅", fin, "كتب مكتملة"]].forEach(function (x) {
      var b = el("div", "elstb"); b.appendChild(el("div", "elsti", x[0])); b.appendChild(el("div", "elstn", String(x[1]))); b.appendChild(el("div", "elstl", x[2])); g.appendChild(b);
    });
    parent.appendChild(g);
  }

  // ----- إدارة التنزيلات -----
  function renderElDl() {
    titleEl.textContent = "تنزيلاتي";
    viewEl.innerHTML = "";
    viewEl.appendChild(elHero("كتبك المنزّلة على جهازك"));
    var d = elDls(), ids = Object.keys(d).sort(function (a, b) { return d[b].ts - d[a].ts; }), tot = 0;
    ids.forEach(function (i) { tot += d[i].sz || 0; });
    var sm = el("div", "elqc"); sm.appendChild(el("div", "elqx", ids.length + " كتاب • المساحة المستهلكة: " + elFmt(tot)));
    var sb = el("div", "dlbar elpbig"), sf = el("i"); sb.appendChild(sf); sm.appendChild(sb);
    var sn = el("div", "v2n", ""); sm.appendChild(sn); viewEl.appendChild(sm);
    try {
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (e) {
        if (!e || !e.quota) return;
        var pc = Math.min(100, Math.round((e.usage || 0) / e.quota * 100)); sf.style.width = pc + "%";
        sn.textContent = "مساحة التطبيق: " + elFmt(e.usage || 0) + " من " + elFmt(e.quota) + " (" + pc + "%)";
        if (pc >= 85) { sm.appendChild(el("div", "elwarnbar", "⚠️ المساحة تقترب من الامتلاء — احذف كتباً قديمة أو مكتملة.")); }
      }, function () {});
    } catch (e) {}
    var bar = el("div", "elbar"), bb = el("button", "chip elchip", "💾 نسخ احتياطي"), br = el("button", "chip elchip", "♻️ استرجاع");
    bb.onclick = elBackup; br.onclick = function () { elRestore(); };
    bar.appendChild(bb); bar.appendChild(br); viewEl.appendChild(bar);
    function delMany(list, label) {
      if (!list.length) return toast("لا توجد كتب مطابقة");
      var sz = 0; list.forEach(function (i) { sz += d[i].sz || 0; });
      if (!confirm("حذف " + list.length + " كتاب (" + elFmt(sz) + ") " + label + "؟ يبقى سجلها وملاحظاتها واقتباساتها.")) return;
      var left = list.slice(); (function nx() { if (!left.length) return renderElDl(); elRemove(left.shift(), nx); })();
    }
    var pr = elProgAll();
    var oldL = ids.filter(function (i) { return Date.now() - ((pr[i] && pr[i].ts) || d[i].ts) > 30 * 864e5; });
    var doneL = ids.filter(function (i) { return elDone(pr[i]); });
    var sc = el("div", "v2chips"), c1 = el("button", "chip", "🧹 غير مفتوحة منذ 30 يوم (" + oldL.length + ")"), c2 = el("button", "chip", "✅ المكتملة قراءتها (" + doneL.length + ")"), c3 = el("button", "chip", "🗑 حذف الكل");
    c1.onclick = function () { delMany(oldL, "لم تُفتح منذ 30 يوماً"); }; c2.onclick = function () { delMany(doneL, "اكتملت قراءتها"); }; c3.onclick = function () { delMany(ids, "كلها"); };
    sc.appendChild(c1); sc.appendChild(c2); sc.appendChild(c3); viewEl.appendChild(sc);
    if (!ids.length) viewEl.appendChild(el("div", "empty", "لا توجد كتب منزّلة حالياً."));
    var list = el("div", "list");
    ids.forEach(function (id) {
      var x = d[id], r = el("div", "row book elrow"), k = el("div", "bk");
      k.appendChild(el("div", "bt", x.t)); if (x.au) k.appendChild(el("div", "ba", x.au));
      var p = pr[id], pc = p && p.n ? Math.min(100, Math.round(p.page / p.n * 100)) : 0;
      k.appendChild(el("div", "bp", elFmt(x.sz || 0) + (pc ? " • قرأت " + pc + "%" : " • لم تُفتح")));
      var cv = elCover(x.c); cv.className = "bcov";
      var bo = el("button", "chip", "فتح"); bo.onclick = function () { elOpen(id); };
      var bx = el("button", "chip", "🗑"); bx.onclick = function () { if (confirm("حذف الملف من جهازك؟ يبقى «" + x.t + "» في سجلك بملاحظاته واقتباساته.")) elRemove(id, renderElDl); };
      var bs = el("div", "elrb"); bs.appendChild(bo); bs.appendChild(bx);
      r.appendChild(cv); r.appendChild(k); r.appendChild(bs); list.appendChild(r);
    });
    viewEl.appendChild(list);
    var lg = elJ("elLog", {}), lids = Object.keys(lg).filter(function (i) { return !d[i]; }).sort(function (a, b) { return lg[b].ts - lg[a].ts; });
    if (lids.length) {
      viewEl.appendChild(el("div", "elsht", "🗂 سجل الكتب (محذوفة الملف، باقية البيانات)"));
      var notes = elNotesAll(), qs = elQuotesAll();
      lids.forEach(function (id) {
        var x = lg[id], r = el("div", "row book elrow"), k = el("div", "bk"), p = pr[id], pc = p && p.n ? Math.min(100, Math.round(p.page / p.n * 100)) : 0;
        var nn = notes.filter(function (z) { return z.k === id; }).length, nq = qs.filter(function (z) { return z.id === id; }).length;
        k.appendChild(el("div", "bt", x.t)); if (x.au) k.appendChild(el("div", "ba", x.au));
        k.appendChild(el("div", "bp", "تقدّم " + pc + "% • " + nn + " ملاحظة • " + nq + " اقتباس"));
        var cv = elCover(x.c); cv.className = "bcov";
        var b1 = el("button", "chip", "⬇ إعادة التحميل"); b1.onclick = function () { go({ type: "elibBook", book: { id: x.base, t: x.t.replace(/ — .*$/, ""), au: x.au, c: x.c, pg: x.pg } }); };
        var b2 = el("button", "chip", "✖"); b2.onclick = function () { var z = elJ("elLog", {}); delete z[id]; elJS("elLog", z); renderElDl(); };
        var bs = el("div", "elrb"); bs.appendChild(b1); bs.appendChild(b2);
        r.appendChild(cv); r.appendChild(k); r.appendChild(bs); viewEl.appendChild(r);
      });
    }
  }

  // ----- تخصيص الرئيسية -----
  var HSEC = [["ask", "🕌 اسأل مكتبتي"], ["resume", "📖 تابع القراءة"], ["prayer", "🕋 مواقيت الصلاة"], ["ibadat", "🕌 عباداتي اليوم"], ["daily", "✨ من أدعيتنا اليوم"], ["hadith", "🌿 حديث اليوم"], ["mine", "✍️ أذكاري"], ["stats", "📊 إنجازك اليوم"], ["quotes", "💬 آخر اقتباساتي"], ["notes", "📝 آخر ملاحظاتي"], ["dls", "📥 كتبي المنزّلة"], ["cats", "📂 الأقسام"], ["tools", "🧰 الأدوات"]];
  function homeCfg() {
    var c = elJ("homeCfg", null) || {}, ord = (c.order || []).filter(function (k) { return HSEC.some(function (s) { return s[0] === k; }); });
    if (ord.indexOf("ask") < 0) ord.unshift("ask"); // قسم جديد: يظهر أولاً حتى لمن رتّب رئيسيته
    HSEC.forEach(function (s) { if (ord.indexOf(s[0]) < 0) ord.push(s[0]); });
    return { order: ord, hide: c.hide || {}, mode: c.mode || "cards", catOrd: c.catOrd || [], toolOrd: c.toolOrd || [] };
  }
  function homeMini(title, rows, to) {
    var w = el("button", "hmini"); w.appendChild(el("div", "hmt", title));
    rows.forEach(function (r) { w.appendChild(el("div", "hmr", r)); });
    w.onclick = to; return w;
  }
  function homeStats() {
    var st = elJ("elStat", {}), goal = elJ("elGoal", 10), today = st[elDay()] || 0, tot = 0, k; for (k in st) tot += st[k];
    var ia = ibActive(elDay()), idn = ia.filter(function (it) { return ibDone(elDay(), it); }).length;
    if (!tot && !ia.length) return null;
    var rows = []; if (ia.length) rows.push("🕌 العبادات: " + idn + " / " + ia.length + " اليوم • 🔥 " + ibStreak() + " يوم متتالي");
    if (tot) rows.push("📖 القراءة: " + today + " / " + goal + " صفحة • 🔥 " + elStreak(st) + " يوم");
    var w = homeMini("📊 إنجازك اليوم", rows, function () { go({ type: ia.length ? "ibadat" : "elibStats" }); });
    var b = el("div", "dlbar elpbig"), f = el("i"); f.style.width = Math.min(100, Math.round(today / goal * 100)) + "%"; b.appendChild(f); w.appendChild(b); return w;
  }
  function homeQuotes() {
    var a = elQuotesAll().slice(0, 2); if (!a.length) return null;
    return homeMini("💬 آخر اقتباساتي", a.map(function (q) { return "«" + q.x.slice(0, 110) + (q.x.length > 110 ? "…" : "") + "» — " + q.t; }), function () { go({ type: "elibQuotes" }); });
  }
  function homeNotes() {
    var a = elNotesAll().slice(0, 2); if (!a.length) return null;
    return homeMini("📝 آخر ملاحظاتي", a.map(function (n) { return noteTy(n.ty)[1] + " " + n.n.slice(0, 100) + (n.n.length > 100 ? "…" : "") + " — " + n.t; }), function () { go({ type: "elibNotes" }); });
  }
  function homeDls() {
    var d = elDls(), ids = Object.keys(d).sort(function (a, b) { return d[b].ts - d[a].ts; }).slice(0, 10); if (!ids.length) return null;
    var w = el("div", "hmini"); w.appendChild(el("div", "hmt", "📥 كتبي المنزّلة"));
    var sc = el("div", "elshsc");
    ids.forEach(function (id) { var c = el("button", "elsc"), cw = el("div", "elscw"); cw.appendChild(elCover(d[id].c)); c.appendChild(cw); c.appendChild(el("div", "elsct", d[id].t)); c.onclick = function () { elOpen(id); }; sc.appendChild(c); });
    w.appendChild(sc); return w;
  }

  // سحب أقسام وبطاقات الرئيسية بالضغط المطوّل
  function applyOrd(c, ord) {
    if (!ord || !ord.length) return;
    var kids = [].slice.call(c.children);
    kids.sort(function (a, b) { var i = ord.indexOf(a.getAttribute("data-i")), j = ord.indexOf(b.getAttribute("data-i")); return (i < 0 ? 999 : i) - (j < 0 ? 999 : j); });
    kids.forEach(function (k) { c.appendChild(k); });
  }
  function homeDrag(box, cfg) {
    var secs = function () { return [].slice.call(box.querySelectorAll(":scope > .hsec")); };
    if (secs().length < 2 && !box.querySelector(".hcard,.htile")) return;
    var hint = el("div", "hhint", "💡 اضغط مطوّلاً على أي قسم أو بطاقة ثم اسحبها لمكانٍ آخر"); box.appendChild(hint);
    var tm = null, act = null, item = false, cont = null, sx = 0, sy = 0, gx = 0, gy = 0, lastX = 0, lastY = 0, raf = 0, swallow = false;
    function clear() { if (tm) { clearTimeout(tm); tm = null; } }
    function layoutPos(w) { var t = w.style.transform; w.style.transform = "none"; var r = w.getBoundingClientRect(); w.style.transform = t; return r; }
    function place() { if (!act) return; var r = layoutPos(act); act.style.transform = "translate(" + (item ? lastX - gx - r.left : 0) + "px," + (lastY - gy - r.top) + "px)"; }
    function reorder() {
      if (item) {
        act.style.pointerEvents = "none";
        var o = document.elementFromPoint(lastX, lastY); act.style.pointerEvents = "";
        var t = o && o.closest ? o.closest(".hcard,.htile") : null;
        if (t && t !== act && t.parentNode === cont) {
          var before = !!(act.compareDocumentPosition(t) & 4); // t بعد act
          if (before) cont.insertBefore(act, t.nextSibling); else cont.insertBefore(act, t);
        }
        return;
      }
      var list = secs().filter(function (x) { return x !== act; });
      for (var i = 0; i < list.length; i++) {
        var r = list[i].getBoundingClientRect();
        if (lastY < r.top + r.height / 2) { if (act.nextSibling !== list[i]) box.insertBefore(act, list[i]); return; }
      }
      var ls = list[list.length - 1]; if (ls && ls.nextSibling !== act) box.insertBefore(act, hint);
    }
    function loop() {
      if (!act) return;
      if (lastY < 90) window.scrollBy(0, -12); else if (lastY > window.innerHeight - 120) window.scrollBy(0, 12);
      reorder(); place(); raf = requestAnimationFrame(loop);
    }
    function finish() {
      clear(); if (!act) return;
      cancelAnimationFrame(raf); var a = act; act = null;
      a.style.transform = ""; a.classList.remove("hdrag"); box.classList.remove("hdragging");
      if (item) {
        var ids = [].map.call(cont.children, function (x) { return x.getAttribute("data-i"); });
        if (cont.classList.contains("hlist")) cfg.catOrd = ids; else cfg.toolOrd = ids;
        elJS("homeCfg", cfg);
      } else {
        var vis = secs().map(function (x) { return x.getAttribute("data-k"); }), i = 0;
        cfg.order = cfg.order.map(function (k) { return vis.indexOf(k) >= 0 ? vis[i++] : k; });
        elJS("homeCfg", cfg);
      }
      swallow = true; setTimeout(function () { swallow = false; }, 350);
    }
    box.addEventListener("click", function (e) { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
    box.addEventListener("touchmove", function (e) { if (act) e.preventDefault(); }, { passive: false });
    box.addEventListener("contextmenu", function (e) { if (act || tm) e.preventDefault(); });
    box.addEventListener("pointerdown", function (e) {
      if (act || (e.pointerType === "mouse" && e.button !== 0)) return;
      var it = e.target.closest ? e.target.closest(".hcard,.htile") : null;
      if (it && !(it.parentNode && (it.parentNode.classList.contains("hlist") || it.parentNode.classList.contains("hgrid")))) it = null;
      var w = it || (e.target.closest ? e.target.closest(".hsec") : null); if (!w) return;
      if (!it && w.parentNode !== box) return;
      sx = e.clientX; sy = e.clientY; clear(); var pid = e.pointerId;
      tm = setTimeout(function () {
        try { box.setPointerCapture(pid); } catch (x) {}
        tm = null; act = w; item = !!it; cont = it ? it.parentNode : null; lastX = sx; lastY = sy;
        var r = w.getBoundingClientRect(); gx = sx - r.left; gy = sy - r.top;
        w.classList.add("hdrag"); box.classList.add("hdragging");
        try { navigator.vibrate && navigator.vibrate(18); } catch (x) {}
        loop();
      }, 420);
    });
    box.addEventListener("pointermove", function (e) {
      if (act) { lastX = e.clientX; lastY = e.clientY; e.preventDefault(); return; }
      if (tm && (Math.abs(e.clientX - sx) > 9 || Math.abs(e.clientY - sy) > 9)) clear();
    });
    ["pointerup", "pointercancel"].forEach(function (n) { box.addEventListener(n, finish); });
    box.addEventListener("pointerleave", function () { if (!act) clear(); });
  }

  // ===== سجل عباداتي =====
  var IB_SUG = [["دعاء الصباح", "check", 1], ["دعاء العهد", "check", 1], ["صفحة من القرآن", "check", 1], ["زيارة عاشوراء", "check", 1], ["زيارة الجامعة", "check", 1], ["التسبيح", "count", 100], ["الاستغفار", "count", 100], ["صلاة الليل", "check", 1], ["قراءة صفحات من كتاب", "pages", 10]];
  function ibList() { return elJ("ibList", []); }
  function ibLog() { return elJ("ibLog", {}); }
  function ibGoal(it) { return it.tp === "check" ? 1 : Math.max(1, it.g || 1); }
  function ibCur(day, it) { if (it.tp === "pages") return elJ("elStat", {})[day] || 0; var l = ibLog()[day]; return (l && l[it.id]) || 0; }
  function ibDone(day, it) { return ibCur(day, it) >= ibGoal(it); }
  function ibSet(day, id, v) { var L = ibLog(); if (!L[day]) L[day] = {}; if (v > 0) L[day][id] = v; else delete L[day][id]; elJS("ibLog", L); }
  function ibActive(day) { return ibList().filter(function (it) { return !it.ts || elDay(new Date(it.ts)) <= day; }); }
  function ibFrac(day) { var a = ibActive(day); if (!a.length) return -1; var n = 0; a.forEach(function (it) { if (ibDone(day, it)) n++; }); return n / a.length; }
  function ibStreak() {
    var d = new Date(), n = 0;
    if (ibFrac(elDay(d)) < 1) d.setDate(d.getDate() - 1);
    for (var i = 0; i < 1000; i++) { if (ibFrac(elDay(d)) === 1) { n++; d.setDate(d.getDate() - 1); } else break; }
    return n;
  }
  function ibToggle(day, it, delta) {
    var g = ibGoal(it), c = ibCur(day, it);
    if (it.tp === "pages") return;
    if (it.tp === "check") ibSet(day, it.id, c >= 1 ? 0 : 1);
    else ibSet(day, it.id, Math.max(0, c + delta));
    try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
  }
  function ibRow(day, it, after) {
    var r = el("div", "ibr"), g = ibGoal(it), c = ibCur(day, it), dn = c >= g;
    var cb = el("button", "ibc" + (dn ? " on" : ""), dn ? "✓" : "");
    var tx = el("div", "ibt"); tx.appendChild(el("div", "ibn" + (dn ? " dn" : ""), it.n));
    if (it.tp !== "check") {
      tx.appendChild(el("div", "ibg", Math.min(c, 99999) + " / " + g + (it.tp === "pages" ? " صفحة (تلقائي من القراءة)" : "")));
      var pb = el("div", "dlbar"), f = el("i"); f.style.width = Math.min(100, Math.round(c / g * 100)) + "%"; pb.appendChild(f); tx.appendChild(pb);
    }
    r.appendChild(cb); r.appendChild(tx);
    if (it.tp === "count") {
      var m = el("button", "chip ibm", "−"), p = el("button", "chip ibm", "+"), p10 = g >= 50 ? el("button", "chip ibm", "+10") : null;
      m.onclick = function () { ibToggle(day, it, -1); after(); }; p.onclick = function () { ibToggle(day, it, 1); after(); };
      r.appendChild(m); r.appendChild(p); if (p10) { p10.onclick = function () { ibToggle(day, it, 10); after(); }; r.appendChild(p10); }
    }
    cb.onclick = function () {
      if (it.tp === "count") { ibSet(day, it.id, dn ? 0 : g); } else ibToggle(day, it, 1);
      after();
    };
    return r;
  }
  function ibEdit(it, after) {
    var d = dlgBox(it ? "✏️ تعديل العبادة" : "＋ عبادة جديدة"), bx = d.bx, tp = [it ? it.tp : "check"];
    var nm = el("input", "search"); nm.placeholder = "اسم العبادة (مثال: دعاء كميل)"; nm.value = it ? it.n : ""; nm.style.margin = "4px 0 8px"; bx.appendChild(nm);
    bx.appendChild(el("div", "v2lbl", "نوع المتابعة"));
    var gi = el("input", "search"); gi.type = "number"; gi.min = 1; gi.placeholder = "الهدف اليومي (عدد)"; gi.value = it && it.g ? it.g : ""; gi.style.margin = "8px 0";
    function sync() { gi.style.display = tp[0] === "check" ? "none" : ""; gi.placeholder = tp[0] === "pages" ? "عدد الصفحات المستهدفة يومياً" : "الهدف اليومي (مثال: 100)"; }
    chipSet(bx, [["check", "✓ تم / لم يتم"], ["count", "🔢 عدّاد بهدف"], ["pages", "📖 صفحات قراءة (تلقائي)"]], false, tp, sync);
    bx.appendChild(gi); sync();
    var sv = el("button", "elbtn", "حفظ"), cl = el("button", "elbtn alt", "إلغاء"); sv.style.cssText = cl.style.cssText = "width:100%;margin-top:10px";
    sv.onclick = function () {
      var n = nm.value.trim(); if (!n) return toast("اكتب اسم العبادة");
      var l = ibList(), g = tp[0] === "check" ? 1 : Math.max(1, parseInt(gi.value, 10) || (tp[0] === "pages" ? 10 : 100));
      if (it) l.forEach(function (z) { if (z.id === it.id) { z.n = n.slice(0, 40); z.tp = tp[0]; z.g = g; } });
      else { if (l.length >= 40) return toast("وصلت الحد الأقصى (40)"); l.push({ id: "i" + uid(), n: n.slice(0, 40), tp: tp[0], g: g, ts: Date.now() }); }
      elJS("ibList", l); d.ov.remove(); after();
    };
    cl.onclick = function () { d.ov.remove(); };
    bx.appendChild(sv); bx.appendChild(cl);
    if (it) { var dl = el("button", "elbtn danger", "🗑 حذف العبادة"); dl.style.cssText = "width:100%;margin-top:8px"; dl.onclick = function () { if (!confirm("حذف «" + it.n + "»؟ يبقى سجلك السابق في الأيام.")) return; elJS("ibList", ibList().filter(function (z) { return z.id !== it.id; })); d.ov.remove(); after(); }; bx.appendChild(dl); }
  }
  var ibSel = null, ibMon = null;
  function renderIbadat() {
    titleEl.textContent = "سجل عباداتي";
    viewEl.innerHTML = "";
    var today = elDay(), day = ibSel || today, list = ibList();
    viewEl.appendChild(el("div", "bigh", "سجل عباداتي")); viewEl.appendChild(el("div", "bigs", "دفترك الشخصي اليومي — محفوظ على جهازك فقط"));
    var act = ibActive(day), done = act.filter(function (it) { return ibDone(day, it); }).length;
    var sm = el("div", "elqc ibsum");
    sm.appendChild(el("div", "elqx", (day === today ? "عباداتي اليوم" : "عبادات يوم " + day) + ": " + done + " / " + act.length));
    var pb = el("div", "dlbar elpbig"), pf = el("i"); pf.style.width = (act.length ? Math.round(done / act.length * 100) : 0) + "%"; pb.appendChild(pf); sm.appendChild(pb);
    var st = ibStreak(); sm.appendChild(el("div", "v2n", "🔥 " + st + " يوم متتالي أكملت فيه كل عباداتك"));
    viewEl.appendChild(sm);
    if (day !== today) { var bt = el("button", "chip", "⟵ العودة لليوم"); bt.onclick = function () { ibSel = null; renderIbadat(); }; viewEl.appendChild(bt); }
    var box = el("div", "ibl"); viewEl.appendChild(box);
    function again() { renderIbadat(); }
    if (!list.length) box.appendChild(el("div", "empty", "ما أضفت عبادات بعد. اختر من الاقتراحات أو أضف عبادتك بنفسك."));
    list.forEach(function (it) {
      var w = el("div", "ibw"); w.appendChild(ibRow(day, it, again));
      var e = el("button", "chip ibe", "✏️"); e.onclick = function () { ibEdit(it, again); }; w.appendChild(e); box.appendChild(w);
    });
    var add = el("button", "elbtn", "＋ أضف عبادة"); add.style.cssText = "width:100%;margin:10px 0"; add.onclick = function () { ibEdit(null, again); }; viewEl.appendChild(add);
    var have = {}; list.forEach(function (it) { have[it.n] = 1; });
    var rest = IB_SUG.filter(function (s) { return !have[s[0]]; });
    if (rest.length) {
      viewEl.appendChild(el("div", "v2lbl", "اقتراحات (اختيارية — اختر ما تريد فقط)"));
      var sg = el("div", "v2chips");
      rest.forEach(function (s) { var c = el("button", "chip", "＋ " + s[0]); c.onclick = function () { var l = ibList(); l.push({ id: "i" + uid(), n: s[0], tp: s[1], g: s[2], ts: Date.now() }); elJS("ibList", l); again(); }; sg.appendChild(c); });
      viewEl.appendChild(sg);
    }
    // تقويم الشهر
    var base = ibMon ? new Date(ibMon) : new Date(); base.setDate(1);
    var cal = el("div", "elqc"), hd = el("div", "ibch"), pv = el("button", "chip", "›"), nx = el("button", "chip", "‹");
    pv.onclick = function () { var m = new Date(base); m.setMonth(m.getMonth() - 1); ibMon = m.getTime(); renderIbadat(); };
    nx.onclick = function () { var m = new Date(base); m.setMonth(m.getMonth() + 1); ibMon = m.getTime(); renderIbadat(); };
    var MN = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
    hd.appendChild(pv); hd.appendChild(el("b", null, MN[base.getMonth()] + " " + base.getFullYear())); hd.appendChild(nx); cal.appendChild(hd);
    var g = el("div", "ibg7"), dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate(), fd = base.getDay(), full = 0, part = 0, i;
    for (i = 0; i < fd; i++) g.appendChild(el("span", "ibd e"));
    for (i = 1; i <= dim; i++) {
      var dd = new Date(base.getFullYear(), base.getMonth(), i), ds = elDay(dd), fr = ibFrac(ds);
      var cls = "ibd" + (fr === 1 ? " f4" : fr >= 0.5 ? " f3" : fr > 0 ? " f2" : fr === 0 ? " f1" : "") + (ds === today ? " ibtoday" : "") + (ds === day ? " ibsel" : "");
      if (fr === 1) full++; else if (fr > 0) part++;
      var cb = el("button", cls, String(i)); (function (s) { cb.onclick = function () { ibSel = s === today ? null : s; renderIbadat(); window.scrollTo(0, 0); }; })(ds); g.appendChild(cb);
    }
    cal.appendChild(g); cal.appendChild(el("div", "v2n", "أيام كاملة: " + full + " • أيام جزئية: " + part + " — اضغط على أي يوم لعرضه وتعديله"));
    viewEl.appendChild(cal);
  }
  function homeIbadat() {
    var list = ibList(), today = elDay(), w = el("div", "hmini");
    var t = el("button", "hmt ibhd", "🕌 عباداتي اليوم"); t.onclick = function () { go({ type: "ibadat" }); }; w.appendChild(t);
    if (!list.length) {
      w.appendChild(el("div", "hmr", "دفترك الشخصي: اختر عباداتك بنفسك وتابعها يومياً."));
      var b = el("button", "chip", "＋ ابدأ بإضافة عباداتك"); b.style.marginTop = "8px"; b.onclick = function () { go({ type: "ibadat" }); }; w.appendChild(b); return w;
    }
    var act = ibActive(today), done = act.filter(function (it) { return ibDone(today, it); }).length;
    t.textContent = "🕌 عباداتي اليوم — " + done + " / " + act.length + (ibStreak() ? "  🔥 " + ibStreak() : "");
    function rr() { var n = el("div"), p = w.parentNode; var nw = homeIbadat(); if (p) p.replaceChild(nw, w); }
    act.slice(0, 6).forEach(function (it) { w.appendChild(ibRow(today, it, rr)); });
    if (act.length > 6) { var mo = el("button", "chip", "عرض الكل (" + act.length + ")"); mo.onclick = function () { go({ type: "ibadat" }); }; w.appendChild(mo); }
    return w;
  }

  // ===== رحلتي مع القراءة (جلسات القراءة) =====
  function fmtDur(s) {
    s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return h ? h + ":" + ("0" + m).slice(-2) + ":" + ("0" + x).slice(-2) : ("0" + m).slice(-2) + ":" + ("0" + x).slice(-2);
  }
  function fmtDurAr(s) {
    s = Math.round(s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + " س " : "") + (m || h ? m + " د " : "") + (!h ? x + " ث" : "");
  }
  function fmtHrs(s) { return (s / 3600).toFixed(1); }
  function rjAct() { return elJ("rjAct", null); }
  function rjSave(a) { elJS("rjAct", a); }
  function rjElapsed(a) { return a.acc + (a.run ? (Date.now() - a.run) / 1000 : 0); }
  function rjStart(key, title) {
    var a = rjAct();
    if (a) { toast("عندك جلسة جارية — أنهِها أولاً"); return rjPanel(); }
    rjSave({ k: key, t: title, s: Date.now(), acc: 0, run: Date.now(), p: 0 });
    toast("⏱ بدأت جلسة القراءة"); rjTick();
  }
  function rjPause() { var a = rjAct(); if (!a || !a.run) return; a.acc = rjElapsed(a); a.run = 0; rjSave(a); }
  function rjResume() { var a = rjAct(); if (!a || a.run) return; a.run = Date.now(); rjSave(a); }
  function rjEnd(save) {
    var a = rjAct(); if (!a) return null; var d = rjElapsed(a), rec = null; rjSave(null);
    if (save && d >= 10) {
      rec = { id: uid(), k: a.k, t: a.t, s: a.s, e: Date.now(), d: Math.round(d), p: a.p || 0 };
      var l = elJ("rjS", []); l.unshift(rec); elJS("rjS", l.slice(0, 2000));
    }
    rjTick(); return rec;
  }
  function rjPage() { var a = rjAct(); if (a && a.run) { a.p = (a.p || 0) + 1; rjSave(a); } }
  var rjPill = null, rjDlg = null;
  function rjTick() {
    var a = rjAct();
    if (!a) { if (rjPill) { rjPill.remove(); rjPill = null; } return; }
    if (a.run && Date.now() - (a.hb || 0) > 5000) { a.hb = Date.now(); rjSave(a); }
    if (!rjPill) { rjPill = el("button", "rjpill"); rjPill.onclick = rjPanel; document.body.appendChild(rjPill); }
    rjPill.className = "rjpill" + (a.run ? "" : " pz");
    rjPill.textContent = (a.run ? "⏱ " : "⏸ ") + fmtDur(rjElapsed(a)) + " • " + (a.p || 0) + " ص";
    if (rjDlg && rjDlg.t) { rjDlg.t.textContent = fmtDur(rjElapsed(a)); rjDlg.p.textContent = (a.p || 0) + " صفحة"; rjDlg.v.textContent = rjElapsed(a) > 20 && a.p ? Math.round(a.p / (rjElapsed(a) / 3600)) + " ص/ساعة" : "—"; }
  }
  function rjPanel() {
    var a = rjAct(); if (!a) return;
    var d = dlgBox("📖 جلسة القراءة"), bx = d.bx; bx.classList.add("rjbox");
    bx.appendChild(el("div", "rjbook", a.t));
    var big = el("div", "rjbig", fmtDur(rjElapsed(a))); bx.appendChild(big);
    var row = el("div", "rjrow"), p = el("div", "rjm", ""), v = el("div", "rjm", ""); row.appendChild(p); row.appendChild(v); bx.appendChild(row);
    rjDlg = { t: big, p: p, v: v }; d.ov.addEventListener("remove", function () { rjDlg = null; });
    var pz = el("button", "elbtn alt", ""), en = el("button", "elbtn", "✅ إنهاء الجلسة"), ds = el("button", "chip", "🗑 إلغاء بدون حفظ"), cl = el("button", "chip", "إخفاء");
    function lab() { var z = rjAct(); pz.textContent = z && z.run ? "⏸ إيقاف مؤقت" : "▶ متابعة"; }
    pz.onclick = function () { var z = rjAct(); if (z.run) rjPause(); else rjResume(); lab(); rjTick(); };
    en.onclick = function () { rjDlg = null; d.ov.remove(); var r = rjEnd(true); if (r) rjSummary(r); else toast("الجلسة أقصر من 10 ثوانٍ — لم تُحفظ"); };
    ds.onclick = function () { if (confirm("إلغاء الجلسة بدون حفظ؟")) { rjDlg = null; d.ov.remove(); rjEnd(false); } };
    cl.onclick = function () { rjDlg = null; d.ov.remove(); };
    [pz, en].forEach(function (b) { b.style.cssText = "width:100%;margin-top:10px"; bx.appendChild(b); });
    var r2 = el("div", "v2chips"); r2.appendChild(ds); r2.appendChild(cl); bx.appendChild(r2); lab(); rjTick();
  }
  function rjSummary(r) {
    var d = dlgBox("🎉 أحسنت!"), bx = d.bx; bx.classList.add("rjbox");
    bx.appendChild(el("div", "rjbook", r.t));
    var g = el("div", "rjtiles");
    [["⏱", fmtDurAr(r.d), "مدة القراءة"], ["📄", r.p, "صفحة"], ["⚡", r.p && r.d > 20 ? Math.round(r.p / (r.d / 3600)) : "—", "صفحة/ساعة"]].forEach(function (x) { g.appendChild(rjTile(x[0], x[1], x[2])); });
    bx.appendChild(g);
    var ok = el("button", "elbtn", "تم"); ok.style.cssText = "width:100%;margin-top:12px"; ok.onclick = function () { d.ov.remove(); }; bx.appendChild(ok);
    var jb = el("button", "chip", "🧭 رحلتي مع القراءة"); jb.style.marginTop = "8px"; jb.onclick = function () { d.ov.remove(); go({ type: "rjourney" }); }; bx.appendChild(jb);
  }
  function rjTile(ic, n, l) { var b = el("div", "rjt"); b.appendChild(el("div", "rji", ic)); b.appendChild(el("div", "rjn", String(n))); b.appendChild(el("div", "rjl", l)); return b; }
  function rjStreak(S) {
    var days = {}; S.forEach(function (x) { days[elDay(new Date(x.s))] = 1; });
    var d = new Date(), n = 0; if (!days[elDay(d)]) d.setDate(d.getDate() - 1);
    while (days[elDay(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  var rjPer = "month";
  function renderRjourney() {
    titleEl.textContent = "رحلتي مع القراءة";
    viewEl.innerHTML = "";
    var all = elJ("rjS", []), now = new Date(), cut = 0;
    var hero = el("div", "rjhero"); hero.appendChild(el("div", "rjh1", "🧭 رحلتي مع القراءة")); hero.appendChild(el("div", "rjh2", "كل جلسة قراءة خطوة في طريقك — محفوظة على جهازك فقط")); viewEl.appendChild(hero);
    var a = rjAct();
    var go1 = el("button", "elbtn rjgo", a ? "⏱ الجلسة الجارية — " + fmtDur(rjElapsed(a)) : "▶ ابدأ جلسة قراءة");
    go1.onclick = function () {
      if (a) return rjPanel();
      var pg = elProgAll(), dls = elDls(), id = null, bt = 0;
      Object.keys(pg).forEach(function (k) { if (dls[k] && (pg[k].ts || 0) >= bt) { bt = pg[k].ts || 0; id = k; } });
      if (!id) { var ids = Object.keys(dls); if (ids.length) id = ids[0]; }
      if (!id) return toast("نزّل كتاباً من المكتبة الإلكترونية أولاً");
      window.__rjAuto = true; elOpen(id);
    };
    viewEl.appendChild(go1);
    var pr = el("div", "v2chips"); viewEl.appendChild(pr);
    chipSet(pr, [["week", "آخر 7 أيام"], ["month", "هذا الشهر"], ["all", "الكل"]], false, [rjPer], function (s) { rjPer = s[0]; renderRjourney(); });
    if (rjPer === "week") cut = Date.now() - 7 * 864e5; else if (rjPer === "month") cut = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    var S = all.filter(function (x) { return x.s >= cut; }), tt = 0, tp = 0; S.forEach(function (x) { tt += x.d; tp += x.p || 0; });
    var g = el("div", "rjtiles r2"); g.appendChild(rjTile("📚", S.length, "جلسة قراءة")); g.appendChild(rjTile("⏳", fmtHrs(tt), "ساعة قراءة")); g.appendChild(rjTile("📄", tp, "صفحة مقروءة")); g.appendChild(rjTile("🔥", rjStreak(all), "أيام متتالية")); viewEl.appendChild(g);
    if (!all.length) { viewEl.appendChild(el("div", "empty", "لم تبدأ أي جلسة بعد. افتح كتاباً واضغط ⏱ في شريط القارئ، وعند الانتهاء اضغط «إنهاء الجلسة».")); return; }
    var sp = el("div", "elqc"); sp.appendChild(el("div", "elqx", "⚡ سرعتك: " + (tt > 60 && tp ? Math.round(tp / (tt / 3600)) + " صفحة/ساعة" : "—")));
    sp.appendChild(el("div", "v2n", "متوسط الجلسة: " + (S.length ? fmtDurAr(tt / S.length) : "—") + " • جلسات اليوم: " + all.filter(function (x) { return elDay(new Date(x.s)) === elDay(); }).length)); viewEl.appendChild(sp);
    // رسم آخر 14 يوم
    var ch = el("div", "elqc"); ch.appendChild(el("div", "elqx", "آخر 14 يوم (دقائق)")); var bars = el("div", "rjbars"), vals = [], mx = 1, i;
    for (i = 13; i >= 0; i--) { var dd = new Date(); dd.setDate(dd.getDate() - i); var ds = elDay(dd), m = 0; all.forEach(function (x) { if (elDay(new Date(x.s)) === ds) m += x.d / 60; }); vals.push([ds, m, dd.getDate()]); if (m > mx) mx = m; }
    vals.forEach(function (v) { var c = el("div", "rjbc"), b = el("div", "rjb"); b.style.height = Math.max(3, Math.round(v[1] / mx * 70)) + "px"; if (!v[1]) b.className = "rjb z"; c.appendChild(b); c.appendChild(el("div", "rjd", String(v[2]))); bars.appendChild(c); });
    ch.appendChild(bars); viewEl.appendChild(ch);
    // إجمالي لكل كتاب
    var bm = {}; all.forEach(function (x) { var b = bm[x.t] || (bm[x.t] = { t: x.t, d: 0, p: 0, n: 0 }); b.d += x.d; b.p += x.p || 0; b.n++; });
    var bl = Object.keys(bm).map(function (k) { return bm[k]; }).sort(function (a, b) { return b.d - a.d; });
    var bc = el("div", "elqc"); bc.appendChild(el("div", "elqx", "📖 الوقت مع كل كتاب"));
    var top = bl[0].d || 1;
    bl.slice(0, 8).forEach(function (b) {
      var r = el("div", "rjbk"); r.appendChild(el("div", "rjbkt", b.t));
      var pb = el("div", "dlbar"), f = el("i"); f.style.width = Math.round(b.d / top * 100) + "%"; pb.appendChild(f); r.appendChild(pb);
      r.appendChild(el("div", "v2n", fmtDurAr(b.d) + " • " + b.p + " صفحة • " + b.n + " جلسة")); bc.appendChild(r);
    });
    viewEl.appendChild(bc);
    // سجل الجلسات
    viewEl.appendChild(el("div", "elsht", "🗂 سجل الجلسات"));
    all.slice(0, 40).forEach(function (x) {
      var c = el("div", "elqc rjlog"), t = el("div", "rjlt");
      t.appendChild(el("b", null, x.t)); t.appendChild(el("div", "v2n", fmtDate(x.s) + " • " + fmtDurAr(x.d) + " • " + (x.p || 0) + " ص" + (x.p && x.d > 20 ? " • " + Math.round(x.p / (x.d / 3600)) + " ص/س" : "")));
      var dl = el("button", "chip", "🗑"); dl.onclick = function () { if (confirm("حذف هذه الجلسة؟")) { elJS("rjS", elJ("rjS", []).filter(function (z) { return z.id !== x.id; })); renderRjourney(); } };
      c.appendChild(t); c.appendChild(dl); viewEl.appendChild(c);
    });
  }
  (function () { var a = rjAct(); if (a && a.run) { a.acc += Math.max(0, ((a.hb || a.run) - a.run) / 1000); a.run = 0; rjSave(a); } })();
  document.addEventListener("visibilitychange", function () { if (document.hidden) rjPause(); rjTick(); });
  setInterval(rjTick, 1000);

  // ===== مواقيت الصلاة والقبلة (حساب جعفري، بدون إنترنت) =====
  var PR_CITIES = [["النجف الأشرف", 32.0, 44.33], ["كربلاء المقدسة", 32.616, 44.02], ["بغداد", 33.31, 44.37], ["الكاظمية", 33.38, 44.34], ["سامراء", 34.2, 43.87], ["الحلة", 32.48, 44.43], ["الكوفة", 32.03, 44.4], ["الديوانية", 31.99, 44.92], ["الكوت", 32.51, 45.82], ["العمارة", 31.84, 47.15], ["الناصرية", 31.05, 46.26], ["السماوة", 31.32, 45.28], ["البصرة", 30.5, 47.78], ["العمارة", 31.84, 47.15], ["الموصل", 36.34, 43.13], ["كركوك", 35.47, 44.39], ["أربيل", 36.19, 44.01], ["السليمانية", 35.56, 45.43], ["دهوك", 36.87, 42.99], ["الرمادي", 33.42, 43.3], ["تكريت", 34.6, 43.68], ["مشهد", 36.3, 59.6], ["قم", 34.64, 50.88], ["طهران", 35.69, 51.39], ["دمشق", 33.51, 36.29], ["بيروت", 33.89, 35.5], ["الكويت", 29.37, 47.98], ["المنامة", 26.23, 50.58], ["القطيف", 26.56, 50.0], ["مكة المكرمة", 21.42, 39.83], ["المدينة المنورة", 24.47, 39.61], ["لندن", 51.5, -0.12], ["ديترويت", 42.33, -83.05]];
  function prRad(x) { return x * Math.PI / 180; }
  function prFix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }
  function prCalc(d, lat, lng) {
    var tz = -d.getTimezoneOffset() / 60, Y = d.getFullYear(), M = d.getMonth() + 1, D0 = d.getDate();
    if (M <= 2) { Y -= 1; M += 12; }
    var A = Math.floor(Y / 100), B = 2 - A + Math.floor(A / 4), jd0 = Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + D0 + B - 1524.5;
    var jd = jd0 - lng / (15 * 24);
    function S(x) { return Math.sin(prRad(x)); } function C(x) { return Math.cos(prRad(x)); }
    function sunPos(j) {
      var D = j - 2451545.0, g = prFix(357.529 + 0.98560028 * D, 360), q = prFix(280.459 + 0.98564736 * D, 360), L = prFix(q + 1.915 * S(g) + 0.020 * S(2 * g), 360), e = 23.439 - 0.00000036 * D;
      var RA = prFix(Math.atan2(C(e) * S(L), C(L)) * 180 / Math.PI / 15, 24), dec = Math.asin(S(e) * S(L)) * 180 / Math.PI;
      return [dec, q / 15 - RA];
    }
    function mid(t) { return prFix(12 - sunPos(jd + t)[1], 24); }
    function ang(a, t, ccw) {
      var dec = sunPos(jd + t)[0], v = (-S(a) - S(dec) * S(lat)) / (C(dec) * C(lat)); if (v > 1 || v < -1) return NaN;
      var h = Math.acos(v) * 180 / Math.PI / 15; return mid(t) + (ccw ? -h : h);
    }
    var t = { fajr: 5 / 24, sunrise: 6 / 24, dhuhr: 12 / 24, sunset: 18 / 24, maghrib: 18 / 24 }, r = {}, k;
    for (k = 0; k < 2; k++) {
      r.fajr = ang(16, t.fajr, 1); r.sunrise = ang(0.833, t.sunrise, 1); r.dhuhr = mid(t.dhuhr); r.sunset = ang(0.833, t.sunset, 0); r.maghrib = ang(4, t.maghrib, 0);
      for (var n in t) t[n] = r[n] / 24;
    }
    var off = tz - lng / 15; for (var m in r) r[m] += off;
    r.dhuhr += 2 / 60;
    var nf = r.fajr + 24; r.midnight = r.sunset + (nf - r.sunset) / 2;
    return r;
  }
  function prFmt(h) {
    if (isNaN(h)) return "—"; h = prFix(h + 0.5 / 60, 24); var H = Math.floor(h), m = Math.floor((h - H) * 60), ap = H >= 12 ? "م" : "ص", hh = H % 12 || 12;
    return hh + ":" + ("0" + m).slice(-2) + " " + ap;
  }
  function prQibla(lat, lng) {
    var p1 = prRad(lat), p2 = prRad(21.4225), dl = prRad(39.8262 - lng);
    return prFix(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) * 180 / Math.PI, 360);
  }
  var PR_LIST = [["fajr", "الفجر", "🌌"], ["sunrise", "الشروق", "🌅"], ["dhuhr", "الظهر", "☀️"], ["sunset", "الغروب", "🌇"], ["maghrib", "المغرب", "🌆"], ["midnight", "منتصف الليل الشرعي", "🌙"]];
  function prCity() { return elJ("prCity", null); }
  function prNext(c) {
    var now = new Date(), t = prCalc(now, c[1], c[2]), cur = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600, i, order = ["fajr", "sunrise", "dhuhr", "sunset", "maghrib"];
    for (i = 0; i < order.length; i++) if (t[order[i]] > cur) return { k: order[i], t: t[order[i]], in: (t[order[i]] - cur) * 3600 };
    var tm = new Date(now.getTime() + 864e5), t2 = prCalc(tm, c[1], c[2]); return { k: "fajr", t: t2.fajr, in: (t2.fajr + 24 - cur) * 3600 };
  }
  function prName(k) { for (var i = 0; i < PR_LIST.length; i++) if (PR_LIST[i][0] === k) return PR_LIST[i][1]; return k; }
  var prDay = 0, prTimer = null;
  function renderPrayer() {
    titleEl.textContent = "مواقيت الصلاة";
    viewEl.innerHTML = "";
    var c = prCity();
    viewEl.appendChild(el("div", "bigh", "مواقيت الصلاة")); viewEl.appendChild(el("div", "bigs", "حساب جعفري بدون إنترنت — بتوقيت جهازك"));
    var sel = el("select", "search"); sel.style.margin = "8px 0";
    var o0 = el("option", null, "— اختر مدينتك —"); o0.value = ""; sel.appendChild(o0);
    PR_CITIES.forEach(function (x, i) { var o = el("option", null, x[0]); o.value = String(i); if (c && c[0] === x[0]) o.selected = true; sel.appendChild(o); });
    var oc = el("option", null, "✏️ إحداثيات يدوية…"); oc.value = "c"; sel.appendChild(oc);
    sel.onchange = function () {
      if (sel.value === "c") { var la = parseFloat(prompt("خط العرض (مثال 32.0)")), lo = parseFloat(prompt("خط الطول (مثال 44.33)")); if (isNaN(la) || isNaN(lo) || Math.abs(la) > 66 || Math.abs(lo) > 180) return toast("إحداثيات غير صحيحة"); elJS("prCity", ["موقعي", la, lo]); }
      else if (sel.value !== "") elJS("prCity", PR_CITIES[+sel.value]);
      renderPrayer();
    };
    viewEl.appendChild(sel);
    if (!c) { viewEl.appendChild(el("div", "empty", "اختر مدينتك لتظهر مواقيت الصلاة واتجاه القبلة.")); return; }
    var nx = prNext(c), hero = el("div", "rjhero");
    hero.appendChild(el("div", "rjh2", "الصلاة القادمة — " + c[0])); hero.appendChild(el("div", "rjh1", prName(nx.k) + "  " + prFmt(nx.t)));
    var cd = el("div", "rjh2", ""); function tick() { var n = prNext(c); cd.textContent = "بعد " + fmtDur(n.in); } tick(); hero.appendChild(cd); viewEl.appendChild(hero);
    if (prTimer) clearInterval(prTimer); prTimer = setInterval(function () { if (!cd.isConnected) { clearInterval(prTimer); prTimer = null; return; } tick(); }, 1000);
    var d = new Date(); d.setDate(d.getDate() + prDay);
    var nav = el("div", "ibch"), pv = el("button", "chip", "›"), nxb = el("button", "chip", "‹");
    pv.onclick = function () { prDay--; renderPrayer(); }; nxb.onclick = function () { prDay++; renderPrayer(); };
    nav.appendChild(pv); nav.appendChild(el("b", null, prDay === 0 ? "اليوم — " + fmtDate(d) : fmtDate(d))); nav.appendChild(nxb); viewEl.appendChild(nav);
    var t = prCalc(d, c[1], c[2]), box = el("div", "elqc");
    PR_LIST.forEach(function (x) {
      var r = el("div", "prr" + (prDay === 0 && nx.k === x[0] ? " nx" : "")); r.appendChild(el("span", "pri", x[2])); r.appendChild(el("span", "prn", x[1])); r.appendChild(el("span", "prt", prFmt(t[x[0]]))); box.appendChild(r);
    });
    viewEl.appendChild(box);
    var q = prQibla(c[1], c[2]), qc = el("div", "elqc prq"), ar = el("div", "prar", "➤");
    qc.appendChild(el("div", "elqx", "🕋 اتجاه القبلة")); qc.appendChild(ar);
    var dirs = ["شمال", "شمال شرق", "شرق", "جنوب شرق", "جنوب", "جنوب غرب", "غرب", "شمال غرب"];
    var info = el("div", "v2n", Math.round(q) + "° من الشمال (" + dirs[Math.round(q / 45) % 8] + ") — ضع الهاتف أفقياً وحرّكه ليدور السهم"); qc.appendChild(info); viewEl.appendChild(qc);
    var base = q - 90; ar.style.transform = "rotate(" + base + "deg)";
    function ori(e) { var h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.alpha != null ? 360 - e.alpha : null); if (h == null) return; ar.style.transform = "rotate(" + (q - h - 90) + "deg)"; }
    window.removeEventListener("deviceorientationabsolute", window.__prOri); window.removeEventListener("deviceorientation", window.__prOri);
    window.__prOri = function (e) { if (!ar.isConnected) { window.removeEventListener("deviceorientationabsolute", window.__prOri); window.removeEventListener("deviceorientation", window.__prOri); return; } ori(e); };
    window.addEventListener("deviceorientationabsolute", window.__prOri); window.addEventListener("deviceorientation", window.__prOri);
    viewEl.appendChild(el("div", "v2n", "الأوقات تقريبية بحساب فلكي (الفجر 16°، المغرب 4° تحت الأفق) وقد تختلف دقيقة أو دقيقتين عن التقويم المحلي. احتط للصلاة بدقيقة."));
  }
  function homePrayer() {
    var c = prCity(), w = el("div", "hmini"), t = el("button", "hmt ibhd", "🕌 مواقيت الصلاة"); t.onclick = function () { go({ type: "prayer" }); }; w.appendChild(t);
    if (!c) { w.appendChild(el("div", "hmr", "اختر مدينتك لتظهر مواقيت الصلاة واتجاه القبلة.")); return w; }
    var n = prNext(c); w.appendChild(el("div", "hmr", "الصلاة القادمة: " + prName(n.k) + " — " + prFmt(n.t) + "  (بعد " + fmtDurAr(n.in).replace(/ \d+ ث$/, "") + ")")); w.onclick = function () { go({ type: "prayer" }); }; return w;
  }

  function rjSpp() {
    var S = elJ("rjS", []), d = 0, p = 0; S.forEach(function (x) { if (x.p > 0 && x.d > 30) { d += x.d; p += x.p; } });
    if (p >= 5) return d / p;
    var tm = elJ("elTm", {}), st = elJ("elStat", {}), a = 0, b = 0, k; for (k in tm) a += tm[k]; for (k in st) b += st[k];
    return b >= 10 && a > 60 ? a / b : 0;
  }
  function fmtRem(s) { var h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); if (m === 60) { h++; m = 0; } return s < 60 ? "أقل من دقيقة" : (h ? h + " س " : "") + (m ? m + " د" : ""); }

  function renderHomeCfg() {
    titleEl.textContent = "تخصيص الرئيسية";
    viewEl.innerHTML = "";
    var cfg = homeCfg();
    viewEl.appendChild(el("div", "bigh", "تخصيص الرئيسية"));
    viewEl.appendChild(el("div", "bigs", "أظهر أو أخفِ الأقسام، ورتّبها بالسحب من ⠿ أو بالأسهم"));
    viewEl.appendChild(el("div", "v2lbl", "شكل العرض"));
    var md = [cfg.mode]; chipSet(viewEl, [["cards", "بطاقات كبيرة"], ["compact", "قائمة مختصرة"], ["focus", "وضع تركيز"]], false, md, function () { cfg.mode = md[0]; save(); });
    var box = el("div", "v2hl"); viewEl.appendChild(box);
    function save() { var o = []; [].forEach.call(box.children, function (r) { o.push(r.getAttribute("data-k")); }); cfg.order = o.length ? o : cfg.order; elJS("homeCfg", cfg); }
    function nameOf(k) { for (var i = 0; i < HSEC.length; i++) if (HSEC[i][0] === k) return HSEC[i][1]; return k; }
    cfg.order.forEach(function (k) {
      var r = el("div", "v2hr"); r.setAttribute("data-k", k);
      var h = el("span", "v2hd", "⠿"), t = el("button", "v2ht", (cfg.hide[k] ? "☐ " : "☑ ") + nameOf(k)), up = el("button", "chip", "▲"), dn = el("button", "chip", "▼");
      t.onclick = function () { cfg.hide[k] = !cfg.hide[k]; t.textContent = (cfg.hide[k] ? "☐ " : "☑ ") + nameOf(k); r.className = "v2hr" + (cfg.hide[k] ? " off" : ""); save(); };
      if (cfg.hide[k]) r.className += " off";
      up.onclick = function () { if (r.previousSibling) box.insertBefore(r, r.previousSibling); save(); };
      dn.onclick = function () { if (r.nextSibling) box.insertBefore(r.nextSibling, r); save(); };
      h.addEventListener("pointerdown", function (e) {
        e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch (x) {} r.classList.add("drag");
        function mv(ev) {
          var o = document.elementFromPoint(ev.clientX, ev.clientY), row = o && o.closest ? o.closest(".v2hr") : null;
          if (row && row !== r && row.parentNode === box) { var rc = row.getBoundingClientRect(); if (ev.clientY < rc.top + rc.height / 2) box.insertBefore(r, row); else box.insertBefore(r, row.nextSibling); }
        }
        function upf() { h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", upf); h.removeEventListener("pointercancel", upf); r.classList.remove("drag"); save(); }
        h.addEventListener("pointermove", mv); h.addEventListener("pointerup", upf); h.addEventListener("pointercancel", upf);
      });
      r.appendChild(h); r.appendChild(t); r.appendChild(up); r.appendChild(dn); box.appendChild(r);
    });
    var rs = el("button", "chip", "↩ استرجاع الافتراضي"); rs.style.marginTop = "14px"; rs.onclick = function () { elJS("homeCfg", null); renderHomeCfg(); };
    viewEl.appendChild(rs);
  }

  var sheetEl = null, scrollTimer = null, restoring = false, curBook = null, io = null;

  function barH() {
    var b = $("bar"), t = viewEl.querySelector(".reader-tools.sticky");
    return (b ? b.offsetHeight : 0) + (t ? t.offsetHeight : 0);
  }

  function chapEls() { return viewEl.querySelectorAll(".chap, .spage"); }

  function currentPos() {
    var chs = chapEls(), h = barH() + 12, idx = 0, r = 0;
    for (var i = 0; i < chs.length; i++) {
      var rc = chs[i].getBoundingClientRect();
      if (rc.top <= h) { idx = i; r = rc.height ? Math.max(0, Math.min(1, (h - rc.top) / rc.height)) : 0; }
      else break;
    }
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var pct = max > 0 ? Math.round(100 * (window.pageYOffset || 0) / max) : 0;
    return { ch: idx, r: r, pct: Math.max(0, Math.min(100, pct)), t: Date.now() };
  }

  function savePos() {
    if (!curBook || restoring) return;
    var top = stack[stack.length - 1];
    if (!top || !isReader(top)) return;
    if (curBook.kind === "scan") {
      if (top.type !== "vol") return;
      var p = currentPos(); p.vol = top.vol; setPos(curBook.id, p); return;
    }
    setPos(curBook.id, currentPos());
  }

  function restoreTo(i, r) {
    var chs = chapEls();
    if (!chs.length) return;
    i = Math.max(0, Math.min(chs.length - 1, i));
    restoring = true;
    function doIt() {
      var rc = chs[i].getBoundingClientRect();
      var y = (window.pageYOffset || 0) + rc.top + (r || 0) * rc.height - barH() - 8;
      window.scrollTo(0, Math.max(0, y));
    }
    requestAnimationFrame(function () {
      doIt();
      setTimeout(function () { doIt(); restoring = false; }, 250);
    });
  }

  function closeSheet() {
    if (sheetEl && sheetEl.parentNode) sheetEl.parentNode.removeChild(sheetEl);
    sheetEl = null;
  }

  function openIndex(book) {
    closeSheet();
    var cur = currentPos().ch, bms = getBm(book.id), onlyBm = false;
    sheetEl = el("div", "sheet");
    sheetEl.onclick = function (e) { if (e.target === sheetEl) closeSheet(); };
    var panel = el("div", "panel");
    var head = el("div", "ph");
    head.appendChild(el("strong", null, "الفهرس"));
    var f = el("button", "chip", "⭐ العلامات");
    head.appendChild(f);
    var x = el("button", "chip", "إغلاق");
    x.onclick = closeSheet;
    head.appendChild(x);
    panel.appendChild(head);
    var list = el("div", "pl");
    panel.appendChild(list);
    function draw() {
      list.textContent = "";
      var n = 0;
      book.chapters.forEach(function (c, i) {
        var mark = bms.indexOf(c.id) !== -1;
        if (onlyBm && !mark) return;
        n++;
        var b = el("button", "pi" + (i === cur ? " cur" : ""));
        b.appendChild(el("span", null, c.title));
        if (mark) b.appendChild(el("span", "star", "⭐"));
        b.onclick = function () { closeSheet(); restoreTo(i, 0); };
        list.appendChild(b);
      });
      if (!n) list.appendChild(el("div", "empty", "ما عندك علامات بعد. اضغط ☆ جنب عنوان أي فصل."));
    }
    f.onclick = function () { onlyBm = !onlyBm; f.classList.toggle("on", onlyBm); draw(); };
    draw();
    sheetEl.appendChild(panel);
    document.body.appendChild(sheetEl);
  }

  function renderBook(v) {
    var book = findBook(v.id);
    if (!book) { stack.pop(); render(); return; }
    if (book.kind === "scan") { curBook = null; renderVolumes(book, v); return; }
    curBook = book;
    titleEl.textContent = book.title;

    var tools = el("div", "reader-tools sticky");
    var plus = el("button", "chip", "A+");
    var minus = el("button", "chip", "A−");
    function resize(d) {
      var p = currentPos();
      cfg.fs = Math.max(16, Math.min(40, cfg.fs + d)); applyFont(); saveCfg();
      restoreTo(p.ch, p.r);
    }
    plus.onclick = function () { resize(2); };
    minus.onclick = function () { resize(-2); };
    var idx = el("button", "chip", "☰ الفهرس");
    idx.onclick = function () { openIndex(book); };
    [plus, minus, idx, favChip("books", book.id)].forEach(function (b) { tools.appendChild(b); });
    viewEl.appendChild(tools);
    tools.style.top = ($("bar").offsetHeight - 1) + "px";

    var paper = el("article", "paper");
    var bms = getBm(book.id);
    book.chapters.forEach(function (c) {
      var sec = el("section", "chap");
      var h = el("h2");
      h.appendChild(el("span", null, c.title));
      var st = el("button", "bm", bms.indexOf(c.id) !== -1 ? "⭐" : "☆");
      st.setAttribute("aria-label", "علامة");
      st.onclick = function () {
        var a = getBm(book.id), k = a.indexOf(c.id);
        if (k === -1) { a.push(c.id); st.textContent = "⭐"; toast("تمت إضافة علامة"); }
        else { a.splice(k, 1); st.textContent = "☆"; }
        setBm(book.id, a);
      };
      h.appendChild(st);
      sec.appendChild(h);
      sec.appendChild(el("div", "text", c.text));
      paper.appendChild(sec);
    });
    if (book.source) paper.appendChild(el("div", "source", "📚 " + book.source));
    viewEl.appendChild(paper);

    // الرجوع لنفس المكان
    buildSplit();
    var saved = getPos(book.id);
    if (v.jump !== undefined) restoreTo(v.jump, 0);
    else if (saved) restoreTo(saved.ch || 0, saved.r || 0);
  }

  /* ---------------- الكتب المصوّرة (صور صفحات) ---------------- */
  var pageLbl = null, curOff = 1, curVol = null;
  function p2i(vol, p) {
    var m = vol.pm;
    if (!m) return p - vol.off;
    var a = m[0][1];
    for (var k = 0; k < m.length; k++) if (p >= m[k][0]) a = m[k][1];
    return p + a;
  }
  function i2p(vol, i) {
    var m = vol.pm;
    if (!m) return i + vol.off;
    var a = m[0][1];
    for (var k = 0; k < m.length; k++) if (i >= m[k][0] + m[k][1]) a = m[k][1];
    return i - a;
  }
  var BASE = REMOTE_URL.replace(/[^\/]*$/, "");
  var dlBusy = {};
  var _db = null;
  function idb() {
    if (!_db) _db = new Promise(function (res, rej) {
      var r = indexedDB.open("scanbooks", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("p"); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return _db;
  }
  function idbDo(mode, fn) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction("p", mode), rq = fn(tx.objectStore("p"));
        tx.oncomplete = function () { res(rq && rq.result); };
        tx.onerror = tx.onabort = function () { rej(tx.error); };
      });
    });
  }
  function vkey(b, v) { return b.id + ":" + v.id + ":"; }
  function isDown(b, v) { return idbDo("readonly", function (s) { return s.get(vkey(b, v) + "done"); }).then(function (x) { return !!x; }, function () { return false; }); }
  function delVol(b, v) {
    var k = vkey(b, v);
    return idbDo("readwrite", function (s) { return s.delete(IDBKeyRange.bound(k, k + "￿")); });
  }
  function fmtMB(n) { return n + " ميغا"; }

  function b64Blob(b64) {
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function getPart(book, part, add, undo) {
    var urls = [], CAP = 200 * 1048576; // سقف صارم لحجم الجزء الواحد مهما أعلن المصدر

    if (trustedUrl(book.packBase)) urls.push(book.packBase.replace(/\/?$/, "/") + part.f);
    urls.push(BASE + part.f);
    var P = window.Capacitor && window.Capacitor.Plugins || {};
    function viaFetch(u) {
      var mine = 0;
      // مهلة توقف: إذا ما وصلت بيانات 45 ثانية نقطع الاتصال بدل الانتظار للأبد
      var ctrl = window.AbortController ? new AbortController() : null, st = null;
      function kick() { if (!ctrl) return; clearTimeout(st); st = setTimeout(function () { ctrl.abort(); }, 45000); }
      kick();
      return fetch(u, ctrl ? { signal: ctrl.signal } : undefined).then(function (r) {
        kick();
        if (!r.ok) throw new Error("http " + r.status);
        var cl = parseInt(r.headers.get("content-length") || "0", 10); if (cl > CAP) throw new Error("toolarge");
        if (!r.body || !r.body.getReader) {
          return r.arrayBuffer().then(function (ab) { if (ab.byteLength > CAP) throw new Error("toolarge"); mine += ab.byteLength; add(ab.byteLength); return [new Blob([ab])]; });
        }
        var rd = r.body.getReader(), chunks = [];
        function pump() {
          return rd.read().then(function (x) {
            if (x.done) return chunks;
            kick();
            if (mine + x.value.length > CAP) { try { rd.cancel(); } catch (e) {} throw new Error("toolarge"); }
            chunks.push(x.value); mine += x.value.length; add(x.value.length);
            return pump();
          });
        }
        return pump();
      }).then(function (c) { clearTimeout(st); return c; }, function (e) { clearTimeout(st); undo(mine); throw e; });
    }
    function viaNative(u) {
      if (!P.CapacitorHttp) return Promise.reject(new Error("no native"));
      return P.CapacitorHttp.get({ url: u, responseType: "blob", readTimeout: 120000, connectTimeout: 30000 }).then(function (r) {
        if (r.status !== 200 || typeof r.data !== "string" || r.data.length > CAP * 1.4) throw new Error("http " + r.status);
        var u8 = b64Blob(r.data); add(u8.length); return [u8];
      });
    }
    function tryAt(i) {
      if (i >= urls.length) return Promise.reject(new Error("all failed"));
      return viaFetch(urls[i]).catch(function () { return tryAt(i + 1); });
    }
    return tryAt(0).catch(function () {
      var j = 0;
      function nat() {
        if (j >= urls.length) return Promise.reject(new Error("all failed"));
        return viaNative(urls[j++]).catch(nat);
      }
      return nat();
    });
  }

  function downloadVol(b, v, onProg) {
    var total = 0;
    v.parts.forEach(function (p) { p.sizes.forEach(function (n) { total += n; }); });
    if (!(total > 0)) return Promise.reject(new Error("bad sizes"));
    var got = 0, pn = 0;
    function doPart(pi) {
      if (pi >= v.parts.length) return Promise.resolve();
      var part = v.parts[pi];
      return getPart(b, part, function (n) { got += n; onProg(Math.min(1, got / total)); }, function (n) { got -= n; })
      .then(function (chunks) {
        var blob = new Blob(chunks, { type: "image/webp" });
        var sum = part.sizes.reduce(function (a, n) { return a + n; }, 0);
        if (blob.size !== sum) throw new Error("size mismatch");
        var start = pn, off = 0;
        pn += part.sizes.length;
        return idbDo("readwrite", function (s) {
          part.sizes.forEach(function (n, i) {
            s.put(blob.slice(off, off + n, "image/webp"), vkey(b, v) + (start + i));
            off += n;
          });
        });
      }).then(function () { return doPart(pi + 1); });
    }
    return doPart(0).then(function () {
      return idbDo("readwrite", function (s) { return s.put(true, vkey(b, v) + "done"); });
    });
  }

  function bookNotice(b) {
    if (!b || !b.notice) return;
    var nk = "nt_" + b.id;
    try { if (!sessionStorage.getItem(nk)) { sessionStorage.setItem(nk, "1"); alert("⚠ تنبيه قبل القراءة\n\n" + b.notice.join("\n\n")); } } catch (e) {}
  }
  function openBook(id) {
    var b = findBook(id), p = getPos(id);
    bookNotice(b);
    if (b && b.kind === "scan" && p && p.vol) {
      var v = b.volumes.filter(function (x) { return x.id === p.vol; })[0];
      if (v) {
        isDown(b, v).then(function (ok) {
          stack.push({ type: "book", id: id });
          if (ok) stack.push({ type: "vol", id: id, vol: v.id });
          render(); window.scrollTo(0, 0);
        });
        return;
      }
    }
    go({ type: "book", id: id });
  }


  /* ---------- الأغلفة: تُحفظ بالجهاز فتبقى بدون إنترنت ---------- */
  var coverSeen = {};
  function coverFetch(id) {
    return fetch(BASE + "covers/" + id + ".jpg", { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.blob();
    }).then(function (bl) {
      if (!bl || !bl.size) throw new Error("empty");
      return idbDo("readwrite", function (s) { return s.put(bl, "cover:" + id); }).then(function () { return bl; }, function () { return bl; });
    });
  }
  function coverSrc(img, id) {
    idbDo("readonly", function (s) { return s.get("cover:" + id); }).then(function (bl) { return bl || null; }, function () { return null; }).then(function (bl) {
      if (bl) {
        img.src = URL.createObjectURL(bl);
        if (!coverSeen[id] && navigator.onLine !== false) { coverSeen[id] = 1; coverFetch(id).catch(function () {}); }
      } else {
        coverFetch(id).then(function (b2) { img.src = URL.createObjectURL(b2); }, function () { img.onerror && img.onerror(); });
      }
    });
  }
  function prefetchCovers() {
    var list = BOOKS.map(function (b) { return b.id; }), i = 0;
    (function next() {
      if (i >= list.length || navigator.onLine === false) return;
      var id = list[i++];
      idbDo("readonly", function (s) { return s.get("cover:" + id); }).then(function (bl) {
        if (bl) return next();
        coverFetch(id).then(next, next);
      }, next);
    })();
  }

  function renderVolumes(book, view) {
    titleEl.textContent = book.title;
    var box = el("div");
    var want = view && view.want;
    if (want) {
      var wb = el("div", "askwant");
      wb.appendChild(el("div", "askwant-t", "📍 " + want.title));
      wb.appendChild(el("div", null, "صفحة " + want.page + " — حمّل الجزء المؤشَّر وتنفتحلك الصفحة نفسها."));
      box.appendChild(wb);
    }
    var bc = el("img", "bigcov"); bc.alt = "";
    bc.onerror = function () { bc.remove(); };
    coverSrc(bc, book.id);
    box.appendChild(bc);
    box.appendChild(el("div", "volinfo", book.desc || ""));
    if (book.notice) {
      var nb = el("div", "bnotice");
      nb.appendChild(el("div", "bn-h", "⚠ تنبيه قبل القراءة"));
      book.notice.forEach(function (t) { nb.appendChild(el("div", "bn-p", t)); });
      box.appendChild(nb);
    }
    var fr = el("div", "favrow"); fr.appendChild(favChip("books", book.id)); box.appendChild(fr);
    var list = el("div", "list");
    var saved = getPos(book.id);
    book.volumes.forEach(function (v) {
      var mine = !!(want && want.vol === v.id);
      var btn = el("button", "row book" + (mine ? " askvol" : ""));
      var bx = el("span", "bk");
      bx.appendChild(el("span", "bt", v.title));
      bx.appendChild(el("span", "ba", v.pages + " صفحة · " + fmtMB(v.mb)));
      var st = el("span", "bp", "⬇ اضغط للتحميل");
      bx.appendChild(st);
      var bar = el("span", "dlbar"); var fill = el("i"); bar.appendChild(fill); bar.hidden = true;
      bx.appendChild(bar);
      btn.appendChild(bx);
      var del = el("span", "chip", "🗑 حذف"); del.hidden = true;
      btn.appendChild(del);
      var state = false;
      function paint() {
        if (dlBusy[book.id + v.id]) { return; }
        st.textContent = state ? ("✓ محمّل" + (saved && saved.vol === v.id ? " — وصلت صفحة " + i2p(v, saved.ch || 0) : "")) : "⬇ اضغط للتحميل";
        del.hidden = !state;
      }
      isDown(book, v).then(function (ok) { state = ok; paint(); });
      del.onclick = function (e) {
        e.stopPropagation();
        if (!confirm("حذف " + v.title + " من الجهاز؟ (تقدر تحمّله مرة ثانية)")) return;
        delVol(book, v).then(function () { state = false; paint(); toast("تم الحذف"); });
      };
      btn.onclick = function () {
        if (dlBusy[book.id + v.id]) return;
        var at = function () { var o = { type: "vol", id: book.id, vol: v.id }; if (mine) { o.jump = want.i; view.want = null; } return o; };
        if (state) { go(at()); return; }
        dlBusy[book.id + v.id] = true; bar.hidden = false; st.textContent = "جاري التحميل 0%";
        downloadVol(book, v, function (f) { fill.style.width = Math.round(f * 100) + "%"; st.textContent = "جاري التحميل " + Math.round(f * 100) + "%"; })
          .then(function () { state = true; toast("تم التحميل"); if (mine && view.want && stack[stack.length - 1] === view) setTimeout(function () { if (stack[stack.length - 1] === view) go(at()); }, 0); })
          .catch(function (e) { toast(e && (e.name === "QuotaExceededError" || /quota/i.test(String(e && e.message || e))) ? "المساحة ممتلئة — احذف كتباً منزّلة ثم أعد المحاولة" : "فشل التحميل — تأكد من الإنترنت وحاول مرة ثانية"); })
          .then(function () { delete dlBusy[book.id + v.id]; bar.hidden = true; paint(); });
      };
      list.appendChild(btn);
    });
    box.appendChild(list);
    if (book.source) box.appendChild(el("div", "source", "📚 " + book.source));
    viewEl.appendChild(box);
  }


  /* ---------------- اشرح الصفحة عبر تطبيق ذكاء اصطناعي (مشاركة) ---------------- */
  var AI_Q = "هذه صفحة من كتاب أدعية/حديث شيعي. اشرح لي بالعربية المبسّطة ما هو مكتوب فيها فقط بناءً على النص الظاهر، " +
    "ولا تضف حديثاً أو معلومة من عندك أو من الذاكرة، وإن كان شيء غير واضح فقل ذلك. ";
  function blobToJpegBlob(bl) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(bl), im = new Image();
      im.onload = function () {
        var c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
        URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(new Error("img")); }, "image/jpeg", 0.9);
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("img")); };
      im.src = u;
    });
  }
  function aiShare(book, vol, idx) {
    closeSheet();
    sheetEl = el("div", "sheet");
    sheetEl.onclick = function (e) { if (e.target === sheetEl) closeSheet(); };
    var panel = el("div", "panel");
    var head = el("div", "ph");
    head.appendChild(el("strong", null, "🤖 اشرح صفحة " + i2p(vol, idx)));
    var x = el("button", "chip", "إغلاق"); x.onclick = closeSheet; head.appendChild(x);
    panel.appendChild(head);
    var box = el("div", "aibox");
    var q = el("textarea", "aiq"); q.rows = 2;
    q.placeholder = "اكتب الموضع اللي ما فهمته أو سؤالك (اختياري). اتركه فارغاً لشرح الصفحة كلها.";
    var go = el("button", "chip on", "إرسال لتطبيق الذكاء الاصطناعي");
    box.appendChild(q); box.appendChild(go);
    var orGo = el("button", "chip on", "✨ اشرح داخل التطبيق (OpenRouter)");
    var orOut = el("div", "aiout"); orOut.hidden = true;
    var cfg = el("details", "aicfg");
    cfg.appendChild(el("summary", null, "⚙ إعداد مفتاح OpenRouter"));
    var kin = el("input", "hf-in"); kin.type = "password"; kin.placeholder = "مفتاح OpenRouter (sk-or-...)";
    var min = el("input", "hf-in"); min.type = "text"; min.placeholder = "اسم النموذج (يقبل الصور)";
    var kv = "", mv = "";
    try { kv = localStorage.getItem("orkey") || ""; mv = localStorage.getItem("ormodel") || ""; } catch (e) {}
    kin.value = kv; min.value = mv || "~openai/gpt-latest";
    var ksv = el("button", "chip", "حفظ");
    ksv.onclick = function () {
      try { localStorage.setItem("orkey", kin.value.trim()); localStorage.setItem("ormodel", min.value.trim()); } catch (e) {}
      toast("تم الحفظ");
    };
    cfg.appendChild(kin); cfg.appendChild(min); cfg.appendChild(ksv);
    cfg.appendChild(el("div", "ainote", "المفتاح يُحفظ على جهازك فقط ولا يُرسل إلا إلى openrouter.ai. لا تشاركه مع أحد. الاستخدام يُحسب على رصيدك في OpenRouter. اختر نموذجاً يدعم الصور."));
    if (!kv) cfg.open = true;
    box.appendChild(orGo); box.appendChild(orOut); box.appendChild(cfg);
    box.appendChild(el("div", "ainote", "يفتح قائمة المشاركة: اختر Claude أو Gemini أو أي تطبيق عندك. نص السؤال يُنسخ تلقائياً، الصقه إذا لم يظهر. الشرح آلي وقد يخطئ."));
    panel.appendChild(box);
    sheetEl.appendChild(panel);
    document.body.appendChild(sheetEl);
    orGo.onclick = function () {
      var key = "", model = "";
      try { key = (localStorage.getItem("orkey") || "").trim(); model = (localStorage.getItem("ormodel") || "").trim(); } catch (e) {}
      if (!key) { cfg.open = true; toast("أدخل المفتاح واحفظه أولاً"); return; }
      if (!model) model = "~openai/gpt-latest";
      var text = AI_Q + (q.value.trim() ? "المطلوب تحديداً: " + q.value.trim() : "اشرح الصفحة كلها.");
      orGo.disabled = true; orOut.hidden = false; orOut.textContent = "جاري الشرح…";
      idbDo("readonly", function (s) { return s.get(vkey(book, vol) + idx); })
        .then(function (bl) { if (!bl) throw new Error("nopage"); return blobToJpegBlob(bl); })
        .then(function (jb) {
          return new Promise(function (res, rej) {
            var fr = new FileReader(); fr.onload = function () { res(String(fr.result)); }; fr.onerror = rej; fr.readAsDataURL(jb);
          });
        })
        .then(function (url) {
          return fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json", "X-OpenRouter-Title": "Adiya wa Ziyarat" },
            body: JSON.stringify({ model: model, messages: [{ role: "user", content: [
              { type: "text", text: text }, { type: "image_url", image_url: { url: url } } ] }] })
          });
        })
        .then(function (r) {
          return r.json().then(function (j) {
            if (!r.ok) throw new Error((j && j.error && j.error.message) || ("http " + r.status));
            var m = j && j.choices && j.choices[0] && j.choices[0].message;
            if (!m || !m.content) throw new Error("لا يوجد رد");
            return typeof m.content === "string" ? m.content : JSON.stringify(m.content);
          });
        })
        .then(function (t) { orOut.textContent = t + "\n\n— شرح آلي وقد يخطئ، راجع أهل العلم."; })
        .catch(function (e) {
          var m = String(e && e.message || e);
          orOut.textContent = m === "nopage" ? "الصفحة غير محمّلة بعد." : "تعذّر الشرح: " + m;
        })
        .then(function () { orGo.disabled = false; });
    };
    go.onclick = function () {
      var text = AI_Q + (q.value.trim() ? "المطلوب تحديداً: " + q.value.trim() : "اشرح الصفحة كلها.");
      try { if (navigator.clipboard) navigator.clipboard.writeText(text); } catch (e) {}
      go.disabled = true;
      idbDo("readonly", function (s) { return s.get(vkey(book, vol) + idx); })
        .then(function (bl) { if (!bl) throw new Error("nopage"); return blobToJpegBlob(bl); })
        .then(function (jb) {
          var P = window.Capacitor && window.Capacitor.Plugins || {}, fname = "page-" + Date.now() + ".jpg";
          if (P.Filesystem && P.Share) {
            return new Promise(function (res, rej) {
              var fr = new FileReader();
              fr.onload = function () { res(String(fr.result).split(",")[1]); };
              fr.onerror = rej; fr.readAsDataURL(jb);
            }).then(function (b64) { return P.Filesystem.writeFile({ path: fname, data: b64, directory: "CACHE" }); })
              .then(function (r) { return P.Share.share({ text: text, files: [r.uri], dialogTitle: "اشرح عبر…" }); });
          }
          var file = new File([jb], fname, { type: "image/jpeg" });
          if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: text });
          throw new Error("nosupport");
        })
        .then(function () { toast("تم، الصق السؤال إذا لم يظهر"); }, function (e) {
          var m = String(e && e.message || e);
          if (!/cancel|abort/i.test(m)) toast(m === "nopage" ? "الصفحة غير محمّلة بعد" : "تعذّرت المشاركة");
        }).then(function () { go.disabled = false; });
    };
  }

  var scHook = null, scRem = null;
  function zoomGet() { try { return +localStorage.getItem("scanzoom") || 100; } catch (e) { return 100; } }

  function renderScan(v) {
    var book = findBook(v.id), vol = book && book.volumes.filter(function (x) { return x.id === v.vol; })[0];
    if (!vol) { stack.pop(); render(); return; }
    curBook = book; curOff = vol.off; curVol = vol;
    titleEl.textContent = book.title + " – " + vol.title;
    var zoom = zoomGet();

    var tools = el("div", "reader-tools sticky");
    var zi = el("button", "chip", "🔍+"), zo = el("button", "chip", "🔍−");
    var idxb = el("button", "chip", "☰ الفهرس");
    var star = el("button", "chip", "☆ علامة");
    var aib = el("button", "chip", "🤖 اشرح");
    var spb = el("button", "chip", "⫼ " + ["عادي", "علوي/سفلي", "جانبي"][splitMode()]);
    spb.onclick = function () {
      var n = (splitMode() + 1) % 3; setSplitMode(n);
      render();
    };
    pageLbl = el("span", "pglbl", "");
    [zo, zi, idxb, star, pageLbl].forEach(function (b) { tools.appendChild(b); });
    viewEl.appendChild(tools);
    tools.style.top = ($("bar").offsetHeight - 1) + "px";

    var wrap = el("div", "scanbox");
    var pages = [];
    function applyZoom() {
      pages.forEach(function (p) { p.style.width = zoom + "%"; });
    }
    for (var i = 0; i < vol.pages; i++) {
      var d = el("div", "spage");
      d.style.aspectRatio = String(vol.dims[i] || 0.7);
      d.dataset.i = i;
      pages.push(d); wrap.appendChild(d);
    }
    applyZoom();
    viewEl.appendChild(wrap);
    if (book.source) viewEl.appendChild(el("div", "source", "📚 " + book.source));

    function setZoom(z) {
      var p = currentPos();
      zoom = Math.max(100, Math.min(300, z));
      try { localStorage.setItem("scanzoom", String(zoom)); } catch (e) {}
      applyZoom(); restoreTo(p.ch, p.r);
    }
    zi.onclick = function () { setZoom(zoom + 50); };
    zo.onclick = function () { setZoom(zoom - 50); };
    aib.onclick = function () { aiShare(book, vol, currentPos().ch); };
    function jump(pg) { closeSheet(); restoreTo(Math.max(0, Math.min(vol.pages - 1, pg)), 0); }
    function bmKey(i) { return vol.id + ":" + i; }
    star.onclick = function () {
      var a = getBm(book.id), k = bmKey(currentPos().ch), j = a.indexOf(k);
      if (j === -1) { a.push(k); toast("تمت إضافة علامة"); } else { a.splice(j, 1); toast("أُزيلت العلامة"); }
      setBm(book.id, a);
    };
    idxb.onclick = function () {
      closeSheet();
      sheetEl = el("div", "sheet");
      sheetEl.onclick = function (e) { if (e.target === sheetEl) closeSheet(); };
      var panel = el("div", "panel");
      var head = el("div", "ph");
      head.appendChild(el("strong", null, "الفهرس"));
      var x = el("button", "chip", "إغلاق"); x.onclick = closeSheet; head.appendChild(x);
      panel.appendChild(head);
      var go1 = el("div", "gopage");
      var inp = el("input"); inp.type = "number"; inp.placeholder = "رقم الصفحة"; inp.inputMode = "numeric";
      var gb = el("button", "chip on", "اذهب");
      gb.onclick = function () { var n = parseInt(inp.value, 10); if (n) jump(p2i(vol, n)); };
      go1.appendChild(inp); go1.appendChild(gb);
      panel.appendChild(go1);
      var list = el("div", "pl");
      (vol.toc || []).forEach(function (t) {
        var b = el("button", "pi");
        b.appendChild(el("span", null, t.t));
        b.appendChild(el("span", "pn", "ص " + t.p));
        b.onclick = function () { jump(p2i(vol, t.p)); };
        list.appendChild(b);
      });
      var bms = getBm(book.id).filter(function (k) { return k.indexOf(vol.id + ":") === 0; })
        .map(function (k) { return +k.split(":")[1]; }).sort(function (a, b) { return a - b; });
      if (bms.length) {
        list.appendChild(el("div", "pgroup", "⭐ علاماتك"));
        bms.forEach(function (i) {
          var b = el("button", "pi");
          b.appendChild(el("span", null, "صفحة " + i2p(vol, i)));
          b.onclick = function () { jump(i); };
          list.appendChild(b);
        });
      }
      panel.appendChild(list);
      sheetEl.appendChild(panel);
      document.body.appendChild(sheetEl);
    };

    // ===== أدوات القارئ (منقولة من المكتبة الإلكترونية) =====
    var skey = "sc:" + book.id + "|" + vol.id, stitle = book.title + " – " + vol.title;
    var SM = [["", "تلقائي (حسب السمة)"], ["sepia", "ورقي (مريح للعين)"], ["night", "ليلي"], ["mint", "أخضر هادئ"], ["gray", "رمادي"], ["amber", "ليلي دافئ"]];
    var smode = elJ("scMode", 0); if (typeof smode !== "number" || smode < 0 || smode >= SM.length) smode = 0;
    function scApply() { var b = elJ("scBright", 100); wrap.className = "scanbox" + (SM[smode][0] ? " sm-" + SM[smode][0] : "") + (hlOn ? " hlmode" : ""); wrap.style.filter = b < 100 ? "brightness(" + (b / 100) + ")" : ""; }
    var HLC = [["#ffe135", "أصفر"], ["#5be38c", "أخضر"], ["#ff8fb8", "وردي"], ["#58c4ff", "أزرق"]], HLT = [["0.018", "رفيع"], ["0.027", "وسط"], ["0.045", "سميك"]];
    var hlOn = false, hlCol = elJ("elHlC", 0), hlThk = elJ("elHlT", 1), hlStop = null;
    function hlAll() { return elJ("elHl", {}); }
    function hlOf() { return hlAll()[skey] || []; }
    function hlSave(l) { var a = hlAll(); a[skey] = l; elJS("elHl", a); }
    function hlPaint(i) {
      var pe = pages[i]; if (!pe) return;
      [].slice.call(pe.querySelectorAll(".elhl")).forEach(function (x) { x.remove(); });
      hlOf().forEach(function (r) {
        if (r.p !== i) return;
        var o = el("div", "elhl" + (r.n ? " hn" : "")); o.style.cssText = "left:" + r.x * 100 + "%;top:" + r.y * 100 + "%;width:" + r.w * 100 + "%;height:" + r.h * 100 + "%;background:" + r.c;
        o.onclick = function (e) { if (hlOn) return; e.stopPropagation(); hlEdit(r); };
        pe.appendChild(o);
      });
    }
    function hlEdit(r) {
      var d3 = dlgBox("🖍 تظليل — ص " + i2p(vol, r.p)), bx3 = d3.bx, ta2 = el("textarea", "elqta"); ta2.rows = 4; ta2.placeholder = "ملاحظتك على هذا التظليل…"; ta2.value = r.n || ""; bx3.appendChild(ta2);
      var cs = [r.c]; chipSet(bx3, HLC.map(function (c) { return [c[0], c[1]]; }), false, cs);
      var sv2 = el("button", "elbtn", "حفظ"), dl2 = el("button", "elbtn danger", "🗑 حذف التظليل"), qt = el("button", "elbtn alt", "✂ حفظ ملاحظتي كاقتباس");
      [sv2, qt, dl2].forEach(function (b) { b.style.cssText = "width:100%;margin-top:8px"; bx3.appendChild(b); });
      sv2.onclick = function () { var l = hlOf(); l.forEach(function (z) { if (z.id === r.id) { z.n = ta2.value.trim().slice(0, 600); z.c = cs[0]; } }); hlSave(l); hlPaint(r.p); d3.ov.remove(); };
      dl2.onclick = function () { hlSave(hlOf().filter(function (z) { return z.id !== r.id; })); hlPaint(r.p); d3.ov.remove(); };
      qt.onclick = function () { var t2 = ta2.value.trim(); if (!t2) return toast("اكتب ملاحظة أولاً"); elQuoteAdd({ x: t2, n: "", t: stitle, a: book.author || "", p: i2p(vol, r.p), id: skey, g: [], tg: [], ts: Date.now() }); toast("حُفظ في اقتباساتي ✓"); };
    }
    function hlToggle(on) {
      hlOn = on; wrap.style.touchAction = on ? "pan-y" : ""; scApply();
      if (hlStop) { hlStop.remove(); hlStop = null; }
      if (on) { hlStop = el("button", "chip on", "⏹ إنهاء التظليل"); hlStop.onclick = function () { hlToggle(false); toast("تم إيقاف التظليل"); }; tools.appendChild(hlStop); }
    }
    (function () {
      var dn = null;
      wrap.addEventListener("pointerdown", function (e) {
        if (!hlOn || !e.target.closest) return; var pg = e.target.closest(".spage"); if (!pg || e.target.classList.contains("elhl")) return;
        var r = pg.getBoundingClientRect(), th = parseFloat(HLT[hlThk][0]);
        dn = { pg: pg, i: +pg.dataset.i, x0: (e.clientX - r.left) / r.width, y: Math.max(0, Math.min(1 - th, (e.clientY - r.top) / r.height - th / 2)), th: th, pv: el("div", "elhl pv") };
        dn.pv.style.background = HLC[hlCol][0]; pg.appendChild(dn.pv);
      });
      wrap.addEventListener("pointermove", function (e) {
        if (!dn) return; var r = dn.pg.getBoundingClientRect(), x1 = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), a = Math.min(dn.x0, x1), w = Math.abs(x1 - dn.x0);
        dn.pv.style.cssText += ";left:" + a * 100 + "%;top:" + dn.y * 100 + "%;width:" + w * 100 + "%;height:" + dn.th * 100 + "%"; dn.a = a; dn.w = w;
      });
      function up() {
        if (!dn) return; var o = dn; dn = null; o.pv.remove();
        if (o.w > 0.04) { var l = hlOf(); l.push({ id: uid(), p: o.i, x: o.a, y: o.y, w: o.w, h: o.th, c: HLC[hlCol][0], n: "", ts: Date.now() }); hlSave(l); hlPaint(o.i); try { navigator.vibrate && navigator.vibrate(8); } catch (x) {} }
      }
      wrap.addEventListener("pointerup", up); wrap.addEventListener("pointercancel", function () { if (dn) { dn.pv.remove(); dn = null; } });
    })();
    function curPg() { return currentPos().ch; }
    function openColors() {
      var d2 = dlgBox("🎨 لون الصفحة والراحة"), bx2 = d2.bx;
      chipSet(bx2, SM.map(function (m, i) { return [i, m[1]]; }), false, [smode], function (sel) { smode = sel[0]; elJS("scMode", smode); scApply(); });
      bx2.appendChild(el("div", "v2lbl", "السطوع"));
      var rg = el("input"); rg.type = "range"; rg.min = 30; rg.max = 100; rg.value = elJ("scBright", 100); rg.style.width = "100%"; rg.oninput = function () { elJS("scBright", +rg.value); scApply(); }; bx2.appendChild(rg);
      bx2.appendChild(el("div", "v2n", "الصفحات مصوّرة، فحجم الخط يتحكم به التكبير (🔍+ 🔍−)."));
      var ok = el("button", "elbtn", "تم"); ok.style.cssText = "width:100%;margin-top:10px"; ok.onclick = function () { d2.ov.remove(); }; bx2.appendChild(ok);
    }
    function openHl() {
      var d4 = dlgBox("🖍 التظليل"), bx4 = d4.bx;
      bx4.appendChild(el("div", "v2lbl", "اللون")); var c1 = [hlCol]; chipSet(bx4, HLC.map(function (c, i) { return [i, c[1]]; }), false, c1, function () { hlCol = c1[0]; elJS("elHlC", hlCol); });
      bx4.appendChild(el("div", "v2lbl", "سماكة الشريط")); var t1 = [hlThk]; chipSet(bx4, HLT.map(function (c, i) { return [i, c[1]]; }), false, t1, function () { hlThk = t1[0]; elJS("elHlT", hlThk); });
      bx4.appendChild(el("div", "v2n", "فعّل الوضع ثم اسحب بإصبعك أفقياً فوق السطر (التمرير العمودي يبقى شغال). اضغط على أي تظليل لإضافة ملاحظة أو تغيير لونه."));
      var on = el("button", "elbtn", hlOn ? "⏹ إيقاف وضع التظليل" : "▶ تفعيل وضع التظليل"), ls = el("button", "elbtn alt", "📋 تظليلات هذا الكتاب (" + hlOf().length + ")");
      on.style.cssText = ls.style.cssText = "width:100%;margin-top:10px";
      on.onclick = function () { hlToggle(!hlOn); d4.ov.remove(); toast(hlOn ? "وضع التظليل مفعّل" : "تم إيقاف التظليل"); };
      ls.onclick = function () {
        d4.ov.remove(); var d5 = dlgBox("📋 تظليلاتي"), bx5 = d5.bx, l = hlOf().slice().sort(function (a, b) { return a.p - b.p || a.y - b.y; });
        if (!l.length) bx5.appendChild(el("div", "empty", "لا توجد تظليلات بعد."));
        l.forEach(function (r) { var b = el("button", "elbtn alt", "ص " + i2p(vol, r.p) + (r.n ? " — " + r.n.slice(0, 40) : "")); b.style.cssText = "width:100%;margin-top:6px;border-right:8px solid " + r.c; b.onclick = function () { d5.ov.remove(); jump(r.p); }; bx5.appendChild(b); });
        var x5 = el("button", "elbtn", "إغلاق"); x5.style.cssText = "width:100%;margin-top:10px"; x5.onclick = function () { d5.ov.remove(); }; bx5.appendChild(x5);
      };
      bx4.appendChild(on); bx4.appendChild(ls);
    }
    function openQuote() {
      var pn = i2p(vol, curPg()), ov = el("div", "elwarn"), bx = el("div", "elwbox"); ov.setAttribute("data-bk", "1");
      bx.appendChild(el("div", "elwt", "✂ اقتباس من الصفحة " + pn));
      var ta = el("textarea", "elqta"); ta.placeholder = "اكتب الاقتباس (الصفحة مصوّرة بلا نص)…"; ta.rows = 6;
      var nt = el("input", "search"); nt.placeholder = "ملاحظتك (اختياري)"; nt.style.margin = "8px 0";
      var sv = el("button", "elbtn", "حفظ الاقتباس"), cl = el("button", "elbtn alt", "إلغاء"); sv.style.cssText = cl.style.cssText = "width:100%;margin-top:6px";
      bx.appendChild(ta); bx.appendChild(nt); var qgf = qForm(bx, {}); bx.appendChild(sv); bx.appendChild(cl); ov.appendChild(bx); document.body.appendChild(ov);
      sv.onclick = function () {
        var x = ta.value.trim(); if (!x) return toast("اكتب الاقتباس");
        var qr = qgf(); elQuoteAdd({ x: x.slice(0, 2000), n: nt.value.trim().slice(0, 300), t: stitle, a: book.author || "", p: pn, id: skey, g: qr.g, tg: qr.tg, ts: Date.now() }); toast("تم حفظ الاقتباس ✓"); ov.remove();
      };
      cl.onclick = function () { ov.remove(); };
    }
    function openTools() {
      var d6 = dlgBox("🛠 أدوات القراءة"), bx6 = d6.bx;
      [["🎨 لون الصفحة والسطوع", openColors], ["🖍 تظليل بالألوان", openHl], ["📝 ملاحظة على هذه الصفحة", function () { noteDlg({ k: skey, t: stitle, p: i2p(vol, curPg()) }, null); }],
       ["✂ اقتباس", openQuote], [rjAct() ? "⏱ جلسة القراءة (جارية)" : "⏱ ابدأ جلسة قراءة", function () { if (rjAct()) rjPanel(); else rjStart(skey, stitle); }],
       ["⏳ الوقت المتبقي", remInfo]].forEach(function (m) {
        var b = el("button", "elbtn alt", m[0]); b.style.cssText = "width:100%;margin-top:8px;text-align:right"; b.onclick = function () { d6.ov.remove(); m[1](); }; bx6.appendChild(b);
      });
    }
    function remInfo() {
      var i = curPg(), spp = rjSpp();
      if (!spp) return toast("اقرأ بضع صفحات أو ابدأ جلسة ⏱ حتى أعرف سرعتك");
      var rem = vol.pages - 1 - i, msg = "المتبقي لنهاية المجلد ≈ " + fmtRem(Math.max(0, rem) * spp), nx = null;
      (vol.toc || []).forEach(function (t) { var ti = p2i(vol, t.p); if (ti > i && (nx === null || ti < nx)) nx = ti; });
      if (nx !== null) msg += "\nولنهاية الفصل الحالي ≈ " + fmtRem((nx - i) * spp);
      toast(msg);
    }
    scRem = remInfo;
    var tl = el("button", "chip", "🛠 أدوات"); tl.onclick = openTools; tools.insertBefore(tl, pageLbl);
    scApply();
    hlOf().forEach(function (r) { hlPaint(r.p); });
    scHook = function (ch) { elTrack(skey, ch); };

    // تحميل الصور عند الاقتراب منها فقط، وتفريغها عند الابتعاد (لتوفير الذاكرة)
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var d = e.target;
        if (e.isIntersecting) {
          if (d._im || d._ld) return;
          d._ld = true;
          idbDo("readonly", function (s) { return s.get(vkey(book, vol) + d.dataset.i); }).then(function (bl) {
            d._ld = false;
            if (!bl || d._im || !io) return;
            var im = new Image(); im.alt = ""; im.draggable = false;
            im.src = d._url = URL.createObjectURL(bl);
            d._im = im; d.insertBefore(im, d.firstChild);
          }, function () { d._ld = false; });
        } else if (d._im) {
          d.removeChild(d._im); d._im = null;
          if (d._url) { URL.revokeObjectURL(d._url); d._url = null; }
        }
      });
    }, { rootMargin: "4000px 0px" });
    pages.forEach(function (p) { io.observe(p); });

    var saved = getPos(book.id);
    if (v.jump !== undefined) restoreTo(v.jump, 0);
    else if (saved && saved.vol === vol.id) restoreTo(saved.ch || 0, saved.r || 0);
    pageLbl.textContent = "ص " + i2p(vol, saved && saved.vol === vol.id ? saved.ch || 0 : 0);
  }

  window.addEventListener("scroll", function () {
    if (!curBook) return;
    if (pageLbl) { var cp = currentPos(); pageLbl.textContent = "ص " + i2p(curVol || {off: curOff}, cp.ch); try { var tp = stack[stack.length - 1], sp1 = rjSpp(); if (tp && tp.type === "vol" && curVol && curVol.pages && sp1) { var rm1 = curVol.pages - 1 - cp.ch; if (rm1 > 0) pageLbl.textContent += " • ≈ " + fmtRem(rm1 * sp1); } } catch (e) {} }
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () { savePos(); try { var t0 = stack[stack.length - 1]; if (scHook && t0 && t0.type === "vol" && !restoring && !document.hidden) scHook(currentPos().ch); } catch (e) {} }, 350);
  }, { passive: true });
  document.addEventListener("visibilitychange", function () { if (document.hidden) savePos(); });
  window.addEventListener("pagehide", savePos);

  /* ---------------- الإعدادات ---------------- */
  function sw(checked, onchange) {
    var l = el("label", "switch");
    var i = document.createElement("input");
    i.type = "checkbox"; i.checked = checked;
    i.onchange = function () { onchange(i.checked); };
    l.appendChild(i); l.appendChild(document.createElement("span"));
    return l;
  }
  function row(label, sub, control) {
    var r = el("div", "set");
    var lb = el("div", "lb");
    lb.appendChild(document.createTextNode(label));
    if (sub) lb.appendChild(el("span", "sub", sub));
    r.appendChild(lb);
    r.appendChild(control);
    return r;
  }
  function timeInput(value, onchange) {
    var t = document.createElement("input");
    t.type = "time"; t.value = value;
    t.onchange = function () { if (t.value) onchange(t.value); };
    return t;
  }

  // ===== تحديث التطبيق عبر GitHub =====
  var updInfo = null;
  function myBuild() { var n = parseInt(APP_BUILD, 10); return isNaN(n) ? 0 : n; }
  function updUrlOk(u) { return typeof u === "string" && u.indexOf("https://github.com/ghsanhsyn893-arch/duas-app/releases/download/") === 0 && !/[\s"'<>]/.test(u); }
  var REL_PAGE = "https://github.com/ghsanhsyn893-arch/duas-app/releases/tag/latest-apk";
  var REL_APK = "https://github.com/ghsanhsyn893-arch/duas-app/releases/download/latest-apk/duas-app.apk";
  function checkAppUpdate(cb) {
    function done(n, url, size) { if (!n) return false; if (!updUrlOk(url)) url = REL_APK; updInfo = { n: n, url: url, size: size || 0, newer: n > myBuild() }; cb(updInfo); return true; }
    function viaApi() {
      var ctrl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
      return fetch(REL_API, { cache: "no-cache", headers: { Accept: "application/vnd.github+json" }, signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
        .then(function (j) {
          clearTimeout(tm);
          var m = /build:(\d+)/.exec((j && j.body) || "") || /(\d+)/.exec((j && j.name) || ""), n = m ? parseInt(m[1], 10) : 0;
          var a = (j.assets || []).filter(function (x) { return /\.apk$/i.test(x.name); })[0];
          if (!n || !a) throw new Error("fmt");
          return { n: n, url: a.browser_download_url, size: a.size || 0 };
        }, function (e) { clearTimeout(tm); throw e; });
    }
    // بديل إذا فشل الـ API (مثلاً تجاوز حدّ الطلبات على شبكة مشتركة): نقرأ صفحة الإصدار عبر طلب الجهاز المباشر
    function viaPage() {
      var H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
      if (!H || !H.get) return Promise.reject(new Error("nohttp"));
      return H.get({ url: REL_PAGE, headers: { Accept: "text/html" }, connectTimeout: 12000, readTimeout: 12000 }).then(function (r) {
        var t = String((r && r.data) || ""), m = /build\s+(\d+)/i.exec(t), n = m ? parseInt(m[1], 10) : 0;
        if (!n) throw new Error("fmt");
        return { n: n, url: REL_APK, size: 0 };
      });
    }
    viaApi().catch(viaPage).then(function (x) { if (!done(x.n, x.url, x.size)) cb(null); }, function () { cb(null); });
  }
  function openApkUrl(u) {
    if (!updUrlOk(u)) { toast("رابط التحديث غير موثوق"); return; }
    try { if (window.open(u, "_system")) return; } catch (e) {}
    try { window.location.href = u; } catch (e2) {}
  }
  function updCard() {
    var c = el("section", "card");
    c.appendChild(el("h3", null, "📲 تحديث التطبيق"));
    var info = el("div", "updinfo", "الإصدار الحالي: " + (myBuild() ? myBuild() : "تجريبي"));
    var btn = el("button", "chip hf-yes updbtn", "🔄 تحقق من وجود تحديث");
    var msg = el("div", "updmsg");
    function show(u) {
      msg.textContent = "";
      if (!u) { msg.textContent = "تعذّر الاتصال. تأكد من الإنترنت وحاول مرة ثانية."; btn.textContent = "🔄 إعادة المحاولة"; btn.onclick = run; return; }
      if (!u.newer) { msg.textContent = "✅ أنت على آخر إصدار (" + u.n + ")."; btn.textContent = "🔄 تحقق مرة ثانية"; btn.onclick = run; return; }
      msg.textContent = "🆕 يتوفر إصدار أحدث: " + u.n + (u.size ? "\nحجم التحديث: " + Math.round(u.size / 1048576) + " ميغابايت" : "") + "\nبعد التحميل افتح الملف واضغط «تثبيت»، وبياناتك تبقى محفوظة.";
      btn.textContent = "⬇ تحميل التحديث وتثبيته"; btn.onclick = function () { openApkUrl(u.url); };
    }
    function run() { btn.textContent = "جارٍ التحقق…"; btn.onclick = null; checkAppUpdate(show); }
    btn.onclick = run;
    c.appendChild(info); c.appendChild(msg); c.appendChild(btn);
    if (updInfo) show(updInfo);
    return c;
  }
  function renderSettings() {
    titleEl.textContent = "الإعدادات";
    viewEl.appendChild(updCard());

    var rem = el("section", "card");
    rem.appendChild(el("h3", null, "🔔 التذكيرات"));

    function onChange() { saveCfg(); scheduleAll(true); }

    rem.appendChild(row("حديث يومي قصير", "كل يوم بوقتك (مثلاً وقت الدوام)",
      sw(cfg.daily.on, function (v) { cfg.daily.on = v; onChange(); })));
    rem.appendChild(row("وقت الحديث اليومي", null,
      timeInput(cfg.daily.time, function (v) { cfg.daily.time = v; onChange(); })));
    rem.appendChild(row("تذكير عند الغياب", "إذا ما فتحت التطبيق لعدة أيام",
      sw(cfg.away.on, function (v) { cfg.away.on = v; onChange(); })));
    rem.appendChild(row("دعاء الصباح", "كل يوم",
      sw(cfg.sabah.on, function (v) { cfg.sabah.on = v; onChange(); })));
    rem.appendChild(row("وقت دعاء الصباح", null,
      timeInput(cfg.sabah.time, function (v) { cfg.sabah.time = v; onChange(); })));
    rem.appendChild(row("دعاء كميل", "ليلة الجمعة (الخميس)",
      sw(cfg.kumil.on, function (v) { cfg.kumil.on = v; onChange(); })));
    rem.appendChild(row("وقت دعاء كميل", null,
      timeInput(cfg.kumil.time, function (v) { cfg.kumil.time = v; onChange(); })));
    rem.appendChild(row("دعاء الندبة", "صباح الجمعة",
      sw(cfg.nudba.on, function (v) { cfg.nudba.on = v; onChange(); })));
    rem.appendChild(row("وقت دعاء الندبة", null,
      timeInput(cfg.nudba.time, function (v) { cfg.nudba.time = v; onChange(); })));
    rem.appendChild(el("p", "note",
      "قد يتأخر وصول الإشعار دقائق حسب توفير الطاقة. للدقة: الإعدادات ← التطبيقات ← هذا التطبيق ← البطارية ← بدون قيود."));
    viewEl.appendChild(rem);

    var look = el("section", "card");
    look.appendChild(el("h3", null, "🎨 المظهر"));
    var themeWrap = el("div", "reader-tools");
    [["auto", "تلقائي"], ["light", "فاتح"], ["dark", "داكن"]].forEach(function (p) {
      var b = el("button", "chip", (cfg.theme === p[0] ? "✓ " : "") + p[1]);
      b.onclick = function () { cfg.theme = p[0]; saveCfg(); applyTheme(); render(); };
      themeWrap.appendChild(b);
    });
    look.appendChild(themeWrap);
    var navWrap = el("div", "reader-tools");
    [["normal", "عادي"], ["glass", "زجاجي"]].forEach(function (p) {
      var b = el("button", "chip", (cfg.nav === p[0] ? "✓ " : "") + p[1]);
      b.onclick = function () { cfg.nav = p[0]; saveCfg(); applyTheme(); render(); };
      navWrap.appendChild(b);
    });
    look.appendChild(row("شكل الشريط السفلي", null, navWrap));
    if (cfg.nav === "glass") {
      var gr = document.createElement("input");
      gr.type = "range"; gr.min = 0; gr.max = 100; gr.step = 5; gr.value = cfg.glass;
      gr.oninput = function () { cfg.glass = +gr.value; applyTheme(); saveCfg(); };
      look.appendChild(row("شفافية الزجاج", "يسار: شفاف أكثر — يمين: معتم أكثر", gr));
    }
    look.appendChild(row("تعزية المناسبات", "بطاقة بذكرى وفاة أو شهادة المعصومين (ع)، تُغلق بـ ✕",
      sw(!!cfg.cond.on, function (v) { cfg.cond.on = v; saveCfg(); render(); })));
    look.appendChild(row("صورة الخلفية", "القبة والمنارتان خلف التطبيق",
      sw(!!cfg.bg, function (v) { cfg.bg = v; applyTheme(); saveCfg(); render(); })));
    if (cfg.bg) {
      var bgr = document.createElement("input");
      bgr.type = "range"; bgr.min = 0; bgr.max = 100; bgr.step = 5; bgr.value = cfg.bga;
      bgr.oninput = function () { cfg.bga = +bgr.value; applyTheme(); saveCfg(); };
      look.appendChild(row("وضوح الخلفية", "يسار: خافتة — يمين: أوضح", bgr));
    }
    var rng = document.createElement("input");
    rng.type = "range"; rng.min = 16; rng.max = 40; rng.step = 2; rng.value = cfg.fs;
    rng.oninput = function () { cfg.fs = +rng.value; applyFont(); saveCfg(); };
    look.appendChild(row("حجم خط القراءة", null, rng));
    viewEl.appendChild(look);

    var rdc = el("section", "card");
    rdc.appendChild(el("h3", null, "📖 القراءة"));
    var lsr = document.createElement("input");
    lsr.type = "range"; lsr.min = 16; lsr.max = 30; lsr.step = 1; lsr.value = Math.round((cfg.lh || 2.1) * 10);
    lsr.oninput = function () { cfg.lh = +lsr.value / 10; applyFont(); saveCfg(); };
    rdc.appendChild(row("تباعد الأسطر", null, lsr));
    rdc.appendChild(row("وضع القراءة الهادئ", "ورقة بلون مريح للعين",
      sw(!!cfg.calm, function (v) { cfg.calm = v; applyFont(); saveCfg(); })));
    rdc.appendChild(row("إبقاء الشاشة مضيئة", "أثناء قراءة الأدعية والكتب",
      sw(!!cfg.awake, function (v) {
        cfg.awake = v; saveCfg();
        if (v && !navigator.wakeLock) toast("جهازك لا يدعم هذه الميزة من داخل التطبيق");
        applyAwake();
      })));
    viewEl.appendChild(rdc);

    var bk = el("section", "card");
    bk.appendChild(el("h3", null, "💾 النسخ الاحتياطي"));
    bk.appendChild(el("p", "note", "قرأت " + readCount() + " عنصراً. تُحفظ علاماتك ومفضلتك وموضع قراءتك والإعدادات فقط (بدون أي كلمات سر)."));
    var bkr = el("div", "reader-tools");
    var bs = el("button", "chip on", "💾 حفظ نسخة احتياطية");
    bs.onclick = saveBackupFile;
    var bc = el("button", "chip", "نسخ كنص");
    bc.onclick = function () { copyText(backupText()); };
    bkr.appendChild(bs); bkr.appendChild(bc);
    bk.appendChild(bkr);
    var fl = document.createElement("input");
    fl.type = "file"; fl.accept = ".json,.txt,application/json,text/plain"; fl.style.display = "none";
    fl.onchange = function () {
      var f = fl.files && fl.files[0]; if (!f) return;
      if (f.size > 5000000) { toast("الملف كبير جداً"); return; }
      var fr = new FileReader();
      fr.onload = function () { doRestore(String(fr.result || "")); };
      fr.onerror = function () { toast("تعذّرت قراءة الملف"); };
      fr.readAsText(f);
    };
    var bf = el("button", "chip", "📂 استرجاع من ملف");
    bf.onclick = function () { fl.click(); };
    var rr = el("div", "reader-tools");
    rr.appendChild(bf); rr.appendChild(fl);
    bk.appendChild(rr);
    var ta = el("textarea", "bk-ta");
    ta.placeholder = "أو الصق النسخة الاحتياطية هنا…";
    bk.appendChild(ta);
    var bp = el("button", "chip", "استرجاع من النص");
    bp.onclick = function () { if (ta.value.trim()) doRestore(ta.value); else toast("الصق النسخة أولاً"); };
    bk.appendChild(bp);
    viewEl.appendChild(bk);

    var about = el("section", "card");
    about.appendChild(el("h3", null, "ℹ️ عن التطبيق"));
    about.appendChild(el("p", "note",
      "أدعية وزيارات وأحاديث بمصادرها الشيعية. يعمل بدون إنترنت. " +
      "راجع النصوص والمصادر من الكتب المعتمدة عند الاعتماد عليها."));
    about.appendChild(el("p", "note",
      "هذا التطبيق غير ربحي ومجاني بالكامل، أُنشئ خدمةً لمحبّي أهل البيت (عليهم السلام) " +
      "وابتغاءً لوجه الله تعالى. لا إعلانات ولا اشتراكات ولا جمع بيانات، ويُمنع بيعه أو الاتجار به."));
    about.appendChild(el("p", "note",
      "الكتب المصوّرة في المكتبة محفوظة حقوق طباعتها لدور النشر وأصحابها، وهي للقراءة الشخصية فقط، " +
      "ولا يجوز نشرها أو توزيعها. وإن كنتَ صاحب حقٍّ وتودّ حذف كتابك فسنحذفه فوراً."));
    var hb2 = el("button", "chip", "⚙ تخصيص الصفحة الرئيسية"); hb2.onclick = function () { go({ type: "homeCfg" }); };
    var sb2 = el("button", "chip", "📤 شارك التطبيق مع غيرك"); sb2.style.marginRight = "8px";
    sb2.onclick = function () { elShareText("تطبيق «أدعية وزيارات» — أدعية وزيارات وأحاديث بمصادرها الشيعية، مجاني وبدون إعلانات.\nhttps://github.com/ghsanhsyn893-arch/duas-app/releases/latest"); };
    var ab2 = el("div"); ab2.style.marginTop = "10px"; ab2.appendChild(hb2); ab2.appendChild(sb2); about.appendChild(ab2);
    viewEl.appendChild(about);
  }

  /* ---------------- الإشعارات (أندرويد) ---------------- */
  function native() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  }
  function LN() {
    return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  }

  // أحاديث قصيرة للإشعارات (تُؤخذ من قسم الأحاديث)
  var QUOTES = [];
  function buildQuotes() {
    var ks = [];
    CATS.forEach(function (c) { if (c.id === "c7" || c.parent === "c7") ks = ks.concat(c.keys); });
    QUOTES = ks
      .map(function (k) { return { key: k, title: ITEMS[k].title, text: ITEMS[k].text, source: ITEMS[k].source }; });
  }
  buildQuotes();

  function parseTime(s) {
    var p = (s || "08:00").split(":");
    return { hour: parseInt(p[0], 10) || 0, minute: parseInt(p[1], 10) || 0 };
  }
  function quoteFor(dayNumber) {
    return QUOTES.length ? QUOTES[((dayNumber % QUOTES.length) + QUOTES.length) % QUOTES.length] : null;
  }
  function quoteBody(q) {
    return { body: q.text, largeBody: q.text + (q.source ? "\n📚 " + q.source : "") };
  }

  var scheduling = false, schedAgain = false;
  async function scheduleAll(askPermission) {
    if (!native()) {
      if (askPermission) toast("التذكيرات تعمل داخل تطبيق الأندرويد");
      return;
    }
    var ln = LN();
    if (!ln) return;
    if (scheduling) { schedAgain = true; return; }   // طلب جديد أثناء الجدولة: نعيدها بعد الانتهاء بآخر الإعدادات
    scheduling = true;
    try {
      var perm = await ln.checkPermissions();
      if (perm.display !== "granted") {
        perm = await ln.requestPermissions();
      }
      if (perm.display !== "granted") {
        if (askPermission) toast("فعّل إذن الإشعارات من إعدادات الهاتف");
        scheduling = false;
        if (schedAgain) { schedAgain = false; scheduleAll(false); }
        return;
      }

      try {
        if (ln.checkExactNotificationSetting) {
          var ex = await ln.checkExactNotificationSetting();
          if (ex && ex.exact_alarm !== "granted" && ln.changeExactNotificationSetting && askPermission) {
            // نسأل مرة واحدة فقط كل 7 أيام، وبطلب من المستخدم (لا عند فتح التطبيق)
            var lastAsk = 0;
            try { lastAsk = +localStorage.getItem("exactAsk") || 0; } catch (e) {}
            if (Date.now() - lastAsk > 7 * 86400000) {
              try { localStorage.setItem("exactAsk", String(Date.now())); } catch (e) {}
              toast("فعّل «المنبّهات والتذكيرات» ليصل التنبيه بالدقيقة");
              await ln.changeExactNotificationSetting();
            }
          }
        }
      } catch (e) {}

      var pending = await ln.getPending();
      if (pending.notifications && pending.notifications.length) {
        await ln.cancel({ notifications: pending.notifications.map(function (n) { return { id: n.id }; }) });
      }

      var list = [];
      function add(n) { n.channelId = "duas"; list.push(n); }

      // الأيام في كاباسيتور: 1 = الأحد ... 7 = السبت (الخميس 5، الجمعة 6)
      if (cfg.sabah.on) {
        var t1 = parseTime(cfg.sabah.time);
        add({ id: 1, title: "🌅 دعاء الصباح", body: "حان وقت دعاء الصباح",
          schedule: { on: { hour: t1.hour, minute: t1.minute }, allowWhileIdle: true }, extra: { key: "dua_sabah" } });
      }
      if (cfg.kumil.on) {
        var t2 = parseTime(cfg.kumil.time);
        add({ id: 2, title: "🌙 ليلة الجمعة", body: "حان وقت دعاء كميل",
          schedule: { on: { weekday: 5, hour: t2.hour, minute: t2.minute }, allowWhileIdle: true }, extra: { key: "dua_kumil" } });
      }
      if (cfg.nudba.on) {
        var t3 = parseTime(cfg.nudba.time);
        add({ id: 3, title: "🕌 صباح الجمعة", body: "حان وقت دعاء الندبة",
          schedule: { on: { weekday: 6, hour: t3.hour, minute: t3.minute }, allowWhileIdle: true }, extra: { key: "dua_nudba" } });
      }

      var now = new Date();

      // حديث يومي: نجدول 30 يوماً قادمة، وتُجدّد كل مرة يُفتح فيها التطبيق
      if (cfg.daily.on && QUOTES.length) {
        var td = parseTime(cfg.daily.time);
        for (var i = 0; i < 30; i++) {
          var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, td.hour, td.minute, 0);
          if (d <= now) continue;
          var q = quoteFor(Math.floor(d.getTime() / 86400000));
          var b = quoteBody(q);
          add({ id: 1000 + i, title: "📜 " + q.title, body: b.body, largeBody: b.largeBody,
            schedule: { at: d, allowWhileIdle: true }, extra: { key: q.key } });
        }
      }

      // تذكير الغياب: بعد 3 و7 و14 يوماً من آخر فتح
      if (cfg.away.on && QUOTES.length) {
        var ta = cfg.daily.on ? parseTime(cfg.daily.time) : { hour: 18, minute: 0 };
        [3, 7, 14].forEach(function (days, idx) {
          var d2 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, ta.hour, ta.minute, 0);
          var q2 = quoteFor(Math.floor(d2.getTime() / 86400000) + idx + 3);
          var b2 = quoteBody(q2);
          add({ id: 4 + idx, title: "🌿 اشتقنا لك", body: b2.body, largeBody: b2.largeBody,
            schedule: { at: d2, allowWhileIdle: true }, extra: { key: q2.key } });
        });
      }

      if (list.length) await ln.schedule({ notifications: list });
      if (askPermission) toast("تم حفظ التذكيرات");
    } catch (e) {
      if (askPermission) toast("تعذّر ضبط التذكيرات");
      try { console.error(e); } catch (x) {}
    }
    scheduling = false;
    if (schedAgain) { schedAgain = false; scheduleAll(false); }
  }

  async function setupNative() {
    if (!native()) return;
    var ln = LN();
    var AppPlugin = window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    try {
      if (ln && ln.createChannel) {
        await ln.createChannel({ id: "duas", name: "التذكيرات", description: "تذكيرات الأدعية والأحاديث",
          importance: 4, visibility: 1, vibration: true });
      }
    } catch (e) {}
    if (ln) {
      ln.addListener("localNotificationActionPerformed", function (ev) {
        var extra = (ev.notification && ev.notification.extra) || {};
        if (extra.key && ITEMS[extra.key]) {
          stack = [{ type: "home" }, { type: "item", key: extra.key }];
          render();
        }
      });
    }
    if (AppPlugin) {
      AppPlugin.addListener("backButton", function () {
        if (!goBack()) AppPlugin.exitApp();
      });
    }
    scheduleAll(false);
  }

  /* ---------------- تشغيل ---------------- */
  btnBack.onclick = goBack;
  btnSettings.onclick = function () {
    if (stack[stack.length - 1].type !== "settings") go({ type: "settings" });
  };

  /* ---------------- تحديث المحتوى من الإنترنت ---------------- */
  function checkUpdate(manual) {
    if (!window.fetch) { if (manual) toast("المتصفح لا يدعم التحديث"); return; }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, manual ? 30000 : 15000);
    if (manual) toast("جاري التحديث…");
    fetch(REMOTE_URL + "?t=" + Date.now(), { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        var cl = parseInt(r.headers.get("content-length") || "0", 10);
        if (cl > 12e6) throw new Error("too big");
        return r.text();
      })
      .then(function (txt) {
        if (txt.length > 12e6) throw new Error("too big");   // حد أقصى قبل التحليل
        return JSON.parse(txt);
      })
      .then(function (d) {
        clearTimeout(timer);
        if (!validData(d)) { if (manual) toast("الملف غير صالح"); return; }
        if (d.version <= VERSION) { if (manual) toast("المحتوى محدّث (نسخة " + VERSION + ")"); return; }
        applyData(d);
        try { localStorage.setItem("remoteData", JSON.stringify(d)); } catch (e) {}
        buildQuotes();
        buildIndex();
        var top = stack[stack.length - 1];
        if (top.type === "item" && !ITEMS[top.key]) stack = [{ type: "home" }];
        if (top.type === "cat" && !CATS.some(function (c) { return c.id === top.id; })) stack = [{ type: "home" }];
        render();
        scheduleAll(false);
        toast("تم تحديث المحتوى (نسخة " + d.version + ")");
      })
      .catch(function (e) { clearTimeout(timer); if (manual) toast("تعذّر التحديث: " + (e && e.message ? e.message : "اتصال")); });
  }

  applyTheme();
  applyFont();
  render();
  setupNative();
  checkUpdate(false);
  setTimeout(function () { if (!myBuild()) return; checkAppUpdate(function (u) { if (u && u.newer) toast("🆕 يتوفر تحديث للتطبيق — من الإعدادات ← تحديث التطبيق"); }); }, 6000);
  setTimeout(prefetchCovers, 2500);
  window.addEventListener("online", function () { setTimeout(prefetchCovers, 1000); });
})();
