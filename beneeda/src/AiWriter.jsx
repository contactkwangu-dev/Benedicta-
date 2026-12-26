import React,{useState} from 'react'
import {db} from './db'
// Slug shown in Supabase: Edge Functions > function > Settings (URL ends with it)
const AI_FUNCTION='super-action'
export default function AiWriter(){
 const [text,setText]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 async function write(e){e.preventDefault();setBusy(true);setMsg('Writing...')
  const {data:{session}}=await db.auth.getSession()
  const r=await fetch('/.netlify/functions/ai-text',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(session?.access_token||'')},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))})
  const data=await r.json().catch(()=>({})),error=r.ok?null:(data.error||'Request failed')
  setBusy(false);if(error)return setMsg(error);setText(data.text);setMsg('Read and correct the text before publishing.')}
 return <><h2>Writing assistant</h2>
  <form onSubmit={write}><select name="kind" aria-label="Type of text"><option>product description</option><option>newsletter email</option><option>Instagram caption</option><option>page text</option></select><select name="language" aria-label="Language"><option>English</option><option>French</option></select><textarea name="details" rows="4" maxLength="2000" required placeholder="Facts: name, colour, fabric, occasion..."/><button className="btn" disabled={busy}>Generate text</button></form>
  <p role="status">{msg}</p>
  {text&&<><textarea rows="10" style={{width:'100%'}} value={text} onChange={e=>setText(e.target.value)}/><button onClick={()=>navigator.clipboard.writeText(text).then(()=>setMsg('Copied.'))}>Copy text</button></>}
 </>
}
