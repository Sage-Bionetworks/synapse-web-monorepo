import '@/mocks/msw/server'
import { MOCK_USER_ID, MOCK_USER_NAME } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen } from '@testing-library/react'
import MarkdownWidget, { MarkdownWidgetProps } from './MarkdownWidget'

function renderWidget(props: MarkdownWidgetProps) {
  return render(<MarkdownWidget {...props} />, { wrapper: createWrapper() })
}

describe('MarkdownWidget', () => {
  it.each(['wikipages', 'nowikipages'] as const)(
    'shows nothing for the %s marker, which is not an unsupported widget',
    widgetType => {
      const warn = vi.spyOn(console, 'warn')
      const { container } = renderWidget({
        widgetType,
        widgetParamsMapped: {} as never,
        originalMarkup: `\${${widgetType}}`,
      })
      expect(container).toBeEmptyDOMElement()
      expect(warn).not.toHaveBeenCalledWith(
        expect.stringContaining('Unsupported widget'),
      )
    },
  )

  it("shows the legacy userbadge widget as the user's badge", async () => {
    renderWidget({
      widgetType: 'userbadge',
      widgetParamsMapped: { id: String(MOCK_USER_ID) },
      originalMarkup: `\${userbadge?id=${MOCK_USER_ID}}`,
    })
    expect(await screen.findByText(`@${MOCK_USER_NAME}`)).toBeInTheDocument()
  })
})
