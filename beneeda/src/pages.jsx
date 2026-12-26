import React,{useEffect,useState} from 'react'
import {db} from './db'
const P={search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5',user:'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1-8 15-8 16 0',heart:'M12 20C-4 10 6-1 12 7c6-8 16 3 0 13',cart:'M3 4h3l2 11h10l3-8H7M9 20h.1M17 20h.1',truck:'M2 6h12v11H2zM14 10h5l3 4v3h-8M6 19h.1M18 19h.1',shield:'M12 3l8 3c0 8-3 13-8 15-5-2-8-7-8-15zM8 12l3 3 5-6',phone:'M4 16v-4a8 8 0 0 1 16 0v4M4 14h3v5H4zM17 14h3v5h-3z',gift:'M4 10h16v11H4zM3 7h18v3H3zM12 7v14M12 7C5 6 8 0 12 7c4-7 7-1 0 0'}
export const Icon=({n})=><svg viewBox="0 0 24 24" width="1.4em" height="1.4em" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]}/></svg>
export const info={
 story:['Our Story','Be.Needa was created in Abuja for women who want to dress with confidence. Need Her & Be Her.'],
 size:['Size Guide','Bust / waist / hips in cm (please confirm with our own measurements). XS 80/62/88. S 86/68/94. M 92/74/100. L 98/80/106. XL 104/86/112. XXL 110/92/118.'],
 shipping:['Shipping Information','We deliver in Abuja and across Nigeria. Delivery fees are shown at checkout. Contact us on WhatsApp for delivery estimates.'],
 returns:['Returns and Refunds','Draft policy. Contact us on WhatsApp or by email with your order reference before returning any item.'],
 privacy:['Privacy Policy','Draft policy. We use your details only to manage your account and orders. Contact us to correct or delete them.'],
 terms:['Terms and Conditions','Draft terms. An order is confirmed after your bank transfer has been verified.']}
export function Newsletter(){
 const [msg,setMsg]=useState('')
 return <form className="news" onSubmit={async e=>{e.preventDefault();if(!db)return setMsg('Demo mode: not saved.');const {error}=await db.from('subscribers').insert({email:e.target.email.value});setMsg(error&&error.code!=='23505'?'Could not subscribe. Try again.':'You are subscribed.')}}><label>Join our newsletter <input name="email" type="email" required placeholder="Email"/></label><button>Subscribe</button><span>{msg}</span></form>
}
export function Account(){
 const [user,setUser]=useState(null),[orders,setOrders]=useState([]),[msg,setMsg]=useState('')
 useEffect(()=>{if(!db)return;const {data}=db.auth.onAuthStateChange((e,s)=>{setUser(s?.user||null);if(e==='PASSWORD_RECOVERY')setMsg('Enter your new password below.')});return()=>data.subscription.unsubscribe()},[])
 useEffect(()=>{if(user)db.from('orders').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).then(({data})=>setOrders(data||[]));else setOrders([])},[user])
 async function send(e){e.preventDefault();if(!db)return setMsg('Demo mode: accounts work after Supabase is connected.')
  const f=Object.fromEntries(new FormData(e.target)),mode=e.nativeEvent.submitter.value
  const r=mode==='new'?await db.auth.signUp({email:f.email,password:f.password,options:{data:{name:f.name}}}):mode==='reset'?await db.auth.resetPasswordForEmail(f.email,{redirectTo:location.origin}):mode==='change'?await db.auth.updateUser({password:f.password}):await db.auth.signInWithPassword(f)
  setMsg(r.error?r.error.message:mode==='new'||mode==='reset'?'Check your email to continue.':mode==='change'?'Password changed.':'')}
 return <section className="narrow"><h2 className="title">My Account</h2><p role="status">{msg}</p>{user?<><p>{user.email}</p><h3>My orders</h3>{orders.map(o=><p key={o.id}>{o.ref}: ₦{o.total.toLocaleString()}, {o.status}</p>)}{!orders.length&&<p>No orders yet.</p>}
  <form onSubmit={send}><input name="password" type="password" minLength="8" required placeholder="New password"/><button value="change">Change password</button></form><button onClick={()=>db.auth.signOut()}>Log out</button></>
  :<form onSubmit={send}><input name="name" placeholder="Name (new accounts)"/><input name="email" type="email" required placeholder="Email"/><input name="password" type="password" minLength="8" placeholder="Password"/><button className="btn" value="in">Log in</button><button value="new">Create account</button><button value="reset" formNoValidate>Forgot password</button></form>}</section>
}

export function TrackOrder(){
 const [ref,setRef]=useState(''),[phone,setPhone]=useState(''),[order,setOrder]=useState(null),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 async function lookup(e){e.preventDefault();if(!db)return setMsg('Order tracking requires the connected store database.');setBusy(true);const {data,error}=await db.rpc('public_track_order',{p_ref:ref.trim().toUpperCase(),p_phone:phone.trim()});setBusy(false);if(error)return setMsg(error.message);if(!data?.length){setOrder(null);return setMsg('No order matches this reference and phone number.')}setOrder(data[0]);setMsg('')}
 async function proof(e){const file=e.target.files?.[0];if(!file||!order)return;if(file.size>5e6)return setMsg('Choose a file smaller than 5 MB.');setBusy(true);const path=order.ref+'/'+Date.now()+'-'+file.name.replace(/[^\w.]/g,'_');const upload=await db.storage.from('payment-proofs').upload(path,file);if(upload.error){setBusy(false);return setMsg(upload.error.message)}const {data:ok,error}=await db.rpc('submit_payment_proof',{p_ref:order.ref,p_phone:phone.trim(),p_url:path});setBusy(false);setMsg(error?error.message:ok?'Payment proof uploaded. Our team will verify it.':'The order could not be updated. Please confirm the reference and phone number.');e.target.value=''}
 const steps=['Awaiting Payment Verification','Payment Confirmed','Production','Quality Control','Ready for Dispatch','Shipped','Delivered','Cancelled']
 const current=steps.indexOf(order?.status)
 return <section className="narrow"><h2 className="title">Track your order</h2><p>Enter your order reference and the phone number used at checkout. No account is required.</p><form onSubmit={lookup}><input value={ref} onChange={e=>setRef(e.target.value)} placeholder="Order reference (e.g. BN-1234567890)" required/><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Checkout phone number" required/><button className="btn" disabled={busy}>Find order</button></form><p role="status">{msg}</p>{order&&<div className="tracking-result"><h3>{order.ref}</h3><p>Status: <b>{order.status}</b></p><p>Total: ₦{Number(order.total).toLocaleString()}</p><p>Tracking number: {order.tracking_number||'Not yet available'}</p><ol className="tracking-steps">{steps.map((step,i)=><li className={order.status==='Cancelled'?(step==='Cancelled'?'done':''):(i<=current&&step!=='Cancelled'?'done':'')} key={step}>{step}</li>)}</ol>{order.status==='Awaiting Payment Verification'&&<label>Upload payment proof (image or PDF, max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} onChange={proof}/></label>}{order.status_history?.length>0&&<h3>Order updates</h3>}{(order.status_history||[]).map((x,i)=><p key={i}>{x.status} · {new Date(x.at).toLocaleString()}</p>)}</div>}</section>
}
