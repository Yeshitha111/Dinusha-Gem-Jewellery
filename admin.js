const URL = window.DINUSHA_SUPABASE_URL || "";
const KEY = window.DINUSHA_SUPABASE_ANON_KEY || "";
const setupNotice = document.getElementById("setupNotice");
const loginPanel = document.getElementById("loginPanel");
const dashboard = document.getElementById("dashboard");
let db = null;
let selectedPhoto = null;
let existingImage = "";

if (!URL || !KEY || !window.supabase) {
  setupNotice.hidden = false;
  document.getElementById("loginForm").querySelector("button").disabled = true;
} else {
  db = window.supabase.createClient(URL, KEY);
  db.auth.getSession().then(({data}) => showSession(data.session));
}
function showSession(session) {
  loginPanel.hidden = !!session;
  dashboard.hidden = !session;
  if (session) {
    document.getElementById("adminEmail").textContent = session.user.email || "Signed in";
    loadAdminProducts();
    loadStoreSettings();
  }
}
document.getElementById("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!db) return;
  const msg = document.getElementById("loginMessage");
  msg.textContent = "Signing in…";
  const {data,error} = await db.auth.signInWithPassword({
    email:document.getElementById("email").value.trim(),
    password:document.getElementById("password").value
  });
  msg.textContent = error ? error.message : "";
  if (!error) showSession(data.session);
});
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await db.auth.signOut(); showSession(null);
});
document.getElementById("photo").addEventListener("change", e => {
  selectedPhoto = e.target.files[0] || null;
  const preview = document.getElementById("preview");
  if (selectedPhoto) { preview.src = URL.createObjectURL(selectedPhoto); preview.hidden = false; }
});
async function loadAdminProducts() {
  const box = document.getElementById("adminProducts");
  box.innerHTML = "<p>Loading products…</p>";
  const {data,error} = await db.from("products").select("*").order("created_at",{ascending:false});
  if (error) { box.textContent = error.message; return; }
  if (!data.length) { box.innerHTML = "<p>No products yet. Add your first product above.</p>"; return; }
  box.innerHTML = data.map(p => `<article class="admin-row">
    ${p.image_url ? `<img src="${p.image_url}" alt="">` : `<div class="admin-placeholder">DG</div>`}
    <div><h3>${escapeHtml(p.name_en)}</h3><p>${escapeHtml(p.category)} · ${p.price ? "LKR "+Number(p.price).toLocaleString("en-LK") : "Price on request"}</p></div>
    <div class="row-actions"><button data-edit="${p.id}">Edit</button><button data-delete="${p.id}">Delete</button></div>
  </article>`).join("");
  box.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => editProduct(data.find(p => p.id === b.dataset.edit))));
  box.querySelectorAll("[data-delete]").forEach(b => b.addEventListener("click", () => deleteProduct(b.dataset.delete)));
}
function escapeHtml(v="") { return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function editProduct(p) {
  document.getElementById("productId").value=p.id;
  document.getElementById("nameEn").value=p.name_en;
  document.getElementById("nameSi").value=p.name_si;
  document.getElementById("category").value=p.category;
  document.getElementById("price").value=p.price ?? "";
  document.getElementById("descEn").value=p.description_en || "";
  document.getElementById("descSi").value=p.description_si || "";
  existingImage=p.image_url || ""; selectedPhoto=null;
  document.getElementById("photo").value="";
  const preview=document.getElementById("preview");
  preview.src=existingImage; preview.hidden=!existingImage;
  document.getElementById("formTitle").textContent="Edit product";
  document.getElementById("saveBtn").textContent="Update product";
  document.getElementById("cancelEdit").hidden=false;
  window.scrollTo({top:document.getElementById("productForm").offsetTop+100,behavior:"smooth"});
}
function resetForm() {
  document.getElementById("productForm").reset();
  document.getElementById("productId").value="";
  document.getElementById("preview").hidden=true;
  document.getElementById("formTitle").textContent="Add a product";
  document.getElementById("saveBtn").textContent="Save product";
  document.getElementById("cancelEdit").hidden=true;
  selectedPhoto=null; existingImage="";
}
document.getElementById("cancelEdit").addEventListener("click",resetForm);
async function deleteProduct(id) {
  if (!confirm("Delete this product from the website?")) return;
  const {error}=await db.from("products").delete().eq("id",id);
  if (error) alert(error.message); else loadAdminProducts();
}

async function loadStoreSettings() {
  const msg=document.getElementById("settingsMessage");
  const {data,error}=await db.from("store_settings").select("whatsapp_number").eq("id",1).maybeSingle();
  if (error) { msg.textContent="Could not load settings: "+error.message; return; }
  document.getElementById("whatsappNumber").value=data?.whatsapp_number || "94779324482";
}
document.getElementById("settingsForm").addEventListener("submit", async e => {
  e.preventDefault();
  const input=document.getElementById("whatsappNumber");
  const msg=document.getElementById("settingsMessage");
  const btn=document.getElementById("saveSettingsBtn");
  const number=input.value.replace(/\D/g,"");
  if (!/^[0-9]{10,15}$/.test(number)) { msg.textContent="Enter a valid international number using digits only."; return; }
  btn.disabled=true; msg.textContent="Saving…";
  const {error}=await db.from("store_settings").upsert({id:1,whatsapp_number:number,updated_at:new Date().toISOString()});
  msg.textContent=error ? error.message : "WhatsApp number updated successfully.";
  btn.disabled=false;
});

document.getElementById("productForm").addEventListener("submit", async e => {
  e.preventDefault();
  const msg=document.getElementById("saveMessage");
  const btn=document.getElementById("saveBtn");
  btn.disabled=true; msg.textContent="Saving…";
  try {
    let imageUrl=existingImage;
    if (selectedPhoto) {
      if (selectedPhoto.size > 5*1024*1024) throw new Error("Please choose an image smaller than 5 MB.");
      if (!["image/jpeg","image/png","image/webp"].includes(selectedPhoto.type)) throw new Error("Use a JPG, PNG or WebP image.");
      const ext=selectedPhoto.name.split(".").pop().toLowerCase();
      const path=`${crypto.randomUUID()}.${ext}`;
      const {error:uploadError}=await db.storage.from("product-images").upload(path,selectedPhoto,{upsert:false,contentType:selectedPhoto.type});
      if (uploadError) throw uploadError;
      imageUrl=db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    }
    const id=document.getElementById("productId").value;
    const record={
      name_en:document.getElementById("nameEn").value.trim(),
      name_si:document.getElementById("nameSi").value.trim(),
      category:document.getElementById("category").value,
      price:document.getElementById("price").value ? Number(document.getElementById("price").value) : null,
      description_en:document.getElementById("descEn").value.trim(),
      description_si:document.getElementById("descSi").value.trim(),
      image_url:imageUrl
    };
    const result=id ? await db.from("products").update(record).eq("id",id) : await db.from("products").insert(record);
    if (result.error) throw result.error;
    msg.textContent="Saved successfully.";
    resetForm(); loadAdminProducts();
  } catch(err) { msg.textContent=err.message || "Could not save product."; }
  finally { btn.disabled=false; }
});
