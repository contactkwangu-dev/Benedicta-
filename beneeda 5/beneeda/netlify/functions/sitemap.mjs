export default async () => {
  const base = process.env.URL || "https://shopbeneeda.com";
  const routes = ["", "shop", "collections", "lookbook", "about", "faqs", "contact", "shipping", "returns", "privacy", "terms"];
  let products = [];
  if (process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) {
    try {
      const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/products?select=slug,updated_at&published=eq.true&archived_at=is.null`, { headers: { apikey: process.env.SUPABASE_ANON_KEY } });
      if (r.ok) products = await r.json();
    } catch {}
  }
  const urls = [...routes.map(x => `${base}/${x}`), ...products.filter(p => p.slug).map(p => `${base}/products/${p.slug}`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${u.replaceAll("&","&amp;")}</loc></url>`).join("")}</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
};
