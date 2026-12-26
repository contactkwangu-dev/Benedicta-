export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PAYSTACK_SECRET_KEY, RESEND_API_KEY, EMAIL_FROM } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !PAYSTACK_SECRET_KEY) return Response.json({ error: "Payment service is not configured." }, { status: 503 });
  try {
    const { reference } = await req.json();
    if (typeof reference !== "string" || !/^BN-[A-F0-9]{10}$/.test(reference)) return Response.json({ error: "Invalid reference." }, { status: 400 });
    const [verify, lookup] = await Promise.all([
      fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` } }),
      fetch(`${SUPABASE_URL}/rest/v1/orders?ref=eq.${encodeURIComponent(reference)}&select=id,ref,total,amount_ngn,status,customer&limit=1`, { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` } })
    ]);
    const payment = await verify.json(), rows = await lookup.json(), order = rows?.[0];
    if (!verify.ok || !payment.status || payment.data?.status !== "success" || !order) return Response.json({ error: "Payment could not be verified." }, { status: 400 });
    const expected = Math.round(Number(order.amount_ngn ?? order.total) * 100);
    if (payment.data.amount !== expected || payment.data.currency !== "NGN") return Response.json({ error: "Payment amount does not match this order." }, { status: 409 });
    const updated = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${order.id}`, { method: "PATCH", headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ status: "Payment Confirmed" }) });
    if (!updated.ok) return Response.json({ error: "Payment received but order update failed; contact support." }, { status: 502 });
    if (RESEND_API_KEY && EMAIL_FROM && order.customer?.email) {
      await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: EMAIL_FROM, to: [order.customer.email], subject: `Payment confirmed — ${reference}`, html: `<p>We have confirmed payment for order <strong>${reference}</strong>.</p>` }) });
    }
    return Response.json({ verified: true, reference });
  } catch { return Response.json({ error: "Unable to verify payment." }, { status: 500 }); }
};
