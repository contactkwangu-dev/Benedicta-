import React,{useEffect,useState} from 'react'
import {db} from './db'
export default function Photos(){
 const [items,setItems]=useState([]),[msg,setMsg]=useState('')
 const load=()=>db.from('products').select('id,name').order('id').then(({data})=>setItems(data||[]))
 useEffect(()=>{load()},[])
 async function change(e,save){
  const input=e.target,file=input.files[0];if(!file)return
  if(file.size>5e6)return setMsg('Choose a photo smaller than 5 MB.')
  setMsg('Uploading...')
  const path=Date.now()+'-'+file.name.replace(/[^\w.]/g,'_')
  const up=await db.storage.from('images').upload(path,file);if(up.error)return setMsg(up.error.message)
  const {error}=await save(db.storage.from('images').getPublicUrl(path).data.publicUrl)
  setMsg(error?error.message:'Photo changed. Refresh the website to see it.');input.value=''
 }
 const row=(label,save)=><label className="line" key={label}>{label}<input type="file" accept="image/jpeg,image/png,image/webp" style={{width:'auto'}} onChange={e=>change(e,save)}/></label>
 return <div><h2>Website photos</h2><p>{msg}</p>
  {row('Main home photo',url=>db.from('site_images').upsert({key:'hero',url}))}
  {row('Collections banner',url=>db.from('site_images').upsert({key:'collections',url}))}
  {items.map(p=><div key={p.id}>{row(p.name,url=>db.from('products').update({image:url}).eq('id',p.id))}</div>)}
 </div>
}
