(function (global) {
  "use strict";

  function openMemberModal(member) {
    var B = global.ClassBilingual;
    var shortZh = (member.nameZh || "文").slice(-2);
    var interestsHtml = (member.interests || [])
      .map(function (tag) {
        return '<span class="badge badge-gold">' + B.escapeHtml(tag) + "</span>";
      })
      .join("");

    var contributionsHtml = (member.contributions || []).length
      ? '<ul style="margin:6px 0 0; padding-left:18px; color:var(--ink-secondary); font-size:0.9rem;">' +
        member.contributions
          .map(function (c) {
            return "<li>" + B.escapeHtml(c) + "</li>";
          })
          .join("") +
        "</ul>"
      : '<p style="margin:6px 0 0; font-size:0.88rem; color:var(--ink-muted);">Đang tích cực học tập và tham gia sinh hoạt tổ.</p>';

    var html =
      '<div style="display:flex; align-items:center; gap:16px; margin-bottom:16px;">' +
      '  <div class="member-avatar" style="width:68px; height:68px; font-size:1.8rem; background:' + B.escapeHtml(member.avatarColor || "#b91c1c") + ';">' + B.escapeHtml(shortZh) + "</div>" +
      "  <div>" +
      '    <h2 style="margin:0 0 4px; font-size:1.45rem;">' + B.escapeHtml(member.nameVi) + "</h2>" +
      '    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '      <span class="zh-display" style="font-size:1.25rem; color:var(--cinnabar); font-weight:700;">' + B.escapeHtml(member.nameZh) + "</span>" +
      '      <span class="pinyin-text">' + B.escapeHtml(member.pinyin) + "</span>" +
      B.renderSpeakButton(member.nameZh, "Nghe tên tiếng Trung") +
      "    </div>" +
      "  </div>" +
      "</div>" +
      '<div class="member-tags" style="margin-bottom:16px;">' +
      '  <span class="badge badge-cinnabar">' + B.escapeHtml(member.role) + "</span>" +
      '  <span class="badge badge-neutral">' + B.escapeHtml(member.group) + "</span>" +
      '  <span class="badge badge-jade">Mục tiêu / Trình độ: ' + B.escapeHtml(member.hskLevel) + "</span>" +
      "</div>" +
      '<div class="surface-card" style="background:var(--bg-paper); padding:16px; margin-bottom:14px;">' +
      '  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
      '    <strong style="font-size:0.9rem;">Châm ngôn học tập · 座右铭</strong>' +
      B.renderSpeakButton(member.motto, "Nghe châm ngôn tiếng Trung") +
      "  </div>" +
      '  <p class="zh-display" style="margin:8px 0 4px; font-size:1.15rem; color:var(--cinnabar);">' + B.escapeHtml(member.motto) + "</p>" +
      '  <p style="margin:0; font-size:0.9rem; color:var(--ink-secondary);">' + B.escapeHtml(member.mottoVi || "") + "</p>" +
      "</div>" +
      '<div style="margin-bottom:14px;">' +
      '  <strong style="display:block; margin-bottom:4px;">Giới thiệu ngắn</strong>' +
      '  <p style="margin:0; font-size:0.93rem; color:var(--ink-secondary);">' + B.escapeHtml(member.bio) + "</p>" +
      "</div>" +
      '<div style="margin-bottom:14px;">' +
      '  <strong style="display:block; margin-bottom:8px;">Sở thích văn hóa &amp; học tập</strong>' +
      '  <div class="member-tags">' + interestsHtml + "</div>" +
      "</div>" +
      "<div>" +
      '  <strong style="display:block;">Tài liệu &amp; Đóng góp cho lớp</strong>' +
      contributionsHtml +
      "</div>";

    global.ClassModal.open(html, { ariaLabel: "Hồ sơ " + member.nameVi });
  }

  function renderMembers(container, data) {
    var B = global.ClassBilingual;
    var members = data.members || [];

    var state = {
      query: "",
      role: "all",
      group: "all",
      hsk: "all"
    };

    var groups = [];
    var hsks = [];
    members.forEach(function (m) {
      if (m.group && groups.indexOf(m.group) === -1) groups.push(m.group);
      if (m.hskLevel && hsks.indexOf(m.hskLevel) === -1) hsks.push(m.hskLevel);
    });
    hsks.sort();

    function renderGrid() {
      var qNorm = B.normalizeSearch(state.query);
      var filtered = members.filter(function (m) {
        if (state.role !== "all" && m.role !== state.role) return false;
        if (state.group !== "all" && m.group !== state.group) return false;
        if (state.hsk !== "all" && m.hskLevel !== state.hsk) return false;
        if (qNorm) {
          var hay = B.normalizeSearch(
            [m.nameVi, m.nameZh, m.pinyin, m.role, m.group, m.bio, (m.interests || []).join(" ")].join(" ")
          );
          if (hay.indexOf(qNorm) === -1) return false;
        }
        return true;
      });

      var countEl = document.getElementById("members-count-label");
      if (countEl) {
        countEl.textContent = "Đang hiển thị " + filtered.length + " / " + members.length + " thành viên";
      }

      var gridEl = document.getElementById("members-grid");
      if (!gridEl) return;

      if (!filtered.length) {
        gridEl.innerHTML =
          '<div class="empty-state" style="grid-column:1 / -1;"><strong>Không tìm thấy thành viên phù hợp</strong><p style="margin:6px 0 0;">Thử đổi bộ lọc tổ, vai trò hoặc từ khóa tìm kiếm.</p></div>';
        return;
      }

      gridEl.innerHTML = filtered
        .map(function (m) {
          var shortZh = (m.nameZh || "文").slice(-2);
          var roleBadgeClass =
            m.role === "Giảng viên" ? "badge-cinnabar" : m.role === "Ban cán sự" ? "badge-gold" : "badge-neutral";

          return (
            '<article class="surface-card is-interactive member-card" role="button" tabindex="0" data-member-id="' + B.escapeHtml(m.id) + '" data-cursor="Hồ sơ">' +
            '  <div class="member-head">' +
            '    <div class="member-avatar" style="background:' + B.escapeHtml(m.avatarColor || "#b91c1c") + ';">' + B.escapeHtml(shortZh) + "</div>" +
            "    <div>" +
            '      <h2 class="member-name-vi">' + B.escapeHtml(m.nameVi) + "</h2>" +
            '      <div class="member-name-zh">' + B.renderBilingualMeta(m.nameZh, m.pinyin) + "</div>" +
            "    </div>" +
            "  </div>" +
            '  <div class="member-tags">' +
            '    <span class="badge ' + roleBadgeClass + '">' + B.escapeHtml(m.role) + "</span>" +
            '    <span class="badge badge-jade">' + B.escapeHtml(m.hskLevel) + "</span>" +
            '    <span class="badge badge-neutral">' + B.escapeHtml(m.group) + "</span>" +
            "  </div>" +
            '  <p class="member-motto"><span class="zh-inline" style="color:var(--cinnabar);">' + B.escapeHtml(m.motto) + "</span><br><small>" + B.escapeHtml(m.mottoVi) + "</small></p>" +
            '  <div style="margin-top:auto; display:flex; justify-content:space-between; align-items:center; font-size:0.82rem; color:var(--ink-muted);">' +
            "    <span>" + B.escapeHtml((m.interests || []).slice(0, 2).join(" · ")) + "</span>" +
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
      '      <h1 class="section-title" style="font-size:1.8rem;">Thành viên Lớp học <span class="zh-display">班级成员</span></h1>' +
      '      <p class="section-desc" id="members-count-label"></p>' +
      "    </div>" +
      "  </div>" +
      '  <div class="toolbar">' +
      '    <div class="search-box">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '      <input type="search" id="member-search-input" class="input-field" placeholder="Tìm theo tên Việt, chữ Hán, Pinyin hoặc sở thích..." />' +
      "    </div>" +
      '    <div class="filter-pills" id="member-role-pills">' +
      '      <button type="button" class="filter-pill is-active" data-role="all">Tất cả</button>' +
      '      <button type="button" class="filter-pill" data-role="Giảng viên">Giảng viên</button>' +
      '      <button type="button" class="filter-pill" data-role="Ban cán sự">Ban cán sự</button>' +
      '      <button type="button" class="filter-pill" data-role="Thành viên">Thành viên</button>' +
      "    </div>" +
      '    <div style="display:flex; gap:8px; flex-wrap:wrap;">' +
      '      <select id="member-group-select" class="select-field" style="width:auto;" aria-label="Lọc theo tổ">' +
      '        <option value="all">Tất cả các tổ</option>' +
      groups
        .map(function (g) {
          return '<option value="' + B.escapeHtml(g) + '">' + B.escapeHtml(g) + "</option>";
        })
        .join("") +
      "      </select>" +
      '      <select id="member-hsk-select" class="select-field" style="width:auto;" aria-label="Lọc theo cấp độ HSK">' +
      '        <option value="all">Mọi trình độ HSK</option>' +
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

    container.querySelectorAll("#member-role-pills .filter-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        container.querySelectorAll("#member-role-pills .filter-pill").forEach(function (p) {
          p.classList.remove("is-active");
        });
        pill.classList.add("is-active");
        state.role = pill.getAttribute("data-role");
        renderGrid();
      });
    });

    var groupSelect = document.getElementById("member-group-select");
    if (groupSelect) {
      groupSelect.addEventListener("change", function () {
        state.group = groupSelect.value;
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
