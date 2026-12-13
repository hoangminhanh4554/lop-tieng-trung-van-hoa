(function (global) {
  "use strict";

  function renderSchedule(container, data) {
    var B = global.ClassBilingual;
    var info = data.classInfo || {};
    var notice = info.scheduleNotice || {
      status: "Đang cập nhật",
      updatedAt: "Mới nhất",
      message: "Thời khóa biểu chính thức sẽ được cập nhật sau."
    };
    var schedule = info.schedule || [];
    var mode = "cards";

    function renderBody() {
      var bodyEl = document.getElementById("schedule-content-area");
      if (!bodyEl) return;

      if (mode === "table") {
        bodyEl.innerHTML =
          '<div class="table-wrap"><table class="class-table">' +
          "<thead><tr><th>Thứ</th><th>Khung giờ</th><th>Nội dung dự kiến</th><th>Địa điểm</th><th>Phụ trách</th></tr></thead>" +
          "<tbody>" +
          schedule
            .map(function (row) {
              return (
                "<tr>" +
                '  <td><strong>' + B.escapeHtml(row.day) + '</strong><br><small class="zh-inline" style="color:var(--cinnabar);">' + B.escapeHtml(row.dayZh) + "</small></td>" +
                '  <td><span class="badge badge-jade">' + B.escapeHtml(row.time) + "</span></td>" +
                "  <td><strong>" + B.escapeHtml(row.subject) + "</strong></td>" +
                "  <td>" + B.escapeHtml(row.room) + "</td>" +
                "  <td>" + B.escapeHtml(row.instructor) + "</td>" +
                "</tr>"
              );
            })
            .join("") +
          "</tbody></table></div>";
      } else {
        bodyEl.innerHTML =
          '<div class="grid-2">' +
          schedule
            .map(function (row) {
              return (
                '<article class="surface-card schedule-slot-card">' +
                '  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
                '    <div><strong style="font-size:1.12rem;">' + B.escapeHtml(row.day) + '</strong> · <span class="zh-inline" style="color:var(--cinnabar);">' + B.escapeHtml(row.dayZh) + "</span></div>" +
                '    <span class="badge badge-jade">' + B.escapeHtml(row.time) + "</span>" +
                "  </div>" +
                '  <h3 style="margin:4px 0; font-size:1.05rem;">' + B.escapeHtml(row.subject) + "</h3>" +
                '  <div style="display:flex; flex-wrap:wrap; gap:10px; font-size:0.86rem; color:var(--ink-secondary);">' +
                "    <span>Địa điểm: <strong>" + B.escapeHtml(row.room) + "</strong></span>" +
                "    <span>· Phụ trách: <strong>" + B.escapeHtml(row.instructor) + "</strong></span>" +
                "  </div>" +
                "</article>"
              );
            })
            .join("") +
          "</div>";
      }
    }

    container.innerHTML =
      '<div class="container">' +
      '  <div class="section-head" style="margin-bottom:18px;">' +
      "    <div>" +
      '      <h1 class="section-title" style="font-size:1.8rem;">Thời Khóa Biểu &amp; Lịch học <span class="zh-display">课程表</span></h1>' +
      '      <p class="section-desc">Theo dõi các buổi học ngôn ngữ, giờ thực hành chữ Hán và sinh hoạt văn hóa cuối tuần.</p>' +
      "    </div>" +
      '    <div class="filter-pills">' +
      '      <button type="button" class="filter-pill is-active" data-sch-mode="cards">Dạng thẻ</button>' +
      '      <button type="button" class="filter-pill" data-sch-mode="table">Dạng bảng</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="schedule-notice-banner">' +
      "    <div>" +
      '      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">' +
      '        <span class="badge badge-cinnabar">⏳ ' + B.escapeHtml(notice.status) + "</span>" +
      '        <span style="font-size:0.82rem; color:var(--ink-muted);">Cập nhật gần nhất: ' + B.escapeHtml(notice.updatedAt) + "</span>" +
      "      </div>" +
      '      <p style="margin:0; font-size:0.94rem; color:var(--ink-primary);">' + B.escapeHtml(notice.message) + "</p>" +
      "    </div>" +
      '    <span class="badge badge-gold">Sửa trực tiếp trong data/class-info.json</span>' +
      "  </div>" +
      '  <div id="schedule-content-area"></div>' +
      "</div>";

    container.querySelectorAll("[data-sch-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        container.querySelectorAll("[data-sch-mode]").forEach(function (b) {
          b.classList.remove("is-active");
        });
        btn.classList.add("is-active");
        mode = btn.getAttribute("data-sch-mode");
        renderBody();
      });
    });

    renderBody();
  }

  global.ClassScheduleView = {
    render: renderSchedule
  };
})(window);
