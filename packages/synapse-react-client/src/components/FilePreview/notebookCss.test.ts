import { NOTEBOOK_CSS, wrapNotebookHtml } from './notebookCss'

describe('wrapNotebookHtml', () => {
  it('styles the notebook with the notebook stylesheet', () => {
    const wrapped = wrapNotebookHtml('<div class="cell">1 + 1</div>')
    const document = new DOMParser().parseFromString(wrapped, 'text/html')
    expect(document.head.querySelector('style')!.textContent).toBe(NOTEBOOK_CSS)
    expect(document.body.innerHTML).toBe('<div class="cell">1 + 1</div>')
  })
})
