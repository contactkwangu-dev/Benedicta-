import { createClient } from 'npm:@supabase/supabase-js@2'
const env = (k: string) => Deno.env.get(k) ?? ''
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const user = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { data: allowed } = await user.rpc('can_manage', { p_permission: 'content' })
  if (!allowed) return reply({ error: 'Forbidden' }, 403)
  const { kind, details, language } = await req.json().catch(() => ({}))
  if (!details || String(details).length > 2000) return reply({ error: 'Add a short description.' }, 400)
  const prompt = `You write for Be.Needa, a women's fashion brand in Abuja (affordable luxury, "Need Her & Be Her").
Write a ${kind} in ${language}. Use only the facts given; never invent fabric, price, stock or delivery promises. No emojis. Return only the text.
Facts: ${details}`
  const model = env('GEMINI_MODEL') || 'gemini-3.8-flash'
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': env('GEMINI_API_KEY'), 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  })
  const data = await r.json()
  const text = data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('')
  if (!r.ok || !text) { console.error(JSON.stringify(data)); return reply({ error: 'Gemini could not write the text.' }, 502) }
  return reply({ text })
})
