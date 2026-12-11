import{n as e,o as t}from"./rolldown-runtime-BCiCTKAo.js";import{t as n}from"./react-DNOQmUAz.js";import{st as r}from"./createTheme-5irkBp3H.js";import{t as i}from"./jsx-runtime-BB9-612F.js";import{n as a,t as o}from"./useMediaQuery-CnVOd_Uo.js";import{i as s,r as c}from"./Transition-D0qjIbiK.js";import{t as l}from"./react-dom-whoLfazk.js";import{n as u,t as ee}from"./FullWidthAlert-DdlTwPQT.js";import{n as te,t as ne}from"./toString-Dly9LWZo.js";function re(e){var t=++ie;return te(e)+t}var ie;function ae(){return(ae=e((()=>{ne(),ie=0})))()}var oe,se,d,ce,le,ue,de,f,p,m,h,g,fe,_;function pe(){return(pe=e((()=>{ce={data:``},le=e=>{let t;return typeof window==`object`&&typeof document==`object`?(t=(e?e.querySelector(`#_goober`):window._goober)||(t=document.createElement(`style`),t.id=`_goober`,t),t.firstChild||(t.textContent=` `),t.nonce=window.__nonce__,t.parentNode||(e||document.head).appendChild(t),t.firstChild):e||ce},ue=/([^\s:;{}]+) ?:?([^;{]+);|([^;{}]*){|}/g,de=e=>{let t,n,r=[{}];for(;t=ue.exec(e.replace(/\/\*[^]*?\*\/|  +/g,``));)t[3]?(n=t[3].replace(/\n+/g,` `).trim(),r.unshift(r[0][n]=r[0][n]||{})):t[1]?r[0][t[1]]=t[2].replace(/\n+/g,` `).trim():r.shift();return r[0]},f=(e,t)=>{let n=``,r=``,i=``;for(let a in e){let o=e[a];a[0]==`@`?a[1]==`i`?n=a+` `+o+`;`:r+=a[1]==`f`?f(o,a):a+`{`+f(o,a[1]==`k`?``:t)+`}`:typeof o==`object`?r+=f(o,t?t.replace(/(?:[^,(]|\([^)]*\))+/g,e=>a.replace(/(?:[^,(]|\([^)]*\))+/g,t=>/&/.test(t)?t.replace(/&/g,e):e?e+` `+t:t)):a):o!=null&&(a=a[1]==`-`?a:a.replace(/[A-Z]/g,`-$&`).toLowerCase(),i+=f.p?f.p(a,o):a+`:`+o+`;`)}return n+(t&&i?t+`{`+i+`}`:i)+r},p={},m=e=>{if(typeof e==`object`){let t=``;for(let n in e)t+=n+m(e[n]);return t}return e},h=function(e,...t){let n=this&&!this.Object?this:{},r=e.call?e(n.p):e;return((e,t,n,r,i)=>{let a=m(e),o=p[a]||(p[a]=function(e){let t=0,n=11;for(;t<e.length;)n=101*n+e.charCodeAt(t++)>>>0;return`go`+n}(a)),s=p[o]||(p[o]=f(i?{[`@keyframes `+o]:a==e?de(e):e}:a==e?de(e):e,n?``:`.`+o));return((e,t,n,r)=>{r&&t.data.includes(r)?t.data=t.data.replace(r,e):t.data.includes(e)||(t.data=n?e+t.data:t.data+e)})(s,t,r,n&&p.g),n&&(p.g=s),o})(r.unshift?r.raw?((e,t,n)=>e.reduce((e,r,i)=>{let a=t[i];if(a&&a.call){let e=a(n),t=e&&e.props&&e.props.className||/^go/.test(e)&&e;a=t?`.`+t:e&&typeof e==`object`?e.props?``:f(e,``):!1===e?``:e}return e+r+(a??``)},``))(r,t,n.p):Object.assign({},...r.map(e=>e&&e.call?e(n.p):e)):r,le(n.target),n.g,n.o,n.k)},h.bind({g:1}),g=h.bind({k:1}),fe=(e,t,n,r)=>{f.p=t,oe=e,se=n,d=r},_=function(e,t){let n=Object.create(this&&!this.Object?this:null);return(...r)=>{function i(a,o){let s=Object.assign({},a),c=s.className||i.className;n.p=Object.assign({theme:se&&se()},s),n.o=/go\d/.test(c),s.className=h.apply(n,r)+(c?` `+c:``),t&&(s.ref=o);let l=e[0]&&s.as||e;return e[0]&&delete s.as,l[0]&&d&&d(s),oe(l,s)}return t?t(i):i}}})))()}var v,y,b,x,me,S,he,ge,_e,C,ve,w,ye,T,be,xe,Se,E,Ce,we,Te,D,O,Ee,De,Oe,ke,Ae,je,Me,Ne,Pe,Fe,Ie,Le,Re,ze,Be,Ve,He,Ue,We,Ge,Ke,qe,Je,k,Ye,Xe,Ze,A,Qe;function $e(){return($e=e((()=>{v=n(),y=t(n(),1),pe(),b=t(n(),1),x=t(n(),1),me=e=>typeof e==`function`,S=(e,t)=>me(e)?e(t):e,he=(()=>{let e=0;return()=>(++e).toString()})(),ge=(()=>{let e;return()=>{if(e===void 0&&typeof window<`u`){let t=matchMedia(`(prefers-reduced-motion: reduce)`);e=!t||t.matches}return e}})(),_e=20,C=`default`,ve=(e,t)=>{let{toastLimit:n}=e.settings;switch(t.type){case 0:return{...e,toasts:[t.toast,...e.toasts].slice(0,n)};case 1:return{...e,toasts:e.toasts.map(e=>e.id===t.toast.id?{...e,...t.toast}:e)};case 2:let{toast:r}=t;return ve(e,{type:+!!e.toasts.find(e=>e.id===r.id),toast:r});case 3:let{toastId:i}=t;return{...e,toasts:e.toasts.map(e=>e.id===i||i===void 0?{...e,dismissed:!0,visible:!1}:e)};case 4:return t.toastId===void 0?{...e,toasts:[]}:{...e,toasts:e.toasts.filter(e=>e.id!==t.toastId)};case 5:return{...e,pausedAt:t.time};case 6:let a=t.time-(e.pausedAt||0);return{...e,pausedAt:void 0,toasts:e.toasts.map(e=>({...e,pauseDuration:e.pauseDuration+a}))}}},w=[],ye={toasts:[],pausedAt:void 0,settings:{toastLimit:_e}},T={},be=(e,t=C)=>{T[t]=ve(T[t]||ye,e),w.forEach(([e,n])=>{e===t&&n(T[t])})},xe=e=>Object.keys(T).forEach(t=>be(e,t)),Se=e=>Object.keys(T).find(t=>T[t].toasts.some(t=>t.id===e)),E=(e=C)=>t=>{be(t,e)},Ce={blank:4e3,error:4e3,success:2e3,loading:1/0,custom:4e3},we=(e={},t=C)=>{let[n,r]=(0,v.useState)(T[t]||ye),i=(0,v.useRef)(T[t]);(0,v.useEffect)(()=>(i.current!==T[t]&&r(T[t]),w.push([t,r]),()=>{let e=w.findIndex(([e])=>e===t);e>-1&&w.splice(e,1)}),[t]);let a=n.toasts.map(t=>({...e,...e[t.type],...t,removeDelay:t.removeDelay||e[t.type]?.removeDelay||e?.removeDelay,duration:t.duration||e[t.type]?.duration||e?.duration||Ce[t.type],style:{...e.style,...e[t.type]?.style,...t.style}}));return{...n,toasts:a}},Te=(e,t=`blank`,n)=>({createdAt:Date.now(),visible:!0,dismissed:!1,type:t,ariaProps:{role:`status`,"aria-live":`polite`},message:e,pauseDuration:0,...n,id:n?.id||he()}),D=e=>(t,n)=>{let r=Te(t,e,n);return E(r.toasterId||Se(r.id))({type:2,toast:r}),r.id},O=(e,t)=>D(`blank`)(e,t),O.error=D(`error`),O.success=D(`success`),O.loading=D(`loading`),O.custom=D(`custom`),O.dismiss=(e,t)=>{let n={type:3,toastId:e};t?E(t)(n):xe(n)},O.dismissAll=e=>O.dismiss(void 0,e),O.remove=(e,t)=>{let n={type:4,toastId:e};t?E(t)(n):xe(n)},O.removeAll=e=>O.remove(void 0,e),O.promise=(e,t,n)=>{let r=O.loading(t.loading,{...n,...n?.loading});return typeof e==`function`&&(e=e()),e.then(e=>{let i=t.success?S(t.success,e):void 0;return i?O.success(i,{id:r,...n,...n?.success}):O.dismiss(r),e}).catch(e=>{let i=t.error?S(t.error,e):void 0;i?O.error(i,{id:r,...n,...n?.error}):O.dismiss(r)}),e},Ee=1e3,De=(e,t=`default`)=>{let{toasts:n,pausedAt:r}=we(e,t),i=(0,v.useRef)(new Map).current,a=(0,v.useCallback)((e,t=Ee)=>{if(i.has(e))return;let n=setTimeout(()=>{i.delete(e),o({type:4,toastId:e})},t);i.set(e,n)},[]);(0,v.useEffect)(()=>{if(r)return;let e=Date.now(),i=n.map(n=>{if(n.duration===1/0)return;let r=(n.duration||0)+n.pauseDuration-(e-n.createdAt);if(r<0)n.visible&&O.dismiss(n.id);else return setTimeout(()=>O.dismiss(n.id,t),r)});return()=>{i.forEach(e=>e&&clearTimeout(e))}},[n,r,t]);let o=(0,v.useCallback)(E(t),[t]),s=(0,v.useCallback)(()=>{o({type:5,time:Date.now()})},[o]),c=(0,v.useCallback)((e,t)=>{o({type:1,toast:{id:e,height:t}})},[o]),l=(0,v.useCallback)(()=>{r&&o({type:6,time:Date.now()})},[r,o]),u=(0,v.useCallback)((e,t)=>{let{reverseOrder:r=!1,gutter:i=8,defaultPosition:a}=t||{},o=n.filter(t=>(t.position||a)===(e.position||a)&&t.height),s=o.findIndex(t=>t.id===e.id),c=o.filter((e,t)=>t<s&&e.visible).length;return o.filter(e=>e.visible).slice(...r?[c+1]:[0,c]).reduce((e,t)=>e+(t.height||0)+i,0)},[n]);return(0,v.useEffect)(()=>{n.forEach(e=>{if(e.dismissed)a(e.id,e.removeDelay);else{let t=i.get(e.id);t&&(clearTimeout(t),i.delete(e.id))}})},[n,a]),{toasts:n,handlers:{updateHeight:c,startPause:s,endPause:l,calculateOffset:u}}},Oe=g`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
 transform: scale(1) rotate(45deg);
  opacity: 1;
}`,ke=g`
from {
  transform: scale(0);
  opacity: 0;
}
to {
  transform: scale(1);
  opacity: 1;
}`,Ae=g`
from {
  transform: scale(0) rotate(90deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(90deg);
	opacity: 1;
}`,je=_(`div`)`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||`#ff4b4b`};
  position: relative;
  transform: rotate(45deg);

  animation: ${Oe} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;

  &:after,
  &:before {
    content: '';
    animation: ${ke} 0.15s ease-out forwards;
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
    animation: ${Ae} 0.15s ease-out forwards;
    animation-delay: 180ms;
    transform: rotate(90deg);
  }
`,Me=g`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`,Ne=_(`div`)`
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 2px solid;
  border-radius: 100%;
  border-color: ${e=>e.secondary||`#e0e0e0`};
  border-right-color: ${e=>e.primary||`#616161`};
  animation: ${Me} 1s linear infinite;
`,Pe=g`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(45deg);
	opacity: 1;
}`,Fe=g`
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
}`,Ie=_(`div`)`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||`#61d345`};
  position: relative;
  transform: rotate(45deg);

  animation: ${Pe} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;
  &:after {
    content: '';
    box-sizing: border-box;
    animation: ${Fe} 0.2s ease-out forwards;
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
`,Le=_(`div`)`
  position: absolute;
`,Re=_(`div`)`
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 20px;
  min-height: 20px;
`,ze=g`
from {
  transform: scale(0.6);
  opacity: 0.4;
}
to {
  transform: scale(1);
  opacity: 1;
}`,Be=_(`div`)`
  position: relative;
  transform: scale(0.6);
  opacity: 0.4;
  min-width: 20px;
  animation: ${ze} 0.3s 0.12s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
`,Ve=({toast:e})=>{let{icon:t,type:n,iconTheme:r}=e;return t===void 0?n===`blank`?null:b.createElement(Re,null,b.createElement(Ne,{...r}),n!==`loading`&&b.createElement(Le,null,n===`error`?b.createElement(je,{...r}):b.createElement(Ie,{...r}))):typeof t==`string`?b.createElement(Be,null,t):t},He=e=>`
0% {transform: translate3d(0,${e*-200}%,0) scale(.6); opacity:.5;}
100% {transform: translate3d(0,0,0) scale(1); opacity:1;}
`,Ue=e=>`
0% {transform: translate3d(0,0,-1px) scale(1); opacity:1;}
100% {transform: translate3d(0,${e*-150}%,-1px) scale(.6); opacity:0;}
`,We=`0%{opacity:0;} 100%{opacity:1;}`,Ge=`0%{opacity:1;} 100%{opacity:0;}`,Ke=_(`div`)`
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
`,qe=_(`div`)`
  display: flex;
  justify-content: center;
  margin: 4px 10px;
  color: inherit;
  flex: 1 1 auto;
  white-space: pre-line;
`,Je=(e,t)=>{let n=e.includes(`top`)?1:-1,[r,i]=ge()?[We,Ge]:[He(n),Ue(n)];return{animation:t?`${g(r)} 0.35s cubic-bezier(.21,1.02,.73,1) forwards`:`${g(i)} 0.4s forwards cubic-bezier(.06,.71,.55,1)`}},k=y.memo(({toast:e,position:t,style:n,children:r})=>{let i=e.height?Je(e.position||t||`top-center`,e.visible):{opacity:0},a=y.createElement(Ve,{toast:e}),o=y.createElement(qe,{...e.ariaProps},S(e.message,e));return y.createElement(Ke,{className:e.className,style:{...i,...n,...e.style}},typeof r==`function`?r({icon:a,message:o}):y.createElement(y.Fragment,null,a,o))}),fe(x.createElement),Ye=({id:e,className:t,style:n,onHeightUpdate:r,children:i})=>{let a=x.useCallback(t=>{if(t){let n=()=>{let n=t.getBoundingClientRect().height;r(e,n)};n(),new MutationObserver(n).observe(t,{subtree:!0,childList:!0,characterData:!0})}},[e,r]);return x.createElement(`div`,{ref:a,className:t,style:n},i)},Xe=(e,t)=>{let n=e.includes(`top`),r=n?{top:0}:{bottom:0},i=e.includes(`center`)?{justifyContent:`center`}:e.includes(`right`)?{justifyContent:`flex-end`}:{};return{left:0,right:0,display:`flex`,position:`absolute`,transition:ge()?void 0:`all 230ms cubic-bezier(.21,1.02,.73,1)`,transform:`translateY(${t*(n?1:-1)}px)`,...r,...i}},Ze=h`
  z-index: 9999;
  > * {
    pointer-events: auto;
  }
`,A=16,Qe=({reverseOrder:e,position:t=`top-center`,toastOptions:n,gutter:r,children:i,toasterId:a,containerStyle:o,containerClassName:s})=>{let{toasts:c,handlers:l}=De(n,a);return x.createElement(`div`,{"data-rht-toaster":a||``,style:{position:`fixed`,zIndex:9999,top:A,left:A,right:A,bottom:A,pointerEvents:`none`,...o},className:s,onMouseEnter:l.startPause,onMouseLeave:l.endPause},c.map(n=>{let a=n.position||t,o=Xe(a,l.calculateOffset(n,{reverseOrder:e,gutter:r,defaultPosition:t}));return x.createElement(Ye,{id:n.id,key:n.id,onHeightUpdate:l.updateHeight,className:n.visible?Ze:``,style:o},n.type===`custom`?S(n.message,n):i?i(n):x.createElement(k,{toast:n,position:a}))}))}})))()}function j(e,t){if(e==null)return{};var n={};for(var r in e)if({}.hasOwnProperty.call(e,r)){if(t.indexOf(r)!==-1)continue;n[r]=e[r]}return n}function et(){return(et=e((()=>{})))()}function M(e,t){return M=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(e,t){return e.__proto__=t,e},M(e,t)}function tt(){return(tt=e((()=>{})))()}function N(e,t){e.prototype=Object.create(t.prototype),e.prototype.constructor=e,M(e,t)}function P(){return(P=e((()=>{})))()}function nt(e,t){return e.classList?!!t&&e.classList.contains(t):(` `+(e.className.baseVal||e.className)+` `).indexOf(` `+t+` `)!==-1}function rt(e,t){e.classList?e.classList.add(t):nt(e,t)||(typeof e.className==`string`?e.className=e.className+` `+t:e.setAttribute(`class`,(e.className&&e.className.baseVal||``)+` `+t))}function it(){return(it=e((()=>{})))()}function at(e,t){return e.replace(RegExp(`(^|\\s)`+t+`(?:\\s|$)`,`g`),`$1`).replace(/\s+/g,` `).replace(/^\s*|\s*$/g,``)}function ot(e,t){e.classList?e.classList.remove(t):typeof e.className==`string`?e.className=at(e.className,t):e.setAttribute(`class`,at(e.className&&e.className.baseVal||``,t))}function st(){return(st=e((()=>{})))()}var F;function ct(){return(ct=e((()=>{F={disabled:!1}})))()}var I;function lt(){return(lt=e((()=>{I=function(e){return e.scrollTop}})))()}function L(){}var R,z,B,V,H,U,W,G;function ut(){return(ut=e((()=>{P(),R=t(n()),z=t(l()),ct(),s(),lt(),B=`unmounted`,V=`exited`,H=`entering`,U=`entered`,W=`exiting`,G=function(e){N(t,e);function t(t,n){var r=e.call(this,t,n)||this,i=n,a=i&&!i.isMounting?t.enter:t.appear,o;return r.appearStatus=null,t.in?a?(o=V,r.appearStatus=H):o=U:o=t.unmountOnExit||t.mountOnEnter?B:V,r.state={status:o},r.nextCallback=null,r}t.getDerivedStateFromProps=function(e,t){return e.in&&t.status===`unmounted`?{status:V}:null};var n=t.prototype;return n.componentDidMount=function(){this.updateStatus(!0,this.appearStatus)},n.componentDidUpdate=function(e){var t=null;if(e!==this.props){var n=this.state.status;this.props.in?n!==`entering`&&n!==`entered`&&(t=H):(n===`entering`||n===`entered`)&&(t=W)}this.updateStatus(!1,t)},n.componentWillUnmount=function(){this.cancelNextCallback()},n.getTimeouts=function(){var e=this.props.timeout,t=n=r=e,n,r;return e!=null&&typeof e!=`number`&&(t=e.exit,n=e.enter,r=e.appear===void 0?n:e.appear),{exit:t,enter:n,appear:r}},n.updateStatus=function(e,t){if(e===void 0&&(e=!1),t!==null){if(this.cancelNextCallback(),t===`entering`){if(this.props.unmountOnExit||this.props.mountOnEnter){var n=this.props.nodeRef?this.props.nodeRef.current:z.default.findDOMNode(this);n&&I(n)}this.performEnter(e)}else this.performExit()}else this.props.unmountOnExit&&this.state.status===`exited`&&this.setState({status:B})},n.performEnter=function(e){var t=this,n=this.props.enter,r=this.context?this.context.isMounting:e,i=this.props.nodeRef?[r]:[z.default.findDOMNode(this),r],a=i[0],o=i[1],s=this.getTimeouts(),c=r?s.appear:s.enter;!e&&!n||F.disabled?this.safeSetState({status:U},function(){t.props.onEntered(a)}):(this.props.onEnter(a,o),this.safeSetState({status:H},function(){t.props.onEntering(a,o),t.onTransitionEnd(c,function(){t.safeSetState({status:U},function(){t.props.onEntered(a,o)})})}))},n.performExit=function(){var e=this,t=this.props.exit,n=this.getTimeouts(),r=this.props.nodeRef?void 0:z.default.findDOMNode(this);!t||F.disabled?this.safeSetState({status:V},function(){e.props.onExited(r)}):(this.props.onExit(r),this.safeSetState({status:W},function(){e.props.onExiting(r),e.onTransitionEnd(n.exit,function(){e.safeSetState({status:V},function(){e.props.onExited(r)})})}))},n.cancelNextCallback=function(){this.nextCallback!==null&&(this.nextCallback.cancel(),this.nextCallback=null)},n.safeSetState=function(e,t){t=this.setNextCallback(t),this.setState(e,t)},n.setNextCallback=function(e){var t=this,n=!0;return this.nextCallback=function(r){n&&(n=!1,t.nextCallback=null,e(r))},this.nextCallback.cancel=function(){n=!1},this.nextCallback},n.onTransitionEnd=function(e,t){this.setNextCallback(t);var n=this.props.nodeRef?this.props.nodeRef.current:z.default.findDOMNode(this),r=e==null&&!this.props.addEndListener;if(!n||r)setTimeout(this.nextCallback,0);else{if(this.props.addEndListener){var i=this.props.nodeRef?[this.nextCallback]:[n,this.nextCallback],a=i[0],o=i[1];this.props.addEndListener(a,o)}e!=null&&setTimeout(this.nextCallback,e)}},n.render=function(){var e=this.state.status;if(e===`unmounted`)return null;var t=this.props,n=t.children;t.in,t.mountOnEnter,t.unmountOnExit,t.appear,t.enter,t.exit,t.timeout,t.addEndListener,t.onEnter,t.onEntering,t.onEntered,t.onExit,t.onExiting,t.onExited,t.nodeRef;var r=j(t,[`children`,`in`,`mountOnEnter`,`unmountOnExit`,`appear`,`enter`,`exit`,`timeout`,`addEndListener`,`onEnter`,`onEntering`,`onEntered`,`onExit`,`onExiting`,`onExited`,`nodeRef`]);return R.createElement(c.Provider,{value:null},typeof n==`function`?n(e,r):R.cloneElement(R.Children.only(n),r))},t}(R.Component),G.contextType=c,G.propTypes={},G.defaultProps={in:!1,mountOnEnter:!1,unmountOnExit:!1,appear:!1,enter:!0,exit:!0,onEnter:L,onEntering:L,onEntered:L,onExit:L,onExiting:L,onExited:L},G.UNMOUNTED=B,G.EXITED=V,G.ENTERING=H,G.ENTERED=U,G.EXITING=W})))()}var dt,ft,K,q;function pt(){return(pt=e((()=>{P(),it(),st(),dt=t(n()),ut(),lt(),ft=function(e,t){return e&&t&&t.split(` `).forEach(function(t){return rt(e,t)})},K=function(e,t){return e&&t&&t.split(` `).forEach(function(t){return ot(e,t)})},q=function(e){N(t,e);function t(){var t,n=[...arguments];return t=e.call.apply(e,[this].concat(n))||this,t.appliedClasses={appear:{},enter:{},exit:{}},t.onEnter=function(e,n){var r=t.resolveArguments(e,n),i=r[0],a=r[1];t.removeClasses(i,`exit`),t.addClass(i,a?`appear`:`enter`,`base`),t.props.onEnter&&t.props.onEnter(e,n)},t.onEntering=function(e,n){var r=t.resolveArguments(e,n),i=r[0],a=r[1]?`appear`:`enter`;t.addClass(i,a,`active`),t.props.onEntering&&t.props.onEntering(e,n)},t.onEntered=function(e,n){var r=t.resolveArguments(e,n),i=r[0],a=r[1]?`appear`:`enter`;t.removeClasses(i,a),t.addClass(i,a,`done`),t.props.onEntered&&t.props.onEntered(e,n)},t.onExit=function(e){var n=t.resolveArguments(e)[0];t.removeClasses(n,`appear`),t.removeClasses(n,`enter`),t.addClass(n,`exit`,`base`),t.props.onExit&&t.props.onExit(e)},t.onExiting=function(e){var n=t.resolveArguments(e)[0];t.addClass(n,`exit`,`active`),t.props.onExiting&&t.props.onExiting(e)},t.onExited=function(e){var n=t.resolveArguments(e)[0];t.removeClasses(n,`exit`),t.addClass(n,`exit`,`done`),t.props.onExited&&t.props.onExited(e)},t.resolveArguments=function(e,n){return t.props.nodeRef?[t.props.nodeRef.current,e]:[e,n]},t.getClassNames=function(e){var n=t.props.classNames,r=typeof n==`string`,i=r&&n?n+`-`:``,a=r?``+i+e:n[e];return{baseClassName:a,activeClassName:r?a+`-active`:n[e+`Active`],doneClassName:r?a+`-done`:n[e+`Done`]}},t}var n=t.prototype;return n.addClass=function(e,t,n){var r=this.getClassNames(t)[n+`ClassName`],i=this.getClassNames(`enter`).doneClassName;t===`appear`&&n===`done`&&i&&(r+=` `+i),n===`active`&&e&&I(e),r&&(this.appliedClasses[t][n]=r,ft(e,r))},n.removeClasses=function(e,t){var n=this.appliedClasses[t],r=n.base,i=n.active,a=n.done;this.appliedClasses[t]={},r&&K(e,r),i&&K(e,i),a&&K(e,a)},n.render=function(){var e=this.props;e.classNames;var t=j(e,[`classNames`]);return dt.createElement(G,r({},t,{onEnter:this.onEnter,onEntered:this.onEntered,onEntering:this.onEntering,onExit:this.onExit,onExiting:this.onExiting,onExited:this.onExited}))},t}(dt.Component),q.defaultProps={classNames:``},q.propTypes={}})))()}function mt(e){if(e===void 0)throw ReferenceError(`this hasn't been initialised - super() hasn't been called`);return e}function ht(){return(ht=e((()=>{})))()}function gt(e,t){var n=function(e){return t&&(0,Y.isValidElement)(e)?t(e):e},r=Object.create(null);return e&&Y.Children.map(e,function(e){return e}).forEach(function(e){r[e.key]=n(e)}),r}function _t(e,t){e||={},t||={};function n(n){return n in t?t[n]:e[n]}var r=Object.create(null),i=[];for(var a in e)a in t?i.length&&(r[a]=i,i=[]):i.push(a);var o,s={};for(var c in t){if(r[c])for(o=0;o<r[c].length;o++){var l=r[c][o];s[r[c][o]]=n(l)}s[c]=n(c)}for(o=0;o<i.length;o++)s[i[o]]=n(i[o]);return s}function J(e,t,n){return n[t]==null?e.props[t]:n[t]}function vt(e,t){return gt(e.children,function(n){return(0,Y.cloneElement)(n,{onExited:t.bind(null,n),in:!0,appear:J(n,`appear`,e),enter:J(n,`enter`,e),exit:J(n,`exit`,e)})})}function yt(e,t,n){var r=gt(e.children),i=_t(t,r);return Object.keys(i).forEach(function(a){var o=i[a];if((0,Y.isValidElement)(o)){var s=a in t,c=a in r,l=t[a],u=(0,Y.isValidElement)(l)&&!l.props.in;c&&(!s||u)?i[a]=(0,Y.cloneElement)(o,{onExited:n.bind(null,o),in:!0,exit:J(o,`exit`,e),enter:J(o,`enter`,e)}):!c&&s&&!u?i[a]=(0,Y.cloneElement)(o,{in:!1}):c&&s&&(0,Y.isValidElement)(l)&&(i[a]=(0,Y.cloneElement)(o,{onExited:n.bind(null,o),in:l.props.in,exit:J(o,`exit`,e),enter:J(o,`enter`,e)}))}}),i}var Y;function bt(){return(bt=e((()=>{Y=n()})))()}var X,xt,St,Z;function Ct(){return(Ct=e((()=>{P(),X=t(n()),s(),bt(),xt=Object.values||function(e){return Object.keys(e).map(function(t){return e[t]})},St={component:`div`,childFactory:function(e){return e}},Z=function(e){N(t,e);function t(t,n){var r=e.call(this,t,n)||this;return r.state={contextValue:{isMounting:!0},handleExited:r.handleExited.bind(mt(r)),firstRender:!0},r}var n=t.prototype;return n.componentDidMount=function(){this.mounted=!0,this.setState({contextValue:{isMounting:!1}})},n.componentWillUnmount=function(){this.mounted=!1},t.getDerivedStateFromProps=function(e,t){var n=t.children,r=t.handleExited;return{children:t.firstRender?vt(e,r):yt(e,n,r),firstRender:!1}},n.handleExited=function(e,t){var n=gt(this.props.children);e.key in n||(e.props.onExited&&e.props.onExited(t),this.mounted&&this.setState(function(t){var n=r({},t.children);return delete n[e.key],{children:n}}))},n.render=function(){var e=this.props,t=e.component,n=e.childFactory,r=j(e,[`component`,`childFactory`]),i=this.state.contextValue,a=xt(this.state.children).map(n);return delete r.appear,delete r.enter,delete r.exit,t===null?X.createElement(c.Provider,{value:i},a):X.createElement(c.Provider,{value:i},X.createElement(t,r,a))},t}(X.Component),Z.propTypes={},Z.defaultProps=St})))()}function wt({text:e,show:t,autohide:n}){let r=(0,Et.useRef)(null);return(0,Q.jsx)(Z,{children:t&&(0,Q.jsx)(q,{nodeRef:r,classNames:`SRC-card`,timeout:n?{enter:500,exit:300}:{},children:(0,Q.jsx)(`div`,{className:`SRC-modal`,ref:r,children:e})})})}function Tt(){let e=a(e=>e.breakpoints.down(`sm`));return(0,Q.jsx)(Qe,{containerClassName:`${Dt} ${e?Ot:kt}`,position:e?`top-center`:`bottom-center`,children:t=>(0,Q.jsx)(k,{toast:t,style:{...t.style,animation:t.visible?`${e?`fadeInDown`:`fadeInUp`} 0.5s ease`:`${e?`fadeOutUp`:`fadeOutDown`} 1s ease`}})})}var Et,Q,Dt,Ot,kt,$;function At(){return(At=e((()=>{ae(),Et=t(n(),1),o(),$e(),pt(),Ct(),u(),Q=i(),Dt=`SynapseToastContainer`,Ot=`SynapseToastContainerTop`,kt=`SynapseToastContainerBottom`,$=(e,t,n={})=>{let r=re(`synToast-`),i=()=>{O.dismiss(r)},{title:a=void 0,primaryButtonConfig:o=void 0,secondaryButtonConfig:s=void 0,dismissOnPrimaryButtonClick:c=!1,dismissOnSecondaryButtonClick:l=!1}=n??{};if(o&&`onClick`in o&&c){let e=o.onClick;o.onClick=t=>{e(t),i()}}if(s&&`onClick`in s&&l){let e=s.onClick;s.onClick=t=>{e(t),i()}}let{autoCloseInMs:u=15e3}=n??{};return u===0&&(u=1/0),O((0,Q.jsx)(ee,{isGlobal:!1,onClose:i,variant:t??`info`,show:!0,title:a,description:e,primaryButtonConfig:o,secondaryButtonConfig:s}),{id:r,className:`SynapseToastMessage`,duration:u}),i};try{wt.displayName=`ToastMessage`,wt.__docgenInfo={description:`Generalization of a Material-style toast message used in a couple of places. This component is simple and
cannot handle issuing multiple toast messages. For more sophisticated cases, see {@link displayToast}`,displayName:`ToastMessage`,filePath:`/home/runner/work/synapse-web-monorepo/synapse-web-monorepo/packages/synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,methods:[],props:{text:{defaultValue:null,declarations:[{fileName:`synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,name:`TypeLiteral`}],description:``,name:`text`,required:!0,tags:{},type:{name:`string`}},show:{defaultValue:null,declarations:[{fileName:`synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,name:`TypeLiteral`}],description:``,name:`show`,required:!0,tags:{},type:{name:`boolean`}},autohide:{defaultValue:null,declarations:[{fileName:`synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,name:`TypeLiteral`}],description:``,name:`autohide`,required:!0,tags:{},type:{name:`boolean`}}},tags:{}}}catch{}try{Tt.displayName=`SynapseToastContainer`,Tt.__docgenInfo={description:`Customized ToastContainer for using react-toastify.

Note that this will collide with other notification systems, such as the BootstrapNotify notifications
in SWC.`,displayName:`SynapseToastContainer`,filePath:`/home/runner/work/synapse-web-monorepo/synapse-web-monorepo/packages/synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,methods:[],props:{},tags:{}}}catch{}try{$.displayName=`displayToast`,$.__docgenInfo={description:`Displays a toast message. Requires one 'SynapseToastContainer' to be somewhere in the page.`,displayName:`displayToast`,filePath:`/home/runner/work/synapse-web-monorepo/synapse-web-monorepo/packages/synapse-react-client/src/components/ToastMessage/ToastMessage.tsx`,methods:[],props:{},tags:{param:`message - The description of the toast message.
variant - The type of toast message to display. Default 'info'.

In ToastMessageOptions:
autoCloseInMs - The amount of time in milliseconds to wait before automatically closing the toast. To prevent autoclose, set to 0 or Infinity. Default 15000.

The rest of the options params are undefined by default.`}}}catch{}})))()}export{ae as _,Z as a,ht as c,N as d,P as f,et as g,j as h,At as i,q as l,tt as m,wt as n,Ct as o,M as p,$ as r,mt as s,Tt as t,pt as u,re as v};