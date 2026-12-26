export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PAYSTACK_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !PAYSTACK_SECRET_KEY)
    return Response.json({ error: "Payment service is not configured." }, { status: 503 });
  try {
    const { ref } = await req.json();
    if (typeof ref !== "string" || !/^BN-[A-F0-9]{10}$/.test(ref)) return Response.json({ error: "Invalid order reference." }, { status: 400 });
    const lookup = await fetch(`${SUPABASE_URL}/rest/v1/orders?ref=eq.${encodeURIComponent(ref)}&select=ref,total,amount_ngn,customer,status&limit=1`, {
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` }
    });
    const rows = await lookup.json(); const order = rows?.[0];
    if (!order || order.status === "Cancelled") return Response.json({ error: "Order not found or cancelled." }, { status: 404 });
    const amount = Math.round(Number(order.amount_ngn ?? order.total) * 100);
    if (!Number.isSafeInteger(amount) || amount <= 0 || !order.customer?.email) return Response.json({ error: "Order payment details are incomplete." }, { status: 400 });
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email: order.customer.email, amount, currency: "NGN", reference: ref, callback_url: `${new URL(req.url).origin}/payment/verify?reference=${encodeURIComponent(ref)}` })
    });
    const result = await response.json();
    if (!response.ok || !result.status) return Response.json({ error: result.message || "Could not initialize payment." }, { status: 502 });
    return Response.json({ authorization_url: result.data.authorization_url, reference: ref });
  } catch { return Response.json({ error: "Unable to initialize payment." }, { status: 500 }); }
};
