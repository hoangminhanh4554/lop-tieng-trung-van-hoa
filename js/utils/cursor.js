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
    var rafPending = false;
    var lastTarget = null;

    function renderPosition() {
      rafPending = false;
      var pos = "translate3d(" + mouseX + "px, " + mouseY + "px, 0)";
      dot.style.transform = pos;
      ring.style.transform = pos;
    }

    function updateHoverState(target) {
      if (!target || !(target instanceof Element) || target === lastTarget) return;
      lastTarget = target;

      var isTextField = target.closest("input, textarea, select, [contenteditable='true']");
      document.body.classList.toggle("cursor-text", Boolean(isTextField));

      var interactive = target.closest("a, button, [role='button'], .is-interactive, [data-cursor]");
      if (interactive && !isTextField) {
        document.body.classList.add("cursor-hover");
        var customLabel = interactive.getAttribute("data-cursor");
        if (customLabel) {
          if (labelEl.textContent !== customLabel) labelEl.textContent = customLabel;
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
          document.body.classList.add("cursor-visible");
        }
        if (!rafPending) {
          rafPending = true;
          global.requestAnimationFrame(renderPosition);
        }
        updateHoverState(event.target);
      },
      { passive: true }
    );

    document.addEventListener("mouseleave", function () {
      lastTarget = null;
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
      lastTarget = null;
      updateHoverState(document.elementFromPoint(mouseX, mouseY));
    }

    global.addEventListener("hashchange", function () {
      lastTarget = null;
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
  }

  global.ClassCursor = {
    init: initCustomCursor
  };
})(window);
