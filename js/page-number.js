(() => {
  let displayed = 0, target = 0, frame = 0, previous = 0;
  function animateProgress(time) {
    const elapsed = previous ? Math.min(50, time - previous) : 16;
    previous = time;
    displayed += (target - displayed) * (1 - Math.exp(-elapsed / 140));
    if (target - displayed < .01) displayed = target;
    document.querySelectorAll(".live-progress").forEach(node => {
      node.textContent = "• Tiến độ: " + displayed.toFixed(1) + "%";
    });
    if (displayed < target) frame = requestAnimationFrame(animateProgress);
    else { frame = 0; previous = 0; }
  }
  window.smoothScheduleProgress = value => {
    const next = Math.max(0, Math.min(100, Number(value) || 0));
    if (next < target) displayed = 0;
    target = next;
    if (!frame) frame = requestAnimationFrame(animateProgress);
    return displayed.toFixed(1);
  };
  const limit = 4;
  function shorten(input) {
    const value = input.value;
    input.dataset.fullPage = value;
    if (value.length > limit) input.value = value.slice(0, limit - 1) + "..";
  }
  function initialize() {
    document.querySelectorAll(".page-number-input:not([data-full-page])").forEach(shorten);
  }
  document.addEventListener("focusin", event => {
    const input = event.target;
    if (!input.matches(".page-number-input")) return;
    input.value = input.dataset.fullPage || input.value;
    const moveToEnd = () => {
      if (document.activeElement !== input) return;
      input.setSelectionRange(input.value.length, input.value.length);
      input.scrollLeft = input.scrollWidth;
    };
    requestAnimationFrame(() => {
      moveToEnd();
      // The browser can reposition the caret after the initial mouse click.
      requestAnimationFrame(moveToEnd);
    });
  });
  document.addEventListener("input", event => {
    if (event.target.matches(".page-number-input")) event.target.value = event.target.value.replace(/\D/g, "");
  });
  document.addEventListener("focusout", event => {
    if (event.target.matches(".page-number-input")) shorten(event.target);
  });
  window.showPageRangeWarning = () => {
    document.querySelector(".page-range-warning")?.remove();
    const box = document.createElement("div");
    box.className = "page-range-warning";
    box.setAttribute("role", "alert");
    const text = document.createElement("span");
    text.textContent = "Số trang bạn chọn nằm ngoài phạm vi tìm được";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "Đóng thông báo");
    close.onclick = () => box.remove();
    box.append(text, close);
    document.body.append(box);
    setTimeout(() => {
      box.classList.add("is-fading");
      setTimeout(() => box.remove(), 450);
    }, 5000);
  };
  initialize();
  new MutationObserver(initialize).observe(document.body, { childList: true, subtree: true });
})();
