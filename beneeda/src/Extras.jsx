import React,{useEffect,useState} from 'react'
import {db} from './db'
// Slug shown in Supabase: Edge Functions > function > Settings (URL ends with it)
const EMAIL_FUNCTION='smooth-action'
import AiWriter from './AiWriter'
export default function Extras(){
 const [can,setCan]=useState({}),[zones,setZones]=useState([]),[msg,setMsg]=useState('')
 const load=()=>db.from('shipping_zones').select('*').order('state').then(({data})=>setZones(data||[]))
 useEffect(()=>{if(!db)return;const check=()=>Promise.all(['orders','marketing'].map(p=>db.rpc('can_manage',{p_permission:p}))).then(([o,m])=>{setCan({orders:!!o.data,marketing:!!m.data});load()});check()
  const {data}=db.auth.onAuthStateChange(()=>setTimeout(check));return()=>data.subscription.unsubscribe()},[])
 async function zone(e){e.preventDefault();const f=e.target;const {error}=await db.from('shipping_zones').upsert({state:f.state.value.trim(),fee:+f.fee.value});setMsg(error?error.message:'Delivery fee saved.');if(!error){f.reset();load()}}
 async function news(e){e.preventDefault();if(!confirm('Send this email to subscribers?'))return;setMsg('Sending...')
  const {data,error}=await db.functions.invoke(EMAIL_FUNCTION,{body:{subject:e.target.subject.value,text:e.target.text.value}})
  setMsg(error?'Sending failed. Check the send-email function logs.':`Sent: ${data.sent}. Still waiting: ${data.left}.`)}
 return <section className="narrow"><p role="status">{msg}</p>
  {can.orders&&<><h2>Delivery fees by state</h2>{zones.map(z=><p className="line" key={z.state}>{z.state}: ₦{z.fee.toLocaleString()}<button onClick={async()=>{if(confirm('Delete '+z.state+'?')){await db.from('shipping_zones').delete().eq('state',z.state);load()}}}>Delete</button></p>)}<form onSubmit={zone}><input name="state" placeholder="State, e.g. Lagos" required/><input name="fee" type="number" min="0" placeholder="Fee in Naira" required/><button className="btn">Save fee</button></form></>}
  {can.marketing&&<><h2>Send newsletter</h2><form onSubmit={news}><input name="subject" placeholder="Subject" required/><textarea name="text" rows="6" placeholder="Message" required/><button className="btn">Send</button></form></>}
  {can.marketing&&<AiWriter/>}
 </section>
}
