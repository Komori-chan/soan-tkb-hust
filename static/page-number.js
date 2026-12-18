(() => {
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
