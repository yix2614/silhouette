// Development only. Operates synchronously on a rendered fixture in a disposable
// browser page. No probes, DOM handles or strings go into the client template.
import type {Capture} from './scan'

const segments=new Intl.Segmenter(undefined,{granularity:'grapheme'})
function variants(original:string){
  const value=original.trim()
  if(!/[\p{L}\p{N}]/u.test(value))return []
  const wrap=(v:string)=>original.replace(value,()=>v)
  const numeric=value.match(/^([^\d]*)(\d+)([^\d]*)$/)
  if(numeric){
    const [,prefix,digits,suffix]=numeric
    return [digits.slice(0,Math.max(1,Math.ceil(digits.length/2))),digits+'88']
      .map(d=>wrap(prefix+d+suffix))
  }
  const chars=Array.from(segments.segment(value),s=>s.segment)
  const head=chars.slice(0,Math.max(1,Math.round(chars.length*.6))).join('').trimEnd()
  const space=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value)?'':' '
  return [wrap(head),wrap(value+space+head)]
}

type Part=Capture['parts'][number]
const near=(a:number,b:number)=>Math.abs(a-b)<.1
const unchanged=(a:DOMRect,b:DOMRect)=>near(a.x,b.x)&&near(a.y,b.y)&&near(a.width,b.width)&&near(a.height,b.height)
const exclude='svg,script,style,textarea,input,select,option,[hidden],[aria-hidden="true"],[contenteditable]'

export function probeContent(root:HTMLElement,tree:Capture){
  let tested=0,adjusted=0
  function visit(el:Element,part:Part){
    if(part.action==='Skip'||part.source&&part.action==='Merge'||part.inline||el.matches(exclude))return
    if(part.action!=='Merge'){
      // capture preserves direct DOM order, including skipped siblings.
      part.children.forEach((child,i)=>{if(child.tag!=='#text')visit(el.children[i],child)})
      return
    }
    if(!['block','control','text','time'].includes(part.role)||part.lines.length>1)return
    // A definite size or a flex slot with a zero basis and zero minimum
    // cannot follow the glyphs. Avoid forced layout for these common cases.
    const width=el.computedStyleMap?.().get('width')?.toString()
    const style=getComputedStyle(el)
    if(width&&/^\d+(\.\d+)?(px|%)$/.test(width)&&style.flexGrow==='0'&&
        (style.flexShrink==='0'||!getComputedStyle(el.parentElement!).display.endsWith('flex')))return
    if(style.flexGrow!=='0'&&parseFloat(style.flexBasis)===0&&style.minWidth==='0px'&&
       getComputedStyle(el.parentElement!).flexDirection.startsWith('row'))return
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
    let text:Text|undefined
    while(walker.nextNode()){
      const n=walker.currentNode as Text
      if(!n.data.trim()||n.parentElement?.closest(exclude))continue
      // Inline fragments with mixed formatting stay at their baseline size.
      if(text)return
      text=n
    }
    if(!text)return
    const original=text.data,values=variants(original)
    if(!values.length)return
    const parent=el.parentElement!
    const bounds=parent.getBoundingClientRect(),box=el.getBoundingClientRect()
    const siblings=Array.from(parent.children).filter(s=>s!==el).map(s=>[s,s.getBoundingClientRect()] as const)
    const probes:DOMRect[]=[]
    tested++
    try{
      for(const value of values){
        text.data=value
        const next=el.getBoundingClientRect()
        if(!near(box.height,next.height)||!near(box.top,next.top)||
            !unchanged(bounds,parent.getBoundingClientRect())||
            next.left<bounds.left-.1||next.right>bounds.right+.1||
            siblings.some(([s,b])=>!unchanged(b,s.getBoundingClientRect())))return
        probes.push(next)
      }
    }finally{
      text.data=original
    }
    const [a,b]=probes
    if(near(a.width,b.width)||a.width>box.width+.1||b.width<box.width-.1)return
    const anchor=[0,.5,1].find(t=>probes.every(r=>near(r.left+t*r.width,box.left+t*box.width)))
    if(anchor===undefined)return
    // Limit expansion to half the gap so two independently sampled neighbours
    // never claim the same space, even with absolutely positioned siblings.
    let delta=(a.width+b.width)/2-box.width
    for(const [,s] of siblings){
      if(s.bottom<=box.top||s.top>=box.bottom||!s.width)continue
      if(s.left>=box.right&&anchor<1)delta=Math.min(delta,(s.left-box.right)/(2*(1-anchor)))
      if(s.right<=box.left&&anchor>0)delta=Math.min(delta,(box.left-s.right)/(2*anchor))
    }
    if(near(delta,0))return
    if(part.lines.length){
      const line=part.lines[0]
      if(line.start===undefined||!line.available||line.available+delta<=0)return
      line.start-=anchor*delta
      line.available+=delta
    }
    part.rect.left-=anchor*delta
    part.rect.width+=delta
    adjusted++
  }
  tree.parts.forEach((part,i)=>visit(root.children[i],part))
  return {tested,adjusted}
}
