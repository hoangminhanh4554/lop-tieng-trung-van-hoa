(function (global) {
  "use strict";

  /**
   * Cấu hình đồng bộ bài tập chung cho cả lớp:
   * - Mặc định "auto": Khi chạy trên Netlify sẽ tự động kết nối API nội bộ `/api/homework` (Netlify Functions + Blobs).
   * - Nếu chạy ngoài Netlify và muốn dùng Google Sheets, hãy điền URL Web App vào `homeworkApiUrl`.
   */
  global.CLASS_HUB_CONFIG = {
    netlifyApiPath: "/api/homework",
    homeworkApiUrl: ""
  };
})(window);
