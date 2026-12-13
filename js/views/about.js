(function (global) {
  "use strict";

  function renderAbout(container, data) {
    var B = global.ClassBilingual;
    var info = data.classInfo;
    var members = data.members || [];

    var pillarsHtml = (info.overview.pillars || [])
      .map(function (p) {
        return (
          '<article class="surface-card is-interactive">' +
          '  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
          '    <span class="zh-display" style="font-size:1.3rem; color:var(--cinnabar); font-weight:700;">' + B.escapeHtml(p.zh) + "</span>" +
          B.renderSpeakButton(p.zh, "Nghe khẩu hiệu") +
          "  </div>" +
          '  <p class="pinyin-text" style="margin:4px 0 10px; font-size:0.84rem;">' + B.escapeHtml(p.pinyin) + "</p>" +
          '  <h3 style="margin:0 0 8px; font-size:1.08rem;">' + B.escapeHtml(p.title) + "</h3>" +
          '  <p style="margin:0; font-size:0.92rem; color:var(--ink-secondary);">' + B.escapeHtml(p.desc) + "</p>" +
          "</article>"
        );
      })
      .join("");

    var coreTeam = members.filter(function (m) {
      return m.role === "Giảng viên" || m.role === "Ban cán sự";
    });

    var teamHtml = coreTeam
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
          '  <p style="margin:0; font-size:0.88rem; color:var(--ink-secondary);">' + B.escapeHtml(m.bio) + "</p>" +
          '  <div class="member-tags">' +
          '    <span class="badge badge-cinnabar">' + B.escapeHtml(m.role) + "</span>" +
          '    <span class="badge badge-gold">' + B.escapeHtml(m.group) + "</span>" +
          "  </div>" +
          "</button>"
        );
      })
      .join("");

    var scheduleRowsHtml = (info.schedule || [])
      .map(function (row) {
        return (
          "<tr>" +
          '  <td><strong>' + B.escapeHtml(row.day) + '</strong><br><small class="pinyin-text">' + B.escapeHtml(row.dayZh) + "</small></td>" +
          '  <td><span class="badge badge-jade">' + B.escapeHtml(row.time) + "</span></td>" +
          "  <td><strong>" + B.escapeHtml(row.subject) + "</strong></td>" +
          "  <td>" + B.escapeHtml(row.room) + "</td>" +
          "  <td>" + B.escapeHtml(row.instructor) + "</td>" +
          "</tr>"
        );
      })
      .join("");

    var milestonesHtml = (info.milestones || [])
      .map(function (item) {
        return (
          '<div class="surface-card timeline-item">' +
          '  <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; align-items:center;">' +
          '    <span class="badge badge-gold">' + B.escapeHtml(item.period) + "</span>" +
          '    <span class="zh-inline" style="color:var(--cinnabar); font-size:0.9rem;">' + B.escapeHtml(item.zh) + "</span>" +
          "  </div>" +
          '  <h3 style="margin:10px 0 6px; font-size:1.06rem;">' + B.escapeHtml(item.title) + "</h3>" +
          '  <p style="margin:0; font-size:0.9rem; color:var(--ink-secondary);">' + B.escapeHtml(item.desc) + "</p>" +
          "</div>"
        );
      })
      .join("");

    container.innerHTML =
      '<div class="container">' +
      '  <section class="surface-card" style="padding:32px; background:linear-gradient(135deg, #fffdf9 0%, #f5ecdc 100%); border-color:var(--border-strong);">' +
      '    <span class="badge badge-cinnabar">班级简介 · Giới thiệu lớp học</span>' +
      '    <h1 style="margin:12px 0 8px; font-size:clamp(1.65rem, 2.8vw, 2.3rem);">' + B.escapeHtml(info.className.vi) + "</h1>" +
      '    <p class="zh-display" style="margin:0 0 12px; font-size:1.35rem; color:var(--cinnabar);">' + B.escapeHtml(info.className.zh) + ' <span class="pinyin-text" style="font-family:var(--font-vi); font-size:0.95rem;">· ' + B.escapeHtml(info.className.pinyin) + "</span></p>" +
      '    <p style="margin:0; max-width:74ch; color:var(--ink-secondary); font-size:1rem;">' + B.escapeHtml(info.overview.mission) + "</p>" +
      "  </section>" +
      '  <section class="section-block">' +
      '    <div class="section-head"><div><h2 class="section-title">Ba Trụ Cột Đào Tạo <span class="zh-display">教学理念</span></h2><p class="section-desc">Kết hợp hài hòa giữa năng lực ngôn ngữ thực tế và sự am hiểu văn hóa Trung Hoa.</p></div></div>' +
      '    <div class="grid-3">' + pillarsHtml + "</div>" +
      "  </section>" +
      '  <section class="section-block">' +
      '    <div class="section-head"><div><h2 class="section-title">Thời Khóa Biểu Tuần <span class="zh-display">课程表</span></h2><p class="section-desc">Lịch học cố định kèm buổi sinh hoạt văn hóa cuối tuần.</p></div></div>' +
      '    <div class="table-wrap"><table class="class-table"><thead><tr><th>Thứ</th><th>Khung giờ</th><th>Nội dung học</th><th>Địa điểm</th><th>Phụ trách</th></tr></thead><tbody>' +
      scheduleRowsHtml +
      "</tbody></table></div>" +
      "  </section>" +
      '  <section class="section-block">' +
      '    <div class="section-head"><div><h2 class="section-title">Đội Ngũ Giảng Viên &amp; Ban Cán Sự <span class="zh-display">师资与班委</span></h2><p class="section-desc">Những người đồng hành và giữ nhịp học tập cho cả lớp.</p></div></div>' +
      '    <div class="grid-2">' + teamHtml + "</div>" +
      "  </section>" +
      '  <section class="section-block">' +
      '    <div class="section-head"><div><h2 class="section-title">Hành Trình Học Kỳ <span class="zh-display">学期大事记</span></h2><p class="section-desc">Các dấu mốc học tập và sự kiện văn hóa nổi bật.</p></div></div>' +
      '    <div class="timeline">' + milestonesHtml + "</div>" +
      "  </section>" +
      "</div>";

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

  global.ClassAboutView = {
    render: renderAbout
  };
})(window);
