(function (global) {
  "use strict";

  function renderSchedule(container, data) {
    var B = global.ClassBilingual;
    var info = data.classInfo || {};
    var notice = info.scheduleNotice || {
      status: "Lịch học chính thức",
      updatedAt: "Mới nhất",
      message: ""
    };
    var bySem = info.schedulesBySemester || {};
    var activeSem = "hk1";
    var mode = "cards";

    function renderSemesterBlock(semKey) {
      var sem = bySem[semKey];
      if (!sem) return "";
      var slots = sem.slots || [];

      var headerHtml =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">' +
        '  <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">' +
        '    <h2 style="margin:0; font-size:1.28rem;">' + B.escapeHtml(sem.label) + ' <span class="zh-display" style="color:var(--cinnabar);">' + B.escapeHtml(sem.labelZh || "") + "</span></h2>" +
        '    <span class="badge badge-cinnabar">' + B.escapeHtml(sem.classCode || "C5") + "</span>" +
        '    <span class="badge badge-jade">GVCN: ' + B.escapeHtml(sem.homeroomTeacher || "Thu Hằng") + "</span>" +
        "  </div>" +
        (sem.note ? '<p style="margin:0; font-size:0.86rem; color:var(--ink-secondary);">' + B.escapeHtml(sem.note) + "</p>" : "") +
        "</div>";

      if (mode === "table") {
        return (
          '<section style="margin-bottom:26px;">' +
          headerHtml +
          '  <div class="table-wrap"><table class="class-table">' +
          "  <thead><tr><th>Thứ</th><th>Tiết học</th><th>Môn học</th><th>Giáo viên phụ trách (GV)</th><th>Địa điểm (ĐĐ)</th></tr></thead>" +
          "  <tbody>" +
          slots
            .map(function (row) {
              var isPendingRoom = (row.room || "").indexOf("Đang cập nhật") !== -1 || (row.room || "").indexOf("xác nhận") !== -1;
              return (
                "<tr>" +
                '  <td><strong>' + B.escapeHtml(row.day) + '</strong><br><small class="zh-inline" style="color:var(--cinnabar);">' + B.escapeHtml(row.dayZh) + "</small></td>" +
                '  <td><span class="badge badge-jade">' + B.escapeHtml(row.periods || row.time) + "</span></td>" +
                "  <td><strong>" + B.escapeHtml(row.subject) + "</strong></td>" +
                "  <td>" + B.escapeHtml(row.instructor) + "</td>" +
                '  <td><span class="badge ' + (isPendingRoom ? "badge-gold" : "badge-neutral") + '">' + B.escapeHtml(row.room) + "</span></td>" +
                "</tr>"
              );
            })
            .join("") +
          "  </tbody></table></div>" +
          "</section>"
        );
      }

      return (
        '<section style="margin-bottom:26px;">' +
        headerHtml +
        '  <div class="grid-3">' +
        slots
          .map(function (row) {
            var isPendingRoom = (row.room || "").indexOf("Đang cập nhật") !== -1 || (row.room || "").indexOf("xác nhận") !== -1;
            return (
              '<article class="surface-card schedule-slot-card">' +
              '  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
              '    <div><strong style="font-size:1.08rem;">' + B.escapeHtml(row.day) + '</strong><div class="zh-inline" style="font-size:0.8rem; color:var(--cinnabar);">' + B.escapeHtml(row.dayZh) + "</div></div>" +
              '    <span class="badge badge-jade">' + B.escapeHtml(row.periods || row.time) + "</span>" +
              "  </div>" +
              '  <h3 style="margin:6px 0 4px; font-size:1.1rem;">' + B.escapeHtml(row.subject) + "</h3>" +
              '  <div style="display:flex; flex-direction:column; gap:4px; font-size:0.88rem; color:var(--ink-secondary);">' +
              "    <div><strong>" + B.escapeHtml(row.instructor) + "</strong></div>" +
              '    <div>ĐĐ: <span class="badge ' + (isPendingRoom ? "badge-gold" : "badge-neutral") + '">' + B.escapeHtml(row.room) + "</span></div>" +
              "  </div>" +
              "</article>"
            );
          })
          .join("") +
        "  </div>" +
        "</section>"
      );
    }

    function renderBody() {
      var bodyEl = document.getElementById("schedule-content-area");
      if (!bodyEl) return;
      if (activeSem === "both") {
        bodyEl.innerHTML = renderSemesterBlock("hk1") + renderSemesterBlock("hk2");
      } else {
        bodyEl.innerHTML = renderSemesterBlock(activeSem);
      }
    }

    container.innerHTML =
      '<div class="container">' +
      '  <div class="section-head" style="margin-bottom:18px;">' +
      "    <div>" +
      '      <h1 class="section-title" style="font-size:1.8rem;">Thời Khóa Biểu Lớp 26C5 <span class="zh-display">课程表</span></h1>' +
      '      <p class="section-desc">Lịch học theo tiết trong Học kì 1 và Học kì 2 (GVCN: Thu Hằng · GV: giáo viên phụ trách buổi học · ĐĐ: địa điểm).</p>' +
      "    </div>" +
      '    <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">' +
      '      <div class="filter-pills" id="sch-sem-pills">' +
      '        <button type="button" class="filter-pill is-active" data-sem="hk1">Học kì 1</button>' +
      '        <button type="button" class="filter-pill" data-sem="hk2">Học kì 2</button>' +
      '        <button type="button" class="filter-pill" data-sem="both">Cả 2 kì</button>' +
      "      </div>" +
      '      <div class="filter-pills" id="sch-mode-pills">' +
      '        <button type="button" class="filter-pill is-active" data-sch-mode="cards">Dạng thẻ</button>' +
      '        <button type="button" class="filter-pill" data-sch-mode="table">Dạng bảng</button>' +
      "      </div>" +
      "    </div>" +
      "  </div>" +
      '  <div class="schedule-notice-banner">' +
      "    <div>" +
      '      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">' +
      '        <span class="badge badge-jade">✓ ' + B.escapeHtml(notice.status) + "</span>" +
      '        <span style="font-size:0.82rem; color:var(--ink-muted);">Cập nhật: ' + B.escapeHtml(notice.updatedAt) + "</span>" +
      "      </div>" +
      '      <p style="margin:0; font-size:0.92rem; color:var(--ink-primary);">' + B.escapeHtml(notice.message) + "</p>" +
      "    </div>" +
      "  </div>" +
      '  <div id="schedule-content-area"></div>' +
      "</div>";

    container.querySelectorAll("#sch-sem-pills [data-sem]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        container.querySelectorAll("#sch-sem-pills [data-sem]").forEach(function (b) {
          b.classList.remove("is-active");
        });
        btn.classList.add("is-active");
        activeSem = btn.getAttribute("data-sem");
        renderBody();
      });
    });

    container.querySelectorAll("#sch-mode-pills [data-sch-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        container.querySelectorAll("#sch-mode-pills [data-sch-mode]").forEach(function (b) {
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
