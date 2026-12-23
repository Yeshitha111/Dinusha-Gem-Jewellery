(() => {
  'use strict';
  const SUPABASE_URL = window.DINUSHA_SUPABASE_URL || '';
  const KEY = window.DINUSHA_SUPABASE_ANON_KEY || '';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const slugify = value => String(value).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 55);
  const safeUrl = value => { try { const url = new window.URL(value, window.location.href); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; } };
  const setupNotice = $('#setupNotice');
  const loginPanel = $('#loginPanel');
  const dashboard = $('#dashboard');
  let db = null;
  let currentProducts = [];
  let currentCategories = [];
  let currentReviews = [];
  let currentMedia = {};
  let currentSettings = {};
  let selectedProductPhoto = null;
  let existingProductPhoto = '';
  let selectedCategoryPhoto = null;
  let toastTimer;

  function toast(message) {
    const box = $('#adminToast'); box.textContent = message; box.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove('show'), 3400);
  }
  function setMessage(id, message) { const node = $(id); if (node) node.textContent = message; }
  function slugLabel(value) { return String(value || '').replace(/[-_]/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()); }
  function statusLabel(status) { return ({ available:'Available', sold_out:'Sold Out', reserved:'Reserved', hidden:'Hidden' })[status] || 'Available'; }

  if (!SUPABASE_URL || !KEY || !window.supabase) {
    setupNotice.hidden = false;
    $('#loginButton').disabled = true;
  } else {
    db = window.supabase.createClient(SUPABASE_URL, KEY);
    db.auth.getSession().then(({ data, error }) => {
      if (error) setMessage('#loginMessage', error.message);
      showSession(data?.session || null);
    }).catch(error => setMessage('#loginMessage', error.message));
    db.auth.onAuthStateChange((_event, session) => showSession(session));
  }

  function showSession(session) {
    const signedIn = Boolean(session);
    loginPanel.hidden = signedIn;
    dashboard.hidden = !signedIn;
    if (signedIn) {
      $('#adminEmail').textContent = session.user.email || 'Owner account';
      loadDashboard();
    }
  }

  $('#loginForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!db) return;
    $('#loginButton').disabled = true; setMessage('#loginMessage', 'Signing in…');
    const { data, error } = await db.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
    $('#loginButton').disabled = false;
    if (error) { setMessage('#loginMessage', error.message); return; }
    setMessage('#loginMessage', 'Welcome back.'); showSession(data.session);
  });
  $('#logoutBtn').addEventListener('click', async () => {
    if (!db) return;
    const { error } = await db.auth.signOut();
    if (error) toast(error.message); else { showSession(null); toast('You have signed out.'); }
  });

  async function uploadImage(file, folder) {
    if (!file) return '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
    if (file.size > 5 * 1024 * 1024) throw new Error('Image must be 5 MB or smaller.');
    const extension = file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${folder}/${crypto.randomUUID()}.${extension}`;
    const { error } = await db.storage.from('product-images').upload(path, file, { upsert: false, contentType: file.type });
    if (error) throw error;
    return db.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  }

  async function loadDashboard() {
    toast('Loading your store data…');
    const [products, categories, reviews, settings, media] = await Promise.all([
      db.from('products').select('*').order('created_at', { ascending: false }),
      db.from('categories').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true }),
      db.from('customer_reviews').select('*').order('created_at', { ascending: false }),
      db.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      db.from('site_media').select('*')
    ]);
    const firstError = [products, categories, reviews, settings, media].find(result => result.error);
    if (firstError) {
      toast(`Database error: ${firstError.error.message}`);
      console.error('Dashboard load error:', firstError.error);
      return;
    }
    currentProducts = products.data || [];
    currentCategories = categories.data || [];
    currentReviews = reviews.data || [];
    currentSettings = settings.data || {};
    currentMedia = Object.fromEntries((media.data || []).map(row => [row.slot, row.image_url]));
    renderStats(); renderCategoryOptions(); renderProducts(); renderCategories(); renderReviews(); renderSettings(); renderMediaManager();
    toast('Your store dashboard is ready.');
  }

  function renderStats() {
    $('#statProducts').textContent = currentProducts.filter(item => item.status !== 'hidden').length;
    $('#statCategories').textContent = currentCategories.length;
    $('#statPending').textContent = currentReviews.filter(item => !item.approved).length;
    $('#statApproved').textContent = currentReviews.filter(item => item.approved).length;
    $('#productCount').textContent = `${currentProducts.length} ITEMS`;
    $('#reviewCount').textContent = `${currentReviews.length} REVIEWS`;
  }

  function renderCategoryOptions(selected = '') {
    const select = $('#productCategory');
    select.innerHTML = '<option value="">Choose a category</option>' + currentCategories.map(category => `<option value="${escapeHtml(category.slug)}">${escapeHtml(category.name)}</option>`).join('');
    if (selected) select.value = selected;
  }

  function renderProducts() {
    const box = $('#adminProducts');
    const term = $('#adminProductSearch').value.trim().toLowerCase();
    const rows = currentProducts.filter(product => `${product.name_en} ${product.description_en} ${product.category}`.toLowerCase().includes(term));
    if (!rows.length) { box.innerHTML = '<p class="muted">No products found. Add a new piece above.</p>'; return; }
    box.innerHTML = rows.map(product => `<article class="admin-row">
      ${safeUrl(product.image_url) ? `<img src="${escapeHtml(safeUrl(product.image_url))}" alt="">` : '<div class="row-thumb">DG</div>'}
      <div class="row-main"><strong>${escapeHtml(product.name_en)}</strong><small>${escapeHtml(currentCategories.find(c => c.slug === product.category)?.name || slugLabel(product.category))}${product.featured ? ' · Featured' : ''}</small><span class="status-chip ${escapeHtml(product.status || 'available')}">${statusLabel(product.status)}</span></div>
      <div class="row-actions"><button type="button" data-product-edit="${escapeHtml(product.id)}">Edit</button><button type="button" class="danger" data-product-delete="${escapeHtml(product.id)}">Delete</button></div>
    </article>`).join('');
    $$('[data-product-edit]', box).forEach(button => button.addEventListener('click', () => editProduct(button.dataset.productEdit)));
    $$('[data-product-delete]', box).forEach(button => button.addEventListener('click', () => deleteProduct(button.dataset.productDelete)));
  }

  function editProduct(id) {
    const product = currentProducts.find(item => String(item.id) === String(id)); if (!product) return;
    $('#productId').value = product.id;
    $('#productName').value = product.name_en || '';
    $('#productDescription').value = product.description_en || '';
    $('#productStatus').value = product.status || 'available';
    $('#productFeatured').checked = Boolean(product.featured);
    renderCategoryOptions(product.category);
    existingProductPhoto = product.image_url || ''; selectedProductPhoto = null; $('#productPhoto').value = '';
    updateProductPreview(existingProductPhoto);
    $('#productFormTitle').textContent = 'Edit this piece'; $('#saveProductButton').innerHTML = 'Update product <span>↗</span>';
    $('#cancelProductEdit').hidden = false; setMessage('#productMessage', '');
    $('#productForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function resetProductForm() {
    $('#productForm').reset(); $('#productId').value = ''; renderCategoryOptions();
    selectedProductPhoto = null; existingProductPhoto = ''; $('#productPhoto').value = '';
    updateProductPreview(''); $('#productFormTitle').textContent = 'Add a new piece';
    $('#saveProductButton').innerHTML = 'Save product <span>↗</span>';
    $('#cancelProductEdit').hidden = true; setMessage('#productMessage', '');
  }

  function updateProductPreview(url) {
    const image = $('#productPreview'); const empty = $('#productPreviewEmpty');
    if (url) { image.src = url; image.hidden = false; empty.hidden = true; }
    else { image.removeAttribute('src'); image.hidden = true; empty.hidden = false; }
  }

  $('#productPhoto').addEventListener('change', event => {
    selectedProductPhoto = event.target.files?.[0] || null;
    if (selectedProductPhoto) updateProductPreview(window.URL.createObjectURL(selectedProductPhoto));
    else updateProductPreview(existingProductPhoto);
  });
  $('#cancelProductEdit').addEventListener('click', resetProductForm);
  $('#adminProductSearch').addEventListener('input', renderProducts);

  $('#productForm').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('#saveProductButton'); const id = $('#productId').value;
    if (!$('#productCategory').value) { setMessage('#productMessage', 'Please create or select a category first.'); return; }
    if (!id && !selectedProductPhoto) { setMessage('#productMessage', 'Please upload one product photograph.'); return; }
    button.disabled = true; setMessage('#productMessage', 'Saving product…');
    try {
      let imageUrl = existingProductPhoto;
      if (selectedProductPhoto) imageUrl = await uploadImage(selectedProductPhoto, 'products');
      const record = {
        name_en: $('#productName').value.trim(), name_si: '', category: $('#productCategory').value,
        description_en: $('#productDescription').value.trim(), description_si: '', image_url: imageUrl,
        status: $('#productStatus').value, featured: $('#productFeatured').checked
      };
      const result = id ? await db.from('products').update(record).eq('id', id) : await db.from('products').insert(record);
      if (result.error) throw result.error;
      resetProductForm(); await loadDashboard(); toast(id ? 'Product updated.' : 'Product added to your catalogue.');
    } catch (error) { console.error(error); setMessage('#productMessage', error.message || 'Could not save this product.'); }
    finally { button.disabled = false; }
  });

  async function deleteProduct(id) {
    const product = currentProducts.find(item => String(item.id) === String(id));
    if (!product || !confirm(`Delete “${product.name_en}” from the catalogue? This cannot be undone.`)) return;
    const { error } = await db.from('products').delete().eq('id', id);
    if (error) toast(error.message); else { await loadDashboard(); toast('Product deleted.'); }
  }

  $('#categoryPhoto').addEventListener('change', event => { selectedCategoryPhoto = event.target.files?.[0] || null; });
  $('#categoryForm').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('#saveCategoryButton'); button.disabled = true; setMessage('#categoryMessage', 'Creating category…');
    try {
      const name = $('#categoryName').value.trim();
      const slug = slugify(name);
      if (!slug) throw new Error('Please enter a valid category name.');
      if (currentCategories.some(category => category.slug === slug)) throw new Error('A category with this name already exists.');
      const imageUrl = selectedCategoryPhoto ? await uploadImage(selectedCategoryPhoto, 'categories') : '';
      const { error } = await db.from('categories').insert({ slug, name, description: $('#categoryDescription').value.trim(), image_url: imageUrl, sort_order: currentCategories.length + 1 });
      if (error) throw error;
      $('#categoryForm').reset(); selectedCategoryPhoto = null; await loadDashboard(); toast('New category created.');
    } catch (error) { setMessage('#categoryMessage', error.message || 'Could not create category.'); }
    finally { button.disabled = false; }
  });

  function renderCategories() {
    const box = $('#adminCategories');
    if (!currentCategories.length) { box.innerHTML = '<p class="muted">No categories yet. Create your first collection above.</p>'; renderCategoryOptions(); return; }
    box.innerHTML = currentCategories.map(category => `<article class="admin-row category-row">
      ${safeUrl(category.image_url) ? `<img src="${escapeHtml(safeUrl(category.image_url))}" alt="">` : '<div class="row-thumb">◇</div>'}
      <div class="row-main"><strong>${escapeHtml(category.name)}</strong><small>${escapeHtml(category.description || 'No description added')} · ${currentProducts.filter(product => product.category === category.slug).length} products</small><div class="category-edit"><input aria-label="Rename ${escapeHtml(category.name)}" type="text" maxlength="70" value="${escapeHtml(category.name)}" data-category-name="${escapeHtml(category.slug)}"><button type="button" data-category-rename="${escapeHtml(category.slug)}">Save name</button><label class="mini-upload">Change image <input type="file" accept="image/jpeg,image/png,image/webp" data-category-image="${escapeHtml(category.slug)}"></label></div></div>
      <div class="row-actions"><button class="danger" type="button" data-category-delete="${escapeHtml(category.slug)}">Delete</button></div>
    </article>`).join('');
    $$('[data-category-rename]', box).forEach(button => button.addEventListener('click', () => renameCategory(button.dataset.categoryRename)));
    $$('[data-category-image]', box).forEach(input => input.addEventListener('change', () => updateCategoryImage(input.dataset.categoryImage, input.files?.[0])));
    $$('[data-category-delete]', box).forEach(button => button.addEventListener('click', () => deleteCategory(button.dataset.categoryDelete)));
    renderCategoryOptions($('#productCategory').value);
  }

  async function renameCategory(slug) {
    const input = $(`[data-category-name="${CSS.escape(slug)}"]`); const name = input?.value.trim();
    if (!name) return toast('Category name cannot be empty.');
    const { error } = await db.from('categories').update({ name }).eq('slug', slug);
    if (error) toast(error.message); else { await loadDashboard(); toast('Category renamed.'); }
  }
  async function updateCategoryImage(slug, file) {
    if (!file) return;
    try {
      const imageUrl = await uploadImage(file, 'categories');
      const { error } = await db.from('categories').update({ image_url: imageUrl }).eq('slug', slug);
      if (error) throw error;
      await loadDashboard(); toast('Collection photograph updated.');
    } catch (error) { toast(error.message || 'Could not update image.'); }
  }
  async function deleteCategory(slug) {
    const usedBy = currentProducts.filter(product => product.category === slug).length;
    if (usedBy) return toast(`Move or delete its ${usedBy} product(s) before deleting this category.`);
    if (!confirm(`Delete the “${currentCategories.find(item => item.slug === slug)?.name || slug}” category?`)) return;
    const { error } = await db.from('categories').delete().eq('slug', slug);
    if (error) toast(error.message); else { await loadDashboard(); toast('Category deleted.'); }
  }

  $('#testimonialForm').addEventListener('submit', async event => {
    event.preventDefault(); const button = $('#saveTestimonialButton'); button.disabled = true;
    setMessage('#testimonialMessage', 'Publishing testimonial…');
    const record = { customer_name: $('#testimonialName').value.trim(), rating: Number($('#testimonialRating').value), review_text: $('#testimonialText').value.trim(), approved: true };
    const { error } = await db.from('customer_reviews').insert(record);
    button.disabled = false;
    if (error) { setMessage('#testimonialMessage', error.message); return; }
    $('#testimonialForm').reset(); await loadDashboard(); setMessage('#testimonialMessage', 'Testimonial published.');
  });

  function renderReviews() {
    const box = $('#adminReviews');
    if (!currentReviews.length) { box.innerHTML = '<p class="muted">No customer reviews have been submitted yet.</p>'; return; }
    box.innerHTML = currentReviews.map(review => `<article class="admin-row review-admin-row"><div class="review-admin-copy"><strong>${escapeHtml(review.customer_name)}</strong><span class="stars">${'★'.repeat(Number(review.rating))}${'☆'.repeat(5 - Number(review.rating))} ${review.approved ? '· APPROVED' : '· PENDING'}</span><p>${escapeHtml(review.review_text)}</p><small>${review.created_at ? new Date(review.created_at).toLocaleDateString() : ''}</small></div><div class="row-actions">${review.approved ? `<button type="button" data-review-approve="${review.id}" data-approved="false">Unpublish</button>` : `<button type="button" data-review-approve="${review.id}" data-approved="true">Approve</button>`}<button type="button" data-review-edit="${review.id}">Edit</button><button type="button" class="danger" data-review-delete="${review.id}">Delete</button></div></article>`).join('');
    $$('[data-review-approve]', box).forEach(button => button.addEventListener('click', () => approveReview(button.dataset.reviewApprove, button.dataset.approved === 'true')));
    $$('[data-review-edit]', box).forEach(button => button.addEventListener('click', () => editReview(button.dataset.reviewEdit)));
    $$('[data-review-delete]', box).forEach(button => button.addEventListener('click', () => deleteReview(button.dataset.reviewDelete)));
  }
  async function approveReview(id, approved) {
    const { error } = await db.from('customer_reviews').update({ approved }).eq('id', id);
    if (error) toast(error.message); else { await loadDashboard(); toast(approved ? 'Review approved and published.' : 'Review unpublished.'); }
  }
  async function editReview(id) {
    const review = currentReviews.find(item => String(item.id) === String(id)); if (!review) return;
    const newName = prompt('Customer name:', review.customer_name); if (newName === null) return;
    const newText = prompt('Review text:', review.review_text); if (newText === null) return;
    const newRating = prompt('Star rating (1–5):', String(review.rating)); if (newRating === null) return;
    const rating = Number(newRating);
    if (!newName.trim() || !Number.isInteger(rating) || rating < 1 || rating > 5 || !newText.trim()) return toast('Please provide a name, review and a rating from 1 to 5.');
    const { error } = await db.from('customer_reviews').update({ customer_name: newName.trim(), review_text: newText.trim(), rating }).eq('id', id);
    if (error) toast(error.message); else { await loadDashboard(); toast('Review updated.'); }
  }
  async function deleteReview(id) {
    if (!confirm('Delete this review permanently?')) return;
    const { error } = await db.from('customer_reviews').delete().eq('id', id);
    if (error) toast(error.message); else { await loadDashboard(); toast('Review deleted.'); }
  }

  function renderSettings() {
    const values = {
      settingBusinessName: currentSettings.business_name || 'Dinusha Gem & Jewellery', settingWhatsapp: currentSettings.whatsapp_number || '94779324482',
      settingPhone: currentSettings.phone_number || '', settingEmail: currentSettings.email || '', settingAddress: currentSettings.address || '',
      settingHours: currentSettings.opening_hours || '', settingFacebook: currentSettings.facebook_url || '', settingInstagram: currentSettings.instagram_url || '',
      settingTiktok: currentSettings.tiktok_url || '', settingHeroTitle: currentSettings.hero_title || 'Beauty, formed by nature.',
      settingHeroDescription: currentSettings.hero_description || 'Discover the character, colour and quiet brilliance of carefully selected gems and jewellery.',
      settingAboutTitle: currentSettings.about_title || 'Chosen with care. Shared with meaning.',
      settingAboutDescription: currentSettings.about_description || 'At Dinusha Gem & Jewellery, we believe every gem has its own story. We are here to help you explore our collection and find a piece that feels truly yours.'
    };
    Object.entries(values).forEach(([id, value]) => { $(`#${id}`).value = value; });
  }

  $('#settingsForm').addEventListener('submit', async event => {
    event.preventDefault(); const button = $('#saveSettingsButton'); button.disabled = true; setMessage('#settingsMessage', 'Saving store settings…');
    const whatsapp = $('#settingWhatsapp').value.replace(/\D/g, '');
    if (!/^\d{10,15}$/.test(whatsapp)) { setMessage('#settingsMessage', 'Enter a valid international WhatsApp number (10–15 digits).'); button.disabled = false; return; }
    const record = {
      id: 1, business_name: $('#settingBusinessName').value.trim(), whatsapp_number: whatsapp,
      phone_number: $('#settingPhone').value.trim(), email: $('#settingEmail').value.trim(), address: $('#settingAddress').value.trim(),
      opening_hours: $('#settingHours').value.trim(), facebook_url: $('#settingFacebook').value.trim(), instagram_url: $('#settingInstagram').value.trim(),
      tiktok_url: $('#settingTiktok').value.trim(), hero_title: $('#settingHeroTitle').value.trim(), hero_description: $('#settingHeroDescription').value.trim(),
      about_title: $('#settingAboutTitle').value.trim(), about_description: $('#settingAboutDescription').value.trim(), updated_at: new Date().toISOString()
    };
    const { error } = await db.from('store_settings').upsert(record);
    button.disabled = false;
    if (error) { setMessage('#settingsMessage', error.message); return; }
    currentSettings = record; setMessage('#settingsMessage', 'Store settings saved successfully.'); toast('Your store details have been updated.');
  });

  const MEDIA_SLOTS = [
    ['hero', 'Homepage hero', 'The large cinematic image at the top of the homepage.'],
    ['about', 'About section', 'The photograph beside your brand story.'],
    ['promo_1', 'Promotional image 1', 'Optional promotional strip image near customer reviews.'],
    ['promo_2', 'Promotional image 2', 'Optional promotional strip image near customer reviews.'],
    ['promo_3', 'Promotional image 3', 'Optional promotional strip image near customer reviews.'],
    ['logo', 'Website logo', 'Optional image logo. Leave empty to use the DG monogram.']
  ];
  function renderMediaManager() {
    $('#mediaManager').innerHTML = MEDIA_SLOTS.map(([slot, title, description]) => {
      const url = safeUrl(currentMedia[slot]);
      return `<article class="media-card" data-media-card="${slot}"><h3>${title}</h3><p>${description}</p><div class="media-preview">${url ? `<img src="${escapeHtml(url)}" alt="${title} preview">` : 'DG'}</div><label>Choose replacement image<input type="file" accept="image/jpeg,image/png,image/webp" data-media-file="${slot}"></label><div class="media-actions"><button class="gold-button" type="button" data-media-save="${slot}">Save image</button><button class="quiet-button" type="button" data-media-clear="${slot}">Remove</button></div><p class="form-message" data-media-message="${slot}"></p></article>`;
    }).join('');
    $$('[data-media-save]').forEach(button => button.addEventListener('click', () => saveMedia(button.dataset.mediaSave)));
    $$('[data-media-clear]').forEach(button => button.addEventListener('click', () => clearMedia(button.dataset.mediaClear)));
    $$('[data-media-file]').forEach(input => input.addEventListener('change', () => {
      const file = input.files?.[0]; if (!file) return;
      const preview = input.closest('.media-card').querySelector('.media-preview');
      preview.innerHTML = `<img src="${window.URL.createObjectURL(file)}" alt="Selected image preview">`;
    }));
  }
  async function saveMedia(slot) {
    const card = $(`[data-media-card="${CSS.escape(slot)}"]`); const file = card.querySelector('[data-media-file]').files?.[0];
    if (!file) return setMessage(`[data-media-message="${CSS.escape(slot)}"]`, 'Choose an image first.');
    const button = card.querySelector('[data-media-save]'); button.disabled = true; setMessage(`[data-media-message="${CSS.escape(slot)}"]`, 'Uploading image…');
    try {
      const imageUrl = await uploadImage(file, 'site');
      const { error } = await db.from('site_media').upsert({ slot, image_url: imageUrl, updated_at: new Date().toISOString() });
      if (error) throw error;
      currentMedia[slot] = imageUrl; setMessage(`[data-media-message="${CSS.escape(slot)}"]`, 'Image saved.');
      renderMediaManager(); toast('Website image updated.');
    } catch (error) { setMessage(`[data-media-message="${CSS.escape(slot)}"]`, error.message || 'Could not save image.'); }
    finally { button.disabled = false; }
  }
  async function clearMedia(slot) {
    if (!currentMedia[slot]) return toast('There is no custom image to remove.');
    if (!confirm('Remove this custom image and return to the default website artwork?')) return;
    const { error } = await db.from('site_media').delete().eq('slot', slot);
    if (error) toast(error.message); else { delete currentMedia[slot]; renderMediaManager(); toast('Custom image removed.'); }
  }

  const sideLinks = $$('.side-link');
  sideLinks.forEach(link => link.addEventListener('click', () => {
    sideLinks.forEach(item => item.classList.toggle('active', item === link));
  }));
})();
