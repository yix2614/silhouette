// Developer-only capture, run against the local lab with default fixture data.
// Compile the same browser geometry functions used in the interactive demo.
const {chromium}=require(require.resolve('playwright',{paths:[
  __dirname,require('node:os').homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
]}))
const ts=require('typescript')
const fs=require('node:fs')
// Omit a sample only when interpolation reproduces each shape. Keep both
// sides of each detected breakpoint, and verify earlier omissions as well.
function prune(samples){
  const sizes=Object.keys(samples).map(Number)
  function matches(v,a,b,t){
    if(typeof v==='number')return Math.abs(v-(a+(b-a)*t))<=.15
    return v.length===a.length&&v.length===b.length&&v.every((n,i)=>matches(n,a[i],b[i],t))
  }
  const keep=new Set([sizes[0],sizes.at(-1)])
  let lo=0
  for(let i=1;i<sizes.length-1;i++){
    const left=sizes[lo],mid=sizes[i],right=sizes[i+1]
    if(mid-sizes[i-1]>1&&right-mid>1&&sizes.slice(lo+1,i+1).every(w=>
      matches(samples[w],samples[left],samples[right],(w-left)/(right-left))))continue
    keep.add(mid)
    lo=i
  }
  for(const w of sizes)if(!keep.has(w))delete samples[w]
  return keep.size
}
async function installSampler(page){
  const source=['scan','probe'].map(name=>ts.transpileModule(fs.readFileSync('src/'+name+'.ts','utf8'),{
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
  }).outputText).join('\n')
  await page.addScriptTag({content:'{const exports={};'+source+';window.geometry=exports}'})
}
async function prepare(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'})
    const base='http://127.0.0.1:47120/'
    // Measured can use rules for optional nodes. Validate them on the full
    // demo, then discard it before sampling the independent base structure.
    await page.goto(base)
    await page.waitForSelector('.stage .actual')
    await page.evaluate(plan=>{
      for(const rule of plan)if(!Array.from(document.querySelectorAll('.stage .actual')).some(root=>root.querySelector(rule.selector)))
        throw Error('Unmatched silhouette selector '+rule.selector)
    },require('./tools/validate-plan.cjs'))
    await page.goto(base+'?structure=base')
    await page.waitForSelector('.stage .actual')
    await page.addStyleTag({content:'.pair{transition:none!important}'})
    await installSampler(page)
    const {presets,stats}=await page.evaluate(async plan=>{
      await document.fonts.ready
      await Promise.all([...document.images].map(img=>img.decode()))
      const out={}
      const {capture,simplify,estimate,probeContent}=window.geometry
      // At 590px the single column spans 542px (24px gutters). Include
      // intermediate samples for width caps that do not change line count.
      const base=[220,250,279,280,304,340,390,460,542]
      const stepWidths=Array.from({length:Math.ceil((base.at(-1)-base[0])/8)},(_,i)=>base[0]+8*i)
      const cards=[...document.querySelectorAll('.stage .pair')].map(el=>{
        const root=el.querySelector('.actual')
        const labels=[...root.querySelectorAll('*')].filter(node=>
          !node.closest('svg,select')&&[...node.childNodes].some(n=>n.nodeType===3&&n.data.trim()))
        return {el,root,gap:parseFloat(getComputedStyle(el).columnGap),sizes:new Set([...base,...stepWidths]),watch:[root,...labels]}
      })
      const resize=(card,width)=>{card.el.style.width=(width*2+card.gap)+'px'}
      // Find discontinuities before interpolating. One extra line can move
      // every shape below it even when the output keeps the same shape count.
      // Batch writes per width and only fully sample the affected examples.
      for(let w=base[0];w<=base.at(-1);w++){
        for(const card of cards)resize(card,w)
        for(const card of cards){
          const heights=card.watch.map(el=>el.getBoundingClientRect().height)
          if(card.prev&&heights.some((v,i)=>Math.abs(v-card.prev[i])>1.25)){
            card.sizes.add(w-1)
            card.sizes.add(w)
          }
          card.prev=heights
        }
      }
      const counts={tested:0,adjusted:0,layouts:0}
      const round=n=>Math.round(n*10)/10
      for(const width of new Set(cards.flatMap(c=>[...c.sizes]))){
        const active=cards.filter(c=>c.sizes.has(width))
        for(const card of active)resize(card,width)
        for(const {el,root} of active){
          counts.layouts++
          if(Math.abs(root.getBoundingClientRect().width-width)>.1)throw Error('Incorrect sample width '+width)
          const tree=capture(root,plan)
          const {tested,adjusted}=probeContent(root,tree)
          counts.tested+=tested
          counts.adjusted+=adjusted
          const samples=out[el.dataset.sample]??={}
          samples[width]=[round(tree.height),simplify(tree).boxes.map(estimate).map(s=>[
              ['box','text','frame','portrait','stack-item'].indexOf(s.kind),
              ...[s.left,s.top,s.width,s.height].map(round),
              s.borderRadius==='var(--space-1)'?4:Math.min(s.height/2,parseFloat(s.borderRadius)),
              ...(s.kind==='frame'?[s.paint]:s.available?[round(s.available),s.anchor,s.line==='last'?2:s.line==='body'?1:0]:[]),
            ])]
        }
      }
      return {presets:out,stats:counts}
    },require('./tools/validate-plan.cjs'))
    const retained=Object.values(presets).reduce((n,s)=>n+prune(s),0)
    console.log('Automatic text probes across widths',{...stats,retained})
    const data=JSON.stringify(presets)
    if(!Object.keys(presets).length||data.includes('null'))throw Error('Invalid template data')
    fs.writeFileSync('src/templates.json',data+'\n')
    console.log('Generated',Object.keys(presets).length,'template sets,',data.length,'bytes')
  }finally{await browser.close()}
}
module.exports={installSampler}
if(require.main===module)prepare()
