import { useState } from 'react'
import { Tooltip } from '@mui/material'
import IconSvg from '../IconSvg/IconSvg'
import { ProgrammaticInstructionsModal } from '../ProgrammaticInstructionsModal/ProgrammaticInstructionsModal'
import { TOOLTIP_DELAY_SHOW } from '../SynapseTable/SynapseTableConstants'
import { getFileProgrammaticDownloadCode } from '../ProgrammaticInstructionsModal/programmaticDownloadCode'

type DirectProgrammaticDownloadProps = {
  entityId: string
  version?: number
}

function DirectProgrammaticDownload({
  entityId,
  version,
}: DirectProgrammaticDownloadProps) {
  const [isShowingModal, setIsShowingModal] = useState<boolean>(false)

  return (
    <>
      <Tooltip
        title="Programmatic download options"
        enterNextDelay={TOOLTIP_DELAY_SHOW}
        placement="left"
      >
        <span>
          <button
            className={'btn-download-icon'}
            onClick={() => setIsShowingModal(true)}
          >
            <IconSvg icon="code" />
          </button>
        </span>
      </Tooltip>
      {isShowingModal && (
        <ProgrammaticInstructionsModal
          show={true}
          onClose={() => setIsShowingModal(false)}
          title="Download Programmatically"
          {...getFileProgrammaticDownloadCode(entityId, version)}
        />
      )}
    </>
  )
}

export default DirectProgrammaticDownload
