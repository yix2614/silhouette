const plan=require('../src/silhouette-plan.json')
const fraction=v=>Number.isFinite(v)&&v>0&&v<=1
const validText=v=>typeof v==='string'&&v.trim().length>0
function validWidth(r){
  if(r.source==='static')return r.action==='width'&&r.ratio===undefined&&r.maxEm===undefined
  return ['ugc','data','i18n'].includes(r.source)&&fraction(r.ratio)&&
    (r.maxEm===undefined||Number.isFinite(r.maxEm)&&r.maxEm>0)
}
const seen=new Set()
for(const r of plan){
  if(r.shared!==undefined&&(r.shared!==true||r.action!=='width')||
     r.rowSlot!==undefined&&(![true,'parent'].includes(r.rowSlot)||!['width','inline'].includes(r.action))||
     !validText(r.selector)||seen.has(r.selector)||!validText(r.reason)||
     !['width','skip','prefix','inline','align','block'].includes(r.action)||
     r.action!=='width'&&!validText(r.reviewIf)||
     ['width','inline'].includes(r.action)&&!validWidth(r)||
     r.action==='inline'&&(!Number.isInteger(r.count)||r.count<2))
    throw Error('Invalid silhouette decision '+JSON.stringify(r))
  seen.add(r.selector)
}
module.exports=plan
if(require.main===module)console.log('Validated',plan.length,'skill decisions')
