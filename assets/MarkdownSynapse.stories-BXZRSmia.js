import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{U as t,t as n}from"./dist-Ds8zUrYM.js";import{r,t as i}from"./MarkdownSynapse-o_sbJaJa.js";var a,o,s,c,l,u,d,f,p,m,h,g,_,v,y,b,x,S;function C(){return(C=e((()=>{r(),n(),{fn:a}=__STORYBOOK_MODULE_TEST__,o={title:`Markdown/MarkdownSynapse`,component:i,args:{onMarkdownProcessingDone:a()}},s={args:{markdown:`*markdown* given to the **component**`}},c={args:{markdown:`Inline code such as \`synapse get\` has no copy button.

\`\`\`python
import synapseclient

syn = synapseclient.login()
entity = syn.get("syn123", downloadLocation="./a/very/long/path/that/scrolls/horizontally/under/the/copy/button")
\`\`\`

    # indented code block
    synapse get syn123

1. Code nested in a list:

   \`\`\`
   pip install synapseclient
   \`\`\`

<pre>raw HTML pre block</pre>
`}},l={parameters:{chromatic:{viewports:[500,1200]}},args:{markdown:`{row}
{column width=6}
**Left column.** Columns sit side by side from the \`sm\` breakpoint, and stack below it.
{column}
{column width=6}
**Right column.**

> A quote in a column
{column}
{row}

<div class="row"><div class="col-xs-4">col-xs-4</div><div class="col-xs-8">col-xs-8</div></div>
`}},u={args:{ownerId:`syn12666371`,wikiId:`585317`,loadingSkeletonRowCount:20}},d={args:{ownerId:`9602704`,wikiId:void 0,objectType:t.ACCESS_REQUIREMENT},parameters:{stack:`development`}},f={args:{ownerId:`syn18142975`}},p={args:{markdown:`Button link demo 


\${buttonlink?text=Align%20Left&align=left} 


\${buttonlink?text=Align%20Right&align=right} 


\${buttonlink?text=Align%20Center&align=center} 


\${buttonlink?text=Highlight&highlight=true} 


Some text before the inline button \${buttonlink?text=Highlight&highlight=true} 


Links to synapse: 

\${buttonlink?text=This%20Button%20Links%20to%20Synapse&url=https://synapse.org/}
  `}},m={args:{markdown:`Note: you must be signed in to see this image
\${image?synapseId=syn36695878}`}},h={args:{markdown:'${plot?query=select "id"%2C "createdOn" from syn23567477&title=&type=BAR&barmode=GROUP&horizontal=false&showlegend=true}'}},g={args:{markdown:`# Synapse Table

Modify the markdown control to change the parameters

\${synapsetable?query=SELECT %2A FROM syn26302617&showquery=false&tableonly=false}`}},_={args:{markdown:`# Provenance Graphs
Multiple start nodes
\${provenance?entityList=syn12548902%2Csyn33344762&depth=3&displayHeightPx=800&showExpand=false}
Specify the entity version
\${provenance?entityList=syn12548902%2Fversion%2F34&depth=1&displayHeightPx=500&showExpand=true}`}},v={args:{ownerId:`syn5585645`,wikiId:`493662`}},y={args:{ownerId:`syn66340468`}},b={args:{markdown:"${iduReport?accessRestrictionId=9605700}"}},x={args:{ownerId:`syn23567475`,wikiId:`621868`}},S=[`HardCodedMarkdown`,`CodeBlocks`,`GridLayout`,`WikiPage`,`RootWikiPageAccessRequirement`,`ImageDemo`,`ButtonLink`,`ImageBySynID`,`Plot`,`SynapseTable`,`MarkdownProvenanceGraph`,`HtmlRenderingTest`,`LargeHtmlFileRenderingTest`,`MarkdownIDUReport`,`ComprehensivePlainMarkdownWiki`]})))()}C();export{p as ButtonLink,c as CodeBlocks,x as ComprehensivePlainMarkdownWiki,l as GridLayout,s as HardCodedMarkdown,v as HtmlRenderingTest,m as ImageBySynID,f as ImageDemo,y as LargeHtmlFileRenderingTest,b as MarkdownIDUReport,_ as MarkdownProvenanceGraph,h as Plot,d as RootWikiPageAccessRequirement,g as SynapseTable,u as WikiPage,S as __namedExportsOrder,o as default};