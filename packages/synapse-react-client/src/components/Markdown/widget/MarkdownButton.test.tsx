import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import MarkdownButton from './MarkdownButton'

function clickIsPrevented(element: HTMLElement) {
  const click = new MouseEvent('click', { bubbles: true, cancelable: true })
  element.dispatchEvent(click)
  return click.defaultPrevented
}

describe('MarkdownButton', () => {
  it('keeps a fragment-only url as a plain anchor inside a router', () => {
    render(
      <MemoryRouter>
        <MarkdownButton url="#references" text="Jump" />
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'Jump' })
    expect(link).toHaveAttribute('href', '#references')
    expect(clickIsPrevented(link)).toBe(false)
  })

  it('uses the router link for an internal path', () => {
    render(
      <MemoryRouter>
        <MarkdownButton url="/Synapse:syn1" text="Open" />
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'Open' })
    expect(link).toHaveAttribute('href', '/Synapse:syn1')
    expect(clickIsPrevented(link)).toBe(true)
  })

  it('opens an external url in a new tab', () => {
    render(
      <MemoryRouter>
        <MarkdownButton url="https://example.com" text="Out" />
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'Out' })
    expect(link).toHaveAttribute('href', 'https://example.com')
    expect(link).toHaveAttribute('target', '_blank')
  })
})
