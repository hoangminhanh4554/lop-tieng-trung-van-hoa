(function (global) {
  "use strict";

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Chuẩn hóa chuỗi để tìm kiếm mượt cả tiếng Việt có dấu, không dấu, chữ Hán và Pinyin.
   */
  function normalizeSearch(value) {
    if (!value) return "";
    return String(value)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .trim();
  }

  /**
   * Đọc phát âm tiếng Trung (Mandarin) qua Web Speech API nếu trình duyệt hỗ trợ.
   */
  function speakChinese(text) {
    if (!text || !("speechSynthesis" in global)) return false;
    try {
      global.speechSynthesis.cancel();
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "zh-CN";
      utterance.rate = 0.88;
      global.speechSynthesis.speak(utterance);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function renderSpeakButton(zhText, label) {
    if (!zhText) return "";
    return (
      '<button type="button" class="speak-btn" data-speak-zh="' +
      escapeHtml(zhText) +
      '" title="Nghe phát âm tiếng Trung" aria-label="' +
      escapeHtml(label || "Nghe phát âm tiếng Trung") +
      '" data-cursor="Nghe">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
      '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>' +
      '<path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>' +
      "</svg>" +
      "</button>"
    );
  }

  function renderBilingualMeta(zh, pinyin) {
    var parts = [];
    if (zh) {
      parts.push('<span class="zh-inline">' + escapeHtml(zh) + "</span>");
    }
    if (pinyin) {
      parts.push('<span class="pinyin-text"> · ' + escapeHtml(pinyin) + "</span>");
    }
    return parts.join("");
  }

  global.ClassBilingual = {
    escapeHtml: escapeHtml,
    normalizeSearch: normalizeSearch,
    speakChinese: speakChinese,
    renderSpeakButton: renderSpeakButton,
    renderBilingualMeta: renderBilingualMeta
  };
})(window);
