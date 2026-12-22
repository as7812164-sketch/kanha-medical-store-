/**
 * Kanha Medical Store — Owner CRM Controller (/admin)
 */
(function () {
  "use strict";

  const state = {
    data: null,
    activeTab: "orders",
    orderFilter: "all",
    customerSearch: ""
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showToast(msg) {
    const t = document.getElementById("admin-toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function buildRefillWaLink(order) {
    const digits = String(order.phone || "").replace(/\D+/g, "");
    const target = digits.length === 10 ? `91${digits}` : digits;
    const medNames = (order.items || []).map((i) => i.name).filter(Boolean).join(", ");
    const medHint = medNames ? ` (${medNames})` : (order.notes ? ` (${order.notes})` : "");
    const msg =
      `Namaste ${order.customerName} ji! Kanha Medical Store (Sports College Road, Near True Value Automobiles, Gorakhpur) se yaad dila rahe hain — aapki 1 mahine ki regular dawai${medHint} lagbhag khatam hone wali hai. Kya aaj free home delivery bhej dein?`;
    return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
  }

  async function api(url, opts = {}) {
    const resp = await fetch(url, opts);
    if (resp.status === 401) {
      showLogin();
      throw new Error("Unauthorized");
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.detail || "Request failed");
    return data;
  }

  function showLogin() {
    document.getElementById("login-view").classList.remove("hidden");
    document.getElementById("dashboard-view").classList.add("hidden");
    document.getElementById("logout-btn").classList.add("hidden");
  }

  function showDashboard() {
    document.getElementById("login-view").classList.add("hidden");
    document.getElementById("dashboard-view").classList.remove("hidden");
    document.getElementById("logout-btn").classList.remove("hidden");
  }

  async function loadDashboard() {
    const data = await api("/api/admin/dashboard");
    state.data = data;
    renderStats();
    renderOrders();
    renderRefills();
    renderCustomers();
    renderMedicines();
    populateMedCategories();
  }

  function renderStats() {
    const s = state.data.stats;
    document.getElementById("stat-today").textContent = String(s.todayOrders);
    document.getElementById("stat-new").textContent = String(s.newOrders);
    document.getElementById("stat-due").textContent = String(s.dueRefillsNow);
    document.getElementById("stat-customers").textContent = String(s.totalCustomers);

    const sourceStrip = document.getElementById("source-strip");
    sourceStrip.innerHTML = "";
    const label = el("strong", "", "Ad & Source Breakdown:");
    sourceStrip.appendChild(label);
    const sources = new Set([...Object.keys(s.adOrders || {}), ...Object.keys(s.adVisits || {})]);
    if (sources.size === 0) {
      sourceStrip.appendChild(el("span", "", "Abhi tak koi visits/orders record nahi hue."));
      return;
    }
    sources.forEach((src) => {
      const visits = (s.adVisits && s.adVisits[src]) || 0;
      const orders = (s.adOrders && s.adOrders[src]) || 0;
      sourceStrip.appendChild(el("span", "", `${src.toUpperCase()}: ${visits} visits • ${orders} orders`));
    });
  }

  function renderOrders() {
    const container = document.getElementById("orders-container");
    container.innerHTML = "";
    const filtered = state.data.orders.filter((o) =>
      state.orderFilter === "all" ? true : o.orderStatus === state.orderFilter
    );

    if (filtered.length === 0) {
      container.appendChild(el("div", "crm-card", "Is filter me koi order nahi hai."));
      return;
    }

    filtered.forEach((ord) => {
      const card = el("div", "crm-card");
      const top = el("div", "crm-top");
      const left = el("div");
      left.append(
        el("strong", "", `${ord.orderCode} • ${ord.customerName}`),
        el("div", "", `${ord.phone} • ${ord.createdAt}`)
      );
      left.children[1].style.fontSize = "0.78rem";
      left.children[1].style.color = "#475569";

      const badges = el("div", "");
      badges.style.display = "flex";
      badges.style.gap = "0.35rem";
      badges.appendChild(el("span", "pill pill-teal", ord.orderType));
      badges.appendChild(el("span", "pill pill-slate", ord.adSource));
      top.append(left, badges);

      const addr = el("div", "", `Address: ${ord.address}`);
      addr.style.fontSize = "0.84rem";
      addr.style.color = "#1e293b";

      const itemsWrap = el("div", "order-items-box");
      let totalMrp = 0;
      if (ord.items && ord.items.length) {
        ord.items.forEach((it, idx) => {
          const qty = Number(it.qty) || 1;
          const mrp = Number(it.mrp) || 0;
          const price = Number(it.price) || 0;
          const lineTotal = Number(it.lineTotal) || (price * qty);
          if (mrp > 0) totalMrp += mrp * qty;
          else totalMrp += lineTotal;

          const row = el("div", "order-item-row");
          const leftInfo = el("div", "oi-left");
          const titleLine = el("div", "oi-title");
          titleLine.appendChild(el("strong", "", `${idx + 1}. ${it.name}`));
          if (it.rx) titleLine.appendChild(el("span", "pill pill-red oi-rx", "Rx"));
          leftInfo.appendChild(titleLine);

          const metaParts = [];
          if (it.pack) metaParts.push(it.pack);
          if (it.brand) metaParts.push(it.brand);
          if (metaParts.length) {
            leftInfo.appendChild(el("div", "oi-meta", metaParts.join(" • ")));
          }

          const rateParts = [];
          if (mrp > 0) rateParts.push(`MRP ₹${Math.round(mrp)}`);
          if (price > 0) {
            const discPct = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
            rateParts.push(`Rate ₹${Math.round(price)}${discPct > 0 ? ` (${discPct}% OFF)` : ""}`);
          }
          if (rateParts.length) {
            leftInfo.appendChild(el("div", "oi-rate", rateParts.join(" • ")));
          }

          const rightCol = el("div", "oi-right");
          rightCol.append(
            el("span", "oi-qty", `Qty: ${qty}`),
            el("strong", "oi-total", `₹${Math.round(lineTotal)}`)
          );
          row.append(leftInfo, rightCol);
          itemsWrap.appendChild(row);
        });

        const billBox = el("div", "order-bill-box");
        const mrpSavings = Math.max(0, Math.round(totalMrp - (Number(ord.subtotal) || 0)));
        if (mrpSavings > 0) {
          billBox.appendChild(el("div", "ob-row", `Total MRP: ₹${Math.round(totalMrp)} | Margin Savings: −₹${mrpSavings}`));
        }
        const totalRow = el("div", "ob-row ob-total");
        totalRow.append(
          el("span", "", `Payable Total (${ord.paymentMethod || "COD / UPI"})`),
          el("strong", "", `₹${Math.round(ord.total || 0)}`)
        );
        billBox.appendChild(totalRow);
        if (ord.notes) {
          billBox.appendChild(el("div", "ob-note", `Note: ${ord.notes}`));
        }
        itemsWrap.appendChild(billBox);
      } else {
        itemsWrap.appendChild(el("div", "oi-meta", ord.notes || "Callback / Prescription Order"));
      }

      const actions = el("div", "crm-actions");
      const callLink = el("a", "btn btn-outline", "Call");
      callLink.href = `tel:${ord.phone}`;
      actions.appendChild(callLink);

      const waConfirm = el("a", "btn btn-whatsapp", "WhatsApp");
      const waDigits = String(ord.phone || "").replace(/\D+/g, "");
      const waTarget = waDigits.length === 10 ? `91${waDigits}` : waDigits;
      waConfirm.href = `https://wa.me/${waTarget}?text=${encodeURIComponent(`Namaste ${ord.customerName} ji! Kanha Medical Store se aapka order ${ord.orderCode} (₹${Math.round(ord.total || 0)}) receive ho gaya hai.`)}`;
      waConfirm.target = "_blank";
      waConfirm.rel = "noopener";
      actions.appendChild(waConfirm);

      if (ord.rxFilename) {
        const rxBtn = el("button", "btn btn-primary", "View Parcha");
        rxBtn.type = "button";
        rxBtn.addEventListener("click", () => openRxViewer(ord.rxFilename, ord.customerName));
        actions.appendChild(rxBtn);
      }

      const statusSel = el("select", "input");
      statusSel.style.width = "auto";
      statusSel.name = `order_status_${ord.id}`;
      statusSel.setAttribute("aria-label", `Order status for ${ord.orderCode}`);
      ["new", "confirmed", "out_for_delivery", "delivered", "cancelled"].forEach((st) => {
        const opt = el("option", "", st.replaceAll("_", " ").toUpperCase());
        opt.value = st;
        if (ord.orderStatus === st) opt.selected = true;
        statusSel.appendChild(opt);
      });
      statusSel.addEventListener("change", async () => {
        await api(`/api/admin/orders/${ord.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_status: statusSel.value })
        });
        showToast("Order status updated");
        loadDashboard();
      });
      actions.appendChild(statusSel);

      if (!ord.refillDueDate) {
        const set30Btn = el("button", "btn btn-outline", "Enable Day-28 Reminder");
        set30Btn.type = "button";
        set30Btn.addEventListener("click", async () => {
          await api(`/api/admin/orders/${ord.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ course_days: 30 })
          });
          showToast("Day-28 Refill Reminder set!");
          loadDashboard();
        });
        actions.appendChild(set30Btn);
      } else {
        actions.appendChild(el("span", "pill pill-amber", `Refill Due: ${ord.refillDueDate}`));
      }

      card.append(top, addr, itemsWrap, actions);
      container.appendChild(card);
    });
  }

  function renderRefills() {
    const container = document.getElementById("refills-container");
    container.innerHTML = "";
    const list = state.data.refills || [];

    if (list.length === 0) {
      container.appendChild(el("div", "crm-card", "Abhi agle 3 din me koi Day-28 refill due nahi hai."));
      return;
    }

    list.forEach((ord) => {
      const card = el("div", "crm-card");
      const top = el("div", "crm-top");
      top.appendChild(el("strong", "", `${ord.customerName} (${ord.phone})`));

      const pillClass = ord.urgency === "overdue"
        ? "pill-red"
        : (ord.urgency === "due_today" ? "pill-amber" : "pill-green");
      const label = ord.urgency === "overdue"
        ? `OVERDUE • ${ord.refillDueDate}`
        : (ord.urgency === "due_today" ? `DUE TODAY • ${ord.refillDueDate}` : `UPCOMING • ${ord.refillDueDate}`);
      top.appendChild(el("span", `pill ${pillClass}`, label));

      const medTxt = (ord.items || []).map((i) => i.name).join(", ") || ord.notes || "Regular Monthly Course";
      const detail = el("div", "", `Medicines: ${medTxt} • Address: ${ord.address}`);
      detail.style.fontSize = "0.84rem";

      const actions = el("div", "crm-actions");
      const callBtn = el("a", "btn btn-outline", "Call Now");
      callBtn.href = `tel:${ord.phone}`;

      const waBtn = el("a", "btn btn-whatsapp", "Send WhatsApp Reminder");
      waBtn.href = buildRefillWaLink(ord);
      waBtn.target = "_blank";
      waBtn.rel = "noopener";
      waBtn.addEventListener("click", async () => {
        await api(`/api/admin/orders/${ord.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refill_status: "reminded" })
        });
        loadDashboard();
      });

      const doneBtn = el("button", "btn btn-primary", "Mark Re-Ordered / Done");
      doneBtn.type = "button";
      doneBtn.addEventListener("click", async () => {
        await api(`/api/admin/orders/${ord.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refill_status: "completed" })
        });
        showToast("Refill follow-up completed!");
        loadDashboard();
      });

      actions.append(callBtn, waBtn, doneBtn);
      card.append(top, detail, actions);
      container.appendChild(card);
    });
  }

  function renderCustomers() {
    const container = document.getElementById("customers-container");
    container.innerHTML = "";
    const q = state.customerSearch.trim().toLowerCase();
    const list = (state.data.customers || []).filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.address || "").toLowerCase().includes(q) ||
        (c.source || "").toLowerCase().includes(q)
      );
    });

    if (list.length === 0) {
      container.appendChild(el("div", "crm-card", "Koi customer match nahi hua."));
      return;
    }

    list.forEach((c) => {
      const card = el("div", "crm-card");
      const top = el("div", "crm-top");
      top.appendChild(el("strong", "", `${c.name} • ${c.phone}`));
      top.appendChild(el("span", "pill pill-teal", c.source || "direct"));
      const sub = el("div", "", `Address: ${c.address || "-"} • Total Orders: ${c.order_count || 0}`);
      sub.style.fontSize = "0.82rem";
      sub.style.color = "#475569";
      card.append(top, sub);
      container.appendChild(card);
    });
  }

  function populateMedCategories() {
    const sel = document.getElementById("med-cat");
    if (sel.children.length > 0) return;
    (state.data.categories || []).forEach((cat) => {
      const opt = el("option", "", cat);
      opt.value = cat;
      sel.appendChild(opt);
    });
  }

  function renderMedicines() {
    const container = document.getElementById("medicines-container");
    container.innerHTML = "";
    (state.data.medicines || []).forEach((m) => {
      const card = el("div", "crm-card");
      const top = el("div", "crm-top");
      top.appendChild(el("strong", "", `${m.name} (₹${m.price} / MRP ₹${m.mrp})`));
      top.appendChild(el("span", `pill ${m.inStock ? "pill-green" : "pill-red"}`, m.inStock ? "In Stock" : "Out of Stock"));
      const sub = el("div", "", `${m.category} • ${m.composition} • ${m.pack}`);
      sub.style.fontSize = "0.8rem";
      sub.style.color = "#475569";

      const actions = el("div", "crm-actions");
      const editBtn = el("button", "btn btn-outline", "Edit");
      editBtn.type = "button";
      editBtn.addEventListener("click", () => {
        document.getElementById("med-id").value = m.id;
        document.getElementById("med-name").value = m.name;
        document.getElementById("med-comp").value = m.composition;
        document.getElementById("med-brand").value = m.brand;
        document.getElementById("med-cat").value = m.category;
        document.getElementById("med-pack").value = m.pack;
        document.getElementById("med-mrp").value = m.mrp;
        document.getElementById("med-price").value = m.price;
        document.getElementById("med-rx").checked = m.rx;
        document.getElementById("med-stock").checked = m.inStock;
        document.getElementById("med-form-title").textContent = `Editing: ${m.name}`;
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      const toggleBtn = el("button", "btn btn-primary", m.inStock ? "Mark Out of Stock" : "Mark In Stock");
      toggleBtn.type = "button";
      toggleBtn.addEventListener("click", async () => {
        await api("/api/admin/medicines", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...m, in_stock: !m.inStock })
        });
        showToast("Stock updated");
        loadDashboard();
      });

      actions.append(editBtn, toggleBtn);
      card.append(top, sub, actions);
      container.appendChild(card);
    });
  }

  function openRxViewer(filename, customerName) {
    const modal = document.getElementById("rx-viewer-modal");
    const body = document.getElementById("rx-viewer-body");
    document.getElementById("rx-viewer-title").textContent = `Parcha — ${customerName}`;
    body.innerHTML = "";
    const url = `/api/admin/uploads/${encodeURIComponent(filename)}`;
    if (filename.toLowerCase().endsWith(".pdf")) {
      const link = el("a", "btn btn-primary", "Open / Download PDF Parcha");
      link.href = url;
      link.target = "_blank";
      body.appendChild(link);
    } else {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "Customer prescription";
      body.appendChild(img);
    }
    modal.classList.remove("hidden");
  }

  function bindEvents() {
    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = document.getElementById("login-error");
      err.classList.add("hidden");
      try {
        await api("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: document.getElementById("pin-input").value })
        });
        document.getElementById("pin-input").value = "";
        showDashboard();
        await loadDashboard();
      } catch (ex) {
        err.textContent = ex.message || "Invalid PIN";
        err.classList.remove("hidden");
      }
    });

    document.getElementById("logout-btn").addEventListener("click", async () => {
      await fetch("/api/admin/logout", { method: "POST" });
      showLogin();
    });

    document.querySelectorAll(".tab-btn[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.dataset.tab;
        document.querySelectorAll(".tab-btn[data-tab]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
        document.getElementById(`tab-${state.activeTab}`).classList.remove("hidden");
      });
    });

    document.getElementById("refresh-btn").addEventListener("click", () => {
      loadDashboard().then(() => showToast("Refreshed!"));
    });

    document.querySelectorAll("#order-filters .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.orderFilter = chip.dataset.status;
        document.querySelectorAll("#order-filters .chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        renderOrders();
      });
    });

    document.getElementById("walkin-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const res = await api("/api/admin/walkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer_name: document.getElementById("wi-name").value.trim(),
            phone: document.getElementById("wi-phone").value.trim(),
            address: document.getElementById("wi-address").value.trim() || "Counter Walk-In, Gorakhpur",
            medicines_note: document.getElementById("wi-meds").value.trim(),
            total: Number(document.getElementById("wi-total").value || 0),
            course_days: Number(document.getElementById("wi-days").value || 30)
          })
        });
        e.target.reset();
        showToast(`Saved! Refill reminder set for ${res.order.refill_due_date}`);
        loadDashboard();
      } catch (ex) {
        showToast(ex.message);
      }
    });

    document.getElementById("customer-search").addEventListener("input", (e) => {
      state.customerSearch = e.target.value;
      renderCustomers();
    });

    document.getElementById("med-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("/api/admin/medicines", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: document.getElementById("med-id").value || null,
            name: document.getElementById("med-name").value.trim(),
            composition: document.getElementById("med-comp").value.trim(),
            brand: document.getElementById("med-brand").value.trim(),
            category: document.getElementById("med-cat").value,
            pack: document.getElementById("med-pack").value.trim(),
            mrp: Number(document.getElementById("med-mrp").value),
            price: Number(document.getElementById("med-price").value),
            rx: document.getElementById("med-rx").checked,
            in_stock: document.getElementById("med-stock").checked
          })
        });
        e.target.reset();
        document.getElementById("med-id").value = "";
        document.getElementById("med-stock").checked = true;
        document.getElementById("med-form-title").textContent = "Add / Update Medicine";
        showToast("Medicine saved!");
        loadDashboard();
      } catch (ex) {
        showToast(ex.message);
      }
    });

    document.getElementById("close-rx-viewer").addEventListener("click", () => {
      document.getElementById("rx-viewer-modal").classList.add("hidden");
    });
  }

  async function init() {
    bindEvents();
    try {
      const sess = await fetch("/api/admin/session").then((r) => r.json());
      if (sess.authenticated) {
        showDashboard();
        await loadDashboard();
        return;
      }
    } catch (_) {
      // Fallback to login
    }
    showLogin();
  }

  init();
})();
