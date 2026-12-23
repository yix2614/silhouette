import {useExampleValue,basis,alternate,slots} from './example-state'
import {CheckIcon} from '@phosphor-icons/react/dist/icons/Check'
import {CaretDownIcon} from '@phosphor-icons/react/dist/icons/CaretDown'
import {GlobeSimpleIcon} from '@phosphor-icons/react/dist/icons/GlobeSimple'
import {LockSimpleIcon} from '@phosphor-icons/react/dist/icons/LockSimple'
import {CalendarBlankIcon} from '@phosphor-icons/react/dist/icons/CalendarBlank'
import {TruckIcon} from '@phosphor-icons/react/dist/icons/Truck'
import {Radio} from './radio'
import fresh from './assets/fresh.jpg'
import author from './assets/yi-xiang-avatar.jpg'
import mina from './assets/mina.jpg'
import leo from './assets/leo.jpg'

export function OrderSummary({long}:{long:boolean}){
  const [express,toggle]=useExampleValue('express')
  return <section className="receipt-shell">
    <div className="receipt">
      <header className="row"><h3 className="fill">Your order</h3><span className="sub">1 item</span></header>
      <div className="basket">
        <div className="line-item row">
          <div className="product-art"><Radio tone="#b6bf89"/></div>
          <div className="details fill">
            <span className="medium">{long?'Field Radio with portable receiver':'Field Radio'}</span>
            <span className="sub">Sage · FM / AM</span>
          </div>
          <span className="amount">$89</span>
        </div>
      </div>
      <div className="shipping">
        <div className="row"><TruckIcon size={18}/><span className="medium fill">Delivery</span></div>
        <div className="rates">
          {['Standard','Express'].map((name,i)=><label className="row" key={name}>
            <input type="radio" checked={express===!!i} onChange={()=>toggle(!!i)}/>
            <span className="fill">{name}</span><span className="amount">{i?'$12':'Free'}</span>
          </label>)}
        </div>
      </div>
      <div className="row total"><span className="fill">Total</span><strong className="amount">{express?'$101':'$89'}</strong></div>
    </div>
  </section>
}

export function ProjectBoard({long}:{long:boolean}){
  const [done,setDone]=useExampleValue('done')
  // The lane reserves a featured card with a cover, followed by compact tasks.
  const tasks=[
    {featured:true,title:basis?'Title':alternate?'Review the prototype':'Cover photography'},
    ...(!basis&&alternate?[]:[{featured:false,title:basis?'Task':'Review the prototype'}])
  ]
  return <section className="lane">
    <header className="row"><i className="lane-dot" aria-hidden/><h3>In progress</h3>
      <span className="sub">{done.filter(v=>!v).length}</span></header>
    <ol className="tickets">
      {tasks.map(({title,featured},i)=><li key={title}>
        <article className="ticket">
          {featured&&<div className="banner"><img src={fresh} alt="A forest waterfall flowing over mossy rocks"/></div>}
          <div className="ticket-content">
            <div className="row tags"><span className={i?'tag mint':'tag violet'}>{basis?'Label':i?(long?'Product design':'Product'):(long?'Art direction':'Editorial')}</span>
              <span className="sub">ST–{i?83:72}</span>
            </div>
            <div className="task-line row">
              <button aria-label={'Complete '+title} aria-pressed={done[i]} onClick={()=>setDone(done.map((v,j)=>j===i?!v:v))}>
                {done[i]&&<CheckIcon weight="bold" size={11}/>}
              </button>
              <span className="fill medium">{long?title+(i?' for next week’s user sessions':' for the summer field guide'):title}</span>
            </div>
            <footer className="row due">
              <CalendarBlankIcon size={14}/><time className="fill sub">{basis?'Date':i?'Jun 20':'Jun 18'}</time>
              <div className="avatar"><img src={i?mina:author} alt=""/></div>
            </footer>
          </div>
        </article>
      </li>)}
    </ol>
  </section>
}

export function TeamAccess({long}:{long:boolean}){
  const [open,setOpen]=useExampleValue('open')
  const [roles,setRoles]=useExampleValue('roles')
  const Symbol=open?GlobeSimpleIcon:LockSimpleIcon
  return <div className="sharing">
    <header><h3>Team access</h3><span className="sub">{long?'Summer field guide · Design workspace':'Studio workspace'}</span></header>
    <div className="panel permissions">
      <div className="members">
        {(basis?slots(3):alternate?['Leo Park','Mina Lee']:['Yi Xiang','Mina Lee','Leo Park']).map((name,i)=><div className="member" key={name}>
          <div className="row">
            <div className="avatar"><img src={(alternate?[leo,mina]:[author,mina,leo])[i]} alt=""/></div>
            <div className="details fill"><span className="medium">{name}</span>
              <span className="sub">{long?['Creative direction','Editorial design','Product photography'][i]:['Design','Editorial','Photo'][i]}</span>
            </div>
            {basis||i===0?<span className="sub owner">{basis?'Role':'Owner'}</span>:
              <div className="role-select">
                <select aria-label={name+' access'} value={roles[i]}
                  onChange={e=>setRoles(roles.map((role,j)=>j===i?e.target.value:role))}><option>Edit</option><option>View</option></select>
                <CaretDownIcon size={12}/>
              </div>}
          </div>
        </div>)}
      </div>
      <div className="link-access">
        <label className="row"><Symbol size={17}/><span className="fill">{open?'Anyone with the link':'Members only'}</span>
          <input type="checkbox" role="switch" aria-label="Link sharing" checked={open} onChange={()=>setOpen(!open)}/>
        </label>
      </div>
    </div>
  </div>
}
