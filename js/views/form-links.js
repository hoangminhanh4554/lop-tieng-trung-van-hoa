(function (global) {
  "use strict";

  var DONE_LINKS_KEY = "cch_done_form_links_v1";

  function getDoneLinks() {
    try {
      var raw = global.localStorage.getItem(DONE_LINKS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_err) {
      return {};
    }
  }

  function saveDoneLinks(map) {
    try {
      global.localStorage.setItem(DONE_LINKS_KEY, JSON.stringify(map));
    } catch (_err) {
      // Bỏ qua
    }
  }

  function getCategoryBadgeClass(cat) {
    if (cat === "Bài kiểm tra nhỏ") return "badge-cinnabar";
    if (cat === "Bài tập trong Giáo trình") return "badge-jade";
    if (cat === "Bài tập đánh máy") return "badge-gold";
    if (cat === "Ôn tập ngữ pháp") return "badge-indigo";
    return "badge-neutral";
  }

  /**
   * Chuyển chuỗi bài thu âm như "8-1, 8-3, 8-5" thành gợi ý tên file mp3 ("08_01.mp3, 08_03.mp3, 08_05.mp3").
   */
  function formatAudioTrackHint(audioTask) {
    if (!audioTask) return "";
    var matches = String(audioTask).match(/\d+\s*-\s*\d+/g);
    if (!matches || !matches.length) return "";
    var tracks = matches.map(function (pair) {
      var parts = pair.split("-");
      var l = String(parts[0].trim()).padStart(2, "0");
      var t = String(parts[1].trim()).padStart(2, "0");
      return l + "_" + t + ".mp3";
    });
    return "Tệp: " + tracks.join(", ");
  }

  function renderFormLinks(container, data) {
    var B = global.ClassBilingual;
    var payload = data.formLinks || {};
    var audioSources = payload.audioSources || {};
    var sharedLinks = payload.sharedLinks || [];
    var lessons = payload.lessons || [];
    var doneMap = getDoneLinks();

    var state = {
      book: "all",
      category: "all",
      onlyPending: false,
      query: ""
    };

    var totalLinksCount = 0;
    var categories = [];
    lessons.forEach(function (ls) {
      (ls.links || []).forEach(function (lnk) {
        totalLinksCount++;
        if (lnk.category && categories.indexOf(lnk.category) === -1) {
          categories.push(lnk.category);
        }
      });
    });

    function toggleLinkDone(linkId) {
      if (doneMap[linkId]) delete doneMap[linkId];
      else doneMap[linkId] = true;
      saveDoneLinks(doneMap);
      renderLessons();
    }

    function renderLessons() {
      var doneCount = 0;
      lessons.forEach(function (ls) {
        (ls.links || []).forEach(function (lnk) {
          if (doneMap[lnk.id]) doneCount++;
        });
      });

      var statsEl = document.getElementById("fl-progress-label");
      if (statsEl) {
        statsEl.textContent =
          "Tổng hợp " +
          lessons.length +
          " bài học (Q1 & Q2) · " +
          totalLinksCount +
          " link bài tập · Đã đánh dấu xong " +
          doneCount +
          " / " +
          totalLinksCount +
          " link.";
      }

      var qNorm = B.normalizeSearch(state.query);
      var filtered = lessons.filter(function (ls) {
        if (state.book !== "all" && ls.book !== state.book) return false;

        var lsLinks = ls.links || [];
        if (state.category !== "all") {
          var hasCat = lsLinks.some(function (l) {
            return l.category === state.category;
          });
          if (!hasCat) return false;
        }

        if (state.onlyPending) {
          var hasPending = lsLinks.some(function (l) {
            return !doneMap[l.id];
          });
          if (!hasPending) return false;
        }

        if (qNorm) {
          var linkText = lsLinks
            .map(function (l) {
              return l.label + " " + l.category;
            })
            .join(" ");
          var hay = B.normalizeSearch(
            [ls.book, ls.lesson, ls.deadline, ls.note, ls.audioTask, ls.otherTask, linkText].join(" ")
          );
          if (hay.indexOf(qNorm) === -1) return false;
        }
        return true;
      });

      var gridEl = document.getElementById("fl-lessons-grid");
      if (!gridEl) return;

      if (!filtered.length) {
        gridEl.innerHTML =
          '<div class="empty-state" style="grid-column:1 / -1;"><strong>Không có bài học nào khớp bộ lọc</strong><p style="margin:6px 0 0;">Thử xóa từ khóa tìm kiếm hoặc chọn "Tất cả".</p></div>';
        return;
      }

      gridEl.innerHTML = filtered
        .map(function (ls) {
          var bookBadge = ls.book === "Q1" ? "badge-cinnabar" : "badge-jade";
          var bookAudioUrl = audioSources[ls.book] || "";
          var links = (ls.links || []).filter(function (l) {
            if (state.category !== "all" && l.category !== state.category) return false;
            if (state.onlyPending && doneMap[l.id]) return false;
            return true;
          });

          var linksHtml = links.length
            ? '<div class="fl-link-list">' +
              links
                .map(function (lnk) {
                  var isDone = Boolean(doneMap[lnk.id]);
                  return (
                    '<div class="fl-link-row ' + (isDone ? "is-done" : "") + '">' +
                    '  <button type="button" class="fl-tick-btn ' + (isDone ? "is-checked" : "") + '" data-fl-tick="' + B.escapeHtml(lnk.id) + '" title="Đánh dấu đã nộp link này" data-cursor="Xong">' +
                    (isDone ? "✓" : "") +
                    "  </button>" +
                    '  <div class="fl-link-meta">' +
                    '    <span class="badge ' + getCategoryBadgeClass(lnk.category) + '" style="font-size:0.7rem;">' + B.escapeHtml(lnk.category) + "</span>" +
                    '    <span class="fl-link-name">' + B.escapeHtml(lnk.label) + "</span>" +
                    "  </div>" +
                    '  <a href="' + B.escapeHtml(lnk.url) + '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="padding:6px 12px;" data-cursor="Mở Form">Mở link ↗</a>' +
                    "</div>"
                  );
                })
                .join("") +
              "</div>"
            : '<p style="margin:4px 0 0; font-size:0.85rem; color:var(--ink-muted);">Chưa có link Google Form cho mục đang lọc.</p>';

          var trackHint = formatAudioTrackHint(ls.audioTask);
          var audioHtml = "";
          if (ls.audioTask && bookAudioUrl) {
            audioHtml =
              '<div class="fl-audio-strip">' +
              '  <div>' +
              '    <strong>🎧 Bài nghe / Thu âm:</strong> ' + B.escapeHtml(ls.audioTask) +
              (trackHint ? '<div style="font-size:0.77rem; color:var(--ink-muted);">' + B.escapeHtml(trackHint) + "</div>" : "") +
              "  </div>" +
              '  <a href="' + B.escapeHtml(bookAudioUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" style="padding:5px 11px; font-size:0.78rem;" data-cursor="Nghe">Mở File nghe ' + B.escapeHtml(ls.book) + " ↗</a>" +
              "</div>";
          } else if (bookAudioUrl) {
            audioHtml =
              '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
              '  <span style="font-size:0.8rem; color:var(--ink-muted);">Luyện nghe bổ sung theo ' + (ls.book === "Q1" ? "Quyển 1" : "Quyển 2") + "</span>" +
              '  <a href="' + B.escapeHtml(bookAudioUrl) + '" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem; font-weight:700; color:var(--jade); text-decoration:none;" data-cursor="Nghe">🎧 File nghe ' + B.escapeHtml(ls.book) + " ↗</a>" +
              "</div>";
          }

          var extras = [];
          if (ls.otherTask) extras.push("<strong>Khác:</strong> " + B.escapeHtml(ls.otherTask));
          if (ls.note) extras.push("<strong>Ghi chú:</strong> " + B.escapeHtml(ls.note));

          return (
            '<article class="surface-card fl-lesson-card">' +
            "  <div>" +
            '    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">' +
            '      <div style="display:flex; align-items:center; gap:8px;">' +
            '        <span class="badge ' + bookBadge + '">' + (ls.book === "Q1" ? "Quyển 1" : "Quyển 2") + "</span>" +
            '        <h2 style="margin:0; font-size:1.12rem;">' + B.escapeHtml(ls.lesson) + "</h2>" +
            "      </div>" +
            (ls.deadline
              ? '<span style="font-size:0.78rem; color:var(--ink-muted);">Hạn: <strong style="color:var(--cinnabar);">' + B.escapeHtml(ls.deadline) + "</strong></span>"
              : '<span style="font-size:0.78rem; color:var(--ink-muted);">Theo tiến độ lớp</span>') +
            "    </div>" +
            linksHtml +
            "  </div>" +
            (audioHtml || extras.length
              ? '<div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--border-soft); font-size:0.83rem; color:var(--ink-secondary); display:flex; flex-direction:column; gap:6px;">' +
                audioHtml +
                extras
                  .map(function (line) {
                    return "<div>" + line + "</div>";
                  })
                  .join("") +
                "</div>"
              : "") +
            "</article>"
          );
        })
        .join("");

      gridEl.querySelectorAll("[data-fl-tick]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          toggleLinkDone(btn.getAttribute("data-fl-tick"));
        });
      });
    }

    var sharedHtml = sharedLinks
      .map(function (item) {
        var isAudio = (item.badge || "").indexOf("Audio") === 0;
        var badgeClass = isAudio ? "badge-jade" : "badge-gold";
        return (
          '<a href="' + B.escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer" class="surface-card is-interactive" style="text-decoration:none; color:inherit; padding:16px 18px; display:flex; flex-direction:column; justify-content:space-between; gap:8px;" data-cursor="Mở">' +
          "  <div>" +
          '    <span class="badge ' + badgeClass + '">' + B.escapeHtml(item.badge) + "</span>" +
          '    <h3 style="margin:8px 0 4px; font-size:0.98rem;">' + B.escapeHtml(item.title) + "</h3>" +
          '    <p style="margin:0; font-size:0.84rem; color:var(--ink-secondary);">' + B.escapeHtml(item.description) + "</p>" +
          "  </div>" +
          '  <span style="font-size:0.82rem; font-weight:700; color:var(--cinnabar);">Mở liên kết ↗</span>' +
          "</a>"
        );
      })
      .join("");

    container.innerHTML =
      '<div class="container">' +
      '  <div class="section-head" style="margin-bottom:16px;">' +
      "    <div>" +
      '      <h1 class="section-title" style="font-size:1.8rem;">Bài tập Link, Google Form &amp; File nghe <span class="zh-display">在线作业链接</span></h1>' +
      '      <p class="section-desc" id="fl-progress-label"></p>' +
      "    </div>" +
      '    <a href="#homework" class="btn btn-secondary btn-sm" data-cursor="Thông báo">Xem Thông báo bài tập →</a>' +
      "  </div>" +
      '  <div class="grid-3" style="margin-bottom:20px;">' +
      sharedHtml +
      "  </div>" +
      '  <div class="toolbar">' +
      '    <div class="search-box">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '      <input type="search" id="fl-search-input" class="input-field" placeholder="Tìm Bài 1..15, BTGT, thu âm, hạn nộp..." />' +
      "    </div>" +
      '    <div class="filter-pills" id="fl-book-pills">' +
      '      <button type="button" class="filter-pill is-active" data-book="all">Tất cả (Q1 &amp; Q2)</button>' +
      '      <button type="button" class="filter-pill" data-book="Q1">Quyển 1</button>' +
      '      <button type="button" class="filter-pill" data-book="Q2">Quyển 2</button>' +
      '      <button type="button" class="filter-pill" data-pending="true" id="fl-pending-btn">Chưa làm</button>' +
      "    </div>" +
      '    <select id="fl-cat-select" class="select-field" style="width:auto;" aria-label="Lọc theo loại bài tập">' +
      '      <option value="all">Mọi loại bài tập</option>' +
      categories
        .map(function (c) {
          return '<option value="' + B.escapeHtml(c) + '">' + B.escapeHtml(c) + "</option>";
        })
        .join("") +
      "    </select>" +
      "  </div>" +
      '  <div class="grid-2" id="fl-lessons-grid"></div>' +
      "</div>";

    var searchInput = document.getElementById("fl-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value;
        renderLessons();
      });
    }

    container.querySelectorAll("#fl-book-pills [data-book]").forEach(function (pill) {
      pill.addEventListener("click", function () {
        container.querySelectorAll("#fl-book-pills [data-book]").forEach(function (p) {
          p.classList.remove("is-active");
        });
        pill.classList.add("is-active");
        state.book = pill.getAttribute("data-book");
        renderLessons();
      });
    });

    var pendingBtn = document.getElementById("fl-pending-btn");
    if (pendingBtn) {
      pendingBtn.addEventListener("click", function () {
        state.onlyPending = !state.onlyPending;
        pendingBtn.classList.toggle("is-active", state.onlyPending);
        renderLessons();
      });
    }

    var catSelect = document.getElementById("fl-cat-select");
    if (catSelect) {
      catSelect.addEventListener("change", function () {
        state.category = catSelect.value;
        renderLessons();
      });
    }

    renderLessons();
  }

  global.ClassFormLinksView = {
    render: renderFormLinks
  };
})(window);
