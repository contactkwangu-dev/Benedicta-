import React,{useEffect,useRef,useState} from 'react'
import {db} from './db'
export default function ImageField({name,label,multiple,initial}){
 const [urls,setUrls]=useState(initial||[]),[msg,setMsg]=useState(''),box=useRef(null)
 useEffect(()=>{const f=box.current?.closest('form'),r=()=>setUrls([]);f?.addEventListener('reset',r);return()=>f?.removeEventListener('reset',r)},[])
 async function pick(e){
  const files=[...e.target.files].slice(0,multiple?10:1),input=e.target,added=[];setMsg('Uploading...')
  for(const file of files){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5e6){setMsg(`${file.name}: use a JPG, PNG or WebP photo under 5 MB.`);continue}
   const path=`products/${Date.now()}-${Math.random().toString(36).slice(2,7)}-${file.name.replace(/[^\w.]/g,'_')}`
   const up=await db.storage.from('images').upload(path,file)
   if(up.error){setMsg(up.error.message);return}
   added.push(db.storage.from('images').getPublicUrl(path).data.publicUrl)
  }
  if(added.length){setUrls(u=>multiple?[...u,...added]:added);setMsg('Photo added. Click Save to keep it.')}
  input.value=''
 }
 return <div ref={box} className="img-field"><span>{label}</span>
  <input type="hidden" name={name} value={urls.join(',')}/>
  <input type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} onChange={pick} aria-label={label}/>
  <small>{msg}</small>
  <div className="thumbs">{urls.map(u=><span key={u}><img src={u} alt=""/><button type="button" onClick={()=>setUrls(x=>x.filter(y=>y!==u))}>Remove</button></span>)}</div>
 </div>
}
