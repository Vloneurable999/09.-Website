// api/checkout.js
// Creates a hosted Stripe Checkout Session for a raveyn merch item
// and redirects straight to checkout.stripe.com (never to Fourthwall).

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    return res.status(500).json({
      error: "Missing STRIPE_SECRET_KEY in Vercel environment variables.",
    });
  }

  try {
    const {
      name,
      size = "One Size",
      priceCents,
      currency = "usd",
      image,
      productId = "",
      variantId = "",
      quantity = 1,
    } = req.body || {};

    const amount = Math.round(Number(priceCents));
    if (!name || !Number.isFinite(amount) || amount < 50) {
      return res.status(400).json({
        error: "Invalid product name or price for Stripe Checkout.",
      });
    }

    const origin =
      req.headers.origin ||
      (req.headers.host ? `https://${req.headers.host}` : "https://www.raveyns.com");

    const absoluteImage =
      typeof image === "string" && image.startsWith("http")
        ? image
        : typeof image === "string" && image.startsWith("/")
        ? `${origin}${image}`
        : "";

    const params = new URLSearchParams();
    params.append("mode", "payment");
    params.append("success_url", `${origin}/?merch=success&session_id={CHECKOUT_SESSION_ID}#merchSuccess`);
    params.append("cancel_url", `${origin}/#merch`);
    params.append("shipping_address_collection[allowed_countries][0]", "US");
    params.append("shipping_address_collection[allowed_countries][1]", "CA");
    params.append("shipping_address_collection[allowed_countries][2]", "GB");
    params.append("shipping_address_collection[allowed_countries][3]", "AU");
    params.append("billing_address_collection", "auto");
    params.append("allow_promotion_codes", "true");

    // Line item details
    params.append("line_items[0][quantity]", String(Math.max(1, Number(quantity) || 1)));
    params.append("line_items[0][price_data][currency]", String(currency).toLowerCase());
    params.append("line_items[0][price_data][unit_amount]", String(amount));
    params.append("line_items[0][price_data][product_data][name]", `${name} (${size})`);
    params.append(
      "line_items[0][price_data][product_data][description]",
      `Official raveyn merch — Size: ${size}`
    );

    if (absoluteImage) {
      params.append("line_items[0][price_data][product_data][images][0]", absoluteImage);
    }

    // Metadata for fulfillment / order lookup
    params.append("metadata[product_id]", String(productId));
    params.append("metadata[variant_id]", String(variantId));
    params.append("metadata[size]", String(size));

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const session = await stripeRes.json();

    if (!stripeRes.ok || !session.url) {
      throw new Error(session?.error?.message || "Stripe failed to create a checkout session.");
    }

    return res.status(200).json({ url: session.url, sessionId: session.id });
  } catch (error) {
    return res.status(500).json({
      error: error.message || "Unable to launch Stripe Checkout.",
    });
  }
}
