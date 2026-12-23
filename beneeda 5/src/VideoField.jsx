import React,{useEffect,useRef,useState} from 'react'
import {db} from './db'
export default function VideoField({name,label,initial}){
 const [urls,setUrls]=useState(initial||[]),[msg,setMsg]=useState(''),box=useRef(null)
 useEffect(()=>{const f=box.current?.closest('form'),r=()=>setUrls([]);f?.addEventListener('reset',r);return()=>f?.removeEventListener('reset',r)},[])
 async function pick(e){
  const files=[...e.target.files].slice(0,3),input=e.target,added=[];setMsg('Uploading, please wait...')
  for(const file of files){
   if(!['video/mp4','video/webm'].includes(file.type)||file.size>50e6){setMsg(`${file.name}: use an MP4 or WebM video under 50 MB.`);continue}
   const path=`products/${Date.now()}-${Math.random().toString(36).slice(2,7)}-${file.name.replace(/[^\w.]/g,'_')}`
   const up=await db.storage.from('videos').upload(path,file)
   if(up.error){setMsg(up.error.message);return}
   added.push(db.storage.from('videos').getPublicUrl(path).data.publicUrl)
  }
  if(added.length){setUrls(u=>[...u,...added]);setMsg('Video added. Click Save to keep it.')}
  input.value=''
 }
 return <div ref={box} className="img-field"><span>{label}</span>
  <input type="hidden" name={name} value={urls.join(',')}/>
  <input type="file" accept="video/mp4,video/webm" multiple onChange={pick} aria-label={label}/>
  <small>{msg}</small>
  <div className="thumbs">{urls.map(u=><span key={u}><video src={u} muted preload="metadata"/><button type="button" onClick={()=>setUrls(x=>x.filter(y=>y!==u))}>Remove</button></span>)}</div>
 </div>
}
