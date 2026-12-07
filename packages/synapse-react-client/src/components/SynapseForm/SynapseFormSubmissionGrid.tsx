import { ReactComponent as NoSubmissionsIcon } from '@/assets/icons/json-form-tool-no-submissions.svg'
import WideButton from '@/components/styled/WideButton'

import SynapseClient from '@/synapse-client'
import { useSynapseContext } from '@/utils'
import { SRC_SIGN_IN_CLASS } from '@/utils/SynapseConstants'
import DeleteTwoToneIcon from '@mui/icons-material/DeleteTwoTone'
import PhoneTwoToneIcon from '@mui/icons-material/PhoneTwoTone'
import {
  Box,
  Button,
  IconButton,
  Link,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import {
  FormData,
  ListRequest,
  ListResponse,
  StatusEnum,
} from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import calendar from 'dayjs/plugin/calendar'
import { Component } from 'react'
import { ConfirmationDialog } from '../ConfirmationDialog/ConfirmationDialog'
import WarningDialog from './WarningDialog'

dayjs.extend(calendar)
/**
 * TODO: SWC-5612 - Replace token prop with SynapseContext.accessToken
 *
 * This wasn't done because Enzyme's shallow renderer is not currently
 * compatible with the `contextType` field in the React 16+ context API.
 *
 * This can be fixed by rewriting tests to not rely on the shallow renderer.
 *
 * See here: https://github.com/enzymejs/enzyme/issues/1553
 */

export type SynapseFormSubmissionGridProps = {
  token?: string
  isAuthenticated?: boolean
  formGroupId: string
  pathpart: string
  formClass?: string
  itemNoun: string
}

type FileListType = 'IN_PROGRESS' | 'SUBMITTED'

type SynapseFormSubmissionGridState = {
  inProgress: {
    fileList: FormData[]
    nextPageToken?: string
  }
  submitted: {
    fileList: FormData[]
    nextPageToken?: string
  }
  isLoading: boolean
  isShowInfoModal: boolean
  modalContext?: { action: (...args: any[]) => void; arguments: any[] }
}

class InternalSynapseFormSubmissionGrid extends Component<
  SynapseFormSubmissionGridProps,
  SynapseFormSubmissionGridState
> {
  modalTitle = 'Trash Submission?'
  listingText = {
    inProgress: {
      subhead: 'In Progress',
      noRecords: `You don't have submissions in progress`,
    },
    submitted: {
      subhead: 'Submitted',
      noRecords: `You don't have anything submitted`,
    },
  }
  modalCopy = (
    <>
      <p>
        This submission is currently incomplete and has not been submitted. If
        you trash this submission, you won&apos;t be able to recover the data.
      </p>
      <p>Are you sure you want to trash this submission?</p>
    </>
  )
  static requestFilter = {
    IN_PROGRESS: [StatusEnum.WAITING_FOR_SUBMISSION],
    SUBMITTED: [
      StatusEnum.SUBMITTED_WAITING_FOR_REVIEW,
      StatusEnum.ACCEPTED,
      StatusEnum.REJECTED,
    ],
  }

  constructor(props: SynapseFormSubmissionGridProps) {
    super(props)
    this.state = {
      isLoading: true,
      isShowInfoModal: false,
      inProgress: {
        fileList: [],
      },
      submitted: {
        fileList: [],
      },
    }
  }

  componentDidMount() {
    this.refresh(this.props.isAuthenticated)
  }

  componentDidUpdate(prevProps: SynapseFormSubmissionGridProps) {
    const shouldUpdate = this.props.token !== prevProps.token
    if (shouldUpdate) {
      this.refresh(this.props.isAuthenticated)
    }
  }

  async refresh(isAuthenticated?: boolean) {
    if (isAuthenticated) {
      await this.getUserFileListing().catch(error => {
        this.onError(error)
      })
    }
  }

  getTypeFileListing = async (
    filter: StatusEnum[],
    nextPageToken?: string,
  ): Promise<{ fileList: FormData[]; nextPageToken?: string }> => {
    this.setState({
      isLoading: true,
    })
    const token = this.props.token
    const groupId = this.props.formGroupId
    try {
      const cleanUpName = (item: FormData): FormData => {
        item = {
          ...item,
          name: item.name.replace('.json', ''),
        }
        return item
      }
      const request: ListRequest = {
        filterByState: filter,
        groupId,
        nextPageToken: nextPageToken,
      }

      const response: ListResponse = await SynapseClient.listFormData(
        request,
        token,
      )
      const fileList = response.page
        ? response.page.map(item => cleanUpName(item))
        : []

      return {
        fileList,
        nextPageToken: response.nextPageToken,
      }
    } catch (error) {
      this.onError(error)
      throw error
    } finally {
      this.setState({
        isLoading: false,
      })
    }
  }

  getMore = async (fileListType: FileListType, nextPageToken: string) => {
    const statusList =
      fileListType === 'SUBMITTED'
        ? InternalSynapseFormSubmissionGrid.requestFilter.SUBMITTED
        : InternalSynapseFormSubmissionGrid.requestFilter.IN_PROGRESS
    const result = await this.getTypeFileListing(statusList, nextPageToken)
    if (fileListType === 'SUBMITTED') {
      this.setState(prevState => ({
        submitted: {
          fileList: [...prevState.submitted.fileList, ...result.fileList],
          nextPageToken: result.nextPageToken,
        },
      }))
    } else {
      this.setState(prevState => ({
        inProgress: {
          fileList: [...prevState.inProgress.fileList, ...result.fileList],
          nextPageToken: result.nextPageToken,
        },
      }))
    }
  }

  getUserFileListing = async (): Promise<void> => {
    const inProgress = await this.getTypeFileListing(
      InternalSynapseFormSubmissionGrid.requestFilter.IN_PROGRESS,
      this.state.inProgress.nextPageToken,
    )
    const submitted = await this.getTypeFileListing(
      InternalSynapseFormSubmissionGrid.requestFilter.SUBMITTED,
      this.state.submitted.nextPageToken,
    )

    this.setState({
      inProgress: inProgress,
      submitted: submitted,
    })
  }
  onError = (args: any) => {
    console.log(args)
  }

  deleteFile = async (token: string, formDataId: string): Promise<any> => {
    this.setState({
      isLoading: true,
      modalContext: undefined,
    })
    try {
      await SynapseClient.deleteFormData(formDataId, token)
      //await this.getUserFileListing(token, this.props.formGroupId)
      this.setState((prevState, props) => ({
        inProgress: {
          fileList: prevState.inProgress.fileList.filter(
            item => item.formDataId !== formDataId,
          ),
          nextPageToken: prevState.inProgress.nextPageToken,
        },
      }))
    } catch (error) {
      this.onError(error)
      return []
    } finally {
      this.setState({
        isLoading: false,
      })
    }
  }

  setModalConfirmationState = (token: string, formDataId: string) => {
    this.setState({
      modalContext: {
        action: (...args) => {
          this.deleteFile(args[0], args[1])
        },
        arguments: [token, formDataId],
      },
    })
  }
  /* ------------------------------------------   rendering fns  ------------------------------------------------*/

  renderLoading = (
    isAuthenticated: boolean | undefined,
    isLoading: boolean,
  ) => {
    if (isAuthenticated && isLoading) {
      return (
        <Box sx={{ textAlign: 'center' }}>
          <span>Loading&hellip;</span>
          <span style={{ marginLeft: '2px' }} className={'spinner'} />
        </Box>
      )
    } else {
      return <></>
    }
  }

  renderUnauthenticatedView = (isAuthenticated: boolean | undefined) => {
    if (isAuthenticated) {
      return <></>
    } else {
      return (
        <div className="file-grid">
          <Typography variant="h3">Your Submissions</Typography>
          <Paper
            variant="outlined"
            className="padding-full unauthenticated"
            sx={{ textAlign: 'center', bgcolor: 'var(--synapse-gray-light)' }}
          >
            <p className="padding-full">
              Please sign in or register to initiate or continue your submission
            </p>
            <WideButton
              className={`${SRC_SIGN_IN_CLASS}`}
              variant="contained"
              color="primary"
              size="large"
            >
              Sign In
            </WideButton>
          </Paper>
        </div>
      )
    }
  }

  renderSubmissionsTable = (
    fileList: FormData[],
    pathpart: string,
    formGroupId: string,
    fileListType: FileListType,
    nextPageToken?: string,
  ) => {
    if (!formGroupId) {
      this.onError('Form Group ID is undefined')
      return <></>
    }
    const isInProgress = fileListType === 'IN_PROGRESS'
    const textSource = isInProgress
      ? this.listingText.inProgress
      : this.listingText.submitted

    const subhead = <h4>{textSource.subhead}</h4>
    const tableTitleRow = isInProgress ? (
      <TableRow>
        <TableCell>Submission Name</TableCell>
        <TableCell>Edited On</TableCell>
        <TableCell></TableCell>
        <TableCell></TableCell>
      </TableRow>
    ) : (
      <TableRow>
        <TableCell>Submission Name</TableCell>
        <TableCell>Submitted On</TableCell>
        <TableCell>Status</TableCell>
        <TableCell></TableCell>
      </TableRow>
    )

    let content = (
      <Typography
        variant="h5"
        className="no-submissions padding-full"
        sx={{ textAlign: 'center' }}
      >
        {textSource.noRecords}
      </Typography>
    )
    const viewMore = nextPageToken ? (
      <Box sx={{ textAlign: 'right', paddingTop: '5px' }}>
        <Button
          variant="text"
          onClick={() => {
            this.getMore(fileListType, nextPageToken)
          }}
        >
          More...
        </Button>
      </Box>
    ) : (
      <></>
    )
    if (fileList.length > 0) {
      content = (
        <div className="file-table" key={`table${fileListType}`}>
          <Table>
            <TableHead>{tableTitleRow}</TableHead>
            <TableBody>
              {fileList.map((dataFileRecord, key) => {
                if (isInProgress) {
                  return (
                    <TableRow
                      key={`${dataFileRecord.formDataId}-${key}-${fileListType}`}
                    >
                      <TableCell>
                        <Link
                          href={`${pathpart}?formGroupId=${formGroupId}&formDataId=${dataFileRecord.formDataId}&dataFileHandleId=${dataFileRecord.dataFileHandleId}`}
                        >
                          {dataFileRecord.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {dayjs(dataFileRecord.modifiedOn).calendar()}
                      </TableCell>
                      <TableCell>&nbsp;</TableCell>
                      <TableCell align="right">
                        <IconButton
                          aria-label="delete"
                          color="primary"
                          onClick={() =>
                            this.setModalConfirmationState(
                              this.props.token!,
                              dataFileRecord.formDataId,
                            )
                          }
                        >
                          <DeleteTwoToneIcon />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  )
                } else {
                  return (
                    <TableRow key={`${dataFileRecord.formDataId}-${key}`}>
                      <TableCell>
                        <Link
                          href={`${pathpart}?formGroupId=${formGroupId}&formDataId=${dataFileRecord.formDataId}&dataFileHandleId=${dataFileRecord.dataFileHandleId}&submitted=1`}
                        >
                          {dataFileRecord.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {dayjs(dataFileRecord.modifiedOn).calendar()}
                      </TableCell>
                      <TableCell>
                        {dataFileRecord.submissionStatus.state}
                      </TableCell>
                      <TableCell align="right">
                        <IconButton
                          color="primary"
                          aria-label="information"
                          onClick={() =>
                            this.setState({ isShowInfoModal: true })
                          }
                        >
                          <PhoneTwoToneIcon />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  )
                }
              })}
            </TableBody>
          </Table>
          {viewMore}
        </div>
      )
    }
    return (
      <div key={`grid-${fileListType}`}>
        {subhead} {content}
      </div>
    )
  }

  renderSubmissionsTables = (
    inProgress: { fileList: FormData[]; nextPageToken?: string },
    submitted: { fileList: FormData[]; nextPageToken?: string },
    pathpart: string,
    formGroupId: string,
  ) => {
    if (inProgress.fileList.length === 0 && submitted.fileList.length === 0) {
      return (
        <Box sx={{ textAlign: 'center' }}>
          <NoSubmissionsIcon title="no submissions" />
          <p className="padding-full">You have no submissions</p>
        </Box>
      )
    } else {
      return [
        this.renderSubmissionsTable(
          inProgress.fileList,
          pathpart,
          formGroupId,
          'IN_PROGRESS',
          inProgress.nextPageToken,
        ),

        this.renderSubmissionsTable(
          submitted.fileList,
          pathpart,
          formGroupId,
          'SUBMITTED',
          submitted.nextPageToken,
        ),
      ]
    }
  }

  render() {
    return (
      <div className={`theme-${this.props.formClass}`}>
        <div className="SRC-ReactJsonForm">
          {this.renderLoading(this.props.isAuthenticated, this.state.isLoading)}
          {this.renderUnauthenticatedView(this.props.isAuthenticated)}

          {this.props.isAuthenticated && !this.state.isLoading && (
            <div className="file-grid ">
              <Typography variant="h3">Your Submissions</Typography>
              <Paper
                variant="outlined"
                className="padding-full"
                sx={{ bgcolor: 'var(--synapse-gray-light)' }}
              >
                {this.renderSubmissionsTables(
                  this.state.inProgress,
                  this.state.submitted,
                  this.props.pathpart,
                  this.props.formGroupId,
                )}

                <Box
                  sx={{
                    textAlign: 'center',
                  }}
                >
                  <WideButton
                    variant="contained"
                    color="primary"
                    sx={{
                      padding: '0.75rem 1.5rem',
                    }}
                    href={`${this.props.pathpart}?formGroupId=${this.props.formGroupId}`}
                  >
                    Add new {this.props.itemNoun}
                  </WideButton>
                </Box>
              </Paper>
            </div>
          )}
          {this.state.modalContext && (
            <WarningDialog
              className={`theme-${this.props.formClass}`}
              open={this.state.modalContext !== undefined}
              title={this.modalTitle}
              content={this.modalCopy}
              onConfirmCallbackArgs={this.state.modalContext.arguments}
              onCancel={() => this.setState({ modalContext: undefined })}
              onConfirm={(token: string, formDataId: string) =>
                this.deleteFile(token, formDataId)
              }
            />
          )}
          <ConfirmationDialog
            open={this.state.isShowInfoModal}
            title="More Information"
            content={
              <>
                Please <Link href="mailto:ModelAD@iu.edu">contact us</Link> for
                more information about your submission
              </>
            }
            className={`theme-${this.props.formClass}`}
            hasCloseButton={false}
            hasCancelButton={false}
            confirmButtonProps={{
              color: 'success',
            }}
            onCancel={() => this.setState({ isShowInfoModal: false })}
            onConfirm={() => this.setState({ isShowInfoModal: false })}
          />
        </div>
      </div>
    )
  }
}

export function SynapseFormSubmissionGrid(
  props: SynapseFormSubmissionGridProps,
) {
  const { accessToken, isAuthenticated } = useSynapseContext()
  return (
    <InternalSynapseFormSubmissionGrid
      {...props}
      token={accessToken}
      isAuthenticated={isAuthenticated}
    />
  )
}

export default SynapseFormSubmissionGrid
