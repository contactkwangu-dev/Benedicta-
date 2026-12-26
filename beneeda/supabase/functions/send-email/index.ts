import nodemailer from 'npm:nodemailer@6.9.16'
import { createClient } from 'npm:@supabase/supabase-js@2'
const env = (k: string) => Deno.env.get(k) ?? ''
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const token = new URL(req.url).searchParams.get('unsubscribe')
  if (token) {
    const { error } = await db.from('subscribers').update({ unsubscribed: true }).eq('token', token)
    return new Response(error ? 'Could not unsubscribe.' : 'You are unsubscribed from Be.Needa emails.')
  }
  const mail = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: env('GMAIL_USER'), pass: env('GMAIL_APP_PASSWORD') } })
  const from = `Be.Needa <${env('GMAIL_USER')}>`
  const body = await req.json().catch(() => ({}))

  const secret = req.headers.get('x-webhook-secret')
  if (secret) {
    if (!env('WEBHOOK_SECRET') || secret !== env('WEBHOOK_SECRET')) return reply({ error: 'Unauthorized' }, 401)
    const o = body.record, before = body.old_record
    if (o?.status !== 'Payment Confirmed' || before?.status === o.status || !o.customer?.email) return reply({ skipped: true })
    await mail.sendMail({ from, to: o.customer.email, subject: `Payment confirmed: order ${o.ref}`, text: `Hello ${o.customer.name},\n\nWe have confirmed your payment for order ${o.ref}.\n\nThank you,\nBe.Needa` })
    return reply({ sent: 1 })
  }

  const user = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { data: allowed } = await user.rpc('can_manage', { p_permission: 'marketing' })
  if (!allowed) return reply({ error: 'Forbidden' }, 403)
  const { subject, text } = body
  if (!subject || !text) return reply({ error: 'Missing content' }, 400)
  const { data, error } = await db.from('subscribers').select('email,token,last_sent').eq('unsubscribed', false)
  if (error) return reply({ error: error.message }, 500)
  const waiting = data.filter(s => s.last_sent !== subject)
  let sent = 0
  for (const s of waiting.slice(0, 40)) {
    const link = `${env('SUPABASE_URL')}/functions/v1/send-email?unsubscribe=${s.token}`
    await mail.sendMail({ from, to: s.email, subject, text: `${text}\n\nUnsubscribe: ${link}` })
    await db.from('subscribers').update({ last_sent: subject }).eq('email', s.email)
    sent++
  }
  return reply({ sent, left: waiting.length - sent })
})
