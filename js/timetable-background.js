(() => {
  const STORAGE_KEY = "tkb-hust-result-background-v1";
  const IMAGE_MAX_WIDTH = 1800;
  let savedImage = localStorage.getItem(STORAGE_KEY) || "";
  let overlay;
  let input;
  let stage;
  let image;
  let frame;
  let stageWrap;
  let ratio = 3.4;
  // Crop geometry is stored as normalized image percentages (0..1), never CSS pixels.
  let rect = { x: 0, y: 0, w: 0, h: 0 };
  let drag = null;

  function timetableNodes() {
    return document.querySelectorAll("#y88 .results .i82");
  }

  function applyImage() {
    timetableNodes().forEach((table) => {
      if (savedImage) {
        table.classList.add("has-tkb-background");
        table.style.backgroundImage = `url("${savedImage}")`;
        table.style.backgroundSize = "100% 100%";
        table.style.backgroundPosition = "center";
        table.style.backgroundRepeat = "no-repeat";
      } else {
        table.classList.remove("has-tkb-background");
        table.style.removeProperty("background-image");
        table.style.removeProperty("background-size");
        table.style.removeProperty("background-position");
        table.style.removeProperty("background-repeat");
      }
    });
    updateClearButton();
    updateSettingControl();
  }

  function updateSettingControl() {
    document.querySelectorAll(".tkb-bg-setting").forEach((setting) => {
      const label = setting.querySelector("p");
      const button = setting.querySelector("button");
      const labelText = savedImage ? "Xóa ảnh nền:" : "Tải ảnh nền của bạn cho bảng kết quả:";
      if (label && label.textContent !== labelText) label.textContent = labelText;
      if (button) {
        const buttonText = savedImage ? "Xóa ảnh nền" : "Chọn ảnh nền";
        if (button.textContent !== buttonText) button.textContent = buttonText;
        button.classList.toggle("is-delete", Boolean(savedImage));
      }
    });
  }

  function updateClearButton() {
    const btn = overlay?.querySelector(".tkb-bg-clear");
    if (btn) btn.hidden = !savedImage;
  }

  function setRect(next) {
    const width = Math.max(0, Math.min(next.w, 1));
    const height = Math.max(0, Math.min(next.h, 1));
    rect = {
      x: Math.max(0, Math.min(next.x, 1 - width)),
      y: Math.max(0, Math.min(next.y, 1 - height)),
      w: width,
      h: height,
    };
    frame.style.left = `${rect.x * 100}%`;
    frame.style.top = `${rect.y * 100}%`;
    frame.style.width = `${rect.w * 100}%`;
    frame.style.height = `${rect.h * 100}%`;
    frame.querySelector(".tkb-crop-size").textContent = `${Math.round(rect.w * image.naturalWidth)} × ${Math.round(rect.h * image.naturalHeight)}`;
  }

  function initCrop(imageUrl) {
    image.onload = () => {
      const table = timetableNodes()[0];
      const tableRect = table?.getBoundingClientRect();
      ratio = tableRect?.width && tableRect?.height ? tableRect.width / tableRect.height : 3.4;
      image.style.maxWidth = "min(86vw, 1000px)";
      image.style.maxHeight = "68vh";
      image.style.width = "auto";
      image.style.height = "auto";
      stage.replaceChildren(image, frame);
      requestAnimationFrame(() => {
        const availableWidth = Math.max(100, Math.min(window.innerWidth * 0.86, 1000, stageWrap.clientWidth - 36));
        const availableHeight = Math.max(100, Math.min(window.innerHeight * 0.68, 900));
        const scale = Math.min(1, availableWidth / image.naturalWidth, availableHeight / image.naturalHeight);
        const displayWidth = image.naturalWidth * scale;
        const displayHeight = image.naturalHeight * scale;
        image.style.maxWidth = "none";
        image.style.maxHeight = "none";
        image.style.width = `${displayWidth}px`;
        image.style.height = `${displayHeight}px`;
        stage.style.width = `${displayWidth}px`;
        stage.style.height = `${displayHeight}px`;
        const bounds = stage.getBoundingClientRect();
        let width = Math.min(0.82, 0.82 * bounds.height * ratio / bounds.width);
        let height = width * bounds.width / (ratio * bounds.height);
        if (height > 0.82) {
          height = 0.82;
          width = height * ratio * bounds.height / bounds.width;
        }
        setRect({ x: (1 - width) / 2, y: (1 - height) / 2, w: width, h: height });
      });
    };
    image.src = imageUrl;
  }

  function closeModal() {
    overlay?.remove();
    overlay = undefined;
    input = stage = image = frame = undefined;
  }

  function saveCrop() {
    const sourceX = rect.x * image.naturalWidth;
    const sourceY = rect.y * image.naturalHeight;
    const sourceW = rect.w * image.naturalWidth;
    const sourceH = rect.h * image.naturalHeight;
    const outW = Math.min(IMAGE_MAX_WIDTH, Math.round(sourceW));
    const outH = Math.round(outW / ratio);
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, sourceX, sourceY, sourceW, sourceH, 0, 0, outW, outH);
    try {
      savedImage = canvas.toDataURL("image/jpeg", 0.88);
      localStorage.setItem(STORAGE_KEY, savedImage);
      applyImage();
      closeModal();
    } catch {
      window.alert("Ảnh quá lớn để lưu. Hãy thử ảnh có dung lượng nhỏ hơn.");
    }
  }

  function makeModal() {
    overlay = document.createElement("div");
    overlay.className = "tkb-crop-overlay";
    overlay.innerHTML = `
      <section class="tkb-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="tkb-crop-title">
        <header><div><h2 id="tkb-crop-title">Căn ảnh nền cho bảng kết quả</h2><p>Kéo khung đến vị trí muốn lấy. Kéo các nút ở mép để đổi kích thước; tỷ lệ khung luôn khớp với bảng.</p></div><button class="tkb-crop-close" type="button" aria-label="Đóng">×</button></header>
        <div class="tkb-crop-stage-wrap"><div class="tkb-crop-stage"></div></div>
        <footer><button class="tkb-bg-clear" type="button">Xóa ảnh nền</button><span class="tkb-crop-spacer"></span><button class="tkb-crop-cancel" type="button">Hủy</button><button class="tkb-crop-save" type="button">Dùng ảnh này</button></footer>
      </section>`;
    stage = overlay.querySelector(".tkb-crop-stage");
    image = new Image();
    image.draggable = false;
    frame = document.createElement("div");
    frame.className = "tkb-crop-frame";
    frame.innerHTML = `<span class="tkb-crop-size"></span>${["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((n) => `<i class="tkb-crop-handle ${n}" data-handle="${n}"></i>`).join("")}`;
    overlay.querySelector(".tkb-crop-close").onclick = closeModal;
    overlay.querySelector(".tkb-crop-cancel").onclick = closeModal;
    overlay.querySelector(".tkb-crop-save").onclick = saveCrop;
    overlay.querySelector(".tkb-bg-clear").onclick = () => {
      savedImage = "";
      localStorage.removeItem(STORAGE_KEY);
      applyImage();
      closeModal();
    };
    stageWrap = overlay.querySelector(".tkb-crop-stage-wrap");
    stageWrap.addEventListener("mousedown", (event) => {
      const handle = event.target.closest("[data-handle]");
      if (event.target !== frame && !handle) return;
      event.preventDefault();
      const bounds = stage.getBoundingClientRect();
      const pointerX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      const pointerY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      drag = {
        x: pointerX,
        y: pointerY,
        offsetX: pointerX - rect.x,
        offsetY: pointerY - rect.y,
        rect: { ...rect },
        handle: handle?.dataset.handle || "move",
      };
    });
    window.addEventListener("mousemove", (event) => {
      if (!drag) return;
      const bounds = stage.getBoundingClientRect();
      const pointerX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      const pointerY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      const dx = pointerX - drag.x;
      const dy = pointerY - drag.y;
      const start = drag.rect;
      if (drag.handle === "move") {
        setRect({ ...start, x: pointerX - drag.offsetX, y: pointerY - drag.offsetY });
        return;
      }
      const h = drag.handle;
      const east = h.includes("e");
      const west = h.includes("w");
      const north = h.includes("n");
      const south = h.includes("s");
      const imageBounds = image.getBoundingClientRect();
      const imageRatio = imageBounds.width / imageBounds.height;
      const px = pointerX;
      const py = pointerY;
      if (h === "e" || h === "w") {
        const availableW = h === "e" ? 1 - start.x : start.x + start.w;
        const width = Math.min(availableW, ratio * imageBounds.height / imageBounds.width,
          Math.max(0.02, h === "e" ? px - start.x : start.x + start.w - px));
        const height = width * imageRatio / ratio;
        const centerY = start.y + start.h / 2;
        setRect({
          x: h === "e" ? start.x : start.x + start.w - width,
          y: Math.max(0, Math.min(centerY - height / 2, 1 - height)),
          w: width,
          h: height,
        });
        return;
      }
      const anchorX = west ? start.x + start.w : east ? start.x : start.x + start.w / 2;
      const anchorY = north ? start.y + start.h : start.y;
      const availableW = west ? anchorX : east ? 1 - anchorX : 2 * Math.min(anchorX, 1 - anchorX);
      const availableH = north ? anchorY : 1 - anchorY;
      const maxW = Math.min(availableW, availableH * ratio / imageRatio);
      const deltaWidth = Math.abs(dx * imageBounds.width) > Math.abs(dy * imageBounds.height * ratio)
        ? dx * imageBounds.width / imageBounds.width * (east ? 1 : -1)
        : dy * imageBounds.height * ratio / imageBounds.width * (south ? 1 : -1);
      const width = Math.max(Math.min(0.02, maxW), Math.min(maxW, start.w + deltaWidth));
      const height = width * imageRatio / ratio;
      setRect({
        x: west ? anchorX - width : east ? anchorX : anchorX - width / 2,
        y: north ? anchorY - height : anchorY,
        w: width,
        h: height,
      });
    });
    window.addEventListener("mouseup", () => { drag = null; });
    overlay.addEventListener("click", (event) => { if (event.target === overlay) closeModal(); });
    document.body.append(overlay);
    updateClearButton();
    input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => initCrop(reader.result);
      reader.readAsDataURL(file);
    };
    input.click();
    input.addEventListener("cancel", closeModal, { once: true });
  }

  window.openTimetableBackgroundPicker = () => {
    if (savedImage) {
      savedImage = "";
      localStorage.removeItem(STORAGE_KEY);
      applyImage();
      return;
    }
    makeModal();
  };
  applyImage();
  new MutationObserver(applyImage).observe(document.body, { childList: true, subtree: true });
})();
