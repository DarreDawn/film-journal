import React from 'react'
import ReactDOM from 'react-dom'
import App from './App'
import {readArchive,updateArchive} from './local'
ReactDOM.render(<App store={{scope:'fj-demo',read:readArchive,save:(_,edit)=>updateArchive(edit)}}/>,document.getElementById('root'))
