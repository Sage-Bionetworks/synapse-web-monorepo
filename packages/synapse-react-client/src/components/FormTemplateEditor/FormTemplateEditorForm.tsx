/*
 * Editing UI for a FormTemplate draft: composes the pure `useFormTemplateDraft` state with save
 * orchestration (`useSaveFormTemplate`) and client-side validation. Receives already-resolved
 * initial data — the caller (`FormTemplateEditor`)
 * owns fetching, so this component never renders a loading state.
 */
import { DragDropProvider, DragOverlay } from '@dnd-kit/react'
import { FormTemplate } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  FormHelperText,
  Grid,
  Paper,
  TextField,
  Typography,
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { RJSFSchema } from '@rjsf/utils'
import isEqual from 'lodash-es/isEqual'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage'
import {
  propertyKeyToPointer,
  resolveSchemaPropertyAtPointer,
} from '@/utils/jsonschema/submissionContext'
import { FieldDefinitionDrawer } from './FieldDefinitionDrawer'
import { FieldValidationErrorAlert } from './FieldValidationErrorAlert'
import { FieldLibrary } from './FieldLibrary'
import { FIELD_DRAG_TYPE, readFieldDragData } from './sortableIds'
import { FormStructurePanel } from './FormStructurePanel'
import { FormTemplatePreview } from './FormTemplatePreview'
import { JsonSchemaBodyEditor } from './JsonSchemaBodyEditor'
import { detectFieldType, fieldTypeLabel } from './schemaFieldUtils'
import {
  formatSchema$id,
  resolveFormTemplateSchemaName,
} from './formTemplateSchema'
import {
  FormTemplateFieldValidationError,
  validateFormTemplateFields,
} from './formTemplateValidation'
import { fieldSettingsFor } from './utils'
import { useFormTemplateDraft } from './useFormTemplateDraft'
import { useFormTemplateDrag } from './useFormTemplateDrag'
import { useSaveFormTemplate } from './useSaveFormTemplate'
import {
  DISCARD_CHANGES_CONFIRM_TEXT,
  DISCARD_CHANGES_TITLE,
  KEEP_EDITING_TEXT,
  useUnsavedChangesPrompt,
  DISCARD_CHANGES_MESSAGE,
} from './useUnsavedChangesPrompt'

export type FormTemplateEditorFormProps = {
  /** Existing template to edit, or undefined for creating a new one. */
  initialTemplate?: FormTemplate
  /**
   * The JSON Schema body the template's `schema$id` resolves to. Required when editing an
   * existing template.
   */
  initialJsonSchema?: RJSFSchema
  onSaved?: (template: FormTemplate) => void
  onCancel?: () => void
}

export function FormTemplateEditorForm({
  initialTemplate,
  initialJsonSchema,
  onSaved,
  onCancel,
}: FormTemplateEditorFormProps) {
  const draft = useFormTemplateDraft(initialTemplate, initialJsonSchema)
  const {
    name,
    setName,
    deprecated,
    setDeprecated,
    jsonSchema,
    setJsonSchema,
    steps,
    setSteps,
    fieldSettings,
    handleUpdateFieldSettings,
    formTemplateSteps,
    editingPropertyKey,
    setEditingPropertyKey,
    usedPaths,
    existingPropertyKeys,
    unboundProperties,
    handleCreateField,
    renamePropertyKey,
    handleUpdateProperty,
    handleChangeFieldType,
    handleChangeRequired,
    handleChangeContext,
    handleRemoveProperty,
    bindField,
    previewTemplate,
  } = draft
  const dragHandlers = useFormTemplateDrag(draft)

  const { mutateAsync: save, isPending: isSaving } = useSaveFormTemplate()
  const [saveError, setSaveError] = useState<
    FormTemplateFieldValidationError[] | null
  >(null)
  const [nameTouched, setNameTouched] = useState(false)
  const deprecatedHelpId = useId()
  const trimmedName = name.trim()
  const showNameError = nameTouched && !trimmedName

  const currentContent = useMemo(
    () => ({ name, jsonSchema, steps: formTemplateSteps }),
    [name, jsonSchema, formTemplateSteps],
  )
  // What was last saved (or opened); leaving only needs confirming when the draft differs from it.
  const [savedContent, setSavedContent] = useState(currentContent)
  const isDirty = useMemo(
    () => !isEqual(currentContent, savedContent),
    [currentContent, savedContent],
  )
  const unsavedChangesPrompt = useUnsavedChangesPrompt(isDirty)
  // The form stays editable while a save is in flight, so its outcome is compared with the draft
  // as it is when the save finishes, not as it was when Save was clicked.
  const latestContentRef = useRef(currentContent)
  useEffect(() => {
    latestContentRef.current = currentContent
  }, [currentContent])

  const validationErrors = useMemo(
    () => validateFormTemplateFields(formTemplateSteps, jsonSchema),
    [formTemplateSteps, jsonSchema],
  )

  const handleSave = async () => {
    setNameTouched(true)
    if (!trimmedName) return
    setSaveError(null)
    const contentToSave = currentContent
    try {
      const result = await save({
        initialTemplate,
        initialJsonSchema,
        name: trimmedName,
        deprecated,
        jsonSchema,
        steps: formTemplateSteps,
      })
      if (!result.ok) {
        setSaveError(result.validationErrors)
        return
      }
      displayToast(
        initialTemplate
          ? 'Your changes were saved as a new version.'
          : 'The form template was created.',
        'success',
        { title: 'Template saved' },
      )
      setSavedContent(contentToSave)
      const leaveAfterSave = () => onSaved?.(result.template)
      if (isEqual(latestContentRef.current, contentToSave)) {
        unsavedChangesPrompt.exitWithoutPrompt(leaveAfterSave)
      } else {
        leaveAfterSave()
      }
    } catch (error) {
      const clientError = error as SynapseClientError
      if (clientError.status === 412) {
        displayToast(
          'This template was changed by someone else since you opened it. Reload it to see the latest version, then reapply your changes.',
          'warning',
          { title: 'Template updated since you started editing' },
        )
      } else {
        displayToast(
          clientError.reason ?? 'An error occurred while saving.',
          'danger',
          { title: 'Could not save template' },
        )
      }
    }
  }

  const editingPath =
    editingPropertyKey !== null
      ? propertyKeyToPointer(editingPropertyKey)
      : null
  const editingResolved =
    editingPath !== null
      ? resolveSchemaPropertyAtPointer(jsonSchema, editingPath)
      : undefined
  const editingProperty: RJSFSchema | null = editingResolved?.subSchema ?? null
  const editingUiDefinition =
    editingPath !== null
      ? fieldSettingsFor(fieldSettings, editingPath).uiDefinition
      : undefined
  const editingIsRequired = editingResolved?.isRequired ?? false
  const editingContext = editingResolved?.context ?? 'ALWAYS'
  const editingIsUsedInSteps =
    editingPath !== null && usedPaths.has(editingPath)

  const templateSchemaName = resolveFormTemplateSchemaName(
    trimmedName,
    initialTemplate?.schema$id,
  )
  const idleSaveButtonText = initialTemplate
    ? 'Save Changes'
    : 'Create Template'

  return (
    <DragDropProvider {...dragHandlers}>
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          {initialTemplate ? 'Edit Form Template' : 'Create Form Template'}
        </Typography>

        <Divider sx={{ mb: 2 }} />

        <TextField
          label="Internal Name"
          value={name}
          onChange={e => setName(e.target.value)}
          onBlur={() => setNameTouched(true)}
          required
          error={showNameError}
          size="small"
          fullWidth
          helperText={
            showNameError
              ? 'Name is required'
              : 'Used by ACT to identify and find this template. Not shown to requesters.'
          }
          sx={{ mb: 1 }}
        />
        <Typography
          variant="caption"
          component="p"
          sx={{
            color: 'text.secondary',
            mb: initialTemplate ? 1 : 3,
          }}
        >
          JSON Schema:{' '}
          {initialTemplate?.schema$id ?? formatSchema$id(templateSchemaName)}
          {!initialTemplate && ' (a new version is registered when saved)'}
        </Typography>
        {initialTemplate && (
          <Box sx={{ mb: 3 }}>
            <FormControlLabel
              label="Deprecated"
              control={
                <Checkbox
                  checked={deprecated}
                  onChange={e => setDeprecated(e.target.checked)}
                  slotProps={{
                    input: { 'aria-describedby': deprecatedHelpId },
                  }}
                />
              }
            />
            <FormHelperText id={deprecatedHelpId} sx={{ mt: 0 }}>
              A deprecated template is hidden from the Form Templates list
              unless deprecated templates are included. Access Requirements that
              already use it are unaffected.
            </FormHelperText>
          </Box>
        )}

        <Grid
          container
          spacing={2}
          sx={{
            alignItems: 'stretch',
          }}
        >
          <Grid size={{ xs: 12, md: 4 }}>
            <FieldLibrary
              jsonSchema={jsonSchema}
              usedPaths={usedPaths}
              fieldSettings={fieldSettings}
              selectedPropertyKey={editingPropertyKey}
              onSelectField={setEditingPropertyKey}
              onCreateField={handleCreateField}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <FormStructurePanel
              steps={steps}
              jsonSchema={jsonSchema}
              fieldSettings={fieldSettings}
              unboundProperties={unboundProperties}
              savedTemplate={initialTemplate}
              validationErrors={validationErrors}
              onStepsChange={setSteps}
              onFieldSettingsChange={handleUpdateFieldSettings}
              onBindField={bindField}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Box sx={{ position: 'sticky', top: 16 }}>
              <FormTemplatePreview
                template={previewTemplate}
                jsonSchema={jsonSchema}
                savedTemplate={initialTemplate}
              />
            </Box>
          </Grid>
        </Grid>

        <Accordion
          sx={{ mt: 3 }}
          disableGutters
          elevation={0}
          variant="outlined"
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="subtitle2">
              Advanced: Edit raw JSON Schema
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
              Direct access to the JSON Schema body. Most editing happens in the
              Fields panel above — use this view for features the simple editor
              doesn't support (nested objects, advanced validation, etc.).
            </Alert>
            <JsonSchemaBodyEditor value={jsonSchema} onChange={setJsonSchema} />
          </AccordionDetails>
        </Accordion>

        {validationErrors.length > 0 && (
          <FieldValidationErrorAlert errors={validationErrors}>
            Fix the following before saving:
          </FieldValidationErrorAlert>
        )}

        {saveError && <FieldValidationErrorAlert errors={saveError} />}

        <Divider sx={{ my: 2 }} />

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          {onCancel && (
            <Button
              variant="outlined"
              onClick={() => unsavedChangesPrompt.confirmExit(onCancel)}
              disabled={isSaving}
            >
              Cancel
            </Button>
          )}
          <Button
            variant="contained"
            onClick={() => void handleSave()}
            disabled={isSaving || validationErrors.length > 0}
          >
            {isSaving ? 'Saving…' : idleSaveButtonText}
          </Button>
        </Box>

        <FieldDefinitionDrawer
          open={editingPropertyKey !== null}
          propertyKey={editingPropertyKey}
          existingKeys={existingPropertyKeys}
          property={editingProperty}
          uiDefinition={editingUiDefinition}
          isRequired={editingIsRequired}
          context={editingContext}
          isUsedInSteps={editingIsUsedInSteps}
          onClose={() => setEditingPropertyKey(null)}
          onUpdate={patch => {
            if (editingPropertyKey)
              handleUpdateProperty(editingPropertyKey, patch)
          }}
          onRenameKey={newKey => {
            if (editingPropertyKey)
              renamePropertyKey(editingPropertyKey, newKey)
          }}
          onChangeType={type => {
            if (editingPropertyKey)
              handleChangeFieldType(editingPropertyKey, type)
          }}
          onChangeRequired={isReq => {
            if (editingPropertyKey)
              handleChangeRequired(editingPropertyKey, isReq)
          }}
          onChangeContext={context => {
            if (editingPropertyKey)
              handleChangeContext(editingPropertyKey, context)
          }}
          onRemove={() => {
            if (editingPropertyKey) handleRemoveProperty(editingPropertyKey)
          }}
        />

        <ConfirmationDialog
          {...unsavedChangesPrompt.dialogProps}
          title={DISCARD_CHANGES_TITLE}
          content={DISCARD_CHANGES_MESSAGE}
          confirmButtonProps={{
            children: DISCARD_CHANGES_CONFIRM_TEXT,
            color: 'error',
          }}
          cancelButtonProps={{ children: KEEP_EDITING_TEXT }}
        />
      </Paper>

      <DragOverlay>
        {source => {
          if (source.type !== FIELD_DRAG_TYPE) return null
          const propertyKey = readFieldDragData(source.data)
          if (!propertyKey) return null
          const path = propertyKeyToPointer(propertyKey)
          const property = resolveSchemaPropertyAtPointer(
            jsonSchema,
            path,
          )?.subSchema
          if (!property) return null
          return (
            <Paper
              elevation={6}
              sx={{ p: 1.25, cursor: 'grabbing', opacity: 0.95 }}
            >
              <Typography
                variant="body2"
                sx={{
                  fontWeight: 500,
                }}
              >
                {property.title || propertyKey}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                }}
              >
                {fieldTypeLabel(
                  detectFieldType(
                    property,
                    fieldSettingsFor(fieldSettings, path).uiDefinition,
                  ),
                )}
              </Typography>
            </Paper>
          )
        }}
      </DragOverlay>
    </DragDropProvider>
  )
}
