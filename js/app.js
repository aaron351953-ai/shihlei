/**
 * 世磊實業 產品知識庫與維修排查查詢系統
 * 主應用程式邏輯
 *
 * 模組化結構：
 *   - config.js  → 常數與外部服務設定
 *   - utils.js   → 共用工具函式
 *   - app.js     → 本檔（狀態、UI、同步、事件）
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc, onSnapshot, collection, writeBatch
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

import {
  CLOUDINARY_CONFIG,
  EXTERNAL_FIREBASE_CONFIG,
  APP_ID as appId,
  DEFAULT_CATEGORIES,
  ROLE_META,
  DEFAULT_ADMIN_PASSWORD,
  MAX_PHOTOS_PER_PRODUCT,
  MAX_PHOTOS_PER_REPAIR,
  MAX_PHOTOS_PER_SOP,
  MAX_DOC_BYTES,
  LOCAL_PRODUCTS_KEY,
  LOCAL_CONFIG_KEY
} from "./config.js";

import {
  normalizeProduct,
  escapeHtml,
  escapeAttr,
  compressImageToBlob,
  showToast
} from "./utils.js";

// Firebase 設定（允許環境變數覆蓋）
let firebaseConfig = EXTERNAL_FIREBASE_CONFIG;
if (typeof __firebase_config !== "undefined" && __firebase_config) {
  try {
    const parsedEnv = JSON.parse(__firebase_config);
    if (parsedEnv && parsedEnv.projectId) firebaseConfig = parsedEnv;
  } catch (e) {
    console.warn("環境變數 __firebase_config 解析失敗，使用內建 shihlei 設定");
  }
}

// PWA Manifest
(function setupPwaManifest() {
  try {
    const base = new URL(".", location.href).href;
    const manifest = {
      name: "世磊實業｜產品知識庫與維修排查查詢系統",
      short_name: "世磊知識庫",
      start_url: ".",
      display: "standalone",
      background_color: "#080c14",
      theme_color: "#080c14",
      icons: [
        { src: "https://res.cloudinary.com/wfjmatip/image/upload/v1798652319/shihlei/kb/pwa-shield-black-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
        { src: "https://res.cloudinary.com/wfjmatip/image/upload/v1798652320/shihlei/kb/pwa-shield-black-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
      ]
    };
    const blob = new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" });
    const link = document.getElementById("pwaManifestLink");
    if (link) link.href = URL.createObjectURL(blob);
  } catch (e) {
    console.warn("PWA Manifest 初始化略過:", e);
  }
})();


function createSeileiInitialProducts() {
  return [
    {
      id: "seilei-ro-80",
      mainCategory: "淨水器",
      subCategory: "RO機",
      model: "RO-80",
      name: "直出式 RO 逆滲透淨水設備 800G",
      photos: [],
      intro: "世磊實業 RO-80 直出式 RO 逆滲透淨水設備（800G），採用無儲水桶直出大流量逆滲透過濾架構，現濾現飲更新鮮。",
      highlights: ["800G 直出式大流量 RO 逆滲透，免儲水桶", "機身纖薄省空間", "高精度 RO 逆滲透濾除水垢與重金屬"],
      quickChecks: [{ symptom: "龍頭不出水或出水量變小", steps: "1. 確認進水球閥是否全開、電源是否插好。\n2. 查看濾芯壽命燈號。\n3. 斷電 1 分鐘重啟測試。" }],
      faqs: [{ q: "RO-80 製水時有馬達聲與排水聲正常嗎？", a: "您好，直出式 RO 機取水時會加壓造水並同步排廢水，關水後會自動停止，屬正常運作。" }],
      usageGuide: "• 進水壓力需在規範範圍內，廢水管不可反折堵塞。\n• 換芯後請執行復位與放水沖洗。",
      repairCases: [{ symptom: "純水流量下降或廢水排不停", causes: "1. 濾芯堵塞。\n2. 電磁閥或單向閥異常。", steps: "Step 1：檢查底盤與接頭。\nStep 2：量測進水與泵浦壓力。", solution: "更換濾芯、電磁閥、單向閥或高壓開關。", photos: [] }],
      sopGuides: [{ category: "安裝教學", title: "RO-80 標準進排水管路連接 SOP", steps: "1. 關閉水源總閥並安裝進水三通球閥。\n2. 將 3 分進水管確實插入機器 IN 口並扣上 C 型扣。\n3. 將 2 分廢水管固定於排水管（避免反折）。\n4. 開啟水源並通電放水沖洗 15 分鐘。", notes: "注意：新機或換芯後務必確認所有接頭無滲水。", photos: [] }],
      updatedAt: 1700000008
    },
    {
      id: "seilei-gh9055",
      mainCategory: "廚房家電",
      subCategory: "瓦斯爐",
      model: "GH9055",
      name: "best 黑玻三口高效能瓦斯爐 DEFENDI 爐芯",
      photos: [],
      intro: "義大利 best GH9055 黑玻三口高效能瓦斯爐，搭載 DEFENDI 高效能爐芯與強化黑晶玻璃面板。",
      highlights: ["DEFENDI 原裝爐芯，熱效率高", "三口獨立配置", "黑晶強化玻璃好清潔"],
      quickChecks: [{ symptom: "點不著火或放手熄火", steps: "1. 確認瓦斯總開關與電池電力。\n2. 確認火蓋放平、感應針無油垢。\n3. 點著後按住旋鈕 3～5 秒。" }],
      faqs: [{ q: "黑晶玻璃面板如何清潔？", a: "您好，待完全冷卻後以中性清潔劑與軟布擦拭，勿用鋼絲球或冷水激沖。" }],
      usageGuide: "• 核對氣源規格（NG1 / LPG）並做氣密測漏。\n• 廚櫃下方需預留進氣空間。",
      repairCases: [{ symptom: "無火花或熄火安全異常", causes: "1. 電池不足。\n2. 微動開關、熱電偶或電磁閥異常。", steps: "Step 1：更換電池並清火蓋。\nStep 2：量測熱電偶與點火器。", solution: "清潔或更換對應點火／感應零件。", photos: [] }],
      sopGuides: [{ category: "操作 SOP", title: "GH9055 點火與火力調節標準操作", steps: "1. 下壓旋鈕並逆時針轉至大火標記。\n2. 持續按住 3～5 秒待火焰穩定後再放開。\n3. 依料理需求調整內外圈火力。", notes: "注意：火蓋清潔後務必擦乾並放正。", photos: [] }],
      updatedAt: 1700000011
    }
  ];
}

const state = {
  db: null,
  auth: null,
  user: null,
  cloudConnected: false,
  currentRole: null,
  currentView: "home",
  selectedMainCat: "ALL",
  selectedSubCat: "ALL",
  searchQuery: "",
  sopCategoryFilter: "ALL",
  sopSearchQuery: "",
  selectedProductId: null,
  isAdmin: false,
  adminPassword: DEFAULT_ADMIN_PASSWORD,
  categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
  products: [],
  editorPhotos: [],
  editorRepairPhotos: {},
  editorSopPhotos: {},
  uploadingCount: 0,
  lightboxPhotos: [],
  lightboxTitle: "",
  lightboxIndex: 0,
  confirmCallback: null,
  // 複製維修問題 / SOP 到其他型號狀態
  copyRepairSourceProductId: null,
  copyRepairData: null,
  copyRepairType: "repair",
  copyRepairSelectedIds: new Set()
};

// =========================================================================
// Cloudinary Unsigned 上傳核心
// =========================================================================
function isCloudinaryConfigured() {
  return Boolean(
    CLOUDINARY_CONFIG.cloudName &&
    !CLOUDINARY_CONFIG.cloudName.includes("請填入") &&
    CLOUDINARY_CONFIG.uploadPreset
  );
}

function setUploadBusy(delta, statusText = "") {
  state.uploadingCount = Math.max(0, state.uploadingCount + delta);
  const statusEl = document.getElementById("cloudinaryUploadStatus");
  const saveBtn = document.getElementById("saveProductBtn");

  if (statusEl) {
    if (state.uploadingCount > 0) {
      statusEl.innerHTML = `<span class="text-amber-300 font-semibold">⏳ Cloudinary 上傳中（剩餘 ${state.uploadingCount} 張）... ${escapeHtml(statusText)}</span>`;
    } else {
      statusEl.innerHTML = `Cloud: <code class="text-sky-300">${escapeHtml(CLOUDINARY_CONFIG.cloudName)}</code> / Preset: <code class="text-sky-300">${escapeHtml(CLOUDINARY_CONFIG.uploadPreset)}</code> / Folder: <code class="text-sky-300">${escapeHtml(CLOUDINARY_CONFIG.folder)}</code>`;
    }
  }

  if (saveBtn) {
    const busy = state.uploadingCount > 0;
    saveBtn.disabled = busy;
    saveBtn.classList.toggle("opacity-60", busy);
    saveBtn.classList.toggle("cursor-not-allowed", busy);
    if (busy) saveBtn.textContent = "等待圖片上傳完成...";
    else if (saveBtn.textContent === "等待圖片上傳完成...") saveBtn.textContent = "儲存並即時同步";
  }
}

async function uploadImageToCloudinary(file, { maxWidth = 1200, quality = 0.82 } = {}) {
  if (!isCloudinaryConfigured()) {
    throw new Error("尚未設定 CLOUDINARY_CONFIG.cloudName");
  }

  const compressedBlob = await compressImageToBlob(file, maxWidth, quality);
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CONFIG.cloudName)}/image/upload`;
  const formData = new FormData();
  formData.append("file", compressedBlob, (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg");
  formData.append("upload_preset", CLOUDINARY_CONFIG.uploadPreset);
  if (CLOUDINARY_CONFIG.folder) {
    formData.append("folder", CLOUDINARY_CONFIG.folder);
  }

  const res = await fetch(endpoint, { method: "POST", body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw new Error(data?.error?.message || `Cloudinary 上傳失敗（HTTP ${res.status}）`);
  }
  return data.secure_url;
}

// 本機備援
function loadLocalFallback() {
  try {
    const rawConfig = localStorage.getItem(LOCAL_CONFIG_KEY);
    if (rawConfig) {
      const parsedCfg = JSON.parse(rawConfig);
      if (parsedCfg.adminPassword) state.adminPassword = String(parsedCfg.adminPassword);
      if (parsedCfg.categories && typeof parsedCfg.categories === "object") state.categories = parsedCfg.categories;
    }
    const rawProds = localStorage.getItem(LOCAL_PRODUCTS_KEY);
    if (rawProds) {
      const parsedProds = JSON.parse(rawProds);
      if (Array.isArray(parsedProds) && parsedProds.length > 0) {
        state.products = parsedProds.map(normalizeProduct);
        return;
      }
    }
  } catch (e) {
    console.warn("讀取本機備援資料失敗:", e);
  }
  state.products = createSeileiInitialProducts().map(normalizeProduct);
  saveLocalFallback();
}

function saveLocalFallback() {
  try {
    localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify({
      adminPassword: state.adminPassword,
      categories: state.categories
    }));
    localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(state.products));
  } catch (e) {
    console.warn("寫入本機備援資料失敗:", e);
  }
}

// Firebase 雲端同步
async function initCloudSystem() {
  setSyncBadge("connecting", "雲端連線中...");
  hideCloudErrorBanner();
  try {
    if (!firebaseConfig || !firebaseConfig.projectId) throw new Error("找不到有效的 Firebase 專案設定");
    const app = initializeApp(firebaseConfig);
    state.auth = getAuth(app);
    state.db = getFirestore(app);

    if (typeof __initial_auth_token !== "undefined" && __initial_auth_token) {
      await signInWithCustomToken(state.auth, __initial_auth_token);
    } else {
      await signInAnonymously(state.auth);
    }
    state.user = state.auth.currentUser;
    if (!state.user) throw new Error("匿名驗證未取得憑證");

    const configDocRef = doc(state.db, "artifacts", appId, "public", "data", "settings", "config");
    const configSnap = await getDoc(configDocRef);
    if (!configSnap.exists()) {
      await setDoc(configDocRef, { adminPassword: DEFAULT_ADMIN_PASSWORD, categories: DEFAULT_CATEGORIES, updatedAt: Date.now() });
    }

    onSnapshot(configDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.adminPassword) state.adminPassword = String(data.adminPassword);
        if (data.categories && typeof data.categories === "object" && Object.keys(data.categories).length > 0) {
          state.categories = data.categories;
        }
        saveLocalFallback();
        syncDynamicCategoryViews();
      }
    }, (err) => handleCloudFallbackError(`設定同步失敗（${err.code || err.message}）`));

    const productsColRef = collection(state.db, "artifacts", appId, "public", "data", "products");
    let seededInitial = false;

    onSnapshot(productsColRef, async (snapshot) => {
      state.cloudConnected = true;
      setSyncBadge("online", "雲端已即時連線");
      hideCloudErrorBanner();

      if (snapshot.empty && !seededInitial) {
        seededInitial = true;
        const batch = writeBatch(state.db);
        createSeileiInitialProducts().forEach((item) => {
          batch.set(doc(state.db, "artifacts", appId, "public", "data", "products", item.id), item);
        });
        await batch.commit();
        return;
      }

      const list = [];
      snapshot.forEach((d) => list.push(normalizeProduct({ id: d.id, ...d.data() })));
      list.sort((a, b) => {
        const ca = `${a.mainCategory || ""}\0${a.subCategory || ""}\0${a.model || ""}`.toLowerCase();
        const cb = `${b.mainCategory || ""}\0${b.subCategory || ""}\0${b.model || ""}`.toLowerCase();
        return ca.localeCompare(cb, "zh-Hant");
      });
      state.products = list;
      saveLocalFallback();

      if (state.currentView === "catalog") {
        renderCategoryFilters();
        renderProductGrid();
        lucide.createIcons();
      } else if (state.currentView === "detail") {
        renderProductDetail();
        lucide.createIcons();
      } else if (state.currentView === "sopHub") {
        renderSopHub();
        lucide.createIcons();
      }
    }, (err) => handleCloudFallbackError(`產品資料同步受限（${err.code || err.message}）`));
  } catch (err) {
    handleCloudFallbackError(err.message || "無法連線至 Firebase 伺服器");
  }
}

function handleCloudFallbackError(reason) {
  state.cloudConnected = false;
  setSyncBadge("error", "雲端連線受限");
  loadLocalFallback();
  showCloudErrorBanner(`雲端連線受限：${reason}。目前顯示本機備援資料。`);
  renderAll();
  lucide.createIcons();
}

function retryCloudConnection() { initCloudSystem(); }

function setSyncBadge(status, text) {
  const badge = document.getElementById("syncStatusBadge");
  if (!badge) return;
  if (status === "online") {
    badge.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0";
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>${escapeHtml(text)}`;
  } else if (status === "error") {
    badge.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0";
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span>${escapeHtml(text)}`;
  } else {
    badge.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0";
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>${escapeHtml(text)}`;
  }
}

function showCloudErrorBanner(msg) {
  document.getElementById("cloudErrorDetailText").textContent = msg;
  document.getElementById("cloudErrorBanner").classList.remove("hidden");
}

function hideCloudErrorBanner() {
  document.getElementById("cloudErrorBanner").classList.add("hidden");
}

async function persistConfigToCloud() {
  saveLocalFallback();
  if (state.db && state.user) {
    const configDocRef = doc(state.db, "artifacts", appId, "public", "data", "settings", "config");
    await setDoc(configDocRef, { adminPassword: state.adminPassword, categories: state.categories, updatedAt: Date.now() }, { merge: true });
  }
}

function syncDynamicCategoryViews() {
  const mainCats = Object.keys(state.categories);
  if (state.selectedMainCat !== "ALL" && !mainCats.includes(state.selectedMainCat)) {
    state.selectedMainCat = "ALL";
    state.selectedSubCat = "ALL";
  } else if (state.selectedMainCat !== "ALL" && state.selectedSubCat !== "ALL") {
    if (!(state.categories[state.selectedMainCat] || []).includes(state.selectedSubCat)) state.selectedSubCat = "ALL";
  }
  if (state.currentView === "catalog") { renderCategoryFilters(); renderProductGrid(); }
  if (!document.getElementById("categoryManagerModal").classList.contains("hidden")) renderCategoryManagerList();
  if (!document.getElementById("productEditorModal").classList.contains("hidden")) {
    populateMainCategorySelect(document.getElementById("editMainCategory").value, document.getElementById("editSubCategory").value);
  }
  lucide.createIcons();
}

// 角色與畫面切換
function selectRole(role) {
  if (!ROLE_META[role]) return;
  state.currentRole = role;
  state.currentView = "catalog";
  updateRolePills();
  renderAll();
  lucide.createIcons();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function goHome() { state.currentView = "home"; state.selectedProductId = null; renderAll(); lucide.createIcons(); }
function backToCatalog() { state.currentView = "catalog"; state.selectedProductId = null; renderAll(); lucide.createIcons(); }
function openSopHubView() {
  state.currentView = "sopHub";
  state.selectedProductId = null;
  renderAll();
  lucide.createIcons();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateRolePills() {
  document.querySelectorAll(".role-pill").forEach((btn) => {
    const active = btn.getAttribute("data-role-pill") === state.currentRole;
    btn.className = active
      ? "role-pill px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 shadow transition"
      : "role-pill px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white transition";
  });
}

function renderAll() {
  document.getElementById("roleSelectionView").classList.add("hidden");
  document.getElementById("catalogView").classList.add("hidden");
  document.getElementById("productDetailView").classList.add("hidden");
  document.getElementById("sopHubView").classList.add("hidden");
  const roleIndicator = document.getElementById("headerRoleIndicator");
  roleIndicator.classList.toggle("hidden", !state.currentRole || state.currentView === "sopHub");
  roleIndicator.classList.toggle("md:flex", Boolean(state.currentRole) && state.currentView !== "sopHub");

  if (state.currentView === "home") document.getElementById("roleSelectionView").classList.remove("hidden");
  else if (state.currentView === "catalog") {
    document.getElementById("catalogView").classList.remove("hidden");
    renderCatalogHeader(); renderCategoryFilters(); renderProductGrid();
  } else if (state.currentView === "detail") {
    document.getElementById("productDetailView").classList.remove("hidden");
    renderProductDetail();
  } else if (state.currentView === "sopHub") {
    document.getElementById("sopHubView").classList.remove("hidden");
    renderSopHub();
  }
}

// =========================================================================
// 獨立區塊：安裝教學與操作 SOP 專區渲染與篩選
// =========================================================================
function selectSopCategory(cat) {
  state.sopCategoryFilter = cat;
  renderSopHub();
  lucide.createIcons();
}

function handleSopSearchInput(val) {
  state.sopSearchQuery = val.trim();
  renderSopHub();
  lucide.createIcons();
}

function resetSopFilters() {
  state.sopCategoryFilter = "ALL";
  state.sopSearchQuery = "";
  const input = document.getElementById("sopSearchInput");
  if (input) input.value = "";
  renderSopHub();
  lucide.createIcons();
}

function renderSopHub() {
  const cats = ["ALL", "安裝教學", "操作 SOP", "保養清洗", "其他"];
  const filterBar = document.getElementById("sopCategoryFilterBar");
  if (filterBar) {
    filterBar.innerHTML = cats.map((c) => {
      const active = state.sopCategoryFilter === c;
      const label = c === "ALL" ? "全部類型" : c;
      const cls = active
        ? "px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-500 text-slate-950 border border-amber-400 shadow transition"
        : "px-3.5 py-1.5 rounded-full text-xs font-medium bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 transition";
      return `<button type="button" onclick="selectSopCategory('${escapeAttr(c)}')" class="${cls}">${escapeHtml(label)}</button>`;
    }).join("");
  }

  const items = [];
  state.products.forEach((p) => {
    (p.sopGuides || []).forEach((sg, idx) => {
      items.push({ product: p, sop: sg, sopIndex: idx });
    });
  });

  const q = state.sopSearchQuery.toLowerCase();
  const filtered = items.filter(({ product, sop }) => {
    if (state.sopCategoryFilter !== "ALL" && (sop.category || "安裝教學") !== state.sopCategoryFilter) return false;
    if (!q) return true;
    return [product.model, product.name, product.mainCategory, product.subCategory, sop.category, sop.title, sop.steps, sop.notes]
      .some((x) => (x || "").toLowerCase().includes(q));
  });

  const countEl = document.getElementById("sopResultCount");
  if (countEl) countEl.textContent = String(filtered.length);

  const listEl = document.getElementById("sopHubList");
  const emptyEl = document.getElementById("emptySopHubState");
  if (!filtered.length) {
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    return;
  }
  emptyEl.classList.add("hidden");

  listEl.innerHTML = filtered.map(({ product, sop, sopIndex }) => `
    <article class="bg-slate-900/90 border border-amber-500/25 hover:border-amber-400/50 rounded-2xl p-5 space-y-4 transition">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">${escapeHtml(sop.category || "安裝教學")}</span>
          <span class="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-800 text-sky-300">${escapeHtml(product.model)}</span>
          <span class="text-xs text-slate-400">${escapeHtml(product.mainCategory)} / ${escapeHtml(product.subCategory)}</span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          ${state.isAdmin ? `
            <button
              type="button"
              onclick="openCopySopModal('${escapeAttr(product.id)}', ${sopIndex})"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold transition"
            >
              <i data-lucide="copy-plus" class="w-3.5 h-3.5"></i>
              <span>複製到其他型號</span>
            </button>
          ` : ""}
          <button
            type="button"
            onclick="openProductDetail('${escapeAttr(product.id)}')"
            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <span>查看型號</span>
            <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>

      <h2 class="text-base sm:text-lg font-extrabold text-white">${escapeHtml(sop.title || "未命名教學／SOP")}</h2>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs sm:text-sm text-slate-300">
        <div class="md:col-span-2 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
          <strong class="text-amber-300 block mb-1.5">操作／安裝步驟</strong>
          <p class="whitespace-pre-line leading-relaxed">${escapeHtml(sop.steps || "—")}</p>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
          <strong class="text-rose-300 block mb-1.5">注意事項</strong>
          <p class="whitespace-pre-line leading-relaxed">${escapeHtml(sop.notes || "—")}</p>
        </div>
      </div>

      ${(sop.photos && sop.photos.length) ? `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          ${sop.photos.map((src, pIdx) => `
            <button type="button" onclick="openSopGalleryLightbox('${escapeAttr(product.id)}', ${sopIndex}, ${pIdx})" class="aspect-video rounded-lg overflow-hidden border border-slate-700 hover:border-amber-400 transition">
              <img src="${escapeAttr(src)}" loading="lazy" decoding="async" class="w-full h-full object-cover" />
            </button>
          `).join("")}
        </div>
      ` : ""}
    </article>
  `).join("");
}

// 管理員與密碼
function handleAdminClick() {
  if (state.isAdmin) {
    state.isAdmin = false;
    updateAdminUi();
    if (state.currentView !== "home") { renderAll(); lucide.createIcons(); }
    showToast("已登出管理員模式", "info");
  } else {
    document.getElementById("adminPasswordInput").value = "";
    document.getElementById("adminLoginError").classList.add("hidden");
    document.getElementById("adminLoginModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("adminPasswordInput").focus(), 50);
  }
}
function closeAdminLoginModal() { document.getElementById("adminLoginModal").classList.add("hidden"); }
function submitAdminLogin(e) {
  e.preventDefault();
  if (document.getElementById("adminPasswordInput").value === state.adminPassword) {
    state.isAdmin = true;
    closeAdminLoginModal();
    updateAdminUi();
    if (state.currentView !== "home") { renderAll(); lucide.createIcons(); }
    showToast("管理員已登入", "success");
  } else {
    document.getElementById("adminLoginError").classList.remove("hidden");
  }
}
function updateAdminUi() {
  const btn = document.getElementById("adminActionBtn");
  document.getElementById("adminBtnLabel").textContent = state.isAdmin ? "登出管理員" : "管理員";
  btn.className = state.isAdmin
    ? "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition border bg-indigo-500 hover:bg-indigo-400 text-white border-indigo-400 min-h-[40px]"
    : "flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition border bg-slate-900/90 hover:bg-slate-800 text-slate-300 border-slate-800 min-h-[40px]";
  document.getElementById("adminToolbar").classList.toggle("hidden", !state.isAdmin);
}
function requireAdmin() {
  if (!state.isAdmin) { showToast("請先登入管理員", "error"); return false; }
  return true;
}
function openChangePasswordModal() {
  if (!requireAdmin()) return;
  ["oldPasswordInput", "newPasswordInput", "confirmNewPasswordInput"].forEach((id) => (document.getElementById(id).value = ""));
  document.getElementById("changePasswordError").classList.add("hidden");
  document.getElementById("changePasswordModal").classList.remove("hidden");
  lucide.createIcons();
}
function closeChangePasswordModal() { document.getElementById("changePasswordModal").classList.add("hidden"); }
async function submitChangePassword(e) {
  e.preventDefault();
  if (!requireAdmin()) return;
  const oldPass = document.getElementById("oldPasswordInput").value;
  const newPass = document.getElementById("newPasswordInput").value.trim();
  const confirmPass = document.getElementById("confirmNewPasswordInput").value.trim();
  const errEl = document.getElementById("changePasswordError");
  if (oldPass !== state.adminPassword) { errEl.textContent = "舊密碼不正確"; errEl.classList.remove("hidden"); return; }
  if (newPass.length < 4 || newPass !== confirmPass) { errEl.textContent = "新密碼需至少 4 字元且兩次一致"; errEl.classList.remove("hidden"); return; }
  state.adminPassword = newPass;
  await persistConfigToCloud();
  closeChangePasswordModal();
  showToast("密碼已更新並同步", "success");
}

// 分類管理
function openCategoryManagerModal() { if (!requireAdmin()) return; renderCategoryManagerList(); document.getElementById("categoryManagerModal").classList.remove("hidden"); lucide.createIcons(); }
function closeCategoryManagerModal() { document.getElementById("categoryManagerModal").classList.add("hidden"); }
function renderCategoryManagerList() {
  const container = document.getElementById("categoryManagerList");
  const mainCats = Object.keys(state.categories);
  container.innerHTML = mainCats.map((mainCat) => {
    const subs = state.categories[mainCat] || [];
    return `
      <div class="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="px-3 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30 text-sm font-bold">${escapeHtml(mainCat)}</span>
          <div class="flex items-center gap-2">
            <button type="button" onclick="openRenameMainCategoryModal('${escapeAttr(mainCat)}')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs">重新命名</button>
            <button type="button" onclick="confirmDeleteMainCategory('${escapeAttr(mainCat)}')" class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 text-xs">刪除</button>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          ${subs.map((sub) => `<span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs bg-slate-900 border border-slate-700">${escapeHtml(sub)}<button type="button" onclick="confirmDeleteSubCategory('${escapeAttr(mainCat)}','${escapeAttr(sub)}')" class="text-slate-400 hover:text-rose-400"><i data-lucide="x" class="w-3.5 h-3.5"></i></button></span>`).join("")}
        </div>
        <form onsubmit="handleAddSubCategory(event,'${escapeAttr(mainCat)}')" class="flex gap-2">
          <input type="text" placeholder="新增子分類..." class="sub-cat-input flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none" />
          <button type="submit" class="px-3.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold">＋ 新增</button>
        </form>
      </div>`;
  }).join("");
}
async function handleAddMainCategory(e) {
  e.preventDefault();
  const input = document.getElementById("newMainCategoryInput");
  const name = input.value.trim();
  if (!name || state.categories[name]) return;
  state.categories[name] = ["一般款式"];
  input.value = "";
  await persistConfigToCloud();
  syncDynamicCategoryViews();
}
function openRenameMainCategoryModal(oldName) { document.getElementById("renameOldMainCat").value = oldName; document.getElementById("renameNewMainCatInput").value = oldName; document.getElementById("renameMainCategoryModal").classList.remove("hidden"); }
function closeRenameMainCategoryModal() { document.getElementById("renameMainCategoryModal").classList.add("hidden"); }
async function submitRenameMainCategory(e) {
  e.preventDefault();
  const oldName = document.getElementById("renameOldMainCat").value;
  const newName = document.getElementById("renameNewMainCatInput").value.trim();
  if (!newName || newName === oldName || state.categories[newName]) return;
  const rebuilt = {};
  Object.keys(state.categories).forEach((k) => (rebuilt[k === oldName ? newName : k] = state.categories[k]));
  state.categories = rebuilt;
  state.products.forEach((p) => { if (p.mainCategory === oldName) { p.mainCategory = newName; p.updatedAt = Date.now(); } });
  closeRenameMainCategoryModal();
  await persistConfigToCloud();
  syncDynamicCategoryViews();
}
function confirmDeleteMainCategory(mainCat) {
  if (Object.keys(state.categories).length <= 1) return showToast("至少需保留一個大分類", "error");
  openConfirmDialog("刪除大分類", `確定刪除「${mainCat}」？`, async () => { delete state.categories[mainCat]; await persistConfigToCloud(); syncDynamicCategoryViews(); });
}
async function handleAddSubCategory(e, mainCat) {
  e.preventDefault();
  const input = e.target.querySelector(".sub-cat-input");
  const sub = input.value.trim();
  if (!sub || (state.categories[mainCat] || []).includes(sub)) return;
  state.categories[mainCat] = [...(state.categories[mainCat] || []), sub];
  input.value = "";
  await persistConfigToCloud();
  syncDynamicCategoryViews();
}
function confirmDeleteSubCategory(mainCat, subCat) {
  if ((state.categories[mainCat] || []).length <= 1) return showToast("至少需保留一個子分類", "error");
  openConfirmDialog("刪除子分類", `確定刪除「${subCat}」？`, async () => {
    state.categories[mainCat] = state.categories[mainCat].filter((s) => s !== subCat);
    await persistConfigToCloud();
    syncDynamicCategoryViews();
  });
}
function confirmResetDefaultCategories() {
  openConfirmDialog("還原預設分類", "確定還原為預設分類？", async () => { state.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)); await persistConfigToCloud(); syncDynamicCategoryViews(); });
}

// 篩選與卡片
function renderCatalogHeader() {
  const info = ROLE_META[state.currentRole] || ROLE_META.sales;
  const badge = document.getElementById("currentRoleBadge");
  badge.textContent = info.label;
  badge.className = `px-2.5 py-0.5 rounded-full text-xs font-bold ${info.badgeClass}`;
  document.getElementById("currentRoleDesc").textContent = info.desc;
  updateRolePills();
}
function selectMainCategory(c) { state.selectedMainCat = c; state.selectedSubCat = "ALL"; renderCategoryFilters(); renderProductGrid(); lucide.createIcons(); }
function selectSubCategory(c) { state.selectedSubCat = c; renderCategoryFilters(); renderProductGrid(); lucide.createIcons(); }
function handleSearchInput(v) { state.searchQuery = v.trim(); document.getElementById("clearSearchBtn").classList.toggle("hidden", !state.searchQuery); renderProductGrid(); lucide.createIcons(); }
function clearSearch() { const i = document.getElementById("searchInput"); i.value = ""; handleSearchInput(""); i.focus(); }
function resetFilters() { state.selectedMainCat = "ALL"; state.selectedSubCat = "ALL"; state.searchQuery = ""; document.getElementById("searchInput").value = ""; document.getElementById("clearSearchBtn").classList.add("hidden"); renderCategoryFilters(); renderProductGrid(); lucide.createIcons(); }

function renderCategoryFilters() {
  const mainCats = Object.keys(state.categories);
  const cls = (active) => active
    ? "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border bg-sky-500 text-slate-950 border-sky-400 shadow transition min-h-[40px]"
    : "px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border bg-slate-950/70 hover:bg-slate-800 text-slate-300 border-slate-800 transition min-h-[40px]";
  document.getElementById("mainCategoryBar").innerHTML =
    `<button type="button" onclick="selectMainCategory('ALL')" class="${cls(state.selectedMainCat === "ALL")}">全部產品</button>` +
    mainCats.map((c) => `<button type="button" onclick="selectMainCategory('${escapeAttr(c)}')" class="${cls(state.selectedMainCat === c)}">${escapeHtml(c)}</button>`).join("");

  const subs = state.selectedMainCat === "ALL"
    ? [...new Set(mainCats.flatMap((m) => state.categories[m] || []))]
    : (state.categories[state.selectedMainCat] || []);
  const chipCls = (active) => active
    ? "px-3 py-1.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-300 border border-sky-400/50 transition"
    : "px-3 py-1.5 rounded-full text-xs font-medium bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 transition";
  document.getElementById("subCategoryBar").innerHTML =
    `<span class="text-xs text-slate-500 mr-1">子分類：</span><button type="button" onclick="selectSubCategory('ALL')" class="${chipCls(state.selectedSubCat === "ALL")}">全部子分類</button>` +
    subs.map((s) => `<button type="button" onclick="selectSubCategory('${escapeAttr(s)}')" class="${chipCls(state.selectedSubCat === s)}">${escapeHtml(s)}</button>`).join("");
}

/** 將產品可搜尋文字組成一個字串（含維修症狀、FAQ、快查等） */
// 搜尋同義／相關詞，讓「問題」關鍵字更容易命中
const SEARCH_SYNONYMS = {
  // 僅保留語意接近、且長度足夠的詞，避免單字過度擴張
  "不出水": ["不出水", "無水", "沒水", "出水量小", "流量變小", "不出純水"],
  "漏水": ["漏水", "滲水", "滴水", "滲漏", "接頭漏水"],
  "鎖水": ["鎖水", "止水", "關水", "斷水"],
  "復歸": ["復歸", "重置", "歸零"],
  "嗶嗶叫": ["嗶嗶叫", "嗶嗶", "蜂鳴", "警報聲", "一直叫"],
  "不出氣泡": ["不出氣泡", "沒氣泡", "氣泡水不出", "無氣泡", "不出碳酸"],
  "跳電": ["跳電", "斷電", "跳脫", "不通電"],
  "紅火": ["紅火", "火焰偏紅", "不完全燃燒", "火色異常"],
  "點不著": ["點不著", "點不燃", "無法點火", "沒火花", "點火失敗"],
  "水壓不足": ["水壓不足", "壓力不足", "水壓太低", "壓力太低"],
  "水壓過高": ["水壓過高", "壓力過高", "水壓太高", "過壓"],
  "濾芯": ["濾芯", "濾心", "換芯"],
  "不加熱": ["不加熱", "加熱失敗", "熱不起來", "無法加熱"],
  "不製冰": ["不製冰", "不冰", "冰水不冷"]
};

/**
 * 精準擴充：只有當使用者輸入「等於」某同義詞，或「完整包含」某個 key（且輸入長度>=2）
 * 才加入該組同義詞。不再用單字模糊包含。
 */
function expandSearchTokens(tokens) {
  const out = new Set();
  tokens.forEach((raw) => {
    const t = String(raw || "").trim().toLowerCase();
    if (!t) return;
    out.add(t);
    if (t.length < 2) return; // 單字不擴充
    Object.entries(SEARCH_SYNONYMS).forEach(([key, syns]) => {
      const keyL = key.toLowerCase();
      const all = [keyL, ...syns.map((s) => s.toLowerCase())];
      // 精準：輸入等於組內任一词，或輸入包含完整 key（且 key 長度>=2）
      const exactHit = all.some((s) => s === t);
      const containsKey = t.includes(keyL) && keyL.length >= 2;
      const keyContainsToken = keyL.includes(t) && t.length >= 2 && (t.length / keyL.length) >= 0.6;
      if (exactHit || containsKey || keyContainsToken) {
        all.forEach((s) => { if (s.length >= 2) out.add(s); });
      }
    });
  });
  return [...out];
}

function buildProductSearchText(p) {
  const parts = [
    p.model,
    p.name,
    p.mainCategory,
    p.subCategory,
    p.intro,
    p.usageGuide,
    Array.isArray(p.highlights) ? p.highlights.join(" ") : p.highlights
  ];
  (p.repairCases || []).forEach((rc) => {
    parts.push(rc.symptom, rc.causes, rc.steps, rc.solution);
  });
  (p.faqs || []).forEach((f) => {
    parts.push(f.q, f.a);
  });
  (p.quickChecks || []).forEach((qc) => {
    parts.push(qc.symptom, qc.steps);
  });
  // 正確使用 sopGuides（舊欄位 sopSteps 一併相容）
  (p.sopGuides || p.sopSteps || []).forEach((s) => {
    if (typeof s === "string") parts.push(s);
    else if (s) parts.push(s.category, s.title, s.steps, s.notes, s.content, s.step);
  });
  return parts.filter(Boolean).join(" ").toLowerCase();
}

/** 將文字中命中的搜尋關鍵字反白（回傳安全 HTML） */
function highlightMatches(text, tokens) {
  const raw = String(text ?? "");
  if (!tokens || !tokens.length || !raw) return escapeHtml(raw);
  // 只反白長度>=2 的詞，長詞優先，避免單字刷屏
  const sorted = [...new Set(tokens.map((t) => String(t).trim()).filter((t) => t.length >= 2))]
    .sort((a, b) => b.length - a.length);
  if (!sorted.length) return escapeHtml(raw);
  let html = escapeHtml(raw);
  sorted.forEach((t) => {
    const safe = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      const re = new RegExp(safe, "gi");
      html = html.replace(re, (m) => `<mark class="search-hit">${m}</mark>`);
    } catch (e) { /* ignore */ }
  });
  return html;
}

function getFilteredProducts() {
  const q = (state.searchQuery || "").trim().toLowerCase();
  // 支援多關鍵字（空白分隔）；每個關鍵字可用同義詞命中
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  return state.products.filter((p) => {
    if (state.selectedMainCat !== "ALL" && p.mainCategory !== state.selectedMainCat) return false;
    if (state.selectedSubCat !== "ALL" && p.subCategory !== state.selectedSubCat) return false;
    if (!tokens.length) return true;
    const hay = buildProductSearchText(p);
    // 每個原始 token：本身或任一同義詞出現即可
    return tokens.every((t) => {
      const expanded = expandSearchTokens([t]);
      return expanded.some((e) => hay.includes(e));
    });
  });
}

function getMatchedRepairSymptoms(p, tokens) {
  if (!tokens.length) return [];
  const hits = [];
  (p.repairCases || []).forEach((rc) => {
    const blob = [rc.symptom, rc.causes, rc.steps, rc.solution].filter(Boolean).join(" ").toLowerCase();
    if (tokens.some((t) => blob.includes(t))) hits.push(rc.symptom || "");
  });
  return hits.filter(Boolean).slice(0, 3);
}

function renderProductGrid() {
  const list = getFilteredProducts();
  document.getElementById("resultCount").textContent = String(list.length);
  const grid = document.getElementById("productGrid");
  const empty = document.getElementById("emptyCatalogState");
  if (!list.length) { grid.innerHTML = ""; empty.classList.remove("hidden"); return; }
  empty.classList.add("hidden");
  const q = (state.searchQuery || "").trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  grid.innerHTML = list.map((p) => {
    const hasPhoto = p.photos && p.photos.length > 0;
    const matchedSymptoms = getMatchedRepairSymptoms(p, tokens);
    const img = hasPhoto
      ? `<img src="${escapeAttr(p.photos[0])}" loading="lazy" decoding="async" alt="${escapeAttr(p.model)}" class="w-full h-40 object-cover rounded-xl border border-slate-800" />`
      : `<div class="w-full h-40 rounded-xl bg-slate-950/90 border border-dashed border-slate-800 flex flex-col items-center justify-center text-slate-500 gap-1.5"><i data-lucide="image" class="w-6 h-6"></i><span class="text-xs">尚無實機照片</span></div>`;
    const symptomTags = matchedSymptoms.length
      ? `<div class="flex flex-wrap gap-1.5 pt-1">${matchedSymptoms.map((s) =>
          `<span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-400/30 text-[11px] font-medium">🔧 ${escapeHtml(s)}</span>`
        ).join("")}</div>`
      : "";
    return `
      <article onclick="openProductDetail('${escapeAttr(p.id)}')" class="group cursor-pointer bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-sky-500/50 rounded-2xl p-4 flex flex-col justify-between gap-4 transition-all">
        <div class="space-y-3">
          ${img}
          <div class="flex items-center justify-between text-[11px]">
            <span class="px-2.5 py-0.5 rounded-md bg-slate-800 text-slate-300">${escapeHtml(p.mainCategory)}・${escapeHtml(p.subCategory)}</span>
            ${hasPhoto ? `<span class="text-sky-400">${p.photos.length} 張實機照</span>` : ""}
          </div>
          <div>
            <h3 class="text-base sm:text-lg font-extrabold text-white group-hover:text-sky-300">${escapeHtml(p.model)}</h3>
            <p class="text-xs sm:text-sm text-slate-300 mt-0.5">${escapeHtml(p.name)}</p>
          </div>
          ${symptomTags || `<p class="text-xs text-slate-400 line-clamp-2">${escapeHtml(p.intro || "")}</p>`}
        </div>
        ${state.isAdmin ? `<div class="flex gap-2 pt-2 border-t border-slate-800" onclick="event.stopPropagation()">
          <button type="button" onclick="openProductEditorById('${escapeAttr(p.id)}')" class="flex-1 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 text-xs font-bold">編輯</button>
          <button type="button" onclick="deleteProductById('${escapeAttr(p.id)}')" class="flex-1 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-bold">刪除</button>
        </div>` : ""}
      </article>`;
  }).join("");
}

// 詳情頁與燈箱
function openProductDetail(id) { state.selectedProductId = id; state.currentView = "detail"; renderAll(); lucide.createIcons(); window.scrollTo({ top: 0, behavior: "smooth" }); }
function renderProductDetail() {
  const product = state.products.find((p) => p.id === state.selectedProductId);
  if (!product) return backToCatalog();
  document.getElementById("detailAdminActions").classList.toggle("hidden", !state.isAdmin);
  const role = state.currentRole || "sales";
  // 目前搜尋關鍵字（含同義詞），用於內容反白
  const _sq = (state.searchQuery || "").trim().toLowerCase();
  const _rawTokens = _sq ? _sq.split(/\s+/).filter(Boolean) : [];
  const _searchTokens = _rawTokens.length
    ? [...new Set([..._rawTokens, ...expandSearchTokens(_rawTokens)].filter((x) => x && x.length >= 2))]
    : [];
  const H = (t) => highlightMatches(t, _searchTokens);
  const photos = product.photos || [];
  const galleryHtml = photos.length
    ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">${photos.map((src, i) => `
        <button type="button" onclick="openProductGalleryLightbox('${escapeAttr(product.id)}', ${i})" class="group relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-800 hover:border-sky-400">
          <img src="${escapeAttr(src)}" loading="lazy" decoding="async" alt="${escapeAttr(product.model)} ${i + 1}" class="w-full h-full object-cover group-hover:scale-105 transition" />
        </button>`).join("")}</div>`
    : `<div class="rounded-2xl bg-slate-950/80 border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">尚未上傳產品實體照片</div>`;

  let roleHtml = "";
  if (role === "sales") {
    roleHtml = `<div class="bg-slate-900/90 border border-sky-500/30 rounded-2xl p-6 space-y-3"><h2 class="text-lg font-bold text-sky-300">核心銷售重點</h2><ul class="space-y-2">${(product.highlights || []).map((h) => `<li class="text-sm text-slate-200">• ${H(h)}</li>`).join("")}</ul></div>`;
  } else if (role === "assistant") {
    roleHtml = `<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="bg-slate-900/90 border border-violet-500/30 rounded-2xl p-6 space-y-3"><h2 class="text-lg font-bold text-violet-300">簡易線上故障排除</h2>${(product.quickChecks || []).map((qc) => {
        const reply = `【${product.model} 線上排查｜${qc.symptom}】\n${qc.steps}`;
        return `<div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2"><div class="flex justify-between gap-2"><p class="text-sm font-bold text-violet-200">${H(qc.symptom)}</p><button type="button" data-copy-text="${escapeAttr(reply)}" onclick="copyReplyFromBtn(this)" class="px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-300 text-xs font-semibold shrink-0">複製</button></div><p class="text-xs sm:text-sm text-slate-300 whitespace-pre-line leading-relaxed">${H(qc.steps)}</p></div>`;
      }).join("")}</div>
      <div class="bg-slate-900/90 border border-violet-500/30 rounded-2xl p-6 space-y-3"><h2 class="text-lg font-bold text-violet-300">常見問題（FAQ）</h2>${(product.faqs || []).map((f) => {
        const reply = `【${product.model}】問：${f.q}\n答：${f.a}`;
        return `<div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2"><div class="flex justify-between gap-2"><p class="text-sm font-bold text-white">Q: ${H(f.q)}</p><button type="button" data-copy-text="${escapeAttr(reply)}" onclick="copyReplyFromBtn(this)" class="px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-300 text-xs font-semibold shrink-0">複製</button></div><p class="text-xs sm:text-sm text-slate-300 whitespace-pre-line leading-relaxed">${H(f.a)}</p></div>`;
      }).join("")}</div>
    </div>`;
  } else if (role === "tech") {
    roleHtml = `<div class="space-y-6">
      <div class="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-6 space-y-2">
        <h2 class="text-lg font-bold text-emerald-300">使用與安裝技術說明</h2>
        <p class="text-sm text-slate-200 whitespace-pre-line leading-relaxed">${H(product.usageGuide || "—")}</p>
      </div>
      <div class="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-6 space-y-3">
        <h2 class="text-lg font-bold text-emerald-300">常見維修狀況</h2>
        ${(product.repairCases || []).map((r, idx) => `
          <div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-sm font-bold text-white">故障 ${idx + 1}：${H(r.symptom)}</p>
              ${state.isAdmin ? `
                <button
                  type="button"
                  onclick="openCopyRepairModal('${escapeAttr(product.id)}', ${idx})"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition shrink-0"
                >
                  <i data-lucide="copy-plus" class="w-3.5 h-3.5"></i>
                  <span>複製到其他型號</span>
                </button>
              ` : ""}
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs sm:text-sm text-slate-300">
              <div class="p-3.5 rounded-lg bg-slate-900 border border-slate-800/80">
                <strong class="text-amber-300 block mb-1.5">可能原因</strong>
                <p class="whitespace-pre-line leading-relaxed">${H(r.causes || "—")}</p>
              </div>
              <div class="p-3.5 rounded-lg bg-slate-900 border border-slate-800/80">
                <strong class="text-sky-300 block mb-1.5">排查步驟</strong>
                <p class="whitespace-pre-line leading-relaxed">${H(r.steps || "—")}</p>
              </div>
              <div class="p-3.5 rounded-lg bg-slate-900 border border-slate-800/80">
                <strong class="text-emerald-300 block mb-1.5">維修處理</strong>
                <p class="whitespace-pre-line leading-relaxed">${H(r.solution || "—")}</p>
              </div>
            </div>
            ${(r.photos && r.photos.length) ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">${r.photos.map((src, pIdx) => `<button type="button" onclick="openRepairGalleryLightbox('${escapeAttr(product.id)}',${idx},${pIdx})" class="aspect-video rounded-lg overflow-hidden border border-slate-700"><img src="${escapeAttr(src)}" loading="lazy" decoding="async" class="w-full h-full object-cover" /></button>`).join("")}</div>` : ""}
          </div>`).join("")}
      </div>
    </div>`;
  }

  const sopList = product.sopGuides || [];
  const sopSectionHtml = sopList.length > 0
    ? `<div class="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-6 space-y-4">
        <h2 class="text-lg font-bold text-amber-300 flex items-center gap-2">
          <i data-lucide="book-open" class="w-5 h-5"></i>
          <span>安裝教學與設備操作 SOP（${sopList.length} 筆）</span>
        </h2>
        ${sopList.length ? sopList.map((sg, idx) => `
          <div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">${escapeHtml(sg.category || "安裝教學")}</span>
                <p class="text-sm font-bold text-white">${H(sg.title || `教學項目 ${idx + 1}`)}</p>
              </div>
              ${state.isAdmin ? `
                <button
                  type="button"
                  onclick="openCopySopModal('${escapeAttr(product.id)}', ${idx})"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold transition shrink-0"
                >
                  <i data-lucide="copy-plus" class="w-3.5 h-3.5"></i>
                  <span>複製到其他型號</span>
                </button>
              ` : ""}
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs sm:text-sm text-slate-300">
              <div class="md:col-span-2 p-3.5 rounded-lg bg-slate-900 border border-slate-800/80">
                <strong class="text-amber-300 block mb-1.5">操作／安裝步驟</strong>
                <p class="whitespace-pre-line leading-relaxed">${H(sg.steps || "—")}</p>
              </div>
              <div class="p-3.5 rounded-lg bg-slate-900 border border-slate-800/80">
                <strong class="text-rose-300 block mb-1.5">注意事項</strong>
                <p class="whitespace-pre-line leading-relaxed">${H(sg.notes || "—")}</p>
              </div>
            </div>
            ${(sg.photos && sg.photos.length) ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">${sg.photos.map((src, pIdx) => `<button type="button" onclick="openSopGalleryLightbox('${escapeAttr(product.id)}',${idx},${pIdx})" class="aspect-video rounded-lg overflow-hidden border border-slate-700"><img src="${escapeAttr(src)}" loading="lazy" decoding="async" class="w-full h-full object-cover" /></button>`).join("")}</div>` : ""}
          </div>
        `).join("") : `<p class="text-xs sm:text-sm text-slate-400">此型號尚未新增安裝教學或操作 SOP，請由管理員點擊「編輯產品與照片」新增。</p>`}
      </div>`
    : "";

  document.getElementById("productDetailContent").innerHTML = `
    <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-2">
      <span class="px-3 py-1 rounded-full text-xs font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">${escapeHtml(product.mainCategory)} / ${escapeHtml(product.subCategory)}</span>
      <h1 class="text-2xl sm:text-3xl font-extrabold text-white">${escapeHtml(product.model)}</h1>
      <p class="text-sm text-slate-300">${escapeHtml(product.name)}</p>
      <p class="text-sm text-slate-200 pt-2 border-t border-slate-800 whitespace-pre-line leading-relaxed">${H(product.intro || "")}</p>
    </div>
    <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
      <h2 class="text-base font-bold text-white">產品實體照片畫廊（${photos.length} 張）</h2>
      ${galleryHtml}
    </div>
    ${roleHtml}
    ${sopSectionHtml}`;
}

// =========================================================================
// 複製維修問題 / 教學 SOP 到其他型號功能
// =========================================================================
function openCopyRepairModal(productId, repairIndex) {
  if (!requireAdmin()) return;
  const source = state.products.find((p) => p.id === productId);
  const rc = source?.repairCases?.[repairIndex];
  if (!source || !rc) return showToast("找不到該筆維修問題", "error");

  state.copyRepairType = "repair";
  state.copyRepairSourceProductId = productId;
  state.copyRepairData = {
    symptom: rc.symptom || "",
    causes: rc.causes || "",
    steps: rc.steps || "",
    solution: rc.solution || "",
    photos: Array.isArray(rc.photos) ? [...rc.photos] : []
  };
  state.copyRepairSelectedIds = new Set();

  document.getElementById("copyRepairSourceLabel").textContent = `來源：${source.model}（${source.mainCategory} / ${source.subCategory}）`;
  document.getElementById("copyRepairPreviewSymptom").textContent = `故障現象：${rc.symptom || "（未填寫標題）"}`;
  document.getElementById("copyRepairSearchInput").value = "";

  renderCopyRepairTargetList();
  document.getElementById("copyRepairModal").classList.remove("hidden");
  lucide.createIcons();
}

function openCopySopModal(productId, sopIndex) {
  if (!requireAdmin()) return;
  const source = state.products.find((p) => p.id === productId);
  const sg = source?.sopGuides?.[sopIndex];
  if (!source || !sg) return showToast("找不到該筆教學 SOP", "error");

  state.copyRepairType = "sop";
  state.copyRepairSourceProductId = productId;
  state.copyRepairData = {
    category: sg.category || "安裝教學",
    title: sg.title || "",
    steps: sg.steps || "",
    notes: sg.notes || "",
    photos: Array.isArray(sg.photos) ? [...sg.photos] : []
  };
  state.copyRepairSelectedIds = new Set();

  document.getElementById("copyRepairSourceLabel").textContent = `來源：${source.model}（${source.mainCategory} / ${source.subCategory}）`;
  document.getElementById("copyRepairPreviewSymptom").textContent = `教學 SOP（${sg.category}）：${sg.title || "（未填寫標題）"}`;
  document.getElementById("copyRepairSearchInput").value = "";

  renderCopyRepairTargetList();
  document.getElementById("copyRepairModal").classList.remove("hidden");
  lucide.createIcons();
}

function closeCopyRepairModal() {
  document.getElementById("copyRepairModal").classList.add("hidden");
  state.copyRepairSourceProductId = null;
  state.copyRepairData = null;
  state.copyRepairSelectedIds.clear();
}

function toggleCopyRepairTarget(targetId) {
  if (state.copyRepairSelectedIds.has(targetId)) {
    state.copyRepairSelectedIds.delete(targetId);
  } else {
    state.copyRepairSelectedIds.add(targetId);
  }
  updateCopyRepairSelectedCount();
}

function selectSameSubCategoryTargets() {
  const source = state.products.find((p) => p.id === state.copyRepairSourceProductId);
  if (!source) return;
  let added = 0;
  state.products.forEach((p) => {
    if (p.id !== source.id && p.subCategory === source.subCategory) {
      state.copyRepairSelectedIds.add(p.id);
      added++;
    }
  });
  renderCopyRepairTargetList();
  showToast(added > 0 ? `已全選同子分類「${source.subCategory}」共 ${added} 個型號` : "目前同子分類沒有其他型號", "info");
}

function clearCopyRepairTargets() {
  state.copyRepairSelectedIds.clear();
  renderCopyRepairTargetList();
}

function updateCopyRepairSelectedCount() {
  const el = document.getElementById("copyRepairSelectedCount");
  if (el) el.innerHTML = `已勾選 <strong class="text-white">${state.copyRepairSelectedIds.size}</strong> 個型號`;
}

function renderCopyRepairTargetList() {
  const container = document.getElementById("copyRepairTargetList");
  const q = (document.getElementById("copyRepairSearchInput")?.value || "").trim().toLowerCase();
  const sourceId = state.copyRepairSourceProductId;

  const candidates = state.products.filter((p) => {
    if (p.id === sourceId) return false;
    if (!q) return true;
    return [p.model, p.name, p.mainCategory, p.subCategory].some((x) => (x || "").toLowerCase().includes(q));
  });

  if (!candidates.length) {
    container.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">找不到其他符合條件的產品型號</p>`;
    updateCopyRepairSelectedCount();
    return;
  }

  container.innerHTML = candidates.map((p) => {
    const checked = state.copyRepairSelectedIds.has(p.id);
    return `
      <label class="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${checked ? "bg-emerald-500/10 border-emerald-500/50" : "bg-slate-950/70 border-slate-800 hover:border-slate-700"}">
        <input
          type="checkbox"
          ${checked ? "checked" : ""}
          onchange="toggleCopyRepairTarget('${escapeAttr(p.id)}')"
          class="w-4 h-4 rounded accent-emerald-500 shrink-0"
        />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="text-sm font-bold text-white truncate">${escapeHtml(p.model)}</span>
            <span class="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 shrink-0">${escapeHtml(p.mainCategory)} / ${escapeHtml(p.subCategory)}</span>
          </div>
          <p class="text-xs text-slate-400 truncate">${escapeHtml(p.name)}</p>
        </div>
      </label>
    `;
  }).join("");
  updateCopyRepairSelectedCount();
}

async function executeCopyRepairToTargets() {
  if (!requireAdmin()) return;
  const targetIds = Array.from(state.copyRepairSelectedIds);
  if (!targetIds.length) return showToast("請至少勾選一個目標型號", "error");
  if (!state.copyRepairData) return;

  const btn = document.getElementById("confirmCopyRepairBtn");
  btn.disabled = true;
  btn.textContent = "同步複製中...";

  try {
    const updatedProducts = [];
    const batch = state.db && state.user ? writeBatch(state.db) : null;

    targetIds.forEach((id) => {
      const target = state.products.find((p) => p.id === id);
      if (!target) return;
      let updated;
      if (state.copyRepairType === "sop") {
        const nextSops = [
          ...(Array.isArray(target.sopGuides) ? target.sopGuides : []),
          {
            category: state.copyRepairData.category,
            title: state.copyRepairData.title,
            steps: state.copyRepairData.steps,
            notes: state.copyRepairData.notes,
            photos: [...state.copyRepairData.photos]
          }
        ];
        updated = { ...target, sopGuides: nextSops, updatedAt: Date.now() };
      } else {
        const nextCases = [
          ...(Array.isArray(target.repairCases) ? target.repairCases : []),
          {
            symptom: state.copyRepairData.symptom,
            causes: state.copyRepairData.causes,
            steps: state.copyRepairData.steps,
            solution: state.copyRepairData.solution,
            photos: [...state.copyRepairData.photos]
          }
        ];
        updated = { ...target, repairCases: nextCases, updatedAt: Date.now() };
      }
      updatedProducts.push(updated);
      if (batch) {
        batch.set(doc(state.db, "artifacts", appId, "public", "data", "products", updated.id), updated);
      }
    });

    if (batch) await batch.commit();

    const map = new Map(state.products.map((p) => [p.id, p]));
    updatedProducts.forEach((p) => map.set(p.id, p));
    state.products = Array.from(map.values()).sort((a, b) => {
      const ca = `${a.mainCategory || ""}\0${a.subCategory || ""}\0${a.model || ""}`.toLowerCase();
      const cb = `${b.mainCategory || ""}\0${b.subCategory || ""}\0${b.model || ""}`.toLowerCase();
      return ca.localeCompare(cb, "zh-Hant");
    });
    saveLocalFallback();

    const label = state.copyRepairType === "sop" ? "教學 SOP" : "維修問題";
    closeCopyRepairModal();
    showToast(`已成功將${label}複製到 ${updatedProducts.length} 個型號並同步！`, "success");
  } catch (err) {
    console.error(err);
    showToast("複製同步失敗，請稍後再試", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "確認複製並同步";
  }
}

function openLightboxWithCollection(photos, title, index) {
  if (!photos?.length) return;
  state.lightboxPhotos = photos; state.lightboxTitle = title; state.lightboxIndex = index;
  updateLightboxView();
  document.getElementById("photoLightboxModal").classList.remove("hidden");
  lucide.createIcons();
}
function openProductGalleryLightbox(pid, i) { const p = state.products.find((x) => x.id === pid); if (p) openLightboxWithCollection(p.photos, `${p.model} — 實體照片`, i); }
function openRepairGalleryLightbox(pid, rIdx, pIdx) { const p = state.products.find((x) => x.id === pid); const r = p?.repairCases?.[rIdx]; if (r) openLightboxWithCollection(r.photos, `${p.model}｜${r.symptom}`, pIdx); }
function openSopGalleryLightbox(pid, sIdx, pIdx) { const p = state.products.find((x) => x.id === pid); const s = p?.sopGuides?.[sIdx]; if (s) openLightboxWithCollection(s.photos, `${p.model}｜${s.title}`, pIdx); }
function closePhotoLightbox() { document.getElementById("photoLightboxModal").classList.add("hidden"); state.lightboxPhotos = []; }
function stepLightbox(d) { const n = state.lightboxPhotos.length; if (!n) return; state.lightboxIndex = (state.lightboxIndex + d + n) % n; updateLightboxView(); }
function selectLightboxIndex(i) { state.lightboxIndex = i; updateLightboxView(); }
function updateLightboxView() {
  const photos = state.lightboxPhotos;
  document.getElementById("lightboxImage").src = photos[state.lightboxIndex];
  document.getElementById("lightboxCaption").textContent = `${state.lightboxTitle}（${state.lightboxIndex + 1} / ${photos.length}）`;
  document.getElementById("lightboxThumbStrip").innerHTML = photos.map((src, i) => `<button type="button" onclick="selectLightboxIndex(${i})" class="w-14 h-10 rounded-lg overflow-hidden border ${i === state.lightboxIndex ? "border-sky-400" : "border-slate-700 opacity-60"}"><img src="${escapeAttr(src)}" class="w-full h-full object-cover" /></button>`).join("");
}

// 編輯器與 Cloudinary 上傳處理
function openProductEditorById(id) { if (!requireAdmin()) return; const p = state.products.find((x) => x.id === id); if (p) openProductEditor(p); }
function editCurrentDetailProduct() { if (!requireAdmin()) return; const p = state.products.find((x) => x.id === state.selectedProductId); if (p) openProductEditor(p); }
function deleteProductById(id) {
  if (!requireAdmin()) return;
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  openConfirmDialog("刪除產品", `確定刪除「${p.model}」？`, async () => {
    if (state.db && state.user) await deleteDoc(doc(state.db, "artifacts", appId, "public", "data", "products", id));
    state.products = state.products.filter((x) => x.id !== id);
    saveLocalFallback();
    if (state.selectedProductId === id) { state.selectedProductId = null; state.currentView = "catalog"; }
    renderAll(); lucide.createIcons(); showToast("已刪除", "success");
  });
}
function deleteCurrentDetailProduct() { if (state.selectedProductId) deleteProductById(state.selectedProductId); }

function openProductEditor(product) {
  if (!requireAdmin()) return;
  const isEdit = Boolean(product);
  document.getElementById("editorModalTitle").textContent = isEdit ? `編輯產品：${product.model}` : "新增產品";
  document.getElementById("editProductId").value = isEdit ? product.id : "";
  populateMainCategorySelect(isEdit ? product.mainCategory : null, isEdit ? product.subCategory : null);
  document.getElementById("editModel").value = isEdit ? (product.model || "") : "";
  document.getElementById("editName").value = isEdit ? (product.name || "") : "";
  document.getElementById("editIntro").value = isEdit ? (product.intro || "") : "";
  document.getElementById("editHighlights").value = isEdit ? (product.highlights || []).join("\n") : "";
  document.getElementById("editUsageGuide").value = isEdit ? (product.usageGuide || "") : "";
  document.getElementById("photoUrlInput").value = "";
  state.editorPhotos = isEdit ? [...(product.photos || [])] : [];
  state.editorRepairPhotos = {};
  state.editorSopPhotos = {};
  renderEditorPhotos();

  const qcC = document.getElementById("editorQuickCheckContainer"); qcC.innerHTML = "";
  (isEdit && product.quickChecks?.length ? product.quickChecks : [{ symptom: "", steps: "" }]).forEach((q) => addEditorQuickCheckItem(q.symptom, q.steps));

  const faqC = document.getElementById("editorFaqContainer"); faqC.innerHTML = "";
  (isEdit && product.faqs?.length ? product.faqs : [{ q: "", a: "" }]).forEach((f) => addEditorFaqItem(f.q, f.a));

  const repC = document.getElementById("editorRepairContainer"); repC.innerHTML = "";
  (isEdit && product.repairCases?.length ? product.repairCases : [{ symptom: "", causes: "", steps: "", solution: "", photos: [] }])
    .forEach((r) => addEditorRepairItem(r.symptom, r.causes, r.steps, r.solution, r.photos || []));

  const sopC = document.getElementById("editorSopContainer"); sopC.innerHTML = "";
  (isEdit && product.sopGuides?.length ? product.sopGuides : [{ category: "安裝教學", title: "", steps: "", notes: "", photos: [] }])
    .forEach((s) => addEditorSopItem(s.category, s.title, s.steps, s.notes, s.photos || []));

  setUploadBusy(0);
  updateDocSizeIndicator();
  document.getElementById("productEditorModal").classList.remove("hidden");
  lucide.createIcons();
}
function closeProductEditor() { document.getElementById("productEditorModal").classList.add("hidden"); state.editorPhotos = []; state.editorRepairPhotos = {}; state.editorSopPhotos = {}; setUploadBusy(0); }
function populateMainCategorySelect(prefMain, prefSub) {
  const mainSel = document.getElementById("editMainCategory");
  const opts = Object.keys(state.categories);
  if (prefMain && !opts.includes(prefMain)) opts.push(prefMain);
  mainSel.innerHTML = opts.map((m) => `<option value="${escapeAttr(m)}">${escapeHtml(m)}</option>`).join("");
  const chosen = prefMain && opts.includes(prefMain) ? prefMain : (opts[0] || "");
  mainSel.value = chosen;
  populateSubCategorySelect(chosen, prefSub);
}
function handleMainCategoryChange() { populateSubCategorySelect(document.getElementById("editMainCategory").value, null); }
function populateSubCategorySelect(mainCat, prefSub) {
  const subSel = document.getElementById("editSubCategory");
  const subs = [...(state.categories[mainCat] || [])];
  if (prefSub && !subs.includes(prefSub)) subs.push(prefSub);
  subSel.innerHTML = subs.map((s) => `<option value="${escapeAttr(s)}">${escapeHtml(s)}</option>`).join("");
  subSel.value = prefSub && subs.includes(prefSub) ? prefSub : (subs[0] || "");
}

async function handlePhotoFileSelect(event) {
  if (!requireAdmin()) { event.target.value = ""; return; }
  const files = Array.from(event.target.files || []).filter((f) => f.type.startsWith("image/"));
  event.target.value = "";
  if (!files.length) return;

  const remain = MAX_PHOTOS_PER_PRODUCT - state.editorPhotos.length;
  if (remain <= 0) return showToast(`最多 ${MAX_PHOTOS_PER_PRODUCT} 張照片`, "error");

  if (!isCloudinaryConfigured()) {
    return showToast("請先在程式碼的 CLOUDINARY_CONFIG 填入 cloudName", "error");
  }

  const targets = files.slice(0, remain);
  setUploadBusy(targets.length, "產品實機照");
  let okCount = 0;

  for (const file of targets) {
    try {
      const url = await uploadImageToCloudinary(file, { maxWidth: 1200, quality: 0.82 });
      state.editorPhotos.push(url);
      okCount++;
    } catch (err) {
      console.error(err);
      showToast(`「${file.name}」上傳失敗：${err.message}`, "error");
    } finally {
      setUploadBusy(-1, "產品實機照");
    }
  }

  renderEditorPhotos();
  updateDocSizeIndicator();
  lucide.createIcons();
  if (okCount > 0) showToast(`已自動轉傳 ${okCount} 張實機照至 Cloudinary（shihlei）`, "success");
}

function addPhotoFromUrl() {
  if (state.editorPhotos.length >= MAX_PHOTOS_PER_PRODUCT) return showToast(`最多 ${MAX_PHOTOS_PER_PRODUCT} 張`, "error");
  const input = document.getElementById("photoUrlInput");
  const url = input.value.trim();
  if (!/^https?:\/\//i.test(url)) return showToast("請輸入有效網址", "error");
  state.editorPhotos.push(url);
  input.value = "";
  renderEditorPhotos();
  updateDocSizeIndicator();
  lucide.createIcons();
}
function setMainEditorPhoto(i) { const [x] = state.editorPhotos.splice(i, 1); state.editorPhotos.unshift(x); renderEditorPhotos(); lucide.createIcons(); }
function removeEditorPhoto(i) { state.editorPhotos.splice(i, 1); renderEditorPhotos(); updateDocSizeIndicator(); lucide.createIcons(); }
function renderEditorPhotos() {
  const list = document.getElementById("editorPhotoList");
  if (!state.editorPhotos.length) { list.innerHTML = `<p class="col-span-full text-xs text-slate-500">尚未加入照片</p>`; return; }
  list.innerHTML = state.editorPhotos.map((src, i) => `
    <div class="bg-slate-900 border ${i === 0 ? "border-sky-500/60" : "border-slate-800"} rounded-xl p-2 space-y-2">
      <div class="relative aspect-video rounded-lg overflow-hidden bg-slate-950">
        <img src="${escapeAttr(src)}" class="w-full h-full object-cover" />
        ${i === 0 ? `<span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-sky-500 text-slate-950 text-[10px] font-extrabold">主圖</span>` : ""}
      </div>
      <div class="flex items-center justify-between">
        ${i > 0 ? `<button type="button" onclick="setMainEditorPhoto(${i})" class="text-[10px] text-sky-300">設為主圖</button>` : `<span class="text-[10px] text-sky-400">封面</span>`}
        <button type="button" onclick="removeEditorPhoto(${i})" class="text-rose-400"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
      </div>
    </div>`).join("");
}

function addEditorQuickCheckItem(symptom = "", steps = "") {
  const div = document.createElement("div");
  div.className = "editor-qc-row p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2";
  div.innerHTML = `<div class="flex gap-2"><input type="text" oninput="updateDocSizeIndicator()" value="${escapeAttr(symptom)}" placeholder="客戶反映狀況" class="qc-symptom flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white" /><button type="button" onclick="this.closest('.editor-qc-row').remove();updateDocSizeIndicator()" class="text-slate-400 hover:text-rose-400"><i data-lucide="x" class="w-4 h-4"></i></button></div><textarea rows="2" oninput="updateDocSizeIndicator()" placeholder="引導自檢步驟" class="qc-steps w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white">${escapeHtml(steps)}</textarea>`;
  document.getElementById("editorQuickCheckContainer").appendChild(div);
  lucide.createIcons();
}
function addEditorFaqItem(q = "", a = "") {
  const div = document.createElement("div");
  div.className = "editor-faq-row p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2";
  div.innerHTML = `<div class="flex gap-2"><input type="text" oninput="updateDocSizeIndicator()" value="${escapeAttr(q)}" placeholder="常見問題 Q" class="faq-q flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white" /><button type="button" onclick="this.closest('.editor-faq-row').remove();updateDocSizeIndicator()" class="text-slate-400 hover:text-rose-400"><i data-lucide="x" class="w-4 h-4"></i></button></div><textarea rows="2" oninput="updateDocSizeIndicator()" placeholder="回覆話術 A" class="faq-a w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white">${escapeHtml(a)}</textarea>`;
  document.getElementById("editorFaqContainer").appendChild(div);
  lucide.createIcons();
}

function addEditorRepairItem(symptom = "", causes = "", steps = "", solution = "", initialPhotos = []) {
  const rowKey = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  state.editorRepairPhotos[rowKey] = [...initialPhotos];
  const div = document.createElement("div");
  div.className = "editor-rep-row p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3";
  div.setAttribute("data-repair-key", rowKey);
  div.innerHTML = `
    <div class="flex gap-2">
      <input type="text" oninput="updateDocSizeIndicator()" value="${escapeAttr(symptom)}" placeholder="故障現象" class="rep-symptom flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white" />
      <button type="button" onclick="removeEditorRepairRow('${rowKey}')" class="text-slate-400 hover:text-rose-400"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
      <textarea rows="3" oninput="updateDocSizeIndicator()" placeholder="可能原因（支援換行）" class="rep-causes px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white">${escapeHtml(causes)}</textarea>
      <textarea rows="3" oninput="updateDocSizeIndicator()" placeholder="現場排查步驟（支援換行）" class="rep-steps px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white">${escapeHtml(steps)}</textarea>
      <textarea rows="3" oninput="updateDocSizeIndicator()" placeholder="維修處理與零件建議（支援換行）" class="rep-solution px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white">${escapeHtml(solution)}</textarea>
    </div>
    <div class="pt-2 border-t border-slate-800 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs text-emerald-300 font-semibold">維修實拍圖（最多 ${MAX_PHOTOS_PER_REPAIR} 張・自動轉傳 Cloudinary）</span>
        <label class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold cursor-pointer">
          <i data-lucide="cloud-upload" class="w-3.5 h-3.5"></i> 上傳照片
          <input type="file" accept="image/*" multiple onchange="handleRepairPhotoFileSelect(event,'${rowKey}')" class="hidden" />
        </label>
      </div>
      <div id="rep-photo-grid-${rowKey}" class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2"></div>
    </div>`;
  document.getElementById("editorRepairContainer").appendChild(div);
  renderEditorRepairPhotos(rowKey);
  lucide.createIcons();
}

function removeEditorRepairRow(rowKey) {
  delete state.editorRepairPhotos[rowKey];
  document.querySelector(`.editor-rep-row[data-repair-key="${rowKey}"]`)?.remove();
  updateDocSizeIndicator();
}

async function handleRepairPhotoFileSelect(event, rowKey) {
  if (!requireAdmin()) { event.target.value = ""; return; }
  const files = Array.from(event.target.files || []).filter((f) => f.type.startsWith("image/"));
  event.target.value = "";
  if (!files.length) return;
  const cur = state.editorRepairPhotos[rowKey] || [];
  const remain = MAX_PHOTOS_PER_REPAIR - cur.length;
  if (remain <= 0) return showToast(`單筆維修案例最多 ${MAX_PHOTOS_PER_REPAIR} 張`, "error");
  if (!isCloudinaryConfigured()) return showToast("請先在 CLOUDINARY_CONFIG 填入 cloudName", "error");

  const targets = files.slice(0, remain);
  setUploadBusy(targets.length, "維修實拍圖");
  let okCount = 0;

  for (const file of targets) {
    try {
      const url = await uploadImageToCloudinary(file, { maxWidth: 1000, quality: 0.78 });
      state.editorRepairPhotos[rowKey].push(url);
      okCount++;
    } catch (err) {
      showToast(`「${file.name}」上傳失敗：${err.message}`, "error");
    } finally {
      setUploadBusy(-1, "維修實拍圖");
    }
  }
  renderEditorRepairPhotos(rowKey);
  updateDocSizeIndicator();
  lucide.createIcons();
  if (okCount > 0) showToast(`已自動轉傳 ${okCount} 張維修圖至 Cloudinary`, "success");
}

function removeEditorRepairPhoto(rowKey, i) {
  state.editorRepairPhotos[rowKey]?.splice(i, 1);
  renderEditorRepairPhotos(rowKey);
  updateDocSizeIndicator();
  lucide.createIcons();
}

function renderEditorRepairPhotos(rowKey) {
  const grid = document.getElementById(`rep-photo-grid-${rowKey}`);
  if (!grid) return;
  const photos = state.editorRepairPhotos[rowKey] || [];
  grid.innerHTML = photos.length
    ? photos.map((src, i) => `<div class="relative aspect-video rounded-lg overflow-hidden border border-slate-700"><img src="${escapeAttr(src)}" class="w-full h-full object-cover" /><button type="button" onclick="removeEditorRepairPhoto('${rowKey}',${i})" class="absolute top-1 right-1 p-1 rounded bg-rose-600 text-white"><i data-lucide="trash-2" class="w-3 h-3"></i></button></div>`).join("")
    : `<p class="col-span-full text-[11px] text-slate-500">尚未加入照片</p>`;
}

function addEditorSopItem(category = "安裝教學", title = "", steps = "", notes = "", initialPhotos = []) {
  const rowKey = `sop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  state.editorSopPhotos[rowKey] = [...initialPhotos];
  const div = document.createElement("div");
  div.className = "editor-sop-row p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3";
  div.setAttribute("data-sop-key", rowKey);
  const cats = ["安裝教學", "操作 SOP", "保養清洗", "其他"];
  div.innerHTML = `
    <div class="flex flex-wrap gap-2">
      <select onchange="updateDocSizeIndicator()" class="sop-category px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-amber-300 font-semibold">
        ${cats.map((c) => `<option value="${c}" ${c === category ? "selected" : ""}>${c}</option>`).join("")}
      </select>
      <input type="text" oninput="updateDocSizeIndicator()" value="${escapeAttr(title)}" placeholder="教學／SOP 標題（例如：RO-80 進排水管安裝）" class="sop-title flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white" />
      <button type="button" onclick="removeEditorSopRow('${rowKey}')" class="text-slate-400 hover:text-rose-400"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
      <textarea rows="3" oninput="updateDocSizeIndicator()" placeholder="步驟說明（支援換行）" class="sop-steps md:col-span-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white">${escapeHtml(steps)}</textarea>
      <textarea rows="3" oninput="updateDocSizeIndicator()" placeholder="注意事項（支援換行）" class="sop-notes px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white">${escapeHtml(notes)}</textarea>
    </div>
    <div class="pt-2 border-t border-slate-800 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs text-amber-300 font-semibold">教學圖／SOP 示意圖（最多 ${MAX_PHOTOS_PER_SOP} 張・自動轉傳 Cloudinary）</span>
        <label class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-pointer">
          <i data-lucide="cloud-upload" class="w-3.5 h-3.5"></i> 上傳教學圖
          <input type="file" accept="image/*" multiple onchange="handleSopPhotoFileSelect(event,'${rowKey}')" class="hidden" />
        </label>
      </div>
      <div id="sop-photo-grid-${rowKey}" class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2"></div>
    </div>`;
  document.getElementById("editorSopContainer").appendChild(div);
  renderEditorSopPhotos(rowKey);
  lucide.createIcons();
}

function removeEditorSopRow(rowKey) {
  delete state.editorSopPhotos[rowKey];
  document.querySelector(`.editor-sop-row[data-sop-key="${rowKey}"]`)?.remove();
  updateDocSizeIndicator();
}

async function handleSopPhotoFileSelect(event, rowKey) {
  if (!requireAdmin()) { event.target.value = ""; return; }
  const files = Array.from(event.target.files || []).filter((f) => f.type.startsWith("image/"));
  event.target.value = "";
  if (!files.length) return;
  const cur = state.editorSopPhotos[rowKey] || [];
  const remain = MAX_PHOTOS_PER_SOP - cur.length;
  if (remain <= 0) return showToast(`單筆教學 SOP 最多 ${MAX_PHOTOS_PER_SOP} 張`, "error");
  if (!isCloudinaryConfigured()) return showToast("請先在 CLOUDINARY_CONFIG 填入 cloudName", "error");

  const targets = files.slice(0, remain);
  setUploadBusy(targets.length, "教學 SOP 圖片");
  let okCount = 0;

  for (const file of targets) {
    try {
      const url = await uploadImageToCloudinary(file, { maxWidth: 1200, quality: 0.82 });
      state.editorSopPhotos[rowKey].push(url);
      okCount++;
    } catch (err) {
      showToast(`「${file.name}」上傳失敗：${err.message}`, "error");
    } finally {
      setUploadBusy(-1, "教學 SOP 圖片");
    }
  }
  renderEditorSopPhotos(rowKey);
  updateDocSizeIndicator();
  lucide.createIcons();
  if (okCount > 0) showToast(`已自動轉傳 ${okCount} 張教學圖至 Cloudinary`, "success");
}

function removeEditorSopPhoto(rowKey, i) {
  state.editorSopPhotos[rowKey]?.splice(i, 1);
  renderEditorSopPhotos(rowKey);
  updateDocSizeIndicator();
  lucide.createIcons();
}

function renderEditorSopPhotos(rowKey) {
  const grid = document.getElementById(`sop-photo-grid-${rowKey}`);
  if (!grid) return;
  const photos = state.editorSopPhotos[rowKey] || [];
  grid.innerHTML = photos.length
    ? photos.map((src, i) => `<div class="relative aspect-video rounded-lg overflow-hidden border border-slate-700"><img src="${escapeAttr(src)}" class="w-full h-full object-cover" /><button type="button" onclick="removeEditorSopPhoto('${rowKey}',${i})" class="absolute top-1 right-1 p-1 rounded bg-rose-600 text-white"><i data-lucide="trash-2" class="w-3 h-3"></i></button></div>`).join("")
    : `<p class="col-span-full text-[11px] text-slate-500">尚未加入教學圖</p>`;
}

function collectEditorPayload() {
  const existingId = document.getElementById("editProductId").value.trim();
  return {
    id: existingId || `seilei-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mainCategory: document.getElementById("editMainCategory").value,
    subCategory: document.getElementById("editSubCategory").value,
    model: document.getElementById("editModel").value.trim(),
    name: document.getElementById("editName").value.trim(),
    photos: [...state.editorPhotos],
    intro: document.getElementById("editIntro").value.trim(),
    highlights: document.getElementById("editHighlights").value.split("\n").map((s) => s.trim()).filter(Boolean),
    quickChecks: Array.from(document.querySelectorAll(".editor-qc-row")).map((r) => ({ symptom: r.querySelector(".qc-symptom").value.trim(), steps: r.querySelector(".qc-steps").value.trim() })).filter((x) => x.symptom || x.steps),
    faqs: Array.from(document.querySelectorAll(".editor-faq-row")).map((r) => ({ q: r.querySelector(".faq-q").value.trim(), a: r.querySelector(".faq-a").value.trim() })).filter((x) => x.q || x.a),
    usageGuide: document.getElementById("editUsageGuide").value.trim(),
    repairCases: Array.from(document.querySelectorAll(".editor-rep-row")).map((r) => {
      const key = r.getAttribute("data-repair-key");
      return {
        symptom: r.querySelector(".rep-symptom").value.trim(),
        causes: r.querySelector(".rep-causes").value.trim(),
        steps: r.querySelector(".rep-steps").value.trim(),
        solution: r.querySelector(".rep-solution").value.trim(),
        photos: [...(state.editorRepairPhotos[key] || [])]
      };
    }).filter((x) => x.symptom || x.causes || x.steps || x.solution || x.photos.length),
    sopGuides: Array.from(document.querySelectorAll(".editor-sop-row")).map((r) => {
      const key = r.getAttribute("data-sop-key");
      return {
        category: r.querySelector(".sop-category").value,
        title: r.querySelector(".sop-title").value.trim(),
        steps: r.querySelector(".sop-steps").value.trim(),
        notes: r.querySelector(".sop-notes").value.trim(),
        photos: [...(state.editorSopPhotos[key] || [])]
      };
    }).filter((x) => x.title || x.steps || x.notes || x.photos.length),
    updatedAt: Date.now()
  };
}

function updateDocSizeIndicator() {
  const bytes = new Blob([JSON.stringify(collectEditorPayload())]).size;
  const kb = Math.round(bytes / 1024);
  const pct = Math.min(100, Math.round((bytes / MAX_DOC_BYTES) * 100));
  document.getElementById("docSizeLabel").textContent = `${kb} KB / 950 KB (${pct}%)`;
  document.getElementById("docSizeBar").style.width = `${pct}%`;
}

async function saveProductForm(e) {
  e.preventDefault();
  if (!requireAdmin()) return;
  if (state.uploadingCount > 0) return showToast("請先等待 Cloudinary 圖片上傳完成", "info");
  const data = collectEditorPayload();
  if (new Blob([JSON.stringify(data)]).size > MAX_DOC_BYTES) return showToast("容量超過 950 KB 上限", "error");

  if (state.db && state.user) await setDoc(doc(state.db, "artifacts", appId, "public", "data", "products", data.id), data);
  const exists = state.products.some((p) => p.id === data.id);
  state.products = exists ? state.products.map((p) => (p.id === data.id ? data : p)) : [data, ...state.products];
  saveLocalFallback();
  state.selectedProductId = data.id;
  closeProductEditor();
  renderAll(); lucide.createIcons();
  showToast("已儲存並同步至雲端", "success");
}

// 備份與工具
function backupSourceCode() {
  if (!requireAdmin()) return;
  const cloned = document.documentElement.cloneNode(true);
  cloned.querySelector("#pwaManifestLink")?.removeAttribute("href");
  cloned.querySelector("#toastContainer").innerHTML = "";
  cloned.querySelector("#adminToolbar")?.classList.add("hidden");
  ["adminLoginModal","changePasswordModal","categoryManagerModal","renameMainCategoryModal","productEditorModal","photoLightboxModal","confirmDialogModal","copyRepairModal"].forEach((id) => cloned.querySelector(`#${id}`)?.classList.add("hidden"));
  const blob = new Blob(["<!DOCTYPE html>\n" + cloned.outerHTML], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: `shihlei-kb-source-${new Date().toISOString().slice(0, 10)}.html` });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  showToast("已下載完整 HTML 程式碼備份", "success");
}

async function syncMissingSeileiProducts() {
  if (!requireAdmin()) return;
  const defaults = createSeileiInitialProducts();
  const existing = new Set(state.products.map((p) => (p.model || "").toUpperCase()));
  const missing = defaults.filter((d) => !existing.has(d.model.toUpperCase()));
  if (!missing.length) return showToast("已包含所有預設型號", "info");
  if (state.db && state.user) {
    const batch = writeBatch(state.db);
    missing.forEach((m) => batch.set(doc(state.db, "artifacts", appId, "public", "data", "products", m.id), m));
    await batch.commit();
  }
  state.products = [...missing, ...state.products];
  saveLocalFallback(); renderAll(); lucide.createIcons();
  showToast(`已補齊 ${missing.length} 筆型號`, "success");
}

function exportJsonBackup() {
  if (!requireAdmin()) return;
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), categories: state.categories, products: state.products }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: `shihlei-kb-data-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

function importJsonBackup(event) {
  if (!requireAdmin()) { event.target.value = ""; return; }
  const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      const items = (parsed.products || []).map(normalizeProduct);
      if (parsed.categories) { state.categories = parsed.categories; await persistConfigToCloud(); }
      if (state.db && state.user && items.length) {
        const batch = writeBatch(state.db);
        items.forEach((it) => batch.set(doc(state.db, "artifacts", appId, "public", "data", "products", it.id), it));
        await batch.commit();
      }
      const map = new Map(state.products.map((p) => [p.id, p]));
      items.forEach((it) => map.set(it.id, it));
      state.products = Array.from(map.values());
      saveLocalFallback(); syncDynamicCategoryViews(); renderAll(); lucide.createIcons();
      showToast(`已匯入 ${items.length} 項產品`, "success");
    } catch { showToast("JSON 格式不正確", "error"); }
  };
  reader.readAsText(file);
}

function openConfirmDialog(title, msg, onConfirm) { state.confirmCallback = onConfirm; document.getElementById("confirmDialogTitle").textContent = title; document.getElementById("confirmDialogMessage").textContent = msg; document.getElementById("confirmDialogModal").classList.remove("hidden"); }
function closeConfirmDialog() { state.confirmCallback = null; document.getElementById("confirmDialogModal").classList.add("hidden"); }
document.getElementById("confirmDialogOkBtn").addEventListener("click", async () => { const cb = state.confirmCallback; closeConfirmDialog(); if (cb) await cb(); });

async function copyReplyFromBtn(btn) {
  const text = btn.getAttribute("data-copy-text") || "";
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else {
      const ta = Object.assign(document.createElement("textarea"), { value: text, style: "position:fixed;opacity:0" });
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    showToast("已複製回覆話術", "success");
  } catch { showToast("複製失敗", "error"); }
}

document.addEventListener("keydown", (e) => {
  if (document.getElementById("photoLightboxModal").classList.contains("hidden")) return;
  if (e.key === "Escape") closePhotoLightbox();
  if (e.key === "ArrowLeft") stepLightbox(-1);
  if (e.key === "ArrowRight") stepLightbox(1);
});

Object.assign(window, {
  selectRole, goHome, backToCatalog, retryCloudConnection, handleAdminClick, closeAdminLoginModal, submitAdminLogin,
  openChangePasswordModal, closeChangePasswordModal, submitChangePassword, openCategoryManagerModal, closeCategoryManagerModal,
  handleAddMainCategory, openRenameMainCategoryModal, closeRenameMainCategoryModal, submitRenameMainCategory,
  confirmDeleteMainCategory, handleAddSubCategory, confirmDeleteSubCategory, confirmResetDefaultCategories,
  selectMainCategory, selectSubCategory, handleSearchInput, clearSearch, resetFilters, openProductDetail,
  openProductGalleryLightbox, openRepairGalleryLightbox, closePhotoLightbox, stepLightbox, selectLightboxIndex,
  openProductEditorById, deleteProductById, editCurrentDetailProduct, deleteCurrentDetailProduct, openProductEditor,
  closeProductEditor, handleMainCategoryChange, handlePhotoFileSelect, addPhotoFromUrl, setMainEditorPhoto, removeEditorPhoto,
  addEditorQuickCheckItem, addEditorFaqItem, addEditorRepairItem, removeEditorRepairRow, handleRepairPhotoFileSelect,
  removeEditorRepairPhoto, updateDocSizeIndicator, saveProductForm, backupSourceCode, syncMissingSeileiProducts,
  exportJsonBackup, importJsonBackup, closeConfirmDialog, copyReplyFromBtn,
  openCopyRepairModal, closeCopyRepairModal, toggleCopyRepairTarget, selectSameSubCategoryTargets,
  clearCopyRepairTargets, renderCopyRepairTargetList, executeCopyRepairToTargets,
  openSopGalleryLightbox, openCopySopModal, addEditorSopItem, removeEditorSopRow,
  handleSopPhotoFileSelect, removeEditorSopPhoto,
  openSopHubView, selectSopCategory, handleSopSearchInput, resetSopFilters
});

window.addEventListener("DOMContentLoaded", () => { lucide.createIcons(); initCloudSystem(); });
  
