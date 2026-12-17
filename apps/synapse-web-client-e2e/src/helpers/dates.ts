import { type Locator, test } from '@playwright/test'

/** A calendar date, as a `YYYY-MM-DD` string names it, with no time zone */
export type CalendarDate = { year: number; month: number; day: number }

export function parseCalendarDate(dateString: string): CalendarDate {
  const [year, month, day] = dateString.split('-').map(Number)
  return { year, month, day }
}

/** How synapse-react-client's `formatDate` shows the date, before its time */
export function formatCalendarDate({ year, month, day }: CalendarDate) {
  return `${month}/${day}/${year}`
}

/**
 * Enters the date, at noon in the browser's time zone, into an MUI X date-time picker field (synapse-react-client's
 * `DateTimePicker`). The field is a `group` of `spinbutton` sections in the en-US order `MM/DD/YYYY hh:mm aa`; a
 * section moves to the next once it has all its digits. Noon keeps the date the same in any time zone the table
 * shows it in.
 */
export async function enterDateInPickerField(
  field: Locator,
  { year, month, day }: CalendarDate,
) {
  await test.step('enter date', async () => {
    const pad = (value: number, length: number) =>
      value.toString().padStart(length, '0')
    await field.getByRole('spinbutton', { name: 'Month' }).click()
    const keyboard = field.page().keyboard
    await keyboard.type(`${pad(month, 2)}${pad(day, 2)}${pad(year, 4)}1200`)
    await keyboard.type('P')
  })
}
