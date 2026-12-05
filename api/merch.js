// api/merch.js
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const STORE_URL = 'https://shop.raveyns.com';

  try {
    const response = await fetch(STORE_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; raveyns-merch-sync/1.0)',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });

    if (!response.ok) {
      throw new Error(`Fourthwall store returned status ${response.status}`);
    }

    const html = await response.text();
    const products = [];
    const seenUrls = new Set();

    // 1. Parse JSON-LD structured product blocks if present on storefront
    const ldRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let ldMatch;
    while ((ldMatch = ldRegex.exec(html)) !== null) {
      try {
        const parsed = JSON.parse(ldMatch[1].trim());
        const items = Array.isArray(parsed)
          ? parsed
          : parsed['@graph'] || (parsed.itemListElement ? parsed.itemListElement.map((el) => el.item || el) : [parsed]);

        for (const item of items) {
          if (!item || (item['@type'] !== 'Product' && !item.image)) continue;

          const rawUrl = item.url || item['@id'] || '';
          const fullUrl = rawUrl.startsWith('http')
            ? rawUrl
            : rawUrl
            ? `${STORE_URL}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`
            : STORE_URL;

          const image = Array.isArray(item.image) ? item.image[0] : item.image?.url || item.image;
          const offers = Array.isArray(item.offers) ? item.offers[0] : item.offers;
          const price = offers?.price ? `$${Number(offers.price).toFixed(2)}` : null;

          if (image && !seenUrls.has(fullUrl)) {
            seenUrls.add(fullUrl);
            products.push({
              title: item.name || 'Merch Item',
              url: fullUrl,
              image,
              price,
              available: offers?.availability ? !offers.availability.includes('OutOfStock') : true
            });
          }
        }
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    }

    // 2. Fallback: Extract product links (/products/...) and resolve their Open Graph metadata
    if (products.length === 0) {
      const linkRegex = /href=["'](\/products\/[a-zA-Z0-9_-]+)["']/g;
      const productPaths = new Set();
      let linkMatch;
      while ((linkMatch = linkRegex.exec(html)) !== null) {
        productPaths.add(linkMatch[1]);
      }

      const fetched = await Promise.all(
        Array.from(productPaths).slice(0, 8).map(async (path) => {
          const productUrl = `${STORE_URL}${path}`;
          try {
            const pRes = await fetch(productUrl, {
              headers: { 'User-Agent': 'Mozilla/5.0 (compatible; raveyns-merch-sync/1.0)' }
            });
            if (!pRes.ok) return null;
            const pHtml = await pRes.text();

            const titleMatch = pHtml.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i)
              || pHtml.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:title["']/i);
            const imgMatch = pHtml.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i)
              || pHtml.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
            const priceMatch = pHtml.match(/<meta[^>]*property=["']product:price:amount["'][^>]*content=["']([^"']+)["']/i)
              || pHtml.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']product:price:amount["']/i);

            if (!imgMatch) return null;

            return {
              title: titleMatch ? titleMatch[1].replace(/\s*[|–-]\s*raveyn.*$/i, '').trim() : 'Merch Item',
              url: productUrl,
              image: imgMatch[1],
              price: priceMatch ? `$${Number(priceMatch[1]).toFixed(2)}` : null,
              available: true
            };
          } catch {
            return null;
          }
        })
      );

      for (const item of fetched) {
        if (item) products.push(item);
      }
    }

    // Cache on Vercel Edge for 1 hour, serve stale for 24h while revalidating
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({
      store: STORE_URL,
      updatedAt: new Date().toISOString(),
      products
    });
  } catch (error) {
    res.setHeader('Cache-Control', 's-maxage=60');
    return res.status(200).json({
      store: STORE_URL,
      updatedAt: new Date().toISOString(),
      products: [],
      fallback: true,
      error: error.message
    });
  }
}
