// Public storefront configuration.
// WhatsApp number is in international format: Sri Lanka 94 + number, without +.
let WHATSAPP_NUMBER = "94779324482"; // Fallback until the admin saves a number in Settings.

// Add Supabase project URL and anon/public key in supabase-config.js.
// The anon key is safe to expose in a browser ONLY when Row Level Security is enabled.
const SUPABASE_URL = window.DINUSHA_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = window.DINUSHA_SUPABASE_ANON_KEY || "";

let products = [
  {id:"DG001",category:"gems",name:{en:"Natural Gemstone",si:"ස්වභාවික මැණික"},desc:{en:"A unique natural gem. Ask us for details.",si:"සුවිශේෂී ස්වභාවික මැණිකක්. විස්තර සඳහා විමසන්න."},price:{en:"Price on request",si:"මිල විමසන්න"},image:""},
  {id:"DG002",category:"gold",name:{en:"Gold Jewellery",si:"රන් ආභරණ"},desc:{en:"A timeless piece selected with care.",si:"සැලකිල්ලෙන් තෝරාගත් සදාකාලික නිර්මාණයක්."},price:{en:"Price on request",si:"මිල විමසන්න"},image:""},
  {id:"DG003",category:"silver",name:{en:"Silver Jewellery",si:"රිදී ආභරණ"},desc:{en:"Elegant details for everyday moments.",si:"දිනපතා මොහොතකට අලංකාර විස්තර."},price:{en:"Price on request",si:"මිල විමසන්න"},image:""},
  {id:"DG004",category:"gem-jewellery",name:{en:"Gemstone Jewellery",si:"මැණික් ආභරණ"},desc:{en:"Beautiful jewellery featuring gemstones.",si:"මැණික්වලින් අලංකාර කළ ස්වර්ණාභරණ."},price:{en:"Price on request",si:"මිල විමසන්න"},image:""}
];
let language = "en";
let activeFilter = "all";

function waLink(product) {
  const message = `Hello Dinusha Gem & Jewellery, I would like to know more about ${product.name[language]} (${product.id}).`;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
function normalizeProduct(row) {
  return {
    id: row.id,
    category: row.category,
    name: {en: row.name_en, si: row.name_si},
    desc: {en: row.description_en || "", si: row.description_si || ""},
    price: {en: row.price ? `LKR ${Number(row.price).toLocaleString("en-LK")}` : "Price on request",
            si: row.price ? `රු. ${Number(row.price).toLocaleString("si-LK")}` : "මිල විමසන්න"},
    image: row.image_url || ""
  };
}
async function loadProducts() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !window.supabase) return;
  try {
    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const {data: setting} = await client.from("store_settings").select("whatsapp_number").eq("id", 1).maybeSingle();
    if (setting && setting.whatsapp_number) {
      WHATSAPP_NUMBER = setting.whatsapp_number.replace(/\\D/g, "");
      document.getElementById("contactWhatsapp").href =
        `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello Dinusha Gem & Jewellery, I would like to make an enquiry.")}`;
    }
    const {data, error} = await client.from("products").select("*").order("created_at", {ascending:false});
    if (!error && data) products = data.map(normalizeProduct);
  } catch (e) { console.warn("Could not load live catalogue; showing starter products.", e); }
  renderProducts();
}
function renderProducts() {
  const grid = document.getElementById("productGrid");
  const filtered = products.filter(p => activeFilter === "all" || p.category === activeFilter);
  grid.innerHTML = filtered.map(p => `
    <article class="product-card">
      <div class="product-image">${p.image ? `<img src="${p.image}" alt="${p.name[language]}">` : `<span class="image-placeholder">✧</span>`}</div>
      <div class="product-info">
        <span class="product-category">${p.category.replace("-", " ")}</span>
        <h3>${p.name[language]}</h3>
        <p>${p.desc[language]}</p>
        <div class="product-bottom"><span class="product-price">${p.price[language]}</span><a class="inquire" href="${waLink(p)}" target="_blank" rel="noopener">${language === "en" ? "ENQUIRE ↗" : "විමසන්න ↗"}</a></div>
      </div>
    </article>`).join("");
}
function setLanguage(next) {
  language = next;
  document.documentElement.lang = next;
  document.querySelectorAll("[data-en]").forEach(el => {
    const value = el.dataset[next];
    if (value !== undefined) el.innerHTML = value;
  });
  document.getElementById("langToggle").textContent = next === "en" ? "සිංහල" : "English";
  renderProducts();
}
document.getElementById("langToggle").addEventListener("click", () => setLanguage(language === "en" ? "si" : "en"));
document.getElementById("filters").addEventListener("click", e => {
  const btn = e.target.closest("[data-filter]");
  if (!btn) return;
  activeFilter = btn.dataset.filter;
  document.querySelectorAll(".filter").forEach(b => b.classList.toggle("active", b === btn));
  renderProducts();
});
document.getElementById("contactWhatsapp").href =
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello Dinusha Gem & Jewellery, I would like to make an enquiry.")}`;
document.getElementById("menuToggle").addEventListener("click", () => document.querySelector(".desktop-nav").classList.toggle("open"));
document.getElementById("year").textContent = new Date().getFullYear();
renderProducts();
loadProducts();
