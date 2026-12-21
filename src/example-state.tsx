import {createContext,useContext,useState,type ReactNode,type Dispatch,type SetStateAction} from 'react'

// The reference UI, preview and inspector are three views of one example.
// Each gallery row owns its state so changes don't re-render the other rows.
const initial={
  saved:false,added:false,liked:false,following:false,
  unread:[true,true,false,false],enabled:[true,true,false],
  express:false,done:[false,false],open:true,roles:['Owner','Edit','View']
}
type Values=typeof initial
const Session=createContext<[Values,Dispatch<SetStateAction<Values>>]|null>(null)
export function ExampleSession({children}:{children:ReactNode}){
  const state=useState(initial)
  return <Session.Provider value={state}>{children}</Session.Provider>
}
export function useExampleValue<K extends keyof Values>(key:K){
  const [state,update]=useContext(Session)!
  const set=(next:SetStateAction<Values[K]>)=>update(previous=>({
    ...previous,[key]:typeof next==='function'?next(previous[key]):next
  }))
  return [state[key],set] as const
}

// The sampler renders the same layout with a data-independent loading budget.
// These are design slots, never counts, ordering or flags obtained from a response.
const params=new URLSearchParams(location.search)
export const basis=params.get('structure')==='base'
export const alternate=params.get('fixture')==='alternate'
export const slots=(count:number)=>Array.from({length:count},(_,i)=>String(i+1))
