import React from 'react'
const Svg=({c,children})=><svg className={c} viewBox="0 0 64 48" width="72" height="54" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
const Wheel=({x})=><g className="wheel"><circle cx={x} cy="38" r="6" fill="#f1e2de"/><path d={`M${x-6} 38h12M${x} 32v12`} strokeWidth="1.4"/></g>
const list=[
 [['Fast Delivery','Across Nigeria'],<Svg c="truck"><path className="speed" d="M1 14h8M0 22h6M2 30h7"/><g className="body"><path d="M13 8h27v27H13z" fill="#D8BFC3"/><path d="M40 17h11l9 10v8H40z" fill="#fff"/><path d="M45 21h5l5 6H45z"/></g><Wheel x={22}/><Wheel x={50}/><path className="road" d="M4 46h58"/></Svg>],
 [['Secure Payments','(Bank Transfer)'],<Svg c="shield"><path d="M32 4l18 6c0 18-7 29-18 34C21 39 14 28 14 10z" fill="#fff"/><path className="check" pathLength="1" d="M23 23l7 7 12-13"/></Svg>],
 [['Dedicated Support','+234 903 483 0773'],<Svg c="support"><path d="M17 30v-8a15 15 0 0 1 30 0v8"/><rect x="13" y="24" width="9" height="14" rx="3" fill="#D8BFC3"/><rect x="42" y="24" width="9" height="14" rx="3" fill="#D8BFC3"/><path d="M47 38c0 5-6 6-13 6"/><path className="wave" d="M7 23q-4 8 0 16M57 23q4 8 0 16"/></Svg>],
 [['A Fashion Brand','With Intention'],<Svg c="gift"><g className="spark"><path d="M32 16V5M24 17l-6-9M40 17l6-9"/></g><path d="M16 26h32v19H16z" fill="#D8BFC3"/><path d="M32 26v19"/><g className="lid"><path d="M12 18h40v8H12z" fill="#fff"/><path d="M32 18v8M32 18c-14 0-12-13 0 0 12-13 14 0 0 0"/></g></Svg>]]
export default function Perks(){return <div className="perks">{list.map(([[a,b],icon])=><span key={a}>{icon}<b>{a}<br/>{b}</b></span>)}</div>}
