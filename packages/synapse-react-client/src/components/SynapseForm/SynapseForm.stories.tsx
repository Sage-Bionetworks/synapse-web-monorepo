import contribReqFormNavSchema from '@/mocks/contribReqFormNavSchema.json'
import contribReqFormSchema from '@/mocks/contribReqFormSchema.json'
import contribReqFormUiSchema from '@/mocks/contribReqFormUiSchema.json'
import drugToolFormNavSchema from '@/mocks/drugToolFormNavSchema.json'
import drugToolFormSchema from '@/mocks/drugToolFormSchema.json'
import drugToolFormUiSchema from '@/mocks/drugToolFormsUiSchema.json'
import {
  mockFormData,
  mockFormSchema,
  mockNavSchema,
  mockUiSchema,
} from '@/mocks/mock_drug_tool_data'
import $RefParser from '@apidevtools/json-schema-ref-parser'
import { UiSchema } from '@rjsf/utils'
import { Meta, StoryObj } from '@storybook/react-vite'
import { cloneDeep } from 'lodash-es'
import { fn } from 'storybook/test'
import SynapseForm, { IFormData, SynapseFormProps } from './SynapseForm'
import { FormSchema } from './types'

type SynapseFormStoryArgs = {
  /** The form JSON schema, which may contain `$ref`s; SynapseFormWrapper dereferences it before rendering. */
  rawSchema: object
  uiSchema: UiSchema
  navSchema: SynapseFormProps['navSchema']
  formData: IFormData
  formTitle: string
  formClass: string
  isWizardMode?: boolean
  isSubmitted?: boolean
  onSave: (formData: IFormData) => void
  onSubmit: (formData: IFormData) => void
}

/** Renders SynapseForm inside the same wrapper markup as SynapseFormWrapper, with a dereferenced schema. */
const meta: Meta<SynapseFormStoryArgs> = {
  title: 'Synapse/SynapseForm',
  parameters: { withRouter: true },
  loaders: [
    async ({ args }) => ({
      schema: await $RefParser.dereference(
        cloneDeep(args.rawSchema as Record<string, unknown>),
      ),
    }),
  ],
  render: ({ rawSchema, ...args }, { loaded }) => (
    <div className={`theme-${args.formClass}`}>
      <div className="SRC-ReactJsonForm">
        <SynapseForm {...args} schema={loaded.schema as FormSchema} />
      </div>
    </div>
  ),
  args: {
    formTitle: 'Your Submission',
    formClass: 'drug-upload-tool',
    onSave: fn(),
    onSubmit: fn(),
  },
}
export default meta
type Story = StoryObj<SynapseFormStoryArgs>

/** The drug upload tool configuration used by the STOP-AD portal, as a new submission. */
export const StopADNewSubmission: Story = {
  args: {
    rawSchema: drugToolFormSchema,
    uiSchema: drugToolFormUiSchema as UiSchema,
    navSchema: drugToolFormNavSchema,
    formData: { metadata: {} },
  },
}

/** A previously saved submission, which is validated when it loads. */
export const SavedSubmission: Story = {
  args: {
    rawSchema: mockFormSchema,
    uiSchema: mockUiSchema as UiSchema,
    navSchema: mockNavSchema,
    formData: mockFormData as unknown as IFormData,
  },
}

export const Submitted: Story = {
  args: {
    ...SavedSubmission.args,
    isSubmitted: true,
  },
}

/** The AD Knowledge Portal's contribution request, which steps through the form as a wizard. */
export const ADContributionRequestWizard: Story = {
  args: {
    rawSchema: contribReqFormSchema,
    uiSchema: contribReqFormUiSchema as UiSchema,
    navSchema: contribReqFormNavSchema,
    formData: { metadata: {} },
    formTitle: 'Your Contribution Request',
    formClass: 'contribution-request',
    isWizardMode: true,
  },
}
