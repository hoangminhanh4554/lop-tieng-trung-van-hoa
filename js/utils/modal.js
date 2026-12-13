(function (global) {
  "use strict";

  var root = null;
  var lastFocused = null;

  function ensureRoot() {
    if (!root) {
      root = document.getElementById("modal-root");
    }
    return root;
  }

  function closeModal() {
    var modalRoot = ensureRoot();
    if (!modalRoot) return;
    modalRoot.classList.remove("is-open");
    modalRoot.setAttribute("aria-hidden", "true");
    modalRoot.innerHTML = "";
    document.body.style.overflow = "";
    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
      lastFocused = null;
    }
  }

  function openModal(htmlContent, options) {
    var modalRoot = ensureRoot();
    if (!modalRoot) return;
    var opts = options || {};
    lastFocused = document.activeElement;

    modalRoot.innerHTML =
      '<div class="modal-panel" role="dialog" aria-modal="true" aria-label="' +
      global.ClassBilingual.escapeHtml(opts.ariaLabel || "Chi tiết") +
      '">' +
      '<button type="button" class="modal-close" data-modal-close aria-label="Đóng hộp thoại" data-cursor="Đóng">&times;</button>' +
      '<div class="modal-body">' +
      htmlContent +
      "</div>" +
      "</div>";

    modalRoot.classList.add("is-open");
    modalRoot.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    var closeBtn = modalRoot.querySelector("[data-modal-close]");
    if (closeBtn) closeBtn.focus();

    if (typeof opts.onMount === "function") {
      opts.onMount(modalRoot);
    }
  }

  document.addEventListener("click", function (event) {
    var modalRoot = ensureRoot();
    if (!modalRoot || !modalRoot.classList.contains("is-open")) return;
    if (event.target === modalRoot || event.target.closest("[data-modal-close]")) {
      closeModal();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeModal();
    }
  });

  global.ClassModal = {
    open: openModal,
    close: closeModal
  };
})(window);
