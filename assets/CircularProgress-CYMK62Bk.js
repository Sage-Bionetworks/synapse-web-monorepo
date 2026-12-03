import{n as e,o as t}from"./rolldown-runtime-BCiCTKAo.js";import{t as n}from"./react-DNOQmUAz.js";import{C as r,S as i,b as a,it as o,nt as s,tt as c,v as l,x as u,y as d}from"./createTheme-5irkBp3H.js";import{t as f}from"./jsx-runtime-BB9-612F.js";import{a as p,c as m,h,i as g,n as _,o as v,r as y,s as b,t as x}from"./capitalize-BoacvcEl.js";import{i as S,o as C,t as w}from"./utils-DMLHGDJe.js";import{n as T,t as E}from"./createSimplePaletteValueFilter-BZ8R_unU.js";function D(e){return a(`MuiCircularProgress`,e)}function O(){return(O=e((()=>{d(),u(),l(`MuiCircularProgress`,[`root`,`determinate`,`indeterminate`,`colorPrimary`,`colorSecondary`,`svg`,`track`,`circle`,`circleDisableShrink`])})))()}var k,A,j,M,N,P,F,I,L,R,z,B,V;function H(){return(H=e((()=>{k=t(n(),1),r(),s(),b(),p(),y(),_(),T(),C(),O(),A=f(),j=44,M=o`
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
`,N=o`
  0% {
    stroke-dasharray: 1px, 200px;
    stroke-dashoffset: 0;
  }

  50% {
    stroke-dasharray: 100px, 200px;
    stroke-dashoffset: -15px;
  }

  100% {
    stroke-dasharray: 1px, 200px;
    stroke-dashoffset: -126px;
  }
`,P=typeof M==`string`?null:c`
        animation: ${M} 1.4s linear infinite;
      `,F=typeof N==`string`?null:c`
        animation: ${N} 1.4s ease-in-out infinite;
      `,I=e=>{let{classes:t,variant:n,color:r,disableShrink:i}=e,a={root:[`root`,n,`color${x(r)}`],svg:[`svg`],track:[`track`],circle:[`circle`,i&&`circleDisableShrink`]};return h(a,D,t)},L=m(`span`,{name:`MuiCircularProgress`,slot:`Root`,overridesResolver:(e,t)=>{let{ownerState:n}=e;return[t.root,t[n.variant],t[`color${x(n.color)}`]]}})(v(({theme:e})=>{let t=w(e,{animation:`none`});return{display:`inline-block`,variants:[{props:{variant:`determinate`},style:{...S(e,`transform`)}},{props:{variant:`indeterminate`},style:P||{animation:`${M} 1.4s linear infinite`}},...t?[{props:{variant:`indeterminate`},style:t}]:[],...Object.entries(e.palette).filter(E()).map(([t])=>({props:{color:t},style:{color:(e.vars||e).palette[t].main}}))]}})),R=m(`svg`,{name:`MuiCircularProgress`,slot:`Svg`})({display:`block`}),z=m(`circle`,{name:`MuiCircularProgress`,slot:`Circle`,overridesResolver:(e,t)=>{let{ownerState:n}=e;return[t.circle,n.disableShrink&&t.circleDisableShrink]}})(v(({theme:e})=>{let t=w(e,{animation:`none`});return{stroke:`currentColor`,variants:[{props:{variant:`determinate`},style:{...S(e,`stroke-dashoffset`)}},{props:{variant:`indeterminate`},style:{strokeDasharray:`80px, 200px`,strokeDashoffset:0}},{props:({ownerState:e})=>e.variant===`indeterminate`&&!e.disableShrink,style:F||{animation:`${N} 1.4s ease-in-out infinite`}},...t?[{props:({ownerState:e})=>e.variant===`indeterminate`&&!e.disableShrink,style:t}]:[]]}})),B=m(`circle`,{name:`MuiCircularProgress`,slot:`Track`})(v(({theme:e})=>({stroke:`currentColor`,opacity:(e.vars||e).palette.action.activatedOpacity}))),V=k.forwardRef(function(e,t){let n=g({props:e,name:`MuiCircularProgress`}),{className:r,color:a=`primary`,disableShrink:o=!1,enableTrackSlot:s=!1,min:c,max:l,size:u=40,style:d,thickness:f=3.6,value:p=n.min??0,variant:m=`indeterminate`,...h}=n,_=c??0,v=l??100,y={...n,color:a,disableShrink:o,size:u,thickness:f,value:p,variant:m,enableTrackSlot:s},b=I(y),x={},S={},C={};if(m===`determinate`){let e=2*Math.PI*((j-f)/2),t=v-_;x.strokeDasharray=e.toFixed(3),x.strokeDashoffset=t>0?`${((v-p)/t*e).toFixed(3)}px`:`${e.toFixed(3)}px`,S.transform=`rotate(-90deg)`,C[`aria-valuenow`]=p,C[`aria-valuemin`]=_,C[`aria-valuemax`]=v}return(0,A.jsx)(L,{className:i(b.root,r),style:{width:u,height:u,...S,...d},ownerState:y,ref:t,role:`progressbar`,...C,...h,children:(0,A.jsxs)(R,{className:b.svg,ownerState:y,viewBox:`${j/2} ${j/2} ${j} ${j}`,children:[s?(0,A.jsx)(B,{className:b.track,ownerState:y,cx:j,cy:j,r:(j-f)/2,fill:`none`,strokeWidth:f,"aria-hidden":`true`}):null,(0,A.jsx)(z,{className:b.circle,style:x,ownerState:y,cx:j,cy:j,r:(j-f)/2,fill:`none`,strokeWidth:f})]})})})})))()}export{H as n,V as t};