const {chromium}=require(require.resolve('playwright',{paths:[
  __dirname,require('node:os').homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
]}))
const fs=require('node:fs')
const plan=require('./tools/validate-plan.cjs')
const base=process.env.SILHOUETTE_TEST_URL||'http://127.0.0.1:47120'
const out=require('node:path').join(require('node:os').tmpdir(),'check-silhouette-47120')+'/'
fs.mkdirSync(out,{recursive:true})
async function auditMedia(page){
  const svgs=Object.fromEntries(fs.readdirSync('public/prebuilt').filter(n=>n.endsWith('.svg')).map(n=>[n.slice(0,-4),fs.readFileSync('public/prebuilt/'+n,'utf8')]))
  for(const mode of ['estimated','measured']){
    await page.goto(base+'/?animation=still&width='+mode)
    await page.addStyleTag({content:'.stage .pair{width:calc(608px + var(--space-6))!important}'})
    await page.waitForSelector('#article .ghost .bone')
    const report=await page.evaluate(async({mode,svgs})=>{
      await document.fonts.ready
      await Promise.all(Array.from(document.images,i=>i.decode()))
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      const missing=[]
      let total=0
      for(const stage of document.querySelectorAll('.stage')){
        const ui=stage.querySelector('.actual'), ghost=stage.querySelector('.ghost')
        const relative=(el,root)=>{
          const b=el.getBoundingClientRect(),r=root.getBoundingClientRect()
          return [b.left-r.left,b.top-r.top,b.width,b.height]
        }
        const sources={[mode]:Array.from(ghost.querySelectorAll('.bone:not(.text)'),b=>relative(b,ghost))}
        if(mode==='estimated'){
          const svg=new DOMParser().parseFromString(svgs[stage.id],'image/svg+xml')
          sources.svg=Array.from(svg.querySelectorAll('rect'),el=>['x','y','width','height'].map(k=>Number(el.getAttribute(k))))
        }
        for(const media of ui.querySelectorAll('img,.product-art,.badge')){
          total++
          const expected=relative(media,ui)
          for(const [type,rects] of Object.entries(sources)){
            const idx=rects.findIndex(box=>box.every((v,i)=>Math.abs(v-expected[i])<.65))
            if(idx<0)missing.push([type,stage.id,media.parentElement.className,expected])
            else rects.splice(idx,1)
          }
        }
      }
      return {total,missing}
    },{mode,svgs})
    console.log('Normal UI media',mode,report.total,JSON.stringify(report.missing))
    if(report.missing.length)throw Error('Missing or misaligned media '+JSON.stringify(report.missing))
  }
}

async function reviewLoading(browser){
  const page=await browser.newPage({viewport:{width:1280,height:1100}})
  page.setDefaultTimeout(7000)
  async function inspect(query){
    await page.goto(base+'/?animation=still'+query)
    await page.waitForFunction(()=>document.querySelectorAll('main[data-motion=Still] .stage .ghost .bone').length>60)
    // Font completion queues a layout capture on the next animation frame.
    await page.evaluate(async()=>{
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    })
    return page.locator('.stage').evaluateAll(stages=>stages.map(stage=>{
      const root=stage.querySelector('.ghost'),r=root.getBoundingClientRect()
      return [stage.id,r.height,...[...root.querySelectorAll('.measured-part')].map(el=>{
        const b=el.getBoundingClientRect()
        return [el.className,b.x-r.x,b.y-r.y,b.width,b.height,getComputedStyle(el).borderRadius]
      })]
    }))
  }
  // Check against the normal render, independently of the sampling tree.
  // Unknown content above the footer changes its top, not its bottom inset.
  async function checkPost(){
    await page.locator('#social-feed .pair').evaluate(pair=>{
      const ui=pair.querySelector('.actual'), sk=pair.querySelector('.ghost')
      const card=ui.getBoundingClientRect(), frame=sk.getBoundingClientRect()
      const copy=ui.querySelector('.copy').getBoundingClientRect()
      const lines=[...sk.querySelectorAll('.bone.text')].map(n=>n.getBoundingClientRect())
      const [,,body,tail,count]=lines
      if(lines.length!==5||Math.abs(body.width-copy.width)>.5||
        Math.abs(tail.width-copy.width*.4)>.5||tail.top<body.bottom)
        throw Error('Post paragraph budget lost')
      const faces=[...ui.querySelectorAll('.likes .face')]
      const stack=[...sk.querySelectorAll('.stack-item')]
      if(!faces.length||stack.length!==faces.length)throw Error('Missing reaction group')
      faces.forEach((face,i)=>{
        const a=face.getBoundingClientRect(), b=stack[i].getBoundingClientRect()
        if(Math.abs(card.bottom-a.bottom-frame.bottom+b.bottom)>.5||
           Math.abs(a.left-card.left-b.left+frame.left)>.5||count.left<b.right||
           Math.abs(count.top+count.height/2-b.top-b.height/2)>.5||b.top<tail.bottom)
          throw Error('Reaction row misaligned')
      })
      const tiles=[...sk.querySelectorAll('.bone.box')].map(n=>n.getBoundingClientRect()).filter(b=>b.top>tail.bottom)
      const photos=[...ui.querySelectorAll('.diptych img')]
      if(photos.length!==2||tiles.length!==2)throw Error('Missing fixed media slots')
      photos.forEach((img,i)=>{
        const a=img.getBoundingClientRect(), b=tiles[i]
        if(Math.abs(a.left-card.left-b.left+frame.left)>.5||Math.abs(a.width-b.width)>.5||
           Math.abs(a.height-b.height)>.5||b.bottom>=stack[0].getBoundingClientRect().top)
          throw Error('Misaligned media slot')
      })
    })
  }
  await auditMedia(page)
  // The reading area keeps its two-paragraph budget even if the source
  // combines both passages. Check the spacing as well as the line widths.
  async function checkArticle(paragraphs){
    await page.locator('#article .pair').evaluate((pair,expected)=>{
      const body=pair.querySelector('.actual .article')
      if(body.querySelectorAll('.copy').length!==expected)throw Error('Unexpected article fixture')
      const ghost=pair.querySelector('.ghost')
      const {width}=ghost.getBoundingClientRect()
      const lines=[...ghost.querySelectorAll('.bone.text')].map(el=>el.getBoundingClientRect())
      const bars=lines.slice(3) // heading and two byline rows
      if(bars.length!==4||bars.some((b,i)=>Math.abs(b.width-width*(i%2?.4:1))>.5))
        throw Error('Missing article body lines or paragraph tails')
      const gap=parseFloat(getComputedStyle(body).rowGap)
      if(bars[2].top-bars[1].bottom<gap-.5)throw Error('Missing paragraph spacing')
    },paragraphs)
  }
  const first=await inspect('')
  await checkArticle(2)
  await checkPost()
  if(first.length!==13||!await page.locator('#social-feed .actual .diptych').count())throw Error('Missing original fixtures')
  // Check the stable layout against its expected anchors, independently of
  // the loaded example. Matching two equally wrong renderings is not enough.
  const exchangeLayout=await page.locator('#chat-thread .ghost').evaluate(root=>{
    const bounds=root.getBoundingClientRect()
    const shapes=[...root.querySelectorAll('.bone.box')].map(el=>el.getBoundingClientRect())
    const bubbles=shapes.filter(b=>b.width>40)
    const portraits=shapes.filter(b=>b.width===24)
    if(bubbles.length!==4||portraits.length!==2)return false
    return portraits.every((avatar,i)=>{
      const [start,end]=bubbles.slice(2*i,2*i+2)
      return Math.abs(avatar.left-bounds.left)<.5&&Math.abs(avatar.bottom-start.bottom)<.5&&
        Math.abs(start.left-avatar.right-8)<.5&&Math.abs(end.right-bounds.right)<.5&&
        end.top>start.bottom
    })
  })
  if(!exchangeLayout)throw Error('Lost fixed exchange anchors')
  const second=await inspect('&fixture=alternate&text=long')
  await checkArticle(1)
  await checkPost()
  if(await page.locator('#project-board .actual .banner').count()!==1||
    await page.locator('#project-board .ghost .bone.box').evaluateAll(nodes=>nodes.filter(el=>el.offsetWidth>100).length)!==1)
    throw Error('Featured task must retain exactly one cover after data changes')
  if(!await page.locator('#social-feed .actual details[open] svg').count()||await page.locator('#notification-list .actual .update').count()!==3)throw Error('Alternate fixture not active')
  if(await page.locator('#chat-thread .actual .message').count()!==2)throw Error('Expected a shorter conversation')
  if(JSON.stringify(first)!==JSON.stringify(second))throw Error('Estimated changed with fixture')
  const contract='&source=live&structure=base'
  const reference=await inspect(contract)
  await checkArticle(2)
  if(JSON.stringify(reference)!==JSON.stringify(await inspect(contract+'&fixture=alternate&text=long')))throw Error('Sample changed build inputs')
  if(await page.locator('.stage .actual details').count())throw Error('Optional branch in contract')
  await inspect('')
  for(const theme of ['light','dark']){
    await page.evaluate(t=>document.documentElement.dataset.theme=t,theme)
    const stages=page.locator('.stage .ghost')
    for(const ghost of await stages.all()){
      await ghost.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
      const shot=await ghost.screenshot({animations:'disabled'})
      await ghost.evaluate(async(el,png)=>{
        const image=new Image()
        image.src='data:image/png;base64,'+png
        await image.decode()
        const canvas=document.createElement('canvas')
        canvas.width=image.width;canvas.height=image.height
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        const token=document.documentElement.dataset.theme==='dark'?'--border-interactive':'--gray-200'
        ctx.fillStyle=getComputedStyle(el).getPropertyValue(token).trim()
        ctx.fillRect(0,0,1,1)
        const expected=ctx.getImageData(0,0,1,1).data.join()
        ctx.drawImage(image,0,0)
        const r=el.getBoundingClientRect()
        const bones=el.querySelectorAll('.bone')
        if(!bones.length)throw Error('Missing placeholders')
        for(const node of bones){
          const b=node.getBoundingClientRect(),s=getComputedStyle(node)
          const actual=ctx.getImageData(Math.floor(b.x-r.x+b.width/2),Math.floor(b.y-r.y+b.height/2),1,1).data.join()
          if(actual!==expected||s.opacity!=='1'||s.backgroundImage!=='none'||s.backgroundColor!=='rgb('+expected.split(',').slice(0,3).join(', ')+')')
            throw Error([el.closest('.stage').id,node.className,s.backgroundColor,actual,expected].join(' / '))
        }
      },shot.toString('base64'))
    }
  }
  console.log('13 stable templates, alternate records and Still pixels in both themes passed')
  const preview=process.env.SILHOUETTE_PREVIEW_URL||base
  await page.goto(preview+'/?silhouette&tab=open#blog-post')
  await page.waitForSelector('.stage .ghost .bone')
  if(await page.locator('.preview-switch').count()||process.env.SILHOUETTE_PREVIEW_URL){
    await page.waitForSelector('#blog-post .in-place .bone')
    if(!await page.locator('main[data-motion=Shimmer]').count())throw Error('Unexpected default motion')
    await page.locator('.preview-switch').getByText('Original',{exact:true}).click()
    const url=new URL(page.url())
    if(url.searchParams.get('tab')!=='open'||url.hash!=='#blog-post')throw Error('Lost target URL')
    url.searchParams.delete('silhouette')
    await page.goto(url.href)
    await page.waitForSelector('.stage .ghost .bone')
    if(await page.locator('.preview-switch,.in-place,.actual[aria-busy=true]').count())throw Error('Preview leaked into normal route')
  }
  await page.goto(preview+'/?silhouette=0&animation=still')
  await page.waitForSelector('.stage .ghost .bone')
  const toolbar=page.locator('.preview-switch')
  if(!await toolbar.count()&&!process.env.SILHOUETTE_PREVIEW_URL){
    console.log('Production preview disabled. Set SILHOUETTE_PREVIEW_URL to the dev server for interaction checks.')
  }else{
    await toolbar.waitFor()
    const group=page.locator('.stage .actual [data-preview-actions] button')
    const bounds=()=>page.locator('.stage').evaluateAll(rows=>rows.map(r=>[r.offsetTop,r.offsetHeight]))
    for(const width of [1280,375]){
      await page.setViewportSize({width,height:900})
      await page.evaluate(()=>document.fonts.ready)
      await page.waitForTimeout(250)
      const layout=await bounds()
      await toolbar.getByText('Silhouette',{exact:true}).click()
      await page.waitForSelector('.stage .in-place .bone')
      if(await group.count()!==4||await toolbar.evaluate(el=>getComputedStyle(el).position!=='fixed'))throw Error('Preview controls')
      for(const target of await group.all()){
        await target.hover()
        const before=await target.getAttribute('aria-pressed')
        if(!await target.evaluate(el=>el.getAttribute('aria-label')&&getComputedStyle(el.querySelector('svg')).opacity==='0'&&getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)'))throw Error('Exposed action')
        if(width===375)await target.press('Enter')
        else await target.click()
        if(await target.getAttribute('aria-pressed')===before)throw Error('Lost action')
      }
      const state=()=>group.evaluateAll(items=>items.map(el=>el.getAttribute('aria-pressed')).join())
      const saved=await state()
      if(JSON.stringify(layout)!==JSON.stringify(await bounds()))throw Error('Layout changed while pinned '+width)
      await toolbar.getByText('Original',{exact:true}).click()
      if(saved!==await state()||JSON.stringify(layout)!==JSON.stringify(await bounds()))throw Error('Lost original state')
    }
    console.log('Preview actions, layout and state passed')
  }
  await page.close()
}
async function main(){
const browser=await chromium.launch({channel:'chrome'})
try{
await reviewLoading(browser)
// No React, long-text toggle, component names or silhouette attributes.
const fixture=await browser.newPage()
await fixture.setContent(`<style>
body{background:white;font:16px/20px monospace}
section{display:flex;width:360px;gap:8px}
span{background:#ddd;border-radius:6px;padding:4px 8px;width:fit-content}
</style><main>
<section><span>正在审核中</span></section>
<section style="justify-content:end"><span>$89</span></section>
<section><span style="width:150px">Fixed</span></section>
<section><span>Neighbour</span><b style="width:48px"></b></section>
<section style="width:100px"><span>Original</span></section>
<section><span style="flex:1">Fill</span></section>
<section><input value="Untouched"><span contenteditable>My draft</span></section>
</main>`)
await require('./prepare.cjs').installSampler(fixture)
const automatic=await fixture.evaluate(()=>{
  const root=document.querySelector('main'),original=root.innerHTML
  const {capture,probeContent}=window.geometry
  const tree=capture(root)
  const get=()=>tree.parts.map(p=>({...p.children[0].rect}))
  const before=get(),stats=probeContent(root,tree),after=get()
  if(root.innerHTML!==original||root.querySelector('input').value!=='Untouched')throw Error('Probe changed original UI')
  if(stats.tested!==6||stats.adjusted!==2||after[0].width<=before[0].width||
     after[1].width<=before[1].width||Math.abs(after[1].left+after[1].width-before[1].left-before[1].width)>.1||
     JSON.stringify(before.slice(2))!==JSON.stringify(after.slice(2)))throw Error('Unexpected probe results '+JSON.stringify({stats,before,after}))
  return stats
})
console.log('Standalone automatic sampling',automatic)
await fixture.setContent(`<style>
body{background:white;font:16px/20px monospace}
section{display:flex;width:320px;align-items:center;gap:8px}
span{display:block}
</style><main>
<section><svg width="16" height="16"></svg>Ready</section>
<section><div><div><div><span>Title</span><span>Details</span></div></div></div></section>
</main>`)
await fixture.evaluate(()=>{
  const {capture,simplify,probeContent}=window.geometry
  const root=document.querySelector('main'),tree=capture(root,[{selector:'section:first-child',action:'prefix',reason:'Leading symbol'}])
  const [label,...rest]=simplify(tree).boxes
  if(label.kind!=='text'||Math.abs(label.left)>.1||rest.length!==2)throw Error('Lost icon-adjacent text')
  if([label,...rest].some(line=>Math.abs(line.height-14.4)>.01))throw Error('Expected 72% of 20px line height')
  probeContent(root,tree)
  if(simplify(tree).boxes.length!==3)throw Error('Nested text group lost')
})
await fixture.setContent(`<main><div style="display:flex;gap:8px"><img width="16" height="16"><span>Portrait</span></div>
<div style="display:flex;gap:40px"><input type="radio"><span>Other</span></div>
<label style="display:flex;gap:8px"><input type="radio"><span>Option</span><strong>$9</strong></label></main>`)
await fixture.evaluate(()=>{
  const {capture,simplify}=window.geometry
  const tree=capture(document.querySelector('main'),[{selector:'main > *',action:'prefix',reason:'Test join'}])
  if(tree.parts[0].prefix||tree.parts[1].prefix||!tree.parts[2].prefix||simplify(tree).boxes.length!==6)
    throw Error('Image or remote control merged, or price lost')
})
await fixture.setContent(`<style>
  header,label,footer{display:flex;align-items:center;width:300px;font:14px/20px sans-serif}
  span{flex:1}small,time{color:#777}strong,b{width:36px;text-align:right}b{font-weight:400}
</style><main>
<section>
  <header><span>Group</span><small>3</small></header>
  <label><span>Regular</span><b>$12</b></label>
  <footer><span>Total</span><strong>$12</strong></footer>
</section>
<section><label><span>Standalone</span><b>$12</b></label></section>
<header><span>Last change</span><time>3m</time></header>
</main>`)
await fixture.evaluate(()=>{
  const {capture,simplify}=window.geometry
  const root=document.querySelector('main')
  if(simplify(capture(root)).boxes.length!==10)throw Error('Unplanned content was dropped')
  const trace=[],{boxes}=simplify(capture(root,[{selector:'small,section:first-child label b,time',action:'skip',reason:'Review'}]),trace)
  if(boxes.length!==7||trace.filter(d=>d.action==='Skip').length!==3||
    boxes.filter(b=>b.anchor===1).length!==2)throw Error('Secondary fields or independent values '+JSON.stringify(trace))
})
await fixture.setContent(`<main style="width:300px;font:16px/20px monospace">
  <p>OK</p><p>Short text followed by more than one line of discussion in this thread.</p>
  <time>2m</time><button>Reply</button>
</main>`)
await fixture.evaluate(()=>{
  const {capture,simplify,fit}=window.geometry
  const {boxes}=simplify(capture(document.querySelector('main'),[{selector:'p',action:'width',source:'ugc',ratio:.6,reason:'Prose'}]))
  const widths=boxes.map(b=>fit(b,40).width)
  if(widths[0]!==180||widths[1]!==300||widths.at(-3)!==120||widths.at(-2)>=100||widths.at(-1)>=100)
    throw Error('Single-line content or compact fields '+widths)
})
await fixture.setContent(`<main class="dashboard" style="width:152px;font:16px/20px monospace">
<div class="metric"><span class="sub" style="display:block">Plays</span><strong style="display:block">7</strong></div>
<div class="metric"><span class="sub" style="display:block">Listeners</span><strong style="display:block">123,456</strong></div>
</main>`)
await fixture.evaluate(plan=>{
  const root=document.querySelector('main')
  const {capture,simplify,fit,probeContent}=window.geometry
  const read=()=>{
    const tree=capture(root,plan)
    probeContent(root,tree)
    return simplify(tree).boxes.map(b=>fit(b,40).width)
  }
  const widths=read()
  root.querySelector('strong').textContent='98,321'
  root.querySelector('.sub').textContent='播放量'
  if(read()[0]!==widths[0])throw Error('Translation changed estimated width')
  if(widths.length!==4||widths[0]!==widths[2]||widths[1]!==widths[3]||read()[1]!==widths[1])
    throw Error('Unequal metric labels or values '+widths)
},plan)
await fixture.setContent(`<style>div{display:flex;width:160px;gap:12px;font:12px/18px monospace}</style>
<main><div><span>First</span><span>Second</span></div></main>`)
await fixture.evaluate(()=>{
  const {capture,simplify,estimate}=window.geometry
  const root=document.querySelector('main'),row=root.firstElementChild
  const rule={selector:'div',action:'inline',source:'data',count:2,ratio:.5,reason:'Related stats'}
  const run=(plan=[rule])=>simplify(capture(root,plan)).boxes.map(estimate)
  if(run([]).length!==2||run().length!==1||run()[0].width!==80)throw Error('Only the skill may select a merge')
  row.lastChild.textContent='1'
  if(run()[0].width!==80)throw Error('Inline group followed the sample')
  row.lastChild.textContent='Second'
  row.style.gap='20px'
  if(run().length!==2)throw Error('Merged across wide gap')
  row.style.gap='8px'
  row.style.flexWrap='wrap'
  row.style.width='60px'
  if(run().length!==2)throw Error('Merged across rows')
  row.style.width='160px'
  row.lastChild.style.background='red'
  if(run().length!==2)throw Error('Merged a tag')
  row.innerHTML='<span>Label</span><button>Act</button>'
  if(run().length!==2)throw Error('Merged a control')
})
await fixture.setContent(`<style>section{width:180px;font:14px/20px sans-serif}span{display:block}</style>
<main><section><span>Author</span><span>Reading time</span></section></main>`)
await fixture.evaluate(()=>{
  const {capture,simplify,fit}=window.geometry
  const root=document.querySelector('main'),row=root.firstElementChild
  const plan=[{selector:'section > span',action:'width',source:'ugc',ratio:.5,reason:'Separate lines'}]
  const read=()=>simplify(capture(root,plan)).boxes.map(b=>fit(b,40))
  const result=read()
  if(result.length!==2||result.some((b,i)=>b.width!==90||Math.abs(b.top+b.height/2-(10+20*i))>.1))throw Error('Attribution lost a baseline')
  row.lastChild.textContent='An attribution long enough to wrap onto several lines'
  if(read().length<3)throw Error('Lost wrapped attribution')
  row.lastChild.innerHTML='<a href="#author">Profile</a>'
  if(read().length!==2)throw Error('Lost independent link')
  row.lastChild.innerHTML='<button>Subscribe</button>'
  if(read().length!==2)throw Error('Lost independent action')
})
await fixture.close()
const p=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'})
p.on('pageerror',e=>console.error(e.message))
p.setDefaultTimeout(4000)
await p.goto(base)
await p.waitForSelector('.byline')
const take=async(name)=>{
 await p.waitForTimeout(90)
 await p.screenshot({path:out+name+'.png',fullPage:name.includes('full')})
 fs.writeFileSync(out+name+'.txt',await p.locator('body').ariaSnapshot())
}
await p.evaluate(()=>document.fonts.ready)
// Check real viewport transitions before loadExample forces a fixed card width.
async function auditLayout(page,width){
  await page.setViewportSize({width,height:840})
  await page.waitForSelector('.stage .ghost .bone')
  await page.waitForFunction(()=>[...document.querySelectorAll('.stage')].every(el=>{
    const frame=el.querySelector('.ghost .measured-part')
    return frame && frame.getBoundingClientRect().width<=el.querySelector('.ghost').getBoundingClientRect().width+1
  }))
  return page.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    return [...document.querySelectorAll('.stage')].map(stage=>{
      const ghost=stage.querySelector('.ghost')
      const origin=ghost.getBoundingClientRect()
      const boxes=[...ghost.querySelectorAll('.measured-part')].map(node=>{
        const r=node.getBoundingClientRect()
        return [r.left-origin.left,r.top-origin.top,r.width,r.height]
      })
      return {id:stage.id,boxes}
    })
  })
}
const livePage=await browser.newPage({reducedMotion:'reduce'})
await livePage.goto(base+'/?source=live&structure=base')
for(const width of [320,375,590,591,1280]){
  const [preset,live]=await Promise.all([auditLayout(p,width),auditLayout(livePage,width)])
  if(preset.length!==13||live.length!==13)throw Error('Missing example at '+width)
  for(const [i,{id,boxes}] of preset.entries()){
    const expected=live[i]
    if(id!==expected.id||!boxes.length||boxes.length!==expected.boxes.length)throw Error('Shape count '+id+' at '+width)
    boxes.forEach((box,j)=>{
      if(box.some((value,k)=>Math.abs(value-expected.boxes[j][k])>1))
        throw Error('Template drift '+id+' at '+width+' shape '+j+' '+box+' vs '+expected.boxes[j])
    })
  }
}
await livePage.close()
console.log('Template and live geometry matched at 5 viewports')
async function loadExample(live,long=false,contract=false){
  const params=new URLSearchParams()
  if(live)params.set('source','live')
  if(contract)params.set('structure','base')
  if(long)params.set('text','long')
  await p.goto(base+'/?'+params)
  await p.waitForSelector('.stage .ghost .bone')
  await p.evaluate(()=>document.fonts.ready)
  await p.addStyleTag({content:'.stage .pair{transition:none!important}.stage{overflow:visible!important}.stage .pair{width:calc(2 * var(--test-width, 304px) + var(--space-6))!important}'})
}
const contentButton=(name,scope='.tools')=>p.locator(scope).getByRole('button',{name,exact:true})
const measuredMode=contentButton('Measured'),estimatedMode=contentButton('Estimated')
await p.goto(base+'/#dashboard')
await p.waitForSelector('#dashboard .template .bone')
await p.evaluate(()=>document.fonts.ready)
async function checkRepeatedWidths(measured){
  for(const [id,indexes] of [['settings',[[1,3,5],[2,4,6]]],['team-access',measured?[[2,5,7],[3,6,8]]:[[2,5,8],[3,6,9],[4,7,10]]],['dashboard',[[0,2],[1,3]]]]){
    const widths=await p.locator('#'+id+' .ghost .bone.text').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().width))
    for(const indices of indexes){
      const set=indices.map(i=>widths[i])
      if(set.some(n=>!n)||(!measured&&Math.max(...set)-Math.min(...set)>.2))throw Error(id+' repeated fields '+widths)
      if(measured&&id==='settings'&&indices[0]===1&&set[0]-set[1]<10)throw Error('Measured lost actual title width')
    }
  }
}
await checkRepeatedWidths(false)
await take('content-dynamic')
await measuredMode.click()
await p.waitForURL(url=>url.searchParams.get('width')==='measured'&&url.hash==='#dashboard')
await checkRepeatedWidths(true)
await p.locator('#settings').screenshot({path:out+'settings-measured.png'})
await take('content-static')
await p.reload()
await p.waitForSelector('#dashboard .bone')
if(await measuredMode.getAttribute('aria-pressed')!=='true'||await p.locator('.stage .template').count())
  throw Error('Static text controls or URL')
await p.locator('#dashboard .inspect').click()
if(await contentButton('Measured','dialog').getAttribute('aria-pressed')!=='true')throw Error('Inspector missed static mode')
await contentButton('Estimated','dialog').click()
await p.locator('dialog .template').waitFor()
await p.keyboard.press('Escape')
if(await measuredMode.getAttribute('aria-pressed')!=='true')throw Error('Inspector mutated gallery')
await estimatedMode.click()
await p.locator('#dashboard .template').waitFor()
await p.waitForURL(url=>!url.searchParams.has('width'))
await checkMetricWidths()
await p.goto(base+'/?layers=1#order-summary')
await p.waitForSelector('#order-summary .template .bone')
await p.evaluate(()=>document.fonts.ready)
if(await p.locator('.layer-trigger,.layer-list,.layer-guide').count()||
   await p.locator('.stage .preview-trigger').count()!==13||await p.locator('.stage .inspect').count()!==13)
   throw Error('Unexpected example actions')
for(const [id,count] of [['order-summary',2],['project-board',3],['team-access',2]]){
  const stage=p.locator('#'+id)
  const layout=await stage.locator('.ghost').innerHTML()
  if(await stage.locator('.ghost .frame').count()!==count)throw Error('Frame count '+id)
  await stage.screenshot({path:out+id+'.png'})
  if(id==='order-summary'){
    await stage.getByText('Express',{exact:true}).click()
    await stage.getByText('$101',{exact:true}).waitFor()
    await stage.locator('.preview-trigger').click()
    await stage.locator('.reveal .total').getByText('$101',{exact:true}).waitFor()
    await stage.locator('.inspect').click()
    await p.locator('dialog .total').getByText('$101',{exact:true}).waitFor()
    if(await p.locator('dialog .template').count()!==1)throw Error('Inspector switched source')
    await p.keyboard.press('Escape')
    await p.waitForSelector('dialog',{state:'detached'})
    if(!await stage.locator('.inspect').evaluate(b=>b===document.activeElement))throw Error('Inspector focus not restored')
  }
  if(id==='project-board')await stage.getByRole('button',{name:'Complete Cover photography'}).click()
  if(id==='team-access'){
    await stage.locator('.actual select').first().selectOption('View')
    await stage.getByRole('switch').click()
    await stage.getByText('Members only').waitFor()
    await stage.locator('.preview-trigger').click()
    await stage.locator('.reveal').getByText('Members only').waitFor()
    if(await stage.locator('.reveal select').first().inputValue()!=='View')throw Error('Preview reset role')
  }
  await stage.locator('.template').waitFor()
  if(await stage.locator('.ghost').innerHTML()!==layout)throw Error('Interaction mutated template')
}
const tagSizes=async()=>p.locator('#project-board').evaluate(el=>{
  const tag=el.querySelector('.tag').getBoundingClientRect()
  const parts=[...el.querySelectorAll('.ghost .bone')].map(node=>node.getBoundingClientRect())
  if(parts.length!==10||parts[1].bottom>=parts[2].top)throw Error('Missing featured cover or task rows')
  for(const start of [2,6]){
    const [label,title,date,avatar]=parts.slice(start,start+4)
    if(label.bottom>=title.top||title.bottom>=date.top||date.right>=avatar.left||
      avatar.width!==22||Math.abs(date.top+date.height/2-avatar.top-avatar.height/2)>.5)
      throw Error('Task label, title or footer misplaced')
  }
  return [tag.width,el.querySelector('.ghost').innerHTML]
})
const short=await tagSizes()
await p.goto(base+'/?text=long#project-board')
await p.waitForSelector('#project-board .template .bone')
await p.evaluate(()=>document.fonts.ready)
const longTag=await tagSizes()
console.log('Changed tag text, stable task template',short[0],longTag[0])
if(Math.abs(short[0]-longTag[0])<5||short[1]!==longTag[1])throw Error('Hug width estimate')
await p.setViewportSize({width:320,height:740})
await p.locator('#team-access').screenshot({path:out+'team-mobile.png'})
if(await p.evaluate(()=>document.body.scrollWidth>innerWidth))throw Error('Team access overflow')
await p.setViewportSize({width:1280,height:900})
await p.goto(base+'/#notification-list')
await p.waitForSelector('.tools .content-switch')
if(await p.locator('.tools input,.tools .source,[aria-label="Last line width"],.adjust-motion,a[href="/prebuilt.html"],a[href="/design-system"]').count())throw Error('Unexpected navigation or test controls')
if(await p.locator('.modes').count())throw Error('Unexpected detail controls')
for(const id of ['notification-list','order-summary','team-access','project-board','profile','dashboard','settings','chat-thread','blog-post','article','social-feed'])
  await p.locator('#'+id).screenshot({path:out+id+'-ui.png'})
await p.goto(base)
await p.waitForSelector('.ghost .bone')
if(await p.locator('.tools button').count()!==2||await p.locator('.tools select').count()!==1||
   await p.locator('.tools [aria-label="Animation"]').count()!==1)throw Error('Unexpected toolbar controls')
await p.setViewportSize({width:320,height:740})
await p.evaluate(()=>document.fonts.ready)
await take('tail-mobile')
if(await p.locator('.tools').evaluate(el=>el.clientHeight>100))throw Error('Tall mobile toolbar')
if(await p.locator('.contents').isVisible())throw Error('Unexpected mobile navigation')
await p.locator('#text-sizing h2 a').click()
await p.waitForSelector('.index-links a[href="#text-sizing"][aria-current]',{state:'attached'})
if(await p.evaluate(()=>document.querySelector('#text-sizing h2').getBoundingClientRect().top<0))throw Error('Obscured heading')
if(await p.evaluate(()=>document.body.scrollWidth>innerWidth))throw Error('Tail preset overflows')
const cold=await browser.newPage({javaScriptEnabled:false})
const resources=[]
cold.on('request',req=>resources.push(req.url()))
await cold.goto(base+'/prebuilt.html')
const exported=await cold.locator('main img').evaluateAll(imgs=>imgs.filter(i=>i.complete&&i.naturalWidth>0).length)
if(exported!==13||resources.some(url=>{
  const {pathname,origin}=new URL(url)
  return origin!==new URL(base).origin || !(pathname.endsWith('.svg') || pathname==='/prebuilt.html')
}))throw Error('Unexpected cold preview: '+resources)
console.log('No-JS preview',exported,'SVGs')
await cold.close()
await p.setViewportSize({width:1280,height:900})
await p.addInitScript(()=>{
  window.readCount=0
  const orig=Range.prototype.getClientRects
  Range.prototype.getClientRects=function(){window.readCount++;return orig.call(this)}
})
await p.goto(base)
await p.waitForSelector(".byline")
await p.evaluate(()=>document.fonts.ready)
async function checkMetricWidths(){
  const widths=await p.locator('#dashboard .ghost .bone.text').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().width))
  const equal=(a,b)=>Math.abs(a-b)<.2
  if(widths.length!==12||!equal(widths[0],widths[2])||!equal(widths[1],widths[3])||
      !equal(widths[7],widths[9])||!equal(widths[9],widths[11]))throw Error('Dashboard widths '+widths)
}
await checkMetricWidths()
await take('desktop');await take('full')
async function checkTextLines(){
  const rows=await p.locator('#notification-list .pair').evaluate(pair=>{
    const real=pair.querySelector('.actual'),ghost=pair.querySelector('.ghost')
    const center=(el,root)=>{
      const rect=el.getBoundingClientRect()
      return rect.top-root.getBoundingClientRect().top+rect.height/2
    }
    return Array.from(real.querySelectorAll('.update .details>span')).map((el,i)=>{
      const bone=ghost.querySelectorAll('.bone.text')[i]
      return {delta:Math.abs(bone.getBoundingClientRect().width-(el.closest(".update").getBoundingClientRect().right-parseFloat(getComputedStyle(el.closest(".update")).paddingRight)-el.getBoundingClientRect().left)*(i%2?.4:.6)),line:el.getBoundingClientRect().height,bar:bone.getBoundingClientRect().height,offset:center(bone,ghost)-center(el,real)}
    })
  })
  if(rows.length!==8||rows.some(r=>r.delta>.15||Math.abs(r.offset)>.1||Math.abs(r.bar-r.line*.72)>.1))throw Error('Text alignment '+JSON.stringify(rows))
}
await checkTextLines()
const blogWidths=()=>p.locator('#blog-post .ghost .text').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().width))
const baseline=await blogWidths()
const paragraphWidth=await p.locator('#blog-post .actual .copy').evaluate(el=>el.getBoundingClientRect().width)
if(Math.abs(baseline[0]-paragraphWidth*.6)>.2||Math.abs(baseline[1]-paragraphWidth)>.2||Math.abs(baseline[2]-paragraphWidth*.4)>.2)throw Error('Wrong paragraph widths '+baseline)
await p.locator('.index-links a[href="#examples"]').click()
await p.waitForSelector('.index-links a[href="#examples"][aria-current]')
await p.locator('.index-links a[href="#playground"]').click()
await p.waitForSelector('.index-links a[href="#playground"][aria-current]')
if(await p.locator('.stage .template').count()!==13)throw Error('Not in template mode')
if(await p.locator('#notification-list .ghost .bone').count()!==12)throw Error('Expected four badges and eight text lines')
const update=p.locator('.update').first()
const pill=()=>update.evaluate(el=>{
  const bg=getComputedStyle(el,'::before')
  return {visible:bg.opacity==='1',round:parseFloat(bg.borderRadius)>=el.clientHeight/2,full:Math.abs(parseFloat(bg.width)-el.clientWidth)<1}
})
if((await pill()).visible)throw Error('Persistent notification background')
await update.hover()
const hover=await pill()
if(!hover.visible||!hover.round||!hover.full)throw Error('Missing full-row pill '+JSON.stringify(hover))
await p.locator('#notification-list').screenshot({path:out+'notification-hover.png'})
await p.mouse.move(0,0)
if((await pill()).visible)throw Error('Hover did not clear')
await p.locator('.update').first().click()
await p.locator('#settings [role=switch]').first().click()
await p.locator('button[aria-label="Inspect Notification list"]').click()
await take('template-inspect')
await p.keyboard.press('Escape')
if(await p.evaluate(()=>window.readCount))throw Error('Before data read a text range')
await p.goto(base+'/?source=live')
await p.waitForSelector('.ghost .bone')
await p.evaluate(()=>document.fonts.ready)
await take('live-full')
await checkMetricWidths()
await checkRepeatedWidths(false)
await checkTextLines()
await p.getByRole('button',{name:'Inspect Blog post'}).click()
if(await p.locator('dialog input[type=checkbox],dialog .source').count())throw Error('Inspector test controls')
const inspector=p.locator('dialog')
const rightEdge=inspector.getByRole('separator',{name:'Resize preview from right'})
if(await inspector.getByRole('slider').count()!==0||await inspector.getByRole('button',{name:'Split'}).count()||
   await rightEdge.getAttribute('aria-valuenow')!=='304')throw Error('Unexpected inspector controls')
await take('inspect')
async function checkBlend(value){
  const layers=await inspector.locator('.overlay').evaluate(el=>['actual','ghost'].map(name=>{
    const style=getComputedStyle(el.querySelector('.'+name))
    return [style.clipPath,Number(style.opacity)]
  }))
  if(layers.some(([clip,alpha],i)=>clip!=='none'||Math.abs(alpha-(i?value:100-value)/100)>.001))
    throw Error('Wrong overlay blend '+JSON.stringify(layers))
}
await checkBlend(55)
const previewBox=inspector.locator('.test-width')
const waitWidth=goal=>p.waitForFunction(width=>document.querySelector('dialog .test-width').offsetWidth===width,goal)
const initialBox=await previewBox.boundingBox()
for(const side of ['right','left']){
  const edge=inspector.getByRole('separator',{name:'Resize preview from '+side})
  const box=await edge.boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.mouse.move(x+24,y,{steps:4})
  await inspector.locator('.resize-readout').waitFor({state:'visible'})
  const goal=side==='right'?352:304
  await waitWidth(goal)
  await p.mouse.up()
  const after=await previewBox.boundingBox()
  if(after.width!==goal||after.x+after.width/2!==initialBox.x+initialBox.width/2)
    throw Error('Incorrect centered resize from '+side+JSON.stringify({initialBox,after}))
}
await rightEdge.press('End')
await waitWidth(460)
await rightEdge.press('Home')
await waitWidth(220)
await rightEdge.press('ArrowRight')
await waitWidth(221)
for(const mode of ['Measured','Estimated']){
  await contentButton(mode,'dialog').click()
  if(await rightEdge.getAttribute('aria-valuenow')!=='221'||
     await contentButton(mode,'dialog').getAttribute('aria-pressed')!=='true')throw Error('Inspector state lost')
  await checkBlend(55)
}
await p.keyboard.press('Escape')
await p.getByRole('button',{name:'Switch to dark mode'}).click()
await take('dark')
const themeSnapshot=()=>p.evaluate(()=>{
  const surface=selector=>getComputedStyle(document.querySelector(selector)).backgroundColor
  return {
    stage:surface('.show-slide'),card:surface('.show-slide .panel'),
    art:[...document.querySelectorAll('.stage .product-art')].map(el=>getComputedStyle(el).backgroundImage),
    bookmark:surface('.stage .bookmark'),cta:surface('.stage .cta button')
  }
})
async function checkSweep(){
  await p.emulateMedia({reducedMotion:'no-preference'})
  const invalid=await p.locator('.stage .ghost').evaluateAll(nodes=>nodes.filter(node=>
    getComputedStyle(node,'::after').content!=='none'||
    !node.querySelector('.bone')||
    [...node.querySelectorAll('.bone')].some(b=>getComputedStyle(b).animationName!=='bone-shine')
  ).map(node=>node.closest('.stage').id))
  await p.emulateMedia({reducedMotion:'reduce'})
  if(invalid.length)throw Error('Expected shape-only shimmer on '+invalid)
}
await checkSweep()
const dark=await themeSnapshot()
if(dark.stage===dark.card||dark.art.length!==6)throw Error('Dark surfaces or product artwork missing')
await p.getByRole('button',{name:'Switch to light mode'}).click()
await p.waitForSelector('html[data-theme=light]:not([data-theme-sweeping])',{state:'attached'})
await checkSweep()
const light=await themeSnapshot()
if(dark.art.some((bg,i)=>bg===light.art[i])||dark.bookmark===light.bookmark||dark.cta===light.cta)throw Error('Example colors did not follow theme')

for(const width of [390,320,590,591,640,720,721,768,960,961,1000,1024,1280,1440,1920]){
  await p.setViewportSize({width,height:840})
  if(width===390||width===591)await take('mobile'+width)
  const extra=await p.evaluate(()=>document.body.scrollWidth-innerWidth)
  if(extra)throw Error('Overflow at '+width)
  if(!await p.evaluate(()=>{
    const guide=document.querySelector('#text-sizing').getBoundingClientRect()
    const sections=[...document.querySelectorAll('#examples,.tools,.stage .pair')]
    const footer=document.querySelector('.lab>footer')
    const mobile=matchMedia('(max-width:960px)').matches
    if(sections.length!==15||Boolean(footer.offsetWidth)!==mobile)return false
    if(mobile)sections.push(footer)
    else if(!document.querySelector('.contents .design-credit')?.offsetWidth)return false
    return sections.every(el=>{
      const box=el.getBoundingClientRect()
      return box.left===guide.left&&box.right===guide.right
    })
  }))throw Error('Examples outside reading column at '+width)
  if(await p.evaluate(()=>{
    const toggle=document.querySelector('.theme-toggle')
    return getComputedStyle(toggle).position==='fixed'&&toggle.getBoundingClientRect().right>document.querySelector('.pair').getBoundingClientRect().left
  }))throw Error('Theme control overlaps example at '+width)
}
await p.setViewportSize({width:1280,height:900})

await p.emulateMedia({reducedMotion:'no-preference'})
await p.locator('.tools [aria-label="Animation"]').selectOption('Wave')
await p.waitForURL(url=>url.searchParams.get('animation')==='wave')
await checkTextLines()
const wave=await p.locator('#notification-list .ghost .bone').evaluateAll(els=>els.map(el=>{
  const s=getComputedStyle(el)
  return [s.animationDelay,s.animationDuration,s.getPropertyValue('--strength')]
}))
if(wave[0][0]===wave.at(-1)[0]||wave[0][1]!=='2s'||wave[0][2]!=='40%')throw Error('Wave timing '+JSON.stringify(wave))
await take('motion-desktop')
await p.setViewportSize({width:320,height:780})
await take('motion-mobile')
if(await p.evaluate(()=>document.body.scrollWidth>innerWidth))throw Error('Motion options overflow')
await p.keyboard.press('Escape')
await p.setViewportSize({width:1280,height:900})
await p.locator('.tools [aria-label="Animation"]').selectOption('Shimmer')
await p.locator('.tools [aria-label="Animation"]').selectOption('Still')
if(await p.locator('.ghost').first().evaluate(el=>getComputedStyle(el,'::after').animationName!=='none'))throw Error('Still did not stop shimmer')
await p.emulateMedia({reducedMotion:'reduce'})
await p.locator('.stage .bookmark').first().click()
if(await p.locator('.stage .bookmark').first().getAttribute('aria-pressed')!=='true')throw Error('bookmark')
await p.locator('button[aria-label="Reveal Product card"]').click()
await p.waitForSelector('.reveal')
await p.waitForSelector('.reveal',{state:'detached'})
await p.locator('button[aria-label="Inspect Social feed"]').click()
const widthControl=p.getByRole('separator',{name:'Resize preview from right'})
await widthControl.focus()
await widthControl.press('Home')
await p.waitForTimeout(200)
await take('narrow')
await p.keyboard.press('Escape')
await p.evaluate(()=>scrollTo(0,0))
const report={}
await p.emulateMedia({reducedMotion:'no-preference'})
{
  const variant='Before-data'
  const diffs=[],initial=new Map()
  for(const long of [false,true]){
    await loadExample(false,long,!long)
    for(const width of [220,229,230,235,238,239,240,260,279,280,291,292,304,317,318,319,330,335,336,340,390,393,394,395,420,460,480,512,541,542]){
    await p.evaluate(w=>document.body.style.setProperty('--test-width',w+'px'),width)
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
      const state=await p.evaluate(()=>Array.from(document.querySelectorAll('.stage .pair'),el=>{
        const g=el.querySelector('.ghost'),r=g.getBoundingClientRect()
        const actual=el.querySelector('.actual').getBoundingClientRect()
        const shapes=[...g.querySelectorAll('.bone')]
        const rects=shapes.map(s=>s.getBoundingClientRect())
        const kind=el.dataset.sample
        const portrait=g.querySelector('.portrait')
        const failures=[]
        if(!location.search.includes('text=long')){
          for(const media of el.querySelectorAll('.actual img,.actual .product-art,.actual .badge')){
            const a=(media.closest('.face,.avatar,.portrait,.product-art')||media).getBoundingClientRect()
            if(!rects.some(b=>Math.abs(b.left-r.left-a.left+actual.left)<.6&&
              Math.abs(b.top-r.top-a.top+actual.top)<.6&&Math.abs(b.width-a.width)<.6&&Math.abs(b.height-a.height)<.6))
              failures.push('missing original-size media')
          }
        }
        if(kind==='Profile'){
          const a=el.querySelector('.audience').getBoundingClientRect()
          // Long bios add rows above the footer while the prebuilt template
          // stays fixed. Compare the footer relative to the card bottom.
          const group=rects.filter(b=>r.bottom-b.top<=actual.bottom-a.top+.2)
          if(group.length!==1||group[0].width>a.width*.5+.2)failures.push('audience summary')
        }
        const byline=el.querySelector('.actual .byline .fill')
        if(byline&&!location.search.includes('text=long')){
          for(const line of byline.children){
            const a=line.getBoundingClientRect()
            const bars=rects.filter(b=>Math.abs(b.left-r.left-a.left+actual.left)<.6&&
              Math.abs(b.top+b.height/2-r.top-a.top-a.height/2+actual.top)<.6)
            if(bars.length!==1)failures.push('lost byline baseline')
          }
        }
        if(kind==='Project board'){
          if(rects.length!==10)failures.push('task structure')
          const dot=el.querySelector('.lane-dot').getBoundingClientRect()
          if(Math.abs(rects[0].left-r.left-dot.left+actual.left)>.2)failures.push('lane heading offset')
          if(!location.search.includes('text=long')){
            const tasks=el.querySelectorAll('.actual .task-line')
            for(const [i,row] of tasks.entries())if(Math.abs(row.getBoundingClientRect().left-actual.left-rects[3+4*i].left+r.left)>.2)
              failures.push('task title did not reclaim prefix')
          }
        }
        const expected={'Order summary':2,'Project board':3,'Team access':2}[kind]
        if(expected&&g.querySelectorAll('.frame').length!==expected)failures.push('frame count')
        if(kind==='Order summary'){
          if(rects.length!==12||rects.at(-1).right-r.left<r.width-18||Math.abs(rects[4].right-rects.at(-1).right)>.2)failures.push('order hierarchy')
          const fees=[rects[7],rects[9]]
          if(fees.some(b=>Math.abs(b.width-34)>.2)||Math.abs(fees[0].right-fees[1].right)>.2)failures.push('fee column')
          const style=getComputedStyle(g.querySelector('.frame'))
          if(!parseFloat(style.borderTopWidth)||style.boxShadow==='none')failures.push('missing outline or shadow')
        }
        for(const [i,a] of rects.entries()){
          if(a.left<r.left-.6||a.top<r.top-.6||a.right>r.right+.6||a.bottom>r.bottom+.6)failures.push('overflow')
          for(let j=i+1;j<rects.length;j++){
            const b=rects[j]
            if(shapes[j]===portrait&&i===0)continue
            if(shapes[j].matches('.stack-item')&&shapes[i].matches('.stack-item'))continue
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.6&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.6)failures.push('overlap '+i+' '+j)
          }
        }
        return {kind,failures,dh:Math.abs(r.height-actual.height),layout:g.innerHTML}
      }))
      for(const item of state)if(item.failures.length)throw Error(variant+' '+width+' '+item.kind+' '+item.failures)
      for(const item of state)if(!long&&item.dh>1)throw Error('Unexpected baseline height drift '+width+' '+item.kind+' '+item.dh)
      const layout=JSON.stringify(state.map(s=>s.layout))
      if(!long)initial.set(width,layout)
      else if(initial.get(width)!==layout)throw Error('Data changed the template '+variant+' '+width)
      diffs.push(...state.map(s=>({long,kind:s.kind,w:width,dh:s.dh})))
    }
  }
  fs.writeFileSync(out+variant+'-estimates.json',JSON.stringify(diffs))
  console.log('Unchanged templates',variant,diffs.length)
}
await loadExample(true)

for(const reduce of [false,true]){
 await p.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'})
 for(const animation of ['Shimmer','Pulse','Wave','Still']){
   await p.locator('.tools [aria-label="Animation"]').selectOption(animation)
   const expected=reduce||animation==='Still'?'none':animation==='Shimmer'?'bone-shine':animation.toLowerCase()
   const names=await p.locator('.stage .ghost .bone').evaluateAll(nodes=>[...new Set(nodes.map(n=>getComputedStyle(n).animationName))])
   if(names.length!==1||names[0]!==expected)throw Error('Motion preference ignored '+animation+' '+names)
 }
 await p.locator('.tools [aria-label="Animation"]').selectOption('Pulse')
 for(const long of [false,true]){
for(const variant of [40,'static']){
 const measured=variant==='static'
 await loadExample(true,long,!measured)
 if(measured)await measuredMode.click()
 const cases=[]
 for(const width of [220,240,260,279,280,304,340,390,460]){
  await p.evaluate(w=>document.body.style.setProperty('--test-width',w+'px'),width)
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))))
  cases.push(...await p.evaluate(([w,variant,plan])=>Array.from(document.querySelectorAll('.stage .pair'),pair=>{
    const real=pair.querySelector('.actual'),ghost=pair.querySelector('.ghost')
    const r=real.getBoundingClientRect(),g=ghost.getBoundingClientRect()
    const shapes=Array.from(ghost.querySelectorAll('.bone')).filter(x=>x.getBoundingClientRect().width>0&&getComputedStyle(x).visibility==='visible')
    const panels=[...real.querySelectorAll('.panel,.receipt-shell,.shipping,.lane,.ticket,.link-access')]
    const frames=[...ghost.querySelectorAll('.frame')]
    if(frames.length!==panels.length)throw Error(pair.dataset.sample+' mismatched frames '+frames.length+'/'+panels.length)
    panels.forEach((panel,i)=>{
      const a=panel.getBoundingClientRect(),b=frames[i].getBoundingClientRect()
      if(Math.abs(a.x-r.x-b.x+g.x)>.2||Math.abs(a.y-r.y-b.y+g.y)>.2||
        Math.abs(a.width-b.width)>.2||Math.abs(a.height-b.height)>.2||
        getComputedStyle(panel).borderRadius!==getComputedStyle(frames[i]).borderRadius)
        throw Error('Misaligned surface in '+pair.dataset.sample)
    })
    let overlap=0,overflow=0
    for(let i=0;i<shapes.length;i++){
      const a=shapes[i].getBoundingClientRect()
      if(a.left<g.left-.6||a.top<g.top-.6||a.right>g.right+.6||a.bottom>g.bottom+.6)overflow++
      for(const b of shapes.slice(i+1)){
        if(shapes[i].matches('.stack-item')&&b.matches('.stack-item'))continue
        if(b.matches('.portrait')&&i===0)continue
        const o=b.getBoundingClientRect()
        if(Math.min(a.right,o.right)-Math.max(a.left,o.left)>.6&&Math.min(a.bottom,o.bottom)-Math.max(a.top,o.top)>.6)overlap++
      }
    }
    const errors=[],clipped=[],fail=[]
    const bars=shapes.filter(s=>s.matches('.text')).map(s=>s.getBoundingClientRect())
    for(const el of real.querySelectorAll('img,.product-art')){
      const box=el.closest('.face,.avatar,.portrait,.product-art')?.getBoundingClientRect()??el.getBoundingClientRect()
      if(!shapes.some(s=>{
        const b=s.getBoundingClientRect()
        return Math.abs(b.x-g.x-box.x+r.x)<.3&&Math.abs(b.y-g.y-box.y+r.y)<.3&&Math.abs(b.width-box.width)<.3&&Math.abs(b.height-box.height)<.3
      }))throw Error('Lost image geometry in '+pair.dataset.sample)
    }
    if(real.querySelector('.rates')&&shapes.filter(s=>!s.matches('.text')).length!==1)throw Error('Standalone radio')
    if(real.querySelector('.updates')){
      const badges=shapes.filter(s=>!s.matches('.text'))
      if(badges.length!==4)throw Error('Missing notification badges')
      real.querySelectorAll('.badge').forEach((el,i)=>{
        const a=el.getBoundingClientRect(),b=badges[i].getBoundingClientRect()
        if(Math.abs(a.left-r.left-b.left+g.left)>.2||Math.abs(a.top-r.top-b.top+g.top)>.2||
          a.width!==b.width||a.height!==b.height||getComputedStyle(badges[i]).borderRadius!=='50%')
          throw Error('Badge misaligned '+w)
      })
    }
    const measured=variant==='static'
    if(real.querySelector('.chat')){
      const bubbles=shapes.filter(s=>s.matches('.box')&&s.getBoundingClientRect().width>40)
      if(bubbles.length!==4||real.querySelectorAll('.message .avatar').length!==2)throw Error('Missing exchange')
      const avatars=shapes.filter(s=>s.matches('.box')&&s.getBoundingClientRect().width===24)
      if(avatars.length!==2)throw Error('Missing participant avatars')
      real.querySelectorAll('.bubble').forEach((el,i)=>{
        const a=el.getBoundingClientRect(),b=bubbles[i].getBoundingClientRect()
        const width=measured?a.width:Math.min(.6*el.parentElement.getBoundingClientRect().width,14*parseFloat(getComputedStyle(el).fontSize))
        const edge=el.parentElement.classList.contains('outgoing')?'right':'left'
        if(Math.abs(a.top-r.top-b.top+g.top)>.2)throw Error('Misaligned bubble row')
        if(Math.abs(a[edge]-r.left-b[edge]+g.left)>.2||Math.abs(a.height-b.height)>.2||Math.abs(width-b.width)>.2)
          throw Error('Unexpected message dimensions '+[variant,w,i,width,b.width])
      })
    }
    const merged=new Set()
    for(const control of real.querySelectorAll('.task-line button')){
      const a=control.getBoundingClientRect()
      if(shapes.some(s=>{
        const b=s.getBoundingClientRect()
        return Math.abs(b.left-g.left-a.left+r.left)<.2&&Math.abs(b.top-g.top-a.top+r.top)<.2&&
          Math.abs(b.width-a.width)<.2&&Math.abs(b.height-a.height)<.2
      }))throw Error('Detached completion button')
    }
    for(const rule of plan.filter(d=>d.action==='inline')){
      for(const group of real.querySelectorAll(rule.selector)){
        const a=group.getBoundingClientRect(),parts=Array.from(group.children,c=>c.getBoundingClientRect())
        const first=parts[0],font=parseFloat(getComputedStyle(group.firstElementChild).fontSize)
        const inRow=bars.filter(b=>Math.abs(b.top+b.height/2-g.top-(a.top+a.height/2-r.top))<1)
        const room=rule.rowSlot==='parent'?group.closest('.byline').getBoundingClientRect().right-first.left:a.width
        const width=measured?parts.at(-1).right-first.left:Math.min(room*rule.ratio,rule.maxEm?font*rule.maxEm:Infinity)
        if(inRow.length!==1||Math.abs(inRow[0].width-width)>.2||
           Math.abs(inRow[0].left-g.left-first.left+r.left)>.2)throw Error('Misaligned inline group '+rule.selector+' '+w)
        errors.push(0)
        merged.add(group)
      }
    }
    const walker=document.createTreeWalker(real,NodeFilter.SHOW_TEXT)
    const tested=new Set()
    while(walker.nextNode()){
      const node=walker.currentNode,el=node.parentElement
      if([...merged].some(group=>group.contains(el)))continue
      if(!node.data.trim()||el.closest('.bubble,svg,.tag,select')||el.closest('button:not(.update)'))continue
      if(el.matches('.tags .sub,.lane header .sub,.update time,.receipt header .sub,.trend .date'))continue
      const slot=el.getBoundingClientRect(), range=document.createRange()
      if(tested.has(el))continue
      tested.add(el)
      range.selectNodeContents(el)
      const lines=[]
      for(const run of range.getClientRects()){
        if(!run.width)continue
        const prev=lines.at(-1)
        if(prev&&Math.abs(prev.top-run.top)<.1)prev.width=Math.max(prev.right,run.right)-prev.left
        else lines.push(new DOMRect(run.left,run.top,run.width,run.height))
      }
      const style=getComputedStyle(el)
      const right=style.textAlign==='right'
      const available=slot.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-parseFloat(style.borderLeftWidth)-parseFloat(style.borderRightWidth)
      for(const [idx,part] of lines.entries()){
        if(part.right>r.right+1||part.bottom>r.bottom+1)clipped.push(node.data)
        const cy=part.top+part.height/2-r.top
        const aligned=el.matches('.task-line .fill,.due time')
        const joined=el.matches('.shipping .row .fill,.link-access .fill,.lane header h3')
        const prefix=joined?el.closest('.row,.update').firstElementChild.getBoundingClientRect().left:slot.left
        const left=aligned?el.closest('.row').getBoundingClientRect().left:
          joined?prefix:part.left
        const match=bars.find(b=>Math.abs(b.y+b.height/2-g.top-cy)<4&&Math.abs((right?b.right:b.left)-g.left-((right?part.right:left)-r.left))<1)
        if(!match){fail.push('Missing '+node.data);continue}
        let slotWidth=available+(aligned||joined?slot.left-left:0)
        const rule=plan.find(d=>d.action==='width'&&el.matches(d.selector))
        if(rule?.shared){
          const peers=[...real.querySelectorAll(rule.selector)].filter(peer=>peer.getBoundingClientRect().height<parseFloat(getComputedStyle(peer).lineHeight)*1.5)
          if(peers.length)slotWidth=Math.min(...peers.map(peer=>peer.getBoundingClientRect().width))
        }
        if(rule?.rowSlot){
          const row=rule.rowSlot==='parent'?el.parentElement.parentElement:el.parentElement
          slotWidth=row.getBoundingClientRect().right-parseFloat(getComputedStyle(row).paddingRight)-left
        }
        const expected=measured?part.width+((joined||aligned)&&idx===0?slot.left-left:0):
          lines.length>1&&rule?.source!=='static'?slotWidth*(idx===lines.length-1?variant/100:1):
          rule?.ratio?Math.min(slotWidth*rule.ratio,rule.maxEm?parseFloat(style.fontSize)*rule.maxEm:Infinity):part.width+(joined&&idx===0?slot.left-prefix:0)
        if(Math.abs(match.width-expected)>.2)fail.push({text:node.data,expected,got:match.width})
        errors.push(Math.abs(match.width-part.width))
      }
    }
    if(fail.length||bars.length!==errors.length)throw Error(JSON.stringify({variant,w,kind:pair.dataset.sample,fail,n:bars.length,matches:errors.length}))
    return {w,errors,kind:pair.dataset.sample,dh:Math.abs(g.height-r.height),overlap,overflow,n:shapes.length,nodes:ghost.querySelectorAll('*').length,clipped}
  }),[width,variant,plan]))
 }
 if(measured)await estimatedMode.click()
 report[variant+(long?'Long':'')+(reduce?'Reduced':'')]=cases
 const avg=key=>(cases.reduce((s,v)=>s+v[key],0)/cases.length).toFixed(1)
 console.log(variant,'n',cases.length,'shapes',avg('n'),'elements',avg('nodes'),'height',avg('dh'),'max',Math.max(...cases.map(c=>c.dh)),'overlap/overflow',cases.filter(c=>c.overlap||c.overflow).length,'clipped',cases.filter(c=>c.clipped.length).length)
 if(cases.some(c=>c.dh>.5||c.overlap||c.overflow))console.log(cases.filter(c=>c.dh>.5||c.overlap||c.overflow).slice(0,1))
}
}
}
fs.writeFileSync(out+'results.json',JSON.stringify(report,null,2))
await p.goto(base+'/design-system')
await p.waitForSelector('.token-section')
console.log('DS groups',await p.locator('.token-section').count())
await take('design')
 const bad=Object.values(report).flat().filter(c=>c.overlap||c.overflow||c.dh>.5||c.clipped.length)
 if(bad.length)throw Error('Geometry exceptions: '+bad.length)
}finally{await browser.close()}
}
main()
