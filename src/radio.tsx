import {useId} from 'react'

// The same small radio is used in the product detail and the colour grid.
export function Radio({tone}:{tone:string}){
  const id=useId().replace(/:/g,'')
  const paint=(k:string)=>'url(#'+id+k+')'
  return <svg aria-hidden="true" viewBox="0 0 300 150" className="radio" style={{color:tone}}>
    <defs>
      <pattern id={id+'holes'} width="4.5" height="4.5" patternUnits="userSpaceOnUse">
        <circle cx="2.3" cy="2.8" r="1.35" fill="white" opacity=".32"/>
        <circle cx="2.3" cy="2.2" r="1.35" fill="#261708"/>
      </pattern>
      <linearGradient id={id+'light'} x2="0" y2="1">
        <stop stopColor="white" stopOpacity=".35"/><stop offset=".05" stopColor="white" stopOpacity=".09"/>
        <stop offset=".87" stopOpacity=".03"/><stop offset="1" stopOpacity=".24"/>
      </linearGradient>
      <linearGradient id={id+'steel'}>
        {['#545456','#ccc','#f7f6f3','#c7c7c3','#838481','#dededb','#777'].map((c,i)=>
          <stop key={c} offset={i/6} stopColor={c}/>)}
      </linearGradient>
      <radialGradient id={id+'shadow'}><stop stopOpacity=".32"/><stop offset="1" stopOpacity="0"/></radialGradient>
      <linearGradient id={id+'knob'} x2=".25" y2="1"><stop stopColor="#55534f"/><stop offset="1" stopColor="#171714"/></linearGradient>
    </defs>
    <ellipse cx="154" cy="130" rx="108" ry="13" fill={paint('shadow')}/>
    <ellipse cx="154" cy="128" rx="91" ry="6" fill={paint('shadow')}/>
    <g transform="translate(54,25)">
      <rect x="7" y="95" width="17" height="8" rx="3" fill="#252421"/>
      <rect x="162" y="95" width="17" height="8" rx="3" fill="#252421"/>
      <rect x="12" y="-5" width="90" height="7" rx="3" fill={paint('steel')}/>
      {[128,152].map((x,i)=><g key={x}><rect x={x} y={-6-i*3} width="17" height="12" rx="2" fill={paint('knob')}/>
        {Array.from({length:7},(_,j)=><path key={j} d={'M'+(x+2+j*2)+' '+(-5-i*3)+'v8'} stroke="#111" opacity=".5"/>)}</g>)}
      <rect width="192" height="101" rx="13" fill="currentColor"/>
      <rect width="192" height="101" rx="13" fill={paint('light')}/>
      <rect x="1.5" y="1.5" width="189" height="98" rx="12" fill="none" stroke="#fff" strokeOpacity=".32"/>
      <rect x="10" y="10" width="91" height="81" rx="7" fill={paint('holes')}/>
      <rect x="110" y="12" width="70" height="23" rx="4" fill="#191a18"/>
      {Array.from({length:29},(_,i)=><path key={i} d={'M'+(117+i*2)+' 17v'+(i%4===0?7:3)} stroke="#ebe8d5" strokeWidth=".8"/>)}
      <path d="M155 14v19" stroke="#ff622d" strokeWidth="2"/>
      <text x="117" y="30" fill="#ddd" fontSize="5" letterSpacing=".75">88   92   96   100   104</text>
      <circle cx="157" cy="67" r="23" fill="#221c11" opacity=".32"/>
      <circle cx="156" cy="65" r="22" fill={paint('knob')}/>
      <circle cx="156" cy="63" r="19.5" fill={paint('knob')} stroke="#ffffff45"/>
      <path d="M167 48l-5 7" stroke="#fff" strokeWidth="2"/>
      <circle cx="117" cy="53" r="3" fill="#24241e"/><circle cx="117" cy="53" r="1.6" fill="#ffefaa"/>
      <text x="109" y="85" fill="#1c1c18" fontSize="7" fontWeight="700">F–01</text>
    </g>
  </svg>
}
