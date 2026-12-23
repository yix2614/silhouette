import {CaretLeftIcon} from '@phosphor-icons/react/dist/icons/CaretLeft'
import {CaretRightIcon} from '@phosphor-icons/react/dist/icons/CaretRight'
import {CopyIcon} from '@phosphor-icons/react/dist/icons/Copy'
import {CheckIcon} from '@phosphor-icons/react/dist/icons/Check'
import {createRoot} from 'react-dom/client'
import {memo,useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {MotionConfig} from 'motion/react'
import {ArrowClockwiseIcon} from '@phosphor-icons/react/dist/icons/ArrowClockwise'
import {XIcon} from '@phosphor-icons/react/dist/icons/X'
import {CaretDownIcon} from '@phosphor-icons/react/dist/icons/CaretDown'
import {Button} from './arc/button/button'
import {applyTheme,getSavedTheme,ThemeToggle} from './theme'
import {DesignSystem} from './design-system'
import {Example,samples,type Sample} from './examples'
import {ExampleSession,basis} from './example-state'
import {TemplateSilhouette,layoutFor} from './template'
import {AutoSilhouette} from './silhouette'
import './tokens.css'
import './glossary.css'
import './styles.css'

const lastLine=40

type Preview={measured:boolean}
function WidthSwitch({measured,setMeasured}:Preview&{setMeasured:(v:boolean)=>void}){
  return <div role="group" aria-label="Text width" className="content-switch">
    <button type="button" aria-pressed={!measured} onClick={()=>setMeasured(false)}>Estimated</button>
    <button type="button" aria-pressed={measured} onClick={()=>setMeasured(true)}>Measured</button>
  </div>
}

type PairProps=Preview&{kind:Sample,show?:boolean,inspect?:boolean,loading?:boolean}
function Pair({kind,measured,show=false,inspect=false,loading=false}:PairProps){
  const live=measured||(livePreview&&basis)
  const root=useRef<HTMLDivElement>(null)
  // Only explicitly opted-in, local actions can stay operable during preview.
  // Keep their original nodes and handlers, and make every other branch inert.
  useLayoutEffect(()=>{
    const real=root.current
    if(!real||!loading)return
    const disabled:HTMLElement[]=[]
    function isolate(node:HTMLElement){
      if(node.matches('[data-preview-actions]'))return
      if(!node.querySelector('[data-preview-actions]')){
        if(!node.inert){node.inert=true;disabled.push(node)}
        return
      }
      for(const child of node.children)if(child instanceof HTMLElement)isolate(child)
    }
    isolate(real)
    return ()=>{for(const node of disabled)node.inert=false}
  },[loading])
  const content=<Example kind={kind} long={long}/>
  const placeholder=live?<AutoSilhouette measured={measured} source={root} lastLine={lastLine}/>:
    <TemplateSilhouette kind={kind} lastLine={lastLine}/>
  return <div className={'pair'+(inspect?' overlay':'')} data-sample={kind}>
    <div ref={root} className="sample actual" aria-busy={loading||undefined} inert={inspect} aria-label={kind}>{content}</div>
    <div className="sample ghost" aria-hidden="true" inert style={{opacity:show?0:undefined}}>
      {placeholder}
    </div>
    {pinned&&!inspect&&<div style={{visibility:loading?"visible":"hidden"}} className="sample ghost in-place" aria-hidden="true" inert>
      {placeholder}
    </div>}
    {show&&<div className="sample reveal" aria-hidden="true" inert>{content}</div>}
  </div>
}

const anchor=(kind:Sample)=>kind.toLowerCase().replaceAll(' ','-')

const chapters=[
  ['playground','Introduction'],['agent-skill','Agent skill'],['quick-start','Quick start'],
  ['how-it-works','How it works'],
  ['grouping','Icons & surfaces'],['text-sizing','Text sizing'],['examples','Examples']
] as const

function DesignCredit(){
  return <div className="design-credit">
    <span>Layout inspiration by</span> <a href="https://x.com/nomandsign">Noman</a> · <a href="https://glimm.dev/">glimm</a>
  </div>
}

function Brand({href}:{href:string}){
  return <a className="brand" href={href}>
    <svg width="24" height="24" viewBox="0 0 80 80" fill="currentColor" aria-hidden="true">
      <path d="M40 31.5
        C49 31.5 48 42.8 64 42.8a9.7 9.7 0 0 1 0 19.4
        C56 62.2 52.3 64.6 48.3 72a9.43 9.43 0 0 1-16.6 0
        C27.7 64.6 24 62.2 16 62.2a9.7 9.7 0 1 1 8.4-14.55
        C27.9 53.7 33.5 57 40 57C51 57 51 48.5 40 48.5
        C31 48.5 32 37.2 16 37.2a9.7 9.7 0 0 1 0-19.4
        C24 17.8 27.7 15.4 31.7 8a9.43 9.43 0 0 1 16.6 0
        C52.3 15.4 56 17.8 64 17.8a9.7 9.7 0 1 1-8.4 14.55
        C52.1 26.3 46.5 23 40 23C29 23 29 31.5 40 31.5Z"/>
    </svg>
    Silhouette
  </a>
}

function Contents(){
  const [active,setActive]=useState('playground')
  useEffect(()=>{
    const sections=chapters.map(([id])=>document.getElementById(id)!)
    function track(){
      const atEnd=window.scrollY+innerHeight>=document.documentElement.scrollHeight-3
      const current=sections.filter(el=>el.getBoundingClientRect().top<=Math.min(185,innerHeight*.3)).at(-1)
      setActive(atEnd?sections.at(-1)!.id:current?.id??'playground')
    }
    const target=document.getElementById(location.hash.slice(1))
    if(target)document.fonts.ready.then(()=>target.scrollIntoView({behavior:'instant'}))
    track()
    window.addEventListener('scroll',track,{passive:true})
    window.addEventListener('resize',track)
    return ()=>{
      window.removeEventListener('scroll',track)
      window.removeEventListener('resize',track)
    }
  },[])

  return <nav className="contents" aria-label="On this page">
    <Brand href="#playground"/>
    <div className="index-links">
      {chapters.map(([id,title])=><a key={id} href={'#'+id} aria-current={active===id?'location':undefined}>{title}</a>)}
    </div>
    <DesignCredit/>
  </nav>
}

function Stage({kind,measured,loading}:Preview&{loading:boolean,kind:Sample}){
  const [inspecting,setInspecting]=useState(false)
  const [show,setShow]=useState(false)
  const timer=useRef(0)
  useEffect(()=>()=>clearTimeout(timer.current),[])
  function replay(){
    clearTimeout(timer.current)
    setShow(true)
    timer.current=window.setTimeout(()=>setShow(false),1450)
  }
  return <>
    <article className="stage" id={anchor(kind)}>
      <header className="section-head">
        <h2><a href={'#'+anchor(kind)}>{kind}</a></h2>
        <div className="actions">
          <Button size="sm" className="lab-control preview-trigger" variant="ghost" onClick={replay} title="Preview loading transition" aria-label={'Reveal '+kind}>
            <ArrowClockwiseIcon size={16}/><span className="action-text">Preview</span>
          </Button>
          <Button size="sm" variant="ghost" className="lab-control icon-only inspect" onClick={()=>setInspecting(true)} title="Expand" aria-label={'Inspect '+kind}>
            <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8.5 2.5h5v5m-11 1v5h5"/>
            </svg>
          </Button>
        </div>
      </header>
      <Pair measured={measured} kind={kind} show={show} loading={loading}/>
    </article>
    {inspecting&&<Inspector initialMeasured={measured} kind={kind} close={()=>setInspecting(false)}/>}
  </>
}

const InspectionPair=memo(Pair)

function Inspector({kind,close,initialMeasured}:{initialMeasured:boolean,kind:Sample,close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [measured,setMeasured]=useState(initialMeasured)
  const [width,resize]=useState(304)
  const [max,setMax]=useState(460)
  const drag=useRef<{id:number,x:number,width:number}|null>(null)
  const [dragging,setDragging]=useState(false)
  const min=Math.min(220,max)
  const current=Math.min(width,max)
  const setWidth=(value:number)=>resize(Math.max(min,Math.min(max,Math.round(value))))
  function dragEdge(id:number,x:number,sign:number){
    const start=drag.current
    if(start?.id===id)setWidth(start.width+2*sign*(x-start.x))
  }
  function stopDrag(id:number){
    if(drag.current?.id!==id)return
    drag.current=null
    setDragging(false)
  }
  useLayoutEffect(()=>{
    const el=dialog.current!
    el.showModal()
    const viewport=el.querySelector('.viewport')!
    const sync=()=>setMax(Math.min(460,viewport.clientWidth-32))
    sync()
    const ro=new ResizeObserver(sync);ro.observe(viewport)
    return ()=>{ro.disconnect();el.close()}
  },[])
  return <dialog ref={dialog} aria-labelledby="inspector-name" onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}}>
    <section className="inspector">
      <header className="inspector-head">
        <h2 id="inspector-name">{kind}</h2>
        <WidthSwitch measured={measured} setMeasured={setMeasured}/>
        <Button size="sm" variant="ghost" className="lab-control icon-only" aria-label="Close inspector" onClick={close}><XIcon size={16}/></Button>
      </header>
      <div className="viewport" data-dragging={dragging}>
        <div className="test-width" style={{width:current}}>
          <InspectionPair measured={measured} kind={kind} inspect/>
          {(['left','right'] as const).map(side=>{
            const sign=side==='left'?-1:1
            return <div key={side} className={'resize-edge '+side} role="separator" tabIndex={0}
              aria-label={'Resize preview from '+side} aria-orientation="vertical"
              aria-valuemin={min} aria-valuemax={max} aria-valuenow={current} aria-valuetext={current+' px'}
              onPointerDown={e=>{
                if(e.button!==0||drag.current)return
                e.currentTarget.setPointerCapture(e.pointerId)
                drag.current={id:e.pointerId,x:e.clientX,width:current}
                setDragging(true)
              }}
              onPointerMove={e=>dragEdge(e.pointerId,e.clientX,sign)}
              onPointerUp={e=>{dragEdge(e.pointerId,e.clientX,sign);stopDrag(e.pointerId)}}
              onPointerCancel={e=>stopDrag(e.pointerId)}
              onLostPointerCapture={e=>stopDrag(e.pointerId)}
              onKeyDown={e=>{
                const step=sign*(e.shiftKey?10:1)
                if(e.key==='Home')setWidth(min)
                else if(e.key==='End')setWidth(max)
                else if(e.key==='ArrowLeft')setWidth(current-step)
                else if(e.key==='ArrowRight')setWidth(current+step)
                else return
                e.preventDefault()
              }}/>
          })}
        </div>
      </div>
      <span className="resize-readout" aria-hidden="true">{current} px</span>
    </section>
  </dialog>
}

const Examples=memo(function Examples({measured,loading}:Preview&{loading:boolean}){
  return <section className="examples" aria-label="UI examples">
    {samples.map(kind=><ExampleSession key={kind}>
      <Stage loading={loading} measured={measured} kind={kind}/>
    </ExampleSession>)}
  </section>
})

const defaultMotion='Shimmer'
const motions=[defaultMotion,'Pulse','Wave','Still']
function PreviewMotion({value,onChange}:{value:string,onChange:(name:string)=>void}){
  const [open,setOpen]=useState(false)
  const root=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const menu=useRef<HTMLDivElement>(null)
  function close(){
    setOpen(false)
    trigger.current?.focus({preventScroll:true})
  }
  useLayoutEffect(()=>{
    if(!open)return
    menu.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus({preventScroll:true})
    function outside(e:PointerEvent){
      if(!root.current?.contains(e.target as Node))setOpen(false)
    }
    document.addEventListener('pointerdown',outside)
    return ()=>document.removeEventListener('pointerdown',outside)
  },[open])
  return <div className="preview-motion" ref={root}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
    onKeyDown={e=>{
      if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();return}
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
      e.preventDefault()
      if(!open){setOpen(true);return}
      const items=Array.from(menu.current!.querySelectorAll('button'))
      const i=items.indexOf(e.target as HTMLButtonElement)
      const next=e.key==='Home'?0:e.key==='End'?items.length-1:
        (i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length
      items[next].focus()
    }}>
    <button ref={trigger} className="motion-trigger" aria-haspopup="menu" aria-expanded={open}
      aria-label={'Animation: '+value} onClick={()=>setOpen(!open)}>
      {value}<CaretDownIcon size={13}/>
    </button>
    {open&&<div ref={menu} role="menu" aria-label="Animation">
      {motions.map(name=><button key={name} role="menuitemradio" tabIndex={-1}
        aria-checked={name===value} onClick={()=>{onChange(name);close()}}>
        {name}{name===value&&<CheckIcon size={14} weight="bold"/>}
      </button>)}
    </div>}
  </div>
}

const params=new URLSearchParams(location.search)
// Optional development fixtures. Normal previews select geometry by width mode.
const pinned=import.meta.env.DEV && params.has('silhouette') && ['','0','1'].includes(params.get('silhouette')!)
const livePreview=params.get('source')==='live'
const long=!basis&&params.get('text')==='long'
function setting(key:string,min:number,max:number,step:number,fallback:number){
  const n=Number(params.get(key))
  return n>=min&&n<=max?Number((Math.round(n/step)*step).toFixed(1)):fallback
}

const slides:Sample[]=['Blog post','Product card','Profile']
function Showcase(){
  const [index,select]=useState(0)
  const [paused,pause]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const resumeTimer=useRef(0)
  const [loading,show]=useState(false)
  const start=useRef(0)
  const root=useRef<HTMLDivElement>(null)
  const [visible,setVisible]=useState(false)
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting))
    observer.observe(root.current!)
    return ()=>{
      observer.disconnect()
      window.clearTimeout(resumeTimer.current)
    }
  },[])
  function pauseBriefly(){
    window.clearTimeout(resumeTimer.current)
    pause(true)
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      resumeTimer.current=window.setTimeout(()=>pause(false),3000)
    }
  }
  function toggleView(){
    pauseBriefly()
    show(value=>!value)
  }
  function move(step:number,playImmediately=false){
    const restart=playImmediately&&(!paused||!matchMedia('(prefers-reduced-motion: reduce)').matches)
    if(playImmediately){
      window.clearTimeout(resumeTimer.current)
      if(restart)pause(false)
    }else pauseBriefly()
    select(i=>(i+step+slides.length)%slides.length)
    show(restart)
  }
  return <div className="showcase" ref={root} role="region" aria-label="Loading examples" aria-roledescription="carousel">
    <div className="show-window" onTouchStart={e=>start.current=e.touches[0].clientX}
      onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>50)move(dx<0?1:-1)}}>
      {slides.map((kind,i)=><div key={kind} className="show-slide" inert
        style={{'--position':(i-index+4)%3-1} as CSSProperties}>
        <div className="show-ui sample" data-loading={i===index&&loading}>
          <div><ExampleSession><Example kind={kind} long={false}/></ExampleSession></div>
          <div className="show-bones"><TemplateSilhouette kind={kind} lastLine={lastLine}/></div>
        </div>
      </div>)}
      <button className="show-toggle" aria-label={slides[index]+(loading?' · Show UI':' · Show skeleton')} onClick={toggleView}/>
    </div>
    <div className="show-controls">
      <button className="lab-control icon-only" aria-label="Previous example" onClick={()=>move(-1,true)}><CaretLeftIcon/></button>
      <button className="lab-control icon-only" aria-label="Next example" onClick={()=>move(1,true)}><CaretRightIcon/></button>
      <div className="show-progress" role="group" aria-label="Select example" data-playing={visible&&!paused}>
        {slides.map((name,i)=><button key={name} aria-label={i===index?name+(paused?' · Play examples':' · Pause examples'):name}
          title={i===index?(paused?'Play examples':'Pause examples'):name} aria-current={i===index?'true':undefined}
          onClick={()=>{
            if(i!==index)move(i-index)
            else if(!paused)pauseBriefly()
            else{window.clearTimeout(resumeTimer.current);pause(false)}
          }}>
          <span>{i===index&&<i key={loading?'loading':'original'} data-loading={loading}
            onAnimationEnd={()=>{
              if(loading)show(false)
              else{select(i=>(i+1)%slides.length);show(true)}
            }}/>}</span>
        </button>)}
      </div>
      <button className="lab-control show-view" onClick={toggleView}>{loading?'Show UI':'Show skeleton'}</button>
    </div>
  </div>
}

function SurfaceDemo(){
  const [muted,setMuted]=useState(true)
  const [heading]=useState(()=>layoutFor('Project board',304).boxes.find(b=>b.kind==='text'))
  return <figure className="surface-demo">
    <div className="surface-strip" data-muted={muted}>
      <div><i className="lane-dot"/>In progress <span>2</span></div>
      <div className="surface-result" aria-label="One bar starting at the status dot">
        {heading&&<i className="bone text" style={{width:heading.width,height:heading.height}}/>}
      </div>
    </div>
    <figcaption>
      <span>Background</span>
      <div className="content-switch" role="group" aria-label="Example background">
        <button aria-pressed={!muted} onClick={()=>setMuted(false)}>Default</button>
        <button aria-pressed={muted} onClick={()=>setMuted(true)}>Muted</button>
      </div>
    </figcaption>
  </figure>
}

function Prompt({children:prompt}:{children:string}){
  const [copied,setCopied]=useState(false)
  const text=useRef<HTMLParagraphElement>(null)
  useEffect(()=>{
    if(!copied)return
    const timer=setTimeout(()=>setCopied(false),1800)
    return ()=>clearTimeout(timer)
  },[copied])
  async function copy(){
    try{await navigator.clipboard.writeText(prompt);setCopied(true)}
    catch{window.getSelection()?.selectAllChildren(text.current!)}
  }
  return <div className="agent-prompt">
    <p ref={text}>{prompt}</p>
    <button className="lab-control icon-only" type="button" onClick={copy} aria-label={copied?'Copied':'Copy prompt'} title={copied?'Copied':'Copy prompt'}>
      {copied?<CheckIcon size={16}/>:<CopyIcon size={16}/>}
    </button>
  </div>
}

function Guide(){
  const [agent,setAgent]=useState<'claude-code'|'codex'>('claude-code')
  const claude=agent==='claude-code'
  const invoke=claude?'/silhouette':'$silhouette'
  const install='npx skills add yix2614/silhouette --skill silhouette -a '+agent+' -g' 
  return <>
    <header className="guide-intro">
      <Showcase/>
      <h1>Silhouette</h1>
      <p>Silhouette helps your coding agent build loading states from the components you already have. It reads your layout, checks which data is missing and keeps the rest of the page visible.</p>
      <a href="#examples">Explore all {samples.length} examples ↓</a>
    </header>
    <section className="chapter" id="agent-skill">
      <h2><a href="#agent-skill">Agent skill</a></h2>
      <p>Install once for your coding agent. Your first request creates a local preview. Your app keeps its current loading behavior until you approve the change.</p>
      <div className="content-switch agent-switch" role="group" aria-label="Coding agent">
        <button aria-pressed={claude} onClick={()=>setAgent('claude-code')}>Claude Code</button>
        <button aria-pressed={!claude} onClick={()=>setAgent('codex')}>Codex</button>
      </div>
      <h3>Run once in your terminal</h3>
      <Prompt>{install}</Prompt>
      <small>Requires Node.js 22.20 or later. <a href="https://github.com/yix2614/silhouette">View on GitHub ↗</a></small>
      <h3>Use it in {claude?'Claude Code':'Codex'}</h3>
      <p>Open your project, select a component or describe the page, then type <code>{invoke}</code>. If the skill doesn’t appear, start a new session.</p>
      <Prompt>{invoke+' Preview a loading state for this component. Open ?silhouette locally and ask before applying it.'}</Prompt>
      <h3>Example prompts</h3>
      <ul className="prompt-list">
        <li>My dashboard loads in stages. Keep the date filter usable while the chart and totals load.</li>
        <li>Our product titles come from the catalog. Give matching cards consistent placeholders, even when the names vary.</li>
        <li>Review the checkout on mobile. Can customers still tell where delivery fees and the total will appear?</li>
      </ul>
    </section>
    <section className="chapter" id="quick-start">
      <h2><a href="#quick-start">Quick start</a></h2>
      <h3>1. Preview in your app</h3>
      <p>Select a component and run the prompt above. The agent builds and checks a local preview, then opens your page with <code>?silhouette</code>. If it can’t open a browser, follow the link it gives you.</p>
      <p>Use the floating toolbar to switch between Original and Silhouette or change the animation. To reopen the preview, add <code>?silhouette</code> to the URL, or <code>&amp;silhouette</code> if it already has a query string.</p>
      {import.meta.env.DEV&&<a className="try-preview" href="?silhouette#blog-post">Open the development preview ↗</a>}
      <h3>2. Review the result</h3>
      <p>The agent asks what you’d like to do next. You can apply the preview, refine it, keep it for later or undo the changes. To refine it, select a region and describe the change.</p>
      <Prompt>Merge this icon with its label. Start the bar where the icon was and keep the price aligned on the right.</Prompt>
      <h3>3. Apply when you’re ready</h3>
      <p>Once you approve, the agent confirms where the code belongs, connects the preview to your app’s loading state and checks it again without the preview parameter.</p>
      <p>Want to try it here first? Choose Preview on the <a href="#blog-post">blog post</a> to see the transition.</p>
    </section>
    <section className="chapter" id="how-it-works">
      <h2><a href="#how-it-works">How it works</a></h2>
      <p>The <a href="#blog-post">blog post</a> byline becomes a circle and two bars. The name keeps its own line. The date and reading time share the second.</p>
      <ol className="steps">
        <li><strong>Read the component.</strong> The agent traces props, API calls and translations to see what can appear immediately. A translated heading can stay visible while its count loads.</li>
        <li><strong>Measure the layout.</strong> A browser measures the rendered elements at several widths. It records positions, line heights and corner radii. Images contribute only their bounds and shape.</li>
        <li><strong>Build a reusable template.</strong> The agent keeps the slots that are known before loading. Optional branches wait for data. The build saves those shapes at different widths so the page can draw them without waiting for data or calling AI.</li>
      </ol>
    </section>
    <section className="chapter" id="grouping">
      <h2><a href="#grouping">Icons &amp; surfaces</a></h2>
      <p>In the <a href="#project-board">project board</a>, the dot and the label describe the same status. One bar starts at the dot and covers the gap. The count can wait.</p>
      <p>In the <a href="#social-feed">social feed</a>, the layout reserves two photos. The featured task also has a fixed cover. For optional images, the agent can reserve one area or ask you when the layout is unclear. Measured shows the actual images. Measured follows the loaded record.</p>
      <p>The two actions on the <a href="#blog-post">cover</a> stay clickable in the local preview. Both icons disappear together. Keyboard focus still marks each target.</p>
      <SurfaceDemo/>
      <p>Switch backgrounds to check the same base color against both surfaces. Choose Still in Examples to compare fills without animation. In the <a href="#notification-list">notification list</a>, each badge anchors two lines, so it keeps its own circle.</p>
    </section>
    <section className="chapter" id="text-sizing">
      <h2><a href="#text-sizing">Text sizing</a></h2>
      <p>When text is unknown, matching fields share a width. A single title starts at 60% of the available space. Paragraphs fill each line and finish at 40%.</p>
      <div className="ruler">
        <div><span>Single line</span><div><i/></div><code>60%</code></div>
        <div><span>Paragraph</span><div><i/><i/><i/></div><code>100%<br/>100%<br/>40%</code></div>
      </div>
      <p>Each bar takes up 72% of the line height and sits in the center. Switch to Measured in the <a href="#examples">examples</a> to compare the estimate with actual text widths.</p>
    </section>
  </>
}

function Gallery(){
  const [loading,setLoading]=useState(pinned&&params.get('silhouette')!=='0')
  const [measured,setMeasured]=useState(params.get('width')==='measured'||(!params.has('width')&&params.get('content')==='static'))
  const [motion,motionTo]=useState(()=>motions.find(m=>m.toLowerCase()===params.get('animation'))??defaultMotion)
  const speed=setting('speed',.5,2,.1,1)
  const intensity=setting('intensity',10,90,5,40)
  useEffect(()=>{
    const url=new URL(location.href)
    function sync(key:string,value:string,fallback:string){
      if(value===fallback)url.searchParams.delete(key)
      else url.searchParams.set(key,value)
    }
    if(pinned)url.searchParams.set('silhouette',loading?'':'0')
    url.searchParams.delete('content')
    url.searchParams.delete('layers')
    sync('width',measured?'measured':'estimated','estimated')
    sync('animation',motion.toLowerCase(),defaultMotion.toLowerCase())
    sync('speed',String(speed),'1')
    sync('intensity',String(intensity),'40')
    if(pinned)url.search=url.search.replace(/([?&]silhouette)=(?=&|$)/,'$1')
    if(url.href!==location.href)history.replaceState(history.state,'',url)
  },[loading,motion,speed,intensity,measured])
  const animation=<label className="motion">
        <select className="lab-control" aria-label="Animation" value={motion} onChange={e=>motionTo(e.target.value)}>
          {motions.map(m=><option key={m}>{m}</option>)}
        </select>
        <CaretDownIcon size={13}/>
      </label>
  return <main data-motion={motion}
    style={{'--speed':speed,'--strength':intensity+'%'} as CSSProperties}>
    <div className="reading-column"><Guide/></div>
    <header id="examples" className="chapter">
      <h2><a href="#examples">Examples</a></h2>
      <p>Compare {samples.length} interfaces with their loading states. {measured?'Measured uses the text on screen.':'Estimated shows a shared layout before the data arrives. Measured includes optional content.'} Select Preview to reveal the loaded content, or expand a pair and drag either edge to resize the preview.</p>
    </header>
    <div className="tools">
      <WidthSwitch measured={measured} setMeasured={setMeasured}/>
      {!pinned&&animation}
    </div>
    <Examples measured={measured} loading={loading}/>
    {pinned&&<div className="content-switch preview-switch" role="group" aria-label="Preview">
      <button aria-pressed={!loading} onClick={()=>setLoading(false)}>Original</button>
      <button aria-pressed={loading} onClick={()=>setLoading(true)}>Silhouette</button>
      <PreviewMotion value={motion} onChange={motionTo}/>
    </div>}
  </main>
}
function App(){
  const [theme,setTheme]=useState(getSavedTheme)
  const design=location.pathname.replace(/\/$/,'')==='/design-system'
  return <MotionConfig reducedMotion="user">
    <div id="playground" className={design?"shell":"shell lab"}>
      {design&&<header className="site-header">
        <Brand href="/"/>
        <a className="nav-link" href="/">Back to playground</a>
      </header>}
      {!design&&<Contents/>}
      {design?<DesignSystem theme={theme}/>:<Gallery/>}
      {!design&&<footer><DesignCredit/></footer>}
      <ThemeToggle theme={theme} onChange={setTheme}/>
    </div>
  </MotionConfig>
}
applyTheme(getSavedTheme())
createRoot(document.getElementById('root')!).render(<App/>)
