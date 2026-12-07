import { FormRef } from '@rjsf/core'
import { RJSFSchema } from '@rjsf/utils'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { JsonSchemaForm } from './JsonSchemaForm'
import { REQUIRED_MESSAGE } from './JsonSchemaFormValidator'

const schema: RJSFSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', title: 'Name', minLength: 3 },
    teamSize: { type: 'number', title: 'Team size', minimum: 1, maximum: 10 },
  },
  required: ['name'],
}

describe('JsonSchemaForm', () => {
  it('puts a number field’s step, min and max on its input', () => {
    render(<JsonSchemaForm schema={schema} />)

    const teamSize = screen.getByRole('spinbutton')
    expect(teamSize).toHaveAttribute('step', 'any')
    expect(teamSize).toHaveAttribute('min', '1')
    expect(teamSize).toHaveAttribute('max', '10')
  })

  it('shows the shared validator’s messages by default', async () => {
    const user = userEvent.setup()
    render(
      <JsonSchemaForm
        schema={schema}
        formData={{ teamSize: 11 }}
        showErrorList={false}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText(REQUIRED_MESSAGE)).toBeInTheDocument()
    expect(screen.getByText('Must be 10 or less')).toBeInTheDocument()
  })

  it('runs a form’s own transformErrors on top of the shared messages', async () => {
    const user = userEvent.setup()
    render(
      <JsonSchemaForm
        schema={schema}
        formData={{ name: 'ab', teamSize: 11 }}
        transformErrors={errors =>
          errors.map(error =>
            error.name === 'minLength'
              ? { ...error, message: 'Too short!' }
              : error,
          )
        }
        showErrorList={false}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText('Too short!')).toBeInTheDocument()
    expect(screen.getByText('Must be 10 or less')).toBeInTheDocument()
  })

  it('names the field of each required-field error in its error list', async () => {
    const user = userEvent.setup()
    render(
      <JsonSchemaForm schema={{ ...schema, required: ['name', 'teamSize'] }} />,
    )

    await user.click(screen.getByRole('button', { name: 'Submit' }))

    const items = (await screen.findAllByRole('listitem'))
      .map(item => item.textContent)
      .filter(text => text?.includes(':'))
    expect(items).toEqual([
      `name:  ${REQUIRED_MESSAGE}`,
      `teamSize:  ${REQUIRED_MESSAGE}`,
    ])
  })

  it('shows its own messages, not the browser’s, when submitted through its ref', async () => {
    // `submit()` calls `requestSubmit()`, which runs the browser's constraint validation
    // against the input's `max` unless `noHtml5Validate` is set.
    const formRef = createRef<FormRef>()
    const onError = vi.fn()
    render(
      <JsonSchemaForm
        formRef={formRef}
        schema={schema}
        formData={{ name: 'abc', teamSize: 11 }}
        showErrorList={false}
        onError={onError}
      />,
    )

    act(() => formRef.current?.submit())

    expect(await screen.findByText('Must be 10 or less')).toBeInTheDocument()
    expect(onError).toHaveBeenCalled()
  })

  describe('arrays', () => {
    const tagsSchema: RJSFSchema = {
      type: 'object',
      properties: {
        tags: { type: 'array', title: 'Tags', items: { type: 'string' } },
      },
    }
    const allowEmptyArrays = { allowRemovingLastItemInArray: true }

    it('disables adding the first item while the form is disabled', () => {
      render(
        <JsonSchemaForm
          schema={tagsSchema}
          formContext={allowEmptyArrays}
          disabled
        />,
      )

      expect(screen.getByRole('button', { name: 'Add item' })).toBeDisabled()
    })

    it('keeps the remove buttons hidden when the array is not removable', () => {
      render(
        <JsonSchemaForm
          schema={tagsSchema}
          uiSchema={{ tags: { 'ui:options': { removable: false } } }}
          formData={{ tags: ['a', 'b'] }}
        />,
      )

      expect(screen.getAllByRole('textbox')).toHaveLength(2)
      expect(
        screen.queryByRole('button', { name: 'Remove' }),
      ).not.toBeInTheDocument()
    })
  })

  describe('date-time fields', () => {
    const dateSchema: RJSFSchema = {
      type: 'object',
      properties: {
        startedOn: { type: 'string', format: 'date-time', title: 'Started' },
      },
    }

    it('does not submit an impossible date, or the previous date in its place', async () => {
      const user = userEvent.setup()
      const onSubmit = vi.fn()
      render(
        <JsonSchemaForm
          schema={dateSchema}
          formData={{ startedOn: '2027-03-31T12:00:00.000Z' }}
          showErrorList={false}
          onSubmit={onSubmit}
        />,
      )

      await user.click(screen.getByRole('spinbutton', { name: 'Month' }))
      await user.keyboard('02')
      await user.click(screen.getByRole('button', { name: 'Submit' }))

      expect(onSubmit).not.toHaveBeenCalled()
      expect(
        screen
          .getByRole('spinbutton', { name: 'Month' })
          .closest('[aria-invalid]'),
      ).toHaveAttribute('aria-invalid', 'true')
    })

    it('makes a read-only date-time field read-only', () => {
      render(
        <JsonSchemaForm
          schema={dateSchema}
          uiSchema={{ startedOn: { 'ui:readonly': true } }}
          formData={{ startedOn: '2027-03-05T12:00:00.000Z' }}
        />,
      )

      expect(screen.getByRole('spinbutton', { name: 'Month' })).toHaveAttribute(
        'aria-readonly',
        'true',
      )
    })
  })

  it('leaves out an optional select field that the user clears', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <JsonSchemaForm
        schema={{
          type: 'object',
          properties: {
            color: { type: 'string', title: 'Color', enum: ['red', 'blue'] },
          },
        }}
        formData={{ color: 'red' }}
        onSubmit={onSubmit}
      />,
    )

    // MUI hides the clear button with CSS until the field is hovered
    await user.click(screen.getByTitle('Clear'))
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0][0].formData).toEqual({})
  })
})
