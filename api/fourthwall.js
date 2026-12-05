// api/fourthwall.js
// Fetches published products from Fourthwall Storefront API and creates direct checkout sessions.
const API_BASE = "https://storefront-api.fourthwall.com/v1";

export default async function handler(req, res) {
  const token = process.env.FOURTHWALL_STOREFRONT_TOKEN;
  const checkoutDomain = (process.env.FOURTHWALL_CHECKOUT_DOMAIN || "raveyn-shop.fourthwall.com")
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");

  if (!token) {
    return res.status(500).json({
      error: "Missing FOURTHWALL_STOREFRONT_TOKEN in Vercel environment variables.",
    });
  }

  // GET /api/fourthwall -> Fetch all published products, images, prices, and size variants
  if (req.method === "GET") {
    try {
      const response = await fetch(
        `${API_BASE}/collections/all/products?storefront_token=${encodeURIComponent(token)}`,
        { headers: { Accept: "application/json" } }
      );

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Fourthwall API error (${response.status}): ${text}`);
      }

      const data = await response.json();
      const rawProducts = Array.isArray(data.results) ? data.results : [];

      const products = rawProducts.map((product) => {
        const variants = Array.isArray(product.variants) ? product.variants : [];
        const firstVariant = variants[0] || {};
        const unitPrice = firstVariant.unitPrice?.value ?? 0;
        const currency = firstVariant.unitPrice?.currency || "USD";
        const images = Array.isArray(product.images) ? product.images : [];
        const primaryImage = images[0]?.url || firstVariant.images?.[0]?.url || "";

        // Infer category from name or slug for existing filter pills
        const lowerName = `${product.name || ""} ${product.slug || ""}`.toLowerCase();
        let category = "accessories";
        let tag = "GEAR";
        if (lowerName.includes("hoodie") || lowerName.includes("sweatshirt")) {
          category = "hoodies";
          tag = "APPAREL";
        } else if (lowerName.includes("tee") || lowerName.includes("t-shirt") || lowerName.includes("shirt")) {
          category = "tees";
          tag = "APPAREL";
        } else if (lowerName.includes("hat") || lowerName.includes("beanie") || lowerName.includes("snapback") || lowerName.includes("cap")) {
          category = "accessories";
          tag = "HEADWEAR";
        } else if (lowerName.includes("sticker")) {
          category = "accessories";
          tag = "STICKER";
        }

        return {
          id: product.id || product.slug,
          slug: product.slug,
          category,
          tag,
          name: product.name || "RAVEYN Merch",
          description: (product.description || "").replace(/<[^>]*>/g, "").trim(),
          priceCents: Math.round(Number(unitPrice) * 100),
          currency,
          image: primaryImage,
          productUrl: `https://${checkoutDomain}/products/${product.slug}`,
          variants: variants.map((v) => ({
            id: v.id,
            size: v.attributes?.size?.name || v.name || "One Size",
            priceCents: Math.round(Number(v.unitPrice?.value ?? unitPrice) * 100),
            inStock: v.stock?.type === "UNLIMITED" || (v.stock?.inStock ?? 1) > 0,
          })),
        };
      });

      res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=3600");
      return res.status(200).json({ products });
    } catch (error) {
      return res.status(502).json({
        error: error.message || "Failed to fetch products from Fourthwall.",
      });
    }
  }

  // POST /api/fourthwall -> Create Fourthwall cart for selected variant and return checkout URL
  if (req.method === "POST") {
    try {
      const { variantId, quantity = 1, currency = "USD" } = req.body || {};

      if (!variantId) {
        return res.status(400).json({ error: "Missing variantId for checkout." });
      }

      // 1. Create a new Fourthwall cart
      const createRes = await fetch(
        `${API_BASE}/carts?storefront_token=${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currency }),
        }
      );

      if (!createRes.ok) {
        const errText = await createRes.text();
        throw new Error(`Failed to create cart (${createRes.status}): ${errText}`);
      }

      const cart = await createRes.json();
      if (!cart?.id) {
        throw new Error("Fourthwall did not return a cart ID.");
      }

      // 2. Add the selected product variant to the cart
      const addRes = await fetch(
        `${API_BASE}/carts/${encodeURIComponent(cart.id)}/add?storefront_token=${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: [{ variantId, quantity: Number(quantity) || 1 }],
          }),
        }
      );

      if (!addRes.ok) {
        const errText = await addRes.text();
        throw new Error(`Failed to add item to cart (${addRes.status}): ${errText}`);
      }

      // 3. Build Fourthwall hosted checkout URL (supports Stripe, Apple Pay, Google Pay, Card)
      const params = new URLSearchParams({
        cartCurrency: currency,
        cartId: cart.id,
      });
      const checkoutUrl = `https://${checkoutDomain}/checkout/?${params.toString()}`;

      return res.status(200).json({ url: checkoutUrl, cartId: cart.id });
    } catch (error) {
      return res.status(500).json({
        error: error.message || "Unable to start Fourthwall checkout.",
      });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed" });
}
