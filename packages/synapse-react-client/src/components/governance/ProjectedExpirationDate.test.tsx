import { DAY_IN_MS } from '@/utils/SynapseConstants'
import { render, screen } from '@testing-library/react'
import ProjectedExpirationDate, {
  EXPIRES_ON_IF_APPROVED_TEXT,
} from './ProjectedExpirationDate'

describe('ProjectedExpirationDate', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the day access approved now would expire, without a time', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 16, 15, 30), toFake: ['Date'] })
    render(<ProjectedExpirationDate expirationPeriod={30 * DAY_IN_MS} />)
    expect(
      screen.getByText(
        `${EXPIRES_ON_IF_APPROVED_TEXT} Friday, January 15, 2027`,
      ),
    ).toBeInTheDocument()
  })

  it.each([0, undefined])(
    'shows nothing when access never expires (%s)',
    expirationPeriod => {
      const { container } = render(
        <ProjectedExpirationDate expirationPeriod={expirationPeriod} />,
      )
      expect(container).toBeEmptyDOMElement()
    },
  )
})
