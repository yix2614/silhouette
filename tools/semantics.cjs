// Development tooling only. Extract structural JSX summaries, without copying
// text values, prop expressions, image URLs or event handlers into prompts.
const fs=require('node:fs')
const ts=require('typescript')
const {createHash}=require('node:crypto')
const {spawnSync}=require('node:child_process')
const model='tools/relationships.swift'
const cache='tools/relationships.json'
const digest=s=>createHash('sha256').update(s).digest('hex').slice(0,20)
const version=digest(fs.readFileSync(model))
const jsx=n=>ts.isJsxElement(n)||ts.isJsxSelfClosingElement(n)
const open=n=>ts.isJsxElement(n)?n.openingElement:n
const name=n=>open(n).tagName.getText()
const children=n=>ts.isJsxElement(n)?n.children.filter(c=>!ts.isJsxText(c)||c.text.trim()):[]
function attr(n,key){
  const a=open(n).attributes.properties.find(p=>ts.isJsxAttribute(p)&&p.name.text===key)
  const value=a?.initializer&&ts.isStringLiteral(a.initializer)?a.initializer.text:''
  return /^[\w -]{1,80}$/.test(value)?value:''
}
function describe(n,depth=0){
  if(!jsx(n))return 'text'
  const tag=name(n)
  const attributes=['type','role','className'].map(k=>attr(n,k)).filter(Boolean).join(' ')
  const info=tag+(attributes?' ('+attributes+')':'')
  const nested=children(n)
  return info+(nested.length&&depth<2?' ['+nested.slice(0,3).map(c=>describe(c,depth+1)).join(', ')+']':'')
}
function candidates(source,id){
  const file=ts.createSourceFile(id,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  const found=[]
  // Positive allowlist. Never classify image nodes or arbitrary components.
  const icons=new Set()
  function resolve(n){
    if(ts.isImportSpecifier(n)&&/Icon$/.test((n.propertyName??n.name).text))icons.add(n.name.text)
    if(ts.isVariableDeclaration(n)&&n.initializer&&ts.isConditionalExpression(n.initializer)&&
      [n.initializer.whenTrue,n.initializer.whenFalse].every(x=>icons.has(x.getText())))icons.add(n.name.getText())
    ts.forEachChild(n,resolve)
  }
  resolve(file)
  function isUI(n){
    if(!jsx(n))return false
    const tag=name(n)
    if(tag==='input')return ['radio','checkbox'].includes(attr(n,'type'))&&attr(n,'role')!=='switch'
    if(tag==='button'||['checkbox','radio'].includes(attr(n,'role')))return true
    if(icons.has(tag)||tag==='Icon'||/Icon$/.test(tag))return true
    if(tag==='span'||tag==='div')return children(n).length===1&&isUI(children(n)[0])
    return false
  }
  function visit(n){
    if(ts.isJsxElement(n)&&/^[a-z]/.test(name(n))){
      const [a,b]=children(n)
      if(a&&b&&isUI(a)){
        const prefix=describe(a)
        const label=describe(b)
        if(!/\b(img|picture|video|canvas|svg|image|avatar|photo|portrait|thumbnail)\b/i.test(prefix+' '+label)&&
           (/text/.test(label)||/^(span|time|label|h[1-6]|p)\b/.test(label))){
          const summary='Parent: '+name(n)+' '+attr(n,'className')+'; first: '+prefix+(icons.has(name(a))?' (icon)':'')+'; second: '+label
          found.push({key:digest(version+summary),summary,at:open(n).tagName.end})
        }
      }
    }
    ts.forEachChild(n,visit)
  }
  visit(file)
  return found
}
function analyze(files,refresh=false){
  const prior=!refresh&&fs.existsSync(cache)?JSON.parse(fs.readFileSync(cache,'utf8')):{}
  const all=new Map(files.flatMap(({code,id})=>candidates(code,id).map(c=>[c.key,c])))
  const pending=[...all.values()].filter(c=>refresh||!prior[c.key])
  if(!pending.length||process.platform!=='darwin')return prior
  const response=spawnSync('swift',[model],{input:JSON.stringify(pending.map(c=>c.summary)),encoding:'utf8',timeout:90000})
  let decisions
  try{decisions=JSON.parse(response.stdout)}catch{}
  if(!Array.isArray(decisions)||decisions.length!==pending.length||decisions.some(d=>!['prefix','independent','unknown'].includes(d))){
    console.warn('On-device model unavailable. Using cached decisions and DOM rules.',response.error?.message||response.stderr?.slice(0,180))
    return prior
  }
  pending.forEach((c,i)=>{
    console.log(decisions[i],c.summary)
    prior[c.key]=decisions[i]
  })
  fs.writeFileSync(cache,JSON.stringify(prior,null,2)+'\n')
  return prior
}
function apply(code,id,decisions){
  for(const {at,key} of candidates(code,id).reverse()){
    const decision=decisions[key]
    if(decision==='prefix'||decision==='independent')
      code=code.slice(0,at)+' data-sg="'+decision+'"'+code.slice(at)
  }
  return code
}
const files=()=>fs.readdirSync('src').filter(n=>n.endsWith('.tsx')&&!['main.tsx','layers.tsx','design-system.tsx'].includes(n)).map(n=>({code:fs.readFileSync('src/'+n,'utf8'),id:n}))
module.exports={apply,analyze,files,candidates}
if(require.main===module)analyze(files(),process.argv.includes('--refresh'))
