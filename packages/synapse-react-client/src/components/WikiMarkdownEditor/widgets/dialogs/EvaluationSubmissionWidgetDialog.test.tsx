import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { screen } from '@testing-library/react'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import EvaluationSubmissionWidgetDialog, {
  EVALUATION_SUBMISSION_ERRORS,
} from './EvaluationSubmissionWidgetDialog'
import {
  FAKE_FINDER_CONFIRM_BUTTON_NAME,
  fakeEntityFinder,
  renderWikiWidgetDialog,
} from './wikiWidgetDialogTestUtils'
import { FILE_ENTITY_TYPES } from './WikiWidgetEntityFinder'

vi.mock(import('./WikiWidgetEntityFinder'), async importOriginal => ({
  ...(await importOriginal()),
  WikiWidgetEntityFinder: (await import('./wikiWidgetDialogTestUtils'))
    .FakeWikiWidgetEntityFinder,
}))

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(EvaluationSubmissionWidgetDialog, {
    wikiPage: {
      ownerObjectId: '1',
      ownerObjectType: ObjectType.EVALUATION,
      wikiPageId: '2',
    },
    ...props,
  })

const FORM_PARAMS = {
  formContainerId: 'syn10',
  jsonSchemaId: 'syn11',
  uiSchemaId: 'syn12',
}

describe('EvaluationSubmissionWidgetDialog', () => {
  beforeEach(() => fakeEntityFinder.reset())

  it('writes a button for a single evaluation queue', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: 'Submit to Evaluation Queue' }),
    ).toBeVisible()
    expect(
      screen.getByRole('radio', { name: 'Challenge Queue(s)' }),
    ).toBeChecked()
    await user.click(
      screen.getByRole('radio', { name: 'Single Evaluation Queue' }),
    )
    await user.type(screen.getByLabelText('Evaluation Queue ID'), '9614271')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${evalsubmit?buttonText=Submit to challenge&evaluationId=9614271&unavailableMessage=Join the team to submit to the challenge}',
    )
  })

  it('edits a challenge form submission, keeping unknown params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        projectId: 'syn5',
        ...FORM_PARAMS,
        buttonText: 'Submit!',
        legacy: 'x',
      },
    })
    expect(screen.getByLabelText('Challenge Project')).toHaveValue('syn5')
    expect(
      screen.getByRole('radio', {
        name: 'User to fill out a form and submit their answers',
      }),
    ).toBeChecked()
    expect(
      screen.getByLabelText('Parent Container (Project/Folder)'),
    ).toHaveValue('syn10')
    expect(screen.getByLabelText('JSON Schema file')).toHaveValue('syn11')
    expect(screen.getByLabelText('UI Schema file')).toHaveValue('syn12')
    expect(screen.getByLabelText('Button text')).toHaveValue('Submit!')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${evalsubmit?projectId=syn5&formContainerId=syn10&jsonSchemaId=syn11&uiSchemaId=syn12&buttonText=Submit!&legacy=x&unavailableMessage=Join the team to submit to the challenge}',
    )
  })

  it('removes the params of the options not chosen, and keeps the legacy type', async () => {
    const { onApply, user } = renderDialog({
      widgetType: 'joinevaluation',
      initialParams: {
        projectId: 'syn5',
        ...FORM_PARAMS,
        unavailableMessage: 'Closed',
      },
    })
    expect(screen.getByRole('dialog', { name: 'Widget' })).toBeVisible()
    await user.click(
      screen.getByRole('radio', { name: 'Single Evaluation Queue' }),
    )
    await user.type(screen.getByLabelText('Evaluation Queue ID'), '42')
    await user.click(
      screen.getByRole('radio', {
        name: 'User to submit a Synapse Entity (e.g. a File) that they have created',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${joinevaluation?unavailableMessage=Closed&buttonText=Submit to challenge&evaluationId=42}',
    )
  })

  it.each([
    [
      'a new widget has no challenge project',
      {},
      EVALUATION_SUBMISSION_ERRORS.challengeProject,
    ],
    [
      'an empty evaluationId selects the single queue, which needs an ID',
      { evaluationId: '' },
      EVALUATION_SUBMISSION_ERRORS.evaluationQueueId,
    ],
    [
      'an empty formContainerId selects the form, which needs a container',
      { projectId: 'syn5', formContainerId: '' },
      EVALUATION_SUBMISSION_ERRORS.formContainer,
    ],
    [
      'a form needs a JSON schema',
      { projectId: 'syn5', formContainerId: 'syn10' },
      EVALUATION_SUBMISSION_ERRORS.jsonSchema,
    ],
    [
      'a form needs a UI schema',
      { projectId: 'syn5', formContainerId: 'syn10', jsonSchemaId: 'syn11' },
      EVALUATION_SUBMISSION_ERRORS.uiSchema,
    ],
  ])(
    '%s: shows the error and stays open',
    async (_rule, initialParams, message) => {
      const { onApply, user } = renderDialog({ initialParams })
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(screen.getByRole('alert')).toHaveTextContent(message)
      expect(onApply).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeVisible()
    },
  )

  it('edits a widget with both IDs as a single queue, dropping the project', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { projectId: 'syn5', evaluationId: '7' },
    })
    expect(
      screen.getByRole('radio', { name: 'Single Evaluation Queue' }),
    ).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${evalsubmit?evaluationId=7&buttonText=Submit to challenge&unavailableMessage=Join the team to submit to the challenge}',
    )
  })

  it('fills in the challenge project from the project finder, in the default queue type', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Find Project' }))
    expect(screen.getByRole('dialog', { name: 'Find Project' })).toBeVisible()
    expect(fakeEntityFinder.props).toMatchObject({
      promptCopy: 'Find a Project to create a submission button',
      selectMultiple: false,
      selectableTypes: [EntityType.project],
      versionSelection: VersionSelectionType.DISALLOWED,
      initialScope: FinderScope.ALL_PROJECTS,
      initialContainer: 'root',
    })
    fakeEntityFinder.selection = [{ targetId: 'syn9' }]
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    expect(screen.getByLabelText('Challenge Project')).toHaveValue('syn9')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${evalsubmit?buttonText=Submit to challenge&projectId=syn9&unavailableMessage=Join the team to submit to the challenge}',
    )
  })

  it('keeps the project when the finder confirms nothing', async () => {
    const { user } = renderDialog({ initialParams: { projectId: 'syn5' } })
    await user.click(screen.getByRole('button', { name: 'Find Project' }))
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    expect(screen.getByLabelText('Challenge Project')).toHaveValue('syn5')
    expect(screen.queryByRole('dialog', { name: 'Find Project' })).toBeNull()
  })

  it.each([
    {
      label: 'Parent Container (Project/Folder)',
      button: 'Find Container',
      buttonIndex: 0,
      param: 'formContainerId',
      selectableTypes: [EntityType.project, EntityType.folder],
    },
    {
      label: 'JSON Schema file',
      button: 'Find File',
      buttonIndex: 0,
      param: 'jsonSchemaId',
      selectableTypes: FILE_ENTITY_TYPES,
    },
    {
      label: 'UI Schema file',
      button: 'Find File',
      buttonIndex: 1,
      param: 'uiSchemaId',
      selectableTypes: FILE_ENTITY_TYPES,
    },
  ])(
    'fills in the $label from a finder that opens outside the project',
    async ({ label, button, buttonIndex, param, selectableTypes }) => {
      const { onApply, user } = renderDialog({
        initialParams: { projectId: 'syn5', ...FORM_PARAMS },
      })
      await user.click(
        screen.getAllByRole('button', { name: button })[buttonIndex],
      )
      expect(fakeEntityFinder.props).toMatchObject({
        selectableTypes,
        opensInProject: false,
        versionSelection: VersionSelectionType.DISALLOWED,
      })
      expect(fakeEntityFinder.props?.initialScope).toBeUndefined()
      fakeEntityFinder.selection = [{ targetId: 'syn99' }]
      await user.click(
        screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
      )
      expect(screen.getByLabelText(label)).toHaveValue('syn99')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      const expected = { ...FORM_PARAMS, [param]: 'syn99' }
      expect(onApply).toHaveBeenCalledWith(
        `\${evalsubmit?projectId=syn5&formContainerId=${expected.formContainerId}&jsonSchemaId=${expected.jsonSchemaId}&uiSchemaId=${expected.uiSchemaId}&buttonText=Submit to challenge&unavailableMessage=Join the team to submit to the challenge}`,
      )
    },
  )

  it('cancels', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
