import{n as e,o as t}from"./rolldown-runtime-BCiCTKAo.js";import{t as n}from"./react-DNOQmUAz.js";import{t as r}from"./jsx-runtime-BB9-612F.js";import{n as i,t as a}from"./useMediaQuery-CnVOd_Uo.js";import{i as o,r as s}from"./Transition-D0qjIbiK.js";import{t as c}from"./react-dom-whoLfazk.js";import{n as l,t as u}from"./FullWidthAlert-CNeHpX6r.js";import{n as d,t as ee}from"./toString-Dly9LWZo.js";function te(e){var t=++ne;return d(e)+t}var ne;function f(){return(f=e((()=>{ee(),ne=0})))()}function p(e){let t=this||{},n=e.call?e(t.p):e;return le(n.unshift?n.raw?ue(n,[].slice.call(arguments,1),t.p):n.reduce((e,n)=>Object.assign(e,n&&n.call?n(t.p):n),{}):n,ae(t.target),t.g,t.o,t.k)}function re(e,t,n,r){h.p=t,de=e,fe=n,pe=r}function m(e,t){let n=this||{};return function(){let r=arguments;function i(a,o){let s=Object.assign({},a),c=s.className||i.className;n.p=Object.assign({theme:fe&&fe()},s),n.o=/go\d/.test(c),s.className=p.apply(n,r)+(c?` `+c:``),t&&(s.ref=o);let l=e;return e[0]&&(l=s.as||e,delete s.as),pe&&l[0]&&pe(s),de(l,s)}return t?t(i):i}}var ie,ae,oe,se,ce,h,g,_,le,ue,de,fe,pe,v;function me(){return(me=e((()=>{ie={data:``},ae=e=>{if(typeof window==`object`){let t=(e?e.querySelector(`#_goober`):window._goober)||Object.assign(document.createElement(`style`),{innerHTML:` `,id:`_goober`});return t.nonce=window.__nonce__,t.parentNode||(e||document.head).appendChild(t),t.firstChild}return e||ie},oe=/(?:([\u0080-\uFFFF\w-%@]+) *:? *([^{;]+?);|([^;}{]*?) *{)|(}\s*)/g,se=/\/\*[^]*?\*\/|  +/g,ce=/\n+/g,h=(e,t)=>{let n=``,r=``,i=``;for(let a in e){let o=e[a];a[0]==`@`?a[1]==`i`?n=a+` `+o+`;`:r+=a[1]==`f`?h(o,a):a+`{`+h(o,a[1]==`k`?``:t)+`}`:typeof o==`object`?r+=h(o,t?t.replace(/([^,])+/g,e=>a.replace(/([^,]*:\S+\([^)]*\))|([^,])+/g,t=>/&/.test(t)?t.replace(/&/g,e):e?e+` `+t:t)):a):o!=null&&(a=a[1]==`-`?a:a.replace(/[A-Z]/g,`-$&`).toLowerCase(),i+=h.p?h.p(a,o):a+`:`+o+`;`)}return n+(t&&i?t+`{`+i+`}`:i)+r},g={},_=e=>{if(typeof e==`object`){let t=``;for(let n in e)t+=n+_(e[n]);return t}return e},le=(e,t,n,r,i)=>{let a=_(e),o=g[a]||(g[a]=(e=>{let t=0,n=11;for(;t<e.length;)n=101*n+e.charCodeAt(t++)>>>0;return`go`+n})(a));if(!g[o]){let t=a===e?(e=>{let t,n,r=[{}];for(;t=oe.exec(e.replace(se,``));)t[4]?r.shift():t[3]?(n=t[3].replace(ce,` `).trim(),r.unshift(r[0][n]=r[0][n]||{})):r[0][t[1]]=t[2].replace(ce,` `).trim();return r[0]})(e):e;g[o]=h(i?{[`@keyframes `+o]:t}:t,n?``:`.`+o)}let s=n&&g.g;return n&&(g.g=g[o]),((e,t,n,r)=>{r?t.data=t.data.replace(r,e):t.data.indexOf(e)===-1&&(t.data=n?e+t.data:t.data+e)})(g[o],t,r,s),o},ue=(e,t,n)=>e.reduce((e,r,i)=>{let a=t[i];if(a&&a.call){let e=a(n),t=e&&e.props&&e.props.className||/^go/.test(e)&&e;a=t?`.`+t:e&&typeof e==`object`?e.props?``:h(e,``):!1===e?``:e}return e+r+(a??``)},``),p.bind({g:1}),v=p.bind({k:1})})))()}var y,b,x,S,he,C,ge,_e,ve,w,ye,T,be,E,xe,Se,Ce,D,we,Te,Ee,O,k,De,Oe,ke,Ae,je,Me,Ne,Pe,Fe,Ie,Le,Re,ze,Be,Ve,He,Ue,We,Ge,Ke,qe,Je,Ye,Xe,Ze,Qe,$e,A,et;function tt(){return(tt=e((()=>{y=n(),b=t(n(),1),me(),x=t(n(),1),S=t(n(),1),he=e=>typeof e==`function`,C=(e,t)=>he(e)?e(t):e,ge=(()=>{let e=0;return()=>(++e).toString()})(),_e=(()=>{let e;return()=>{if(e===void 0&&typeof window<`u`){let t=matchMedia(`(prefers-reduced-motion: reduce)`);e=!t||t.matches}return e}})(),ve=20,w=`default`,ye=(e,t)=>{let{toastLimit:n}=e.settings;switch(t.type){case 0:return{...e,toasts:[t.toast,...e.toasts].slice(0,n)};case 1:return{...e,toasts:e.toasts.map(e=>e.id===t.toast.id?{...e,...t.toast}:e)};case 2:let{toast:r}=t;return ye(e,{type:+!!e.toasts.find(e=>e.id===r.id),toast:r});case 3:let{toastId:i}=t;return{...e,toasts:e.toasts.map(e=>e.id===i||i===void 0?{...e,dismissed:!0,visible:!1}:e)};case 4:return t.toastId===void 0?{...e,toasts:[]}:{...e,toasts:e.toasts.filter(e=>e.id!==t.toastId)};case 5:return{...e,pausedAt:t.time};case 6:let a=t.time-(e.pausedAt||0);return{...e,pausedAt:void 0,toasts:e.toasts.map(e=>({...e,pauseDuration:e.pauseDuration+a}))}}},T=[],be={toasts:[],pausedAt:void 0,settings:{toastLimit:ve}},E={},xe=(e,t=w)=>{E[t]=ye(E[t]||be,e),T.forEach(([e,n])=>{e===t&&n(E[t])})},Se=e=>Object.keys(E).forEach(t=>xe(e,t)),Ce=e=>Object.keys(E).find(t=>E[t].toasts.some(t=>t.id===e)),D=(e=w)=>t=>{xe(t,e)},we={blank:4e3,error:4e3,success:2e3,loading:1/0,custom:4e3},Te=(e={},t=w)=>{let[n,r]=(0,y.useState)(E[t]||be),i=(0,y.useRef)(E[t]);(0,y.useEffect)(()=>(i.current!==E[t]&&r(E[t]),T.push([t,r]),()=>{let e=T.findIndex(([e])=>e===t);e>-1&&T.splice(e,1)}),[t]);let a=n.toasts.map(t=>({...e,...e[t.type],...t,removeDelay:t.removeDelay||e[t.type]?.removeDelay||e?.removeDelay,duration:t.duration||e[t.type]?.duration||e?.duration||we[t.type],style:{...e.style,...e[t.type]?.style,...t.style}}));return{...n,toasts:a}},Ee=(e,t=`blank`,n)=>({createdAt:Date.now(),visible:!0,dismissed:!1,type:t,ariaProps:{role:`status`,"aria-live":`polite`},message:e,pauseDuration:0,...n,id:n?.id||ge()}),O=e=>(t,n)=>{let r=Ee(t,e,n);return D(r.toasterId||Ce(r.id))({type:2,toast:r}),r.id},k=(e,t)=>O(`blank`)(e,t),k.error=O(`error`),k.success=O(`success`),k.loading=O(`loading`),k.custom=O(`custom`),k.dismiss=(e,t)=>{let n={type:3,toastId:e};t?D(t)(n):Se(n)},k.dismissAll=e=>k.dismiss(void 0,e),k.remove=(e,t)=>{let n={type:4,toastId:e};t?D(t)(n):Se(n)},k.removeAll=e=>k.remove(void 0,e),k.promise=(e,t,n)=>{let r=k.loading(t.loading,{...n,...n?.loading});return typeof e==`function`&&(e=e()),e.then(e=>{let i=t.success?C(t.success,e):void 0;return i?k.success(i,{id:r,...n,...n?.success}):k.dismiss(r),e}).catch(e=>{let i=t.error?C(t.error,e):void 0;i?k.error(i,{id:r,...n,...n?.error}):k.dismiss(r)}),e},De=1e3,Oe=(e,t=`default`)=>{let{toasts:n,pausedAt:r}=Te(e,t),i=(0,y.useRef)(new Map).current,a=(0,y.useCallback)((e,t=De)=>{if(i.has(e))return;let n=setTimeout(()=>{i.delete(e),o({type:4,toastId:e})},t);i.set(e,n)},[]);(0,y.useEffect)(()=>{if(r)return;let e=Date.now(),i=n.map(n=>{if(n.duration===1/0)return;let r=(n.duration||0)+n.pauseDuration-(e-n.createdAt);if(r<0)n.visible&&k.dismiss(n.id);else return setTimeout(()=>k.dismiss(n.id,t),r)});return()=>{i.forEach(e=>e&&clearTimeout(e))}},[n,r,t]);let o=(0,y.useCallback)(D(t),[t]),s=(0,y.useCallback)(()=>{o({type:5,time:Date.now()})},[o]),c=(0,y.useCallback)((e,t)=>{o({type:1,toast:{id:e,height:t}})},[o]),l=(0,y.useCallback)(()=>{r&&o({type:6,time:Date.now()})},[r,o]),u=(0,y.useCallback)((e,t)=>{let{reverseOrder:r=!1,gutter:i=8,defaultPosition:a}=t||{},o=n.filter(t=>(t.position||a)===(e.position||a)&&t.height),s=o.findIndex(t=>t.id===e.id),c=o.filter((e,t)=>t<s&&e.visible).length;return o.filter(e=>e.visible).slice(...r?[c+1]:[0,c]).reduce((e,t)=>e+(t.height||0)+i,0)},[n]);return(0,y.useEffect)(()=>{n.forEach(e=>{if(e.dismissed)a(e.id,e.removeDelay);else{let t=i.get(e.id);t&&(clearTimeout(t),i.delete(e.id))}})},[n,a]),{toasts:n,handlers:{updateHeight:c,startPause:s,endPause:l,calculateOffset:u}}},ke=v`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
 transform: scale(1) rotate(45deg);
  opacity: 1;
}`,Ae=v`
from {
  transform: scale(0);
  opacity: 0;
}
to {
  transform: scale(1);
  opacity: 1;
}`,je=v`
from {
  transform: scale(0) rotate(90deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(90deg);
	opacity: 1;
}`,Me=m(`div`)`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||`#ff4b4b`};
  position: relative;
  transform: rotate(45deg);

  animation: ${ke} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;

  &:after,
  &:before {
    content: '';
    animation: ${Ae} 0.15s ease-out forwards;
    animation-delay: 150ms;
    position: absolute;
    border-radius: 3px;
    opacity: 0;
    background: ${e=>e.secondary||`#fff`};
    bottom: 9px;
    left: 4px;
    height: 2px;
    width: 12px;
  }

  &:before {
    animation: ${je} 0.15s ease-out forwards;
    animation-delay: 180ms;
    transform: rotate(90deg);
  }
`,Ne=v`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`,Pe=m(`div`)`
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 2px solid;
  border-radius: 100%;
  border-color: ${e=>e.secondary||`#e0e0e0`};
  border-right-color: ${e=>e.primary||`#616161`};
  animation: ${Ne} 1s linear infinite;
`,Fe=v`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(45deg);
	opacity: 1;
}`,Ie=v`
0% {
	height: 0;
	width: 0;
	opacity: 0;
}
40% {
  height: 0;
	width: 6px;
	opacity: 1;
}
100% {
  opacity: 1;
  height: 10px;
}`,Le=m(`div`)`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||`#61d345`};
  position: relative;
  transform: rotate(45deg);

  animation: ${Fe} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;
  &:after {
    content: '';
    box-sizing: border-box;
    animation: ${Ie} 0.2s ease-out forwards;
    opacity: 0;
    animation-delay: 200ms;
    position: absolute;
    border-right: 2px solid;
    border-bottom: 2px solid;
    border-color: ${e=>e.secondary||`#fff`};
    bottom: 6px;
    left: 6px;
    height: 10px;
    width: 6px;
  }
`,Re=m(`div`)`
  position: absolute;
`,ze=m(`div`)`
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 20px;
  min-height: 20px;
`,Be=v`
from {
  transform: scale(0.6);
  opacity: 0.4;
}
to {
  transform: scale(1);
  opacity: 1;
}`,Ve=m(`div`)`
  position: relative;
  transform: scale(0.6);
  opacity: 0.4;
  min-width: 20px;
  animation: ${Be} 0.3s 0.12s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
`,He=({toast:e})=>{let{icon:t,type:n,iconTheme:r}=e;return t===void 0?n===`blank`?null:x.createElement(ze,null,x.createElement(Pe,{...r}),n!==`loading`&&x.createElement(Re,null,n===`error`?x.createElement(Me,{...r}):x.createElement(Le,{...r}))):typeof t==`string`?x.createElement(Ve,null,t):t},Ue=e=>`
0% {transform: translate3d(0,${e*-200}%,0) scale(.6); opacity:.5;}
100% {transform: translate3d(0,0,0) scale(1); opacity:1;}
`,We=e=>`
0% {transform: translate3d(0,0,-1px) scale(1); opacity:1;}
100% {transform: translate3d(0,${e*-150}%,-1px) scale(.6); opacity:0;}
`,Ge=`0%{opacity:0;} 100%{opacity:1;}`,Ke=`0%{opacity:1;} 100%{opacity:0;}`,qe=m(`div`)`
  display: flex;
  align-items: center;
  background: #fff;
  color: #363636;
  line-height: 1.3;
  will-change: transform;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.1), 0 3px 3px rgba(0, 0, 0, 0.05);
  max-width: 350px;
  pointer-events: auto;
  padding: 8px 10px;
  border-radius: 8px;
`,Je=m(`div`)`
  display: flex;
  justify-content: center;
  margin: 4px 10px;
  color: inherit;
  flex: 1 1 auto;
  white-space: pre-line;
`,Ye=(e,t)=>{let n=e.includes(`top`)?1:-1,[r,i]=_e()?[Ge,Ke]:[Ue(n),We(n)];return{animation:t?`${v(r)} 0.35s cubic-bezier(.21,1.02,.73,1) forwards`:`${v(i)} 0.4s forwards cubic-bezier(.06,.71,.55,1)`}},Xe=b.memo(({toast:e,position:t,style:n,children:r})=>{let i=e.height?Ye(e.position||t||`top-center`,e.visible):{opacity:0},a=b.createElement(He,{toast:e}),o=b.createElement(Je,{...e.ariaProps},C(e.message,e));return b.createElement(qe,{className:e.className,style:{...i,...n,...e.style}},typeof r==`function`?r({icon:a,message:o}):b.createElement(b.Fragment,null,a,o))}),re(S.createElement),Ze=({id:e,className:t,style:n,onHeightUpdate:r,children:i})=>{let a=S.useCallback(t=>{if(t){let n=()=>{let n=t.getBoundingClientRect().height;r(e,n)};n(),new MutationObserver(n).observe(t,{subtree:!0,childList:!0,characterData:!0})}},[e,r]);return S.createElement(`div`,{ref:a,className:t,style:n},i)},Qe=(e,t)=>{let n=e.includes(`top`),r=n?{top:0}:{bottom:0},i=e.includes(`center`)?{justifyContent:`center`}:e.includes(`right`)?{justifyContent:`flex-end`}:{};return{left:0,right:0,display:`flex`,position:`absolute`,transition:_e()?void 0:`all 230ms cubic-bezier(.21,1.02,.73,1)`,transform:`translateY(${t*(n?1:-1)}px)`,...r,...i}},$e=p`
  z-index: 9999;
  > * {
    pointer-events: auto;
  }
`,A=16,et=({reverseOrder:e,position:t=`top-center`,toastOptions:n,gutter:r,children:i,toasterId:a,containerStyle:o,containerClassName:s})=>{let{toasts:c,handlers:l}=Oe(n,a);return S.createElement(`div`,{"data-rht-toaster":a||``,style:{position:`fixed`,zIndex:9999,top:A,left:A,right:A,bottom:A,pointerEvents:`none`,...o},className:s,onMouseEnter:l.startPause,onMouseLeave:l.endPause},c.map(n=>{let a=n.position||t,o=Qe(a,l.calculateOffset(n,{reverseOrder:e,gutter:r,defaultPosition:t}));return S.createElement(Ze,{id:n.id,key:n.id,onHeightUpdate:l.updateHeight,className:n.visible?$e:``,style:o},n.type===`custom`?C(n.message,n):i?i(n):S.createElement(Xe,{toast:n,position:a}))}))}})))()}function j(){return j=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},j.apply(null,arguments)}function nt(){return(nt=e((()=>{})))()}function M(e,t){if(e==null)return{};var n={};for(var r in e)if({}.hasOwnProperty.call(e,r)){if(t.indexOf(r)!==-1)continue;n[r]=e[r]}return n}function rt(){return(rt=e((()=>{})))()}function N(e,t){return N=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(e,t){return e.__proto__=t,e},N(e,t)}function it(){return(it=e((()=>{})))()}function P(e,t){e.prototype=Object.create(t.prototype),e.prototype.constructor=e,N(e,t)}function F(){return(F=e((()=>{})))()}function at(e,t){return e.classList?!!t&&e.classList.contains(t):(` `+(e.className.baseVal||e.className)+` `).indexOf(` `+t+` `)!==-1}function ot(e,t){e.classList?e.classList.add(t):at(e,t)||(typeof e.className==`string`?e.className=e.className+` `+t:e.setAttribute(`class`,(e.className&&e.className.baseVal||``)+` `+t))}function st(){return(st=e((()=>{})))()}function ct(e,t){return e.replace(RegExp(`(^|\\s)`+t+`(?:\\s|$)`,`g`),`$1`).replace(/\s+/g,` `).replace(/^\s*|\s*$/g,``)}function lt(e,t){e.classList?e.classList.remove(t):typeof e.className==`string`?e.className=ct(e.className,t):e.setAttribute(`class`,ct(e.className&&e.className.baseVal||``,t))}function ut(){return(ut=e((()=>{})))()}var dt;function ft(){return(ft=e((()=>{dt={disabled:!1}})))()}var pt;function mt(){return(mt=e((()=>{pt=function(e){return e.scrollTop}})))()}function I(){}var L,R,z,B,V,H,U,W;function ht(){return(ht=e((()=>{F(),L=t(n()),R=t(c()),ft(),o(),mt(),z=`unmounted`,B=`exited`,V=`entering`,H=`entered`,U=`exiting`,W=function(e){P(t,e);function t(t,n){var r=e.call(this,t,n)||this,i=n,a=i&&!i.isMounting?t.enter:t.appear,o;return r.appearStatus=null,t.in?a?(o=B,r.appearStatus=V):o=H:o=t.unmountOnExit||t.mountOnEnter?z:B,r.state={status:o},r.nextCallback=null,r}t.getDerivedStateFromProps=function(e,t){return e.in&&t.status===`unmounted`?{status:B}:null};var n=t.prototype;return n.componentDidMount=function(){this.updateStatus(!0,this.appearStatus)},n.componentDidUpdate=function(e){var t=null;if(e!==this.props){var n=this.state.status;this.props.in?n!==`entering`&&n!==`entered`&&(t=V):(n===`entering`||n===`entered`)&&(t=U)}this.updateStatus(!1,t)},n.componentWillUnmount=function(){this.cancelNextCallback()},n.getTimeouts=function(){var e=this.props.timeout,t=n=r=e,n,r;return e!=null&&typeof e!=`number`&&(t=e.exit,n=e.enter,r=e.appear===void 0?n:e.appear),{exit:t,enter:n,appear:r}},n.updateStatus=function(e,t){if(e===void 0&&(e=!1),t!==null){if(this.cancelNextCallback(),t===`entering`){if(this.props.unmountOnExit||this.props.mountOnEnter){var n=this.props.nodeRef?this.props.nodeRef.current:R.default.findDOMNode(this);n&&pt(n)}this.performEnter(e)}else this.performExit()}else this.props.unmountOnExit&&this.state.status===`exited`&&this.setState({status:z})},n.performEnter=function(e){var t=this,n=this.props.enter,r=this.context?this.context.isMounting:e,i=this.props.nodeRef?[r]:[R.default.findDOMNode(this),r],a=i[0],o=i[1],s=this.getTimeouts(),c=r?s.appear:s.enter;!e&&!n||dt.disabled?this.safeSetState({status:H},function(){t.props.onEntered(a)}):(this.props.onEnter(a,o),this.safeSetState({status:V},function(){t.props.onEntering(a,o),t.onTransitionEnd(c,function(){t.safeSetState({status:H},function(){t.props.onEntered(a,o)})})}))},n.performExit=function(){var e=this,t=this.props.exit,n=this.getTimeouts(),r=this.props.nodeRef?void 0:R.default.findDOMNode(this);!t||dt.disabled?this.safeSetState({status:B},function(){e.props.onExited(r)}):(this.props.onExit(r),this.safeSetState({status:U},function(){e.props.onExiting(r),e.onTransitionEnd(n.exit,function(){e.safeSetState({status:B},function(){e.props.onExited(r)})})}))},n.cancelNextCallback=function(){this.nextCallback!==null&&(this.nextCallback.cancel(),this.nextCallback=null)},n.safeSetState=function(e,t){t=this.setNextCallback(t),this.setState(e,t)},n.setNextCallback=function(e){var t=this,n=!0;return this.nextCallback=function(r){n&&(n=!1,t.nextCallback=null,e(r))},this.nextCallback.cancel=function(){n=!1},this.nextCallback},n.onTransitionEnd=function(e,t){this.setNextCallback(t);var n=this.props.nodeRef?this.props.nodeRef.current:R.default.findDOMNode(this),r=e==null&&!this.props.addEndListener;if(!n||r)setTimeout(this.nextCallback,0);else{if(this.props.addEndListener){var i=this.props.nodeRef?[this.nextCallback]:[n,this.nextCallback],a=i[0],o=i[1];this.props.addEndListener(a,o)}e!=null&&setTimeout(this.nextCallback,e)}},n.render=function(){var e=this.state.status;if(e===`unmounted`)return null;var t=this.props,n=t.children;t.in,t.mountOnEnter,t.unmountOnExit,t.appear,t.enter,t.exit,t.timeout,t.addEndListener,t.onEnter,t.onEntering,t.onEntered,t.onExit,t.onExiting,t.onExited,t.nodeRef;var r=M(t,[`children`,`in`,`mountOnEnter`,`unmountOnExit`,`appear`,`enter`,`exit`,`timeout`,`addEndListener`,`onEnter`,`onEntering`,`onEntered`,`onExit`,`onExiting`,`onExited`,`nodeRef`]);return L.createElement(s.Provider,{value:null},typeof n==`function`?n(e,r):L.cloneElement(L.Children.only(n),r))},t}(L.Component),W.contextType=s,W.propTypes={},W.defaultProps={in:!1,mountOnEnter:!1,unmountOnExit:!1,appear:!1,enter:!0,exit:!0,onEnter:I,onEntering:I,onEntered:I,onExit:I,onExiting:I,onExited:I},W.UNMOUNTED=z,W.EXITED=B,W.ENTERING=V,W.ENTERED=H,W.EXITING=U})))()}var gt,_t,G,K;function vt(){return(vt=e((()=>{F(),st(),ut(),gt=t(n()),ht(),mt(),_t=function(e,t){return e&&t&&t.split(` `).forEach(function(t){return ot(e,t)})},G=function(e,t){return e&&t&&t.split(` `).forEach(function(t){return lt(e,t)})},K=function(e){P(t,e);function t(){var t,n=[...arguments];return t=e.call.apply(e,[this].concat(n))||this,t.appliedClasses={appear:{},enter:{},exit:{}},t.onEnter=function(e,n){var r=t.resolveArguments(e,n),i=r[0],a=r[1];t.removeClasses(i,`exit`),t.addClass(i,a?`appear`:`enter`,`base`),t.props.onEnter&&t.props.onEnter(e,n)},t.onEntering=function(e,n){var r=t.resolveArguments(e,n),i=r[0],a=r[1]?`appear`:`enter`;t.addClass(i,a,`active`),t.props.onEntering&&t.props.onEntering(e,n)},t.onEntered=function(e,n){var r=t.resolveArguments(e,n),i=r[0],a=r[1]?`appear`:`enter`;t.removeClasses(i,a),t.addClass(i,a,`done`),t.props.onEntered&&t.props.onEntered(e,n)},t.onExit=function(e){var n=t.resolveArguments(e)[0];t.removeClasses(n,`appear`),t.removeClasses(n,`enter`),t.addClass(n,`exit`,`base`),t.props.onExit&&t.props.onExit(e)},t.onExiting=function(e){var n=t.resolveArguments(e)[0];t.addClass(n,`exit`,`active`),t.props.onExiting&&t.props.onExiting(e)},t.onExited=function(e){var n=t.resolveArguments(e)[0];t.removeClasses(n,`exit`),t.addClass(n,`exit`,`done`),t.props.onExited&&t.props.onExited(e)},t.resolveArguments=function(e,n){return t.props.nodeRef?[t.props.nodeRef.current,e]:[e,n]},t.getClassNames=function(e){var n=t.props.classNames,r=typeof n==`string`,i=r&&n?n+`-`:``,a=r?``+i+e:n[e];return{baseClassName:a,activeClassName:r?a+`-active`:n[e+`Active`],doneClassName:r?a+`-done`:n[e+`Done`]}},t}var n=t.prototype;return n.addClass=function(e,t,n){var r=this.getClassNames(t)[n+`ClassName`],i=this.getClassNames(`enter`).doneClassName;t===`appear`&&n===`done`&&i&&(r+=` `+i),n===`active`&&e&&pt(e),r&&(this.appliedClasses[t][n]=r,_t(e,r))},n.removeClasses=function(e,t){var n=this.appliedClasses[t],r=n.base,i=n.active,a=n.done;this.appliedClasses[t]={},r&&G(e,r),i&&G(e,i),a&&G(e,a)},n.render=function(){var e=this.props;e.classNames;var t=M(e,[`classNames`]);return gt.createElement(W,j({},t,{onEnter:this.onEnter,onEntered:this.onEntered,onEntering:this.onEntering,onExit:this.onExit,onExiting:this.onExiting,onExited:this.onExited}))},t}(gt.Component),K.defaultProps={classNames:``},K.propTypes={}})))()}function yt(e){if(e===void 0)throw ReferenceError(`this hasn't been initialised - super() hasn't been called`);return e}function bt(){return(bt=e((()=>{})))()}function xt(e,t){var n=function(e){return t&&(0,J.isValidElement)(e)?t(e):e},r=Object.create(null);return e&&J.Children.map(e,function(e){return e}).forEach(function(e){r[e.key]=n(e)}),r}function St(e,t){e||={},t||={};function n(n){return n in t?t[n]:e[n]}var r=Object.create(null),i=[];for(var a in e)a in t?i.length&&(r[a]=i,i=[]):i.push(a);var o,s={};for(var c in t){if(r[c])for(o=0;o<r[c].length;o++){var l=r[c][o];s[r[c][o]]=n(l)}s[c]=n(c)}for(o=0;o<i.length;o++)s[i[o]]=n(i[o]);return s}function q(e,t,n){return n[t]==null?e.props[t]:n[t]}function Ct(e,t){return xt(e.children,function(n){return(0,J.cloneElement)(n,{onExited:t.bind(null,n),in:!0,appear:q(n,`appear`,e),enter:q(n,`enter`,e),exit:q(n,`exit`,e)})})}function wt(e,t,n){var r=xt(e.children),i=St(t,r);return Object.keys(i).forEach(function(a){var o=i[a];if((0,J.isValidElement)(o)){var s=a in t,c=a in r,l=t[a],u=(0,J.isValidElement)(l)&&!l.props.in;c&&(!s||u)?i[a]=(0,J.cloneElement)(o,{onExited:n.bind(null,o),in:!0,exit:q(o,`exit`,e),enter:q(o,`enter`,e)}):!c&&s&&!u?i[a]=(0,J.cloneElement)(o,{in:!1}):c&&s&&(0,J.isValidElement)(l)&&(i[a]=(0,J.cloneElement)(o,{onExited:n.bind(null,o),in:l.props.in,exit:q(o,`exit`,e),enter:q(o,`enter`,e)}))}}),i}var J;function Tt(){return(Tt=e((()=>{J=n()})))()}var Y,Et,Dt,X;function Z(){return(Z=e((()=>{F(),Y=t(n()),o(),Tt(),Et=Object.values||function(e){return Object.keys(e).map(function(t){return e[t]})},Dt={component:`div`,childFactory:function(e){return e}},X=function(e){P(t,e);function t(t,n){var r=e.call(this,t,n)||this;return r.state={contextValue:{isMounting:!0},handleExited:r.handleExited.bind(yt(r)),firstRender:!0},r}var n=t.prototype;return n.componentDidMount=function(){this.mounted=!0,this.setState({contextValue:{isMounting:!1}})},n.componentWillUnmount=function(){this.mounted=!1},t.getDerivedStateFromProps=function(e,t){var n=t.children,r=t.handleExited;return{children:t.firstRender?Ct(e,r):wt(e,n,r),firstRender:!1}},n.handleExited=function(e,t){var n=xt(this.props.children);e.key in n||(e.props.onExited&&e.props.onExited(t),this.mounted&&this.setState(function(t){var n=j({},t.children);return delete n[e.key],{children:n}}))},n.render=function(){var e=this.props,t=e.component,n=e.childFactory,r=M(e,[`component`,`childFactory`]),i=this.state.contextValue,a=Et(this.state.children).map(n);return delete r.appear,delete r.enter,delete r.exit,t===null?Y.createElement(s.Provider,{value:i},a):Y.createElement(s.Provider,{value:i},Y.createElement(t,r,a))},t}(Y.Component),X.propTypes={},X.defaultProps=Dt})))()}function Ot({text:e,show:t,autohide:n}){let r=(0,At.useRef)(null);return(0,Q.jsx)(X,{children:t&&(0,Q.jsx)(K,{nodeRef:r,classNames:`SRC-card`,timeout:n?{enter:500,exit:300}:{},children:(0,Q.jsx)(`div`,{className:`SRC-modal`,ref:r,children:e})})})}function kt(){let e=i(e=>e.breakpoints.down(`sm`));return(0,Q.jsx)(et,{containerClassName:`${jt} ${e?Mt:Nt}`,position:e?`top-center`:`bottom-center`,children:t=>(0,Q.jsx)(Xe,{toast:t,style:{...t.style,animation:t.visible?`${e?`fadeInDown`:`fadeInUp`} 0.5s ease`:`${e?`fadeOutUp`:`fadeOutDown`} 1s ease`}})})}var At,Q,jt,Mt,Nt,$;function Pt(){return(Pt=e((()=>{f(),At=t(n(),1),a(),tt(),vt(),Z(),l(),Q=r(),jt=`SynapseToastContainer`,Mt=`SynapseToastContainerTop`,Nt=`SynapseToastContainerBottom`,$=(e,t,n={})=>{let r=te(`synToast-`),i=()=>{k.dismiss(r)},{title:a=void 0,primaryButtonConfig:o=void 0,secondaryButtonConfig:s=void 0,dismissOnPrimaryButtonClick:c=!1,dismissOnSecondaryButtonClick:l=!1}=n??{};if(o&&`onClick`in o&&c){let e=o.onClick;o.onClick=t=>{e(t),i()}}if(s&&`onClick`in s&&l){let e=s.onClick;s.onClick=t=>{e(t),i()}}let{autoCloseInMs:d=15e3}=n??{};return d===0&&(d=1/0),k((0,Q.jsx)(u,{isGlobal:!1,onClose:i,variant:t??`info`,show:!0,title:a,description:e,primaryButtonConfig:o,secondaryButtonConfig:s}),{id:r,className:`SynapseToastMessage`,duration:d}),i};try{Ot.displayName=`ToastMessage`,Ot.__docgenInfo={description:`Generalization of a Material-style toast message used in a couple of places. This component is simple and
cannot handle issuing multiple toast messages. For more sophisticated cases, see {@link displayToast}`,displayName:`ToastMessage`,filePath:`/home/runner/work/synapse-web-monorepo/synapse-web-monorepo/packages/synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,methods:[],props:{text:{defaultValue:null,declarations:[{fileName:`synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,name:`TypeLiteral`}],description:``,name:`text`,required:!0,tags:{},type:{name:`string`}},show:{defaultValue:null,declarations:[{fileName:`synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,name:`TypeLiteral`}],description:``,name:`show`,required:!0,tags:{},type:{name:`boolean`}},autohide:{defaultValue:null,declarations:[{fileName:`synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,name:`TypeLiteral`}],description:``,name:`autohide`,required:!0,tags:{},type:{name:`boolean`}}},tags:{}}}catch{}try{kt.displayName=`SynapseToastContainer`,kt.__docgenInfo={description:`Customized ToastContainer for using react-toastify.

Note that this will collide with other notification systems, such as the BootstrapNotify notifications
in SWC.`,displayName:`SynapseToastContainer`,filePath:`/home/runner/work/synapse-web-monorepo/synapse-web-monorepo/packages/synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,methods:[],props:{},tags:{}}}catch{}try{$.displayName=`displayToast`,$.__docgenInfo={description:`Displays a toast message. Requires one 'SynapseToastContainer' to be somewhere in the page.`,displayName:`displayToast`,filePath:`/home/runner/work/synapse-web-monorepo/synapse-web-monorepo/packages/synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,methods:[],props:{},tags:{param:`message - The description of the toast message.
variant - The type of toast message to display. Default 'info'.

In ToastMessageOptions:
autoCloseInMs - The amount of time in milliseconds to wait before automatically closing the toast. To prevent autoclose, set to 0 or Infinity. Default 15000.

The rest of the options params are undefined by default.`}}}catch{}})))()}export{j as _,X as a,te as b,bt as c,P as d,F as f,rt as g,M as h,Pt as i,K as l,it as m,Ot as n,Z as o,N as p,$ as r,yt as s,kt as t,vt as u,nt as v,f as y};