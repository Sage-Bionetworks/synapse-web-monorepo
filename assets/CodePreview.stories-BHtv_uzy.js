import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{bt as t,wt as n}from"./synapse-client-iM21WtMX.js";import{n as r,t as i}from"./mockFilePreviews-Cp87NNZb.js";import{n as a,t as o}from"./filePreviewHandlers-Cu9PbpQ3.js";import{n as s,t as c}from"./CodePreview-DM-OCzYH.js";var l,u,d,f,p,m;function h(){return(h=e((()=>{r(),a(),n(),s(),l=i(`analysis.py`,`text/x-python`,`import pandas as pd


def summarize(path: str) -> pd.DataFrame:
    """Summarize the numeric columns of a CSV file."""
    frame = pd.read_csv(path)
    return frame.describe()


if __name__ == "__main__":
    print(summarize("measurements.csv"))
`),u=i(`workflow.cwl`,`application/octet-stream`,`cwlVersion: v1.2
class: CommandLineTool
baseCommand: echo
inputs:
  message:
    type: string
    inputBinding:
      position: 1
outputs: []
`),d={title:`Synapse/FilePreview/CodePreview`,component:c,parameters:{stack:`mock`,msw:{handlers:{file:o(t,[l.previewFile,u.previewFile])}}},args:l.rendererProps},f={},p={args:u.rendererProps},m=[`Python`,`Workflow`]})))()}h();export{f as Python,p as Workflow,m as __namedExportsOrder,d as default};