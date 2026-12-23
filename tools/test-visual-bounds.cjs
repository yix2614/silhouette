// Run with node tools/test-visual-bounds.cjs. No app, server or external assets.
const assert = require('node:assert/strict')
const { chromium } = require(require.resolve('playwright',{paths:[
  __dirname,require('node:os').homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
]}))
const {capture,outline,verify,assess}=require(process.env.SILHOUETTE_BOUNDS ||
  '../.agents/skills/silhouette/scripts/visual-bounds.cjs')
async function test(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:480,height:200}})
    await page.setContent(`<style>
      *{box-sizing:border-box}
      body{background:white;--gray:#ddd;--ink:#135}
      @media(prefers-color-scheme:dark){body{background:#111;--gray:#555;--ink:#acd}}
      main{display:flex;align-items:center;gap:11px}
      section{display:grid;place-items:center;width:40px;height:48px}
      button{display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:0;padding:0;background:transparent}
      i{pointer-events:none;display:block;width:30px;height:30px;border-radius:50%;background:var(--ink)}
      span{display:contents}
      aside{width:20px;height:8px;background:var(--ink)}
      @media(min-width:481px){section{width:66px;height:57px;padding-inline-start:8px}button{width:42px;height:42px}i{width:35px;height:35px}}
      [data-wide] section{width:100px;height:72px;justify-items:end;padding-right:13px}
      [data-wide] button{width:72px;height:52px}
      [data-wide] i{width:62px;height:38px;border-radius:3px 9px 12px 16px}
      [data-test] i,[data-test=duplicate] section{background:var(--gray)}
      [data-test=layout] i{position:absolute;inset:0;width:100%;height:100%}
      section{position:relative}
      [data-test=hit] i{width:100%;height:100%}
      [data-test=offset] i{transform:translateX(1px)}
      [data-test=radius] i{border-radius:4px}
      [data-test=shrink] button{width:auto;height:auto}
      [data-test=spacing] main{gap:6px}
      [data-test=bleed] i{box-shadow:0 0 0 2px var(--gray)}
      [data-test=disabled] button{pointer-events:none}
      [data-test=overlay] section::after{content:'';position:absolute;inset:0}
      [data-test=pseudo] button::before{content:'';position:absolute;inset:0;background:var(--gray);pointer-events:none}
      [data-test=wrong] section{background:var(--gray)}
      [data-test=wrong] i{background:transparent}
      [data-outer] section{border-radius:50%}
      [data-test=parent] span{display:block;overflow:hidden;border-radius:50%}
      [data-test=parent] i,[data-test=square] i{border-radius:0}
    </style><main><section><button aria-label="Open" onclick="this.dataset.clicks=+(this.dataset.clicks||0)+1"><span><i></i></span></button></section><aside></aside></main>`)
    const [origin,layout,interaction,visual,neighbor]=await page.$$('main,section,button,i,aside')
    async function measure(mode,outer=false){
      await page.evaluate(value=>{
        if(value)document.body.dataset.test=value
        else delete document.body.dataset.test
      },mode)
      // Explicit visual unit. Inspect its ancestors in this synthetic fixture
      // for extra paint even if a second layer has exactly the same gray.
      if(outer)return page.evaluate(capture,{origin,layout,interaction,visual:layout,neighbors:[neighbor],paints:[layout]})
      const paints=[visual]
      for(const el of [interaction,layout]){
        if(await el.evaluate(n=>getComputedStyle(n).backgroundColor!=='rgba(0, 0, 0, 0)'))paints.push(el)
      }
      return page.evaluate(capture,{origin,layout,interaction,visual,neighbors:[neighbor],paints})
    }
    // Only this controlled, synthetic fixture has a flat known background.
    // Check paint outside the border box independently of DOM geometry.
    // Fixed guard band catches paint that extends outside the chosen element.
    async function mask(){
      const box=await layout.boundingBox()
      const png=await page.screenshot({clip:{x:box.x-3,y:box.y-3,width:box.width+6,height:box.height+6}})
      const {rgba,bg,ink,width,height}=await page.evaluate(async data=>{
        const img=new Image()
        img.src='data:image/png;base64,'+data
        await img.decode()
        const canvas=document.createElement('canvas')
        canvas.width=img.width
        canvas.height=img.height
        const ctx=canvas.getContext('2d')
        ctx.drawImage(img,0,0)
        const rgb=n=>getComputedStyle(n).backgroundColor.match(/\d+/g).map(Number)
        return {rgba:Array.from(ctx.getImageData(0,0,img.width,img.height).data),
          bg:rgb(document.body),ink:rgb(document.querySelector(document.body.dataset.test==='wrong'?'section':'i')),
          width:img.width,height:img.height}
      },png.toString('base64'))
      return outline({width,height,data:rgba},bg,ink)
    }
    async function evidence(mode,outer=false){
      const snapshot=await measure(mode,outer)
      snapshot.outline=await mask()
      return snapshot
    }
    const needsReview=e=>e.code==='REVIEW_REQUIRED'
    const mismatch=key=>e=>e.code==='MISMATCH' && e.failures.some(f=>f.key===key)
    let extra=0, equivalent=0
    assert.throws(()=>outline({width:2,height:1,data:[0,0,0,255,255,0,0,255]},[0,0,0],[255,255,255]),/Non-uniform/)
    let states=0, rejected=0
    for(const width of [480,481,482]){
      await page.setViewportSize({width,height:200})
      for(const colorScheme of ['light','dark']){
        await page.emulateMedia({colorScheme})
        for(const wide of [false,true]){
          await page.evaluate(v=>document.body.toggleAttribute('data-wide',v),wide)
          const original=await measure('')
          const referenceMask=await mask()
          if(!wide && width===480){
            assert.deepEqual(original.layout,[0,0,40,48])
            assert.deepEqual(original.interaction,[4,8,32,32])
            assert.deepEqual(original.visual,[5,9,30,30])
            assert.deepEqual(original.center,[20,24])
            assert.deepEqual(original.corners,Array(8).fill(15))
          }
          for(const [mode,key] of Object.entries({layout:'visual',hit:'insets',offset:'center',radius:'corners',duplicate:'layers',shrink:'interaction',spacing:'neighbors'})){
            const wrong=await measure(mode)
            assert.deepEqual(wrong.layout,original.layout)
            assert.throws(()=>verify(original,wrong),new RegExp('"key":"'+key+'"'))
            rejected++
          }
          const reference={...original,outline:referenceMask}
          for(const mode of ['bleed','pseudo']){
            const effect=await measure(mode)
            assert.throws(()=>verify(original,effect),needsReview)
            effect.outline=await mask()
            assert.throws(()=>verify(reference,effect),mismatch('outline'))
            if(mode==='bleed')rejected++
            else extra++
          }
          for(const mode of ['disabled','overlay']){
            const blocked=await evidence(mode)
            assert.deepEqual(blocked.outline,referenceMask)
            assert.throws(()=>verify(reference,blocked),mismatch('hits'))
            extra++
          }
          const keyboard=await measure('correct')
          await interaction.evaluate(n=>n.tabIndex=-1)
          const keyboardLost=await measure('correct')
          assert.throws(()=>verify(keyboard,keyboardLost),mismatch('controls'))
          await interaction.evaluate(n=>n.removeAttribute('tabindex'))
          extra++
          if(!wide){
            // Same wrong handle on both sides: the container radius and rect
            // are identical, but outside the leaf it used to be transparent.
            await page.evaluate(()=>document.body.toggleAttribute('data-outer',true))
            const before=await measure('',true), after=await measure('wrong',true)
            assert.throws(()=>verify(before,after),needsReview)
            const outerOriginal=await evidence('',true)
            const outerWrong=await evidence('wrong',true)
            assert.throws(()=>verify(outerOriginal,outerWrong),mismatch('outline'))
            await page.evaluate(()=>document.body.removeAttribute('data-outer'))
            extra++
            const circle=await evidence('correct')
            const noClipEvidence=await measure('parent')
            assert.throws(()=>verify(original,noClipEvidence),needsReview)
            const parent=await evidence('parent')
            const square=await evidence('square')
            verify(circle,parent)
            verify(parent,circle)
            equivalent++
            assert.throws(()=>verify(parent,square),mismatch('outline'))
            extra++
          }
          // No guessing or repair if paint evidence is missing. Exercise the
          // actual repair limit on a failing synthetic style, then fix it.
          const audit=(skeleton,repairs)=>assess({original:reference,skeleton,restored:reference,repairs})
          assert.equal(audit(await measure('pseudo'),0).action,'review')
          const failing=await evidence('offset')
          assert.deepEqual([0,1,2].map(n=>audit(failing,n).action),['repair','repair','stop'])
          const corrected=await evidence('correct')
          verify(original,await measure('correct'))
          verify(reference,corrected)
          // A point inside the transparent hit padding must reach the button.
          assert.ok(await interaction.evaluate(button=>{
            const r=button.getBoundingClientRect()
            return document.elementFromPoint(r.left+.5,r.top+r.height/2)===button
          }))
          await interaction.focus()
          assert.ok(await interaction.evaluate(n=>document.activeElement===n))
          await page.keyboard.press('Enter')
          assert.equal(await interaction.getAttribute('data-clicks'),String(states+1))
          await interaction.evaluate(n=>n.blur())
          const restored=await evidence('')
          assert.equal(assess({original:reference,skeleton:corrected,restored,repairs:2}).action,'pass')
          assert.equal(assess({original:reference,skeleton:corrected,restored:failing}).issues[0].phase,'restored')
          assert.equal(assess({original:reference,skeleton:corrected}).action,'review')
          states++
        }
      }
    }
    console.log({states,rejected,extra,equivalent,restored:states})
  }finally{await browser.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1})
