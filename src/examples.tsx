import {Fragment} from 'react'
import {useExampleValue,basis,alternate,slots} from './example-state'
import {BookmarkSimpleIcon} from '@phosphor-icons/react/dist/icons/BookmarkSimple'
import {HeartIcon} from '@phosphor-icons/react/dist/icons/Heart'
import {DotsThreeIcon} from '@phosphor-icons/react/dist/icons/DotsThree'
import {PlusIcon} from '@phosphor-icons/react/dist/icons/Plus'
import {CheckIcon} from '@phosphor-icons/react/dist/icons/Check'
import {ChatCircleTextIcon} from '@phosphor-icons/react/dist/icons/ChatCircleText'
import {AtIcon} from '@phosphor-icons/react/dist/icons/At'
import {CheckCircleIcon} from '@phosphor-icons/react/dist/icons/CheckCircle'
import {UserPlusIcon} from '@phosphor-icons/react/dist/icons/UserPlus'
import {OrderSummary,ProjectBoard,TeamAccess} from './nested'
import {Radio} from './radio'
import {Button} from './arc/button/button'
import cover from './assets/profile-cover.svg'
import field from './assets/field.jpg'
import canal from './assets/canal.jpg'
import fresh from './assets/fresh.jpg'
import author from './assets/yi-xiang-avatar.jpg'
import mina from './assets/mina.jpg'
import leo from './assets/leo.jpg'

export const samples=['Blog post','Notification list','Order summary','Project board','Team access','Product card','Profile','Social feed','Chat thread','Dashboard','Settings','Product grid','Article'] as const
export type Sample=typeof samples[number]
const colors=['#ff6023','#b6bf89','#f2d957','#7d9fbc']
export function Byline({social=false}){
  return <div className="byline row">
    <div className="avatar"><img alt="" src={author}/></div>
    <div className="fill"><span className="medium">Yi Xiang</span>
      <span className="sub">
        <span>{social?'@yixiang':'Jun 12'}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={social?'PT12M':'PT4M'}>{social?'12m':'4 min read'}</time>
      </span></div>
    {social&&<div><DotsThreeIcon size={22}/></div>}
  </div>
}

function Post({long,article}:{long:boolean,article:boolean}){
  const [saved,save]=useExampleValue('saved')
  const [liked,like]=useExampleValue('liked')
  const paragraphs = basis
    ? slots(article ? 2 : 1).map(()=>'Line\nLine')
    : !article ? ['How a shift from blue to white gives the eye a place to rest.']
    : alternate ? ['At four, the light crosses the table. By five it’s on the wall, shaped by the glass. The room feels different every hour.']
    : ['At four, the light crosses the table. By five it’s on the wall, shaped by the glass.', '“The light makes a room feel different every hour.”']
  return <article className={article?"story":"panel"}>
    <div className="hero">
      <img src={article?canal:field} alt={article?'Sunlit reeds along a canal under a cloudy sky':'White clouds over a freshly ploughed field'}/>
      <div className="media-actions" data-preview-actions="" role="group" aria-label="Article actions">
      <button aria-label="Save article" aria-pressed={saved} className="bookmark" onClick={()=>save(!saved)}>
        <BookmarkSimpleIcon size={17} weight={saved?'fill':'regular'}/>
      </button>
      <button aria-label="Like article" aria-pressed={liked} className="bookmark" onClick={()=>like(!liked)}>
        <HeartIcon size={17} weight={liked?'fill':'regular'}/>
      </button>
      </div>
    </div>
    <div className={article?"body article":"body"}>
      <h3 className="headline">
        {basis?'Title':article?(long?'What light leaves behind at the end of the day':'In the afternoon light'):
          (long?'A quiet moment between two colors':'The shape of a pause')}
      </h3>
      {article&&<Byline/>}
      {paragraphs.map((text,i)=><span key={i} className={i?'copy medium':'copy sub'}
        style={basis?{whiteSpace:'pre-line'}:undefined}>{text}</span>)}
      {!article&&<Byline/>}
    </div>
  </article>
}

function Product({long}:{long:boolean}){
  const [added,add]=useExampleValue('added')
  return <article className="panel">
    <div className="product-art"><Radio tone={colors[0]}/></div>
    <div className="body">
      <div className="row"><span className="fill headline">{long?'Field Radio with pocket receiver':'Field Radio'}</span>
        <span className="price">$89</span></div>
      <span className="sub">FM / AM · Persimmon</span>
      <div className="cta"><Button size="sm" aria-pressed={added} onClick={()=>add(!added)}>
        {added?<CheckIcon size={15}/>:<PlusIcon size={15}/>} {added?'Added to bag':'Add to bag'}
      </Button></div>
    </div>
  </article>
}

function Social({long}:{long:boolean}){
  const [liked,like]=useExampleValue('liked')
  const photos=[
    {src:field,alt:'A field under a blue sky'},
    {src:fresh,alt:'A waterfall over mossy rocks'}
  ]
  return <div className="panel body post">
    <Byline social/>
    <span className="copy" style={basis?{whiteSpace:'pre-line'}:undefined}>{basis?'Line\nLine':alternate?'A different journey.':long?'The train took the long way past the river. I left the shutter open a little longer this time.':'From the train window, with the shutter set to 1/8s.'}</span>
    <div className="diptych">
      {(alternate?photos.reverse():photos).map(({src,alt})=><div key={src}><img src={src} alt={alt}/></div>)}
    </div>
    {!basis&&alternate&&<details open><summary>Replies</summary><div className="row"><CheckIcon aria-label="Verified"/>A nested reply</div></details>}
    <div className="row likes">
      <div className="faces">
        {[author,mina,leo].map(src=><div key={src} className="face"><img src={src} alt=""/></div>)}</div>
      <span className="sub fill">{basis?'Count':liked?'93 likes':'92 likes'}</span>
      <div className="heart"><button onClick={()=>like(!liked)} aria-pressed={liked} aria-label="Like post">
        <HeartIcon size={20} weight={liked?'fill':'regular'}/></button></div>
    </div>
  </div>
}

function Chat({long}:{long:boolean}){
  // This demo shows complete exchanges. Budget two exchanges while loading,
  // regardless of how many the response contains or how long the copy is.
  const exchanges=basis?slots(2).map(()=>({incoming:'Line',reply:'Line'})):
    alternate?[{incoming:'A different message',reply:'Two replies'}]:[
      {incoming:'Still at the studio?',reply:long?'Just leaving. I’ll pick up the prints on my way over.':'Just leaving now!'},
      {incoming:'I found the blue one.',reply:'Bring it along.'}
    ]
  return <div className="body chat"><Byline social/>
    {exchanges.map(({incoming,reply},i)=><Fragment key={i}>
      <div className="row message">
        <div className="avatar"><img src={author} alt=""/></div>
        <span className="bubble">{incoming}</span>
      </div>
      <div className="row message outgoing">
        <span className="bubble">{reply}</span>
      </div>
    </Fragment>)}
  </div>
}

function Dashboard({long}:{long:boolean}){
  return <div className="body dashboard">
    <div className="metrics">
      <div className="panel metric"><span className="sub">Plays</span><strong>38,205</strong></div>
      <div className="panel metric"><span className="sub">Saves</span><strong>1,462</strong></div>
    </div>
    <div className="panel trend body">
    <div className="row"><span className="fill medium">{long?'Monthly listeners':'Listeners'}</span><time className="sub date">Last 7 days</time></div>
    <span className="number">12,846</span>
    <div className="chart">{[33,57,49,76,63,85,97,50,65,49,56,82,64,93,80,68,73,50,71,86].map((v,i)=>
      <div key={i} className="bar" style={{height:v+'%'}}/>)}</div>
    </div>
    {(basis?slots(3):alternate?['Tokyo','Amsterdam']:['San Francisco','Amsterdam','Tokyo']).map((city,i)=><div className="row city" key={city}>
      <span className="fill">{city}</span><span className="sub price">{['4,231','2,380','1,756'][i]}</span>
    </div>)}
  </div>
}

function Grid({long}:{long:boolean}){
  return <div className="body grid">
    {(basis?slots(4):alternate?['Sky','Sage']:['Persimmon','Sage','Butter','Sky']).map((name,i)=><div key={name} className="panel item">
      <div className="product-art"><Radio tone={colors[i]}/></div>
      <span className="medium">{long?'Field Radio in '+name:name}</span>
      <span className="sub">$89</span>
    </div>)}
  </div>
}

export function Example({kind,long}:{kind:Sample,long:boolean}){
  switch(kind){
    case 'Order summary':return <OrderSummary long={long}/>
    case 'Project board':return <ProjectBoard long={long}/>
    case 'Team access':return <TeamAccess long={long}/>
    case 'Notification list':return <Notifications long={long}/>
    case 'Profile':return <Profile long={long}/>
    case 'Settings':return <Settings long={long}/>
    case 'Product card':return <Product long={long}/>
    case 'Social feed':return <Social long={long}/>
    case 'Chat thread':return <Chat long={long}/>
    case 'Dashboard':return <Dashboard long={long}/>
    case 'Product grid':return <Grid long={long}/>
    default:return <Post long={long} article={kind==='Article'}/>
  }
}

const updates=[
  {Icon:ChatCircleTextIcon,tone:'iris',title:'Mina left a comment',detail:'Field Radio · Prototype',extra:'Can we try a warmer orange for the dial?',age:'2m'},
  {Icon:AtIcon,tone:'blue',title:'Leo mentioned you',detail:'Design review · Notes',extra:'I added your notes to the next design review.',age:'18m'},
  {Icon:CheckCircleIcon,tone:'green',title:'Export complete',detail:'Summer collection.zip',extra:'Your summer collection is ready to download.',age:'1h'},
  {Icon:UserPlusIcon,tone:'amber',title:'Ana joined the team',detail:'Studio workspace',extra:'Ana can now edit projects in Studio.',age:'3h'}
]
function Notifications({long}:{long:boolean}){
  const [unread,change]=useExampleValue('unread')
  const rows=basis?slots(4).map(title=>({title,Icon:ChatCircleTextIcon,tone:'iris',detail:'Line',extra:'Line',age:'–'}))
    :alternate?updates.slice(1).reverse():updates
  return <ul className="updates">
    {rows.map(({Icon,tone,title,detail,extra,age},i)=><li key={title}>
      <button className="update" aria-label={title+(unread[i]?', mark read':', mark unread')}
        onClick={()=>change(values=>values.map((v,j)=>i===j?!v:v))}>
        <span className={'badge '+tone}><Icon size={18} weight="bold"/></span>
        <span className="details"><span className={!basis&&unread[i]?'unread':''}>{title}</span>
          <span className="sub">{long?extra:detail}</span></span>
        <time className="sub">{age}</time>
      </button>
    </li>)}
  </ul>
}

function Profile({long}:{long:boolean}){
  const [following,follow]=useExampleValue('following')
  return <article className="panel profile">
    <div className="cover"><img src={cover} alt=""/></div>
    <div className="body">
      <div className="row identity">
        <div className="portrait"><img src={author} alt=""/></div>
        <Button size="sm" variant={following?'secondary':'primary'} aria-pressed={following} onClick={()=>follow(!following)}>
          {following?<CheckIcon size={14}/>:<PlusIcon size={14}/>}{following?'Following':'Follow'}
        </Button>
      </div>
      <div className="details"><h3 className="headline">Yi Xiang</h3><span className="sub">@yixiang</span></div>
      <span>{basis?'Bio':long?'Designing digital tools, collecting field recordings and taking photographs from moving trains.':'Designer and field recordist based in Tokyo.'}</span>
      <div className="row audience"><span>{following?'1,285':'1,284'} followers</span><span className="sub">216 following</span></div>
    </div>
  </article>
}

function Settings({long}:{long:boolean}){
  const prefs=[
    ['Email updates','Project activity','Get an email when a teammate updates a shared project.'],
    ['Mentions','Direct replies','Notify me when someone replies to my comments.'],
    ['Weekly digest','Every Monday','Send a weekly summary of activity across all projects.']
  ]
  const [enabled,setEnabled]=useExampleValue('enabled')
  return <fieldset className="panel preferences">
    <legend>Notifications</legend>
    {prefs.map(([name,short,full],i)=><label key={name}>
      <span className="details"><span className="medium">{name}</span><span className="sub">{long?full:short}</span></span>
      <input role="switch" type="checkbox" checked={enabled[i]} onChange={()=>setEnabled(values=>values.map((v,j)=>i===j?!v:v))}/>
    </label>)}
  </fieldset>
}
