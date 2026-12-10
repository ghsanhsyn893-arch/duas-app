/* Internet Archive books module — isolated from the existing dua reader. */
(function () {
  "use strict";

  var API = "https://archive.org";
  var page = 1;
  var rows = 20;
  var lastQuery = '("shia" OR "أهل البيت" OR "الشيعة")';
  var busy = false;
  var previousTitle = "أدعية وزيارات";

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === "className") node.className = attrs[key];
      else if (key === "hidden") node.hidden = !!attrs[key];
      else node.setAttribute(key, attrs[key]);
    });
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function safeIdentifier(value) {
    return typeof value === "string" && /^[A-Za-z0-9._-]{1,120}$/.test(value);
  }

  function showStatus(message, isError) {
    var status = document.getElementById("iaStatus");
    if (!status) return;
    status.textContent = message || "";
    status.classList.toggle("ia-error", !!isError);
  }

  function makeSearchUrl(query, pageNumber) {
    var params = new URLSearchParams();
    params.set("q", "(" + query + ") AND mediatype:texts");
    ["identifier", "title", "creator", "downloads"].forEach(function (field) {
      params.append("fl[]", field);
    });
    params.set("rows", String(rows));
    params.set("page", String(pageNumber));
    params.set("output", "json");
    return API + "/advancedsearch.php?" + params.toString();
  }

  function search(query, pageNumber) {
    return fetch(makeSearchUrl(query, pageNumber), {
      headers: { "Accept": "application/json" }
    }).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    }).then(function (data) {
      return {
        docs: data.response && Array.isArray(data.response.docs) ? data.response.docs : [],
        total: data.response && data.response.numFound ? data.response.numFound : 0
      };
    });
  }

  function getMetadata(identifier) {
    return fetch(API + "/metadata/" + encodeURIComponent(identifier), {
      headers: { "Accept": "application/json" }
    }).then(function (response) {
      if (!response.ok) throw new Error("تعذر جلب بيانات الكتاب (" + response.status + ")");
      return response.json();
    });
  }

  function renderBook(book) {
    var id = book.identifier;
    if (!safeIdentifier(id)) return null;

    var card = el("article", { className: "ia-book-card" });
    var cover = el("img", {
      className: "ia-cover",
      src: API + "/services/img/" + encodeURIComponent(id),
      alt: "غلاف " + (book.title || id),
      loading: "lazy"
    });
    cover.addEventListener("error", function () {
      cover.classList.add("ia-cover-missing");
      cover.removeAttribute("src");
      cover.alt = "لا تتوفر صورة الغلاف";
    });

    var title = el("h3", {}, Array.isArray(book.title) ? book.title.join("، ") : (book.title || id));
    var creator = el("p", { className: "ia-muted" },
      Array.isArray(book.creator) ? book.creator.join("، ") : (book.creator || "المؤلف غير محدد"));
    var downloads = el("p", { className: "ia-muted" }, "مرات التنزيل: " + (book.downloads || 0));
    var open = el("button", { type: "button", className: "ia-primary" }, "عرض صفحات الكتاب");
    open.addEventListener("click", function () { openBook(id, title.textContent); });

    card.appendChild(cover);
    card.appendChild(title);
    card.appendChild(creator);
    card.appendChild(downloads);
    card.appendChild(open);
    return card;
  }

  function openBook(identifier, fallbackTitle) {
    if (!safeIdentifier(identifier)) {
      showStatus("معرّف الكتاب غير صالح.", true);
      return;
    }

    var reader = document.getElementById("iaReader");
    var frame = document.getElementById("iaBookFrame");
    var heading = document.getElementById("iaReaderTitle");
    var details = document.getElementById("iaReaderDetails");
    var link = document.getElementById("iaDetailsLink");

    heading.textContent = fallbackTitle || identifier;
    details.textContent = "جارٍ جلب بيانات الكتاب...";
    link.href = API + "/details/" + encodeURIComponent(identifier);
    frame.src = "about:blank";
    reader.hidden = false;
    reader.scrollIntoView({ behavior: "smooth", block: "start" });

    getMetadata(identifier).then(function (data) {
      var files = Array.isArray(data.files) ? data.files : [];
      var lowerNames = files.map(function (f) { return String(f.name || "").toLowerCase(); });
      var hasPdf = lowerNames.some(function (name) { return /\.pdf$/.test(name); });
      var hasJp2 = lowerNames.some(function (name) { return /_jp2\.zip$/.test(name); });
      var meta = data.metadata || {};
      var count = meta.imagecount || meta.pages || meta.page_count || null;
      var labels = [];
      if (hasPdf) labels.push("PDF متوفر ضمن ملفات الأرشيف");
      if (hasJp2) labels.push("صور JP2 متوفرة");
      if (count) labels.push("عدد الصفحات المسجل: " + count);
      if (!labels.length) labels.push("عدد الصفحات غير محدد في البيانات الوصفية");
      details.textContent = labels.join(" • ");

      // Official Archive.org BookReader embed; page images are requested by the reader as needed.
      frame.src = API + "/embed/" + encodeURIComponent(identifier);
    }).catch(function (error) {
      details.textContent = "تعذر قراءة البيانات الوصفية؛ يمكن تجربة صفحة الكتاب مباشرة.";
      frame.src = API + "/embed/" + encodeURIComponent(identifier);
      showStatus(error.message || "حدث خطأ أثناء فتح الكتاب.", true);
    });
  }

  function loadResults(append) {
    if (busy) return;
    busy = true;
    var results = document.getElementById("iaResults");
    var more = document.getElementById("iaMore");
    if (!append) results.replaceChildren();
    more.disabled = true;
    showStatus("جارٍ البحث في Internet Archive...");

    search(lastQuery, page).then(function (result) {
      var fragment = document.createDocumentFragment();
      result.docs.forEach(function (book) {
        var card = renderBook(book);
        if (card) fragment.appendChild(card);
      });
      results.appendChild(fragment);
      showStatus(result.docs.length
        ? "تم العثور على " + result.total + " نتيجة. المعروض في هذه الصفحة: " + result.docs.length
        : "لم يتم العثور على كتب مطابقة.");
      more.hidden = result.docs.length < rows || page * rows >= result.total;
    }).catch(function (error) {
      showStatus("تعذر الاتصال بأرشيف الإنترنت. تحقق من الاتصال أو سياسة CORS. " +
        (error.message || ""), true);
      more.hidden = true;
    }).then(function () {
      busy = false;
      more.disabled = false;
    });
  }

  function buildPanel() {
    var panel = el("section", { id: "iaPanel", className: "ia-panel", hidden: true });
    var top = el("div", { className: "ia-panel-top" });
    var heading = el("div");
    heading.appendChild(el("h2", {}, "مكتبة Internet Archive"));
    heading.appendChild(el("p", { className: "ia-muted" }, "ابحث عن الكتب وافتح صفحاتها المصورة مباشرة من الأرشيف."));
    var close = el("button", { type: "button", className: "ia-secondary" }, "رجوع للتطبيق");
    close.addEventListener("click", function () {
      panel.hidden = true;
      document.getElementById("iaBookFrame").src = "about:blank";
      document.getElementById("title").textContent = previousTitle;
    });
    top.appendChild(heading);
    top.appendChild(close);

    var form = el("form", { id: "iaSearchForm", className: "ia-search" });
    var input = el("input", {
      id: "iaQuery", type: "search", dir: "auto",
      placeholder: "عنوان الكتاب أو المؤلف أو كلمة البحث",
      value: "الشيعة"
    });
    var submit = el("button", { type: "submit", className: "ia-primary" }, "بحث");
    form.appendChild(input);
    form.appendChild(submit);

    var status = el("p", { id: "iaStatus", className: "ia-status", role: "status", "aria-live": "polite" });
    var results = el("div", { id: "iaResults", className: "ia-results" });
    var more = el("button", { id: "iaMore", type: "button", className: "ia-secondary", hidden: true }, "عرض المزيد");
    more.addEventListener("click", function () { page += 1; loadResults(true); });

    var reader = el("section", { id: "iaReader", className: "ia-reader", hidden: true });
    var readerTop = el("div", { className: "ia-reader-top" });
    var readerHeading = el("div");
    readerHeading.appendChild(el("h3", { id: "iaReaderTitle" }, "قارئ الكتاب"));
    readerHeading.appendChild(el("p", { id: "iaReaderDetails", className: "ia-muted" }));
    var detailsLink = el("a", { id: "iaDetailsLink", href: API, target: "_blank", rel: "noopener noreferrer" }, "صفحة الكتاب في الأرشيف");
    var hideReader = el("button", { type: "button", className: "ia-secondary" }, "إغلاق");
    hideReader.addEventListener("click", function () {
      reader.hidden = true;
      document.getElementById("iaBookFrame").src = "about:blank";
    });
    readerTop.appendChild(readerHeading);
    readerTop.appendChild(detailsLink);
    readerTop.appendChild(hideReader);
    var frameWrap = el("div", { className: "ia-frame-wrap" });
    var frame = el("iframe", {
      id: "iaBookFrame",
      title: "عارض صفحات الكتاب من Internet Archive",
      loading: "lazy",
      allow: "fullscreen",
      allowfullscreen: "allowfullscreen",
      referrerpolicy: "no-referrer"
    });
    frameWrap.appendChild(frame);
    reader.appendChild(readerTop);
    reader.appendChild(frameWrap);
    reader.appendChild(el("p", { className: "ia-note" },
      "العارض الرسمي يحمّل صور الصفحات عند التنقل. توفر الصفحات يعتمد على حقوق الكتاب وملفات المسح التي أتاحها الأرشيف."));

    panel.appendChild(top);
    panel.appendChild(form);
    panel.appendChild(status);
    panel.appendChild(results);
    panel.appendChild(more);
    panel.appendChild(reader);
    document.body.appendChild(panel);

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var value = input.value.trim();
      if (!value) {
        lastQuery = '"shia" OR "أهل البيت" OR "الشيعة"';
      } else {
        // Escape Archive Search special syntax in user-entered plain text.
        lastQuery = '"' + value.replace(/\\/g, " ").replace(/["():]/g, " ").replace(/\s+/g, " ").trim() + '"';
      }
      page = 1;
      loadResults(false);
    });
  }

  function init() {
    var header = document.getElementById("bar");
    if (!header || document.getElementById("btnArchiveBooks")) return;
    var button = el("button", {
      id: "btnArchiveBooks", type: "button", className: "icon",
      "aria-label": "مكتبة الكتب المصورة", title: "مكتبة الكتب المصورة"
    }, "▤");
    button.addEventListener("click", function () {
      var panel = document.getElementById("iaPanel");
      if (!panel) return;
      previousTitle = document.getElementById("title").textContent;
      panel.hidden = false;
      document.getElementById("title").textContent = "مكتبة الكتب المصورة";
      if (!panel.dataset.loaded) {
        panel.dataset.loaded = "1";
        loadResults(false);
      }
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    header.insertBefore(button, document.getElementById("btnSettings"));
    buildPanel();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}());
