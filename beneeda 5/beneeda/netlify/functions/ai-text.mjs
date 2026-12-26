export default async req => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const { SUPABASE_URL, SUPABASE_ANON_KEY, GEMINI_API_KEY, GEMINI_MODEL } = process.env
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !GEMINI_API_KEY) return Response.json({ error: 'Missing Netlify variable: SUPABASE_URL, SUPABASE_ANON_KEY or GEMINI_API_KEY.' }, { status: 503 })
  const auth = req.headers.get('authorization') || ''
  const check = await fetch(`${SUPABASE_URL}/rest/v1/rpc/can_manage`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_permission: 'content' })
  })
  if (!check.ok || (await check.json()) !== true) return Response.json({ error: 'Not allowed.' }, { status: 403 })
  const { kind, details, language } = await req.json().catch(() => ({}))
  if (!details || String(details).length > 2000) return Response.json({ error: 'Add a short description.' }, { status: 400 })
  const prompt = `You write for Be.Needa, a women's fashion brand in Abuja (affordable luxury, "Need Her & Be Her").
Write a ${kind} in ${language}. Use only the facts given; never invent fabric, price, stock or delivery promises. No emojis. Return only the text.
Facts: ${details}`
  const model = GEMINI_MODEL || 'gemini-3.8-flash'
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': GEMINI_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  })
  const data = await r.json().catch(() => ({}))
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('')
  if (!r.ok || !text) return Response.json({ error: `Gemini: ${data.error?.message || 'no text returned'}` }, { status: 502 })
  return Response.json({ text })
}
