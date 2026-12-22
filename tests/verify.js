/**
 * Kanha Medical Store — Offline Automated Verification
 * Validates store config, HTML/JS DOM ID parity, and end-to-end storefront logic.
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const adminHtml = fs.readFileSync(path.join(root, "admin.html"), "utf8");
const configJs = fs.readFileSync(path.join(root, "js", "store-config.js"), "utf8");
const appJs = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const adminJs = fs.readFileSync(path.join(root, "js", "admin.js"), "utf8");

// 1. Verify every document.getElementById("...") in app.js & admin.js exists in respective HTML
const appIds = [...new Set([...appJs.matchAll(/getElementById\("([^"]+)"\)/g)].map((m) => m[1]))];
appIds.forEach((id) => {
  assert(html.includes(`id="${id}"`), `Missing id="${id}" in index.html referenced by js/app.js`);
});

const adminIds = [...new Set([...adminJs.matchAll(/getElementById\("([^"]+)"\)/g)].map((m) => m[1]))];
adminIds.forEach((id) => {
  assert(adminHtml.includes(`id="${id}"`), `Missing id="${id}" in admin.html referenced by js/admin.js`);
});

// 2. Lightweight DOM sandbox
function makeNode(tag) {
  const attrs = {};
  const classes = new Set();
  const listeners = {};
  const node = {
    tagName: tag.toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    value: "",
    checked: false,
    disabled: false,
    textContent: "",
    _innerHTML: "",
    files: [],
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) classes.has(c) ? classes.delete(c) : classes.add(c);
        else force ? classes.add(c) : classes.delete(c);
      },
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => {
      attrs[k] = String(v);
      if (k === "data-nav") node.dataset.nav = String(v);
    },
    getAttribute: (k) => attrs[k],
    appendChild: (child) => {
      node.children.push(child);
      return child;
    },
    append: (...items) => items.forEach((i) => node.children.push(i)),
    addEventListener: (ev, fn) => {
      listeners[ev] = listeners[ev] || [];
      listeners[ev].push(fn);
    },
    dispatchEvent: (evObj) => {
      const list = listeners[evObj.type] || [];
      list.forEach((fn) => fn(evObj));
    },
    click: () => node.dispatchEvent({ type: "click", preventDefault() {} }),
    focus: () => {},
    blur: () => {},
    contains: () => false,
    clientWidth: 360,
    scrollLeft: 0,
    scrollTo: (opts) => {
      node.scrollLeft = (opts && opts.left) || 0;
    },
    scrollIntoView: () => {},
    reportValidity: () => true,
    set innerHTML(val) {
      node._innerHTML = String(val);
      if (val === "") node.children = [];
    },
    get innerHTML() {
      return node._innerHTML;
    }
  };
  return node;
}

const byId = {};
for (const m of html.matchAll(/id="([^"]+)"/g)) {
  byId[m[1]] = makeNode("div");
}

const bottomTabs = ["home", "categories", "upload", "orders", "offers"].map((nav) => {
  const t = makeNode("button");
  t.dataset.nav = nav;
  return t;
});

const closeBtns = [makeNode("button"), makeNode("button")];
const openedUrls = [];
const storage = new Map();

const sandbox = {
  console,
  Math,
  Date,
  JSON,
  encodeURIComponent,
  setTimeout,
  clearTimeout,
  setInterval: () => 1,
  clearInterval: () => {},
  URL: {
    createObjectURL: () => "blob:mock",
    revokeObjectURL: () => {}
  },
  localStorage: {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v))
  },
  navigator: {
    clipboard: { writeText: async () => {} }
  },
  window: {
    location: { protocol: "file:", search: "" },
    scrollTo: () => {},
    open: (url) => openedUrls.push(url)
  },
  document: {
    title: "",
    activeElement: null,
    body: makeNode("body"),
    createElement: (tag) => makeNode(tag),
    getElementById: (id) => {
      if (!byId[id]) throw new Error(`Unexpected getElementById("${id}")`);
      return byId[id];
    },
    querySelector: () => makeNode("div"),
    querySelectorAll: (sel) => {
      if (sel === "[data-close-panel]") return closeBtns;
      if (sel === ".bottom-tab") return bottomTabs;
      if (sel === ".modal") {
        return [
          byId["rx-modal"],
          byId["orders-modal"],
          byId["profile-modal"],
          byId["med-detail-modal"],
          byId["success-modal"],
          byId["welcome-popup-modal"]
        ];
      }
      return [];
    },
    addEventListener: () => {},
    execCommand: () => true
  }
};
sandbox.window.document = sandbox.document;
sandbox.globalThis = sandbox;

vm.runInNewContext(configJs, sandbox, { filename: "store-config.js" });
sandbox.STORE_CONFIG = sandbox.window.STORE_CONFIG;

const cfg = sandbox.STORE_CONFIG;
assert.strictEqual(cfg.storeName, "Kanha Medical Store");
assert(cfg.address.includes("Near Dhruv Value Automobiles"), "Address must include Near Dhruv Value Automobiles");
assert.strictEqual(cfg.delivery.radiusKm, 10, "Delivery radius should be 10 km");
assert.strictEqual(cfg.categories.length, 10, "Expected 10 categories");

vm.runInNewContext(appJs, sandbox, { filename: "app.js" });

assert.strictEqual(byId["hero-carousel-track"].children.length, 4);
assert.strictEqual(byId["hero-carousel-dots"].children.length, 4);
assert.strictEqual(byId["hero-carousel-dots"].children[0].classList.contains("active"), true);
byId["hero-carousel-dots"].children[2].click();
assert.strictEqual(byId["hero-carousel-dots"].children[2].classList.contains("active"), true);
assert.strictEqual(byId["hero-carousel-track"].style.transform, "translateX(-200%)");

assert.strictEqual(byId["category-grid"].children.length, 10);
assert.strictEqual(byId["category-grid"].children[0].children[0].children[0].src, "images/cat-medicines.jpg");
assert.strictEqual(byId["bestseller-strip"].children.length, 12);
assert.strictEqual(byId["medicine-grid"].children.length, cfg.medicines.length);
assert.strictEqual(byId["hero-phone-text"].textContent, "+91 86877 64310");

// Verify Slide 4 Shop 30% OFF filters to Surgical, then Reset restores all items
byId["hero-carousel-track"].children[3].children[0].children[3].click();
assert(byId["active-filter-label"].textContent.includes("Surgical"));
assert.strictEqual(byId["medicine-grid"].children.length, 3);
byId["reset-cat-btn"].click();
assert.strictEqual(byId["medicine-grid"].children.length, cfg.medicines.length);

// Verify real photo, Flat 15% OFF badge, and offers rendered
const firstCard = byId["medicine-grid"].children[0];
assert.strictEqual(firstCard.children[0].children[0].src, "images/products/med-dolo-650.jpg");
assert.strictEqual(firstCard.children[0].children[1].textContent, "15% OFF");
assert.strictEqual(byId["offers-grid"].children.length, 3);

// Search & Category filter checks
byId["search-input"].value = "Paracetamol";
byId["search-input"].dispatchEvent({ type: "input" });
assert.strictEqual(byId["medicine-grid"].children.length, 2);
byId["search-input"].value = "Pantosec";
byId["search-input"].dispatchEvent({ type: "input" });
assert.strictEqual(byId["medicine-grid"].children.length, 1);
byId["clear-search-btn"].click();
assert.strictEqual(byId["medicine-grid"].children.length, cfg.medicines.length);

// Sort by Top % OFF (Surgical 30% OFF leads)
byId["sort-discount-btn"].click();
assert.strictEqual(byId["medicine-grid"].children[0].children[0].children[1].textContent, "30% OFF");
byId["sort-discount-btn"].click(); // restore default order

// Cart add & FREE 10 KM delivery + WELCOME18 coupon math
byId["medicine-grid"].children[0].children[2].children[1].click(); // Dolo 650 x 1 (₹34)
assert.strictEqual(byId["cart-badge"].textContent, "1");
assert.strictEqual(byId["sum-subtotal"].textContent, "₹34");
assert.strictEqual(byId["sum-delivery"].textContent, "FREE");
assert.strictEqual(byId["sum-total"].textContent, "₹34");

byId["coupon-input"].value = "WELCOME18";
byId["apply-coupon-btn"].click();
// Non-stacking MRP shift: Dolo 650 MRP ₹40 -> 15% OFF ₹34 shifts to 18% OFF MRP = ₹33 (-₹1, not -₹6!)
assert.strictEqual(byId["sum-discount"].textContent, "−₹1");
assert.strictEqual(byId["sum-total"].textContent, "₹33");

// WhatsApp direct fallback check (file:// mode)
byId["cart-name"].value = "Akash";
byId["cart-phone"].value = "8687764310";
byId["cart-address"].value = "Sports College Road";
byId["cart-course-monthly"].checked = true;
byId["cart-whatsapp-btn"].click();
assert.strictEqual(openedUrls.length, 1);
assert(openedUrls[0].startsWith("https://wa.me/918687764310?text="));

console.log(`ALL CHECKS PASSED: ${appIds.length} storefront IDs + ${adminIds.length} admin IDs verified, 9 categories, ${cfg.medicines.length} medicines.`);
