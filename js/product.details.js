
const SUPABASE_URL = "https://clhiquhuyqimjgkodkll.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_7CzRb0wyLvwhn59F-WYyCA_tC8NERvO";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const params = new URLSearchParams(window.location.search);
const productId = params.get("id");

async function loadProduct() {
  const container = document.getElementById("detail");

  if (!container) return;

  if (!productId) {
    container.textContent = "No product selected.";
    return;
  }

  container.textContent = "Loading product...";

  const { data: product, error } = await supabaseClient
    .from("product")
    .select(`
      product_id,
      name,
      description,
      price,
      stock,
      category (
        category_name
      )
    `)
    .eq("product_id", productId)
    .single();

  if (error || !product) {
    console.error("Product loading error:", error);
    container.textContent = "Product not found.";
    return;
  }

  const title = document.createElement("h2");
  title.textContent = product.name;

  const description = document.createElement("p");
  description.textContent = product.description || "";

  const price = document.createElement("p");
  price.textContent = `AED ${Number(product.price).toFixed(2)}`;

  const category = document.createElement("p");
  category.textContent =
    `Category: ${product.category?.category_name || "Uncategorized"}`;

  const stock = document.createElement("p");
  stock.textContent = `Stock: ${product.stock}`;

  container.replaceChildren(
    title,
    description,
    price,
    category,
    stock
  );
}

loadProduct();
