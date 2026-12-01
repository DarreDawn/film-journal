import React from 'react'
import {marked, type Token} from 'marked'
// Marked escapes inline text for HTML output. React takes plain text and escapes it itself.
const entities: Record<string,string> = {'&lt;':'<','&gt;':'>','&amp;':'&','&quot;':'"','&#39;':"'"}
function inlineText(text:string) {
  return text.replace(/&(?:lt|gt|amp|quot|#39);/g, entity=>entities[entity])
}
function nodes(tokens:Token[]):React.ReactNode {
  return tokens.map((t,i)=>{
    const children = 'tokens' in t && t.tokens ? nodes(t.tokens) : 'text' in t ? String(t.text) : ''
    switch(t.type) {
      case 'text': return <React.Fragment key={i}>{'tokens' in t && t.tokens ? children : inlineText(t.text)}</React.Fragment>
      case 'escape': return <React.Fragment key={i}>{inlineText(t.text)}</React.Fragment>
      case 'codespan': return <code key={i}>{inlineText(t.text)}</code>
      case 'paragraph': return <p key={i}>{children}</p>
      case 'heading': return React.createElement('h'+Math.max(3,t.depth),{key:i},children)
      case 'strong': return <strong key={i}>{children}</strong>
      case 'em': return <em key={i}>{children}</em>
      case 'del': return <del key={i}>{children}</del>
      case 'blockquote': return <blockquote key={i}>{children}</blockquote>
      case 'br': return <br key={i}/>
      case 'hr': return <hr key={i}/>
      case 'list': return React.createElement(t.ordered?'ol':'ul',{key:i,start:t.ordered?t.start:undefined},t.items.map((item:Token,j:number)=><li key={j}>{nodes('tokens' in item && item.tokens || [])}</li>))
      case 'link': return /^(https?:\/\/|mailto:)/i.test(t.href) ? <a key={i} href={t.href} rel="noreferrer" target="_blank">{children}</a> : <React.Fragment key={i}>{children}</React.Fragment>
      case 'space': return null
      default: return <React.Fragment key={i}>{children}</React.Fragment>
    }
  })
}
export default function Review({text}:{text:string}) {return <div className="prose">{nodes(marked.lexer(text,{gfm:true,breaks:true}))}</div>}
