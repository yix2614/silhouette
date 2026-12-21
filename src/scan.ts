export type Shape = {
  left:number,top:number,width:number,height:number,borderRadius:string,
  kind:'box'|'text'|'stack-item'|'frame'|'portrait', available?:number, line?:'body'|'last', anchor?:number,
  paint?:number, style?:{backgroundColor:string,border:string,boxShadow:string},
  start?:number, font?:number, ratio?:number, maxEm?:number
}
export type Layout={height:number,boxes:Shape[]}
export type Action='Skip'|'Pass'|'Frame'|'Merge'
export type Decision={action:Action,tag:string,depth:number,why:string,rect:Shape,reviewIf?:string}
type Role='skip'|'row'|'group'|'text'|'time'|'media'|'control'|'icon'|'stack'|'block'
type Rule={selector:string,action:string,reason:string,reviewIf?:string,ratio?:number,maxEm?:number,source?:string,count?:number,shared?:boolean,rowSlot?:boolean|string}
type Part={role:Role,rect:Shape,action:Action,why:string,tag:string,lines:Shape[],children:Part[],
  source?:string,inline?:{shape:Shape,why:string},prefix?:string,align?:{left:number,why:string},reviewIf?:string}
export type Capture={height:number,parts:Part[]}
const textHeightRatio=.72

// Computed backgrounds are blended before comparison, including transparent
// layout wrappers. The first four bits encode outline, shadow, muted and clear.
type Color=[number,number,number,number]
function rgba(raw:string):Color{
  if(raw.startsWith('#')&&raw.length===7)return [parseInt(raw.slice(1,3),16),parseInt(raw.slice(3,5),16),parseInt(raw.slice(5,7),16),1]
  const numbers=raw.match(/[\d.]+/g)?.map(Number)??[]
  if(numbers.length<3)return [0,0,0,0]
  const [r,g,b,a=1]=numbers,unit=raw.startsWith('color(srgb ')?255:1
  return [r*unit,g*unit,b*unit,a]
}
function over(fg:Color,bg:Color):Color{
  const a=fg[3],b=1-a
  return [fg[0]*a+bg[0]*b,fg[1]*a+bg[1]*b,fg[2]*a+bg[2]*b,1]
}
const difference=(a:Color,b:Color)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[2]-b[2]))
function overlap(a:Shape,b:Shape){
  const w=Math.min(a.left+a.width,b.left+b.width)-Math.max(a.left,b.left)
  const h=Math.min(a.top+a.height,b.top+b.height)-Math.max(a.top,b.top)
  const intersection=Math.max(0,w)*Math.max(0,h)
  return intersection/(a.width*a.height+b.width*b.height-intersection)
}


// Only the skill selects groups. Reject a stale decision if the rendered
// children can no longer be joined without covering an independent control.
function canJoinPrefix(el:Element,parts:Part[]){
  const [first,second]=parts
  const lead=el.firstElementChild
  if(!lead||!second||!first||first.action==='Frame'||first.rect.width<1||first.rect.height<1||
     first.action==='Skip'&&first.why!=='Decorative icon')return
  if(lead.matches('button,[role="button"],[role="switch"],a,img,picture,video,canvas')||
     lead.querySelector('img,picture,video,canvas,button,a,[role="switch"]'))return
  const option=lead.matches('input[type="radio"],input[type="checkbox"],[role="radio"],[role="checkbox"]')
  // A painted badge has its own footprint, even if JSX calls its icon a prefix.
  if(first.role==='media'&&!lead.matches('svg'))return
  const glyph=lead.matches('svg')||lead.firstElementChild?.matches('svg')&&lead.childElementCount===1
  if(!option&&!glyph)return
  const max=40
  const a=first.rect,b=second.rect,gap=b.left-a.left-a.width
  if(Math.max(a.width,a.height)>max||gap<-.5||gap>16||a.top+a.height<=b.top||b.top+b.height<=a.top)return
  const labels=second.role==='group'&&second.action==='Pass'?second.children:[second]
  if(!labels.length||!labels.every(c=>(c.role==='text'||c.role==='time')&&c.lines.length&&
      c.lines.every(l=>!l.anchor&&Math.abs(l.left-b.left)<1)))return
  return true
}

function explainWidth(rule:Rule,wrapped=false){
  const source=rule.source==='static'?'Measured':rule.source==='i18n'?'Translation':rule.source==='ugc'?'UGC':'Data'
  const size=rule.source==='static'?'measured':wrapped?'wrapped':
    Math.round((rule.ratio??1)*100)+'%'+(rule.maxEm?' up to '+rule.maxEm+'em':'')
  if(rule.source==='static')return 'Measured · Current text width'
  return 'Skill · '+source+' · '+rule.reason+' · '+size+(rule.shared?' of shared space':'')
}

function inlineGeometry(el:Element,css:CSSStyleDeclaration,row:Part,items:Part[],rule:Rule){
  if(!rule.ratio||rule.count!==items.length)return
  if(items.length<2||items.length!==row.children.length||items.length!==el.children.length||
    !css.display.endsWith('flex')||css.flexDirection!=='row'||css.direction!=='ltr'||
    !['normal','start','flex-start'].includes(css.justifyContent))return
  if(el.matches('nav,[role="tablist"],[role="toolbar"]'))return
  const first=items[0].lines[0]
  if(!first?.font)return
  const start=row.rect.left+parseFloat(css.paddingLeft)+parseFloat(css.borderLeftWidth)
  const available=row.rect.left+row.rect.width-parseFloat(css.paddingRight)-parseFloat(css.borderRightWidth)-start
  for(const [i,item] of items.entries()){
    const l=item.lines[0],child=el.children[i]
    if(!['text','time'].includes(item.role)||item.lines.length!==1||!l.font||l.anchor!==0||l.line||
      Math.abs(l.font-first.font)>1||Math.abs(l.top+l.height/2-first.top-first.height/2)>1.5||
      Math.abs(l.width-item.rect.width)>1||!child.matches('span,small,time,b,i,em,strong')||
      child.matches('[role],[tabindex],[contenteditable]')||child.querySelector('a,button,input,[role],[tabindex]'))return
    const style=getComputedStyle(child),width=child.computedStyleMap?.().get('width')?.toString()
    if(style.flexGrow!=='0'||style.cursor==='pointer'||style.fontVariantNumeric.includes('tabular-nums')||
      width&&!['auto','fit-content','max-content'].includes(width)||
      rgba(style.backgroundColor)[3]>.01||style.backgroundImage!=='none'||style.boxShadow!=='none'||
      ['top','right','bottom','left'].some(side=>parseFloat(style.getPropertyValue('border-'+side+'-width'))>0))return
    const prev=items[i-1]?.rect
    const distance=l.left-(prev?prev.left+prev.width:start)
    if(distance<-.5||distance>(i?16:1))return
  }
  if(available<=0)return
  const last=items[items.length-1].lines[0]
  const width=Math.min(available,last.left+last.width-first.left)
  return {shape:{...first,width,available,start:first.left,ratio:rule.source==='static'?undefined:rule.ratio,maxEm:rule.maxEm},why:explainWidth(rule)}
}

// A filled, content-sized label has no independent text slot. Only use its
// row when the skill requests a width and the free edge is unobstructed.
function sizeLabel(el:Element,box:Shape,rule:Rule){
  const row=el.parentElement
  if(!row||!rule.ratio||rule.source==='static')return
  const style=getComputedStyle(row)
  if(!style.display.endsWith('flex')||style.flexDirection!=='row'||style.direction!=='ltr')return
  const end=['end','flex-end'].includes(style.justifyContent)
  if(end?row.firstElementChild!==el:
    row.lastElementChild!==el||!['start','flex-start','normal'].includes(style.justifyContent))return
  const bounds=row.getBoundingClientRect(),rect=el.getBoundingClientRect()
  const left=bounds.left+parseFloat(style.paddingLeft)+parseFloat(style.borderLeftWidth)
  const right=bounds.right-parseFloat(style.paddingRight)-parseFloat(style.borderRightWidth)
  const room=end?rect.right-left:right-rect.left
  const width=Math.min(room,(right-left)*rule.ratio,
    rule.maxEm?rule.maxEm*parseFloat(getComputedStyle(el).fontSize):Infinity)
  if(width<=0)return
  if(end)box.left+=box.width-width
  box.width=width
}

// One browser read pass. Retain structure, never the text or image source.
export function capture(root:HTMLElement,plan:Rule[]=[],measured=false):Capture {
  const instructions=new Map<Element,Rule>()
  const shared=new Map<Rule,Shape[]>()
  // Only the plan may extend a hug-sized field into omitted trailing space.
  function rowRoom(el:Element,slot:Rule['rowSlot']=true){
    const item=slot==='parent'?el.parentElement:el
    if(!item)return
    const row=item.parentElement
    if(!row)return
    const css=getComputedStyle(row)
    if(!css.display.endsWith('flex')||css.flexDirection!=='row'||css.direction!=='ltr')return
    if(item!==el){
      const box=item.getBoundingClientRect(),label=el.getBoundingClientRect()
      if(Math.abs(box.left-label.left)>1||Math.abs(box.right-label.right)>1)return
    }
    for(let next=item.nextElementSibling;next;next=next.nextElementSibling)
      if(instructions.get(next)?.action!=='skip')return
    const room=row.getBoundingClientRect().right-parseFloat(css.paddingRight)-
      parseFloat(css.borderRightWidth)-el.getBoundingClientRect().left
    if(room>0)return room
  }
  for(const rule of plan)for(const el of root.querySelectorAll(rule.selector)){
    if(instructions.has(el))throw Error('Overlapping silhouette rules for '+rule.selector)
    // The static preview keeps grouping decisions while measuring known copy.
    instructions.set(el,measured&&rule.source?{...rule,source:'static'}:rule)
  }
  const bounds=root.getBoundingClientRect(),range=document.createRange()
  const theme=getComputedStyle(document.documentElement)
  const surface=rgba(theme.getPropertyValue('--surface').trim()||'#ffffff')
  const muted=rgba(theme.getPropertyValue('--surface-muted').trim()||'#f3f3f2')
  let backdrop=rgba(getComputedStyle(document.body).backgroundColor)
  for(let el:HTMLElement|null=root;el&&el!==document.body;el=el.parentElement){
    const bg=rgba(getComputedStyle(el).backgroundColor)
    if(bg[3]===1){backdrop=bg;break}
  }
  const media='img,svg,canvas,video,picture'
  function lines(el:Element,r:DOMRect,css:CSSStyleDeclaration){
    const size=parseFloat(css.fontSize),lh=parseFloat(css.lineHeight)||size*1.2
    const start=r.left+parseFloat(css.paddingLeft)+parseFloat(css.borderLeftWidth)
    const end=r.right-parseFloat(css.paddingRight)-parseFloat(css.borderRightWidth)
    const top=r.top+parseFloat(css.paddingTop)+parseFloat(css.borderTopWidth)
    const height=lh*textHeightRatio
    const align=css.textAlign
    const anchor=align==='center' ? .5 :
      (align==='right'||align==='end'&&css.direction==='ltr'||align==='start'&&css.direction==='rtl')?1:0
    const rows=new Map<number,{left:number,right:number}>()
    range.selectNodeContents(el)
    for(const part of range.getClientRects()){
      const middle=part.y+part.height/2
      const line=Math.floor((middle-top)/lh)
      if(line<0||middle>=r.bottom||part.width<.1)continue
      const row=rows.get(line)
      rows.set(line,{left:Math.max(start,Math.min(row?.left??end,part.x)),
        right:Math.min(end,Math.max(row?.right??start,part.right))})
    }
    const last=Math.max(...rows.keys()),out:Shape[]=[]
    for(const [line,row] of rows){
      const y=top+line*lh+(lh-height)/2
      if(row.right<=row.left||y+height>bounds.bottom+.1)continue
      out.push({kind:'text',left:row.left-bounds.left,top:y-bounds.y,
        width:row.right-row.left,height,borderRadius:'var(--space-1)',
        available:end-start,anchor,line:rows.size===1?undefined:line===last?'last':'body',start:start-bounds.left,font:size})
    }
    return out
  }
  function walk(el:Element,parent:Color,outer?:Shape):Part{
    const r=el.getBoundingClientRect(),css=getComputedStyle(el)
    const rect:Shape={kind:'box',left:r.x-bounds.x,top:r.y-bounds.y,width:r.width,
      height:r.height,borderRadius:css.borderTopLeftRadius}
    const part:Part={role:'group',rect,action:'Pass',why:'Layout only',tag:el.localName,lines:[],children:[]}
    const stop=(role:Role,why:string):Part=>({...part,role,why,action:role==='skip'?'Skip':'Merge'})
    if(css.display==='none'||css.visibility!=='visible'||css.opacity==='0')return stop('skip','Hidden')
    const children=Array.from(el.children),first=children[0]
    const text=Array.from(el.childNodes).filter((n):n is Text=>n.nodeType===Node.TEXT_NODE&&!!n.textContent?.trim())
    const hasText=text.length>0
    if(css.display==='contents'){
      part.children=children.map(c=>walk(c,parent,children.length===1?outer:undefined))
      return part
    }
    if(r.width<1||r.height<1)return stop('skip','No visible area')
    const rule=instructions.get(el)
    part.reviewIf=rule?.reviewIf
    part.source=rule?.source
    if(rule?.action==='skip')return stop('skip','Skill · '+rule.reason)
    if(rule?.action==='block')return stop('block','Skill · '+rule.reason)
    const fill=rgba(css.backgroundColor),background=over(fill,parent)
    const solid=fill[3]>.01,distinct=difference(background,parent)>=6
    if(first?.matches(media)){
      const image=first.getBoundingClientRect()
      if(image.width>=r.width-1&&image.height>=r.height-1&&
        (css.overflow==='hidden'||css.overflow==='clip'||css.backgroundImage!=='none')){
        if(css.boxShadow!=='none'&&r.width===r.height&&parseFloat(rect.borderRadius)>=r.width/2)rect.kind='portrait'
        // An overlay can be covered by the crop. Keep its explicit omission
        // visible in Layers, without sampling the media contents.
        part.children=children.slice(1).filter(c=>instructions.get(c)?.action==='skip').map(c=>walk(c,background))
        return stop('media','Cropped media')
      }
      if(!hasText&&first.matches('svg')&&children.length===1&&solid&&r.width>=24)return stop('media','Icon with background')
    }
    if(el.matches(media)){
      if(el.matches('svg')&&Math.max(r.width,r.height)<=24)return stop('skip','Decorative icon')
      return stop('media','Media')
    }
    const row=css.display.endsWith('flex')&&css.flexDirection.startsWith('row')||
      css.display.endsWith('grid')&&css.gridTemplateColumns.split(' ').length>1
    if(el.matches('button,input,select,textarea,[role="button"]')&&!(row&&children.length>1&&r.height>=44)){
      if(el.matches('input[type="radio"]'))rect.borderRadius='50%'
      if(el.matches('button,[role="button"]')&&!el.textContent?.trim()&&!solid&&r.width<=28&&parseFloat(css.borderTopWidth)===0)return stop('icon','Icon button')
      return stop('control','Single control')
    }
    if(hasText&&children.every(c=>getComputedStyle(c).display==='inline'&&!c.matches(media))){
      if(distinct&&parseFloat(css.borderTopLeftRadius)>0){
        if(rule?.action!=='width')return stop('block','Filled label')
        const room=rule.rowSlot&&rule.source!=='static'&&rowRoom(el,rule.rowSlot)
        if(room&&rule.ratio)rect.width=Math.min(room*rule.ratio,rule.maxEm?rule.maxEm*parseFloat(css.fontSize):Infinity)
        else sizeLabel(el,rect,rule)
        return stop('block',explainWidth(rule))
      }
      part.lines=lines(el,r,css)
      // Known copy keeps its measured runs even when it wraps.
      if(measured||rule?.source==='static')for(const line of part.lines)line.line=undefined
      if(rule?.action==='width'){
        const single=part.lines.length===1&&!part.lines[0].line
        if(rule.rowSlot&&rule.source!=='static'){
          const room=rowRoom(el,rule.rowSlot)
          if(room)for(const line of part.lines)line.available=room
        }
        if(single&&rule.source!=='static'){
          const line=part.lines[0]
          line.ratio=rule.ratio
          line.maxEm=rule.maxEm
          if(rule.shared){
            const group=shared.get(rule)??[]
            group.push(line)
            shared.set(rule,group)
          }
        }
        return stop(el.matches('time')?'time':'text',explainWidth(rule,!single))
      }
      return stop(el.matches('time')?'time':'text','Visible text')
    }
    if(!first){
      if(!solid||Math.max(r.width,r.height)<6||el.getAttribute('aria-hidden')==='true')return stop('skip','Decorative mark')
      return stop('block','Visible shape')
    }
    const edges=['top','bottom','left','right'].filter(side=>
      parseFloat(css.getPropertyValue('border-'+side+'-width'))>0&&
      rgba(css.getPropertyValue('border-'+side+'-color'))[3]>.01)
    const border=edges.length===4
    const shadow=css.boxShadow!=='none'&&!css.boxShadow.startsWith('inset')&&
      !css.boxShadow.startsWith('rgba(0, 0, 0, 0) ')
    const paint=Number(border)+2*Number(shadow)+4*Number(difference(background,muted)<difference(background,surface))+8*Number(!solid)
    const duplicate=outer&&!distinct&&overlap(rect,outer)>=.9&&Math.abs(parseFloat(rect.borderRadius)-parseFloat(outer.borderRadius))<=4
    if(duplicate&&outer.style&&(border||shadow||solid)){
      // Carry a child's outline through a coincident shadow wrapper.
      if(border)outer.style.border=css.borderTop
      if(shadow)outer.style.boxShadow=css.boxShadow
      outer.paint=(outer.paint??0)|(paint&3)
      part.why='Same surface · ≥90% overlap'
    }else if(border||shadow||distinct){
      part.action='Frame'
      part.why=border?'Full border':shadow?'Outer shadow':'Contrasting fill'
      rect.paint=paint
      rect.style={backgroundColor:css.backgroundColor,border:border?css.borderTop:'none',boxShadow:shadow?css.boxShadow:'none'}
    }else if(edges.length)part.why='Divider only'
    else if(solid)part.why='Same background'
    else if(parseFloat(css.borderTopLeftRadius)>0)part.why='Radius only'
    const ancestor=part.action==='Frame'?rect:outer
    part.children=children.map(c=>walk(c,background,!hasText&&children.length===1?ancestor:undefined))
    // A flex row can have anonymous text between elements, e.g. an icon and
    // a raw label. Read only these fragments, never the neighbouring elements.
    for(const node of text){
      range.selectNodeContents(node)
      const font=parseFloat(css.fontSize)
      const height=(parseFloat(css.lineHeight)||font*1.2)*textHeightRatio
      const fragments:Shape[]=[]
      for(const run of range.getClientRects()){
        const x=Math.max(r.left,bounds.left,run.left),end=Math.min(r.right,bounds.right,run.right)
        const top=run.top+(run.height-height)/2
        if(end<=x||top<bounds.top||top+height>bounds.bottom||height<=0)continue
        fragments.push({kind:'text',left:x-bounds.left,top:top-bounds.top,width:end-x,height,
          borderRadius:'var(--space-1)',font,start:x-bounds.left,available:end-x,anchor:0})
      }
      if(!fragments.length)continue
      if(!measured&&fragments.length>1){
        const right=Math.max(...fragments.map(f=>f.left+f.width))
        fragments.forEach((f,i)=>{
          f.line=i===fragments.length-1?'last':'body'
          f.available=right-f.left
        })
      }
      const a=fragments[0],left=Math.min(...fragments.map(f=>f.left))
      const rect={...a,left,width:Math.max(...fragments.map(f=>f.left+f.width))-left,
        height:fragments.at(-1)!.top+a.height-a.top}
      part.children.push({role:'text',tag:'#text',action:'Merge',why:'Inline text',rect,lines:fragments,children:[]})
    }
    const items=part.children.filter(c=>c.action!=='Skip')
    part.role=row?'row':'group'
    if(rule?.action==='prefix'&&canJoinPrefix(el,part.children))part.prefix='Skill · '+rule.reason
    if(rule?.action==='inline'){
      part.inline=inlineGeometry(el,css,part,items,rule)
      if(part.inline&&rule.rowSlot&&rule.source!=='static'){
        const shape=part.inline.shape
        shape.available=rowRoom(el,rule.rowSlot)??shape.available
      }
    }
    if(rule?.action==='align'&&row)part.align={
      left:rect.left+parseFloat(css.borderLeftWidth)+parseFloat(css.paddingLeft),
      why:'Skill · '+rule.reason
    }
    if(part.action==='Pass'&&items.length>1&&items.every(c=>c.role==='media')){
      const stacked=items.every(({rect:v},i)=>{
        const prev=items[i-1]?.rect
        return Math.abs(v.width-v.height)<1&&(!prev||v.left<prev.left+prev.width&&v.top<prev.top+prev.height&&v.top+v.height>prev.top)
      })
      if(stacked)part.role='stack'

    }
    return part
  }
  const parts=Array.from(root.children).map(el=>walk(el,backdrop))
  // Different trailing controls can leave slightly different text slots.
  for(const group of shared.values()){
    const width=Math.min(...group.map(line=>line.available??line.width))
    for(const line of group)line.available=width
  }
  return {height:bounds.height,parts}
}

// Simplify the geometry without another DOM walk. Preserve row landmarks,
// including small portraits, prices and form controls.
export function simplify(input:Capture,trace?:Decision[]):Layout{
  const boxes:Shape[]=[]
  function visit(p:Part,depth=0,stacked=false){
    const {role,rect,lines,children}=p
    const siblings=children.filter(c=>c.action!=='Skip')
    const frame=p.action==='Frame'
    const log=(action:Action,why:string)=>trace?.push({tag:p.tag,rect,depth,action,why,reviewIf:p.reviewIf})
    if(p.action==='Skip'||role==='icon'){
      log('Skip',p.why)
      return
    }
    if(p.prefix){
      const [lead,label,...rest]=children
      const left=lead.rect.left,top=Math.min(lead.rect.top,label.rect.top)
      const group={...label.rect,left,top,width:label.rect.left+label.rect.width-left,
        height:Math.max(lead.rect.top+lead.rect.height,label.rect.top+label.rect.height)-top}
      log(p.action,p.why)
      if(frame)boxes.push({...rect,kind:'frame'})
      trace?.push({tag:lead.tag+' + '+label.tag,rect:group,depth:depth+1,action:'Merge',why:p.prefix,reviewIf:p.reviewIf})
      const labels=label.role==='group'?label.children:[label]
      for(const c of labels)c.lines.forEach((l,i)=>{
        const offset=l.left-left
        boxes.push({...l,left,start:left,width:l.width+(i===0?offset:0),
          available:(l.available??l.width)+offset})
      })
      rest.forEach(c=>visit(c,depth+1))
      return
    }
    if(p.inline){
      if(frame){log('Frame',p.why);boxes.push({...rect,kind:'frame'})}
      const {shape,why}=p.inline
      boxes.push(shape)
      trace?.push({tag:siblings.map(c=>c.tag).join(' + '),rect,depth:depth+Number(frame),action:'Merge',why,reviewIf:p.reviewIf})
      return
    }
    if(p.align&&siblings[0]?.lines.length){
      const [label,...rest]=siblings
      const left=p.align.left,offset=label.rect.left-left
      if(offset>=0&&offset<=32&&label.lines.every(l=>!l.anchor)){
        log('Merge',p.align.why)
        if(frame)boxes.push({...rect,kind:'frame'})
        label.lines.forEach((l,i)=>boxes.push({...l,left,start:left,
          width:l.width+(label.source==='static'&&i===0?offset:0),available:(l.available??l.width)+offset}))
        children.filter(c=>c.action==='Skip').forEach(c=>visit(c,depth+1))
        rest.forEach(c=>visit(c,depth+1))
        return
      }
    }
    log(p.action,p.why)
    if(p.action==='Merge'){
      if(role==='text'||role==='time')boxes.push(...lines)
      else boxes.push(stacked?{...rect,kind:'stack-item'}:rect)
      if(trace&&role==='media')children.forEach(c=>visit(c,depth+1))
      return
    }
    if(frame)boxes.push({...rect,kind:'frame'})
    children.forEach(c=>visit(c,depth+1,role==='stack'))
  }
  input.parts.forEach(p=>visit(p))
  return {height:input.height,boxes}
}

// Resolve the skill's single-line width against this actual slot. Unplanned
// fields retain their sampled geometry. Text wrapping is a browser decision.
export function estimate(s:Shape):Shape{
  if(!s.available||s.start===undefined)return s
  if(s.line)return {...s,left:s.start,width:s.available}
  if(!s.ratio)return s
  const width=Math.min(s.available*s.ratio,s.maxEm&&s.font?s.maxEm*s.font:Infinity)
  return {...s,width,left:s.start+(s.available-width)*(s.anchor??0)}
}

export function fit(shape:Shape,lastLine:number){
  const {anchor=0,line,width:slot,height,top,left:origin,borderRadius}=estimate(shape)
  const w=line==='last'?slot*lastLine/100:slot
  const paint=shape.paint??1
  const style=shape.kind==='frame'?(shape.style??{
    backgroundColor:paint&8?'transparent':paint&4?'var(--surface-muted)':'var(--surface)',
    border:paint&1?'1px solid var(--border)':'none',
    boxShadow:paint&2?'0 1px 4px #00000012':'none',
  }):{}
  return {width:w,height,top,left:origin+(slot-w)*anchor,borderRadius,...style}
}
