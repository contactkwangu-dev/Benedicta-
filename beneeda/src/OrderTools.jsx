import React from 'react'
import {db} from './db'
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export default function OrderTools({o}){
 const c=o.customer||{},phone=String(c.phone||'').replace(/\D/g,'').replace(/^0/,'234')
 const text=`Hello ${c.name||''}, your Be.Needa order ${o.ref} is now: ${o.status}.${o.tracking_number?` Tracking: ${o.tracking_number}.`:''} Thank you.`
 async function print(){
  const w=window.open('','_blank');if(!w)return alert('Allow pop-ups to print.')
  const lines=Array.isArray(o.items)?o.items:[],ids=lines.map(l=>l.variant).filter(Boolean)
  const {data}=ids.length?await db.from('variants').select('id,size,color,products(name)').in('id',ids):{data:[]}
  const by=Object.fromEntries((data||[]).map(v=>[v.id,v]))
  const rows=lines.map(l=>{const v=by[l.variant];return `<tr><td>${esc(v?.products?.name||'Item '+l.variant)}</td><td>${esc(v?.size||'')} ${esc(v?.color||'')}</td><td>${esc(l.qty)}</td></tr>`}).join('')
  w.document.write(`<!doctype html><title>Delivery note ${esc(o.ref)}</title><style>body{font:15px sans-serif;margin:32px;color:#272323}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ccc;padding:8px;text-align:left}</style><h1>Be.Needa, delivery note</h1><p>Order <b>${esc(o.ref)}</b><br>Tracking: ${esc(o.tracking_number||'-')}</p><h3>Deliver to</h3><p>${esc(c.name)}<br>${esc(c.phone)}<br>${esc(c.address)}, ${esc(c.city)}, ${esc(c.state)} ${esc(c.postal)}<br>${esc(c.country)}</p><table><tr><th>Item</th><th>Size / colour</th><th>Qty</th></tr>${rows}</table><p>Notes: ${esc(c.notes||'-')}</p>`)
  w.document.close();w.focus();w.print()
 }
 return <div className="order-tools"><button type="button" onClick={print}>Print delivery note</button>{phone&&<a className="btn-link" href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">Send update on WhatsApp</a>}</div>
}
