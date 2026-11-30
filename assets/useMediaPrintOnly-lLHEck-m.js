import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{t}from"./react-DNOQmUAz.js";function n(){let e=`printable`,t=`noPrint`;return(0,r.useEffect)(()=>{let n=document.createElement(`style`);return n.innerHTML=`@media print {
    * {
        visibility: hidden;
    }

    .${e} {
        visibility: visible;
        position: absolute;
        top: 0;
        left: 0;
    }

    .${e} * {
        visibility: visible;
    }
    
    .${e} .${t} {
        display: none;
        visibility: hidden;
    }
    
    .${e} .${t} * {
        display: none;
        visibility: hidden;
    }
}`,document.head.append(n),()=>{n.remove()}},[]),{visibleOnPrintClassName:e,hiddenOnPrintClassName:t}}var r;function i(){return(i=e((()=>{r=t()})))()}export{n,i as t};