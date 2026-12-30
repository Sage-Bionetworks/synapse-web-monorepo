import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{p as t,v as n}from"./PlaceUrl-D2EQvN17.js";import{n as r,t as i}from"./mockFilePreviews-DQHqgu_o.js";import{n as a,t as o}from"./filePreviewHandlers-CLGse_zE.js";import{n as s,t as c}from"./DelimitedTextPreview-B3sxbZVB.js";var l,u,d,f,p,m;function h(){return(h=e((()=>{r(),a(),n(),s(),l=i(`measurements_preview.csv`,`text/csv`,`sample,tissue,value,notes
S1,blood,0.42,
S2,brain,1.37,"replicate, batch 2"
S3,liver,0.91,low yield
`),u=i(`genes_preview.tsv`,`text/tab-separated-values`,`gene	chromosome	start
APOE	19	44905791
TREM2	6	41158506
`),d={title:`Synapse/FilePreview/DelimitedTextPreview`,component:c,parameters:{stack:`mock`,msw:{handlers:{file:o(t,[l.previewFile,u.previewFile])}}},args:{...l.rendererProps,delimiter:`,`}},f={},p={args:{...u.rendererProps,delimiter:`	`}},m=[`CommaSeparated`,`TabSeparated`]})))()}h();export{f as CommaSeparated,p as TabSeparated,m as __namedExportsOrder,d as default};