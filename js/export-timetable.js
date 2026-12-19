(() => {
  const buttonClass = "export-current-timetable";

  function attachButton() {
    document.querySelectorAll(".e98").forEach((panel) => {
      const customize = panel.querySelector(".l5");
      if (!customize || panel.querySelector(`.${buttonClass}`)) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = buttonClass;
      button.textContent = "Xuất cách xếp này (PNG)";
      button.title = "Tải ảnh PNG của bảng kết quả đang hiển thị";
      button.addEventListener("click", exportVisibleTable);
      customize.insertAdjacentElement("afterend", button);
    });
  }

  function inlineComputedTree(source, clone) {
    const originals = [source, ...source.querySelectorAll("*")];
    const copies = [clone, ...clone.querySelectorAll("*")];
    originals.forEach((original, index) => {
      const computed = getComputedStyle(original);
      const target = copies[index];
      for (let i = 0; i < computed.length; i++) {
        const property = computed[i];
        const value = computed.getPropertyValue(property);
        // Canvas security blocks PNG export when an SVG foreignObject refers
        // to file/http resources outside the document. Keep embedded uploads,
        // gradients and other inline data, but omit external CSS URLs.
        if (property === "background-image" || /url\(/i.test(value)) continue;
        target.style.setProperty(property, value, computed.getPropertyPriority(property));
      }
      if (target instanceof HTMLImageElement && !/^(data:|blob:)/i.test(target.src)) {
        target.removeAttribute("src");
        target.removeAttribute("srcset");
      }
    });
  }

  async function exportVisibleTable() {
    if (document.fonts?.ready) await document.fonts.ready;
    const tables = [...document.querySelectorAll("#y88 .results .i82")];
    const table = tables.find((node) => node.getClientRects().length && getComputedStyle(node).display !== "none");
    if (!table) {
      window.alert("Chưa tìm thấy bảng kết quả để xuất.");
      return;
    }

    const rect = table.getBoundingClientRect();
    const sharedTimeSize = (parseFloat(getComputedStyle(table).fontSize) || 16) * .86 * 2 / 3;
    const width = Math.ceil(rect.width);
    const dayColumn = table.querySelector(".i72");
    const leftRule = dayColumn ? parseFloat(getComputedStyle(dayColumn).borderRightWidth) || 1 : 1;
    const fullHeight = Math.ceil(rect.height);
    const lessonBottoms = [...table.querySelectorAll(".p77:not(.g48) .l05")]
      .filter(node => node.getClientRects().length)
      .map(node => node.getBoundingClientRect().bottom - rect.top);
    const height = lessonBottoms.length ? Math.min(fullHeight, Math.ceil(Math.max(...lessonBottoms)) + 2) : fullHeight;
    const scale = 2;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = (width + leftRule) * scale;
      // The crop already includes the 2px gap below the last lesson.
      canvas.height = (height + 1) * scale;
      const context = canvas.getContext("2d");
      context.scale(scale, scale);
      context.fillStyle = "#f4f4f4";
      context.fillRect(0, 0, leftRule, height + 1);
      context.translate(leftRule, 0);
      const background = getComputedStyle(table).backgroundImage;
      const dataImage = background.match(/url\(["']?(data:image\/[a-zA-Z0-9.+-]+;base64,[^"')]+)["']?\)/)?.[1];
      if (dataImage) {
        const bg = new Image();
        bg.src = dataImage;
        await bg.decode();
        context.drawImage(bg, 0, 0, width, fullHeight);
      } else {
        context.fillStyle = getComputedStyle(table).backgroundColor;
        context.fillRect(0, 0, width, fullHeight);
      }
      const elements = [table, ...table.querySelectorAll("*")];
      for (const element of elements) {
        if (element.closest(".l05") && !element.classList.contains("l05")) continue;
        if (!element.getClientRects().length) continue;
        const box = element.getBoundingClientRect();
        let x = box.left - rect.left;
        let y = box.top - rect.top;
        let drawWidth = box.width;
        let drawHeight = box.height;
        const style = getComputedStyle(element);
        if (element.classList.contains("j31") && element.parentElement?.matches(".i72:first-child")) {
          // Cover the first column's left border gutter with the header color.
          const gutter = parseFloat(getComputedStyle(element.parentElement).borderLeftWidth) || 0;
          if (gutter) {
            context.fillStyle = style.backgroundColor;
            context.fillRect(x - gutter, y, gutter, box.height);
          }
        }
        const radius = Math.max(0, parseFloat(style.borderTopLeftRadius) || 0);
        const fillRounded = (fill, stroke = null, lineWidth = 0) => {
          context.beginPath();
          context.roundRect(x, y, drawWidth, drawHeight, Math.min(radius, drawWidth / 2, drawHeight / 2));
          if (fill && fill !== "transparent" && fill !== "rgba(0, 0, 0, 0)") { context.fillStyle = fill; context.fill(); }
          if (stroke && lineWidth) { context.strokeStyle = stroke; context.lineWidth = lineWidth; context.stroke(); }
        };
        if (element !== table) fillRounded(style.backgroundColor, style.borderTopColor, parseFloat(style.borderTopWidth) || 0);
        if (element.classList.contains("i72")) {
          const right = parseFloat(style.borderRightWidth) || 0;
          if (right) {
            context.fillStyle = style.borderRightColor;
            context.fillRect(x + box.width - right, y, right, box.height);
          }
        }
        if (element.classList.contains("l05") && element.closest(".g48")) {
          context.save();
          context.font = `800 ${sharedTimeSize * 1.15}px ${style.fontFamily}`;
          context.fillStyle = style.color;
          context.textAlign = "center";
          context.textBaseline = "middle";
          context.fillText("Nghỉ trưa", x + drawWidth / 2, y + drawHeight / 2 + 1);
          context.restore();
          continue;
        }
        if (element.classList.contains("l05") && !element.closest(".g48")) {
          // Render the complete card as one string, wrapping words within its box.
          const content = element.innerText.trim().replace(/[^\S\n]+/g, " ");
          const timeText = element.querySelector(".u30")?.innerText.trim();
          const pad = 5;
          const availableWidth = Math.max(1, box.width - pad * 2);
          const availableHeight = Math.max(1, box.height - pad * 2);
          let size = Math.max(8, (parseFloat(style.fontSize) || 16) * .86);
          let lines = [];
          function wrap() {
            lines = [];
            for (const paragraph of content.split(/\n+/)) {
              let line = "";
              for (const word of paragraph.trim().split(/\s+/)) {
                const candidate = line ? line + " " + word : word;
                if (line && context.measureText(candidate).width > availableWidth) {
                  lines.push(line);
                  line = word;
                } else line = candidate;
              }
              if (line) lines.push(line);
            }
          }
          while (true) {
            context.font = `800 ${size}px ${style.fontFamily}`;
            wrap();
            if (size <= 8 || (lines.length * size * 1.2 <= availableHeight &&
                lines.every(line => context.measureText(line).width <= availableWidth))) break;
            size = Math.max(8, size - .5);
          }
          context.save();
          context.beginPath();
          context.rect(x + pad, y + pad, availableWidth, availableHeight);
          context.clip();
          context.fillStyle = style.color;
          context.textBaseline = "top";
          context.textAlign = "left";
          let timeRemaining = timeText ? timeText.replace(/\s+/g, " ").length : 0;
          lines.forEach((line, index) => {
            context.font = `${timeRemaining > 0 ? 400 : 800} ${timeRemaining > 0 ? sharedTimeSize : size}px ${style.fontFamily}`;
            context.fillText(line, x + pad, y + pad + index * size * 1.2);
            if (timeRemaining > 0) timeRemaining -= line.length + 1;
          });
          context.restore();
          continue;
        }
        for (const node of element.childNodes) {
          if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue?.trim()) continue;
          const range = document.createRange();
          const parts = typeof Intl.Segmenter === "function"
            ? [...new Intl.Segmenter("vi", { granularity: "grapheme" }).segment(node.nodeValue)].map(p => p.segment)
            : Array.from(node.nodeValue);
          const lines = [];
          let offset = 0;
          for (const part of parts) {
            range.setStart(node, offset);
            offset += part.length;
            range.setEnd(node, offset);
            const r = range.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            const last = lines[lines.length - 1];
            if (last && Math.abs(last.top - r.top) < 1) last.text += part;
            else lines.push({ text: part, left: r.left, top: r.top, height: r.height });
          }
          const size = parseFloat(style.fontSize) || 16;
          context.font = `${style.fontStyle} ${style.fontVariant} ${style.fontWeight} ${size}px ${style.fontFamily}`;
          context.fillStyle = style.color;
          context.textBaseline = "alphabetic";
          context.textAlign = "left";
          for (const line of lines) {
            const metrics = context.measureText(line.text);
            const ascent = metrics.actualBoundingBoxAscent || size * .78;
            const descent = metrics.actualBoundingBoxDescent || size * .22;
            const baseline = line.top - rect.top + (line.height - ascent - descent) / 2 + ascent
              + (element.classList.contains("u30") ? 2 : 0);
            context.fillText(line.text, line.left - rect.left + (element.classList.contains("u30") ? 1 : 0), baseline);
          }
        }

      }
      context.fillStyle = "#f4f4f4";
      context.fillRect(-leftRule, height, width + leftRule, 1);
      const png = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("PNG export failed")), "image/png"));
      const downloadUrl = URL.createObjectURL(png);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = "thoi-khoa-bieu.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (error) {
      console.error("Could not export timetable PNG", error);
      window.alert(`Không thể tạo ảnh PNG: ${error?.message || error}`);
    }
  }

  attachButton();
  new MutationObserver(attachButton).observe(document.body, { childList: true, subtree: true });
})();
