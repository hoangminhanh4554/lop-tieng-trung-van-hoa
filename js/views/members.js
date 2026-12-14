(function (global) {
  "use strict";

  function openMemberModal(member) {
    var B = global.ClassBilingual;
    var shortZh = (member.nameZh || "文").slice(-2);

    var extraTags = [];
    if (member.studentId) extraTags.push('<span class="badge badge-neutral">MSV: ' + B.escapeHtml(member.studentId) + "</span>");
    if (member.gender) extraTags.push('<span class="badge badge-neutral">' + B.escapeHtml(member.gender) + "</span>");
    if (member.hometown) extraTags.push('<span class="badge badge-gold">Quê quán: ' + B.escapeHtml(member.hometown) + "</span>");

    var html =
      '<div style="display:flex; align-items:center; gap:16px; margin-bottom:16px;">' +
      '  <div class="member-avatar" style="width:68px; height:68px; font-size:1.8rem; background:' + B.escapeHtml(member.avatarColor || "#b91c1c") + ';">' + B.escapeHtml(shortZh) + "</div>" +
      "  <div>" +
      (member.stt ? '<div style="font-size:0.78rem; color:var(--ink-muted); font-weight:700;">STT #' + B.escapeHtml(member.stt) + " · Lớp 26C5</div>" : "") +
      '    <h2 style="margin:0 0 4px; font-size:1.45rem;">' + B.escapeHtml(member.nameVi) + "</h2>" +
      '    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '      <span class="zh-display" style="font-size:1.25rem; color:var(--cinnabar); font-weight:700;">' + B.escapeHtml(member.nameZh) + "</span>" +
      '      <span class="pinyin-text">' + B.escapeHtml(member.pinyin) + "</span>" +
      B.renderSpeakButton(member.nameZh, "Nghe tên tiếng Trung") +
      "    </div>" +
      "  </div>" +
      "</div>" +
      '<div class="member-tags" style="margin-bottom:16px;">' +
      '  <span class="badge badge-cinnabar">' + B.escapeHtml(member.role || "Thành viên") + "</span>" +
      '  <span class="badge badge-jade">Trình độ đầu vào: ' + B.escapeHtml(member.hskLevel || "Đang cập nhật") + "</span>" +
      extraTags.join("") +
      "</div>" +
      '<div class="surface-card" style="background:var(--bg-paper); padding:14px 16px; font-size:0.88rem; color:var(--ink-secondary);">' +
      "  Thông tin cá nhân nhạy cảm (số điện thoại, ngày sinh, email, nơi ở) được ẩn để bảo vệ quyền riêng tư của thành viên trên website công khai." +
      "</div>";

    global.ClassModal.open(html, { ariaLabel: "Hồ sơ " + member.nameVi });
  }

  function renderMembers(container, data) {
    var B = global.ClassBilingual;
    var members = data.members || [];

    var state = {
      query: "",
      gender: "all",
      hometown: "all",
      hsk: "all"
    };

    var hometowns = [];
    var hsks = [];
    members.forEach(function (m) {
      if (m.hometown && hometowns.indexOf(m.hometown) === -1) hometowns.push(m.hometown);
      if (m.hskLevel && hsks.indexOf(m.hskLevel) === -1) hsks.push(m.hskLevel);
    });
    hometowns.sort();

    function renderGrid() {
      var qNorm = B.normalizeSearch(state.query);
      var filtered = members.filter(function (m) {
        if (state.gender !== "all" && m.gender !== state.gender) return false;
        if (state.hometown !== "all" && m.hometown !== state.hometown) return false;
        if (state.hsk !== "all" && m.hskLevel !== state.hsk) return false;
        if (qNorm) {
          var hay = B.normalizeSearch(
            [m.nameVi, m.nameZh, m.pinyin, m.studentId, m.hometown, m.hskLevel, m.gender].join(" ")
          );
          if (hay.indexOf(qNorm) === -1) return false;
        }
        return true;
      });

      var countEl = document.getElementById("members-count-label");
      if (countEl) {
        countEl.textContent = "Lớp 26C5 · Đang hiển thị " + filtered.length + " / " + members.length + " thành viên";
      }

      var gridEl = document.getElementById("members-grid");
      if (!gridEl) return;

      if (!filtered.length) {
        gridEl.innerHTML =
          '<div class="empty-state" style="grid-column:1 / -1;"><strong>Không tìm thấy thành viên phù hợp</strong><p style="margin:6px 0 0;">Thử đổi bộ lọc trình độ, quê quán hoặc từ khóa tìm kiếm.</p></div>';
        return;
      }

      gridEl.innerHTML = filtered
        .map(function (m) {
          var shortZh = (m.nameZh || "文").slice(-2);
          return (
            '<article class="surface-card is-interactive member-card" role="button" tabindex="0" data-member-id="' + B.escapeHtml(m.id) + '" data-cursor="Hồ sơ">' +
            '  <div class="member-head">' +
            '    <div class="member-avatar" style="background:' + B.escapeHtml(m.avatarColor || "#b91c1c") + ';">' + B.escapeHtml(shortZh) + "</div>" +
            "    <div>" +
            '      <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">#' + B.escapeHtml(m.stt || "") + " · " + B.escapeHtml(m.studentId || "") + "</div>" +
            '      <h2 class="member-name-vi">' + B.escapeHtml(m.nameVi) + "</h2>" +
            '      <div class="member-name-zh">' + B.renderBilingualMeta(m.nameZh, m.pinyin) + "</div>" +
            "    </div>" +
            "  </div>" +
            '  <div class="member-tags">' +
            '    <span class="badge badge-jade">' + B.escapeHtml(m.hskLevel || "—") + "</span>" +
            (m.hometown ? '<span class="badge badge-gold">' + B.escapeHtml(m.hometown) + "</span>" : "") +
            (m.gender ? '<span class="badge badge-neutral">' + B.escapeHtml(m.gender) + "</span>" : "") +
            "  </div>" +
            '  <div style="margin-top:auto; display:flex; justify-content:space-between; align-items:center; font-size:0.82rem; color:var(--ink-muted);">' +
            "    <span>Tên tiếng Trung: " + B.escapeHtml(m.nameZh) + "</span>" +
            '    <strong style="color:var(--cinnabar);">Chi tiết →</strong>' +
            "  </div>" +
            "</article>"
          );
        })
        .join("");

      gridEl.querySelectorAll("[data-member-id]").forEach(function (card) {
        function openCard() {
          var id = card.getAttribute("data-member-id");
          var target = members.find(function (item) {
            return item.id === id;
          });
          if (target) openMemberModal(target);
        }
        card.addEventListener("click", openCard);
        card.addEventListener("keydown", function (event) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openCard();
          }
        });
      });
    }

    container.innerHTML =
      '<div class="container">' +
      '  <div class="section-head" style="margin-bottom:18px;">' +
      "    <div>" +
      '      <h1 class="section-title" style="font-size:1.8rem;">Thành viên Lớp 26C5 <span class="zh-display">班级成员</span></h1>' +
      '      <p class="section-desc" id="members-count-label"></p>' +
      "    </div>" +
      "  </div>" +
      '  <div class="toolbar">' +
      '    <div class="search-box">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '      <input type="search" id="member-search-input" class="input-field" placeholder="Tìm theo họ tên, mã SV, chữ Hán, Pinyin, quê quán..." />' +
      "    </div>" +
      '    <div class="filter-pills" id="member-gender-pills">' +
      '      <button type="button" class="filter-pill is-active" data-gender="all">Tất cả</button>' +
      '      <button type="button" class="filter-pill" data-gender="Nữ">Nữ</button>' +
      '      <button type="button" class="filter-pill" data-gender="Nam">Nam</button>' +
      "    </div>" +
      '    <div style="display:flex; gap:8px; flex-wrap:wrap;">' +
      '      <select id="member-hometown-select" class="select-field" style="width:auto;" aria-label="Lọc theo quê quán">' +
      '        <option value="all">Mọi quê quán</option>' +
      hometowns
        .map(function (ht) {
          return '<option value="' + B.escapeHtml(ht) + '">' + B.escapeHtml(ht) + "</option>";
        })
        .join("") +
      "      </select>" +
      '      <select id="member-hsk-select" class="select-field" style="width:auto;" aria-label="Lọc theo trình độ đầu vào">' +
      '        <option value="all">Mọi trình độ</option>' +
      hsks
        .map(function (h) {
          return '<option value="' + B.escapeHtml(h) + '">' + B.escapeHtml(h) + "</option>";
        })
        .join("") +
      "      </select>" +
      "    </div>" +
      "  </div>" +
      '  <div class="grid-3" id="members-grid"></div>' +
      "</div>";

    var searchInput = document.getElementById("member-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value;
        renderGrid();
      });
    }

    container.querySelectorAll("#member-gender-pills .filter-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        container.querySelectorAll("#member-gender-pills .filter-pill").forEach(function (p) {
          p.classList.remove("is-active");
        });
        pill.classList.add("is-active");
        state.gender = pill.getAttribute("data-gender");
        renderGrid();
      });
    });

    var htSelect = document.getElementById("member-hometown-select");
    if (htSelect) {
      htSelect.addEventListener("change", function () {
        state.hometown = htSelect.value;
        renderGrid();
      });
    }

    var hskSelect = document.getElementById("member-hsk-select");
    if (hskSelect) {
      hskSelect.addEventListener("change", function () {
        state.hsk = hskSelect.value;
        renderGrid();
      });
    }

    renderGrid();
  }

  global.ClassMembersView = {
    render: renderMembers,
    openMemberModal: openMemberModal
  };
})(window);
