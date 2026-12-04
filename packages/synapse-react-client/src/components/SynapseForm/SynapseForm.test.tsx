import {
  mockFormData as submissionData,
  mockFormSchema as formSchema,
  mockNavSchema as formNavSchema,
  mockUiSchema as formUiSchema,
} from '@/mocks/mock_drug_tool_data'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import $RefParser from '@apidevtools/json-schema-ref-parser'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import SynapseForm, { SynapseFormProps } from './SynapseForm'

// import { Engine } from 'json-rules-engine'

const formTitle = 'my submission'

const newFormData = {
  metadata: {
    formSchemaVersion: '01',
    uiSchemaVersion: '01',
    navSchemaVersion: '01',
  },
}

const renderComponent = async (props: SynapseFormProps) => {
  const schema = await $RefParser.dereference(props.schema)
  const _props = {
    ...props,
    schema,
  }
  const router = createMemoryRouter([
    {
      path: '/',
      element: <SynapseForm {..._props} />,
    },
  ])
  return render(<RouterProvider router={router} />, {
    wrapper: createWrapper(),
  })
}

const mock = {
  submitFn: vi.fn(() => 'ok'),
  saveFn: vi.fn(() => 'ok'),
  formRef: {
    current: {
      submit: vi.fn(() => ''),
      setState: vi.fn(() => ''),
    },
  },
}

const props: SynapseFormProps = {
  schema: formSchema,

  navSchema: formNavSchema,
  uiSchema: formUiSchema,

  formData: newFormData,
  onSubmit: mock.submitFn,
  onSave: mock.saveFn,
  formTitle: formTitle,
  isWizardMode: false,
}

// TODO: may be needed to run "todo" tests
// Engine.run = vi.fn(() => Promise.resolve('restrictions'))

/**
 * Tests in "todo" state were not migrated after removing Enzyme.
 * Please write compatible tests before modifying SynapseForm.
 * Enzyme code was left for reference, but may not be very useful as it usually directly tests class methods.
 */
describe('SynapseForm', () => {
  test('initialize for new submission', async () => {
    const { container } = await renderComponent(props)

    // The nav menu shows all items in the nav schema which
    //   - is not a child or
    //   - is a child and has an ancestor that is not a child
    // in this case, that's "In Vitro", its 2 children, and "Submit"
    expect(container.querySelectorAll('.item')).toHaveLength(4)

    // The current step should be "Naming"
    screen.getByText('Naming', { selector: '.form-title' })

    // There should be a Save button
    screen.getByRole('button', { name: 'SAVE' })

    // There should be a link to the next step "Measurements"
    screen.getByText('Measurements')
  })

  test('initialize for existing submission', async () => {
    const _props = {
      ...props,
      formData: submissionData,
    }
    const { container } = await renderComponent(_props)

    const firstNameInput =
      screen.getByLabelText<HTMLInputElement>('First Name*')
    expect(firstNameInput.value).toBe(submissionData.naming.first_name)

    // Loading a saved form validates it. The saved first name breaks a rule of the Naming step, so the nav marks it.
    await waitFor(() => {
      const namingItem = [
        ...container.querySelectorAll('.json-forms-menu .item'),
      ].find(item => item.textContent === 'Naming')
      expect(
        namingItem?.querySelector('[data-testid="ErrorOutlinedIcon"]'),
      ).not.toBeNull()
    })
  })

  describe('action tests', () => {
    test('saves the defaults the form shows before any edit', async () => {
      await renderComponent(props)

      await userEvent.click(screen.getByRole('button', { name: 'SAVE' }))

      expect(mock.saveFn).toHaveBeenCalledWith(
        expect.objectContaining({
          naming: expect.objectContaining({
            data_sharing: false,
            is_off_label: false,
          }),
        }),
      )
    })

    test('go to next step', async () => {
      await renderComponent(props)

      // The current step should be "Naming"
      screen.getByText('Naming', { selector: '.form-title' })

      // There should be a link to the next step "Measurements"
      const nextStepLink = screen.getByText('Measurements')

      await userEvent.click(nextStepLink)

      await screen.findByText(
        'Measurements',
        { selector: '.form-title' },
        { timeout: 5000 },
      )
    })

    /**
     * e.g. if you're on step 1 and the next step is step 3, test that clicking "next" on step 1 will go to step 3
     */
    test.todo('go to predetermined step')

    test.todo(
      'go to previous numerical step if not wizard',
      //  async () => {
      //     instance.nextStep = instance.state.steps[3]
      //     await instance.performAction(NavActionEnum.GO_TO_STEP, false)
      //     expect(instance.state.currentStep.id).toEqual(instance.state.steps[3].id)
      //     await instance.performAction(NavActionEnum.PREVIOUS, false)
      //     expect(instance.state.currentStep.id).toEqual(instance.state.steps[2].id)
      // }
    )

    test.todo(
      'go to previous visited step if wizard',
      // async () => {
      //     const _props = { ...props, ...{ isWizard: true } }
      //     let { instance } = await renderComponent(_props)
      //     instance.formRef = mock.formRef
      //     instance.nextStep = instance.state.steps[3]
      //     await instance.performAction(NavActionEnum.GO_TO_STEP, false)
      //     expect(instance.state.currentStep.id).toEqual(instance.state.steps[3].id)
      //     await instance.performAction(NavActionEnum.PREVIOUS, false)
      //     expect(instance.state.currentStep.id).toEqual(instance.state.steps[2].id)
      //   }
    )

    test.todo(
      'show warning when excluding a screen',
      //  async () => {
      //     instance.nextStep = instance.state.steps[4]
      //     const excludeSpy = vi.spyOn(instance, 'showExcludeStateWarningDialog')
      //     await instance.performAction(NavActionEnum.GO_TO_STEP, false)
      //     expect(instance.state.currentStep.id).toEqual(instance.state.steps[4].id)
      //     wrapper.find('.step-exclude-directions button').simulate('click')
      //     expect(excludeSpy).toHaveBeenCalled()
      //   })
      // }
    )
  })

  describe('custom validation tests', () => {
    //   let instance: any
    //   let wrapper: any
    //   const updatedData = _.cloneDeep(submissionData)
    //   updatedData['in_vivo_data'] = inVivoData.in_vivo_data
    //   beforeEach(async () => {
    //     ;({ instance, wrapper } = await renderComponent({
    //       ...props,
    //       ...{ formData: updatedData },
    //     }))
    //     instance.formRef = mock.formRef
    //   })
    test.todo(
      'check custom validation before submitting the form',
      //  async () => {
      //     const submitSpy = vi.spyOn(instance.formRef.current, 'submit')
      //     const customValidation = vi.spyOn(instance, 'runCustomValidation')
      //     instance.nextStep = instance.state.steps[3]
      //     await instance.triggerAction(NavActionEnum.GO_TO_STEP)
      //     await instance.performAction(NavActionEnum.GO_TO_STEP, false)
      //     expect(submitSpy).toHaveBeenCalled()
      //     expect(customValidation).toHaveBeenCalled()
      //   }
    )
    test.todo(
      'only run custom validation on all sections if the state is final',
      // async () => {
      //     const currentStep = instance.state.steps[instance.state.steps.length - 1]
      //     expect(currentStep.final).toBe(true)
      //     expect(currentStep.validationRules).toBeUndefined()
      //     const errors = await instance.runCustomValidation(
      //       updatedData,
      //       currentStep,
      //       instance.state.steps,
      //     )
      //     expect(errors).toHaveLength(5)
      //   }
    )
    test.todo(
      'run custom validation on a single section if the step is not final',
      // async () => {
      //     const currentStep = instance.state.steps[0]
      //     expect(currentStep.final).toBeFalsy()
      //     expect(currentStep.validationRules.length).toBe(2)
      //     const errors = await instance.runCustomValidation(
      //       updatedData,
      //       currentStep,
      //       instance.state.steps,
      //     )
      //     expect(errors).toHaveLength(1)
      //   }
    )
    test.todo(
      'should generate additional rules if the the rule is specified with [*]',
      //  async () => {
      //     const currentStep = instance.state.steps[6]
      //     expect(currentStep.final).toBeFalsy()
      //     expect(currentStep.validationRules.length).toBe(2)
      //     expect(
      //       currentStep.validationRules[0].event.params.property.indexOf('[*]'),
      //     ).not.toBe(-1)
      //     expect(
      //       currentStep.validationRules[1].event.params.property.indexOf('[*]'),
      //     ).not.toBe(-1)
      //     expect(
      //       updatedData.in_vivo_data.experiments[0].age_range.age_range_min,
      //     ).toBeGreaterThan(
      //       updatedData.in_vivo_data.experiments[0].age_range.age_range_max,
      //     )
      //     expect(
      //       updatedData.in_vivo_data.experiments[1].age_range.age_range_min,
      //     ).toBeGreaterThan(
      //       updatedData.in_vivo_data.experiments[1].age_range.age_range_max,
      //     )
      //     expect(
      //       updatedData.in_vivo_data.experiments[0].dose_range.dose_range_min,
      //     ).toBeGreaterThan(
      //       updatedData.in_vivo_data.experiments[0].dose_range.dose_range_max,
      //     )
      //     expect(
      //       updatedData.in_vivo_data.experiments[1].dose_range.dose_range_min,
      //     ).toBeGreaterThan(
      //       updatedData.in_vivo_data.experiments[1].dose_range.dose_range_max,
      //     )
      //     expect(updatedData['in_vivo_data']['experiments']).toHaveLength(2)
      //     let errors = await instance.runCustomValidation(
      //       updatedData,
      //       currentStep,
      //       instance.state.steps,
      //     )
      //     expect(errors).toHaveLength(4)
      //     updatedData.in_vivo_data.experiments[0].age_range.age_range_min = 2
      //     updatedData.in_vivo_data.experiments[0].dose_range.dose_range_min = 1
      //     errors = await instance.runCustomValidation(
      //       updatedData,
      //       currentStep,
      //       instance.state.steps,
      //     )
      //     expect(errors).toHaveLength(2)
      //     updatedData.in_vivo_data.experiments[1].age_range.age_range_min = 2
      //     updatedData.in_vivo_data.experiments[1].dose_range.dose_range_min = 1
      //     errors = await instance.runCustomValidation(
      //       updatedData,
      //       currentStep,
      //       instance.state.steps,
      //     )
      //     expect(errors).toHaveLength(0)
    )
  })
})

describe('SynapseForm payloads and errors', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const getErrorListItems = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.form-error-summary li')).map(
      li => li.textContent,
    )

  test('saves the answers entered on a step', async () => {
    await renderComponent(props)
    await userEvent.type(
      screen.getByLabelText(/^Submission Name/),
      'My Compound',
    )
    await userEvent.type(screen.getByLabelText(/^First Name/), 'Jane')
    await userEvent.type(
      screen.getByLabelText(/^Contact Email/),
      'jane@example.com',
    )
    await userEvent.click(screen.getByRole('button', { name: 'SAVE' }))

    expect(mock.saveFn).toHaveBeenCalledTimes(1)
    expect(mock.saveFn.mock.calls[0]).toMatchInlineSnapshot(`
      [
        {
          "metadata": {
            "formSchemaVersion": "01",
            "navSchemaVersion": "01",
            "uiSchemaVersion": "01",
          },
          "naming": {
            "compound_name": "My Compound",
            "data_sharing": false,
            "email": "jane@example.com",
            "first_name": "Jane",
            "is_off_label": false,
          },
        },
      ]
    `)
  })

  test('lists the errors at the top when validating a step with missing and invalid answers', async () => {
    const { container } = await renderComponent(props)
    // "bob" fails a custom validation rule in the nav schema
    await userEvent.type(screen.getByLabelText(/^First Name/), 'bob')
    await userEvent.type(
      screen.getByLabelText(/^Contact Email/),
      'not-an-email',
    )
    await userEvent.click(screen.getByRole('button', { name: 'VALIDATE' }))

    await vi.waitFor(() =>
      expect(getErrorListItems(container).length).toBeGreaterThan(0),
    )
    expect(getErrorListItems(container)).toMatchInlineSnapshot(`
      [
        "Naming:Last Name  This field is required",
        "Naming:Institution  This field is required",
        "Naming:Submission Name  This field is required",
        "Naming: Contact Email  Enter a valid email address",
        "Naming:First Name  is bad",
      ]
    `)
    expect(mock.saveFn).not.toHaveBeenCalled()
    expect(mock.submitFn).not.toHaveBeenCalled()
  })

  test('submits every step of a saved submission from the final step', async () => {
    // The saved first name "bob" fails a custom validation rule in the nav schema
    const formData = {
      ...submissionData,
      naming: { ...submissionData.naming, first_name: 'Jane' },
    }
    await renderComponent({ ...props, formData })
    await screen.findByLabelText(/^First Name/)

    await userEvent.click(screen.getByRole('button', { name: 'Submit' }))
    await userEvent.click(await screen.findByRole('button', { name: 'SUBMIT' }))

    await vi.waitFor(() => expect(mock.submitFn).toHaveBeenCalledTimes(1))
    expect(mock.submitFn.mock.calls[0]).toMatchInlineSnapshot(`
      [
        {
          "basic": {
            "moa_description": "asd",
            "molecular_target": "sadasd",
            "orally_active": "no",
            "route": [
              "sublingual",
              "injection",
              "transdermal",
            ],
            "therapeutic_approach": "symptomatic",
            "therapeutic_indication_description": "asdasd",
            "water_soluble": "unknown",
          },
          "binding": {
            "cell_line_binding": [
              {
                "assay_description": "Nulla aut dolores ex",
                "binding_affinity": "Et tenetur sed quibu",
                "binding_affinity_constant": "Kd",
                "cell_line": "Et natus hic necessi",
                "name": "Mollie Dyer",
                "reference": "Adipisicing cupidata",
              },
            ],
          },
          "efficacy": {
            "cell_line_efficacy": [
              {
                "assay_description": "Quam explicabo Dele",
                "cell_line": "Cell Line Efficacy Value",
                "efficacy_measure": "Necessitatibus paria",
                "efficacy_measure_type": "EC50",
                "name": "somename",
                "outcome_measures": "Voluptas omnis et ve",
                "reference": "Non sunt aut suscip",
              },
              {
                "assay_description": "Accusamus in fugit ",
                "cell_line": "Minima nisi repudian",
                "efficacy_measure": "Voluptatem qui exce",
                "efficacy_measure_type": "EC50",
                "name": "Abel Murphy",
                "outcome_measures": "Quia neque anim aliq",
                "reference": "Fugiat minus invento",
              },
            ],
          },
          "in_vivo_data": {},
          "measurements": {
            "compound_availability": 44,
            "is_solution": false,
            "molecular_weight": 40,
          },
          "metadata": {
            "formSchemaVersion": 154,
            "navSchemaVersion": 35,
            "uiSchemaVersion": 80,
          },
          "naming": {
            "CAS_number": "752",
            "chemical_name": "some chemical",
            "common_name": "Francesca Dillon",
            "compound_name": "Submission_Name",
            "data_sharing": false,
            "drug_class": "Dolor aut ea earum e",
            "email": "koqyh@mailinator.net",
            "first_name": "Jane",
            "institution": "Ipsam eu quis conseq",
            "is_off_label": false,
            "iupac_name": "Isabella Bean",
            "last_name": "Dennis",
            "other_applicants": "Ad omnis maxime aute",
            "role_title": "Ullamco harum est vo",
          },
        },
      ]
    `)
  })

  const ADD_BUTTON_NAME = /^add( item)?$/i

  async function openBindingStep() {
    await userEvent.click(screen.getByRole('button', { name: 'Binding' }))
    return screen.findByRole(
      'button',
      { name: ADD_BUTTON_NAME },
      { timeout: 5000 },
    )
  }

  test('does not let a submitted form add array items', async () => {
    await renderComponent({ ...props, isSubmitted: true })

    expect(await openBindingStep()).toBeDisabled()
  })

  test('keeps array items non-orderable when the uiSchema asks for orderable arrays', async () => {
    await renderComponent({
      ...props,
      uiSchema: { ...formUiSchema, 'ui:globalOptions': { orderable: true } },
    })
    await userEvent.click(await openBindingStep())
    await userEvent.click(
      (await screen.findAllByRole('button', { name: ADD_BUTTON_NAME })).at(-1)!,
    )

    await vi.waitFor(() =>
      expect(screen.getAllByLabelText(/^Experiment Name/)).toHaveLength(2),
    )
    expect(
      screen.queryByRole('button', { name: /move (up|down)/i }),
    ).not.toBeInTheDocument()
  })

  test('adds and removes items of an array', async () => {
    await renderComponent(props)
    await userEvent.click(screen.getByRole('button', { name: 'Binding' }))
    await screen.findByRole(
      'button',
      { name: /^add( item)?$/i },
      { timeout: 5000 },
    )

    expect(screen.queryByLabelText(/^Experiment Name/)).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: /^add( item)?$/i }),
    )
    await userEvent.type(
      await screen.findByLabelText(/^Experiment Name/),
      'first',
    )
    await userEvent.click(
      screen.getAllByRole('button', { name: /^add( item)?$/i }).at(-1)!,
    )
    await vi.waitFor(() =>
      expect(screen.getAllByLabelText(/^Experiment Name/)).toHaveLength(2),
    )
    await userEvent.click(screen.getAllByRole('button', { name: /remove/i })[1])
    await vi.waitFor(() =>
      expect(screen.getAllByLabelText(/^Experiment Name/)).toHaveLength(1),
    )

    await userEvent.click(screen.getByRole('button', { name: 'SAVE' }))
    expect(mock.saveFn.mock.calls[0]).toMatchInlineSnapshot(`
      [
        {
          "binding": {
            "cell_line_binding": [
              {
                "name": "first",
              },
            ],
          },
          "metadata": {
            "formSchemaVersion": "01",
            "navSchemaVersion": "01",
            "uiSchemaVersion": "01",
          },
          "naming": {
            "data_sharing": false,
            "is_off_label": false,
          },
        },
      ]
    `)
  })
})
