/* Standalone Internet Archive library tab for duas-app. */
(function () {
  "use strict";

  var API = "https://archive.org";
  var cache = new Map();
  var activeFrame = null;
  var page = 1;
  var pageSize = 20;
  var lastQuery = '("shia" OR "أهل البيت" OR "الشيعة")';
  var busy = false;

  function requestJSON(url, ttl) {
    var old = cache.get(url);
    if (old && Date.now() - old.time < ttl) return Promise.resolve(old.value);
    return fetch(url, { headers: { Accept: "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (value) {
      cache.set(url, { value: value, time: Date.now() });
      return value;
    });
  }

  function searchBooks(query, pageNo) {
    var p = new URLSearchParams();
    p.set("q", "(" + query + ") AND mediatype:texts");
    ["identifier", "title", "creator", "downloads"].forEach(function (x) { p.append("fl[]", x); });
    p.set("rows", String(pageSize));
    p.set("page", String(pageNo));
    p.set("output", "json");
    return requestJSON(API + "/advancedsearch.php?" + p.toString(), 5 * 60 * 1000)
      .then(function (data) {
        var response = data.response || {};
        return { docs: Array.isArray(response.docs) ? response.docs : [], total: response.numFound || 0 };
      });
  }

  function getMetadata(id) {
    return requestJSON(API + "/metadata/" + encodeURIComponent(id), 10 * 60 * 1000);
  }

  function node(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function setStatus(status, message, error) {
    status.textContent = message || "";
    status.classList.toggle("ia-error", !!error);
  }

  function plainQuery(value) {
    return '"' + value.replace(/\\/g, " ").replace(/["():]/g, " ")
      .replace(/\s+/g, " ").trim() + '"';
  }

  function cleanup() {
    if (activeFrame) {
      activeFrame.src = "about:blank";
      activeFrame = null;
    }
    busy = false;
  }

  function renderArchiveBooks(view, titleElement) {
    cleanup();
    titleElement.textContent = "المكتبة";

    var panel = node("section", "ia-panel");
    var intro = node("div", "ia-intro");
    intro.appendChild(node("h2", "", "مكتبة الكتب المصوّرة"));
    intro.appendChild(node("p", "ia-muted",
      "ابحث عن الكتب المتاحة في Internet Archive واقرأ صفحاتها من العارض الرسمي."));
    panel.appendChild(intro);

    var form = node("form", "ia-search");
    var input = node("input", "ia-query");
    input.type = "search";
    input.dir = "auto";
    input.placeholder = "عنوان الكتاب أو المؤلف أو كلمة البحث";
    input.value = "الشيعة";
    var submit = node("button", "ia-primary", "بحث");
    submit.type = "submit";
    form.appendChild(input);
    form.appendChild(submit);
    panel.appendChild(form);

    var status = node("p", "ia-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    panel.appendChild(status);

    var results = node("div", "ia-results");
    panel.appendChild(results);

    var more = node("button", "ia-secondary ia-more", "عرض المزيد");
    more.type = "button";
    more.hidden = true;
    panel.appendChild(more);

    var reader = node("section", "ia-reader");
    reader.hidden = true;
    var readerHead = node("div", "ia-reader-head");
    var readerInfo = node("div", "ia-reader-info");
    var readerTitle = node("h3", "", "قارئ الكتاب");
    var readerMeta = node("p", "ia-muted", "");
    readerInfo.appendChild(readerTitle);
    readerInfo.appendChild(readerMeta);
    var actions = node("div", "ia-reader-actions");
    var detailsLink = node("a", "", "صفحة الكتاب في الأرشيف");
    detailsLink.target = "_blank";
    detailsLink.rel = "noopener noreferrer";
    var close = node("button", "ia-secondary", "إغلاق القارئ");
    close.type = "button";
    actions.appendChild(detailsLink);
    actions.appendChild(close);
    readerHead.appendChild(readerInfo);
    readerHead.appendChild(actions);
    reader.appendChild(readerHead);

    var frameWrap = node("div", "ia-frame-wrap");
    var frame = node("iframe", "");
    frame.title = "عارض صفحات الكتاب من Internet Archive";
    frame.loading = "lazy";
    frame.allow = "fullscreen";
    frame.setAttribute("allowfullscreen", "");
    frame.referrerPolicy = "no-referrer";
    frameWrap.appendChild(frame);
    reader.appendChild(frameWrap);
    reader.appendChild(node("p", "ia-note",
      "تُطلب صور الصفحات عند التنقل داخل BookReader. يعتمد توفر الصفحات على ملفات المسح وحقوق الوصول لكل كتاب."));
    panel.appendChild(reader);
    view.appendChild(panel);

    activeFrame = frame;

    function openBook(book) {
      reader.hidden = false;
      readerTitle.textContent = Array.isArray(book.title) ? book.title.join("، ") : (book.title || book.identifier);
      readerMeta.textContent = "جارٍ جلب بيانات الكتاب...";
      detailsLink.href = API + "/details/" + encodeURIComponent(book.identifier);
      frame.src = "about:blank";
      reader.scrollIntoView({ behavior: "smooth", block: "start" });

      getMetadata(book.identifier).then(function (data) {
        if (activeFrame !== frame) return;
        var files = Array.isArray(data.files) ? data.files : [];
        var names = files.map(function (f) { return String(f.name || "").toLowerCase(); });
        var formats = [];
        if (names.some(function (n) { return /\.pdf$/.test(n); })) formats.push("PDF متوفر");
        if (names.some(function (n) { return /_jp2\.zip$/.test(n); })) formats.push("صور JP2 متوفرة");
        var md = data.metadata || {};
        var count = md.imagecount || md.pages || md.page_count;
        if (count) formats.push("عدد الصفحات المسجل: " + count);
        if (!formats.length) formats.push("عدد الصفحات غير محدد في البيانات الوصفية");
        readerMeta.textContent = (md.creator || "المؤلف غير محدد") + " • " + formats.join(" • ");
        frame.src = API + "/embed/" + encodeURIComponent(book.identifier);
      }).catch(function () {
        if (activeFrame !== frame) return;
        readerMeta.textContent = "تعذّر جلب البيانات الوصفية؛ نحاول فتح العارض مباشرة.";
        frame.src = API + "/embed/" + encodeURIComponent(book.identifier);
      });
    }

    function drawResults(append) {
      if (busy) return;
      busy = true;
      more.disabled = true;
      if (!append) results.replaceChildren();
      setStatus(status, "جارٍ البحث في Internet Archive...");
      searchBooks(lastQuery, page).then(function (data) {
        var fragment = document.createDocumentFragment();
        data.docs.forEach(function (book) {
          if (!book.identifier || !/^[A-Za-z0-9._-]{1,120}$/.test(book.identifier)) return;
          var card = node("article", "ia-book-card");
          var cover = node("img", "ia-cover");
          cover.src = API + "/services/img/" + encodeURIComponent(book.identifier);
          cover.alt = "غلاف " + (book.title || book.identifier);
          cover.loading = "lazy";
          cover.onerror = function () {
            cover.removeAttribute("src");
            cover.classList.add("ia-cover-missing");
            cover.alt = "لا تتوفر صورة الغلاف";
          };
          var title = node("h3", "", Array.isArray(book.title) ? book.title.join("، ") : (book.title || book.identifier));
          var author = node("p", "ia-muted", Array.isArray(book.creator) ? book.creator.join("، ") : (book.creator || "المؤلف غير محدد"));
          var button = node("button", "ia-primary", "قراءة الكتاب");
          button.type = "button";
          button.addEventListener("click", function () { openBook(book); });
          card.appendChild(cover);
          card.appendChild(title);
          card.appendChild(author);
          card.appendChild(button);
          fragment.appendChild(card);
        });
        results.appendChild(fragment);
        setStatus(status, data.docs.length
          ? "عدد النتائج: " + data.total + " — المعروض هنا: " + data.docs.length
          : "لم يتم العثور على كتب مطابقة.");
        more.hidden = data.docs.length < pageSize || page * pageSize >= data.total;
      }).catch(function (error) {
        setStatus(status,
          "تعذّر الاتصال بأرشيف الإنترنت. تحقق من الاتصال أو إعدادات CORS. " + (error.message || ""),
          true);
        more.hidden = true;
      }).then(function () {
        busy = false;
        more.disabled = false;
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      lastQuery = input.value.trim()
        ? plainQuery(input.value.trim())
        : '"shia" OR "أهل البيت" OR "الشيعة"';
      page = 1;
      drawResults(false);
    });
    more.addEventListener("click", function () {
      page += 1;
      drawResults(true);
    });
    close.addEventListener("click", function () {
      frame.src = "about:blank";
      reader.hidden = true;
    });

    drawResults(false);
  }

  window.renderArchiveBooks = renderArchiveBooks;
  window.cleanupArchiveBooks = cleanup;
}());
