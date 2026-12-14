(function (global) {
  "use strict";

  var LOCAL_NOTICES_KEY = "cch_notices_custom_v1";
  var SESSION_PIN_KEY = "cch_admin_pin_session";
  var NETLIFY_NOTICES_PATH = "/api/notices";

  var remoteCache = null;
  var detectedBackend = null; // "netlify" | "local"

  function getSessionPin() {
    try {
      return global.sessionStorage.getItem(SESSION_PIN_KEY) || "";
    } catch (_err) {
      return "";
    }
  }

  function setSessionPin(pin) {
    try {
      if (pin) global.sessionStorage.setItem(SESSION_PIN_KEY, pin);
      else global.sessionStorage.removeItem(SESSION_PIN_KEY);
    } catch (_err) {
      // Bỏ qua
    }
  }

  function getLocalNotices(defaultItems) {
    try {
      var raw = global.localStorage.getItem(LOCAL_NOTICES_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_err) {
      // Bỏ qua
    }
    return (defaultItems || []).slice();
  }

  function saveLocalNotices(list) {
    try {
      global.localStorage.setItem(LOCAL_NOTICES_KEY, JSON.stringify(list));
    } catch (_err) {
      // Bỏ qua
    }
  }

  function hasCustomNotices() {
    try {
      return Boolean(global.localStorage.getItem(LOCAL_NOTICES_KEY));
    } catch (_err) {
      return false;
    }
  }

  function getNoticesList(defaultItems) {
    if (Array.isArray(remoteCache)) return remoteCache.slice();
    return getLocalNotices(defaultItems);
  }

  function fetchRemoteNotices() {
    var isLocalServe =
      global.location.protocol === "file:" ||
      ((global.location.hostname === "localhost" || global.location.hostname === "127.0.0.1") &&
        global.location.port !== "8888");

    if (isLocalServe) {
      detectedBackend = "local";
      return Promise.resolve(null);
    }

    return fetch(NETLIFY_NOTICES_PATH, { method: "GET" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        var ct = res.headers.get("content-type") || "";
        if (ct.indexOf("application/json") === -1) throw new Error("Not JSON");
        return res.json();
      })
      .then(function (json) {
        if (!json || json.ok === false || !Array.isArray(json.items)) {
          throw new Error("Invalid response");
        }
        detectedBackend = "netlify";
        remoteCache = json.items;
        return json.items;
      })
      .catch(function () {
        detectedBackend = "local";
        return null;
      });
  }

  function postRemoteNotice(payload) {
    return fetch(NETLIFY_NOTICES_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.json().catch(function () {
        throw new Error("HTTP " + res.status);
      }).then(function (json) {
        if (!res.ok || !json || json.ok === false) {
          throw new Error((json && json.error) || "Thao tác thất bại.");
        }
        if (Array.isArray(json.items)) {
          remoteCache = json.items;
        }
        return json.items || [];
      });
    });
  }

  function openNoticeFormModal(existingItem, isRemoteMode, onSave) {
    var B = global.ClassBilingual;
    var isEdit = Boolean(existingItem);
    var item = existingItem || {
      title: "",
      category: "Hoạt động văn hóa",
      date: "",
      location: "",
      pinned: false,
      summary: "",
      details: ""
    };

    var html =
      '<h2 style="margin:0 0 14px; font-size:1.3rem;">' +
      (isEdit ? "Chỉnh sửa Thông báo · <span class='zh-inline' style='color:var(--cinnabar);'>修改通知</span>" : "Đăng Thông báo mới · <span class='zh-inline' style='color:var(--cinnabar);'>发布通知</span>") +
      "</h2>" +
      '<form id="nt-editor-form" class="hw-form">' +
      (isRemoteMode
        ? '<div class="hw-form-group" style="background:rgba(184,139,38,0.1); padding:10px 12px; border-radius:10px; border:1px solid rgba(184,139,38,0.35);">' +
          '  <label for="nt-f-pin">Mã PIN quản trị lớp * (để đăng cho cả lớp)</label>' +
          '  <input id="nt-f-pin" type="password" class="input-field" style="background:#fff;" required value="' + B.escapeHtml(getSessionPin()) + '" placeholder="Nhập mã PIN quản trị (VD: 202688)" />' +
          "</div>"
        : "") +
      '  <div class="hw-form-group">' +
      '    <label for="nt-f-title">Tiêu đề thông báo *</label>' +
      '    <input id="nt-f-title" class="input-field" required value="' + B.escapeHtml(item.title) + '" placeholder="Ví dụ: Giao lưu CLB Tiếng Trung tối thứ Bảy" />' +
      "  </div>" +
      '  <div class="grid-3" style="gap:12px;">' +
      '    <div class="hw-form-group">' +
      '      <label for="nt-f-cat">Phân loại</label>' +
      '      <select id="nt-f-cat" class="select-field">' +
      '        <option value="Hoạt động văn hóa" ' + (item.category === "Hoạt động văn hóa" ? "selected" : "") + '>Hoạt động văn hóa</option>' +
      '        <option value="Sinh hoạt lớp" ' + (item.category === "Sinh hoạt lớp" ? "selected" : "") + '>Sinh hoạt lớp</option>' +
      '        <option value="Lịch nghỉ / Đổi phòng" ' + (item.category === "Lịch nghỉ / Đổi phòng" ? "selected" : "") + '>Lịch nghỉ / Đổi phòng</option>' +
      '        <option value="Nhắc nhở chung" ' + (item.category === "Nhắc nhở chung" ? "selected" : "") + '>Nhắc nhở chung</option>' +
      "      </select>" +
      "    </div>" +
      '    <div class="hw-form-group">' +
      '      <label for="nt-f-date">Thời gian / Ngày</label>' +
      '      <input id="nt-f-date" class="input-field" value="' + B.escapeHtml(item.date || "") + '" placeholder="VD: 20/12/2026 · 14:30" />' +
      "    </div>" +
      '    <div class="hw-form-group">' +
      '      <label for="nt-f-loc">Địa điểm</label>' +
      '      <input id="nt-f-loc" class="input-field" value="' + B.escapeHtml(item.location || "") + '" placeholder="VD: Phòng 101C1" />' +
      "    </div>" +
      "  </div>" +
      '  <div class="hw-form-group">' +
      '    <label for="nt-f-summary">Nội dung tóm tắt *</label>' +
      '    <textarea id="nt-f-summary" class="input-field hw-textarea" rows="2" required placeholder="Tóm tắt ngắn gọn thông báo...">' + B.escapeHtml(item.summary || "") + "</textarea>" +
      "  </div>" +
      '  <div class="hw-form-group">' +
      '    <label for="nt-f-details">Chi tiết bổ sung</label>' +
      '    <textarea id="nt-f-details" class="input-field hw-textarea" rows="3" placeholder="Lưu ý chuẩn bị, trang phục, link đăng ký...">' + B.escapeHtml(item.details || "") + "</textarea>" +
      "  </div>" +
      '  <label style="display:flex; align-items:center; gap:8px; font-size:0.88rem; font-weight:600; color:var(--ink-primary);">' +
      '    <input type="checkbox" id="nt-f-pinned" ' + (item.pinned ? "checked" : "") + ' /> 📌 Ghim thông báo này lên đầu' +
      "  </label>" +
      '  <div id="nt-form-error" style="color:var(--cinnabar); font-size:0.86rem;"></div>' +
      '  <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:4px;">' +
      '    <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Hủy</button>' +
      '    <button type="submit" class="btn btn-primary btn-sm" id="nt-form-submit-btn">' + (isEdit ? "Lưu thay đổi" : "Đăng thông báo") + "</button>" +
      "  </div>" +
      "</form>";

    global.ClassModal.open(html, {
      ariaLabel: isEdit ? "Chỉnh sửa thông báo" : "Đăng thông báo mới",
      onMount: function (modalRoot) {
        var form = modalRoot.querySelector("#nt-editor-form");
        var errEl = modalRoot.querySelector("#nt-form-error");
        var submitBtn = modalRoot.querySelector("#nt-form-submit-btn");
        if (!form) return;

        form.addEventListener("submit", function (event) {
          event.preventDefault();
          var title = form.querySelector("#nt-f-title").value.trim();
          var summary = form.querySelector("#nt-f-summary").value.trim();
          var pinEl = form.querySelector("#nt-f-pin");
          var pin = pinEl ? pinEl.value.trim() : "";
          if (!title || !summary) return;
          if (isRemoteMode && !pin) {
            errEl.textContent = "Vui lòng nhập mã PIN quản trị lớp.";
            return;
          }

          var nextItem = {
            id: isEdit ? item.id : "nt-" + Date.now(),
            title: title,
            category: form.querySelector("#nt-f-cat").value || "Nhắc nhở chung",
            date: form.querySelector("#nt-f-date").value.trim() || "Mới cập nhật",
            location: form.querySelector("#nt-f-loc").value.trim(),
            pinned: Boolean(form.querySelector("#nt-f-pinned").checked),
            summary: summary,
            details: form.querySelector("#nt-f-details").value.trim()
          };

          if (isRemoteMode) {
            errEl.textContent = "";
            submitBtn.disabled = true;
            submitBtn.textContent = "Đang đồng bộ...";
            Promise.resolve(onSave(nextItem, isEdit, pin))
              .then(function () {
                setSessionPin(pin);
                global.ClassModal.close();
              })
              .catch(function (err) {
                submitBtn.disabled = false;
                submitBtn.textContent = isEdit ? "Lưu thay đổi" : "Đăng thông báo";
                errEl.textContent = err.message || "Không thể đồng bộ.";
              });
          } else {
            global.ClassModal.close();
            onSave(nextItem, isEdit, "");
          }
        });
      }
    });
  }

  function openDeleteNoticeModal(item, isRemoteMode, onDelete) {
    var B = global.ClassBilingual;
    var html =
      '<h2 style="margin:0 0 10px; font-size:1.3rem;">Xóa thông báo · <span class="zh-inline" style="color:var(--cinnabar);">删除通知</span></h2>' +
      '<p style="margin:0 0 14px; font-size:0.94rem; color:var(--ink-secondary);">Bạn có chắc muốn xóa thông báo: <strong style="color:var(--ink-primary);">' +
      B.escapeHtml(item.title) +
      "</strong>?</p>" +
      '<form id="nt-delete-form" class="hw-form">' +
      (isRemoteMode
        ? '<div class="hw-form-group" style="background:rgba(185,28,28,0.06); padding:10px 12px; border-radius:10px; border:1px solid rgba(185,28,28,0.22);">' +
          '  <label for="nt-del-pin">Mã PIN quản trị lớp *</label>' +
          '  <input id="nt-del-pin" type="password" class="input-field" style="background:#fff;" required value="' + B.escapeHtml(getSessionPin()) + '" placeholder="Nhập mã PIN quản trị (VD: 202688)" />' +
          "</div>"
        : "") +
      '  <div id="nt-del-error" style="color:var(--cinnabar); font-size:0.86rem;"></div>' +
      '  <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:4px;">' +
      '    <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Hủy</button>' +
      '    <button type="submit" class="btn btn-primary btn-sm" id="nt-del-submit-btn">Xác nhận xóa</button>' +
      "  </div>" +
      "</form>";

    global.ClassModal.open(html, {
      ariaLabel: "Xác nhận xóa thông báo",
      onMount: function (modalRoot) {
        var form = modalRoot.querySelector("#nt-delete-form");
        var pinInput = modalRoot.querySelector("#nt-del-pin");
        var errEl = modalRoot.querySelector("#nt-del-error");
        var submitBtn = modalRoot.querySelector("#nt-del-submit-btn");
        if (!form) return;

        form.addEventListener("submit", function (event) {
          event.preventDefault();
          var pin = pinInput ? pinInput.value.trim() : "";
          if (isRemoteMode && !pin) {
            errEl.textContent = "Vui lòng nhập mã PIN quản trị.";
            return;
          }
          submitBtn.disabled = true;
          submitBtn.textContent = "Đang xóa...";
          Promise.resolve(onDelete(item.id, pin))
            .then(function () {
              if (pin) setSessionPin(pin);
              global.ClassModal.close();
            })
            .catch(function (err) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Xác nhận xóa";
              errEl.textContent = err.message || "Không xóa được thông báo.";
            });
        });
      }
    });
  }

  function openNoticeDetailModal(item) {
    var B = global.ClassBilingual;
    var html =
      '<div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:10px;">' +
      (item.pinned ? '<span class="badge badge-cinnabar">📌 Đã ghim</span>' : "") +
      '  <span class="badge badge-jade">' + B.escapeHtml(item.category) + "</span>" +
      '  <span style="font-size:0.82rem; color:var(--ink-muted);">' + B.escapeHtml(item.date) + "</span>" +
      "</div>" +
      '<h2 style="margin:0 0 10px; font-size:1.35rem;">' + B.escapeHtml(item.title) + "</h2>" +
      (item.location ? '<p style="margin:0 0 12px; font-size:0.88rem; color:var(--ink-muted);">Địa điểm / Kênh: <strong>' + B.escapeHtml(item.location) + "</strong></p>" : "") +
      '<div class="surface-card" style="background:var(--bg-paper); padding:16px; margin-bottom:12px;">' +
      '  <p style="margin:0; font-size:0.94rem; color:var(--ink-primary);">' + B.escapeHtml(item.summary) + "</p>" +
      "</div>" +
      (item.details
        ? '<div class="surface-card" style="background:rgba(27,101,80,0.06); border-color:rgba(27,101,80,0.22); padding:14px 16px;">' +
          '  <strong style="display:block; margin-bottom:4px; color:var(--jade);">Thông tin chi tiết</strong>' +
          '  <p style="margin:0; font-size:0.9rem; color:var(--ink-secondary);">' + B.escapeHtml(item.details) + "</p>" +
          "</div>"
        : "");

    global.ClassModal.open(html, { ariaLabel: item.title });
  }

  function renderNotices(container, data) {
    var B = global.ClassBilingual;
    var defaultItems = data.notices || [];
    var items = getNoticesList(defaultItems);
    var remoteLoading = false;

    var state = {
      query: "",
      category: "all"
    };

    function isRemoteActive() {
      return detectedBackend === "netlify";
    }

    function renderSyncBanner() {
      var bannerEl = document.getElementById("nt-sync-banner");
      if (!bannerEl) return;
      if (remoteLoading) {
        bannerEl.innerHTML =
          '<div class="surface-card" style="padding:12px 16px; margin-bottom:16px; background:rgba(27,101,80,0.08); border-color:rgba(27,101,80,0.3);"><strong>⏳ Đang tải thông báo hoạt động lớp...</strong></div>';
        return;
      }
      if (isRemoteActive()) {
        bannerEl.innerHTML =
          '<div class="surface-card" style="padding:12px 16px; margin-bottom:16px; background:rgba(27,101,80,0.09); border-color:rgba(27,101,80,0.32); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">' +
          '  <div style="font-size:0.88rem;"><strong style="color:var(--jade);">🌐 Đang đồng bộ chung (Netlify Cloud)</strong> — Thông báo hoạt động ngoài bài tập sẽ hiển thị cho cả lớp 26C5.</div>' +
          '  <button type="button" class="btn btn-secondary btn-sm" id="nt-refresh-btn" data-cursor="Làm mới">↻ Làm mới</button>' +
          "</div>";
        var rBtn = document.getElementById("nt-refresh-btn");
        if (rBtn) rBtn.addEventListener("click", loadRemote);
      } else {
        bannerEl.innerHTML =
          '<div class="surface-card" style="padding:12px 16px; margin-bottom:16px; background:rgba(184,139,38,0.1); border:1px dashed var(--gold); font-size:0.88rem; color:var(--ink-primary);">' +
          "<strong>Chế độ xem trước cục bộ:</strong> Khi chạy trên Netlify, mục Thông báo khác sẽ tự đồng bộ qua <code>/api/notices</code> (dùng chung mã PIN quản trị)." +
          "</div>";
      }
    }

    function applyUpdated(nextList, persistLocal) {
      items = nextList;
      if (persistLocal) saveLocalNotices(items);
      var resetBtn = document.getElementById("nt-reset-btn");
      if (resetBtn) {
        resetBtn.style.display = !isRemoteActive() && hasCustomNotices() ? "inline-flex" : "none";
      }
      renderList();
    }

    function loadRemote() {
      remoteLoading = true;
      renderSyncBanner();
      fetchRemoteNotices().then(function (remoteItems) {
        remoteLoading = false;
        renderSyncBanner();
        if (Array.isArray(remoteItems)) {
          applyUpdated(remoteItems, false);
        } else {
          applyUpdated(getLocalNotices(defaultItems), false);
        }
      });
    }

    function handleSave(nextItem, isEdit, pin) {
      if (isRemoteActive()) {
        return postRemoteNotice({
          action: isEdit ? "update" : "create",
          pin: pin,
          item: nextItem
        }).then(function (remoteItems) {
          applyUpdated(remoteItems, false);
        });
      }
      var nextList = isEdit
        ? items.map(function (i) {
            return i.id === nextItem.id ? nextItem : i;
          })
        : [nextItem].concat(items);
      applyUpdated(nextList, true);
      return Promise.resolve();
    }

    function handleDelete(id, pin) {
      if (isRemoteActive()) {
        return postRemoteNotice({ action: "delete", id: id, pin: pin }).then(function (remoteItems) {
          applyUpdated(remoteItems, false);
        });
      }
      applyUpdated(
        items.filter(function (i) {
          return i.id !== id;
        }),
        true
      );
      return Promise.resolve();
    }

    function renderList() {
      var qNorm = B.normalizeSearch(state.query);
      var sorted = items.slice().sort(function (a, b) {
        return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      });

      var filtered = sorted.filter(function (item) {
        if (state.category !== "all" && item.category !== state.category) return false;
        if (qNorm) {
          var hay = B.normalizeSearch([item.title, item.category, item.date, item.location, item.summary, item.details].join(" "));
          if (hay.indexOf(qNorm) === -1) return false;
        }
        return true;
      });

      var countEl = document.getElementById("nt-count-label");
      if (countEl) {
        countEl.textContent = "Các hoạt động ngoại khóa, sinh hoạt lớp, lịch nghỉ/đổi phòng (tách riêng khỏi bài tập) · " + filtered.length + " thông báo.";
      }

      var gridEl = document.getElementById("nt-grid");
      if (!gridEl) return;

      if (!filtered.length) {
        gridEl.innerHTML =
          '<div class="empty-state" style="grid-column:1 / -1;"><strong>Chưa có thông báo nào phù hợp</strong><p style="margin:6px 0 0;">Bấm "+ Thêm thông báo" để đăng hoạt động mới cho lớp.</p></div>';
        return;
      }

      gridEl.innerHTML = filtered
        .map(function (item) {
          return (
            '<article class="surface-card is-interactive" style="display:flex; flex-direction:column; justify-content:space-between; gap:12px; ' +
            (item.pinned ? "border-left:4px solid var(--cinnabar);" : "border-left:4px solid var(--gold);") +
            '" data-nt-card="' + B.escapeHtml(item.id) + '" data-cursor="Chi tiết">' +
            "  <div>" +
            '    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
            '      <div style="display:flex; gap:6px; flex-wrap:wrap;">' +
            (item.pinned ? '<span class="badge badge-cinnabar">📌 Ghim</span>' : "") +
            '        <span class="badge badge-jade">' + B.escapeHtml(item.category) + "</span>" +
            "      </div>" +
            '      <div style="display:flex; gap:6px; align-items:center;">' +
            '        <button type="button" class="icon-btn btn-sm" style="padding:5px 10px; font-size:0.78rem;" data-nt-edit="' + B.escapeHtml(item.id) + '" data-cursor="Sửa">✎ Sửa</button>' +
            '        <button type="button" class="icon-btn btn-sm" style="padding:5px 10px; font-size:0.78rem; color:var(--cinnabar);" data-nt-del="' + B.escapeHtml(item.id) + '" data-cursor="Xóa">✕ Xóa</button>' +
            "      </div>" +
            "    </div>" +
            '    <h2 style="margin:12px 0 6px; font-size:1.08rem;">' + B.escapeHtml(item.title) + "</h2>" +
            '    <p style="margin:0; font-size:0.9rem; color:var(--ink-secondary);">' + B.escapeHtml(item.summary) + "</p>" +
            "  </div>" +
            '  <div class="doc-meta">' +
            "    <span>" + B.escapeHtml(item.date) + (item.location ? " · " + B.escapeHtml(item.location) : "") + "</span>" +
            '    <span style="color:var(--cinnabar); font-weight:600;">Xem chi tiết →</span>' +
            "  </div>" +
            "</article>"
          );
        })
        .join("");

      gridEl.querySelectorAll("[data-nt-edit]").forEach(function (btn) {
        btn.addEventListener("click", function (event) {
          event.stopPropagation();
          var id = btn.getAttribute("data-nt-edit");
          var target = items.find(function (i) {
            return i.id === id;
          });
          if (target) openNoticeFormModal(target, isRemoteActive(), handleSave);
        });
      });

      gridEl.querySelectorAll("[data-nt-del]").forEach(function (btn) {
        btn.addEventListener("click", function (event) {
          event.stopPropagation();
          var id = btn.getAttribute("data-nt-del");
          var target = items.find(function (i) {
            return i.id === id;
          });
          if (target) openDeleteNoticeModal(target, isRemoteActive(), handleDelete);
        });
      });

      gridEl.querySelectorAll("[data-nt-card]").forEach(function (card) {
        card.addEventListener("click", function (event) {
          if (event.target.closest("[data-nt-edit], [data-nt-del]")) return;
          var id = card.getAttribute("data-nt-card");
          var target = items.find(function (i) {
            return i.id === id;
          });
          if (target) openNoticeDetailModal(target);
        });
      });
    }

    container.innerHTML =
      '<div class="container">' +
      '  <div class="section-head" style="margin-bottom:14px;">' +
      "    <div>" +
      '      <h1 class="section-title" style="font-size:1.8rem;">Thông báo Khác (Hoạt động Lớp) <span class="zh-display">其他通知</span></h1>' +
      '      <p class="section-desc" id="nt-count-label"></p>' +
      "    </div>" +
      '    <div style="display:flex; gap:8px; flex-wrap:wrap;">' +
      '      <button type="button" class="btn btn-primary btn-sm" id="nt-add-btn" data-cursor="Thêm">+ Thêm thông báo</button>' +
      '      <button type="button" class="btn btn-secondary btn-sm" id="nt-reset-btn" style="display:' + (!isRemoteActive() && hasCustomNotices() ? "inline-flex" : "none") + ';" data-cursor="Khôi phục">↺ Khôi phục gốc</button>' +
      "    </div>" +
      "  </div>" +
      '  <div id="nt-sync-banner"></div>' +
      '  <div class="toolbar">' +
      '    <div class="search-box">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '      <input type="search" id="nt-search-input" class="input-field" placeholder="Tìm sự kiện, hoạt động CLB, lịch nghỉ, địa điểm..." />' +
      "    </div>" +
      '    <div class="filter-pills" id="nt-cat-pills">' +
      '      <button type="button" class="filter-pill is-active" data-cat="all">Tất cả</button>' +
      '      <button type="button" class="filter-pill" data-cat="Hoạt động văn hóa">Hoạt động văn hóa</button>' +
      '      <button type="button" class="filter-pill" data-cat="Sinh hoạt lớp">Sinh hoạt lớp</button>' +
      '      <button type="button" class="filter-pill" data-cat="Lịch nghỉ / Đổi phòng">Lịch nghỉ / Đổi phòng</button>' +
      '      <button type="button" class="filter-pill" data-cat="Nhắc nhở chung">Nhắc nhở chung</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="grid-2" id="nt-grid"></div>' +
      "</div>";

    renderSyncBanner();

    var addBtn = document.getElementById("nt-add-btn");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        openNoticeFormModal(null, isRemoteActive(), handleSave);
      });
    }

    var resetBtn = document.getElementById("nt-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        try {
          global.localStorage.removeItem(LOCAL_NOTICES_KEY);
        } catch (_err) {
          // Bỏ qua
        }
        items = (defaultItems || []).slice();
        resetBtn.style.display = "none";
        renderList();
      });
    }

    var searchInput = document.getElementById("nt-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value;
        renderList();
      });
    }

    container.querySelectorAll("#nt-cat-pills .filter-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        container.querySelectorAll("#nt-cat-pills .filter-pill").forEach(function (p) {
          p.classList.remove("is-active");
        });
        pill.classList.add("is-active");
        state.category = pill.getAttribute("data-cat");
        renderList();
      });
    });

    renderList();
    loadRemote();
  }

  global.ClassNoticesView = {
    render: renderNotices,
    getList: getNoticesList
  };
})(window);
