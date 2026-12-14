(function (global) {
  "use strict";

  var appData = null;

  function loadJsonWithFallback(url, fallbackValue) {
    if (global.location.protocol === "file:") {
      return Promise.resolve(fallbackValue);
    }
    return fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error("Failed to load " + url);
        return res.json();
      })
      .catch(function () {
        return fallbackValue;
      });
  }

  function loadAllData() {
    var bundled = global.CHINESE_CLASS_DATA || {};
    return Promise.all([
      loadJsonWithFallback("data/class-info.json", bundled.classInfo),
      loadJsonWithFallback("data/folders.json", bundled.folders),
      loadJsonWithFallback("data/members.json", bundled.members),
      loadJsonWithFallback("data/homework.json", bundled.homework),
      loadJsonWithFallback("data/form-links.json", bundled.formLinks),
      loadJsonWithFallback("data/notices.json", bundled.notices),
      loadJsonWithFallback("data/review-bank.json", bundled.reviewBank)
    ]).then(function (results) {
      return {
        classInfo: results[0] || {},
        folders: results[1] || [],
        members: results[2] || [],
        homework: results[3] || [],
        formLinks: results[4] || { sharedLinks: [], lessons: [] },
        notices: results[5] || [],
        reviewBank: results[6] || { lessons: [], speakingGenerator: { topics: [], grammarRules: [] } }
      };
    });
  }

  function parseRoute() {
    var raw = (global.location.hash || "#home").replace(/^#/, "");
    var parts = raw.split("/");
    var route = parts[0] || "home";
    var param = parts[1] || "";
    if (["home", "about", "homework", "form-links", "notices", "schedule", "review", "folders", "dictionary", "members"].indexOf(route) === -1) {
      route = "home";
    }
    return { route: route, param: param };
  }

  function updateActiveNav(route) {
    document.querySelectorAll("[data-route]").forEach(function (link) {
      link.classList.toggle("is-active", link.getAttribute("data-route") === route);
    });
  }

  function renderCurrentRoute() {
    if (!appData) return;
    var parsed = parseRoute();
    var appEl = document.getElementById("app");
    if (!appEl) return;

    updateActiveNav(parsed.route);

    // Kích hoạt lại animation chuyển trang nhẹ nhàng
    appEl.style.animation = "none";
    void appEl.offsetWidth;
    appEl.style.animation = "";

    if (parsed.route === "about") {
      global.ClassAboutView.render(appEl, appData);
    } else if (parsed.route === "homework") {
      global.ClassHomeworkView.render(appEl, appData);
    } else if (parsed.route === "form-links") {
      global.ClassFormLinksView.render(appEl, appData);
    } else if (parsed.route === "notices") {
      global.ClassNoticesView.render(appEl, appData);
    } else if (parsed.route === "schedule") {
      global.ClassScheduleView.render(appEl, appData);
    } else if (parsed.route === "review") {
      global.ClassReviewView.render(appEl, appData, parsed.param);
    } else if (parsed.route === "folders") {
      global.ClassFoldersView.render(appEl, appData, parsed.param);
    } else if (parsed.route === "dictionary") {
      global.ClassDictionaryView.render(appEl, appData, parsed.param);
    } else if (parsed.route === "members") {
      global.ClassMembersView.render(appEl, appData);
    } else {
      global.ClassHomeView.render(appEl, appData);
    }

    global.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initPinyinToggle() {
    var btn = document.getElementById("pinyin-toggle");
    if (!btn) return;

    var saved = global.localStorage.getItem("cch_show_pinyin");
    var showPinyin = saved === null ? true : saved === "true";

    function applyState() {
      document.body.classList.toggle("hide-pinyin", !showPinyin);
      btn.classList.toggle("is-active", showPinyin);
      btn.setAttribute("aria-pressed", String(showPinyin));
    }

    applyState();
    btn.addEventListener("click", function () {
      showPinyin = !showPinyin;
      global.localStorage.setItem("cch_show_pinyin", String(showPinyin));
      applyState();
    });
  }

  function initMobileMenu() {
    var btn = document.getElementById("mobile-menu-btn");
    var drawer = document.getElementById("mobile-drawer");
    if (!btn || !drawer) return;

    function closeDrawer() {
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      btn.setAttribute("aria-expanded", "false");
    }

    btn.addEventListener("click", function () {
      var isOpen = drawer.classList.toggle("is-open");
      drawer.setAttribute("aria-hidden", String(!isOpen));
      btn.setAttribute("aria-expanded", String(isOpen));
    });

    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeDrawer);
    });
  }

  function openQuickSearchModal() {
    if (!appData) return;
    var B = global.ClassBilingual;
    var allDocs = [];
    (appData.folders || []).forEach(function (root) {
      allDocs = allDocs.concat(global.ClassFoldersView.collectDocsRecursive(root, []));
    });
    var members = appData.members || [];
    var homeworks = global.ClassHomeworkView
      ? global.ClassHomeworkView.getCurrentList(appData.homework || [])
      : appData.homework || [];

    var html =
      '<h2 style="margin:0 0 12px; font-size:1.25rem;">Tìm kiếm nhanh · <span class="zh-display" style="color:var(--cinnabar);">快速搜索</span></h2>' +
      '<div class="search-box" style="margin-bottom:14px;">' +
      '  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '  <input type="search" id="global-quick-search-input" class="input-field" placeholder="Nhập tên tài liệu, chữ Hán, Pinyin hoặc tên thành viên..." />' +
      "</div>" +
      '<div id="global-quick-search-results" style="display:flex; flex-direction:column; gap:10px;"></div>';

    global.ClassModal.open(html, {
      ariaLabel: "Tìm kiếm nhanh",
      onMount: function (modalRoot) {
        var input = modalRoot.querySelector("#global-quick-search-input");
        var resultsEl = modalRoot.querySelector("#global-quick-search-results");

        function renderResults(query) {
          var qNorm = B.normalizeSearch(query);
          var matchedDocs = allDocs
            .filter(function (e) {
              if (!qNorm) return true;
              var d = e.doc;
              return B.normalizeSearch([d.title.vi, d.title.zh, d.title.pinyin, d.summary].join(" ")).indexOf(qNorm) !== -1;
            })
            .slice(0, 4);

          var matchedMembers = members
            .filter(function (m) {
              if (!qNorm) return true;
              return B.normalizeSearch([m.nameVi, m.nameZh, m.pinyin, m.role, m.group].join(" ")).indexOf(qNorm) !== -1;
            })
            .slice(0, 3);

          var matchedHw = homeworks
            .filter(function (hw) {
              if (!qNorm) return false;
              return B.normalizeSearch([hw.title.vi, hw.title.zh, hw.title.pinyin, hw.subject].join(" ")).indexOf(qNorm) !== -1;
            })
            .slice(0, 3);

          if (!matchedDocs.length && !matchedMembers.length && !matchedHw.length && !qNorm) {
            resultsEl.innerHTML = '<div class="empty-state" style="padding:22px;">Không tìm thấy kết quả phù hợp.</div>';
            return;
          }

          var out = "";
          if (qNorm) {
            out += '<strong style="font-size:0.8rem; color:var(--ink-muted); text-transform:uppercase;">Tra Từ điển Trực tiếp</strong>';
            out +=
              '<a href="#dictionary/' +
              encodeURIComponent(query.trim()) +
              '" class="surface-card is-interactive" style="padding:12px 14px; text-align:left; text-decoration:none; color:inherit;" data-modal-close data-cursor="Tra ngay">' +
              'Tra trực tiếp "<strong style="color:var(--cinnabar);">' + B.escapeHtml(query.trim()) + '</strong>" trong Từ điển Tiếng Trung →' +
              "</a>";
          }

          if (matchedHw.length) {
            out += '<strong style="font-size:0.8rem; color:var(--ink-muted); text-transform:uppercase; margin-top:6px;">Bài tập về nhà</strong>';
            out += matchedHw
              .map(function (hw) {
                return (
                  '<a href="#homework" class="surface-card is-interactive" style="padding:12px 14px; text-align:left; text-decoration:none; color:inherit;" data-modal-close data-cursor="Bài tập">' +
                  "<strong>" + B.escapeHtml(hw.title.vi) + "</strong> · <span class='badge badge-cinnabar'>" + B.escapeHtml(hw.dueDate) + "</span>" +
                  "</a>"
                );
              })
              .join("");
          }
          if (matchedDocs.length) {
            out += '<strong style="font-size:0.8rem; color:var(--ink-muted); text-transform:uppercase;">Tài liệu trong thư mục</strong>';
            out += matchedDocs
              .map(function (entry) {
                return (
                  '<button type="button" class="surface-card is-interactive" style="padding:12px 14px; text-align:left; font-family:inherit;" data-quick-doc="' +
                  B.escapeHtml(entry.doc.id) +
                  '" data-cursor="Xem">' +
                  "<strong>" + B.escapeHtml(entry.doc.title.vi) + "</strong>" +
                  '<div style="font-size:0.82rem; color:var(--cinnabar);">' + B.renderBilingualMeta(entry.doc.title.zh, entry.doc.title.pinyin) + "</div>" +
                  "</button>"
                );
              })
              .join("");
          }

          if (matchedMembers.length) {
            out += '<strong style="font-size:0.8rem; color:var(--ink-muted); text-transform:uppercase; margin-top:6px;">Thành viên lớp</strong>';
            out += matchedMembers
              .map(function (m) {
                return (
                  '<button type="button" class="surface-card is-interactive" style="padding:12px 14px; text-align:left; font-family:inherit;" data-quick-member="' +
                  B.escapeHtml(m.id) +
                  '" data-cursor="Hồ sơ">' +
                  "<strong>" + B.escapeHtml(m.nameVi) + "</strong> · <span class='badge badge-neutral'>" + B.escapeHtml(m.role) + "</span>" +
                  '<div style="font-size:0.82rem; color:var(--cinnabar);">' + B.renderBilingualMeta(m.nameZh, m.pinyin) + "</div>" +
                  "</button>"
                );
              })
              .join("");
          }

          resultsEl.innerHTML = out;

          resultsEl.querySelectorAll("[data-quick-doc]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              var id = btn.getAttribute("data-quick-doc");
              var entry = allDocs.find(function (e) {
                return e.doc.id === id;
              });
              if (entry) global.ClassFoldersView.openDocumentModal(entry);
            });
          });

          resultsEl.querySelectorAll("[data-quick-member]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              var id = btn.getAttribute("data-quick-member");
              var member = members.find(function (m) {
                return m.id === id;
              });
              if (member) global.ClassMembersView.openMemberModal(member);
            });
          });
        }

        renderResults("");
        if (input) {
          input.focus();
          input.addEventListener("input", function () {
            renderResults(input.value);
          });
        }
      }
    });
  }

  function initGlobalEvents() {
    global.addEventListener("hashchange", renderCurrentRoute);

    document.addEventListener("click", function (event) {
      var speakBtn = event.target.closest("[data-speak-zh]");
      if (speakBtn) {
        event.stopPropagation();
        global.ClassBilingual.speakChinese(speakBtn.getAttribute("data-speak-zh"));
      }
    });

    var quickSearchBtn = document.getElementById("quick-search-btn");
    if (quickSearchBtn) {
      quickSearchBtn.addEventListener("click", openQuickSearchModal);
    }

    document.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openQuickSearchModal();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    global.ClassCursor.init();
    initPinyinToggle();
    initMobileMenu();
    initGlobalEvents();

    loadAllData().then(function (data) {
      appData = data;
      var footerName = document.getElementById("footer-class-name");
      if (footerName && data.classInfo && data.classInfo.className) {
        footerName.textContent = data.classInfo.className.vi;
      }
      if (global.ClassHomeworkView) {
        global.ClassHomeworkView.syncRemoteBadgeOnStartup(data.homework);
      }
      renderCurrentRoute();
    });
  });
})(window);
