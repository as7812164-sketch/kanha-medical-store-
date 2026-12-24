/**
 * KANHA MEDICAL STORE — Frontend Controller
 * Connects to FastAPI + SQLite backend (/api/*) with offline fallback to STORE_CONFIG.
 */
(function () {
  "use strict";

  let cfg = window.STORE_CONFIG;
  if (!cfg) {
    console.error("STORE_CONFIG not loaded.");
    return;
  }

  const STORAGE_KEYS = {
    cart: "kanha_medical_cart_v1",
    orders: "kanha_medical_orders_v1",
    profile: "kanha_medical_profile_v1",
    utm: "kanha_medical_utm_v1"
  };

  const MAX_RX_SIZE_BYTES = 10 * 1024 * 1024;
  const IS_HTTP = typeof window !== "undefined" &&
    window.location &&
    (window.location.protocol === "http:" || window.location.protocol === "https:");

  const state = {
    selectedCategory: "All",
    searchQuery: "",
    sortByDiscount: false,
    serverSearchHits: [],
    activeSlide: 0,
    carouselTimer: null,
    couponCode: "",
    cart: loadJson(STORAGE_KEYS.cart, []),
    orders: loadJson(STORAGE_KEYS.orders, []),
    profile: loadJson(STORAGE_KEYS.profile, { name: "", phone: "", address: "", landmark: "" }),
    authCustomer: null,
    serverOrders: [],
    utm: detectUtm(),
    medCache: {},
    rxFile: null,
    rxPreviewUrl: null
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (Array.isArray(fallback)) {
        return Array.isArray(parsed) ? parsed : fallback;
      }
      return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota/private mode errors
    }
  }

  function detectUtm() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.utm) || "null");
      if (typeof window !== "undefined" && window.location && window.location.search) {
        const params = new URLSearchParams(window.location.search);
        const source = (params.get("utm_source") || params.get("source") || "").trim().toLowerCase();
        const campaign = (params.get("utm_campaign") || "").trim();
        if (source) {
          const fresh = { ad_source: source, utm_campaign: campaign };
          sessionStorage.setItem(STORAGE_KEYS.utm, JSON.stringify(fresh));
          return fresh;
        }
      }
      if (saved && saved.ad_source) return saved;
    } catch (_) {
      // Ignore sessionStorage restrictions
    }
    return { ad_source: "direct", utm_campaign: "" };
  }

  function trackAdVisitOnce() {
    if (!IS_HTTP || typeof fetch !== "function") return;
    try {
      const key = `kanha_visit_logged_${state.utm.ad_source}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      fetch("/api/track-visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state.utm),
        keepalive: true
      }).catch(() => {});
    } catch (_) {
      // Ignore
    }
  }

  function getCategorySvg(catId, strokeColor) {
    const icons = {
      "Medicines": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="7" width="9" height="14" rx="2"/><path d="M8 7V4h5v3"/><line x1="10.5" y1="11" x2="10.5" y2="17"/><line x1="7.5" y1="14" x2="13.5" y2="14"/><circle cx="18" cy="17" r="3"/></svg>`,
      "Baby Care": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="3.2"/><path d="M7 13.5c0-1.6 2.2-2.8 5-2.8s5 1.2 5 2.8V18a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4v-4.5z"/><path d="M9 15l6 3"/></svg>`,
      "Personal Care": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="7" width="7" height="14" rx="2"/><path d="M9.5 7V4h3"/><rect x="15" y="12" width="5" height="9" rx="1.5"/></svg>`,
      "Winter Essentials": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.9" y1="4.9" x2="19.1" y2="19.1"/><line x1="19.1" y1="4.9" x2="4.9" y2="19.1"/></svg>`,
      "Wellness": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-4.5-9-9a5.2 5.2 0 0 1 9-4.7A5.2 5.2 0 0 1 21 12c-2 4.5-9 9-9 9z"/><polyline points="7 12 10 12 11.5 9.5 13 14.5 14.5 12 17 12"/></svg>`,
      "Ayurveda": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20c4-3 6-7 6-12-4 1-6 4-6 12z"/><path d="M12 20c-4-3-6-7-6-12 4 1 6 4 6 12z"/><path d="M12 20c0-6 2-11 0-16-2 5 0 10 0 16z"/></svg>`,
      "Senior Care": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="2.5"/><path d="M5 20v-6a3 3 0 0 1 6 0v6"/><circle cx="16.5" cy="8" r="2.2"/><path d="M14 20v-5a2.5 2.5 0 0 1 5 0v5"/></svg>`,
      "Nutrition": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7c3.5-2 7 .8 7 5.2 0 4.5-3 8.8-7 8.8s-7-4.3-7-8.8C5 7.8 8.5 5 12 7z"/><path d="M12 7c0-2.5 1.8-4 4-4"/></svg>`,
      "Devices": `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="11" height="14" rx="2"/><rect x="7" y="8" width="5" height="4" rx="1"/><path d="M15 12h3a2 2 0 0 1 2 2v5"/></svg>`
    };
    return icons[catId] || icons["Medicines"];
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function goToSlide(idx, smooth = true) {
    const track = document.getElementById("hero-carousel-track");
    const dotsWrap = document.getElementById("hero-carousel-dots");
    const slides = (cfg.promoSlides && cfg.promoSlides.length) ? cfg.promoSlides : [cfg.promoBanner];
    const total = slides.length || 1;
    state.activeSlide = ((idx % total) + total) % total;

    if (!smooth) {
      track.style.transition = "none";
      track.style.transform = `translateX(-${state.activeSlide * 100}%)`;
      void track.offsetWidth;
      track.style.transition = "";
    } else {
      track.style.transform = `translateX(-${state.activeSlide * 100}%)`;
    }
    Array.from(dotsWrap.children).forEach((dot, i) => {
      const isAct = i === state.activeSlide;
      dot.classList.toggle("active", isAct);
      dot.setAttribute("aria-selected", String(isAct));
    });
  }

  function startCarouselAutoPlay() {
    if (typeof clearInterval === "function" && state.carouselTimer) {
      clearInterval(state.carouselTimer);
      state.carouselTimer = null;
    }
    const slides = (cfg.promoSlides && cfg.promoSlides.length) ? cfg.promoSlides : [cfg.promoBanner];
    if (slides.length <= 1 || typeof setInterval !== "function") return;
    state.carouselTimer = setInterval(() => {
      goToSlide(state.activeSlide + 1, true);
    }, 4500);
  }

  function renderHeroCarousel() {
    const track = document.getElementById("hero-carousel-track");
    const dotsWrap = document.getElementById("hero-carousel-dots");
    const slides = (cfg.promoSlides && cfg.promoSlides.length) ? cfg.promoSlides : [cfg.promoBanner];

    track.innerHTML = "";
    dotsWrap.innerHTML = "";

    slides.forEach((slide, idx) => {
      const artSlide = el("article", "hero-slide");

      const copy = el("div", "promo-copy");
      const badge = el("span", "banner-deal-tag", slide.badge || "SPECIAL OFFER");
      const heading = el(idx === 0 ? "h1" : "h2", "", slide.title);
      const sub = el("p", "", slide.subtitle);
      const ctaBtn = el("button", "btn-banner", slide.ctaText || "Shop Now");
      ctaBtn.type = "button";
      ctaBtn.addEventListener("click", () => {
        if (slide.coupon) {
          applyCouponCode(slide.coupon);
        }
        state.selectedCategory = slide.targetCategory || "All";
        renderCategories();
        renderMedicines();
        document.getElementById(slide.coupon ? "best-sellers" : "catalog").scrollIntoView({ behavior: "smooth" });
      });

      copy.append(badge, heading, sub, ctaBtn);

      const art = el("div", "promo-art");
      art.setAttribute("aria-hidden", "true");
      const img = el("img", "banner-photo");
      img.src = slide.image || cfg.promoBanner.image;
      img.alt = slide.title;
      art.appendChild(img);

      artSlide.append(copy, art);
      track.appendChild(artSlide);

      const dot = el("button", `carousel-dot${idx === state.activeSlide ? " active" : ""}`);
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", `Offer Slide ${idx + 1}`);
      dot.setAttribute("aria-selected", String(idx === state.activeSlide));
      dot.addEventListener("click", () => {
        goToSlide(idx, true);
        startCarouselAutoPlay();
      });
      dotsWrap.appendChild(dot);
    });

    goToSlide(state.activeSlide, false);
    startCarouselAutoPlay();
  }

  function hydrateStoreMeta() {
    document.title = `${cfg.storeName} — ${cfg.address}`;
    document.getElementById("header-store-name").textContent = cfg.storeName;
    renderHeroCarousel();
    document.getElementById("hero-phone-text").textContent = cfg.phoneDisplay;

    const cleanWa = String(cfg.whatsappNumber).replace(/[^\d]/g, "");
    const quickMsg = encodeURIComponent(`Namaste ${cfg.storeName}! Mujhe dawai order karni hai.`);
    document.getElementById("hero-whatsapp-link").href = `https://wa.me/${cleanWa}?text=${quickMsg}`;

    document.getElementById("info-store-name").textContent = cfg.storeName;
    document.getElementById("info-address").textContent = cfg.address;
    document.getElementById("info-timings").textContent = `${cfg.timings.days} • ${cfg.timings.hoursDisplay}`;
    document.getElementById("info-phone").textContent = `${cfg.phoneDisplay} (Call & WhatsApp)`;
    document.getElementById("info-license").textContent = `${cfg.drugLicenseNo} • ${cfg.pharmacistName}`;
    document.getElementById("call-store-btn").href = `tel:${cfg.phoneDisplay.replace(/\s+/g, "")}`;
    document.getElementById("directions-btn").href = cfg.maps.directionsUrl;
    document.getElementById("map-landmark-text").textContent =
      `${cfg.landmark} • ${cfg.delivery.estimatedTime}`;

    updateOpenStatus();
    prefillFormsFromProfile();
  }

  function updateOpenStatus() {
    const now = new Date();
    const hourDecimal = now.getHours() + now.getMinutes() / 60;
    const isOpen = hourDecimal >= cfg.timings.openHour24 && hourDecimal <= cfg.timings.closeHour24;
    const dot = document.getElementById("store-status-dot");
    const txt = document.getElementById("store-status-text");
    dot.classList.toggle("closed", !isOpen);
    txt.textContent = isOpen ? "Open" : "Closed";
  }

  function prefillFormsFromProfile() {
    const p = state.profile || {};
    [["cart-name", p.name], ["cart-phone", p.phone], ["cart-address", p.address], ["cart-landmark", p.landmark],
     ["rx-name", p.name], ["rx-phone", p.phone], ["rx-address", p.address], ["rx-landmark", p.landmark],
     ["cb-name", p.name], ["cb-phone", p.phone], ["cb-address", p.address],
     ["prof-name", p.name], ["prof-phone", p.phone], ["prof-address", p.address], ["prof-landmark", p.landmark]
    ].forEach(([id, val]) => {
      const input = document.getElementById(id);
      if (input && val) input.value = val;
    });
  }

  function renderAccountView() {
    const loginForm = document.getElementById("profile-form");
    const acctView = document.getElementById("prof-account-view");
    const c = state.authCustomer;
    if (!c) {
      loginForm.classList.remove("hidden");
      acctView.classList.add("hidden");
      return;
    }
    loginForm.classList.add("hidden");
    acctView.classList.remove("hidden");
    document.getElementById("acct-display-name").textContent = c.name || "Customer";
    document.getElementById("acct-display-phone").textContent = `+91 ${c.phone} • ${c.totalOrders} Order(s)`;
    const pill = document.getElementById("acct-welcome-pill");
    pill.textContent = c.welcome18Available ? "WELCOME18 Ready" : "Normal 15% OFF";
    pill.style.background = c.welcome18Available ? "#fef08a" : "#d1fae5";
    document.getElementById("acct-edit-name").value = c.name || "";
    document.getElementById("acct-edit-address").value = c.address || "";
    document.getElementById("acct-edit-landmark").value = c.landmark || "";

    const listEl = document.getElementById("prof-orders-list");
    document.getElementById("acct-orders-heading").textContent = `Past Medicine Orders (${state.serverOrders.length})`;
    listEl.innerHTML = "";
    if (!state.serverOrders.length) {
      listEl.appendChild(el("div", "empty-state", "Abhi is number par koi order save nahi hai."));
      return;
    }
    state.serverOrders.forEach((ord) => {
      const card = el("div", "order-history-card");
      const meta = el("div", "", `${ord.orderCode} • ${ord.createdAt} • ₹${Math.round(ord.total)}`);
      meta.style.fontSize = "0.74rem";
      meta.style.color = "#0f766e";
      meta.style.fontWeight = "700";
      card.appendChild(meta);
      const itemSummary = ord.items && ord.items.length
        ? ord.items.map((it) => `${it.name} × ${it.qty}`).join(", ")
        : (ord.orderType === "prescription" ? "Prescription (Parcha) Order" : ord.notes || "Callback / Order");
      card.appendChild(el("strong", "", itemSummary));
      if (ord.refillDueDate) {
        const ref = el("small", "", `Day-28 Refill Due: ${ord.refillDueDate}`);
        ref.style.color = "#15803d";
        card.appendChild(ref);
      }
      if (ord.items && ord.items.length) {
        const reBtn = el("button", "btn btn-primary", "Reorder Same Medicines");
        reBtn.type = "button";
        reBtn.style.padding = "0.42rem 0.85rem";
        reBtn.style.fontSize = "0.78rem";
        reBtn.addEventListener("click", () => {
          ord.items.forEach((it) => {
            if (it.id) {
              registerMedicine(it);
              updateCartQty(it.id, Number(it.qty) || 1);
            }
          });
          closeAllPanels(false);
          openCartDrawer();
          showToast("Purani medicines Cart me add ho gayi!");
        });
        card.appendChild(reBtn);
      }
      listEl.appendChild(card);
    });
  }

  async function syncCustomerSession() {
    if (!IS_HTTP || typeof fetch !== "function") return;
    try {
      const resp = await fetch("/api/customer/me");
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && data.authenticated && data.customer) {
        state.authCustomer = data.customer;
        state.serverOrders = data.orders || [];
        state.profile = {
          name: data.customer.name || "",
          phone: data.customer.phone || "",
          address: data.customer.address || "",
          landmark: data.customer.landmark || ""
        };
        saveJson(STORAGE_KEYS.profile, state.profile);
        prefillFormsFromProfile();
        renderAccountView();
      }
    } catch (_) {
      // Ignore network errors
    }
  }

  async function syncFromServer() {
    if (!IS_HTTP || typeof fetch !== "function") return;
    try {
      const resp = await fetch("/api/store-info");
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && data.store && Array.isArray(data.medicines)) {
        cfg = {
          ...cfg,
          ...data.store,
          categories: data.categories || cfg.categories,
          offers: data.offers || cfg.offers,
          bestSellerIds: data.bestSellerIds || cfg.bestSellerIds,
          medicines: data.medicines
        };
        hydrateStoreMeta();
        renderCategories();
        renderBestSellers();
        renderMedicines();
        renderOffers();
        renderCart();
      }
    } catch (_) {
      // Static fallback stays active
    }
  }

  function renderCategories() {
    const grid = document.getElementById("category-grid");
    grid.innerHTML = "";

    cfg.categories.forEach((cat) => {
      const btn = el("button", `cat-tile${state.selectedCategory === cat.id ? " active" : ""}`);
      btn.type = "button";
      btn.dataset.catId = cat.id;
      btn.setAttribute("data-cat-id", cat.id);
      btn.setAttribute("aria-pressed", String(state.selectedCategory === cat.id));

      const iconBox = el("div", "cat-icon-box");
      iconBox.style.backgroundColor = cat.bg;
      if (cat.image) {
        const img = document.createElement("img");
        img.src = cat.image;
        img.alt = cat.label;
        img.loading = "lazy";
        iconBox.appendChild(img);
      } else {
        iconBox.innerHTML = getCategorySvg(cat.id, cat.color);
      }

      const labelWrap = el("div", "cat-label-wrap");
      const label = el("span", "cat-label", cat.label);
      labelWrap.appendChild(label);
      if (cat.id === "Surgical") {
        labelWrap.appendChild(el("span", "cat-sub-mobile", "3M, Romsons, Masks & Dressing Kits • Hospital Grade"));
      }
      btn.append(iconBox, labelWrap);
      btn.addEventListener("click", () => {
        state.selectedCategory = state.selectedCategory === cat.id ? "All" : cat.id;
        renderCategories();
        renderMedicines();
        document.getElementById("catalog").scrollIntoView({ behavior: "smooth", block: "start" });
      });

      grid.appendChild(btn);
    });
  }

  function getDiscountPct(med) {
    if (!med || !(med.mrp > med.price)) return 0;
    return Math.round(((med.mrp - med.price) / med.mrp) * 100);
  }

  function getFilteredMedicines() {
    const q = state.searchQuery.trim().toLowerCase();
    const list = cfg.medicines.filter((med) => {
      const catOk = state.selectedCategory === "All" || med.category === state.selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        med.name.toLowerCase().includes(q) ||
        med.composition.toLowerCase().includes(q) ||
        med.brand.toLowerCase().includes(q) ||
        med.category.toLowerCase().includes(q)
      );
    });
    if (q && state.selectedCategory === "All" && state.serverSearchHits.length > 0) {
      const seen = new Set(list.map((m) => m.name.toLowerCase()));
      state.serverSearchHits.forEach((hit) => {
        if (!seen.has(hit.name.toLowerCase())) {
          seen.add(hit.name.toLowerCase());
          list.push(hit);
        }
      });
    }
    if (state.sortByDiscount) {
      return [...list].sort((a, b) => getDiscountPct(b) - getDiscountPct(a));
    }
    return list;
  }

  function registerMedicine(med) {
    if (med && med.id) state.medCache[med.id] = med;
  }

  function findMedById(medId) {
    return (
      cfg.medicines.find((m) => m.id === medId) ||
      state.medCache[medId] ||
      (state.cart.find((c) => c.id === medId) || {}).snap ||
      null
    );
  }

  function getCartQty(medId) {
    const found = state.cart.find((item) => item.id === medId);
    return found ? found.qty : 0;
  }

  function updateCartQty(medOrId, delta) {
    const med = typeof medOrId === "object" ? medOrId : findMedById(medOrId);
    if (!med) return;
    registerMedicine(med);

    const existing = state.cart.find((item) => item.id === med.id);
    if (!existing && delta > 0) {
      state.cart.push({
        id: med.id,
        qty: 1,
        snap: {
          id: med.id,
          name: med.name,
          pack: med.pack || "",
          price: Number(med.price),
          mrp: Number(med.mrp),
          rx: Boolean(med.rx)
        }
      });
      showToast(`${med.name} cart me add ho gaya`);
    } else if (existing) {
      existing.qty += delta;
      if (existing.qty <= 0) {
        state.cart = state.cart.filter((item) => item.id !== med.id);
      }
    }
    saveJson(STORAGE_KEYS.cart, state.cart);
    syncCartUI();
  }

  function buildProductCard(med) {
    registerMedicine(med);
    const card = el("article", "med-card");
    const discountPct = getDiscountPct(med);
    const imgSrc =
      med.image ||
      (cfg.categoryImages && cfg.categoryImages[med.category]) ||
      "images/prod-medicines.jpg";

    const photoBox = el("div", "med-photo-box");
    const img = document.createElement("img");
    img.src = imgSrc;
    img.alt = med.name;
    img.loading = "lazy";
    photoBox.appendChild(img);

    if (discountPct > 0) {
      photoBox.appendChild(el("span", "discount-ribbon", `${discountPct}% OFF`));
    }
    const rxBadge = el("span", `badge ${med.rx ? "badge-rx" : "badge-otc"}`, med.rx ? "Rx" : "OTC");
    photoBox.appendChild(rxBadge);

    const infoBody = el("div", "med-info-body");
    const title = el("h3", "med-name", med.name);
    const comp = el("p", "med-comp", med.composition);
    const pack = el("p", "med-pack", `${med.pack} • ${med.brand}`);
    infoBody.append(title, comp, pack);

    const bottom = el("div", "med-bottom");
    const priceRow = el("div", "price-row");
    priceRow.appendChild(el("span", "price-now", `₹${med.price}`));
    if (med.mrp > med.price) {
      priceRow.appendChild(el("span", "price-mrp", `₹${med.mrp}`));
    }
    if (discountPct > 0) {
      priceRow.appendChild(el("span", "price-off", `${discountPct}% OFF`));
    }

    const qty = getCartQty(med.id);
    let actionControl;
    if (qty === 0) {
      actionControl = el("button", "btn-add", "+ Add to Cart");
      actionControl.type = "button";
      actionControl.addEventListener("click", () => updateCartQty(med, 1));
    } else {
      actionControl = el("div", "qty-stepper");
      const minus = el("button", "", "−");
      minus.type = "button";
      minus.setAttribute("aria-label", `Decrease ${med.name}`);
      minus.addEventListener("click", () => updateCartQty(med, -1));

      const qtySpan = el("span", "", String(qty));
      const plus = el("button", "", "+");
      plus.type = "button";
      plus.setAttribute("aria-label", `Increase ${med.name}`);
      plus.addEventListener("click", () => updateCartQty(med, 1));

      actionControl.append(minus, qtySpan, plus);
    }

    bottom.append(priceRow, actionControl);
    card.append(photoBox, infoBody, bottom);
    card.style.cursor = "pointer";
    card.addEventListener("click", (e) => {
      if (e.target && typeof e.target.closest === "function" && e.target.closest("button")) return;
      openMedDetail(med);
    });
    return card;
  }

  function renderBestSellers() {
    const strip = document.getElementById("bestseller-strip");
    if (!strip) return;
    strip.innerHTML = "";
    const ids = cfg.bestSellerIds || [];
    const items = ids.map((id) => cfg.medicines.find((m) => m.id === id)).filter(Boolean);
    const list = items.length ? items : cfg.medicines.slice(0, 10);
    list.forEach((med) => strip.appendChild(buildProductCard(med)));
  }

  function renderMedicines() {
    const grid = document.getElementById("medicine-grid");
    const countEl = document.getElementById("catalog-count");
    const filterBar = document.getElementById("active-filter-bar");
    const filterLabel = document.getElementById("active-filter-label");

    const list = getFilteredMedicines();
    countEl.textContent = `${list.length} items`;

    if (state.selectedCategory !== "All") {
      filterBar.classList.remove("hidden");
      filterLabel.textContent = `Category: ${state.selectedCategory}`;
    } else {
      filterBar.classList.add("hidden");
    }

    grid.innerHTML = "";

    if (list.length === 0) {
      const empty = el("div", "empty-state");
      const title = el("strong", "", "Koi matching medicine nahi mili.");
      const desc = el("p", "", "Aap seedha doctor ka parcha upload karke ya callback maangkar dawai order kar sakte hain.");
      desc.style.color = "#475569";
      desc.style.fontSize = "0.85rem";
      const btn = el("button", "btn btn-primary", "Upload Prescription / Order");
      btn.type = "button";
      btn.addEventListener("click", () => openModal("rx-modal"));
      empty.append(title, desc, btn);
      grid.appendChild(empty);
      return;
    }

    list.forEach((med) => grid.appendChild(buildProductCard(med)));
  }

  function renderOffers() {
    const grid = document.getElementById("offers-grid");
    grid.innerHTML = "";

    cfg.offers.forEach((offer, idx) => {
      const card = el("div", `offer-card offer-variant-${idx % 3}`);
      const top = el("div");
      const badge = el("span", "offer-badge", offer.badge);
      const title = el("h3", "", offer.title);
      const desc = el("p", "", offer.desc);
      top.append(badge, title, desc);

      const btn = el("button", "offer-cta-btn", "Shop Offer →");
      btn.type = "button";
      btn.addEventListener("click", () => {
        state.selectedCategory = offer.filterCategory || "All";
        renderCategories();
        renderMedicines();
        document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
      });

      card.append(top, btn);
      grid.appendChild(card);
    });
  }

  function calculateCartTotals() {
    let subtotal = 0;
    let mrpTotal = 0;
    const detailedItems = [];

    state.cart.forEach((entry) => {
      const qty = Math.max(0, Math.floor(Number(entry && entry.qty) || 0));
      if (!qty) return;
      const med = findMedById(entry.id) || entry.snap;
      if (!med) return;
      const lineTotal = med.price * qty;
      subtotal += lineTotal;
      mrpTotal += med.mrp * qty;
      detailedItems.push({ ...med, qty, lineTotal });
    });

    const savings = Math.max(0, mrpTotal - subtotal);
    const delivery = subtotal === 0 || subtotal >= cfg.delivery.freeAbove ? 0 : cfg.delivery.fee;
    // NON-STACKING MRP SHIFT: upgrade <18% OFF items straight from 15% OFF to Flat 18% OFF MRP.
    // Items already >=18% OFF (e.g., Surgical 30% OFF) keep their better store price with ₹0 extra.
    let promoDiscount = 0;
    if (state.couponCode === "WELCOME18" && subtotal > 0) {
      detailedItems.forEach((item) => {
        const mrpVal = Number(item.mrp) || 0;
        const priceVal = Number(item.price) || 0;
        if (mrpVal > 0 && item.qty > 0) {
          const target18 = Math.round(mrpVal * 0.82);
          if (priceVal > target18) {
            promoDiscount += (priceVal - target18) * item.qty;
          }
        }
      });
    }
    const total = Math.max(0, subtotal - promoDiscount) + delivery;
    return { detailedItems, subtotal, savings, delivery, promoDiscount, total };
  }

  function applyCouponCode(rawCode) {
    const code = (rawCode || "").trim().toUpperCase();
    const statusEl = document.getElementById("coupon-status-text");
    const inputEl = document.getElementById("coupon-input");
    if (!code) {
      state.couponCode = "";
      if (statusEl) {
        statusEl.style.color = "#475569";
        statusEl.textContent = "15% OFF items upgrade to Flat 18% OFF MRP • 1× per mobile";
      }
      renderCart();
      return;
    }
    if (code === "WELCOME18") {
      state.couponCode = "WELCOME18";
      if (inputEl) inputEl.value = "WELCOME18";
      if (statusEl) {
        statusEl.style.color = "#15803d";
        statusEl.textContent = "WELCOME18 Active: 15% → 18% OFF MRP (No double discount • 1× per mobile)";
      }
      renderCart();
      showToast("WELCOME18 applied! (15% → 18% OFF MRP)");
    } else {
      state.couponCode = "";
      if (statusEl) {
        statusEl.style.color = "#dc2626";
        statusEl.textContent = "Valid code: WELCOME18 (15% → 18% first order upgrade)";
      }
      renderCart();
    }
  }

  function renderCart() {
    const totalCount = state.cart.reduce((sum, x) => sum + x.qty, 0);
    document.getElementById("cart-badge").textContent = String(totalCount);

    const listEl = document.getElementById("cart-items-list");
    const couponBox = document.getElementById("cart-coupon-box");
    const sumBox = document.getElementById("cart-summary-box");
    const formEl = document.getElementById("cart-checkout-form");
    const footerEl = document.getElementById("cart-footer");

    const { detailedItems, subtotal, savings, delivery, promoDiscount, total } = calculateCartTotals();
    listEl.innerHTML = "";

    if (detailedItems.length === 0) {
      if (couponBox) couponBox.classList.add("hidden");
      sumBox.classList.add("hidden");
      formEl.classList.add("hidden");
      footerEl.classList.add("hidden");

      const empty = el("div", "empty-state");
      empty.appendChild(el("strong", "", "Aapka cart abhi khaali hai."));
      const p = el("p", "", "Medicines add karein ya seedha Prescription upload karein.");
      p.style.fontSize = "0.84rem";
      p.style.color = "#475569";
      empty.appendChild(p);
      listEl.appendChild(empty);
      return;
    }

    if (couponBox) couponBox.classList.remove("hidden");
    sumBox.classList.remove("hidden");
    formEl.classList.remove("hidden");
    footerEl.classList.remove("hidden");

    detailedItems.forEach((item) => {
      const row = el("div", "cart-item");
      const info = el("div");
      info.appendChild(el("strong", "", item.name));
      const sub = el("div", "", `₹${item.price} x ${item.qty} = ₹${item.lineTotal}`);
      sub.style.fontSize = "0.78rem";
      sub.style.color = "#475569";
      info.appendChild(sub);

      const stepper = el("div", "qty-stepper");
      const minus = el("button", "", "−");
      minus.type = "button";
      minus.addEventListener("click", () => updateCartQty(item.id, -1));
      const qtyTxt = el("span", "", String(item.qty));
      const plus = el("button", "", "+");
      plus.type = "button";
      plus.addEventListener("click", () => updateCartQty(item.id, 1));
      stepper.append(minus, qtyTxt, plus);

      row.append(info, stepper);
      listEl.appendChild(row);
    });

    document.getElementById("sum-subtotal").textContent = `₹${subtotal}`;
    document.getElementById("sum-savings").textContent = `−₹${savings}`;
    const discRow = document.getElementById("sum-discount-row");
    const discVal = document.getElementById("sum-discount");
    if (discRow && discVal) {
      if (promoDiscount > 0) {
        discRow.classList.remove("hidden");
        discVal.textContent = `−₹${promoDiscount}`;
      } else {
        discRow.classList.add("hidden");
      }
    }
    document.getElementById("sum-delivery").textContent = delivery === 0 ? "FREE" : `₹${delivery}`;
    document.getElementById("sum-total").textContent = `₹${total}`;
  }

  let activeDetailMed = null;
  let lastSearchPayload = null;
  let searchDebounce = null;

  function buildQtyActionControl(med) {
    const qty = getCartQty(med.id);
    if (qty === 0) {
      const btn = el("button", "btn btn-primary", "+ Add to Cart");
      btn.type = "button";
      btn.addEventListener("click", () => updateCartQty(med, 1));
      return btn;
    }
    const stepper = el("div", "qty-stepper");
    const minus = el("button", "", "−");
    minus.type = "button";
    minus.addEventListener("click", () => updateCartQty(med, -1));
    const qtySpan = el("span", "", String(qty));
    const plus = el("button", "", "+");
    plus.type = "button";
    plus.addEventListener("click", () => updateCartQty(med, 1));
    stepper.append(minus, qtySpan, plus);
    return stepper;
  }

  function renderDetailModal(detail) {
    activeDetailMed = detail;
    registerMedicine(detail);

    const imgSrc =
      detail.image ||
      (cfg.categoryImages && cfg.categoryImages[detail.category]) ||
      "images/prod-medicines.jpg";
    document.getElementById("detail-img").src = imgSrc;
    document.getElementById("detail-name").textContent = detail.name;
    document.getElementById("detail-brand").textContent = detail.brand ? `By ${detail.brand}` : "";
    document.getElementById("detail-pack").textContent = detail.pack || "";
    document.getElementById("detail-comp").textContent = detail.composition || "Standard Composition";

    const rxBadge = document.getElementById("detail-rx-badge");
    rxBadge.className = `badge ${detail.rx ? "badge-rx" : "badge-otc"}`;
    rxBadge.textContent = detail.rx ? "Rx Required" : "OTC";

    const pct = getDiscountPct(detail);
    const offBadge = document.getElementById("detail-off-badge");
    if (pct > 0) {
      offBadge.textContent = `${pct}% OFF`;
      offBadge.classList.remove("hidden");
    } else {
      offBadge.classList.add("hidden");
    }

    document.getElementById("detail-price").textContent = `₹${detail.price}`;
    const mrpEl = document.getElementById("detail-mrp");
    if (detail.mrp > detail.price) {
      mrpEl.textContent = `MRP ₹${detail.mrp}`;
      mrpEl.classList.remove("hidden");
    } else {
      mrpEl.classList.add("hidden");
    }
    document.getElementById("detail-price-note").textContent = detail.isReference
      ? "Indicative Store Offer • Free Home Delivery (Rate Pharmacist confirm karenge)"
      : "In-Stock Ready • Free Home Delivery";

    const actWrap = document.getElementById("detail-cart-action");
    actWrap.innerHTML = "";
    actWrap.appendChild(buildQtyActionControl(detail));

    const subsWrap = document.getElementById("detail-subs-wrap");
    const subsList = document.getElementById("detail-subs-list");
    subsList.innerHTML = "";
    const subs = detail.substitutes || [];
    if (subs.length > 0) {
      subsWrap.classList.remove("hidden");
      subs.forEach((sub) => {
        registerMedicine(sub);
        const row = el("div", "sub-item");
        const left = el("div");
        left.append(
          el("strong", "", sub.name),
          el("div", "", `${sub.brand || ""} • ${sub.pack || ""}`)
        );
        left.children[1].style.fontSize = "0.72rem";
        left.children[1].style.color = "#64748b";
        const right = el("strong", "", `₹${sub.price}`);
        right.style.color = "#0f766e";
        row.append(left, right);
        row.addEventListener("click", () => openMedDetail(sub));
        subsList.appendChild(row);
      });
    } else {
      subsWrap.classList.add("hidden");
    }
  }

  async function openMedDetail(medOrId) {
    hideSearchDropdown();
    const base = typeof medOrId === "object" ? medOrId : findMedById(medOrId);
    if (base) {
      renderDetailModal(base);
      openModal("med-detail-modal");
    }
    const targetId = typeof medOrId === "object" ? medOrId.id : medOrId;
    if (!IS_HTTP || typeof fetch !== "function" || !targetId) return;
    try {
      const resp = await fetch(`/api/medicines/detail/${encodeURIComponent(targetId)}`);
      if (!resp.ok) return;
      const full = await resp.json();
      if (full && full.id) renderDetailModal(full);
    } catch (_) {
      // Keep base info visible
    }
  }

  function hideSearchDropdown() {
    const dd = document.getElementById("search-dropdown");
    if (dd) dd.classList.add("hidden");
  }

  function renderSearchDropdown(storeHits, refHits, query) {
    lastSearchPayload = { storeHits, refHits, query };
    const dd = document.getElementById("search-dropdown");
    if (!dd) return;
    const cleanQ = (query || "").trim();
    if (!cleanQ) {
      dd.classList.add("hidden");
      return;
    }

    dd.innerHTML = "";
    dd.classList.remove("hidden");

    const topBar = el("div", "sd-section-title");
    topBar.style.display = "flex";
    topBar.style.justifyContent = "space-between";
    topBar.style.alignItems = "center";
    topBar.appendChild(el("span", "", `Search: "${cleanQ}"`));
    const closeDd = el("button", "sd-add-btn", "Close ✕");
    closeDd.type = "button";
    closeDd.addEventListener("click", (e) => {
      e.stopPropagation();
      hideSearchDropdown();
    });
    topBar.appendChild(closeDd);
    dd.appendChild(topBar);

    const appendGroup = (titleText, items) => {
      if (!items || items.length === 0) return;
      dd.appendChild(el("div", "sd-section-title", titleText));
      items.forEach((med) => {
        registerMedicine(med);
        const pct = getDiscountPct(med);
        const row = el("div", "sd-row");
        row.setAttribute("role", "option");

        const left = el("div", "sd-left");
        const img = document.createElement("img");
        img.className = "sd-thumb";
        img.src = med.image || (cfg.categoryImages && cfg.categoryImages[med.category]) || "images/prod-medicines.jpg";
        img.alt = med.name;

        const info = el("div", "sd-info");
        info.appendChild(el("strong", "", med.name));
        if (med.composition) info.appendChild(el("div", "sd-salt", med.composition));
        info.appendChild(el("div", "sd-meta", `${med.pack || ""}${med.brand ? " • " + med.brand : ""}`));
        left.append(img, info);

        const right = el("div", "sd-right");
        const priceEl = el("div", "sd-price");
        priceEl.textContent = `₹${med.price}`;
        if (pct > 0) {
          priceEl.appendChild(el("span", "sd-off", `${pct}% OFF`));
        }

        const qty = getCartQty(med.id);
        const addBtn = el("button", "sd-add-btn", qty > 0 ? `Added (${qty})` : "+ Add");
        addBtn.type = "button";
        addBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          updateCartQty(med, 1);
        });
        right.append(priceEl, addBtn);

        row.append(left, right);
        row.addEventListener("click", () => openMedDetail(med));
        dd.appendChild(row);
      });
    };

    appendGroup("Kanha Store Ready Stock", storeHits);
    appendGroup("All Indian Medicines & Variants (2.46L+)", refHits);

    if (storeHits.length === 0 && refHits.length === 0) {
      const emptyRow = el("div", "sd-row");
      emptyRow.style.cursor = "default";
      emptyRow.appendChild(el("span", "", `"${cleanQ}" ke liye koi exact match nahi mila — Parcha ya Callback se order karein.`));
      dd.appendChild(emptyRow);
    }

    const footer = el("div", "sd-footer");
    footer.appendChild(el("span", "", "Exact variant ya parcha bhejna hai?"));
    const reqBtn = el("button", "sd-add-btn", "Upload Parcha / Request →");
    reqBtn.type = "button";
    reqBtn.addEventListener("click", () => {
      hideSearchDropdown();
      const notesEl = document.getElementById("rx-notes");
      if (notesEl) notesEl.value = `Required Medicine: ${cleanQ}`;
      openModal("rx-modal");
    });
    footer.appendChild(reqBtn);
    dd.appendChild(footer);
  }

  async function performLiveSearch(query) {
    const cleanQ = (query || "").trim();
    if (!cleanQ) {
      state.serverSearchHits = [];
      hideSearchDropdown();
      renderMedicines();
      return;
    }

    const qLow = cleanQ.toLowerCase();
    const localHits = cfg.medicines.filter((med) =>
      med.name.toLowerCase().includes(qLow) ||
      med.composition.toLowerCase().includes(qLow) ||
      med.brand.toLowerCase().includes(qLow) ||
      med.category.toLowerCase().includes(qLow)
    ).slice(0, 6);

    renderSearchDropdown(localHits, [], cleanQ);

    if (!IS_HTTP || typeof fetch !== "function" || cleanQ.length < 2) return;
    try {
      const resp = await fetch(`/api/medicines/search?q=${encodeURIComponent(cleanQ)}&limit=10`);
      if (!resp.ok) return;
      const data = await resp.json();
      if (state.searchQuery.trim() === cleanQ) {
        state.serverSearchHits = data.refResults || [];
        renderSearchDropdown(data.storeResults || localHits, state.serverSearchHits, cleanQ);
        renderMedicines();
      }
    } catch (_) {
      // Keep local hits rendered
    }
  }

  function syncCartUI() {
    renderBestSellers();
    renderMedicines();
    renderCart();
    if (activeDetailMed && document.getElementById("med-detail-modal").classList.contains("open")) {
      const actWrap = document.getElementById("detail-cart-action");
      if (actWrap) {
        actWrap.innerHTML = "";
        actWrap.appendChild(buildQtyActionControl(activeDetailMed));
      }
    }
    if (lastSearchPayload && !document.getElementById("search-dropdown").classList.contains("hidden")) {
      renderSearchDropdown(lastSearchPayload.storeHits, lastSearchPayload.refHits, lastSearchPayload.query);
    }
  }

  // Modal & Drawer Management
  let lastTriggerEl = null;

  function blurIfInsidePanel(panel) {
    const active = document.activeElement;
    if (active && panel && typeof panel.contains === "function" && panel.contains(active)) {
      if (typeof active.blur === "function") active.blur();
    }
  }

  function closeAllPanels(restoreFocus = true) {
    const drawer = document.getElementById("cart-drawer");
    blurIfInsidePanel(drawer);
    document.querySelectorAll(".modal").forEach((m) => blurIfInsidePanel(m));

    document.getElementById("backdrop").classList.remove("open");
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    document.querySelectorAll(".modal").forEach((m) => {
      m.classList.remove("open");
      m.setAttribute("aria-hidden", "true");
    });

    if (restoreFocus && lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
      lastTriggerEl = null;
    }
  }

  function openCartDrawer() {
    const trigger = document.activeElement;
    closeAllPanels(false);
    lastTriggerEl = trigger;
    document.getElementById("backdrop").classList.add("open");
    const drawer = document.getElementById("cart-drawer");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
  }

  function openModal(id) {
    const trigger = document.activeElement;
    closeAllPanels(false);
    lastTriggerEl = trigger;
    if (id === "orders-modal") renderOrdersHistory();
    document.getElementById("backdrop").classList.add("open");
    const modal = document.getElementById(id);
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function showSuccessModal({ code, desc, refillDueDate, whatsappUrl }) {
    document.getElementById("success-code").textContent = code;
    document.getElementById("success-desc").textContent = desc;
    const refillEl = document.getElementById("success-refill-note");
    if (refillDueDate) {
      refillEl.textContent = `28-Day Refill Reminder Active: ${refillDueDate} ko follow-up alert set ho gaya hai.`;
      refillEl.classList.remove("hidden");
    } else {
      refillEl.classList.add("hidden");
    }
    const waBtn = document.getElementById("success-wa-btn");
    if (whatsappUrl) {
      waBtn.href = whatsappUrl;
      waBtn.classList.remove("hidden");
    } else {
      waBtn.classList.add("hidden");
    }
    openModal("success-modal");
  }

  function buildCartMessage() {
    const form = document.getElementById("cart-checkout-form");
    if (!form.reportValidity()) return null;

    const name = document.getElementById("cart-name").value.trim();
    const phone = document.getElementById("cart-phone").value.trim();
    const address = document.getElementById("cart-address").value.trim();
    const payment = document.getElementById("cart-payment").value;
    const notes = document.getElementById("cart-notes").value.trim();
    const monthly = document.getElementById("cart-course-monthly").checked;

    const { detailedItems, subtotal, delivery, total } = calculateCartTotals();
    const hasRx = detailedItems.some((i) => i.rx);

    const lines = [
      `*New Medicine Order — ${cfg.storeName}*`,
      `Customer: ${name}`,
      `Mobile: ${phone}`,
      `Address: ${address}`,
      `Payment: ${payment}`,
      "",
      "*Ordered Items:*"
    ];
    detailedItems.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.name} (${item.pack}) x ${item.qty} = ₹${item.lineTotal}${item.rx ? " [Rx]" : ""}`);
    });
    lines.push("");
    lines.push(`Subtotal: ₹${subtotal}`);
    lines.push(`Delivery: ${delivery === 0 ? "FREE" : "₹" + delivery}`);
    lines.push(`*Total Payable: ₹${total}*`);
    if (monthly) lines.push("Course: 30-Day Monthly Regular Medicine (Day-28 Reminder)");
    if (hasRx) lines.push("Note: Isme Rx medicines hain, main doctor ka parcha WhatsApp par bhej raha hu.");
    if (notes) lines.push(`Instructions: ${notes}`);

    return {
      text: lines.join("\n"),
      summaryTitle: `${detailedItems.length} Medicine(s) • ₹${total}`,
      customer: { name, phone, address },
      items: detailedItems.map((i) => ({ id: i.id, qty: i.qty })),
      payment,
      notes,
      courseDays: monthly ? 30 : 0
    };
  }

  function buildRxMessage() {
    const form = document.getElementById("rx-form");
    if (!form.reportValidity()) return null;

    const name = document.getElementById("rx-name").value.trim();
    const phone = document.getElementById("rx-phone").value.trim();
    const address = document.getElementById("rx-address").value.trim();
    const notes = document.getElementById("rx-notes").value.trim();
    const monthly = document.getElementById("rx-course-monthly").checked;
    const fileNote = state.rxFile
      ? `Attached File: ${state.rxFile.name}`
      : "Prescription photo WhatsApp chat me send kar raha hu.";

    const lines = [
      `*Prescription Order — ${cfg.storeName}*`,
      `Patient: ${name}`,
      `Mobile: ${phone}`,
      `Address: ${address}`,
      fileNote
    ];
    if (monthly) lines.push("Course: 30-Day Monthly Regular Medicine (Day-28 Reminder)");
    if (notes) lines.push(`Notes: ${notes}`);

    return {
      text: lines.join("\n"),
      summaryTitle: state.rxFile ? `Prescription: ${state.rxFile.name}` : "Prescription Order",
      customer: { name, phone, address },
      notes,
      courseDays: monthly ? 30 : 0
    };
  }

  function recordOrderLocal(summaryTitle, whatsappMessage, customer, orderCode) {
    if (customer && customer.name) {
      state.profile = {
        name: customer.name,
        phone: customer.phone,
        address: customer.address
      };
      saveJson(STORAGE_KEYS.profile, state.profile);
      prefillFormsFromProfile();
    }

    const entry = {
      id: orderCode || ("ORD-" + Date.now().toString().slice(-6)),
      date: new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
      summary: summaryTitle,
      message: whatsappMessage
    };
    state.orders.unshift(entry);
    state.orders = state.orders.slice(0, 15);
    saveJson(STORAGE_KEYS.orders, state.orders);
  }

  function openWhatsAppWithOrder(payload) {
    const cleanWa = String(cfg.whatsappNumber).replace(/[^\d]/g, "");
    const url = `https://wa.me/${cleanWa}?text=${encodeURIComponent(payload.text)}`;
    recordOrderLocal(payload.summaryTitle, payload.text, payload.customer);
    window.open(url, "_blank", "noopener");
    showToast("WhatsApp order ready hai!");
  }

  async function submitCartToBackend() {
    const payload = buildCartMessage();
    if (!payload) return;

    if (!IS_HTTP || typeof fetch !== "function") {
      openWhatsAppWithOrder(payload);
      return;
    }

    const btn = document.getElementById("cart-submit-btn");
    btn.disabled = true;
    try {
      const fd = new FormData();
      fd.append("customer_name", payload.customer.name);
      fd.append("phone", payload.customer.phone);
      fd.append("address", payload.customer.address);
      fd.append("landmark", (document.getElementById("cart-landmark") && document.getElementById("cart-landmark").value.trim()) || "");
      fd.append("order_type", "cart");
      fd.append("payment_method", payload.payment);
      fd.append("items_json", JSON.stringify(payload.items));
      fd.append("notes", payload.notes);
      fd.append("ad_source", state.utm.ad_source);
      fd.append("utm_campaign", state.utm.utm_campaign);
      fd.append("course_days", String(payload.courseDays));
      fd.append("coupon_code", state.couponCode || "");
      fd.append("customer_pin", (document.getElementById("cart-pin") && document.getElementById("cart-pin").value.trim()) || "");

      const resp = await fetch("/api/orders", { method: "POST", body: fd });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data.detail || "Please valid details check karein.";
        if (msg.toUpperCase().includes("WELCOME18")) {
          applyCouponCode("");
          const st = document.getElementById("coupon-status-text");
          if (st) {
            st.style.color = "#dc2626";
            st.textContent = msg;
          }
        }
        showToast(msg);
        return;
      }

      recordOrderLocal(payload.summaryTitle, payload.text, payload.customer, data.order.order_code);
      state.cart = [];
      state.couponCode = "";
      const cInp = document.getElementById("coupon-input");
      if (cInp) cInp.value = "";
      saveJson(STORAGE_KEYS.cart, state.cart);
      syncCartUI();
      syncCustomerSession();
      showSuccessModal({
        code: `Order ID: ${data.order.order_code}`,
        desc: `Aapka order (${payload.summaryTitle}) store par save ho gaya hai! Delivery staff jald hi ${payload.customer.phone} par call karega.`,
        refillDueDate: data.order.refill_due_date,
        whatsappUrl: data.whatsappUrl
      });
    } catch (_) {
      showToast("Network slow hai — kripya 'Place Free Delivery Order' dobara dabayein (ya WhatsApp button use karein).");
    } finally {
      btn.disabled = false;
    }
  }

  async function submitRxToBackend() {
    const payload = buildRxMessage();
    if (!payload) return;

    if (!IS_HTTP || typeof fetch !== "function") {
      openWhatsAppWithOrder(payload);
      closeAllPanels(true);
      return;
    }

    const btn = document.getElementById("rx-submit-btn");
    btn.disabled = true;
    try {
      const fd = new FormData();
      fd.append("customer_name", payload.customer.name);
      fd.append("phone", payload.customer.phone);
      fd.append("address", payload.customer.address);
      fd.append("landmark", (document.getElementById("rx-landmark") && document.getElementById("rx-landmark").value.trim()) || "");
      fd.append("order_type", "prescription");
      fd.append("items_json", "[]");
      fd.append("notes", payload.notes);
      fd.append("ad_source", state.utm.ad_source);
      fd.append("utm_campaign", state.utm.utm_campaign);
      fd.append("course_days", String(payload.courseDays));
      fd.append("coupon_code", state.couponCode || "");
      if (state.rxFile) fd.append("rx_file", state.rxFile);

      const resp = await fetch("/api/orders", { method: "POST", body: fd });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.detail || "Valid mobile number aur parcha check karein.");
        return;
      }

      recordOrderLocal(payload.summaryTitle, payload.text, payload.customer, data.order.order_code);
      clearRxFile();
      showSuccessModal({
        code: `Order ID: ${data.order.order_code}`,
        desc: "Aapka prescription (parcha) store par safely save ho gaya hai! Hamare pharmacist rate confirm karke jald call karenge.",
        refillDueDate: data.order.refill_due_date,
        whatsappUrl: data.whatsappUrl
      });
    } catch (_) {
      openWhatsAppWithOrder(payload);
      closeAllPanels(true);
    } finally {
      btn.disabled = false;
    }
  }

  async function submitCallbackLead() {
    const name = document.getElementById("cb-name").value.trim();
    const phone = document.getElementById("cb-phone").value.trim();
    const address = document.getElementById("cb-address").value.trim();
    const monthly = document.getElementById("cb-monthly").checked;

    if (!IS_HTTP || typeof fetch !== "function") {
      const cleanWa = String(cfg.whatsappNumber).replace(/[^\d]/g, "");
      const txt = `Call Back Request — ${cfg.storeName}\nName: ${name}\nPhone: ${phone}\nArea: ${address}`;
      window.open(`https://wa.me/${cleanWa}?text=${encodeURIComponent(txt)}`, "_blank", "noopener");
      return;
    }

    const btn = document.getElementById("cb-submit-btn");
    btn.disabled = true;
    try {
      const resp = await fetch("/api/leads/callback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: name,
          phone,
          address,
          course_days: monthly ? 30 : 0,
          ad_source: state.utm.ad_source,
          utm_campaign: state.utm.utm_campaign
        })
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.detail || "Valid 10-digit mobile number daalein.");
        return;
      }

      recordOrderLocal("Quick Callback Request", `Callback for ${name} (${phone})`, { name, phone, address }, data.order.order_code);
      document.getElementById("cb-monthly").checked = false;
      const cleanWa = String(cfg.whatsappNumber).replace(/[^\d]/g, "");
      const waMsg = encodeURIComponent(`Namaste ${cfg.storeName}! Maine callback request (${data.order.order_code}) bheji hai.`);
      showSuccessModal({
        code: `Callback ID: ${data.order.order_code}`,
        desc: `Dhanyawad ${name} ji! Store se 10 minute me ${phone} par call aayega.`,
        refillDueDate: data.order.refill_due_date,
        whatsappUrl: `https://wa.me/${cleanWa}?text=${waMsg}`
      });
    } catch (_) {
      showToast("Network issue — please direct WhatsApp button use karein.");
    } finally {
      btn.disabled = false;
    }
  }

  async function copyOrderText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast("Order details copy ho gayi!");
        return;
      }
    } catch (_) {
      // Fallback
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    showToast("Order details copy ho gayi!");
  }

  function renderOrdersHistory() {
    const body = document.getElementById("orders-list-body");
    body.innerHTML = "";

    if (state.authCustomer && state.serverOrders.length > 0) {
      state.serverOrders.forEach((ord) => {
        const card = el("div", "order-history-card");
        const top = el("div", "", `${ord.orderCode} • ${ord.createdAt} • ₹${Math.round(ord.total)}`);
        top.style.fontSize = "0.74rem";
        top.style.color = "#0f766e";
        top.style.fontWeight = "700";
        const itemSummary = ord.items && ord.items.length
          ? ord.items.map((it) => `${it.name} × ${it.qty}`).join(", ")
          : (ord.orderType === "prescription" ? "Prescription (Parcha) Order" : ord.notes || "Order");
        card.append(top, el("strong", "", itemSummary));
        if (ord.items && ord.items.length) {
          const btn = el("button", "btn btn-primary", "Reorder Same Medicines");
          btn.type = "button";
          btn.addEventListener("click", () => {
            ord.items.forEach((it) => {
              if (it.id) {
                registerMedicine(it);
                updateCartQty(it.id, Number(it.qty) || 1);
              }
            });
            closeAllPanels(false);
            openCartDrawer();
          });
          card.appendChild(btn);
        }
        body.appendChild(card);
      });
      return;
    }

    if (!state.orders || state.orders.length === 0) {
      const empty = el("div", "empty-state");
      empty.appendChild(el("strong", "", "Abhi tak koi order place nahi hua hai."));
      const p = el("p", "", "Jab aap medicine, parcha, ya callback order bhejenge, to uski history yahan save ho jayegi.");
      p.style.fontSize = "0.82rem";
      p.style.color = "#475569";
      empty.appendChild(p);
      body.appendChild(empty);
      return;
    }

    state.orders.forEach((ord) => {
      const card = el("div", "order-history-card");
      const top = el("div", "", `${ord.id} • ${ord.date}`);
      top.style.fontSize = "0.74rem";
      top.style.color = "#64748b";
      const title = el("strong", "", ord.summary);
      const btn = el("button", "btn btn-whatsapp", "Re-order on WhatsApp");
      btn.type = "button";
      btn.addEventListener("click", () => {
        const cleanWa = String(cfg.whatsappNumber).replace(/[^\d]/g, "");
        window.open(`https://wa.me/${cleanWa}?text=${encodeURIComponent(ord.message)}`, "_blank", "noopener");
      });
      card.append(top, title, btn);
      body.appendChild(card);
    });
  }

  function handleRxFile(file) {
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    if (!isImage && !isPdf) {
      showToast("Sirf JPG/PNG image ya PDF file upload karein.");
      return;
    }
    if (file.size > MAX_RX_SIZE_BYTES) {
      showToast("File size 10 MB se kam hona chahiye.");
      return;
    }

    if (state.rxPreviewUrl) {
      URL.revokeObjectURL(state.rxPreviewUrl);
      state.rxPreviewUrl = null;
    }

    state.rxFile = file;
    const previewBox = document.getElementById("rx-preview-box");
    const imgEl = document.getElementById("rx-preview-img");
    const pdfEl = document.getElementById("rx-pdf-badge");

    document.getElementById("rx-file-name").textContent = file.name;
    document.getElementById("rx-file-size").textContent = `${(file.size / 1024).toFixed(1)} KB`;
    previewBox.classList.remove("hidden");

    if (isImage) {
      state.rxPreviewUrl = URL.createObjectURL(file);
      imgEl.src = state.rxPreviewUrl;
      imgEl.classList.remove("hidden");
      pdfEl.classList.add("hidden");
    } else {
      imgEl.classList.add("hidden");
      pdfEl.classList.remove("hidden");
    }
  }

  function clearRxFile() {
    if (state.rxPreviewUrl) {
      URL.revokeObjectURL(state.rxPreviewUrl);
      state.rxPreviewUrl = null;
    }
    state.rxFile = null;
    document.getElementById("rx-file-input").value = "";
    document.getElementById("rx-preview-box").classList.add("hidden");
  }

  function bindEvents() {
    const searchInput = document.getElementById("search-input");
    const clearSearchBtn = document.getElementById("clear-search-btn");

    const ADMIN_KEY_HASHES = new Set([
      "c0ee8daa7e247b16c313fd2fd011ccfa6a3e3f77c93577def66c5aa9e577f443",
      "67a7bd6639902e75ea0ee5bf6483ff6b19bc3a3d9665716590f24e7f3ccf3d5f"
    ]);

    async function checkAdminShortcut(raw) {
      const normalized = (raw || "").trim().toLowerCase();
      if (normalized.length < 8 || normalized.length > 16) return false;
      if (!window.crypto || !window.crypto.subtle) return false;
      try {
        const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
        const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
        if (ADMIN_KEY_HASHES.has(hex)) {
          searchInput.value = "";
          state.searchQuery = "";
          hideSearchDropdown();
          window.location.href = "/admin";
          return true;
        }
      } catch (_err) {
        return false;
      }
      return false;
    }

    searchInput.addEventListener("input", () => {
      const rawVal = searchInput.value;
      checkAdminShortcut(rawVal);
      state.searchQuery = rawVal;
      clearSearchBtn.classList.toggle("hidden", !state.searchQuery);
      if (!state.searchQuery.trim()) state.serverSearchHits = [];
      renderMedicines();
      clearTimeout(searchDebounce);
      const q = state.searchQuery;
      if (!q.trim()) {
        hideSearchDropdown();
      } else {
        searchDebounce = setTimeout(() => performLiveSearch(q), 180);
      }
    });

    document.getElementById("search-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = searchInput.value.trim();
      if (!q) return;
      if (await checkAdminShortcut(q)) return;
      await performLiveSearch(q);
      hideSearchDropdown();
      if (typeof searchInput.blur === "function") searchInput.blur();
      document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
    });

    searchInput.addEventListener("focus", () => {
      if (state.searchQuery.trim()) performLiveSearch(state.searchQuery);
    });

    clearSearchBtn.addEventListener("click", () => {
      searchInput.value = "";
      state.searchQuery = "";
      state.serverSearchHits = [];
      clearSearchBtn.classList.add("hidden");
      hideSearchDropdown();
      renderMedicines();
      searchInput.focus();
    });

    document.getElementById("welcome-shop-btn").addEventListener("click", () => {
      applyCouponCode("WELCOME18");
      if (state.cart.length > 0) {
        openCartDrawer();
      } else {
        document.getElementById("best-sellers").scrollIntoView({ behavior: "smooth" });
      }
    });

    document.getElementById("apply-coupon-btn").addEventListener("click", () => {
      applyCouponCode(document.getElementById("coupon-input").value);
    });

    const popupClaimBtn = document.getElementById("popup-claim-btn");
    if (popupClaimBtn) {
      popupClaimBtn.addEventListener("click", () => {
        applyCouponCode("WELCOME18");
        closeAllPanels(false);
        if (state.cart.length > 0) {
          openCartDrawer();
        } else {
          document.getElementById("best-sellers").scrollIntoView({ behavior: "smooth" });
        }
      });
    }

    const concernWrap = document.getElementById("health-concerns");
    if (concernWrap) {
      concernWrap.addEventListener("click", (e) => {
        const btn = e.target && e.target.closest ? e.target.closest("[data-concern-cat]") : null;
        if (!btn) return;
        state.selectedCategory = btn.getAttribute("data-concern-cat") || "All";
        renderCategories();
        renderMedicines();
        document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
      });
    }

    document.addEventListener("click", (e) => {
      const wrap = document.querySelector(".header-search-wrap");
      if (wrap && e.target && typeof wrap.contains === "function" && !wrap.contains(e.target)) {
        hideSearchDropdown();
      }
    });

    const banner = document.getElementById("promo-banner");
    const track = document.getElementById("hero-carousel-track");
    let touchStartX = 0;
    banner.addEventListener("pointerenter", () => clearInterval(state.carouselTimer));
    banner.addEventListener("pointerleave", () => startCarouselAutoPlay());
    track.addEventListener("touchstart", (e) => {
      touchStartX = e.touches && e.touches[0] ? e.touches[0].clientX : 0;
      clearInterval(state.carouselTimer);
    }, { passive: true });
    track.addEventListener("touchend", (e) => {
      const endX = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : touchStartX;
      const diff = endX - touchStartX;
      if (Math.abs(diff) > 38) {
        goToSlide(diff < 0 ? state.activeSlide + 1 : state.activeSlide - 1, true);
      }
      startCarouselAutoPlay();
    }, { passive: true });

    const resetCat = () => {
      state.selectedCategory = "All";
      renderCategories();
      renderMedicines();
    };
    document.getElementById("reset-cat-btn").addEventListener("click", resetCat);
    document.getElementById("clear-filter-btn").addEventListener("click", resetCat);

    const sortDiscountBtn = document.getElementById("sort-discount-btn");
    sortDiscountBtn.addEventListener("click", () => {
      state.sortByDiscount = !state.sortByDiscount;
      sortDiscountBtn.classList.toggle("active", state.sortByDiscount);
      sortDiscountBtn.setAttribute("aria-pressed", String(state.sortByDiscount));
      renderMedicines();
    });

    document.getElementById("open-cart-btn").addEventListener("click", openCartDrawer);
    document.getElementById("open-profile-btn").addEventListener("click", () => openModal("profile-modal"));
    document.getElementById("desktop-orders-btn").addEventListener("click", () => openModal("orders-modal"));
    document.getElementById("hero-upload-btn").addEventListener("click", () => openModal("rx-modal"));

    document.getElementById("backdrop").addEventListener("click", () => closeAllPanels(true));
    document.querySelectorAll("[data-close-panel]").forEach((btn) => {
      btn.addEventListener("click", () => closeAllPanels(true));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        hideSearchDropdown();
        closeAllPanels(true);
      }
    });

    // Quick Callback form
    document.getElementById("callback-form").addEventListener("submit", (e) => {
      e.preventDefault();
      submitCallbackLead();
    });

    // Cart Checkout buttons
    document.getElementById("cart-submit-btn").addEventListener("click", submitCartToBackend);
    document.getElementById("cart-whatsapp-btn").addEventListener("click", () => {
      const payload = buildCartMessage();
      if (payload) openWhatsAppWithOrder(payload);
    });
    document.getElementById("cart-copy-btn").addEventListener("click", () => {
      const payload = buildCartMessage();
      if (payload) copyOrderText(payload.text);
    });

    // Prescription Upload & Form
    const dropzone = document.getElementById("rx-dropzone");
    const rxInput = document.getElementById("rx-file-input");

    rxInput.addEventListener("change", (e) => handleRxFile(e.target.files[0]));
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("drag-over");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("drag-over");
      if (e.dataTransfer.files[0]) handleRxFile(e.dataTransfer.files[0]);
    });
    document.getElementById("rx-remove-file").addEventListener("click", clearRxFile);

    document.getElementById("rx-form").addEventListener("submit", (e) => {
      e.preventDefault();
      submitRxToBackend();
    });
    document.getElementById("rx-copy-btn").addEventListener("click", () => {
      const payload = buildRxMessage();
      if (payload) copyOrderText(payload.text);
    });

    document.getElementById("profile-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const phone = document.getElementById("prof-phone").value.trim();
      const pin = document.getElementById("prof-pin").value.trim();
      const name = document.getElementById("prof-name").value.trim();
      const address = document.getElementById("prof-address").value.trim();
      const landmark = document.getElementById("prof-landmark").value.trim();
      const msgEl = document.getElementById("prof-auth-msg");

      if (!IS_HTTP || typeof fetch !== "function") {
        state.profile = { name, phone, address, landmark };
        saveJson(STORAGE_KEYS.profile, state.profile);
        prefillFormsFromProfile();
        closeAllPanels(true);
        showToast("Customer details save ho gayi!");
        return;
      }

      try {
        const resp = await fetch("/api/customer/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, pin, name, address, landmark, ad_source: state.utm.ad_source })
        });
        const data = await resp.json();
        if (!resp.ok) {
          msgEl.style.color = "#dc2626";
          msgEl.textContent = data.detail || "Valid 10-digit mobile number & 4-digit PIN daalein.";
          return;
        }
        msgEl.textContent = "";
        state.authCustomer = data.customer;
        state.serverOrders = data.orders || [];
        state.profile = {
          name: data.customer.name || "",
          phone: data.customer.phone || "",
          address: data.customer.address || "",
          landmark: data.customer.landmark || ""
        };
        saveJson(STORAGE_KEYS.profile, state.profile);
        prefillFormsFromProfile();
        renderAccountView();
        showToast(data.isNew ? "Account ban gaya! Welcome to Kanha Medical Store." : "Login successful! Purani history load ho gayi.");
      } catch (_) {
        msgEl.style.color = "#dc2626";
        msgEl.textContent = "Server connect nahi hua. Thodi der baad try karein.";
      }
    });

    document.getElementById("prof-update-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("acct-edit-name").value.trim();
      const address = document.getElementById("acct-edit-address").value.trim();
      const landmark = document.getElementById("acct-edit-landmark").value.trim();
      if (!IS_HTTP || typeof fetch !== "function") return;
      const resp = await fetch("/api/customer/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, address, landmark })
      });
      const data = await resp.json();
      if (resp.ok && data.customer) {
        state.authCustomer = data.customer;
        state.profile = { name: data.customer.name, phone: data.customer.phone, address: data.customer.address, landmark: data.customer.landmark };
        saveJson(STORAGE_KEYS.profile, state.profile);
        prefillFormsFromProfile();
        renderAccountView();
        showToast("Address & Landmark update ho gaya!");
      }
    });

    document.getElementById("prof-logout-btn").addEventListener("click", async () => {
      if (IS_HTTP && typeof fetch === "function") {
        await fetch("/api/customer/logout", { method: "POST" }).catch(() => {});
      }
      state.authCustomer = null;
      state.serverOrders = [];
      renderAccountView();
      showToast("Logout ho gaya!");
    });

    document.getElementById("load-map-btn").addEventListener("click", () => {
      const mapCard = document.getElementById("map-card");
      mapCard.innerHTML = "";
      const iframe = document.createElement("iframe");
      iframe.title = `${cfg.storeName} Google Map`;
      iframe.loading = "lazy";
      iframe.src = `https://www.google.com/maps?q=${encodeURIComponent(cfg.maps.embedQuery)}&output=embed`;
      mapCard.appendChild(iframe);
    });

    const navTabs = document.querySelectorAll(".bottom-tab");
    navTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.nav;
        navTabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");

        if (target === "home") {
          closeAllPanels(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (target === "categories") {
          closeAllPanels(false);
          document.getElementById("categories").scrollIntoView({ behavior: "smooth" });
        } else if (target === "upload") {
          openModal("rx-modal");
        } else if (target === "orders") {
          openModal("orders-modal");
        } else if (target === "offers") {
          closeAllPanels(false);
          document.getElementById("offers").scrollIntoView({ behavior: "smooth" });
        }
      });
    });
  }

  hydrateStoreMeta();
  renderCategories();
  renderBestSellers();
  renderMedicines();
  renderOffers();
  renderCart();
  bindEvents();
  trackAdVisitOnce();
  syncFromServer();
  syncCustomerSession();

  // Auto-show Grand Welcome 18% OFF popup once per session on live HTTP loads
  if (IS_HTTP) {
    try {
      if (!sessionStorage.getItem("kanha_welcome18_seen")) {
        sessionStorage.setItem("kanha_welcome18_seen", "1");
        setTimeout(() => openModal("welcome-popup-modal"), 850);
      }
    } catch (_) {
      // Ignore storage restrictions
    }
  }
})();
