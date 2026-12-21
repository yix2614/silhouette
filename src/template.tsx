import {memo,useLayoutEffect,useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import presets from './templates.json'
import type {Sample} from './examples'
import type {Layout,Shape} from './scan'
import {SilhouetteShapes} from './silhouette'

type Snapshot=[number,number[][]]
const sets=presets as unknown as Record<Sample,Record<number,Snapshot>>
const kinds=['box','text','frame','portrait','stack-item'] as const

// Interpolate positions and sizes between samples with matching structure.
// At a wrap breakpoint use a single intact layout. Never pair unrelated lines.
export function layoutFor(kind:Sample,width:number):Layout{
  const samples=sets[kind]
  if(!samples)return {height:0,boxes:[]}
  const sizes=Object.keys(samples).map(Number)
  const lo=sizes.filter(w=>w<=width).at(-1)??sizes[0]
  const hi=sizes.find(w=>w>=width)??lo
  const a=samples[lo][1],b=samples[hi][1]
  const jump=hi-lo===1
  const blend=!jump&&lo!==hi&&a.length===b.length&&a.every((s,i)=>s.length===b[i].length&&b[i][0]===s[0]&&b[i][8]===s[8]&&(s[0]!==2||s[6]===b[i][6]))
  const t=blend?(width-lo)/(hi-lo):Number(!jump&&width-lo>hi-width)
  const mix=(x:number,y:number)=>x+(y-x)*t
  const scale=width/mix(lo,hi)
  const rows=blend?a.map((s,i)=>s.map((n,j)=>mix(n,b[i][j]))):t?b:a
  const boxes:Shape[]=rows.map(([type,x,y,w,h,r,available,anchor,line])=>{
    const circle=(type===0||type===3||type===4)&&Math.abs(w-h)<.2
    const span=circle?w:w*scale
    return {kind:kinds[type],left:Math.max(0,Math.min(width-span,x*scale)),top:y,width:span,height:h,
      borderRadius:r+'px',paint:type===2?available:undefined,available:type===1?available*scale:undefined,anchor,
      line:line===2?'last':line===1?'body':undefined}
  })
  return {height:mix(samples[lo][0],samples[hi][0]),boxes}
}

// This component does not accept content, a reference to the live UI, or an
// API payload. ResizeObserver watches only its own available inline size.
export const TemplateSilhouette=memo(function TemplateSilhouette({kind,lastLine}:{kind:Sample,lastLine:number}){
  const root=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState(304)
  useLayoutEffect(()=>{
    const el=root.current!
    let before=el.getBoundingClientRect().width
    if(before>0)setWidth(before)
    const observer=new ResizeObserver(([entry])=>{
      const w=entry.contentRect.width
      if(w>0&&w!==before){before=w;flushSync(()=>setWidth(w))}
    })
    observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  return <div ref={root} className="template"><SilhouetteShapes layout={layoutFor(kind,width)} lastLine={lastLine}/></div>
})
