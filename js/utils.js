/**
 * 世磊實業 產品知識庫 - 共用工具函式
 */

export function normalizeProduct(raw) {
  const p = { ...raw };
  p.photos = Array.isArray(p.photos) ? p.photos : [];
  p.highlights = Array.isArray(p.highlights) ? p.highlights : [];
  p.quickChecks = Array.isArray(p.quickChecks) ? p.quickChecks : [];
  p.faqs = Array.isArray(p.faqs) ? p.faqs : [];
  p.repairCases = Array.isArray(p.repairCases)
    ? p.repairCases.map((rc) => ({
        symptom: rc?.symptom || "",
        causes: rc?.causes || "",
        steps: rc?.steps || "",
        solution: rc?.solution || "",
        photos: Array.isArray(rc?.photos) ? rc.photos : []
      }))
    : [];
  p.sopGuides = Array.isArray(p.sopGuides)
    ? p.sopGuides.map((sg) => ({
        category: sg?.category || "安裝教學",
        title: sg?.title || "",
        steps: sg?.steps || "",
        notes: sg?.notes || "",
        photos: Array.isArray(sg?.photos) ? sg.photos : []
      }))
    : [];
  return p;
}

export function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeAttr(s) {
  return escapeHtml(s);
}

export function compressImageToBlob(file, maxWidth, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Canvas 壓縮失敗"))),
          "image/jpeg",
          quality
        );
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function showToast(msg, type = "info") {
  const box = document.getElementById("toastContainer");
  if (!box) {
    console.warn("toastContainer not found:", msg);
    return;
  }
  const el = document.createElement("div");
  const map = {
    success: "bg-emerald-950/95 border-emerald-500/50 text-emerald-200",
    error: "bg-rose-950/95 border-rose-500/50 text-rose-200",
    info: "bg-slate-900/95 border-slate-700 text-slate-200"
  };
  el.className = `px-4 py-3 rounded-xl border shadow-xl text-xs sm:text-sm font-medium ${map[type] || map.info}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 220);
  }, 2800);
}
