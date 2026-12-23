(() => {
  'use strict';
  const SUPABASE_URL = window.DINUSHA_SUPABASE_URL || '';
  const SUPABASE_KEY = window.DINUSHA_SUPABASE_ANON_KEY || '';
  const db = SUPABASE_URL && SUPABASE_KEY && window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
  const DEFAULT_WA = '94779324482';
  const FALLBACK_IMAGES = {
    hero: 'https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?auto=format&fit=crop&w=2200&q=88',
    about: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1300&q=85',
    gems: 'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=800&q=82',
    gold: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=800&q=82',
    silver: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=800&q=82',
    jewellery: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=800&q=82'
  };
  let products = [];
  let categories = [];
  let reviews = [];
  let settings = { whatsapp_number: DEFAULT_WA, business_name: 'Dinusha Gem & Jewellery' };
  let media = {};
  let activeFilter = 'all';
  let toastTimer;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const safeUrl = value => {
    try { const url = new URL(value, window.location.href); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; }
    catch { return ''; }
  };
  const cleanPhone = value => String(value || DEFAULT_WA).replace(/\D/g, '') || DEFAULT_WA;
  const categoryName = slug => categories.find(category => category.slug === slug)?.name || String(slug || 'Collection').replace(/[-_]/g, ' ');
  const whatsappUrl = (message = 'Hello Dinusha Gem & Jewellery, I would like to make an enquiry.') => `https://wa.me/${cleanPhone(settings.whatsapp_number)}?text=${encodeURIComponent(message)}`;

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function applySettings() {
    const businessName = settings.business_name || 'Dinusha Gem & Jewellery';
    const shortName = businessName.replace(/\s*gem\s*&\s*jewellery/i, '').trim() || 'DINUSHA';
    $('#brandName').textContent = shortName.toUpperCase();
    $('#footerBrandName').textContent = shortName.toUpperCase();
    $('#footerCopyrightName').textContent = businessName;
    document.title = `${businessName} | A World of Radiance`;
    if (settings.hero_title) $('#heroTitle').textContent = settings.hero_title;
    if (settings.hero_description) $('#heroDescription').textContent = settings.hero_description;
    if (settings.about_title) $('#aboutTitle').textContent = settings.about_title;
    if (settings.about_description) $('#aboutDescription').textContent = settings.about_description;
    const contactLink = $('#contactWhatsapp');
    contactLink.href = whatsappUrl();
    contactLink.setAttribute('aria-label', `Contact ${businessName} on WhatsApp`);
    const details = [];
    if (settings.phone_number) details.push(`<span>☎ ${escapeHtml(settings.phone_number)}</span>`);
    if (settings.email) details.push(`<span>✉ <a href="mailto:${encodeURIComponent(settings.email)}">${escapeHtml(settings.email)}</a></span>`);
    if (settings.address) details.push(`<span>⌖ ${escapeHtml(settings.address)}</span>`);
    if (settings.opening_hours) details.push(`<span>◷ ${escapeHtml(settings.opening_hours)}</span>`);
    $('#contactDetails').innerHTML = details.join('');
    const socials = [
      ['Instagram', settings.instagram_url], ['Facebook', settings.facebook_url], ['TikTok', settings.tiktok_url]
    ].filter(([, url]) => safeUrl(url)).map(([label, url]) => `<a href="${escapeHtml(safeUrl(url))}" target="_blank" rel="noopener">${label}</a>`);
    $('#footerSocials').innerHTML = socials.join('');
    const logo = safeUrl(media.logo);
    if (logo) {
      $('#brandMark').innerHTML = `<img src="${escapeHtml(logo)}" alt="" style="width:100%;height:100%;object-fit:contain;padding:4px">`;
      $$('.footer-brand .brand-mark').forEach(node => node.innerHTML = `<img src="${escapeHtml(logo)}" alt="" style="width:100%;height:100%;object-fit:contain;padding:4px">`);
    }
  }

  function applyMedia() {
    const hero = safeUrl(media.hero) || FALLBACK_IMAGES.hero;
    const about = safeUrl(media.about) || FALLBACK_IMAGES.about;
    $('#heroImage').style.backgroundImage = `url("${hero.replace(/"/g, '%22')}")`;
    $('#aboutImage').style.backgroundImage = `url("${about.replace(/"/g, '%22')}")`;
    const promoUrls = [media.promo_1, media.promo_2, media.promo_3].map(safeUrl);
    const strip = $('#promoStrip');
    if (promoUrls.some(Boolean)) {
      strip.hidden = false;
      promoUrls.forEach((url, index) => {
        const card = $(`#promoCard${index + 1}`);
        card.hidden = !url;
        if (url) card.style.backgroundImage = `url("${url.replace(/"/g, '%22')}")`;
      });
    }
  }

  function renderCategories() {
    const cards = $('#collectionCards');
    const filterBox = $('#filters');
    const visibleCategories = categories;
    cards.innerHTML = visibleCategories.length ? visibleCategories.map((category, index) => {
      const image = safeUrl(category.image_url) || FALLBACK_IMAGES[category.slug] || FALLBACK_IMAGES.jewellery;
      return `<button class="collection-card reveal" type="button" data-collection-filter="${escapeHtml(category.slug)}" aria-label="Explore ${escapeHtml(category.name)}">
        <span class="collection-bg" style="background-image:url('${escapeHtml(image)}')"></span>
        <span class="collection-label"><small>0${index + 1} / COLLECTION</small><strong>${escapeHtml(category.name)}</strong><span>↗</span></span>
      </button>`;
    }).join('') : '<p class="empty-state">Collections are being prepared. Please check back soon.</p>';
    filterBox.innerHTML = `<button class="filter ${activeFilter === 'all' ? 'active' : ''}" data-filter="all" type="button">All pieces</button>` +
      visibleCategories.map(category => `<button class="filter ${activeFilter === category.slug ? 'active' : ''}" data-filter="${escapeHtml(category.slug)}" type="button">${escapeHtml(category.name)}</button>`).join('');
    $$('.collection-card').forEach(card => card.addEventListener('click', () => {
      setActiveFilter(card.dataset.collectionFilter);
      $('#collections').scrollIntoView({ behavior: 'smooth' });
    }));
    observeReveals();
  }

  function renderProducts() {
    const grid = $('#productGrid');
    const term = $('#productSearch').value.trim().toLowerCase();
    const filtered = products.filter(product => {
      const matchesCategory = activeFilter === 'all' || product.category === activeFilter;
      const searchable = `${product.name_en || ''} ${product.description_en || ''} ${categoryName(product.category)}`.toLowerCase();
      return matchesCategory && searchable.includes(term);
    }).sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    if (!filtered.length) {
      grid.innerHTML = `<div class="empty-state"><strong>${products.length ? 'No matching pieces' : 'A new collection is taking shape.'}</strong>${products.length ? 'Try another search or category.' : 'Our collection is being prepared. Message us on WhatsApp for personal assistance.'}</div>`;
      return;
    }
    grid.innerHTML = filtered.map(product => {
      const image = safeUrl(product.image_url);
      const availabilityLabel = product.status === 'sold_out' ? 'Sold out' : product.status === 'reserved' ? 'Reserved' : '';
      const stateBadges = `${product.featured ? '<span class="product-state">Featured</span>' : ''}${availabilityLabel ? `<span class="product-state product-state-secondary">${availabilityLabel}</span>` : ''}`;
      return `<article class="product-card reveal" role="button" tabindex="0" data-product-id="${escapeHtml(product.id)}" aria-label="View ${escapeHtml(product.name_en)}">
        <div class="product-photo">${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name_en)}" loading="lazy">` : '<div class="product-placeholder" aria-hidden="true">✧</div>'}${stateBadges}</div>
        <div class="product-info"><span class="product-category">${escapeHtml(categoryName(product.category))}</span><h3>${escapeHtml(product.name_en)}</h3><p>${escapeHtml(product.description_en || 'Ask us for more details about this piece.')}</p>
          <div class="product-bottom"><span class="product-price">Price on request</span><span class="inquire">QUICK VIEW <span>↗</span></span></div></div>
      </article>`;
    }).join('');
    $$('.product-card', grid).forEach(card => {
      const open = () => openProduct(card.dataset.productId);
      card.addEventListener('click', open);
      card.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } });
    });
    observeReveals();
  }

  function setActiveFilter(filter) {
    activeFilter = filter;
    $$('.filter').forEach(button => button.classList.toggle('active', button.dataset.filter === filter));
    renderProducts();
  }

  function openProduct(id) {
    const product = products.find(item => String(item.id) === String(id));
    if (!product) return;
    const image = safeUrl(product.image_url);
    const imageNode = $('#quickImage');
    imageNode.style.backgroundImage = image ? `url("${image.replace(/"/g, '%22')}")` : '';
    $('#quickCategory').textContent = categoryName(product.category).toUpperCase();
    $('#quickTitle').textContent = product.name_en || 'Jewellery piece';
    $('#quickDescription').textContent = product.description_en || 'Contact us for more information about this piece.';
    $('#quickStatus').textContent = product.status === 'sold_out' ? 'Currently sold out' : product.status === 'reserved' ? 'Reserved' : 'Available to enquire';
    $('#quickWhatsapp').href = whatsappUrl(`Hello ${settings.business_name || 'Dinusha Gem & Jewellery'}, I would like to enquire about ${product.name_en} (Product ID: ${product.id}).`);
    $('#quickView').showModal();
    document.body.classList.add('modal-open');
  }

  function renderReviews() {
    const grid = $('#reviewGrid');
    if (!reviews.length) {
      grid.innerHTML = '<div class="empty-reviews">Your experience could inspire someone else. Be the first to share a review.</div>';
      return;
    }
    grid.innerHTML = reviews.slice(0, 6).map(review => `<article class="review-card reveal"><div class="review-stars" aria-label="${Number(review.rating)} out of 5 stars">${'★'.repeat(Number(review.rating))}${'☆'.repeat(5 - Number(review.rating))}</div><p class="review-quote">“${escapeHtml(review.review_text)}”</p><span class="review-author">${escapeHtml(review.customer_name)}</span></article>`).join('');
    observeReveals();
  }

  async function loadSite() {
    if (!db) {
      categories = [
        { slug: 'gems', name: 'Natural Gems' }, { slug: 'gold', name: 'Gold Jewellery' },
        { slug: 'silver', name: 'Silver Jewellery' }, { slug: 'gem-jewellery', name: 'Gemstone Jewellery' }
      ];
      renderCategories(); renderProducts(); renderReviews();
      showToast('Connect Supabase to publish products and manage the store.');
      return;
    }
    try {
      const [productResult, categoryResult, settingResult, mediaResult, reviewResult] = await Promise.all([
        db.from('products').select('*').neq('status', 'hidden').order('created_at', { ascending: false }),
        db.from('categories').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true }),
        db.from('store_settings').select('*').eq('id', 1).maybeSingle(),
        db.from('site_media').select('*'),
        db.from('customer_reviews').select('id,customer_name,rating,review_text,created_at').eq('approved', true).order('created_at', { ascending: false }).limit(6)
      ]);
      if (categoryResult.error) throw categoryResult.error;
      if (productResult.error) throw productResult.error;
      categories = categoryResult.data || [];
      products = productResult.data || [];
      if (settingResult.data) settings = { ...settings, ...settingResult.data };
      media = Object.fromEntries((mediaResult.data || []).map(row => [row.slot, row.image_url]));
      reviews = reviewResult.error ? [] : (reviewResult.data || []);
      applySettings(); applyMedia(); renderCategories(); renderProducts(); renderReviews();
    } catch (error) {
      console.error('Storefront data could not be loaded:', error);
      categories = categories.length ? categories : [
        { slug: 'gems', name: 'Natural Gems' }, { slug: 'gold', name: 'Gold Jewellery' },
        { slug: 'silver', name: 'Silver Jewellery' }, { slug: 'gem-jewellery', name: 'Gemstone Jewellery' }
      ];
      renderCategories(); renderProducts(); renderReviews();
      showToast('Live store data could not be loaded. Check the Supabase setup.');
    }
  }

  function observeReveals() {
    const nodes = $$('.reveal:not([data-observed])');
    if (!('IntersectionObserver' in window)) { nodes.forEach(node => node.classList.add('is-visible')); return; }
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { threshold: .1, rootMargin: '0px 0px -35px 0px' });
    nodes.forEach(node => { node.dataset.observed = 'true'; observer.observe(node); });
  }

  function initParticles() {
    const canvas = $('#goldDust');
    const context = canvas.getContext('2d', { alpha: true });
    if (!context || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let width = 0, height = 0, particles = [], lastFrame = 0;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.7);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(78, Math.max(30, Math.round(width * height / 19000)));
      particles = Array.from({ length: count }, () => ({ x: Math.random() * width, y: Math.random() * height, r: .45 + Math.random() * 1.45, vx: (Math.random() - .5) * .22, vy: -.12 - Math.random() * .36, alpha: .18 + Math.random() * .55, phase: Math.random() * Math.PI * 2 }));
    };
    const draw = time => {
      requestAnimationFrame(draw);
      if (time - lastFrame < 34) return;
      lastFrame = time;
      context.clearRect(0, 0, width, height);
      for (const particle of particles) {
        particle.x += particle.vx; particle.y += particle.vy; particle.phase += .018;
        if (particle.y < -8) { particle.y = height + 6; particle.x = Math.random() * width; }
        if (particle.x < -8) particle.x = width + 6; if (particle.x > width + 8) particle.x = -6;
        const glow = particle.alpha * (.72 + Math.sin(particle.phase) * .28);
        context.beginPath(); context.fillStyle = `rgba(229,190,111,${glow})`; context.shadowColor = 'rgba(217,177,95,.6)'; context.shadowBlur = particle.r * 6;
        context.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2); context.fill();
      }
      context.shadowBlur = 0;
    };
    resize(); window.addEventListener('resize', resize, { passive: true }); requestAnimationFrame(draw);
  }

  function initInteractions() {
    const header = $('#siteHeader');
    const setHeader = () => header.classList.toggle('scrolled', window.scrollY > 65);
    window.addEventListener('scroll', setHeader, { passive: true }); setHeader();
    const menu = $('#menuToggle');
    menu.addEventListener('click', () => {
      const isOpen = $('#desktopNav').classList.toggle('open');
      menu.setAttribute('aria-expanded', String(isOpen)); menu.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
    });
    $$('#desktopNav a').forEach(link => link.addEventListener('click', () => { $('#desktopNav').classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); }));
    $('#filters').addEventListener('click', event => {
      const button = event.target.closest('[data-filter]'); if (button) setActiveFilter(button.dataset.filter);
    });
    $('#productSearch').addEventListener('input', renderProducts);
    document.addEventListener('keydown', event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); $('#productSearch').focus(); }
      if (event.key === 'Escape') document.body.classList.remove('modal-open');
    });
    $$('[data-close-modal]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
    $$('#quickView, #reviewModal').forEach(dialog => dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); }));
    $$('#quickView, #reviewModal').forEach(dialog => dialog.addEventListener('close', () => document.body.classList.remove('modal-open')));
    $('#writeReviewBtn').addEventListener('click', () => {
      $('#reviewMessage').textContent = '';
      $('#reviewModal').showModal(); document.body.classList.add('modal-open');
    });
    $('#reviewForm').addEventListener('submit', submitReview);
    $('#year').textContent = new Date().getFullYear();
  }

  async function submitReview(event) {
    event.preventDefault();
    const message = $('#reviewMessage');
    const button = $('#submitReview');
    if (!db) { message.textContent = 'Reviews are not connected yet. Please contact us on WhatsApp.'; return; }
    button.disabled = true; message.textContent = 'Submitting your review…';
    const record = {
      customer_name: $('#reviewName').value.trim(),
      rating: Number($('#reviewRating').value),
      review_text: $('#reviewText').value.trim(),
      approved: false
    };
    const { error } = await db.from('customer_reviews').insert(record);
    button.disabled = false;
    if (error) { console.error(error); message.textContent = 'We could not submit your review. Please try again.'; return; }
    $('#reviewForm').reset(); message.textContent = 'Thank you. Your review has been submitted for approval.';
  }

  document.addEventListener('DOMContentLoaded', () => {
    initParticles(); initInteractions(); observeReveals(); loadSite();
  });
})();
