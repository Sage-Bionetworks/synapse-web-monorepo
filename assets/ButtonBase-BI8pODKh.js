import{n as e,o as t}from"./rolldown-runtime-BCiCTKAo.js";import{t as n}from"./react-DNOQmUAz.js";import{C as r,S as i,b as a,it as o,nt as s,tt as c,v as l,x as u,y as d}from"./createTheme-5irkBp3H.js";import{t as f}from"./jsx-runtime-BB9-612F.js";import{a as p,c as m,h,i as g,o as _,r as v,s as y}from"./capitalize-BoacvcEl.js";import{n as b,t as x}from"./useForkRef-BYfIEapY.js";import{n as ee,t as S}from"./useTheme-Du7UMTiC.js";import{a as te,c as C,d as w,i as T,l as E,n as D,o as O,r as k,s as ne,u as re}from"./useTimeout-COEdc0yn.js";import{n as ie}from"./isFocusVisible-B4yKpSyb.js";function ae(e){return a(`MuiButtonBase`,e)}var A;function j(){return(j=e((()=>{d(),u(),A=l(`MuiButtonBase`,[`root`,`disabled`,`focusVisible`])})))()}function M(e){let{focusableWhenDisabled:t,disabled:n,composite:r=!1,tabIndex:i=0,isNativeButton:a}=e,o=r&&t!==!1,s=r&&t===!1;return oe.useMemo(()=>{let e={onKeyDown(e){n&&t&&e.key!==`Tab`&&e.preventDefault()}};return r||(e.tabIndex=i,!a&&n&&(e.tabIndex=t?i:-1)),(a&&(t||o)||!a&&n)&&(e[`aria-disabled`]=n),a&&(!t||s)&&(e.disabled=n),e},[r,n,t,o,s,a,i])}var oe;function se(){return(se=e((()=>{oe=t(n(),1)})))()}function ce(e){let{nativeButton:t,nativeButtonProp:n,internalNativeButton:r=t,allowInferredHostMismatch:i=!1,disabled:a,type:o,hasFormAction:s=!1,tabIndex:c=0,focusableWhenDisabled:l,stopEventPropagation:u=!1,onBeforeKeyDown:d,onBeforeKeyUp:f}=e,p=N.useRef(null),m=l===!0,h=M({focusableWhenDisabled:m,disabled:a,isNativeButton:t,tabIndex:c}),g=N.useCallback(()=>{let e=p.current;return e==null?t:e.tagName===`BUTTON`||!!(e.tagName===`A`&&e.href)},[t]),_=N.useMemo(()=>{let e=m?{}:{tabIndex:a?-1:c};return t?(e.type=o===void 0&&!s?`button`:o,m||(e.disabled=a)):(e.role=`button`,!m&&a&&(e[`aria-disabled`]=a)),m?{...e,...h}:e},[a,m,h,s,t,c,o]);return{getButtonProps:N.useCallback((e=P)=>{let{onClick:t,onKeyDown:n,onKeyUp:r,...i}=e,o=e=>{u&&e.stopPropagation(),a?e.preventDefault():t?.(e)},s=e=>{m&&h.onKeyDown(e),a||(d?.(e),n?.(e),e.defaultMuiPrevented||e.target!==e.currentTarget||g()||(e.key===` `?e.preventDefault():e.key===`Enter`&&(e.preventDefault(),e.currentTarget.click())))},c=e=>{a||(f?.(e),r?.(e),e.defaultMuiPrevented||e.target!==e.currentTarget||g()||e.key!==` `||e.defaultPrevented||e.currentTarget.click())};return{..._,...i,onClick:o,onKeyDown:s,onKeyUp:c}},[_,a,m,h,g,d,f,u]),rootRef:p}}var N,P;function F(){return(F=e((()=>{N=t(n(),1),se(),P={}})))()}function le(){return L.use()}function ue(){let e,t,n=new Promise((n,r)=>{e=n,t=r});return n.resolve=e,n.reject=t,n}var I,L;function de(){return(de=e((()=>{I=t(n(),1),C(),L=class e{ref={current:null};shouldMount=!1;mounted=null;didMount=!1;setShouldMount=null;static create(){return new e}static use(){let t=E(e.create).current,[n,r]=I.useState(!1);return t.shouldMount=n,t.setShouldMount=r,I.useEffect(t.mountEffect,[n]),t}mount(){return this.mounted||(this.mounted=ue(),this.shouldMount=!0,this.setShouldMount(this.shouldMount)),this.mounted}mountEffect=()=>{this.shouldMount&&!this.didMount&&(this.ref.current!==null&&(this.didMount=!0),this.mounted.resolve())};start(...e){this.mount().then(()=>this.ref.current?.start(...e))}stop(...e){this.mount().then(()=>this.ref.current?.stop(...e))}pulsate(...e){this.mount().then(()=>this.ref.current?.pulsate(...e))}}})))()}function R(e){let{className:t,classes:n,pulsate:r=!1,rippleX:a,rippleY:o,rippleSize:s,in:c,onExited:l,timeout:u}=e,[d,f]=z.useState(!1),p=k(),m=z.useRef(!1),h=z.useRef(l);h.current=l;let g=l!=null,_=i(t,n.ripple,n.rippleVisible,r&&n.ripplePulsate),v={width:s,height:s,top:-(s/2)+o,left:-(s/2)+a},y=i(n.child,d&&n.childLeaving,r&&n.childPulsate);return!c&&!d&&f(!0),z.useEffect(()=>{!c&&g?m.current||(m.current=!0,p.start(u,()=>{m.current=!1,h.current?.()})):(m.current=!1,p.clear())},[p,g,c,u]),(0,B.jsx)(`span`,{className:_,style:v,children:(0,B.jsx)(`span`,{className:y})})}var z,B;function V(){return(V=e((()=>{z=t(n(),1),r(),D(),B=f()})))()}var H;function U(){return(U=e((()=>{d(),H=l(`MuiTouchRipple`,[`root`,`ripple`,`rippleVisible`,`ripplePulsate`,`child`,`childLeaving`,`childPulsate`])})))()}function W(e,t){let n=new Set(t),r=new Map,i=[];for(let t of e)n.has(t)?i.length>0&&(r.set(t,i),i=[]):i.push(t);let a=[];for(let e of t){let t=r.get(e);t&&a.push(...t),a.push(e)}return a.push(...i),a}function G({event:e,element:t,center:n}){let r=t?t.getBoundingClientRect():{width:0,height:0,left:0,top:0},i,a;if(n||e===void 0||e.clientX===0&&e.clientY===0||!e.clientX&&!e.touches)i=Math.round(r.width/2),a=Math.round(r.height/2);else{let{clientX:t,clientY:n}=e.touches&&e.touches.length>0?e.touches[0]:e;i=Math.round(t-r.left),a=Math.round(n-r.top)}let o;if(n)o=Math.sqrt((2*r.width**2+r.height**2)/3),o%2==0&&(o+=1);else{let e=Math.max(Math.abs((t?t.clientWidth:0)-i),i)*2+2,n=Math.max(Math.abs((t?t.clientHeight:0)-a),a)*2+2;o=Math.sqrt(e**2+n**2)}return{rippleX:i,rippleY:a,rippleSize:o}}function fe(e){if(e.motion.reducedMotion===`always`)return null;let t=c`
    &.${H.rippleVisible} {
      animation-name: ${me};
      animation-duration: ${J}ms;
      animation-timing-function: ${e.transitions.easing.easeInOut};
    }

    &.${H.ripplePulsate} {
      animation-duration: ${e.transitions.duration.shorter}ms;
    }

    & .${H.childLeaving} {
      animation-name: ${he};
      animation-duration: ${J}ms;
      animation-timing-function: ${e.transitions.easing.easeInOut};
    }

    & .${H.childPulsate} {
      animation-name: ${ge};
      animation-duration: 2500ms;
      animation-timing-function: ${e.transitions.easing.easeInOut};
      animation-iteration-count: infinite;
      animation-delay: 200ms;
    }
  `;return e.motion.reducedMotion===`system`?c`
      @media (prefers-reduced-motion: no-preference) {
        ${t}
      }
    `:t}var K,q,J,Y,X,pe,me,he,ge,_e,ve,ye;function be(){return(be=e((()=>{K=t(n(),1),r(),T(),D(),s(),y(),S(),v(),V(),U(),re(),O(),q=f(),J=550,Y={},X=[],pe=()=>{},me=o`
  0% {
    transform: scale(0);
    opacity: 0.1;
  }

  100% {
    transform: scale(1);
    opacity: 0.3;
  }
`,he=o`
  0% {
    opacity: 1;
  }

  100% {
    opacity: 0;
  }
`,ge=o`
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(0.92);
  }

  100% {
    transform: scale(1);
  }
`,_e=m(`span`,{name:`MuiTouchRipple`,slot:`Root`})({overflow:`hidden`,pointerEvents:`none`,position:`absolute`,zIndex:0,top:0,right:0,bottom:0,left:0,borderRadius:`inherit`}),ve=m(R,{name:`MuiTouchRipple`,slot:`Ripple`})`
  opacity: 0;
  position: absolute;

  &.${H.rippleVisible} {
    opacity: 0.3;
    transform: scale(1);
  }

  /*
   * Order matters: 'child', 'childLeaving' and 'childPulsate' apply to the same
   * element with equal specificity, so the later rule wins. 'child' must come
   * before 'childLeaving' so the leaving 'opacity: 0' takes precedence. A focus
   * (pulsate) ripple keeps 'pulsateKeyframe' (no opacity animation) on exit, so
   * it relies on this static 'opacity: 0' to disappear on blur instead of
   * lingering until removal.
   */
  & .${H.child} {
    opacity: 1;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    background-color: currentColor;
  }

  & .${H.childLeaving} {
    opacity: 0;
  }

  & .${H.childPulsate} {
    position: absolute;
    /* @noflip */
    left: 0px;
    top: 0;
  }

  ${({theme:e})=>fe(e)}
`,ye=K.forwardRef(function(e,t){let n=g({props:e,name:`MuiTouchRipple`}),r=ee(),a=ne(r.motion.reducedMotion,!1),{center:o=!1,classes:s=Y,className:c,...l}=n,[u,d]=K.useState({items:X,order:X}),f=u.items,p=K.useRef(0),m=K.useRef(null),h=K.useRef(!1);te(()=>(h.current=!0,()=>{h.current=!1})),K.useEffect(()=>{m.current&&=(m.current(),null)},[f]);let _=K.useRef(!1),v=k(),y=K.useRef(null),b=K.useRef(null),x=w(e=>{h.current&&d(t=>{let n=t.items.filter(t=>t.key!==e);return{items:n,order:W(t.order.filter(t=>t!==e),n.filter(e=>!e.exiting).map(e=>e.key))}})}),S=w(e=>{let{pulsate:t,rippleX:n,rippleY:r,rippleSize:i,cb:a}=e,o=p.current;p.current+=1,d(e=>{let a=[...e.items,{key:o,pulsate:t,rippleX:n,rippleY:r,rippleSize:i,exiting:!1}];return{items:a,order:W(e.order,a.filter(e=>!e.exiting).map(e=>e.key))}}),m.current=a}),C=w((e=Y,t=Y,n=pe)=>{let{pulsate:r=!1,center:i=o||t.pulsate,fakeElement:a=!1}=t;if(e?.type===`mousedown`&&_.current){_.current=!1;return}e?.type===`touchstart`&&(_.current=!0);let{rippleX:s,rippleY:c,rippleSize:l}=G({event:e,element:a?null:b.current,center:i});e?.touches?y.current===null&&(y.current=()=>{S({pulsate:r,rippleX:s,rippleY:c,rippleSize:l,cb:n})},v.start(80,()=>{y.current&&=(y.current(),null)})):S({pulsate:r,rippleX:s,rippleY:c,rippleSize:l,cb:n})}),T=w(()=>{C(Y,{pulsate:!0})}),E=w((e,t)=>{v.clear(),e?.type===`touchend`&&y.current?(y.current(),y.current=null,v.start(0,()=>{E(e,t)})):(y.current=null,d(e=>{let t=e.items.findIndex(e=>!e.exiting);if(t===-1)return e;let n=e.items.slice();return n[t]={...n[t],exiting:!0},{items:n,order:W(e.order,n.filter(e=>!e.exiting).map(e=>e.key))}}),m.current=t)});K.useImperativeHandle(t,()=>({pulsate:T,start:C,stop:E}),[T,C,E]);let D=new Map(f.map(e=>[e.key,e])),O=u.order.map(e=>D.get(e)).filter(Boolean);return(0,q.jsx)(_e,{className:i(H.root,s.root,c),ref:b,...l,children:O.map(e=>(0,q.jsx)(ve,{classes:{ripple:i(s.ripple,H.ripple),rippleVisible:i(s.rippleVisible,H.rippleVisible),ripplePulsate:i(s.ripplePulsate,H.ripplePulsate),child:i(s.child,H.child),childLeaving:i(s.childLeaving,H.childLeaving),childPulsate:i(s.childPulsate,H.childPulsate)},timeout:a.shouldReduceMotion?0:J,pulsate:e.pulsate,rippleX:e.rippleX,rippleY:e.rippleY,rippleSize:e.rippleSize,in:!e.exiting,onExited:()=>x(e.key)},e.key))})})})))()}function Z(e,t,n,r=!1){return w(i=>(n&&n(i),r||e[t](i),!0))}var Q,xe,Se,Ce,we;function Te(){return(Te=e((()=>{Q=t(n(),1),r(),y(),p(),v(),x(),re(),F(),de(),be(),j(),xe=f(),Se=e=>{let{disabled:t,focusVisible:n,focusVisibleClassName:r,suppressFocusVisible:i,classes:a}=e,o=h({root:[`root`,t&&`disabled`,n&&!i&&`focusVisible`]},ae,a);return n&&!i&&r&&(o.root+=` ${r}`),o},Ce=m(`button`,{name:`MuiButtonBase`,slot:`Root`})(_(({theme:e})=>({display:`inline-flex`,alignItems:`center`,justifyContent:`center`,position:`relative`,boxSizing:`border-box`,WebkitTapHighlightColor:`transparent`,backgroundColor:`transparent`,outline:0,border:0,margin:0,borderRadius:0,padding:0,cursor:`pointer`,userSelect:`none`,verticalAlign:`middle`,MozAppearance:`none`,WebkitAppearance:`none`,textDecoration:`none`,color:`inherit`,"&::-moz-focus-inner":{borderStyle:`none`},[`&.${A.disabled}`]:{pointerEvents:`none`,cursor:`default`},"@media print":{colorAdjust:`exact`},variants:[{props:{internalDisabledThemeFocusVisible:!1},style:e.focusVisible&&{[`&.${A.focusVisible}`]:e.focusVisible}}]}))),we=Q.forwardRef(function(e,t){let n=g({props:e,name:`MuiButtonBase`}),{action:r,centerRipple:a=!1,children:o,className:s,component:c=`button`,disabled:l=!1,disableRipple:u=!1,disableTouchRipple:d=!1,focusRipple:f=!1,focusVisibleClassName:p,focusableWhenDisabled:m,suppressFocusVisible:h=!1,internalNativeButton:_,internalDisabledThemeFocusVisible:v=!1,LinkComponent:y=`a`,nativeButton:x,onBlur:ee,onClick:S,onContextMenu:te,onDragLeave:C,onFocus:T,onFocusVisible:E,onKeyDown:D,onKeyUp:O,onMouseDown:k,onMouseLeave:ne,onMouseUp:re,onTouchEnd:ae,onTouchMove:A,onTouchStart:j,tabIndex:M=0,TouchRippleProps:oe,touchRippleRef:se,type:N,...P}=n,F=!!(P.href||P.to),ue=!!P.formAction,I=c;I===`button`&&F&&(I=y);let L=typeof I==`string`?I===`button`:_??!1,de=x??L,R=le(),z=b(R.ref,se),[B,V]=Q.useState(!1);(l||h)&&B&&V(!1);let H=w(e=>{f&&!e.repeat&&B&&e.key===` `&&R.stop(e,()=>{R.start(e)})}),U=w(e=>{f&&e.key===` `&&B&&!e.defaultPrevented&&R.stop(e,()=>{R.pulsate(e)})}),{getButtonProps:W,rootRef:G}=ce({nativeButton:de,nativeButtonProp:x,internalNativeButton:L,allowInferredHostMismatch:F||typeof I==`string`,disabled:l,type:N,hasFormAction:ue,tabIndex:M,onBeforeKeyDown:H,onBeforeKeyUp:U}),{onClick:fe,onKeyDown:K,onKeyUp:q,...J}=W({onClick:S,onKeyDown:D,onKeyUp:O});Q.useImperativeHandle(r,()=>({focusVisible:()=>{V(!0),G.current.focus()}}),[G]);let Y=R.shouldMount&&!u&&!l;Q.useEffect(()=>{B&&f&&!u&&R.pulsate()},[u,f,B,R]);let X=Z(R,`start`,k,d),pe=Z(R,`stop`,te,d),me=Z(R,`stop`,C,d),he=Z(R,`stop`,re,d),ge=Z(R,`stop`,e=>{B&&e.preventDefault(),ne&&ne(e)},d),_e=Z(R,`start`,j,d),ve=Z(R,`stop`,ae,d),be=Z(R,`stop`,A,d),we=Z(R,`stop`,e=>{ie(e.target)||V(!1),ee&&ee(e)},!1),Te=w(e=>{G.current||=e.currentTarget,!h&&ie(e.target)&&(V(!0),E&&E(e)),T&&T(e)}),$={};F&&($.tabIndex=l?-1:M,l&&($[`aria-disabled`]=l),$.type=N);let Ee=b(t,G),De={...n,centerRipple:a,component:c,disabled:l,disableRipple:u,disableTouchRipple:d,focusRipple:f,suppressFocusVisible:h,tabIndex:M,focusVisible:B,internalDisabledThemeFocusVisible:v},Oe=Se(De);return(0,xe.jsxs)(Ce,{as:I,className:i(Oe.root,s),ownerState:De,onBlur:we,onClick:fe,onContextMenu:pe,onFocus:Te,onKeyDown:K,onKeyUp:q,onMouseDown:X,onMouseLeave:ge,onMouseUp:he,onDragLeave:me,onTouchEnd:ve,onTouchMove:be,onTouchStart:_e,ref:Ee,...F?$:J,...P,children:[o,Y?(0,xe.jsx)(ye,{ref:z,center:a,...oe}):null]})})})))()}export{j as i,Te as n,A as r,we as t};