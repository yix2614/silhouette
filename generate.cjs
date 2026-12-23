// Export the measured rectangles only. The output does not include React,
// source images, example copy, event handlers, or a runtime scanner.
const {chromium}=require(require.resolve('playwright',{paths:[
  __dirname,require('node:os').homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
]}))
const fs=require('node:fs')
const base='http://127.0.0.1:47120/'
const width=304
const round=n=>Math.round(n*100)/100
async function generate(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'})
    await page.goto(base)
    await page.waitForSelector('.stage .ghost .bone')
    await page.addStyleTag({content:'.stage .pair{width:calc(2 * '+width+'px + var(--space-6))}'})
    await page.evaluate(async()=>{
      await document.fonts.ready
      await Promise.all([...document.images].map(img=>img.decode()))
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    })
    const cards=await page.locator('.stage .pair').evaluateAll(elements=>elements.map(el=>{
      const ghost=el.querySelector('.ghost')
      const {left,top,width,height}=ghost.getBoundingClientRect()
      const fill=getComputedStyle(ghost.querySelector('.bone')).backgroundColor
      const shapes=[...ghost.querySelectorAll('.measured-part')].map(s=>{
        const b=s.getBoundingClientRect()
        const radius=getComputedStyle(s).borderTopLeftRadius
        const shortest=Math.min(b.width,b.height)
        const rx=Math.min(shortest/2,parseFloat(radius)*(radius.endsWith('%')?shortest/100:1))
        const css=getComputedStyle(s)
        return [b.left-left,b.top-top,b.width,b.height,rx,s.matches('.portrait,.stack-item')?2:Number(s.classList.contains('frame')),
          parseFloat(css.borderTopWidth),Number(css.boxShadow!=='none'),css.backgroundColor]
      })
      return {name:el.dataset.sample,width,height,shapes,fill}
    }))
    if(!cards.length||cards.some(c=>!c.shapes.length||c.width!==width||!c.height))throw Error('Empty or mis-sized card')
    fs.mkdirSync('public/prebuilt',{recursive:true})
    const gallery=cards.map(card=>{
      if(!/^[a-z ]+$/i.test(card.name))throw Error('Invalid sample name')
      const file='prebuilt/'+card.name.toLowerCase().replaceAll(' ','-')+'.svg'
      const rects=card.shapes.map(shape=>{
        let [x,y,w,h,r,frame,border,shadow]=shape.slice(0,8).map(round)
        if(frame===1&&border){x+=.5;y+=.5;w-=1;h-=1;r=Math.max(0,r-.5)}
        const edge=frame===2?' stroke="#fff" stroke-width="3"':frame?' fill="'+shape[8]+'"'+(border||shadow?' stroke="#e9e9e9"':''):''
        return '<rect'+(frame?' fill-opacity="1"':'')+edge+' x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/>'
      }).join('\n')
      const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+round(card.height)+'" fill="'+card.fill+'">\n'+rects+'\n</svg>\n'
      fs.writeFileSync('public/'+file,svg)
      return '<a href="'+file+'">'+card.name+' ↗<img alt="" width="'+width+'" height="'+round(card.height)+'" src="'+file+'"></a>'
    }).join('\n')
    fs.writeFileSync('public/prebuilt.html',`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/silhouette.svg?v=4">
<title>Prebuilt silhouettes · Silhouette</title>
<style>
${fs.readFileSync('src/tokens.css','utf8')}
body{margin:var(--space-6) auto;width:min(var(--measure-gallery),90%);background:var(--background);color:var(--foreground);font:var(--text-sm)/1.5 var(--font-sans)}
h1{font-size:var(--text-display);font-weight:600;letter-spacing:var(--tracking-heading);margin:var(--space-8) 0 0}
p{margin:var(--space-3) 0 var(--space-8);color:var(--text-muted)}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}
body>a{font-size:var(--text-xs);color:var(--text-secondary)}
main{display:grid;gap:var(--space-8);grid-template-columns:repeat(2,minmax(0,1fr))}
main a{padding-top:var(--space-5);border-top:1px solid var(--border);font-size:var(--text-sm);font-weight:var(--weight-medium)}
img{display:block;width:100%;height:auto;margin:var(--space-5) 0 0}
@media(max-width:960px){body{padding:0;margin-top:32px}body>a{position:static;display:inline-block;margin-bottom:var(--space-6)}}
@media(max-width:650px){main{grid-template-columns:1fr}body{width:min(304px,90%)}}
</style>
<a href="/">← Silhouette</a>
<h1>Prebuilt silhouettes</h1>
<p>Before data · 304 px sample width · 40% last line of paragraphs. Select an example to open its SVG.</p>
<main>
${gallery}
</main></html>\n`)
    console.log('Exported',cards.length,'SVGs',cards.map(c=>c.shapes.length))
  }finally{await browser.close()}
}
generate()
