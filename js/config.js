/**
 * 世磊實業 產品知識庫 - 設定檔
 * 集中管理所有常數與外部服務設定，方便日後維護與調整。
 */

// ---------------------------------------------------------------------------
// Cloudinary（Unsigned 自動轉傳）
// ---------------------------------------------------------------------------
export const CLOUDINARY_CONFIG = {
  cloudName: "wfjmatip",
  uploadPreset: "shihlei",
  folder: "shihlei"
};

// ---------------------------------------------------------------------------
// Firebase
// ---------------------------------------------------------------------------
export const EXTERNAL_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBiAupWNQEcyQ-Bk6hDnAfAvrKvgA3dIuI",
  authDomain: "shihlei.firebaseapp.com",
  projectId: "shihlei",
  storageBucket: "shihlei.firebasestorage.app",
  messagingSenderId: "45199811806",
  appId: "1:45199811806:web:c38c846131d512116cce4f",
  measurementId: "G-F52QSD139G"
};

export const APP_ID = typeof __app_id !== "undefined" ? __app_id : "shihlei-kb";

// ---------------------------------------------------------------------------
// 預設分類
// ---------------------------------------------------------------------------
export const DEFAULT_CATEGORIES = {
  "廚房家電": ["瓦斯爐", "抽油煙機", "烤箱", "洗碗機", "電器櫃", "蒸烤爐", "微波爐", "IH爐", "電陶爐"],
  "淨水器": ["一般淨水器", "RO機"],
  "全屋淨水": ["全屋過濾", "軟水機", "中央淨水", "前置過濾"]
};

// ---------------------------------------------------------------------------
// 角色顯示設定
// ---------------------------------------------------------------------------
export const ROLE_META = {
  sales: {
    label: "業務人員",
    desc: "聚焦產品實體照片、產品簡介與核心銷售重點，協助精準推薦合適機型。",
    badgeClass: "bg-sky-500/15 text-sky-300 border border-sky-500/30"
  },
  assistant: {
    label: "助理人員",
    desc: "提供簡易線上故障排除（引導客戶自檢）與常見問題（FAQ），支援一鍵複製回覆話術。",
    badgeClass: "bg-violet-500/15 text-violet-300 border border-violet-500/30"
  },
  tech: {
    label: "技術人員",
    desc: "提供使用與安裝技術說明、常見維修狀況（現象 → 可能原因 → 排查步驟 → 維修處理與零件建議＋實拍圖）。",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
  }
};

// ---------------------------------------------------------------------------
// 其他常數
// ---------------------------------------------------------------------------
export const DEFAULT_ADMIN_PASSWORD = "1234";
export const MAX_PHOTOS_PER_PRODUCT = 5;
export const MAX_PHOTOS_PER_REPAIR = 6;
export const MAX_PHOTOS_PER_SOP = 6;
export const MAX_DOC_BYTES = 950 * 1024;
export const LOCAL_PRODUCTS_KEY = "shihlei_kb_products_v2";
export const LOCAL_CONFIG_KEY = "shihlei_kb_config_v2";
