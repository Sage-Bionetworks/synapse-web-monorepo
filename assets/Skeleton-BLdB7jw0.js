import{n as e,o as t}from"./rolldown-runtime-BCiCTKAo.js";import{t as n}from"./react-DNOQmUAz.js";import{C as r,S as i,b as a,it as o,nt as s,tt as c,v as l,x as u,y as d}from"./createTheme-5irkBp3H.js";import{t as f}from"./jsx-runtime-BB9-612F.js";import{a as p,c as m,h,i as g,o as _,r as v,s as y}from"./capitalize-BoacvcEl.js";import{o as b,t as x}from"./utils-DMLHGDJe.js";function S(e){return String(e).match(/[\d.\-+]*\s*(.*)/)[1]||``}function C(e){return parseFloat(e)}function w(e){return a(`MuiSkeleton`,e)}function T(){return(T=e((()=>{d(),u(),l(`MuiSkeleton`,[`root`,`text`,`rectangular`,`rounded`,`circular`,`pulse`,`wave`,`withChildren`,`fitContent`,`heightAuto`])})))()}var E,D,O,k,A,j,M,N,P;function F(){return(F=e((()=>{E=t(n(),1),r(),s(),y(),p(),v(),b(),T(),D=f(),O=e=>{let{classes:t,variant:n,animation:r,hasChildren:i,width:a,height:o}=e;return h({root:[`root`,n,r,i&&`withChildren`,i&&!a&&`fitContent`,i&&!o&&`heightAuto`]},w,t)},k=o`
  0% {
    opacity: 1;
  }

  50% {
    opacity: 0.4;
  }

  100% {
    opacity: 1;
  }
`,A=o`
  0% {
    transform: translateX(-100%);
  }

  50% {
    /* +0.5s of delay between each loop */
    transform: translateX(100%);
  }

  100% {
    transform: translateX(100%);
  }
`,j=typeof k==`string`?null:c`
        animation: ${k} 2s ease-in-out 0.5s infinite;
      `,M=typeof A==`string`?null:c`
        &::after {
          animation: ${A} 2s linear 0.5s infinite;
        }
      `,N=m(`span`,{name:`MuiSkeleton`,slot:`Root`,overridesResolver:(e,t)=>{let{ownerState:n}=e;return[t.root,t[n.variant],n.animation!==!1&&t[n.animation],n.hasChildren&&t.withChildren,n.hasChildren&&!n.width&&t.fitContent,n.hasChildren&&!n.height&&t.heightAuto]}})(_(({theme:e})=>{let t=S(e.shape.borderRadius)||`px`,n=C(e.shape.borderRadius),r=x(e,{animation:`none`}),i=x(e,{"&::after":{animation:`none`,display:`none`}});return{display:`block`,backgroundColor:e.vars?e.vars.palette.Skeleton.bg:e.alpha(e.palette.text.primary,e.palette.mode===`light`?.11:.13),height:`1.2em`,variants:[{props:{variant:`text`},style:{marginTop:0,marginBottom:0,height:`auto`,transformOrigin:`0 55%`,transform:`scale(1, 0.60)`,borderRadius:`${n}${t}/${Math.round(n/.6*10)/10}${t}`,"&:empty:before":{content:`"\\00a0"`}}},{props:{variant:`circular`},style:{borderRadius:`50%`}},{props:{variant:`rounded`},style:{borderRadius:(e.vars||e).shape.borderRadius}},{props:({ownerState:e})=>e.hasChildren,style:{"& > *":{visibility:`hidden`}}},{props:({ownerState:e})=>e.hasChildren&&!e.width,style:{maxWidth:`fit-content`}},{props:({ownerState:e})=>e.hasChildren&&!e.height,style:{height:`auto`}},{props:{animation:`pulse`},style:j||{animation:`${k} 2s ease-in-out 0.5s infinite`}},...r?[{props:{animation:`pulse`},style:r}]:[],{props:{animation:`wave`},style:{position:`relative`,overflow:`hidden`,WebkitMaskImage:`-webkit-radial-gradient(white, black)`,"&::after":{background:`linear-gradient(
                90deg,
                transparent,
                ${(e.vars||e).palette.action.hover},
                transparent
              )`,content:`""`,position:`absolute`,transform:`translateX(-100%)`,bottom:0,left:0,right:0,top:0}}},{props:{animation:`wave`},style:M||{"&::after":{animation:`${A} 2s linear 0.5s infinite`}}},...i?[{props:{animation:`wave`},style:i}]:[]]}})),P=E.forwardRef(function(e,t){let n=g({props:e,name:`MuiSkeleton`}),{animation:r=`pulse`,className:a,component:o=`span`,height:s,style:c,variant:l=`text`,width:u,...d}=n,f={...n,animation:r,component:o,variant:l,hasChildren:!!d.children},p=O(f);return(0,D.jsx)(N,{as:o,ref:t,className:i(p.root,a),ownerState:f,...d,style:{width:u,height:s,...c}})})})))()}export{F as n,P as t};