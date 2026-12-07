const defaultProducts = [
  {
    id: 1,
    name: "Shanaya Attar",
    size: "3ml",
    price: 199,
    mrp: 199,
    desc: "An elegant attar presented in the signature RAZA PERFUMES style.",
    image: "assets/shanaya-attar.png",
    tag: "SIGNATURE"
  },
  {
    id: 2,
    name: "Royal Oud",
    size: "6ml",
    price: 0,
    mrp: 0,
    desc: "A rich and warm fragrance. Add your product price and details in Admin.",
    image: "",
    tag: "COLLECTION"
  },
  {
    id: 3,
    name: "Noor Attar",
    size: "12ml",
    price: 0,
    mrp: 0,
    desc: "A graceful fragrance for your everyday moments. Add details in Admin.",
    image: "",
    tag: "COLLECTION"
  }
];

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

let products = readStorage("rp_products", defaultProducts);
let cart = readStorage("rp_cart", []);
let orders = readStorage("rp_orders", []);
let settings = readStorage("rp_settings", { wa: "", email: "support@razaperfumes.com" });
let subscribers = readStorage("rp_newsletter", []);

function money(n) {
  return "₹" + Number(n || 0).toLocaleString("en-IN");
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function persist() {
  localStorage.setItem("rp_products", JSON.stringify(products));
  localStorage.setItem("rp_cart", JSON.stringify(cart));
  localStorage.setItem("rp_orders", JSON.stringify(orders));
  localStorage.setItem("rp_settings", JSON.stringify(settings));
}

function getCartTotal() {
  return cart.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.id);
    return sum + (product && product.price > 0 ? product.price * item.qty : 0);
  }, 0);
}

function syncFooterSettings() {
  const emailEl = document.getElementById("footerEmail");
  const waEl = document.getElementById("footerWhatsapp");
  const email = (settings.email || "support@razaperfumes.com").trim();
  emailEl.textContent = email;
  emailEl.href = "mailto:" + email;

  if (settings.wa) {
    waEl.innerHTML = `<a href="https://wa.me/${esc(settings.wa)}" target="_blank" rel="noopener noreferrer">+${esc(settings.wa)}</a>`;
  } else {
    waEl.textContent = "Configure in Admin";
  }
}

function bottleMarkup(name) {
  const cleanName = String(name || "").trim();
  const hasAttar = /\battar\b/i.test(cleanName);
  const displayName = hasAttar ? cleanName.replace(/\s*\battar\b/gi, "").trim() : cleanName;
  return `<div class="mini-bottle"><div class="mini-bottle-label">RAZA<br>${esc(displayName || cleanName)}<br>ATTAR</div></div>`;
}

function renderProducts() {
  const grid = document.getElementById("productGrid");
  grid.innerHTML = products
    .map((p) => {
      const hasPrice = Number(p.price) > 0;
      const showMrp = hasPrice && Number(p.mrp) > Number(p.price);
      return `
        <article class="product-card">
          <div class="product-image">
            ${
              p.image
                ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" data-fallback-name="${esc(p.name)}">`
                : bottleMarkup(p.name)
            }
          </div>
          <div class="product-info">
            <div class="eyebrow">${esc(p.tag || "RAZA COLLECTION")}</div>
            <h3>${esc(p.name)}</h3>
            <div class="sub">${esc(p.size || "Attar")} • RAZA PERFUMES</div>
            ${p.desc ? `<p class="product-desc">${esc(p.desc)}</p>` : ""}
            <div class="price">
              ${hasPrice ? money(p.price) : "Price coming soon"}
              ${showMrp ? `<del>${money(p.mrp)}</del>` : ""}
            </div>
            <div class="card-actions">
              <button type="button" class="btn" data-action="add" data-id="${p.id}" ${!hasPrice ? "disabled" : ""}>ADD TO BAG</button>
              <button type="button" class="btn outline" data-action="buy" data-id="${p.id}" ${!hasPrice ? "disabled" : ""}>BUY NOW</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("img[data-fallback-name]").forEach((img) => {
    img.addEventListener("error", () => {
      img.parentElement.innerHTML = bottleMarkup(img.dataset.fallbackName);
    });
  });

  const validCount = cart.reduce((sum, item) => {
    const exists = products.some((p) => p.id === item.id && p.price > 0);
    return sum + (exists ? item.qty : 0);
  }, 0);
  document.getElementById("cartCount").textContent = validCount;
}

function toast(text) {
  const root = document.getElementById("toastRoot");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  root.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function addCart(id) {
  const product = products.find((p) => p.id === id);
  if (!product || !(product.price > 0)) return;
  const existing = cart.find((item) => item.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id, qty: 1 });
  }
  persist();
  renderProducts();
  toast(`${product.name} added to bag`);
}

function buyNow(id) {
  addCart(id);
  openCart();
}

function openModal(html) {
  const modal = document.getElementById("modal");
  document.getElementById("modalContent").innerHTML = html;
  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal() {
  const modal = document.getElementById("modal");
  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");
}

function openCart() {
  // Prune any items whose products were removed or disabled in Admin
  cart = cart.filter((item) => products.some((p) => p.id === item.id && p.price > 0));
  persist();
  renderProducts();

  const total = getCartTotal();
  const rows = cart
    .map((item) => {
      const p = products.find((x) => x.id === item.id);
      if (!p) return "";
      return `
        <div class="cart-row">
          <div>
            <b>${esc(p.name)}</b><br>
            <small>${esc(p.size)} · ${money(p.price)}</small>
          </div>
          <div>
            <button type="button" class="iconbtn" data-qty-id="${p.id}" data-delta="-1" aria-label="Decrease quantity">−</button>
            <span> ${item.qty} </span>
            <button type="button" class="iconbtn" data-qty-id="${p.id}" data-delta="1" aria-label="Increase quantity">+</button>
          </div>
          <b>${money(p.price * item.qty)}</b>
        </div>
      `;
    })
    .join("");

  openModal(`
    <div class="eyebrow">YOUR SELECTION</div>
    <h2 style="font:32px Georgia,serif;margin:8px 0 14px">Shopping Bag</h2>
    ${rows || "<p>Your bag is waiting for a fragrance.</p>"}
    <h3>Total: ${money(total)}</h3>
    <div class="modal-actions">
      ${cart.length ? '<button type="button" class="btn" id="proceedCheckoutBtn">PROCEED TO CHECKOUT</button>' : ""}
      <button type="button" class="btn outline" id="continueShopBtn">CONTINUE SHOPPING</button>
    </div>
  `);
}

function changeQty(id, delta) {
  const item = cart.find((x) => x.id === id);
  if (item) {
    item.qty += delta;
    if (item.qty <= 0) {
      cart = cart.filter((x) => x.id !== id);
    }
  }
  persist();
  renderProducts();
  openCart();
}

function openCheckout() {
  const total = getCartTotal();
  if (!cart.length) {
    openCart();
    return;
  }

  openModal(`
    <div class="eyebrow">ALMOST YOURS</div>
    <h2 style="font:30px Georgia,serif;margin:8px 0 14px">Checkout</h2>
    <form id="checkoutForm">
      <div class="field">
        <label for="cName">Full name</label>
        <input id="cName" required>
      </div>
      <div class="field">
        <label for="cPhone">Mobile number (10 digits)</label>
        <input id="cPhone" required pattern="[0-9]{10}" maxlength="10" inputmode="numeric">
      </div>
      <div class="field">
        <label for="cAddress">Full delivery address</label>
        <textarea id="cAddress" rows="3" required></textarea>
      </div>
      <div class="field">
        <label for="cPayment">Payment method</label>
        <select id="cPayment">
          <option>Cash on Delivery</option>
          <option>UPI (confirm payment manually)</option>
        </select>
      </div>
      <p>Total payable: <b>${money(total)}</b></p>
      <button class="btn" type="submit">PLACE ORDER</button>
    </form>
    <div class="notice">Demo checkout: orders are saved only in this browser. No payment is collected online.</div>
  `);

  document.getElementById("checkoutForm").addEventListener("submit", placeOrder);
}

function placeOrder(e) {
  e.preventDefault();
  const total = getCartTotal();
  const order = {
    id: "RP" + Date.now().toString().slice(-8),
    name: document.getElementById("cName").value.trim(),
    phone: document.getElementById("cPhone").value.trim(),
    address: document.getElementById("cAddress").value.trim(),
    payment: document.getElementById("cPayment").value,
    items: cart.map((item) => ({
      ...item,
      name: products.find((p) => p.id === item.id)?.name || "Product"
    })),
    total,
    status: "Pending",
    date: new Date().toLocaleString("en-IN")
  };

  orders.unshift(order);
  cart = [];
  persist();
  renderProducts();

  const itemSummary = order.items.map((i) => `${i.name} x${i.qty}`).join(", ");
  const waMsg = [
    `New RAZA PERFUMES order ${order.id}`,
    `Name: ${order.name}`,
    `Phone: ${order.phone}`,
    `Total: ${money(order.total)}`,
    `Payment: ${order.payment}`,
    `Address: ${order.address}`,
    `Items: ${itemSummary}`
  ].join("\n");
  const waHref = settings.wa
    ? `https://wa.me/${encodeURIComponent(settings.wa)}?text=${encodeURIComponent(waMsg)}`
    : "";

  openModal(`
    <div class="eyebrow">ORDER RECEIVED</div>
    <h2 style="font:30px Georgia,serif;margin:8px 0 12px">Thank you, ${esc(order.name)}.</h2>
    <p>Order ID: <b>${esc(order.id)}</b></p>
    <p>Items: ${esc(itemSummary)}</p>
    <p>Total: <b>${money(order.total)}</b> (${esc(order.payment)})</p>
    <div class="notice">${
      waHref
        ? "Your demo order is saved in this browser. Send the details via WhatsApp below."
        : "Your demo order is saved in this browser. Set a WhatsApp number in Admin to enable WhatsApp order forwarding."
    }</div>
    <div class="modal-actions">
      ${waHref ? `<a class="btn" href="${waHref}" target="_blank" rel="noopener noreferrer">SEND ON WHATSAPP</a>` : ""}
      <button type="button" class="btn outline" id="orderDoneBtn">CLOSE</button>
    </div>
  `);
}

function openAdmin() {
  document.getElementById("storefront").classList.add("hidden");
  document.getElementById("adminPage").classList.add("show");
  const isAuthed = sessionStorage.getItem("rp_admin") === "1";
  document.getElementById("adminAuthGate").classList.toggle("hidden", isAuthed);
  document.getElementById("adminDashboard").classList.toggle("hidden", !isAuthed);
  document.getElementById("logoutAdminBtn").classList.toggle("hidden", !isAuthed);
  if (isAuthed) {
    renderAdmin();
  }
}

function showStore() {
  document.getElementById("adminPage").classList.remove("show");
  document.getElementById("storefront").classList.remove("hidden");
  if (location.hash === "#admin") {
    history.replaceState(null, "", location.pathname + location.search);
  }
}

function renderAdmin() {
  document.getElementById("statProducts").textContent = products.length;
  document.getElementById("statOrders").textContent = orders.length;
  document.getElementById("statPending").textContent = orders.filter((o) => o.status === "Pending").length;
  document.getElementById("statRevenue").textContent = money(orders.reduce((s, o) => s + Number(o.total || 0), 0));

  document.getElementById("waNumber").value = settings.wa || "";
  document.getElementById("supportEmail").value = settings.email || "support@razaperfumes.com";

  document.getElementById("adminProducts").innerHTML = products.length
    ? `
      <table>
        <thead>
          <tr><th>Product</th><th>Size</th><th>Price</th><th>Badge</th><th>Actions</th></tr>
        </thead>
        <tbody>
          ${products
            .map(
              (p) => `
            <tr>
              <td>${esc(p.name)}</td>
              <td>${esc(p.size)}</td>
              <td>${p.price ? money(p.price) : "Coming soon"}</td>
              <td><span class="pill">${esc(p.tag || "COLLECTION")}</span></td>
              <td>
                <button type="button" class="btn small outline" data-edit-product="${p.id}">EDIT</button>
                <button type="button" class="btn small" data-delete-product="${p.id}">DELETE</button>
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `
    : "<p>No products configured.</p>";

  const statuses = ["Pending", "Confirmed", "Ready to Ship", "Shipped", "Delivered", "Cancelled"];
  document.getElementById("adminOrders").innerHTML = orders.length
    ? `
      <table>
        <thead>
          <tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Update</th></tr>
        </thead>
        <tbody>
          ${orders
            .map(
              (o) => `
            <tr>
              <td>${esc(o.id)}<br><small>${esc(o.date)}</small></td>
              <td>${esc(o.name)}<br>${esc(o.phone)}</td>
              <td>${money(o.total)}</td>
              <td><span class="pill">${esc(o.status)}</span></td>
              <td>
                <select data-order-status="${esc(o.id)}" aria-label="Order status for ${esc(o.id)}">
                  ${statuses.map((s) => `<option ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </td>
            </tr>
            <tr>
              <td colspan="5">
                <small>${esc(o.address)} · ${esc(o.payment)} · ${o.items.map((i) => `${esc(i.name)} ×${i.qty}`).join(", ")}</small>
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `
    : "<p>No orders yet.</p>";
}

function clearProductForm() {
  ["editId", "pName", "pTag", "pDesc", "pSize", "pPrice", "pMrp", "pImage"].forEach((id) => {
    document.getElementById(id).value = "";
  });
}

function saveProduct() {
  const name = document.getElementById("pName").value.trim();
  const rawPrice = document.getElementById("pPrice").value.trim();
  const price = rawPrice === "" ? 0 : Number(rawPrice);
  const rawMrp = document.getElementById("pMrp").value.trim();
  const mrp = rawMrp === "" ? price : Number(rawMrp);

  if (!name || !Number.isFinite(price) || price < 0 || !Number.isFinite(mrp) || mrp < 0) {
    toast("Enter a product name and valid price");
    return;
  }

  const existingId = Number(document.getElementById("editId").value);
  const id = existingId || Date.now();
  const product = {
    id,
    name,
    tag: document.getElementById("pTag").value.trim() || "RAZA COLLECTION",
    desc: document.getElementById("pDesc").value.trim(),
    size: document.getElementById("pSize").value.trim() || "3ml",
    price,
    mrp,
    image: document.getElementById("pImage").value.trim()
  };

  const idx = products.findIndex((p) => p.id === id);
  if (idx >= 0) {
    products[idx] = product;
  } else {
    products.push(product);
  }

  persist();
  renderAdmin();
  renderProducts();
  clearProductForm();
  toast("Product saved");
}

function editProduct(id) {
  const p = products.find((x) => x.id === id);
  if (!p) return;
  document.getElementById("editId").value = p.id;
  document.getElementById("pName").value = p.name;
  document.getElementById("pTag").value = p.tag || "";
  document.getElementById("pDesc").value = p.desc || "";
  document.getElementById("pSize").value = p.size || "";
  document.getElementById("pPrice").value = p.price;
  document.getElementById("pMrp").value = p.mrp;
  document.getElementById("pImage").value = p.image || "";
  document.getElementById("productFormPanel").scrollIntoView({ behavior: "smooth" });
}

function deleteProduct(id) {
  if (!confirm("Delete this product?")) return;
  products = products.filter((p) => p.id !== id);
  cart = cart.filter((item) => item.id !== id);
  persist();
  renderAdmin();
  renderProducts();
  toast("Product deleted");
}

function bindEvents() {
  const navLinks = document.getElementById("navLinks");
  const menuBtn = document.getElementById("menuBtn");

  menuBtn.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    });
  });

  document.getElementById("adminNavLink").addEventListener("click", (e) => {
    e.preventDefault();
    location.hash = "#admin";
    openAdmin();
  });

  document.getElementById("footerAdminLink").addEventListener("click", (e) => {
    e.preventDefault();
    location.hash = "#admin";
    openAdmin();
  });

  document.getElementById("openCartBtn").addEventListener("click", openCart);
  document.getElementById("modalCloseBtn").addEventListener("click", closeModal);
  document.getElementById("modal").addEventListener("click", (e) => {
    if (e.target.id === "modal") closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.getElementById("modal").classList.contains("show")) {
      closeModal();
    }
  });

  document.getElementById("heroImg").addEventListener("error", (e) => {
    e.target.outerHTML = '<div class="product-fallback"></div>';
  });

  document.getElementById("logo").addEventListener("error", (e) => {
    e.target.style.display = "none";
  });

  document.getElementById("productGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.action === "add") addCart(id);
    if (btn.dataset.action === "buy") buyNow(id);
  });

  document.getElementById("modalContent").addEventListener("click", (e) => {
    const qtyBtn = e.target.closest("button[data-qty-id]");
    if (qtyBtn) {
      changeQty(Number(qtyBtn.dataset.qtyId), Number(qtyBtn.dataset.delta));
      return;
    }
    if (e.target.id === "proceedCheckoutBtn") openCheckout();
    if (e.target.id === "continueShopBtn" || e.target.id === "orderDoneBtn") closeModal();
  });

  document.getElementById("newsletterForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const emailInput = document.getElementById("newsEmail");
    const email = emailInput.value.trim().toLowerCase();
    if (email && !subscribers.includes(email)) {
      subscribers.push(email);
      localStorage.setItem("rp_newsletter", JSON.stringify(subscribers));
    }
    toast("Thank you for joining the RAZA circle.");
    e.target.reset();
  });

  document.getElementById("adminLoginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const pass = document.getElementById("adminPass").value;
    if (pass === "raza123") {
      sessionStorage.setItem("rp_admin", "1");
      document.getElementById("adminPass").value = "";
      openAdmin();
    } else {
      toast("Incorrect password");
    }
  });

  document.getElementById("viewStoreBtn").addEventListener("click", showStore);
  document.getElementById("logoutAdminBtn").addEventListener("click", () => {
    sessionStorage.removeItem("rp_admin");
    showStore();
  });

  document.getElementById("saveSettingsBtn").addEventListener("click", () => {
    settings = {
      wa: document.getElementById("waNumber").value.replace(/\D/g, ""),
      email: document.getElementById("supportEmail").value.trim() || "support@razaperfumes.com"
    };
    persist();
    syncFooterSettings();
    toast("Settings saved");
  });

  document.getElementById("saveProductBtn").addEventListener("click", saveProduct);
  document.getElementById("clearProductBtn").addEventListener("click", clearProductForm);

  document.getElementById("adminProducts").addEventListener("click", (e) => {
    const editBtn = e.target.closest("button[data-edit-product]");
    if (editBtn) {
      editProduct(Number(editBtn.dataset.editProduct));
      return;
    }
    const delBtn = e.target.closest("button[data-delete-product]");
    if (delBtn) {
      deleteProduct(Number(delBtn.dataset.deleteProduct));
    }
  });

  document.getElementById("adminOrders").addEventListener("change", (e) => {
    const sel = e.target.closest("select[data-order-status]");
    if (!sel) return;
    const order = orders.find((o) => o.id === sel.dataset.orderStatus);
    if (order) {
      order.status = sel.value;
      persist();
      renderAdmin();
      toast(`Order ${order.id} updated to ${order.status}`);
    }
  });

  window.addEventListener("hashchange", () => {
    if (location.hash === "#admin") {
      openAdmin();
    } else if (document.getElementById("adminPage").classList.contains("show")) {
      showStore();
    }
  });
}

document.getElementById("year").textContent = new Date().getFullYear();
syncFooterSettings();
renderProducts();
bindEvents();

if (location.hash === "#admin") {
  openAdmin();
}
