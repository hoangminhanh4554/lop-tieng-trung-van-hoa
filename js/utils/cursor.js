(function (global) {
  "use strict";

  function initCustomCursor() {
    var dot = document.getElementById("cursor-dot");
    var ring = document.getElementById("cursor-ring");
    var labelEl = document.getElementById("cursor-label");
    if (!dot || !ring || !labelEl) return;

    var finePointer = global.matchMedia("(pointer: fine)").matches;
    var reduceMotion = global.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reduceMotion) return;

    document.body.classList.add("has-custom-cursor");

    var mouseX = -100;
    var mouseY = -100;
    var ringX = -100;
    var ringY = -100;
    var rafId = null;

    function animate() {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;

      dot.style.transform = "translate3d(" + mouseX + "px, " + mouseY + "px, 0)";
      ring.style.transform = "translate3d(" + ringX + "px, " + ringY + "px, 0)";
      rafId = global.requestAnimationFrame(animate);
    }

    function updateHoverState(target) {
      if (!target || !(target instanceof Element)) return;

      var isTextField = target.closest("input, textarea, select, [contenteditable='true']");
      document.body.classList.toggle("cursor-text", Boolean(isTextField));

      var interactive = target.closest("a, button, [role='button'], .is-interactive, [data-cursor]");
      if (interactive && !isTextField) {
        document.body.classList.add("cursor-hover");
        var customLabel = interactive.getAttribute("data-cursor");
        if (customLabel) {
          labelEl.textContent = customLabel;
          document.body.classList.add("cursor-has-label");
        } else {
          labelEl.textContent = "";
          document.body.classList.remove("cursor-has-label");
        }
      } else {
        document.body.classList.remove("cursor-hover", "cursor-has-label");
        labelEl.textContent = "";
      }
    }

    document.addEventListener(
      "mousemove",
      function (event) {
        mouseX = event.clientX;
        mouseY = event.clientY;
        if (!document.body.classList.contains("cursor-visible")) {
          ringX = mouseX;
          ringY = mouseY;
          document.body.classList.add("cursor-visible");
        }
        updateHoverState(event.target);
      },
      { passive: true }
    );

    document.addEventListener("mouseleave", function () {
      document.body.classList.remove("cursor-visible", "cursor-hover", "cursor-has-label");
    });

    document.addEventListener("mousedown", function () {
      document.body.classList.add("cursor-pressed");
    });

    document.addEventListener("mouseup", function () {
      document.body.classList.remove("cursor-pressed");
    });

    function resyncCursorTarget() {
      if (mouseX < 0 || mouseY < 0) return;
      var el = document.elementFromPoint(mouseX, mouseY);
      updateHoverState(el);
    }

    global.addEventListener("hashchange", function () {
      document.body.classList.remove("cursor-hover", "cursor-has-label", "cursor-pressed");
      labelEl.textContent = "";
      global.setTimeout(resyncCursorTarget, 60);
    });

    global.addEventListener(
      "scroll",
      function () {
        resyncCursorTarget();
      },
      { passive: true }
    );

    document.addEventListener(
      "touchstart",
      function () {
        document.body.classList.remove("cursor-visible", "cursor-hover", "cursor-has-label");
      },
      { passive: true }
    );

    if (!rafId) {
      rafId = global.requestAnimationFrame(animate);
    }
  }

  global.ClassCursor = {
    init: initCustomCursor
  };
})(window);
