(function (global) {
  "use strict";

  var TYPE_LABELS = {
    pdf: { label: "PDF", badge: "badge-cinnabar" },
    slide: { label: "Slide", badge: "badge-gold" },
    audio: { label: "Audio", badge: "badge-jade" },
    note: { label: "Ghi chú", badge: "badge-indigo" },
    link: { label: "Liên kết", badge: "badge-neutral" }
  };

  function collectDocsRecursive(node, pathNames) {
    var results = [];
    var currentPath = pathNames.concat([node]);
    if (Array.isArray(node.items)) {
      node.items.forEach(function (doc) {
        results.push({
          doc: doc,
          folder: node,
          pathNames: currentPath
        });
      });
    }
    if (Array.isArray(node.children)) {
      node.children.forEach(function (child) {
        results = results.concat(collectDocsRecursive(child, currentPath));
      });
    }
    return results;
  }

  function findFolderAndTrail(nodes, targetId, trail) {
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var nextTrail = trail.concat([node]);
      if (node.id === targetId) {
        return { folder: node, trail: nextTrail };
      }
      if (Array.isArray(node.children) && node.children.length) {
        var found = findFolderAndTrail(node.children, targetId, nextTrail);
        if (found) return found;
      }
    }
    return null;
  }

  function countNodeDocs(node) {
    var total = Array.isArray(node.items) ? node.items.length : 0;
    if (Array.isArray(node.children)) {
      node.children.forEach(function (c) {
        total += countNodeDocs(c);
      });
    }
    return total;
  }

  function openDocumentModal(entry) {
    var B = global.ClassBilingual;
    var doc = entry.doc;
    var typeMeta = TYPE_LABELS[doc.type] || { label: doc.type || "Tài liệu", badge: "badge-neutral" };
    var trailText = (entry.pathNames || [])
      .map(function (f) {
        return f.name.vi;
      })
      .join(" / ");

    var html =
      '<div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:10px;">' +
      '  <span class="badge ' + typeMeta.badge + '">' + B.escapeHtml(typeMeta.label) + "</span>" +
      '  <span class="badge badge-jade">' + B.escapeHtml(doc.level || "Chung") + "</span>" +
      '  <span style="font-size:0.8rem; color:var(--ink-muted);">Cập nhật: ' + B.escapeHtml(doc.updatedAt) + "</span>" +
      "</div>" +
      '<h2 style="margin:0 0 8px; font-size:1.35rem;">' + B.escapeHtml(doc.title.vi) + "</h2>" +
      '<div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px;">' +
      '  <span class="zh-display" style="font-size:1.15rem; color:var(--cinnabar); font-weight:700;">' + B.escapeHtml(doc.title.zh) + "</span>" +
      '  <span class="pinyin-text">' + B.escapeHtml(doc.title.pinyin) + "</span>" +
      B.renderSpeakButton(doc.title.zh, "Nghe tên tài liệu tiếng Trung") +
      "</div>" +
      '<p style="margin:0 0 12px; font-size:0.85rem; color:var(--ink-muted);">Thư mục: <strong>' + B.escapeHtml(trailText) + "</strong> · Đăng bởi: <strong>" + B.escapeHtml(doc.author) + "</strong></p>" +
      '<div class="surface-card" style="background:var(--bg-paper); padding:16px; margin-bottom:14px;">' +
      '  <strong style="display:block; margin-bottom:6px;">Tóm tắt nội dung</strong>' +
      '  <p style="margin:0; color:var(--ink-secondary); font-size:0.93rem;">' + B.escapeHtml(doc.summary) + "</p>" +
      "</div>" +
      '<div class="surface-card" style="background:rgba(27,101,80,0.06); border-color:rgba(27,101,80,0.22); padding:16px; margin-bottom:18px;">' +
      '  <strong style="display:block; margin-bottom:6px; color:var(--jade);">Ghi chú nhanh &amp; Điểm nhấn học tập</strong>' +
      '  <p style="margin:0; color:var(--ink-primary); font-size:0.92rem;">' + B.escapeHtml(doc.previewNotes || "Tài liệu đã được kiểm duyệt cho lớp.") + "</p>" +
      "</div>" +
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">' +
      '  <span style="font-size:0.8rem; color:var(--ink-muted);">Gắn link Google Drive/PDF thật trong <code>data/folders.json</code></span>' +
      '  <a href="' + B.escapeHtml(doc.url || "#") + '" class="btn btn-primary" target="_blank" rel="noopener noreferrer" data-cursor="Mở tệp">Mở / Tải tài liệu ↗</a>' +
      "</div>";

    global.ClassModal.open(html, { ariaLabel: doc.title.vi });
  }

  function renderFolders(container, data, initialFolderId) {
    var B = global.ClassBilingual;
    var roots = data.folders || [];

    var state = {
      activeFolderId: initialFolderId || "all",
      query: "",
      typeFilter: "all",
      levelFilter: "all",
      viewMode: "grid",
      expanded: {}
    };

    roots.forEach(function (r) {
      state.expanded[r.id] = true;
    });

    if (initialFolderId) {
      var foundInit = findFolderAndTrail(roots, initialFolderId, []);
      if (foundInit) {
        foundInit.trail.forEach(function (t) {
          state.expanded[t.id] = true;
        });
      } else {
        state.activeFolderId = "all";
      }
    }

    var allEntries = [];
    roots.forEach(function (r) {
      allEntries = allEntries.concat(collectDocsRecursive(r, []));
    });

    var levelOptions = [];
    allEntries.forEach(function (entry) {
      var lvl = entry.doc.level;
      if (lvl && levelOptions.indexOf(lvl) === -1) levelOptions.push(lvl);
    });

    function buildTreeHtml(nodes) {
      return (
        '<ul class="tree-list">' +
        nodes
          .map(function (node) {
            var hasChildren = Array.isArray(node.children) && node.children.length > 0;
            var isExpanded = Boolean(state.expanded[node.id]);
            var isActive = state.activeFolderId === node.id;
            var count = countNodeDocs(node);

            return (
              "<li>" +
              '  <div class="tree-row">' +
              (hasChildren
                ? '<button type="button" class="tree-caret" data-toggle-tree="' + B.escapeHtml(node.id) + '" aria-label="Đóng mở thư mục" data-cursor="Nhánh">' + (isExpanded ? "▾" : "▸") + "</button>"
                : '<span class="tree-caret" aria-hidden="true">•</span>') +
              '    <button type="button" class="tree-node-btn ' + (isActive ? "is-active" : "") + '" data-select-folder="' + B.escapeHtml(node.id) + '" data-cursor="Mở">' +
              '      <span>' + B.escapeHtml(node.name.vi) + ' <small class="zh-inline" style="opacity:0.72;">' + B.escapeHtml(node.name.zh) + "</small></span>" +
              '      <span class="tree-count">' + count + "</span>" +
              "    </button>" +
              "  </div>" +
              (hasChildren && isExpanded ? '<div class="tree-children">' + buildTreeHtml(node.children) + "</div>" : "") +
              "</li>"
            );
          })
          .join("") +
        "</ul>"
      );
    }

    function renderExplorerContent() {
      var activeInfo = state.activeFolderId === "all" ? null : findFolderAndTrail(roots, state.activeFolderId, []);
      var currentFolder = activeInfo ? activeInfo.folder : null;
      var trail = activeInfo ? activeInfo.trail : [];

      var scopedEntries = currentFolder ? collectDocsRecursive(currentFolder, trail.slice(0, -1)) : allEntries;
      var qNorm = B.normalizeSearch(state.query);

      var filtered = scopedEntries.filter(function (entry) {
        var d = entry.doc;
        if (state.typeFilter !== "all" && d.type !== state.typeFilter) return false;
        if (state.levelFilter !== "all" && d.level !== state.levelFilter) return false;
        if (qNorm) {
          var hay = B.normalizeSearch(
            [d.title.vi, d.title.zh, d.title.pinyin, d.summary, d.author, d.level, entry.folder.name.vi].join(" ")
          );
          if (hay.indexOf(qNorm) === -1) return false;
        }
        return true;
      });

      var breadcrumbsHtml =
        '<button type="button" class="crumb-btn ' + (state.activeFolderId === "all" ? "is-current" : "") + '" data-select-folder="all" data-cursor="Gốc">Tất cả thư mục</button>' +
        trail
          .map(function (node, i) {
            var isLast = i === trail.length - 1;
            return (
              '<span aria-hidden="true" style="color:var(--ink-muted);">›</span>' +
              '<button type="button" class="crumb-btn ' + (isLast ? "is-current" : "") + '" data-select-folder="' + B.escapeHtml(node.id) + '" data-cursor="Mở">' +
              B.escapeHtml(node.name.vi) +
              "</button>"
            );
          })
          .join("");

      var childFolders = currentFolder ? currentFolder.children || [] : roots;
      var subfoldersHtml =
        !qNorm && childFolders.length
          ? '<div class="subfolder-strip">' +
            childFolders
              .map(function (sub) {
                return (
                  '<button type="button" class="subfolder-card" data-select-folder="' + B.escapeHtml(sub.id) + '" data-cursor="Vào thư mục">' +
                  '  <div class="folder-glyph" aria-hidden="true">' +
                  '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>' +
                  "  </div>" +
                  "  <div>" +
                  '    <strong style="display:block; font-size:0.94rem;">' + B.escapeHtml(sub.name.vi) + "</strong>" +
                  '    <span class="zh-inline" style="font-size:0.8rem; color:var(--cinnabar);">' + B.escapeHtml(sub.name.zh) + "</span>" +
                  '    <div style="font-size:0.78rem; color:var(--ink-muted); margin-top:4px;">' + countNodeDocs(sub) + " mục</div>" +
                  "  </div>" +
                  "</button>"
                );
              })
              .join("") +
            "</div>"
          : "";

      var docsHtml = filtered.length
        ? '<div class="' + (state.viewMode === "list" ? "doc-list" : "doc-grid") + '">' +
          filtered
            .map(function (entry) {
              var d = entry.doc;
              var meta = TYPE_LABELS[d.type] || { label: d.type, badge: "badge-neutral" };
              return (
                '<article class="surface-card is-interactive doc-card" role="button" tabindex="0" data-open-doc="' + B.escapeHtml(d.id) + '" data-cursor="Xem">' +
                '  <div class="doc-card-body">' +
                '    <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">' +
                '      <span class="badge ' + meta.badge + '">' + B.escapeHtml(meta.label) + "</span>" +
                '      <span class="badge badge-jade">' + B.escapeHtml(d.level || "Chung") + "</span>" +
                '      <span style="font-size:0.76rem; color:var(--ink-muted);">' + B.escapeHtml(entry.folder.name.vi) + "</span>" +
                "    </div>" +
                '    <h3 class="doc-title">' + B.escapeHtml(d.title.vi) + "</h3>" +
                '    <p style="margin:0 0 6px; font-size:0.86rem; color:var(--cinnabar);">' + B.renderBilingualMeta(d.title.zh, d.title.pinyin) + "</p>" +
                '    <p style="margin:0; font-size:0.88rem; color:var(--ink-secondary);">' + B.escapeHtml(d.summary) + "</p>" +
                "  </div>" +
                '  <div class="doc-meta">' +
                "    <span>Đăng: " + B.escapeHtml(d.author) + "</span>" +
                "    <span>" + B.escapeHtml(d.updatedAt) + "</span>" +
                "  </div>" +
                "</article>"
              );
            })
            .join("") +
          "</div>"
        : '<div class="empty-state"><strong>Không tìm thấy tài liệu phù hợp</strong><p style="margin:6px 0 0;">Thử xóa từ khóa tìm kiếm hoặc chọn "Tất cả thư mục".</p></div>';

      var sidebarEl = container.querySelector("#folder-tree-container");
      var mainEl = container.querySelector("#explorer-results");
      if (sidebarEl) {
        sidebarEl.innerHTML =
          '<button type="button" class="tree-node-btn ' + (state.activeFolderId === "all" ? "is-active" : "") + '" style="width:100%; margin-bottom:6px;" data-select-folder="all" data-cursor="Tất cả">' +
          "  <span>Tất cả thư mục <small class='zh-inline' style='opacity:0.72;'>全部</small></span>" +
          '  <span class="tree-count">' + allEntries.length + "</span>" +
          "</button>" +
          buildTreeHtml(roots);
      }

      if (mainEl) {
        mainEl.innerHTML =
          '<div class="breadcrumb-bar">' +
          '  <div class="breadcrumbs">' + breadcrumbsHtml + "</div>" +
          '  <span style="font-size:0.84rem; color:var(--ink-muted);">Hiển thị <strong>' + filtered.length + "</strong> tài liệu</span>" +
          "</div>" +
          (currentFolder
            ? '<div class="surface-card" style="padding:16px 20px; margin-bottom:18px; background:var(--bg-subtle);">' +
              '  <strong style="font-size:1.05rem;">' + B.escapeHtml(currentFolder.name.vi) + " · <span class='zh-inline' style='color:var(--cinnabar);'>" + B.escapeHtml(currentFolder.name.zh) + "</span></strong>" +
              '  <span class="pinyin-text"> (' + B.escapeHtml(currentFolder.name.pinyin) + ")</span>" +
              '  <p style="margin:6px 0 0; font-size:0.9rem; color:var(--ink-secondary);">' + B.escapeHtml(currentFolder.description) + "</p>" +
              "</div>"
            : "") +
          subfoldersHtml +
          docsHtml;
      }

      bindExplorerEvents();
    }

    function bindExplorerEvents() {
      container.querySelectorAll("[data-select-folder]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-select-folder");
          state.activeFolderId = id;
          if (id !== "all") {
            var found = findFolderAndTrail(roots, id, []);
            if (found) {
              found.trail.forEach(function (t) {
                state.expanded[t.id] = true;
              });
            }
          }
          renderExplorerContent();
        });
      });

      container.querySelectorAll("[data-toggle-tree]").forEach(function (btn) {
        btn.addEventListener("click", function (event) {
          event.stopPropagation();
          var id = btn.getAttribute("data-toggle-tree");
          state.expanded[id] = !state.expanded[id];
          renderExplorerContent();
        });
      });

      container.querySelectorAll("[data-open-doc]").forEach(function (card) {
        function triggerOpen() {
          var docId = card.getAttribute("data-open-doc");
          var match = allEntries.find(function (e) {
            return e.doc.id === docId;
          });
          if (match) openDocumentModal(match);
        }
        card.addEventListener("click", triggerOpen);
        card.addEventListener("keydown", function (event) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            triggerOpen();
          }
        });
      });
    }

    container.innerHTML =
      '<div class="container">' +
      '  <div class="section-head" style="margin-bottom:18px;">' +
      "    <div>" +
      '      <h1 class="section-title" style="font-size:1.8rem;">Thư mục Tổng hợp Thông tin <span class="zh-display">资料目录</span></h1>' +
      '      <p class="section-desc">Kho lưu trữ phân cấp: Giáo trình HSK, Chuyên đề Văn hóa Trung Hoa và Thông tin lớp học.</p>' +
      "    </div>" +
      "  </div>" +
      '  <div class="toolbar">' +
      '    <div class="search-box">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '      <input type="search" id="folder-search-input" class="input-field" placeholder="Tìm theo tên tài liệu, chữ Hán, Pinyin, tác giả..." />' +
      "    </div>" +
      '    <div class="filter-pills" id="folder-type-pills">' +
      '      <button type="button" class="filter-pill is-active" data-type="all">Tất cả</button>' +
      '      <button type="button" class="filter-pill" data-type="pdf">PDF</button>' +
      '      <button type="button" class="filter-pill" data-type="slide">Slide</button>' +
      '      <button type="button" class="filter-pill" data-type="audio">Audio</button>' +
      '      <button type="button" class="filter-pill" data-type="note">Ghi chú</button>' +
      '      <button type="button" class="filter-pill" data-type="link">Liên kết</button>' +
      "    </div>" +
      '    <div style="display:flex; gap:8px; align-items:center;">' +
      '      <select id="folder-level-select" class="select-field" style="width:auto;" aria-label="Lọc theo cấp độ">' +
      '        <option value="all">Mọi cấp độ</option>' +
      levelOptions
        .map(function (lvl) {
          return '<option value="' + B.escapeHtml(lvl) + '">' + B.escapeHtml(lvl) + "</option>";
        })
        .join("") +
      "      </select>" +
      '      <button type="button" class="icon-btn" id="toggle-view-mode" title="Chuyển chế độ Lưới / Danh sách" data-cursor="Chế độ">⊞ Lưới</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="explorer-shell">' +
      '    <aside class="folder-sidebar" aria-label="Cây thư mục">' +
      '      <h2 class="sidebar-heading">Cây thư mục · 目录树</h2>' +
      '      <div id="folder-tree-container"></div>' +
      "    </aside>" +
      '    <div class="explorer-main" id="explorer-results"></div>' +
      "  </div>" +
      "</div>";

    var searchInput = document.getElementById("folder-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value;
        renderExplorerContent();
      });
    }

    container.querySelectorAll("#folder-type-pills .filter-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        container.querySelectorAll("#folder-type-pills .filter-pill").forEach(function (p) {
          p.classList.remove("is-active");
        });
        pill.classList.add("is-active");
        state.typeFilter = pill.getAttribute("data-type");
        renderExplorerContent();
      });
    });

    var levelSelect = document.getElementById("folder-level-select");
    if (levelSelect) {
      levelSelect.addEventListener("change", function () {
        state.levelFilter = levelSelect.value;
        renderExplorerContent();
      });
    }

    var viewModeBtn = document.getElementById("toggle-view-mode");
    if (viewModeBtn) {
      viewModeBtn.addEventListener("click", function () {
        state.viewMode = state.viewMode === "grid" ? "list" : "grid";
        viewModeBtn.textContent = state.viewMode === "grid" ? "⊞ Lưới" : "☰ Danh sách";
        renderExplorerContent();
      });
    }

    renderExplorerContent();
  }

  global.ClassFoldersView = {
    render: renderFolders,
    openDocumentModal: openDocumentModal,
    collectDocsRecursive: collectDocsRecursive
  };
})(window);
