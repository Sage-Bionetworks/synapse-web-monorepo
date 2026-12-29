export const FILE_PROGRAMMATIC_OPTIONS_TITLE = 'Programmatic Download Options'
export const CONTAINER_PROGRAMMATIC_OPTIONS_TITLE = 'Download Options'
export const PROGRAMMATIC_OPTIONS_HELP_MARKDOWN =
  'Synapse is built on a number of RESTful web APIs that allow users to interact with the system via a number of clients. The [Synapse API documentation](https://help.synapse.org/docs/API-Clients-and-Documentation.1985446128.html) is available online.'
export const PROGRAMMATIC_OPTIONS_HELP_URL =
  'https://help.synapse.org/docs/Installing-Synapse-API-clients.1985249668.html'

export const PYTHON_CLIENT_IMPORT_AND_LOGIN = `import synapseclient
syn = synapseclient.Synapse()
syn.login(authToken="YOUR_TOKEN_HERE")`

export const R_CLIENT_IMPORT_AND_LOGIN = `library(synapser)
synLogin(authToken="YOUR_TOKEN_HERE")`

export type ProgrammaticDownloadCode = {
  pythonCode: string
  rCode: string
  cliCode: string
}

/**
 * Client code that downloads one file.
 * @param versionNumber the version to download; omit for the latest version
 */
export function getFileProgrammaticDownloadCode(
  entityId: string,
  versionNumber?: number,
): ProgrammaticDownloadCode {
  // Python and R take the version as the same keyword argument
  const clientVersionArgument =
    versionNumber === undefined ? '' : `, version=${versionNumber}`
  const cliVersionArgument =
    versionNumber === undefined ? '' : ` --version ${versionNumber}`
  return {
    pythonCode: `${PYTHON_CLIENT_IMPORT_AND_LOGIN}

# Obtain a pointer and download the data
${entityId} = syn.get(entity='${entityId}'${clientVersionArgument})

# Get the path to the local copy of the data file
filepath = ${entityId}.path`,
    rCode: `${R_CLIENT_IMPORT_AND_LOGIN}

# Obtain a pointer and download the data
${entityId} <- synGet(entity='${entityId}'${clientVersionArgument})`,
    cliCode: `synapse get ${entityId}${cliVersionArgument}`,
  }
}

/** Client code that downloads every file in a project or folder, recursively. */
export function getContainerProgrammaticDownloadCode(
  entityId: string,
): ProgrammaticDownloadCode {
  return {
    pythonCode: `import synapseclient
import synapseutils

syn = synapseclient.Synapse()
syn.login(authToken="YOUR_TOKEN_HERE")
files = synapseutils.syncFromSynapse(syn, '${entityId}')`,
    rCode: `library(synapser)
library(synapserutils)

synLogin(authToken="YOUR_TOKEN_HERE")
files <- synapserutils::syncFromSynapse('${entityId}')`,
    cliCode: `synapse get -r ${entityId}`,
  }
}
