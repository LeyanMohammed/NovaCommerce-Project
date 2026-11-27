const SUPABASE_URL = "https://clhiquhuyqimjgkodkll.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_7CzRb0wyLvwhn59F-WYyCA_tC8NERvO";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// ========================================
// 1. PRODUCT VARIABLES
// ========================================

let allProducts = [];
let currentCategory = "All";
let searchTerm = "";
let sortOrder = "default";

// Protect displayed HTML
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ========================================
// 2. DISPLAY PRODUCTS
// ========================================

function renderProducts(list) {
  const container = document.getElementById("product-list");

  if (!container) return;

  if (list.length === 0) {
    container.innerHTML = "<p>No products found.</p>";
    return;
  }

  container.innerHTML = list.map(prod => {
    const productId = prod.product_id;
    const inStock = Number(prod.stock) > 0;

    return `
      <div class="product">

        <h3>${escapeHtml(prod.name)}</h3>

        <p>${escapeHtml(prod.description || "")}</p>

        <p>AED ${Number(prod.price).toFixed(2)}</p>

        <p>Category: ${escapeHtml(prod.category?.category_name || "Uncategorized")}</p>

        <p>Stock: ${prod.stock}</p>

        <button
          class="add-cart-btn"
          data-product-id="${productId}"
          ${inStock ? "" : "disabled"}
        >
          ${inStock ? "Add to Cart" : "Out of Stock"}
        </button>

        <a href="Product-details.html?id=${productId}">
          View Details
        </a>

      </div>
    `;
  }).join("");
}

// ========================================
// 3. SEARCH, FILTER, SORT
// ========================================

function updateProductView() {
  let filtered = [...allProducts];

  if (currentCategory !== "All") {
    filtered = filtered.filter(
      p => p.category?.category_name === currentCategory
    );
  }

  filtered = filtered.filter(
    p => p.name.toLowerCase().includes(searchTerm)
  );

  if (sortOrder === "low-high") {
    filtered.sort((a, b) => a.price - b.price);
  }

  if (sortOrder === "high-low") {
    filtered.sort((a, b) => b.price - a.price);
  }

  renderProducts(filtered);
}

// ========================================
// 4. LOAD PRODUCTS FROM SUPABASE
// ========================================

async function loadProducts() {
  const container = document.getElementById("product-list");

  if (!container) return;

  container.innerHTML = "<p>Loading products...</p>";

  try {
    const { data, error } = await supabaseClient
      .from("product")
      .select(`
        product_id,
        name,
        description,
        price,
        stock,
        category_id,
        category (
          category_name
        )
      `)
      .order("product_id", { ascending: true });

    if (error) throw error;

    allProducts = data || [];

    console.log("Loaded products:", allProducts);

    updateProductView();
    updateSmartResults();

  } catch (error) {
    console.error("Supabase Error:", error);

    container.textContent =
      "Could not load products: " + error.message;
  }
}

// ========================================
// 5. SEARCH BOX
// ========================================

const searchBox = document.getElementById("search-box");

if (searchBox) {
  searchBox.addEventListener("input", e => {
    searchTerm = e.target.value.toLowerCase().trim();
    updateProductView();
  });
}


// Lab 9 — Smart product search
const smartSearchBox = document.getElementById("smart-search");
const smartResults = document.getElementById("smart-results");

function smartSearch(query, products) {
  const priceRule = /\b(?:under|below)\s+(\d+(?:\.\d+)?)\b/i;
  const priceMatch = query.match(priceRule);
  const maxPrice = priceMatch ? Number(priceMatch[1]) : null;
  const words = [...new Set(
    (query.replace(priceRule, "").toLowerCase().match(/[a-z0-9]+/g) || [])
      .filter(word => word.length > 2)
  )];

  if (!words.length && maxPrice === null) return [];

  return products
    .filter(product => maxPrice === null || Number(product.price) <= maxPrice)
    .map(product => {
      const text = [
        product.name,
        product.description,
        product.category?.category_name
      ].join(" ").toLowerCase();

      return {
        product,
        score: words.filter(word => text.includes(word)).length
      };
    })
    .filter(result => !words.length || result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(result => result.product);
}

function updateSmartResults() {
  if (!smartSearchBox || !smartResults) return;

  const query = smartSearchBox.value.trim();
  if (query.length < 3) {
    smartResults.replaceChildren();
    return;
  }

  const matches = smartSearch(query, allProducts);
  if (!matches.length) {
    smartResults.textContent = "No matches. Try different words.";
    return;
  }

  smartResults.replaceChildren(...matches.map(product => {
    const row = document.createElement("p");
    row.textContent = `${product.name} — AED ${Number(product.price).toFixed(2)}`;
    return row;
  }));
}

if (smartSearchBox) {
  smartSearchBox.addEventListener("input", updateSmartResults);
}

// ========================================
// 6. CATEGORY FILTER
// ========================================

document.querySelectorAll(".category-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    currentCategory = btn.dataset.category;
    updateProductView();
  });
});

// ========================================
// 7. PRICE SORTING
// ========================================

const sortSelect = document.getElementById("sort-select");

if (sortSelect) {
  sortSelect.addEventListener("change", e => {
    sortOrder = e.target.value;
    updateProductView();
  });
}

// ========================================
// 8. CART STORAGE
// ========================================

function getCart() {
  try {
    return JSON.parse(localStorage.getItem("cart") || "[]");
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("cart", JSON.stringify(cart));
}

// ========================================
// 9. ADD TO CART
// ========================================

function addToCart(product) {
  const cart = getCart();
  const productId = Number(product.product_id);

  const existing = cart.find(
    item => Number(item.product_id) === productId
  );

  const currentQuantity = existing
    ? Number(existing.quantity)
    : 0;

  if (currentQuantity >= Number(product.stock)) {
    alert("Not enough stock available!");
    return;
  }

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      product_id: productId,
      name: product.name,
      price: Number(product.price),
      stock: Number(product.stock),
      quantity: 1
    });
  }

  saveCart(cart);
  alert("Product added to cart!");
}

const productContainer = document.getElementById("product-list");

if (productContainer) {
  productContainer.addEventListener("click", e => {
    const button = e.target.closest(".add-cart-btn");

    if (!button) return;

    const product = allProducts.find(
      p => Number(p.product_id) ===
        Number(button.dataset.productId)
    );

    if (product) addToCart(product);
  });
}

// ========================================
// 10. UPDATE CART QUANTITY
// ========================================

function updateQuantity(productId, quantity) {
  const cart = getCart();

  const item = cart.find(
    p => Number(p.product_id) === Number(productId)
  );

  if (!item) return;

  const newQuantity = Number(quantity);

  if (
    !Number.isInteger(newQuantity) ||
    newQuantity < 1 ||
    newQuantity > Number(item.stock)
  ) {
    alert("Invalid quantity or insufficient stock.");
    return;
  }

  item.quantity = newQuantity;
  saveCart(cart);
}

// ========================================
// 11. REMOVE FROM CART
// ========================================

function removeFromCart(productId) {
  const cart = getCart().filter(
    p => Number(p.product_id) !== Number(productId)
  );

  saveCart(cart);
}

// ========================================
// 12. DISPLAY CART
// ========================================

function renderCart() {
  const container = document.getElementById("cart-items");

  if (!container) return;

  const cart = getCart();
  const subtotalElement = document.getElementById("subtotal");

  if (cart.length === 0) {
    container.innerHTML = "<p>Your cart is empty.</p>";

    if (subtotalElement) {
      subtotalElement.textContent = "0.00";
    }

    return;
  }

  let subtotal = 0;

  container.innerHTML = cart.map(item => {
    const lineTotal = Number(item.price) * Number(item.quantity);

    subtotal += lineTotal;

    return `
      <div class="cart-item">

        <span>${escapeHtml(item.name)}</span>

        <input
          type="number"
          class="cart-quantity"
          min="1"
          max="${item.stock}"
          data-product-id="${item.product_id}"
          value="${item.quantity}"
        >

        <span>AED ${lineTotal.toFixed(2)}</span>

        <button
          class="remove-cart-btn"
          data-product-id="${item.product_id}"
        >
          Remove
        </button>

      </div>
    `;
  }).join("");

  if (subtotalElement) {
    subtotalElement.textContent = subtotal.toFixed(2);
  }
}

const cartContainer = document.getElementById("cart-items");

if (cartContainer) {
  cartContainer.addEventListener("change", e => {
    const input = e.target.closest(".cart-quantity");

    if (!input) return;

    updateQuantity(input.dataset.productId, input.value);
    renderCart();
  });

  cartContainer.addEventListener("click", e => {
    const button = e.target.closest(".remove-cart-btn");

    if (!button) return;

    removeFromCart(button.dataset.productId);
    renderCart();
  });

  renderCart();
}

// ========================================
// 13. REGISTRATION
// ========================================

const registerForm = document.getElementById("register-form");

if (registerForm) {
  registerForm.addEventListener("submit", async e => {
    e.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password
      });

      if (error) throw error;

      console.log("Registration result:", data);

      alert(
        "Registration successful! Check your email if confirmation is required."
      );

    } catch (error) {
      console.error(error);
      alert("Registration Error: " + error.message);
    }
  });
}

// ========================================
// 14. LOGIN
// ========================================

const loginForm = document.getElementById("login-form");

if (loginForm) {
  loginForm.addEventListener("submit", async e => {
    e.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const { error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      alert(error.message);
    } else {
      window.location.href = "Index.html";
    }
  });
}

// ========================================
// 15. REQUIRE LOGIN
// ========================================

async function requireLogin() {
  const { data: { user }, error } =
    await supabaseClient.auth.getUser();

  if (error || !user) {
    window.location.href = "Login.html";
    return null;
  }

  return user;
}

// ========================================
// 16. CHECKOUT
// ========================================


// ========================================
// 16. CHECKOUT
// ========================================

const checkoutButton = document.getElementById("checkout-btn");

if (checkoutButton) {
  checkoutButton.addEventListener("click", async () => {
    const user = await requireLogin();
    if (!user) return;

    const cart = getCart();

    if (cart.length === 0) {
      alert("Your cart is empty!");
      return;
    }

    checkoutButton.disabled = true;

    try {
      // 1. Find existing customer
      let { data: customer, error: customerError } =
        await supabaseClient
          .from("customer")
          .select("customer_id")
          .eq("user_id", user.id)
          .maybeSingle();

      if (customerError) throw customerError;

      // 2. Create customer if not found
      if (!customer) {
        const result = await supabaseClient
          .from("customer")
          .insert({
            user_id: user.id,
            name: user.user_metadata?.name ||
                  user.email.split("@")[0],
            email: user.email
          })
          .select("customer_id")
          .single();

        if (result.error) throw result.error;
        customer = result.data;
      }

      // 3. Calculate order total
      const total = cart.reduce(
        (sum, item) =>
          sum + Number(item.price) * Number(item.quantity),
        0
      );

      // 4. Save order
      const { data: order, error: orderError } =
        await supabaseClient
          .from("orderr")
          .insert({
            customer_id: customer.customer_id,
            total: total,
            status: "Pending"
          })
          .select("order_id")
          .single();

      if (orderError) throw orderError;

      // 5. Save order items
      const orderItems = cart.map(item => ({
        order_id: order.order_id,
        product_id: Number(item.product_id),
        quantity: Number(item.quantity),
        price: Number(item.price)
      }));

      const { error: itemsError } =
        await supabaseClient
          .from("order_item")
          .insert(orderItems);

      if (itemsError) throw itemsError;

      // 6. Clear cart after successful order
      localStorage.removeItem("cart");
      renderCart();

      alert("Order placed successfully!");

    } catch (error) {
      console.error("Checkout error:", error);
      alert("Checkout failed: " + error.message);
    } finally {
      checkoutButton.disabled = false;
    }
  });
}


// ========================================
// 18. UPDATE NAVIGATION
// ========================================

async function updateNavForAuth() {
  const navSlot = document.getElementById("auth-nav-slot");

  if (!navSlot) return;

  const { data: { user } } =
    await supabaseClient.auth.getUser();

  if (user) {
    navSlot.innerHTML = `
      <span>Hi, ${escapeHtml(user.email)}</span>
      <a href="#" id="logout-link">Log out</a>
    `;

    document.getElementById("logout-link")
      .addEventListener("click", async e => {
        e.preventDefault();
        await logout();
      });

  } else {
    navSlot.innerHTML = '<a href="Login.html">Login</a>';
  }
}

// ========================================
// 19. START
// ========================================

loadProducts();
updateNavForAuth()