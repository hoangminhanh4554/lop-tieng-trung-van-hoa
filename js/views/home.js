(function (global) {
  "use strict";

  function countFolderStats(nodes) {
    var folderCount = 0;
    var docCount = 0;
    function walk(list) {
      for (var i = 0; i < list.length; i++) {
        folderCount++;
        if (Array.isArray(list[i].items)) docCount += list[i].items.length;
        if (Array.isArray(list[i].children) && list[i].children.length) {
          walk(list[i].children);
        }
      }
    }
    walk(nodes || []);
    return { folderCount: folderCount, docCount: docCount };
  }

  function renderHome(container, data) {
    var B = global.ClassBilingual;
    var info = data.classInfo;
    var folders = data.folders || [];
    var members = data.members || [];
    var stats = countFolderStats(folders);
    var quotes = info.heroQuotes || [];
    var quoteIndex = 0;

    function buildQuoteHtml(q) {
      if (!q) return "";
      return (
        '<div class="quote-card-head">' +
        '  <span class="quote-tag">每日一句 · Danh ngôn mỗi ngày</span>' +
        B.renderSpeakButton(q.zh, "Nghe câu danh ngôn") +
        "</div>" +
        '<div>' +
        '  <p class="quote-zh">' + B.escapeHtml(q.zh) + "</p>" +
        '  <p class="quote-pinyin pinyin-text">' + B.escapeHtml(q.pinyin) + "</p>" +
        "</div>" +
        '<p class="quote-vi">' + B.escapeHtml(q.vi) + "</p>" +
        '<div class="quote-actions">' +
        '  <span style="font-size:0.8rem; color:#d4c4ac;">— ' + B.escapeHtml(q.source) + "</span>" +
        '  <button type="button" class="quote-dark-btn" id="next-quote-btn" data-cursor="Đổi câu">Câu khác ↻</button>' +
        "</div>"
      );
    }

    var folderCardsHtml = folders
      .map(function (folder, idx) {
        var subStats = countFolderStats([folder]);
        var badgeClasses = ["badge-cinnabar", "badge-gold", "badge-jade"];
        var badgeClass = badgeClasses[idx % badgeClasses.length];
        return (
          '<a href="#folders/' +
          B.escapeHtml(folder.id) +
          '" class="surface-card is-interactive" style="text-decoration:none; color:inherit; display:flex; flex-direction:column; justify-content:space-between; gap:14px;" data-cursor="Mở thư mục">' +
          "  <div>" +
          '    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
          '      <span class="badge ' + badgeClass + '">' + subStats.folderCount + " nhánh · " + subStats.docCount + " tài liệu</span>" +
          '      <span class="zh-display" style="font-size:1.2rem; color:var(--cinnabar); font-weight:700;">' + B.escapeHtml(folder.name.zh) + "</span>" +
          "    </div>" +
          '    <h3 style="margin:12px 0 6px; font-size:1.15rem;">' + B.escapeHtml(folder.name.vi) + "</h3>" +
          '    <p class="pinyin-text" style="margin:0 0 8px; font-size:0.82rem;">' + B.escapeHtml(folder.name.pinyin) + "</p>" +
          '    <p style="margin:0; font-size:0.9rem; color:var(--ink-secondary);">' + B.escapeHtml(folder.description) + "</p>" +
          "  </div>" +
          '  <span style="font-size:0.85rem; font-weight:700; color:var(--cinnabar);">Khám phá thư mục →</span>' +
          "</a>"
        );
      })
      .join("");

    var noticesList = (data.notices && data.notices.length ? data.notices : info.announcements) || [];
    var announcementsHtml = noticesList
      .slice(0, 3)
      .map(function (ann) {
        return (
          '<article class="surface-card" style="padding:18px 20px;">' +
          '  <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">' +
          '    <span class="badge badge-cinnabar">' + B.escapeHtml(ann.category || ann.tag) + "</span>" +
          '    <time style="font-size:0.8rem; color:var(--ink-muted);">' + B.escapeHtml(ann.date) + "</time>" +
          "  </div>" +
          '  <h3 style="margin:10px 0 6px; font-size:1.02rem;">' + B.escapeHtml(ann.title) + "</h3>" +
          '  <p style="margin:0; font-size:0.9rem; color:var(--ink-secondary);">' + B.escapeHtml(ann.summary || ann.detail) + "</p>" +
          "</article>"
        );
      })
      .join("");

    var leadersHtml = members
      .slice(0, 4)
      .map(function (m) {
        var shortZh = (m.nameZh || "文").slice(-2);
        return (
          '<button type="button" class="surface-card is-interactive member-card" style="text-align:left; font-family:inherit;" data-open-member="' +
          B.escapeHtml(m.id) +
          '" data-cursor="Hồ sơ">' +
          '  <div class="member-head">' +
          '    <div class="member-avatar" style="background:' + B.escapeHtml(m.avatarColor || "#b91c1c") + ';">' + B.escapeHtml(shortZh) + "</div>" +
          "    <div>" +
          '      <h3 class="member-name-vi">' + B.escapeHtml(m.nameVi) + "</h3>" +
          '      <div class="member-name-zh">' + B.renderBilingualMeta(m.nameZh, m.pinyin) + "</div>" +
          "    </div>" +
          "  </div>" +
          '  <div class="member-tags">' +
          '    <span class="badge badge-cinnabar">' + B.escapeHtml(m.role) + "</span>" +
          '    <span class="badge badge-jade">' + B.escapeHtml(m.hskLevel) + "</span>" +
          "  </div>" +
          "</button>"
        );
      })
      .join("");

    container.innerHTML =
      '<div class="container">' +
      '  <section class="hero-banner">' +
      '    <div class="hero-lattice" aria-hidden="true">文</div>' +
      "    <div>" +
      '      <span class="hero-eyebrow">' + B.escapeHtml(info.semester) + " · Cổng thông tin lớp học</span>" +
      '      <h1 class="hero-title">' + B.escapeHtml(info.className.vi) + "</h1>" +
      '      <div class="hero-zh-title">' +
      "        <span>" + B.escapeHtml(info.className.zh) + "</span>" +
      B.renderSpeakButton(info.className.zh, "Nghe tên lớp bằng tiếng Trung") +
      "      </div>" +
      '      <p class="pinyin-text" style="margin:0; font-size:0.98rem;">' + B.escapeHtml(info.className.pinyin) + "</p>" +
      '      <p class="hero-desc">' + B.escapeHtml(info.tagline) + "</p>" +
      '      <div class="hero-cta">' +
      '        <a href="#review" class="btn btn-primary" data-cursor="Ôn tập">Ôn tập Từ mới &amp; Luyện nói</a>' +
      '        <a href="#form-links" class="btn btn-secondary" data-cursor="Google Form">Bài tập Link (Q1–Q2)</a>' +
      '        <a href="#homework" class="btn btn-secondary" data-cursor="Bài tập">Thông báo bài tập</a>' +
      '        <a href="#dictionary" class="btn btn-secondary" data-cursor="Tra từ">Tra Từ điển</a>' +
      "      </div>" +
      "    </div>" +
      '    <aside class="quote-card" id="home-quote-card">' +
      buildQuoteHtml(quotes[quoteIndex]) +
      "    </aside>" +
      "  </section>" +
      '  <section class="stats-strip" aria-label="Thống kê lớp học">' +
      '    <div class="stat-tile"><div class="stat-icon" style="background:var(--cinnabar-soft); color:var(--cinnabar);">册</div><div><div class="stat-value">' + stats.folderCount + '</div><div class="stat-label">Thư mục chuyên đề</div></div></div>' +
      '    <div class="stat-tile"><div class="stat-icon" style="background:var(--gold-soft); color:#8b6511;">卷</div><div><div class="stat-value">' + stats.docCount + '</div><div class="stat-label">Tài liệu &amp; Bài giảng</div></div></div>' +
      '    <div class="stat-tile"><div class="stat-icon" style="background:var(--jade-soft); color:var(--jade);">友</div><div><div class="stat-value">' + members.length + '</div><div class="stat-label">Thành viên &amp; Giảng viên</div></div></div>' +
      '    <div class="stat-tile"><div class="stat-icon" style="background:var(--indigo-soft); color:var(--indigo);">雅</div><div><div class="stat-value">Song ngữ</div><div class="stat-label">Hán tự · Pinyin · Việt</div></div></div>' +
      "  </section>" +
      '  <section class="section-block">' +
      '    <div class="section-head">' +
      "      <div>" +
      '        <h2 class="section-title">Tài liệu Trọng tâm &amp; Kho Ôn tập <span class="zh-display">复习与资料</span></h2>' +
      '        <p class="section-desc">Truy cập nhanh kho từ mới Q1–Q2, đề luyện nói HSK 1–2, giáo trình và góc văn hóa lớp 26C5.</p>' +
      "      </div>" +
      '      <a href="#review" class="btn btn-secondary btn-sm" data-cursor="Ôn tập">Vào mục Ôn tập từ mới &amp; nói →</a>' +
      "    </div>" +
      '    <div class="grid-3">' + folderCardsHtml + "</div>" +
      "  </section>" +
      '  <section class="section-block">' +
      '    <div class="section-head">' +
      "      <div>" +
      '        <h2 class="section-title">Thông báo Khác &amp; Hoạt động <span class="zh-display">其他通知</span></h2>' +
      '        <p class="section-desc">Cập nhật hoạt động ngoại khóa, sinh hoạt lớp và thông báo không phải bài tập.</p>' +
      "      </div>" +
      '      <a href="#notices" class="btn btn-secondary btn-sm" data-cursor="Thông báo">Xem &amp; đăng thông báo →</a>' +
      "    </div>" +
      '    <div class="grid-3">' + announcementsHtml + "</div>" +
      "  </section>" +
      '  <section class="section-block">' +
      '    <div class="section-head">' +
      "      <div>" +
      '        <h2 class="section-title">Thành viên Lớp 26C5 <span class="zh-display">同学风采</span></h2>' +
      '        <p class="section-desc">Bấm vào từng thẻ để xem tên chữ Hán, Pinyin và thông tin học tập.</p>' +
      "      </div>" +
      '      <a href="#members" class="btn btn-secondary btn-sm" data-cursor="Danh bạ">Xem tất cả thành viên →</a>' +
      "    </div>" +
      '    <div class="grid-4">' + leadersHtml + "</div>" +
      "  </section>" +
      "</div>";

    var quoteCard = document.getElementById("home-quote-card");
    if (quoteCard && quotes.length > 1) {
      quoteCard.addEventListener("click", function (event) {
        if (event.target.closest("#next-quote-btn")) {
          quoteIndex = (quoteIndex + 1) % quotes.length;
          quoteCard.innerHTML = buildQuoteHtml(quotes[quoteIndex]);
        }
      });
    }

    container.querySelectorAll("[data-open-member]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-open-member");
        var member = members.find(function (item) {
          return item.id === id;
        });
        if (member && global.ClassMembersView) {
          global.ClassMembersView.openMemberModal(member);
        }
      });
    });
  }

  global.ClassHomeView = {
    render: renderHome
  };
})(window);
