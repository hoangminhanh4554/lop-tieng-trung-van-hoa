(function (global) {
  "use strict";

  var DONE_STORAGE_KEY = "cch_done_homework";
  var ITEMS_STORAGE_KEY = "cch_homework_custom_v1";
  var SHEET_URL_OVERRIDE_KEY = "cch_sheet_api_url_v1";
  var SESSION_PIN_KEY = "cch_admin_pin_session";

  var remoteCache = null;
  var detectedBackend = null; // "netlify" | "sheets" | "local"

  function getConfig() {
    return global.CLASS_HUB_CONFIG || {};
  }

  function getNetlifyPath() {
    return (getConfig().netlifyApiPath || "/api/homework").trim();
  }

  function getSheetApiUrl() {
    var fromConfig = (getConfig().homeworkApiUrl || "").trim();
    if (fromConfig) return fromConfig;
    try {
      return (global.localStorage.getItem(SHEET_URL_OVERRIDE_KEY) || "").trim();
    } catch (_err) {
      return "";
    }
  }

  function setOverrideApiUrl(url) {
    try {
      if (url) global.localStorage.setItem(SHEET_URL_OVERRIDE_KEY, url.trim());
      else global.localStorage.removeItem(SHEET_URL_OVERRIDE_KEY);
    } catch (_err) {
      // Bỏ qua
    }
  }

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

  function getDoneSet() {
    try {
      var raw = global.localStorage.getItem(DONE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_err) {
      return {};
    }
  }

  function saveDoneSet(map) {
    try {
      global.localStorage.setItem(DONE_STORAGE_KEY, JSON.stringify(map));
    } catch (_err) {
      // Bỏ qua
    }
  }

  function getLocalHomeworkList(defaultItems) {
    try {
      var raw = global.localStorage.getItem(ITEMS_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_err) {
      // Bỏ qua
    }
    return (defaultItems || []).slice();
  }

  function getHomeworkList(defaultItems) {
    if (Array.isArray(remoteCache)) return remoteCache.slice();
    return getLocalHomeworkList(defaultItems);
  }

  function saveLocalHomeworkList(list) {
    try {
      global.localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(list));
    } catch (_err) {
      // Bỏ qua
    }
  }

  function hasCustomHomework() {
    try {
      return Boolean(global.localStorage.getItem(ITEMS_STORAGE_KEY));
    } catch (_err) {
      return false;
    }
  }

  function fetchFromEndpoint(url) {
    return fetch(url, { method: "GET" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        var ct = res.headers.get("content-type") || "";
        if (ct.indexOf("application/json") === -1) throw new Error("Not JSON");
        return res.json();
      })
      .then(function (json) {
        if (!json || json.ok === false || !Array.isArray(json.items)) {
          throw new Error((json && json.error) || "Phản hồi dữ liệu không hợp lệ.");
        }
        return json;
      });
  }

  function resolveAndFetchRemote() {
    var sheetUrl = getSheetApiUrl();
    var isLocalServe =
      global.location.protocol === "file:" ||
      ((global.location.hostname === "localhost" || global.location.hostname === "127.0.0.1") &&
        global.location.port !== "8888");

    if (isLocalServe) {
      if (!sheetUrl) {
        detectedBackend = "local";
        return Promise.resolve(null);
      }
      return fetchFromEndpoint(sheetUrl).then(function (json) {
        detectedBackend = "sheets";
        remoteCache = json.items;
        return { backend: "sheets", items: json.items };
      });
    }

    var netlifyUrl = getNetlifyPath();
    return fetchFromEndpoint(netlifyUrl)
      .then(function (json) {
        detectedBackend = "netlify";
        remoteCache = json.items;
        return { backend: "netlify", items: json.items };
      })
      .catch(function () {
        if (!sheetUrl) {
          detectedBackend = "local";
          return null;
        }
        return fetchFromEndpoint(sheetUrl).then(function (json) {
          detectedBackend = "sheets";
          remoteCache = json.items;
          return { backend: "sheets", items: json.items };
        });
      });
  }

  function postRemoteAction(backend, payload) {
    var isNetlify = backend === "netlify";
    var url = isNetlify ? getNetlifyPath() : getSheetApiUrl();
    var headers = isNetlify
      ? { "Content-Type": "application/json; charset=utf-8" }
      : { "Content-Type": "text/plain;charset=utf-8" };

    return fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().catch(function () {
          throw new Error("HTTP " + res.status);
        }).then(function (json) {
          if (!res.ok || !json || json.ok === false) {
            throw new Error((json && json.error) || "Thao tác thất bại (HTTP " + res.status + ").");
          }
          if (Array.isArray(json.items)) {
            remoteCache = json.items;
          }
          return json.items || [];
        });
      });
  }

  function updateNavHomeworkBadge(defaultHomeworkList) {
    var badge = document.getElementById("nav-hw-count");
    if (!badge) return;
    var items = getHomeworkList(defaultHomeworkList);
    var doneMap = getDoneSet();
    var remaining = items.filter(function (hw) {
      return !doneMap[hw.id];
    }).length;
    badge.textContent = remaining > 0 ? String(remaining) : "";
  }

  function syncRemoteBadgeOnStartup(defaultHomeworkList) {
    return resolveAndFetchRemote()
      .then(function (result) {
        if (result && Array.isArray(result.items)) {
          updateNavHomeworkBadge(result.items);
        } else {
          updateNavHomeworkBadge(defaultHomeworkList);
        }
      })
      .catch(function () {
        updateNavHomeworkBadge(defaultHomeworkList);
      });
  }

  function formatTodayVi() {
    var d = new Date();
    var dd = String(d.getDate()).padStart(2, "0");
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var yyyy = d.getFullYear();
    return dd + "/" + mm + "/" + yyyy;
  }

  function openSheetConfigModal(defaultItems, onConnected) {
    var B = global.ClassBilingual;
    var currentUrl = getSheetApiUrl();

    var html =
      '<h2 style="margin:0 0 10px; font-size:1.3rem;">Cấu hình Đồng bộ Ngoài (Google Sheets) <span class="zh-inline" style="color:var(--cinnabar);">云端同步</span></h2>' +
      '<p style="margin:0 0 12px; font-size:0.9rem; color:var(--ink-secondary);">Khi trang web chạy trên Netlify có Functions, hệ thống tự đồng bộ qua <code>/api/homework</code>. Nếu muốn dùng thêm Google Sheets ngoài, dán URL Web App vào bên dưới.</p>' +
      '<form id="hw-sheet-cfg-form" class="hw-form">' +
      '  <div class="hw-form-group">' +
      '    <label for="hw-cfg-url">URL Web App Google Apps Script (.../exec)</label>' +
      '    <input id="hw-cfg-url" class="input-field" value="' + B.escapeHtml(currentUrl) + '" placeholder="https://script.google.com/macros/s/.../exec" />' +
      "  </div>" +
      '  <div class="hw-form-group">' +
      '    <label for="hw-cfg-pin">Mã PIN quản trị</label>' +
      '    <input id="hw-cfg-pin" type="password" class="input-field" value="' + B.escapeHtml(getSessionPin()) + '" placeholder="Nhập mã PIN quản trị" />' +
      "  </div>" +
      '  <div id="hw-cfg-feedback" style="font-size:0.86rem;"></div>' +
      '  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:4px;">' +
      '    <button type="button" class="btn btn-secondary btn-sm" id="hw-cfg-seed-btn">Đẩy 4 bài mẫu lên Sheet</button>' +
      '    <div style="display:flex; gap:8px;">' +
      '      <button type="button" class="btn btn-secondary btn-sm" id="hw-cfg-clear-btn">Ngắt kết nối Sheet</button>' +
      '      <button type="submit" class="btn btn-primary btn-sm">Kiểm tra &amp; Kết nối</button>' +
      "    </div>" +
      "  </div>" +
      "</form>";

    global.ClassModal.open(html, {
      ariaLabel: "Cấu hình đồng bộ",
      onMount: function (modalRoot) {
        var form = modalRoot.querySelector("#hw-sheet-cfg-form");
        var urlInput = modalRoot.querySelector("#hw-cfg-url");
        var pinInput = modalRoot.querySelector("#hw-cfg-pin");
        var fbEl = modalRoot.querySelector("#hw-cfg-feedback");
        var seedBtn = modalRoot.querySelector("#hw-cfg-seed-btn");
        var clearBtn = modalRoot.querySelector("#hw-cfg-clear-btn");

        function setMsg(text, isError) {
          fbEl.style.color = isError ? "var(--cinnabar)" : "var(--jade)";
          fbEl.textContent = text;
        }

        form.addEventListener("submit", function (event) {
          event.preventDefault();
          var targetUrl = urlInput.value.trim();
          if (!targetUrl) {
            setMsg("Vui lòng dán URL Web App từ Google Apps Script.", true);
            return;
          }
          setMsg("⏳ Đang kiểm tra kết nối...", false);
          fetchFromEndpoint(targetUrl)
            .then(function (json) {
              setOverrideApiUrl(targetUrl);
              if (pinInput.value.trim()) setSessionPin(pinInput.value.trim());
              remoteCache = json.items;
              detectedBackend = "sheets";
              setMsg("✓ Kết nối thành công (" + json.items.length + " bài tập).", false);
              global.setTimeout(function () {
                global.ClassModal.close();
                onConnected();
              }, 500);
            })
            .catch(function (err) {
              setMsg("Không kết nối được: " + err.message, true);
            });
        });

        seedBtn.addEventListener("click", function () {
          var targetUrl = urlInput.value.trim();
          var pin = pinInput.value.trim();
          if (!targetUrl || !pin) {
            setMsg("Cần nhập cả URL Web App và Mã PIN quản trị.", true);
            return;
          }
          setMsg("⏳ Đang gửi 4 bài tập mẫu...", false);
          fetch(targetUrl, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({ action: "seed", pin: pin, items: defaultItems || [] })
          })
            .then(function (r) { return r.json(); })
            .then(function (json) {
              if (!json || json.ok === false) throw new Error((json && json.error) || "Thất bại");
              setOverrideApiUrl(targetUrl);
              setSessionPin(pin);
              remoteCache = json.items || [];
              detectedBackend = "sheets";
              global.ClassModal.close();
              onConnected();
            })
            .catch(function (err) {
              setMsg("Lỗi: " + err.message, true);
            });
        });

        clearBtn.addEventListener("click", function () {
          setOverrideApiUrl("");
          remoteCache = null;
          detectedBackend = null;
          global.ClassModal.close();
          onConnected();
        });
      }
    });
  }

  function openHomeworkFormModal(existingHw, isRemoteMode, onSave) {
    var B = global.ClassBilingual;
    var isEdit = Boolean(existingHw);
    var hw = existingHw || {
      title: { vi: "", zh: "", pinyin: "" },
      subject: "Ngữ âm",
      level: "HSK 1",
      dueDate: "",
      status: "Đang mở",
      summary: "",
      requirements: [],
      submissionNote: "",
      resourceUrl: "#folders"
    };

    var reqText = (hw.requirements || []).join("\n");

    var html =
      '<h2 style="margin:0 0 14px; font-size:1.35rem;">' +
      (isEdit ? "Chỉnh sửa Bài tập · <span class='zh-inline' style='color:var(--cinnabar);'>修改作业</span>" : "Thêm Bài tập mới · <span class='zh-inline' style='color:var(--cinnabar);'>发布新作业</span>") +
      "</h2>" +
      '<form id="hw-editor-form" class="hw-form">' +
      (isRemoteMode
        ? '<div class="hw-form-group" style="background:rgba(184,139,38,0.1); padding:10px 12px; border-radius:10px; border:1px solid rgba(184,139,38,0.35);">' +
          '  <label for="hw-f-pin">Mã PIN quản trị lớp * (lưu chung cho cả lớp)</label>' +
          '  <input id="hw-f-pin" type="password" class="input-field" style="background:#fff;" required value="' + B.escapeHtml(getSessionPin()) + '" placeholder="Nhập mã PIN quản trị (VD: 202688)" />' +
          "</div>"
        : "") +
      '  <div class="hw-form-group">' +
      '    <label for="hw-f-title-vi">Tiêu đề bài tập (Tiếng Việt) *</label>' +
      '    <input id="hw-f-title-vi" class="input-field" required value="' + B.escapeHtml(hw.title && hw.title.vi) + '" placeholder="Ví dụ: Luyện đọc bài khóa số 5" />' +
      "  </div>" +
      '  <div class="grid-2" style="gap:12px;">' +
      '    <div class="hw-form-group">' +
      '      <label for="hw-f-title-zh">Tiêu đề chữ Hán</label>' +
      '      <input id="hw-f-title-zh" class="input-field" value="' + B.escapeHtml(hw.title && hw.title.zh) + '" placeholder="Ví dụ: 第五课课文朗读" />' +
      "    </div>" +
      '    <div class="hw-form-group">' +
      '      <label for="hw-f-title-pinyin">Phiên âm Pinyin</label>' +
      '      <input id="hw-f-title-pinyin" class="input-field" value="' + B.escapeHtml(hw.title && hw.title.pinyin) + '" placeholder="Ví dụ: Dì wǔ kè kèwén lǎngdú" />' +
      "    </div>" +
      "  </div>" +
      '  <div class="grid-3" style="gap:12px;">' +
      '    <div class="hw-form-group">' +
      '      <label for="hw-f-subject">Phân môn</label>' +
      '      <input id="hw-f-subject" class="input-field" value="' + B.escapeHtml(hw.subject || "Ngữ âm") + '" placeholder="Ngữ âm, Chữ Hán..." />' +
      "    </div>" +
      '    <div class="hw-form-group">' +
      '      <label for="hw-f-level">Cấp độ</label>' +
      '      <input id="hw-f-level" class="input-field" value="' + B.escapeHtml(hw.level || "HSK 1") + '" placeholder="HSK 1, Văn hóa..." />' +
      "    </div>" +
      '    <div class="hw-form-group">' +
      '      <label for="hw-f-status">Trạng thái</label>' +
      '      <select id="hw-f-status" class="select-field">' +
      '        <option value="Đang mở" ' + (hw.status === "Đang mở" ? "selected" : "") + '>Đang mở</option>' +
      '        <option value="Sắp hạn" ' + (hw.status === "Sắp hạn" ? "selected" : "") + '>Sắp hạn</option>' +
      "      </select>" +
      "    </div>" +
      "  </div>" +
      '  <div class="grid-2" style="gap:12px;">' +
      '    <div class="hw-form-group">' +
      '      <label for="hw-f-due">Hạn nộp</label>' +
      '      <input id="hw-f-due" class="input-field" value="' + B.escapeHtml(hw.dueDate || "") + '" placeholder="Ví dụ: 25/12/2026 · 21:00" />' +
      "    </div>" +
      '    <div class="hw-form-group">' +
      '      <label for="hw-f-url">Liên kết tài liệu</label>' +
      '      <input id="hw-f-url" class="input-field" value="' + B.escapeHtml(hw.resourceUrl || "#folders") + '" placeholder="#folders hoặc URL Drive" />' +
      "    </div>" +
      "  </div>" +
      '  <div class="hw-form-group">' +
      '    <label for="hw-f-summary">Mô tả tóm tắt *</label>' +
      '    <textarea id="hw-f-summary" class="input-field hw-textarea" rows="2" required placeholder="Mô tả nội dung bài tập...">' + B.escapeHtml(hw.summary || "") + "</textarea>" +
      "  </div>" +
      '  <div class="hw-form-group">' +
      '    <label for="hw-f-reqs">Danh sách yêu cầu (mỗi dòng 1 ý)</label>' +
      '    <textarea id="hw-f-reqs" class="input-field hw-textarea" rows="3" placeholder="Ý 1...&#10;Ý 2...">' + B.escapeHtml(reqText) + "</textarea>" +
      "  </div>" +
      '  <div class="hw-form-group">' +
      '    <label for="hw-f-submit">Cách nộp bài</label>' +
      '    <input id="hw-f-submit" class="input-field" value="' + B.escapeHtml(hw.submissionNote || "") + '" placeholder="Ví dụ: Nộp ghi âm lên Drive lớp" />' +
      "  </div>" +
      '  <div id="hw-form-error" style="color:var(--cinnabar); font-size:0.86rem;"></div>' +
      '  <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:4px;">' +
      '    <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Hủy</button>' +
      '    <button type="submit" class="btn btn-primary btn-sm" id="hw-form-submit-btn">' + (isEdit ? "Lưu thay đổi" : "Thêm bài tập") + "</button>" +
      "  </div>" +
      "</form>";

    global.ClassModal.open(html, {
      ariaLabel: isEdit ? "Chỉnh sửa bài tập" : "Thêm bài tập mới",
      onMount: function (modalRoot) {
        var form = modalRoot.querySelector("#hw-editor-form");
        var errEl = modalRoot.querySelector("#hw-form-error");
        var submitBtn = modalRoot.querySelector("#hw-form-submit-btn");
        if (!form) return;

        form.addEventListener("submit", function (event) {
          event.preventDefault();
          var titleVi = form.querySelector("#hw-f-title-vi").value.trim();
          var summary = form.querySelector("#hw-f-summary").value.trim();
          var pinEl = form.querySelector("#hw-f-pin");
          var pin = pinEl ? pinEl.value.trim() : "";
          if (!titleVi || !summary) return;
          if (isRemoteMode && !pin) {
            errEl.textContent = "Vui lòng nhập mã PIN quản trị lớp.";
            return;
          }

          var reqRaw = form.querySelector("#hw-f-reqs").value;
          var reqs = reqRaw
            .split(/\r?\n/)
            .map(function (line) {
              return line.trim();
            })
            .filter(Boolean);

          var nextItem = {
            id: isEdit ? hw.id : "hw-" + Date.now(),
            title: {
              vi: titleVi,
              zh: form.querySelector("#hw-f-title-zh").value.trim(),
              pinyin: form.querySelector("#hw-f-title-pinyin").value.trim()
            },
            subject: form.querySelector("#hw-f-subject").value.trim() || "Chung",
            level: form.querySelector("#hw-f-level").value.trim() || "Chung",
            assignedDate: isEdit && hw.assignedDate ? hw.assignedDate : formatTodayVi(),
            dueDate: form.querySelector("#hw-f-due").value.trim() || "Đang cập nhật",
            status: form.querySelector("#hw-f-status").value || "Đang mở",
            summary: summary,
            requirements: reqs,
            submissionNote: form.querySelector("#hw-f-submit").value.trim() || "Nộp theo hướng dẫn trên lớp.",
            resourceUrl: form.querySelector("#hw-f-url").value.trim() || "#folders"
          };

          if (isRemoteMode) {
            errEl.textContent = "";
            submitBtn.disabled = true;
            submitBtn.textContent = "Đang đồng bộ lên máy chủ...";
            Promise.resolve(onSave(nextItem, isEdit, pin))
              .then(function () {
                setSessionPin(pin);
                global.ClassModal.close();
              })
              .catch(function (err) {
                submitBtn.disabled = false;
                submitBtn.textContent = isEdit ? "Lưu thay đổi" : "Thêm bài tập";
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

  function openDeleteHomeworkModal(hw, isRemoteMode, onDelete) {
    var B = global.ClassBilingual;
    var html =
      '<h2 style="margin:0 0 10px; font-size:1.3rem;">Xóa bài tập · <span class="zh-inline" style="color:var(--cinnabar);">删除作业</span></h2>' +
      '<p style="margin:0 0 14px; font-size:0.94rem; color:var(--ink-secondary);">Bạn có chắc muốn xóa bài tập: <strong style="color:var(--ink-primary);">' +
      B.escapeHtml(hw.title && hw.title.vi) +
      "</strong>?</p>" +
      '<form id="hw-delete-form" class="hw-form">' +
      (isRemoteMode
        ? '<div class="hw-form-group" style="background:rgba(185,28,28,0.06); padding:10px 12px; border-radius:10px; border:1px solid rgba(185,28,28,0.22);">' +
          '  <label for="hw-del-pin">Mã PIN quản trị lớp * (để xóa cho cả lớp)</label>' +
          '  <input id="hw-del-pin" type="password" class="input-field" style="background:#fff;" required value="' + B.escapeHtml(getSessionPin()) + '" placeholder="Nhập mã PIN quản trị (VD: 202688)" />' +
          "</div>"
        : "") +
      '  <div id="hw-del-error" style="color:var(--cinnabar); font-size:0.86rem;"></div>' +
      '  <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:4px;">' +
      '    <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Hủy</button>' +
      '    <button type="submit" class="btn btn-primary btn-sm" id="hw-del-submit-btn">Xác nhận xóa</button>' +
      "  </div>" +
      "</form>";

    global.ClassModal.open(html, {
      ariaLabel: "Xác nhận xóa bài tập",
      onMount: function (modalRoot) {
        var form = modalRoot.querySelector("#hw-delete-form");
        var pinInput = modalRoot.querySelector("#hw-del-pin");
        var errEl = modalRoot.querySelector("#hw-del-error");
        var submitBtn = modalRoot.querySelector("#hw-del-submit-btn");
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
          Promise.resolve(onDelete(hw.id, pin))
            .then(function () {
              if (pin) setSessionPin(pin);
              global.ClassModal.close();
            })
            .catch(function (err) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Xác nhận xóa";
              errEl.textContent = err.message || "Không xóa được bài tập.";
            });
        });
      }
    });
  }

  function openHomeworkModal(hw, isDone, isRemoteMode, callbacks) {
    var B = global.ClassBilingual;
    var reqsHtml = (hw.requirements || []).length
      ? '<ul class="hw-checklist">' +
        hw.requirements
          .map(function (r) {
            return "<li>" + B.escapeHtml(r) + "</li>";
          })
          .join("") +
        "</ul>"
      : "";

    var html =
      '<div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:10px;">' +
      '  <span class="badge ' + (hw.status === "Sắp hạn" ? "badge-cinnabar" : "badge-gold") + '">' + B.escapeHtml(hw.status) + "</span>" +
      '  <span class="badge badge-jade">' + B.escapeHtml(hw.level) + " · " + B.escapeHtml(hw.subject) + "</span>" +
      '  <span style="font-size:0.82rem; color:var(--ink-muted);">Hạn nộp: <strong>' + B.escapeHtml(hw.dueDate) + "</strong></span>" +
      "</div>" +
      '<h2 style="margin:0 0 6px; font-size:1.35rem;">' + B.escapeHtml(hw.title.vi) + "</h2>" +
      (hw.title.zh
        ? '<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:12px;">' +
          '  <span class="zh-display" style="font-size:1.15rem; color:var(--cinnabar); font-weight:700;">' + B.escapeHtml(hw.title.zh) + "</span>" +
          (hw.title.pinyin ? '<span class="pinyin-text">' + B.escapeHtml(hw.title.pinyin) + "</span>" : "") +
          B.renderSpeakButton(hw.title.zh, "Nghe tên bài tập") +
          "</div>"
        : "") +
      '<div class="surface-card" style="background:var(--bg-paper); padding:16px; margin-bottom:14px;">' +
      '  <strong style="display:block; margin-bottom:6px;">Nội dung &amp; Yêu cầu chi tiết</strong>' +
      '  <p style="margin:0 0 8px; font-size:0.92rem; color:var(--ink-secondary);">' + B.escapeHtml(hw.summary) + "</p>" +
      reqsHtml +
      "</div>" +
      '<div class="surface-card" style="background:rgba(184,139,38,0.08); border-color:rgba(184,139,38,0.3); padding:14px 16px; margin-bottom:14px;">' +
      '  <strong style="display:block; margin-bottom:4px;">Hình thức nộp bài</strong>' +
      '  <p style="margin:0; font-size:0.9rem; color:var(--ink-primary);">' + B.escapeHtml(hw.submissionNote) + "</p>" +
      "</div>" +
      '<div id="modal-hw-delete-confirm" style="display:none; padding:12px; border-radius:10px; background:rgba(185,28,28,0.08); border:1px solid rgba(185,28,28,0.25); margin-bottom:12px;">' +
      '  <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between;">' +
      (isRemoteMode
        ? '<input type="password" id="modal-hw-del-pin" class="input-field" style="flex:1 1 180px; background:#fff;" value="' + B.escapeHtml(getSessionPin()) + '" placeholder="Nhập mã PIN để xóa bài..." />'
        : '<span style="font-size:0.88rem;">Xác nhận xóa bài tập này?</span>') +
      '    <div style="display:flex; gap:6px;">' +
      '      <button type="button" class="btn btn-secondary btn-sm" id="modal-hw-del-cancel">Hủy</button>' +
      '      <button type="button" class="btn btn-primary btn-sm" id="modal-hw-del-confirm">Xác nhận xóa</button>' +
      "    </div>" +
      "  </div>" +
      '  <div id="modal-hw-del-err" style="color:var(--cinnabar); font-size:0.82rem; margin-top:6px;"></div>' +
      "</div>" +
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '  <div style="display:flex; gap:8px; flex-wrap:wrap;">' +
      '    <button type="button" class="hw-check-btn ' + (isDone ? "is-checked" : "") + '" id="modal-hw-toggle">' +
      (isDone ? "✓ Đã hoàn thành" : "○ Đánh dấu đã làm") +
      "    </button>" +
      '    <button type="button" class="btn btn-secondary btn-sm" id="modal-hw-edit" data-cursor="Sửa">✎ Sửa bài</button>' +
      '    <button type="button" class="btn btn-secondary btn-sm" id="modal-hw-delete" style="color:var(--cinnabar);" data-cursor="Xóa">Xóa</button>' +
      "  </div>" +
      '  <a href="' + B.escapeHtml(hw.resourceUrl || "#folders") + '" class="btn btn-primary btn-sm" data-modal-close data-cursor="Tài liệu">Tài liệu liên quan →</a>' +
      "</div>";

    global.ClassModal.open(html, {
      ariaLabel: hw.title.vi,
      onMount: function (modalRoot) {
        var toggleBtn = modalRoot.querySelector("#modal-hw-toggle");
        if (toggleBtn && callbacks.onToggleDone) {
          toggleBtn.addEventListener("click", function () {
            var nextDone = callbacks.onToggleDone(hw.id);
            toggleBtn.classList.toggle("is-checked", nextDone);
            toggleBtn.textContent = nextDone ? "✓ Đã hoàn thành" : "○ Đánh dấu đã làm";
          });
        }
        var editBtn = modalRoot.querySelector("#modal-hw-edit");
        if (editBtn && callbacks.onEdit) {
          editBtn.addEventListener("click", function () {
            callbacks.onEdit(hw);
          });
        }
        var delBtn = modalRoot.querySelector("#modal-hw-delete");
        var delBox = modalRoot.querySelector("#modal-hw-delete-confirm");
        var delCancel = modalRoot.querySelector("#modal-hw-del-cancel");
        var delConfirm = modalRoot.querySelector("#modal-hw-del-confirm");
        var delPinInput = modalRoot.querySelector("#modal-hw-del-pin");
        var delErr = modalRoot.querySelector("#modal-hw-del-err");

        if (delBtn && delBox) {
          delBtn.addEventListener("click", function () {
            delBox.style.display = "block";
          });
        }
        if (delCancel && delBox) {
          delCancel.addEventListener("click", function () {
            delBox.style.display = "none";
          });
        }
        if (delConfirm && callbacks.onDelete) {
          delConfirm.addEventListener("click", function () {
            var pin = delPinInput ? delPinInput.value.trim() : "";
            if (isRemoteMode && !pin) {
              delErr.textContent = "Vui lòng nhập mã PIN quản trị.";
              return;
            }
            delConfirm.disabled = true;
            Promise.resolve(callbacks.onDelete(hw.id, pin))
              .then(function () {
                if (pin) setSessionPin(pin);
                global.ClassModal.close();
              })
              .catch(function (err) {
                delConfirm.disabled = false;
                delErr.textContent = err.message || "Không xóa được bài tập.";
              });
          });
        }
      }
    });
  }

  function downloadJsonFile(filename, dataObj) {
    var blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function renderHomework(container, data) {
    var B = global.ClassBilingual;
    var defaultItems = data.homework || [];
    var items = getHomeworkList(defaultItems);
    var doneMap = getDoneSet();
    var remoteLoading = false;

    var state = {
      query: "",
      status: "all",
      subject: "all"
    };

    function isRemoteActive() {
      return detectedBackend === "netlify" || detectedBackend === "sheets";
    }

    function refreshSubjectOptions() {
      var subjSelect = document.getElementById("hw-subject-select");
      if (!subjSelect) return;
      var currentVal = state.subject;
      var subjects = [];
      items.forEach(function (hw) {
        if (hw.subject && subjects.indexOf(hw.subject) === -1) subjects.push(hw.subject);
      });
      subjSelect.innerHTML =
        '<option value="all">Mọi phân môn</option>' +
        subjects
          .map(function (s) {
            return '<option value="' + B.escapeHtml(s) + '">' + B.escapeHtml(s) + "</option>";
          })
          .join("");
      if (subjects.indexOf(currentVal) !== -1) {
        subjSelect.value = currentVal;
      } else {
        state.subject = "all";
      }
    }

    function renderSyncBanner() {
      var bannerEl = document.getElementById("hw-sync-banner");
      if (!bannerEl) return;
      if (remoteLoading) {
        bannerEl.innerHTML =
          '<div class="surface-card" style="padding:12px 16px; margin-bottom:16px; background:rgba(27,101,80,0.08); border-color:rgba(27,101,80,0.3);"><strong>⏳ Đang tải danh sách bài tập chung của lớp...</strong></div>';
        return;
      }

      if (detectedBackend === "netlify") {
        bannerEl.innerHTML =
          '<div class="surface-card" style="padding:12px 16px; margin-bottom:16px; background:rgba(27,101,80,0.09); border-color:rgba(27,101,80,0.32); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">' +
          '  <div style="font-size:0.88rem;"><strong style="color:var(--jade);">🌐 Đang đồng bộ chung cho cả lớp (Netlify Cloud)</strong> — Mọi thay đổi với mã PIN hợp lệ sẽ hiển thị ngay cho tất cả thành viên.</div>' +
          '  <button type="button" class="btn btn-secondary btn-sm" id="hw-refresh-remote-btn" data-cursor="Làm mới">↻ Làm mới</button>' +
          "</div>";
      } else if (detectedBackend === "sheets") {
        bannerEl.innerHTML =
          '<div class="surface-card" style="padding:12px 16px; margin-bottom:16px; background:rgba(27,101,80,0.09); border-color:rgba(27,101,80,0.32); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">' +
          '  <div style="font-size:0.88rem;"><strong style="color:var(--jade);">🌐 Đang đồng bộ chung (Google Sheets)</strong> — Mọi thay đổi với mã PIN hợp lệ sẽ hiển thị cho cả lớp.</div>' +
          '  <div style="display:flex; gap:8px;">' +
          '    <button type="button" class="btn btn-secondary btn-sm" id="hw-refresh-remote-btn" data-cursor="Làm mới">↻ Làm mới</button>' +
          '    <button type="button" class="btn btn-secondary btn-sm" id="hw-open-cfg-btn" data-cursor="Cấu hình">⚙ Cấu hình</button>' +
          "  </div>" +
          "</div>";
      } else {
        bannerEl.innerHTML =
          '<div class="surface-card" style="padding:12px 16px; margin-bottom:16px; background:rgba(184,139,38,0.1); border:1px dashed var(--gold); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">' +
          '  <div style="font-size:0.88rem; color:var(--ink-primary);"><strong>Chế độ xem trước cục bộ:</strong> Khi triển khai lên Netlify (có Functions), bài tập sẽ tự đồng bộ qua <code>/api/homework</code> cho cả lớp.</div>' +
          '  <button type="button" class="btn btn-secondary btn-sm" id="hw-open-cfg-btn" data-cursor="Kết nối">⚙ Cấu hình Sheet ngoài</button>' +
          "</div>";
      }

      var cfgBtn = document.getElementById("hw-open-cfg-btn");
      if (cfgBtn) {
        cfgBtn.addEventListener("click", function () {
          openSheetConfigModal(defaultItems, function () {
            renderHomework(container, data);
          });
        });
      }

      var refreshBtn = document.getElementById("hw-refresh-remote-btn");
      if (refreshBtn) {
        refreshBtn.addEventListener("click", function () {
          loadFromRemote();
        });
      }
    }

    function applyUpdatedList(nextList, persistLocal) {
      items = nextList;
      if (persistLocal) saveLocalHomeworkList(items);
      updateNavHomeworkBadge(defaultItems);
      refreshSubjectOptions();
      var resetBtn = document.getElementById("hw-reset-btn");
      if (resetBtn) {
        resetBtn.style.display = !isRemoteActive() && hasCustomHomework() ? "inline-flex" : "none";
      }
      renderList();
    }

    function loadFromRemote() {
      remoteLoading = true;
      renderSyncBanner();
      resolveAndFetchRemote()
        .then(function (result) {
          remoteLoading = false;
          renderSyncBanner();
          if (result && Array.isArray(result.items)) {
            applyUpdatedList(result.items, false);
          } else {
            applyUpdatedList(getLocalHomeworkList(defaultItems), false);
          }
        })
        .catch(function () {
          remoteLoading = false;
          detectedBackend = "local";
          renderSyncBanner();
          applyUpdatedList(getLocalHomeworkList(defaultItems), false);
        });
    }

    function toggleDone(id) {
      doneMap[id] = !doneMap[id];
      if (!doneMap[id]) delete doneMap[id];
      saveDoneSet(doneMap);
      updateNavHomeworkBadge(defaultItems);
      renderList();
      return Boolean(doneMap[id]);
    }

    function handleSaveItem(nextItem, isEdit, pin) {
      if (isRemoteActive()) {
        return postRemoteAction(detectedBackend, {
          action: isEdit ? "update" : "create",
          pin: pin,
          item: nextItem
        }).then(function (remoteItems) {
          applyUpdatedList(remoteItems, false);
        });
      }

      var nextList;
      if (isEdit) {
        nextList = items.map(function (item) {
          return item.id === nextItem.id ? nextItem : item;
        });
      } else {
        nextList = [nextItem].concat(items);
      }
      applyUpdatedList(nextList, true);
      return Promise.resolve();
    }

    function handleDeleteItem(id, pin) {
      if (isRemoteActive()) {
        return postRemoteAction(detectedBackend, {
          action: "delete",
          id: id,
          pin: pin
        }).then(function (remoteItems) {
          applyUpdatedList(remoteItems, false);
        });
      }

      var nextList = items.filter(function (item) {
        return item.id !== id;
      });
      applyUpdatedList(nextList, true);
      return Promise.resolve();
    }

    function renderList() {
      var doneCount = items.filter(function (hw) {
        return Boolean(doneMap[hw.id]);
      }).length;
      var summaryEl = document.getElementById("hw-progress-label");
      if (summaryEl) {
        summaryEl.textContent =
          "Tiến độ cá nhân: " +
          doneCount +
          " / " +
          items.length +
          " bài tập · " +
          (isRemoteActive() ? "Dữ liệu đang đồng bộ chung cho cả lớp." : "Có thể thêm, sửa hoặc xuất homework.json.");
      }

      var qNorm = B.normalizeSearch(state.query);
      var filtered = items.filter(function (hw) {
        var isDone = Boolean(doneMap[hw.id]);
        if (state.status === "pending" && isDone) return false;
        if (state.status === "done" && !isDone) return false;
        if (state.status === "urgent" && hw.status !== "Sắp hạn") return false;
        if (state.subject !== "all" && hw.subject !== state.subject) return false;

        if (qNorm) {
          var hay = B.normalizeSearch([hw.title.vi, hw.title.zh, hw.title.pinyin, hw.subject, hw.summary].join(" "));
          if (hay.indexOf(qNorm) === -1) return false;
        }
        return true;
      });

      var listEl = document.getElementById("hw-grid");
      if (!listEl) return;

      if (!filtered.length) {
        listEl.innerHTML =
          '<div class="empty-state" style="grid-column:1 / -1;"><strong>Chưa có bài tập nào khớp bộ lọc</strong><p style="margin:6px 0 0;">Thử chọn "Tất cả" hoặc bấm "+ Thêm bài tập" để tạo bài mới.</p></div>';
        return;
      }

      listEl.innerHTML = filtered
        .map(function (hw) {
          var isDone = Boolean(doneMap[hw.id]);
          var statusBadge = hw.status === "Sắp hạn" ? "badge-cinnabar" : "badge-gold";
          return (
            '<article class="surface-card is-interactive hw-card ' + (isDone ? "is-done" : "") + '" data-hw-card="' + B.escapeHtml(hw.id) + '" data-cursor="Chi tiết">' +
            "  <div>" +
            '    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
            '      <div style="display:flex; gap:6px; flex-wrap:wrap;">' +
            '        <span class="badge ' + statusBadge + '">' + B.escapeHtml(hw.status) + "</span>" +
            '        <span class="badge badge-jade">' + B.escapeHtml(hw.subject) + " · " + B.escapeHtml(hw.level) + "</span>" +
            "      </div>" +
            '      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">' +
            '        <button type="button" class="icon-btn btn-sm" style="padding:5px 10px; font-size:0.78rem;" data-hw-edit="' + B.escapeHtml(hw.id) + '" title="Chỉnh sửa bài tập" data-cursor="Sửa">✎ Sửa</button>' +
            '        <button type="button" class="icon-btn btn-sm" style="padding:5px 10px; font-size:0.78rem; color:var(--cinnabar);" data-hw-delete="' + B.escapeHtml(hw.id) + '" title="Xóa bài tập" data-cursor="Xóa">✕ Xóa</button>' +
            '        <button type="button" class="hw-check-btn ' + (isDone ? "is-checked" : "") + '" data-hw-toggle="' + B.escapeHtml(hw.id) + '" data-cursor="Đánh dấu">' +
            (isDone ? "✓ Đã làm" : "○ Chưa làm") +
            "        </button>" +
            "      </div>" +
            "    </div>" +
            '    <h2 style="margin:12px 0 4px; font-size:1.08rem;">' + B.escapeHtml(hw.title.vi) + "</h2>" +
            (hw.title.zh
              ? '<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">' +
                '  <span class="zh-inline" style="color:var(--cinnabar); font-size:0.9rem;">' + B.escapeHtml(hw.title.zh) + "</span>" +
                (hw.title.pinyin ? '<span class="pinyin-text" style="font-size:0.84rem;">' + B.escapeHtml(hw.title.pinyin) + "</span>" : "") +
                B.renderSpeakButton(hw.title.zh, "Nghe tên bài tập") +
                "</div>"
              : "") +
            '    <p style="margin:0; font-size:0.9rem; color:var(--ink-secondary);">' + B.escapeHtml(hw.summary) + "</p>" +
            "  </div>" +
            '  <div class="doc-meta">' +
            '    <span>Hạn nộp: <strong style="color:var(--cinnabar);">' + B.escapeHtml(hw.dueDate) + "</strong></span>" +
            '    <span style="color:var(--cinnabar); font-weight:600;">Xem chi tiết →</span>' +
            "  </div>" +
            "</article>"
          );
        })
        .join("");

      listEl.querySelectorAll("[data-hw-toggle]").forEach(function (btn) {
        btn.addEventListener("click", function (event) {
          event.stopPropagation();
          toggleDone(btn.getAttribute("data-hw-toggle"));
        });
      });

      listEl.querySelectorAll("[data-hw-edit]").forEach(function (btn) {
        btn.addEventListener("click", function (event) {
          event.stopPropagation();
          var id = btn.getAttribute("data-hw-edit");
          var hw = items.find(function (item) {
            return item.id === id;
          });
          if (hw) openHomeworkFormModal(hw, isRemoteActive(), handleSaveItem);
        });
      });

      listEl.querySelectorAll("[data-hw-delete]").forEach(function (btn) {
        btn.addEventListener("click", function (event) {
          event.stopPropagation();
          var id = btn.getAttribute("data-hw-delete");
          var hw = items.find(function (item) {
            return item.id === id;
          });
          if (hw) openDeleteHomeworkModal(hw, isRemoteActive(), handleDeleteItem);
        });
      });

      listEl.querySelectorAll("[data-hw-card]").forEach(function (card) {
        card.addEventListener("click", function (event) {
          if (event.target.closest("[data-hw-toggle], [data-hw-edit], [data-hw-delete], [data-speak-zh]")) return;
          var id = card.getAttribute("data-hw-card");
          var hw = items.find(function (item) {
            return item.id === id;
          });
          if (hw) {
            openHomeworkModal(hw, Boolean(doneMap[hw.id]), isRemoteActive(), {
              onToggleDone: toggleDone,
              onEdit: function (targetHw) {
                openHomeworkFormModal(targetHw, isRemoteActive(), handleSaveItem);
              },
              onDelete: handleDeleteItem
            });
          }
        });
      });
    }

    container.innerHTML =
      '<div class="container">' +
      '  <div class="section-head" style="margin-bottom:14px;">' +
      "    <div>" +
      '      <h1 class="section-title" style="font-size:1.8rem;">Bài tập về nhà &amp; Thông báo <span class="zh-display">作业通知</span></h1>' +
      '      <p class="section-desc" id="hw-progress-label"></p>' +
      "    </div>" +
      '    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">' +
      '      <button type="button" class="btn btn-primary btn-sm" id="hw-add-btn" data-cursor="Thêm">+ Thêm bài tập</button>' +
      '      <button type="button" class="btn btn-secondary btn-sm" id="hw-export-btn" data-cursor="Xuất JSON">↓ Xuất homework.json</button>' +
      '      <button type="button" class="btn btn-secondary btn-sm" id="hw-reset-btn" style="display:' + (!isRemoteActive() && hasCustomHomework() ? "inline-flex" : "none") + ';" data-cursor="Khôi phục">↺ Khôi phục gốc</button>' +
      "    </div>" +
      "  </div>" +
      '  <div id="hw-sync-banner"></div>' +
      '  <div class="toolbar">' +
      '    <div class="search-box">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '      <input type="search" id="hw-search-input" class="input-field" placeholder="Tìm bài tập theo tên Việt, chữ Hán, Pinyin..." />' +
      "    </div>" +
      '    <div class="filter-pills" id="hw-status-pills">' +
      '      <button type="button" class="filter-pill is-active" data-status="all">Tất cả</button>' +
      '      <button type="button" class="filter-pill" data-status="urgent">Sắp hạn</button>' +
      '      <button type="button" class="filter-pill" data-status="pending">Chưa làm</button>' +
      '      <button type="button" class="filter-pill" data-status="done">Đã làm</button>' +
      "    </div>" +
      '    <select id="hw-subject-select" class="select-field" style="width:auto;" aria-label="Lọc theo phân môn"></select>' +
      "  </div>" +
      '  <div class="grid-2" id="hw-grid"></div>' +
      "</div>";

    renderSyncBanner();
    refreshSubjectOptions();

    var addBtn = document.getElementById("hw-add-btn");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        openHomeworkFormModal(null, isRemoteActive(), handleSaveItem);
      });
    }

    var exportBtn = document.getElementById("hw-export-btn");
    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        downloadJsonFile("homework.json", items);
      });
    }

    var resetBtn = document.getElementById("hw-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        try {
          global.localStorage.removeItem(ITEMS_STORAGE_KEY);
        } catch (_err) {
          // Bỏ qua
        }
        items = (defaultItems || []).slice();
        updateNavHomeworkBadge(defaultItems);
        refreshSubjectOptions();
        resetBtn.style.display = "none";
        renderList();
      });
    }

    var searchInput = document.getElementById("hw-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value;
        renderList();
      });
    }

    container.querySelectorAll("#hw-status-pills .filter-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        container.querySelectorAll("#hw-status-pills .filter-pill").forEach(function (p) {
          p.classList.remove("is-active");
        });
        pill.classList.add("is-active");
        state.status = pill.getAttribute("data-status");
        renderList();
      });
    });

    var subjSelect = document.getElementById("hw-subject-select");
    if (subjSelect) {
      subjSelect.addEventListener("change", function () {
        state.subject = subjSelect.value;
        renderList();
      });
    }

    renderList();
    loadFromRemote();
  }

  global.ClassHomeworkView = {
    render: renderHomework,
    updateNavBadge: updateNavHomeworkBadge,
    syncRemoteBadgeOnStartup: syncRemoteBadgeOnStartup,
    getCurrentList: getHomeworkList
  };
})(window);
