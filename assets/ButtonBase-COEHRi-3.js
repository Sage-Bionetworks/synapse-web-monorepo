import{n as e,o as t}from"./rolldown-runtime-BCiCTKAo.js";import{t as n}from"./react-DNOQmUAz.js";import{_ as r,b as i,g as a,h as o,it as s,v as c,y as l}from"./createTheme-DnZOrTMP.js";import{t as u}from"./jsx-runtime-BB9-612F.js";import{b as d,d as f,n as p,o as m,t as h}from"./DefaultPropsProvider-DN1-oflH.js";import{n as g,t as _}from"./useForkRef-Cs6VMKPo.js";import{n as v,t as y}from"./useEventCallback-BE7zlEFZ.js";import{a as ee,c as te,f as b,i as x,l as ne,n as S,o as C,r as re,s as ie}from"./useTimeout-C00rC1Z8.js";import{n as ae}from"./isFocusVisible-B4yKpSyb.js";function w(){return w=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},w.apply(null,arguments)}function T(){return(T=e((()=>{})))()}function E(e){if(e===void 0)throw ReferenceError(`this hasn't been initialised - super() hasn't been called`);return e}function D(){return(D=e((()=>{})))()}function O(e,t){var n=function(e){return t&&(0,M.isValidElement)(e)?t(e):e},r=Object.create(null);return e&&M.Children.map(e,function(e){return e}).forEach(function(e){r[e.key]=n(e)}),r}function oe(e,t){e||={},t||={};function n(n){return n in t?t[n]:e[n]}var r=Object.create(null),i=[];for(var a in e)a in t?i.length&&(r[a]=i,i=[]):i.push(a);var o,s={};for(var c in t){if(r[c])for(o=0;o<r[c].length;o++){var l=r[c][o];s[r[c][o]]=n(l)}s[c]=n(c)}for(o=0;o<i.length;o++)s[i[o]]=n(i[o]);return s}function k(e,t,n){return n[t]==null?e.props[t]:n[t]}function A(e,t){return O(e.children,function(n){return(0,M.cloneElement)(n,{onExited:t.bind(null,n),in:!0,appear:k(n,`appear`,e),enter:k(n,`enter`,e),exit:k(n,`exit`,e)})})}function j(e,t,n){var r=O(e.children),i=oe(t,r);return Object.keys(i).forEach(function(a){var o=i[a];if((0,M.isValidElement)(o)){var s=a in t,c=a in r,l=t[a],u=(0,M.isValidElement)(l)&&!l.props.in;c&&(!s||u)?i[a]=(0,M.cloneElement)(o,{onExited:n.bind(null,o),in:!0,exit:k(o,`exit`,e),enter:k(o,`enter`,e)}):!c&&s&&!u?i[a]=(0,M.cloneElement)(o,{in:!1}):c&&s&&(0,M.isValidElement)(l)&&(i[a]=(0,M.cloneElement)(o,{onExited:n.bind(null,o),in:l.props.in,exit:k(o,`exit`,e),enter:k(o,`enter`,e)}))}}),i}var M;function se(){return(se=e((()=>{M=n()})))()}var N,P,F,I;function L(){return(L=e((()=>{ne(),N=t(n()),ie(),se(),P=Object.values||function(e){return Object.keys(e).map(function(t){return e[t]})},F={component:`div`,childFactory:function(e){return e}},I=function(e){te(t,e);function t(t,n){var r=e.call(this,t,n)||this;return r.state={contextValue:{isMounting:!0},handleExited:r.handleExited.bind(E(r)),firstRender:!0},r}var n=t.prototype;return n.componentDidMount=function(){this.mounted=!0,this.setState({contextValue:{isMounting:!1}})},n.componentWillUnmount=function(){this.mounted=!1},t.getDerivedStateFromProps=function(e,t){var n=t.children,r=t.handleExited;return{children:t.firstRender?A(e,r):j(e,n,r),firstRender:!1}},n.handleExited=function(e,t){var n=O(this.props.children);e.key in n||(e.props.onExited&&e.props.onExited(t),this.mounted&&this.setState(function(t){var n=w({},t.children);return delete n[e.key],{children:n}}))},n.render=function(){var e=this.props,t=e.component,n=e.childFactory,r=b(e,[`component`,`childFactory`]),i=this.state.contextValue,a=P(this.state.children).map(n);return delete r.appear,delete r.enter,delete r.exit,t===null?N.createElement(C.Provider,{value:i},a):N.createElement(C.Provider,{value:i},N.createElement(t,r,a))},t}(N.Component),I.propTypes={},I.defaultProps=F})))()}function ce(){return z.use()}function le(){let e,t,n=new Promise((n,r)=>{e=n,t=r});return n.resolve=e,n.reject=t,n}var R,z;function B(){return(B=e((()=>{R=t(n()),x(),z=class e{static create(){return new e}static use(){let t=ee(e.create).current,[n,r]=R.useState(!1);return t.shouldMount=n,t.setShouldMount=r,R.useEffect(t.mountEffect,[n]),t}constructor(){this.ref={current:null},this.mounted=null,this.didMount=!1,this.shouldMount=!1,this.setShouldMount=null}mount(){return this.mounted||(this.mounted=le(),this.shouldMount=!0,this.setShouldMount(this.shouldMount)),this.mounted}mountEffect=()=>{this.shouldMount&&!this.didMount&&this.ref.current!==null&&(this.didMount=!0,this.mounted.resolve())};start(...e){this.mount().then(()=>this.ref.current?.start(...e))}stop(...e){this.mount().then(()=>this.ref.current?.stop(...e))}pulsate(...e){this.mount().then(()=>this.ref.current?.pulsate(...e))}}})))()}function ue(e){let{className:t,classes:n,pulsate:r=!1,rippleX:i,rippleY:a,rippleSize:o,in:s,onExited:c,timeout:u}=e,[d,f]=V.useState(!1),p=l(t,n.ripple,n.rippleVisible,r&&n.ripplePulsate),m={width:o,height:o,top:-(o/2)+a,left:-(o/2)+i},h=l(n.child,d&&n.childLeaving,r&&n.childPulsate);return!s&&!d&&f(!0),V.useEffect(()=>{if(!s&&c!=null){let e=setTimeout(c,u);return()=>{clearTimeout(e)}}},[c,s,u]),(0,H.jsx)(`span`,{className:p,style:m,children:(0,H.jsx)(`span`,{className:h})})}var V,H;function U(){return(U=e((()=>{V=t(n()),i(),H=u()})))()}var W;function G(){return(G=e((()=>{a(),W=o(`MuiTouchRipple`,[`root`,`ripple`,`rippleVisible`,`ripplePulsate`,`child`,`childLeaving`,`childPulsate`])})))()}var K,q,J,Y,X,de,fe,pe,me;function he(){return(he=e((()=>{K=t(n()),L(),i(),S(),m(),h(),U(),G(),q=u(),J=550,Y=s`
  0% {
    transform: scale(0);
    opacity: 0.1;
  }

  100% {
    transform: scale(1);
    opacity: 0.3;
  }
`,X=s`
  0% {
    opacity: 1;
  }

  100% {
    opacity: 0;
  }
`,de=s`
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(0.92);
  }

  100% {
    transform: scale(1);
  }
`,fe=f(`span`,{name:`MuiTouchRipple`,slot:`Root`})({overflow:`hidden`,pointerEvents:`none`,position:`absolute`,zIndex:0,top:0,right:0,bottom:0,left:0,borderRadius:`inherit`}),pe=f(ue,{name:`MuiTouchRipple`,slot:`Ripple`})`
  opacity: 0;
  position: absolute;

  &.${W.rippleVisible} {
    opacity: 0.3;
    transform: scale(1);
    animation-name: ${Y};
    animation-duration: ${J}ms;
    animation-timing-function: ${({theme:e})=>e.transitions.easing.easeInOut};
  }

  &.${W.ripplePulsate} {
    animation-duration: ${({theme:e})=>e.transitions.duration.shorter}ms;
  }

  & .${W.child} {
    opacity: 1;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    background-color: currentColor;
  }

  & .${W.childLeaving} {
    opacity: 0;
    animation-name: ${X};
    animation-duration: ${J}ms;
    animation-timing-function: ${({theme:e})=>e.transitions.easing.easeInOut};
  }

  & .${W.childPulsate} {
    position: absolute;
    /* @noflip */
    left: 0px;
    top: 0;
    animation-name: ${de};
    animation-duration: 2500ms;
    animation-timing-function: ${({theme:e})=>e.transitions.easing.easeInOut};
    animation-iteration-count: infinite;
    animation-delay: 200ms;
  }
`,me=K.forwardRef(function(e,t){let{center:n=!1,classes:r={},className:i,...a}=p({props:e,name:`MuiTouchRipple`}),[o,s]=K.useState([]),c=K.useRef(0),u=K.useRef(null);K.useEffect(()=>{u.current&&=(u.current(),null)},[o]);let d=K.useRef(!1),f=re(),m=K.useRef(null),h=K.useRef(null),g=K.useCallback(e=>{let{pulsate:t,rippleX:n,rippleY:i,rippleSize:a,cb:o}=e;s(e=>[...e,(0,q.jsx)(pe,{classes:{ripple:l(r.ripple,W.ripple),rippleVisible:l(r.rippleVisible,W.rippleVisible),ripplePulsate:l(r.ripplePulsate,W.ripplePulsate),child:l(r.child,W.child),childLeaving:l(r.childLeaving,W.childLeaving),childPulsate:l(r.childPulsate,W.childPulsate)},timeout:J,pulsate:t,rippleX:n,rippleY:i,rippleSize:a},c.current)]),c.current+=1,u.current=o},[r]),_=K.useCallback((e={},t={},r=()=>{})=>{let{pulsate:i=!1,center:a=n||t.pulsate,fakeElement:o=!1}=t;if(e?.type===`mousedown`&&d.current){d.current=!1;return}e?.type===`touchstart`&&(d.current=!0);let s=o?null:h.current,c=s?s.getBoundingClientRect():{width:0,height:0,left:0,top:0},l,u,p;if(a||e===void 0||e.clientX===0&&e.clientY===0||!e.clientX&&!e.touches)l=Math.round(c.width/2),u=Math.round(c.height/2);else{let{clientX:t,clientY:n}=e.touches&&e.touches.length>0?e.touches[0]:e;l=Math.round(t-c.left),u=Math.round(n-c.top)}if(a)p=Math.sqrt((2*c.width**2+c.height**2)/3),p%2==0&&(p+=1);else{let e=Math.max(Math.abs((s?s.clientWidth:0)-l),l)*2+2,t=Math.max(Math.abs((s?s.clientHeight:0)-u),u)*2+2;p=Math.sqrt(e**2+t**2)}e?.touches?m.current===null&&(m.current=()=>{g({pulsate:i,rippleX:l,rippleY:u,rippleSize:p,cb:r})},f.start(80,()=>{m.current&&=(m.current(),null)})):g({pulsate:i,rippleX:l,rippleY:u,rippleSize:p,cb:r})},[n,g,f]),v=K.useCallback(()=>{_({},{pulsate:!0})},[_]),y=K.useCallback((e,t)=>{f.clear(),e?.type===`touchend`&&m.current?(m.current(),m.current=null,f.start(0,()=>{y(e,t)})):(m.current=null,s(e=>e.length>0?e.slice(1):e),u.current=t)},[f]);return K.useImperativeHandle(t,()=>({pulsate:v,start:_,stop:y}),[v,_,y]),(0,q.jsx)(fe,{className:l(W.root,r.root,i),ref:h,...a,children:(0,q.jsx)(I,{component:null,exit:!0,children:o})})})})))()}function ge(e){return r(`MuiButtonBase`,e)}var _e;function ve(){return(ve=e((()=>{a(),c(),_e=o(`MuiButtonBase`,[`root`,`disabled`,`focusVisible`])})))()}function Z(e,t,n,r=!1){return v(i=>(n&&n(i),r||e[t](i),!0))}var Q,$,ye,be,xe;function Se(){return(Se=e((()=>{Q=t(n()),i(),m(),h(),_(),y(),B(),he(),ve(),$=u(),ye=e=>{let{disabled:t,focusVisible:n,focusVisibleClassName:r,classes:i}=e,a=d({root:[`root`,t&&`disabled`,n&&`focusVisible`]},ge,i);return n&&r&&(a.root+=` ${r}`),a},be=f(`button`,{name:`MuiButtonBase`,slot:`Root`})({display:`inline-flex`,alignItems:`center`,justifyContent:`center`,position:`relative`,boxSizing:`border-box`,WebkitTapHighlightColor:`transparent`,backgroundColor:`transparent`,outline:0,border:0,margin:0,borderRadius:0,padding:0,cursor:`pointer`,userSelect:`none`,verticalAlign:`middle`,MozAppearance:`none`,WebkitAppearance:`none`,textDecoration:`none`,color:`inherit`,"&::-moz-focus-inner":{borderStyle:`none`},[`&.${_e.disabled}`]:{pointerEvents:`none`,cursor:`default`},"@media print":{colorAdjust:`exact`}}),xe=Q.forwardRef(function(e,t){let n=p({props:e,name:`MuiButtonBase`}),{action:r,centerRipple:i=!1,children:a,className:o,component:s=`button`,disabled:c=!1,disableRipple:u=!1,disableTouchRipple:d=!1,focusRipple:f=!1,focusVisibleClassName:m,LinkComponent:h=`a`,onBlur:_,onClick:y,onContextMenu:ee,onDragLeave:te,onFocus:b,onFocusVisible:x,onKeyDown:ne,onKeyUp:S,onMouseDown:C,onMouseLeave:re,onMouseUp:ie,onTouchEnd:w,onTouchMove:T,onTouchStart:E,tabIndex:D=0,TouchRippleProps:O,touchRippleRef:oe,type:k,...A}=n,j=Q.useRef(null),M=ce(),se=g(M.ref,oe),[N,P]=Q.useState(!1);c&&N&&P(!1),Q.useImperativeHandle(r,()=>({focusVisible:()=>{P(!0),j.current.focus()}}),[]);let F=M.shouldMount&&!u&&!c;Q.useEffect(()=>{N&&f&&!u&&M.pulsate()},[u,f,N,M]);let I=Z(M,`start`,C,d),L=Z(M,`stop`,ee,d),le=Z(M,`stop`,te,d),R=Z(M,`stop`,ie,d),z=Z(M,`stop`,e=>{N&&e.preventDefault(),re&&re(e)},d),B=Z(M,`start`,E,d),ue=Z(M,`stop`,w,d),V=Z(M,`stop`,T,d),H=Z(M,`stop`,e=>{ae(e.target)||P(!1),_&&_(e)},!1),U=v(e=>{j.current||=e.currentTarget,ae(e.target)&&(P(!0),x&&x(e)),b&&b(e)}),W=()=>{let e=j.current;return e?e.tagName!==`BUTTON`&&!(e.tagName===`A`&&e.href):s&&s!==`button`},G=v(e=>{f&&!e.repeat&&N&&e.key===` `&&M.stop(e,()=>{M.start(e)}),e.target===e.currentTarget&&W()&&e.key===` `&&e.preventDefault(),ne&&ne(e),e.target===e.currentTarget&&W()&&e.key===`Enter`&&!c&&(e.preventDefault(),y&&y(e))}),K=v(e=>{f&&e.key===` `&&N&&!e.defaultPrevented&&M.stop(e,()=>{M.pulsate(e)}),S&&S(e),y&&e.target===e.currentTarget&&W()&&e.key===` `&&!e.defaultPrevented&&!c&&y(e)}),q=s;q===`button`&&(A.href||A.to)&&(q=h);let J={};if(q===`button`){let e=!!A.formAction;J.type=k===void 0&&!e?`button`:k,J.disabled=c}else!A.href&&!A.to&&(J.role=`button`),c&&(J[`aria-disabled`]=c);let Y=g(t,j),X={...n,centerRipple:i,component:s,disabled:c,disableRipple:u,disableTouchRipple:d,focusRipple:f,tabIndex:D,focusVisible:N},de=ye(X);return(0,$.jsxs)(be,{as:q,className:l(de.root,o),ownerState:X,onBlur:H,onClick:y,onContextMenu:L,onFocus:U,onKeyDown:G,onKeyUp:K,onMouseDown:I,onMouseLeave:z,onMouseUp:R,onDragLeave:le,onTouchEnd:ue,onTouchMove:V,onTouchStart:B,ref:Y,tabIndex:c?-1:D,type:k,...J,...A,children:[a,F?(0,$.jsx)(me,{ref:se,center:i,...O}):null]})})})))()}export{E as a,T as c,L as i,Se as n,D as o,I as r,w as s,xe as t};