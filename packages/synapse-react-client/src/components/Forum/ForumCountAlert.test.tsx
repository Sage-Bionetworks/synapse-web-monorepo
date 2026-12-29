import {
  OUT_OF_DATE_TEXT,
  REFRESH_TEXT,
} from '@/components/entity/page/EntityRefreshAlert'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ForumCountAlert from './ForumCountAlert'

function renderAlert(count: number | undefined) {
  const onRefresh = vi.fn()
  const { rerender } = render(
    <ForumCountAlert count={count} onRefresh={onRefresh} />,
  )
  return {
    onRefresh,
    setCount: (next: number | undefined) =>
      rerender(<ForumCountAlert count={next} onRefresh={onRefresh} />),
  }
}

describe('ForumCountAlert', () => {
  it('shows nothing while the count is unchanged', () => {
    const { setCount } = renderAlert(5)
    setCount(5)
    expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()
  })

  it('remembers the first count that loads, not the undefined before it', () => {
    const { setCount } = renderAlert(undefined)
    setCount(5)
    expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()
    setCount(6)
    expect(screen.getByText(OUT_OF_DATE_TEXT)).toBeInTheDocument()
  })

  it('says the view is out of date once the count changes, until it changes back', () => {
    const { setCount } = renderAlert(5)
    setCount(4)
    expect(screen.getByText(OUT_OF_DATE_TEXT)).toBeInTheDocument()
    setCount(5)
    expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()
  })

  it('refreshes when Refresh is clicked', async () => {
    const { setCount, onRefresh } = renderAlert(5)
    setCount(6)
    await userEvent.click(screen.getByRole('button', { name: REFRESH_TEXT }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })
})
