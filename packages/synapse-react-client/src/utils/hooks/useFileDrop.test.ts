import {
  createFileDragEventInit,
  createTextDragEventInit,
} from '@/testutils/FileDragTestUtils'
import { fireEvent, renderHook } from '@testing-library/react'
import { useFileDrop, UseFileDropOptions } from './useFileDrop'

const CSV_FILE = new File(['a,b'], 'data.csv', { type: 'text/csv' })
const PDF_FILE = new File(['%PDF'], 'report.pdf', { type: 'application/pdf' })
const PNG_FILE = new File([''], 'photo.png', { type: 'image/png' })

function renderUseFileDrop(options: Partial<UseFileDropOptions> = {}) {
  const target = document.createElement('div')
  const targetChild = document.createElement('span')
  target.append(targetChild)
  const outside = document.createElement('div')
  document.body.append(target, outside)

  const onDrop = vi.fn()
  const onDragStart = vi.fn()
  const hook = renderHook(
    (props: Partial<UseFileDropOptions>) =>
      useFileDrop({ target, onDrop, onDragStart, ...props }),
    { initialProps: options },
  )
  return { ...hook, target, targetChild, outside, onDrop, onDragStart }
}

const fileDrag = (files: File[] = [CSV_FILE]) => createFileDragEventInit(files)

describe('useFileDrop', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('is idle until files are dragged over the page', () => {
    const { result } = renderUseFileDrop()

    expect(result.current).toEqual({ dragState: 'idle', draggedFileTypes: [] })
  })

  it('reports files dragged over the page, with the type of each file', () => {
    const { result, outside } = renderUseFileDrop()

    fireEvent.dragEnter(outside, fileDrag([CSV_FILE, PDF_FILE]))

    expect(result.current).toEqual({
      dragState: 'overPage',
      draggedFileTypes: ['text/csv', 'application/pdf'],
    })
  })

  it('reports the types of only the files among the dragged data', () => {
    const { result, outside } = renderUseFileDrop()

    fireEvent.dragEnter(
      outside,
      createFileDragEventInit([PNG_FILE], ['text/uri-list']),
    )

    expect(result.current.draggedFileTypes).toEqual(['image/png'])
  })

  it('reports the drag as over the target while it is over the target or its descendants', () => {
    const { result, outside, targetChild } = renderUseFileDrop()

    fireEvent.dragEnter(outside, fileDrag())
    fireEvent.dragEnter(targetChild, fileDrag())
    fireEvent.dragLeave(outside, fileDrag())
    fireEvent.dragOver(targetChild, fileDrag())
    expect(result.current.dragState).toBe('overTarget')

    fireEvent.dragEnter(outside, fileDrag())
    fireEvent.dragLeave(targetChild, fileDrag())
    fireEvent.dragOver(outside, fileDrag())
    expect(result.current.dragState).toBe('overPage')
  })

  it('reports a drag that enters the page on the target as over the target', () => {
    const { result, targetChild } = renderUseFileDrop()

    fireEvent.dragEnter(targetChild, fileDrag())

    expect(result.current.dragState).toBe('overTarget')
  })

  it('offers to copy dragged files only over the target', () => {
    const { target, outside } = renderUseFileDrop()
    fireEvent.dragEnter(target, fileDrag())

    const overTarget = fileDrag()
    fireEvent.dragOver(target, overTarget)
    const overPage = fileDrag()
    fireEvent.dragOver(outside, overPage)

    expect(overTarget.dataTransfer.dropEffect).toBe('copy')
    expect(overPage.dataTransfer.dropEffect).toBe('none')
  })

  it('leaves the drop to another drop zone on the page that accepted the drag', () => {
    const { outside } = renderUseFileDrop()
    outside.addEventListener('dragover', event => {
      event.preventDefault()
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'copy'
      }
    })
    fireEvent.dragEnter(outside, fileDrag())

    const overOtherDropZone = fileDrag()
    fireEvent.dragOver(outside, overOtherDropZone)

    expect(overOtherDropZone.dataTransfer.dropEffect).toBe('copy')
  })

  it('calls onDragStart once each time a drag of files enters the page', () => {
    const { outside, target, onDragStart } = renderUseFileDrop()

    fireEvent.dragEnter(outside, fileDrag())
    fireEvent.dragEnter(target, fileDrag())
    fireEvent.dragLeave(outside, fileDrag())
    expect(onDragStart).toHaveBeenCalledTimes(1)

    fireEvent.dragLeave(target, fileDrag())
    fireEvent.dragEnter(outside, fileDrag())
    expect(onDragStart).toHaveBeenCalledTimes(2)
  })

  it('returns to idle when the drag leaves the window', () => {
    const { result, outside, target } = renderUseFileDrop()

    fireEvent.dragEnter(outside, fileDrag())
    fireEvent.dragEnter(target, fileDrag())
    fireEvent.dragLeave(outside, fileDrag())
    fireEvent.dragLeave(target, fileDrag())

    expect(result.current).toEqual({ dragState: 'idle', draggedFileTypes: [] })
  })

  it('returns to idle when the drag leaves the window after the element it entered was removed', () => {
    const { result, target, targetChild } = renderUseFileDrop()

    fireEvent.dragEnter(targetChild, fileDrag())
    // A removed element fires no dragleave
    targetChild.remove()
    fireEvent.dragEnter(target, fileDrag())
    fireEvent.dragLeave(target, fileDrag())

    expect(result.current.dragState).toBe('idle')
  })

  it('reports the files dropped on the target, keeping the browser from opening them, and returns to idle', () => {
    const { result, targetChild, onDrop } = renderUseFileDrop()
    fireEvent.dragEnter(targetChild, fileDrag([CSV_FILE, PDF_FILE]))

    const isDefaultAllowed = fireEvent.drop(
      targetChild,
      fileDrag([CSV_FILE, PDF_FILE]),
    )

    expect(isDefaultAllowed).toBe(false)
    expect(onDrop).toHaveBeenCalledExactlyOnceWith([CSV_FILE, PDF_FILE])
    expect(result.current.dragState).toBe('idle')
  })

  it('reports the files dropped on the target to the latest onDrop', () => {
    const { rerender, target, onDrop } = renderUseFileDrop()
    const latestOnDrop = vi.fn()

    rerender({ onDrop: latestOnDrop })
    fireEvent.dragEnter(target, fileDrag())
    fireEvent.drop(target, fileDrag())

    expect(latestOnDrop).toHaveBeenCalledExactlyOnceWith([CSV_FILE])
    expect(onDrop).not.toHaveBeenCalled()
  })

  it('keeps a file dropped outside the target from opening in the browser, without reporting it', () => {
    const { result, outside, onDrop } = renderUseFileDrop()
    fireEvent.dragEnter(outside, fileDrag())

    const isDefaultAllowed = fireEvent.drop(outside, fileDrag())

    expect(isDefaultAllowed).toBe(false)
    expect(onDrop).not.toHaveBeenCalled()
    expect(result.current.dragState).toBe('idle')
  })

  it('ignores a drag of something other than files, leaving its drop to the browser', () => {
    const { result, target, onDrop, onDragStart } = renderUseFileDrop()

    fireEvent.dragEnter(target, createTextDragEventInit())
    expect(result.current.dragState).toBe('idle')

    expect(fireEvent.drop(target, createTextDragEventInit())).toBe(true)
    expect(onDrop).not.toHaveBeenCalled()
    expect(onDragStart).not.toHaveBeenCalled()
  })

  describe('a drag that starts on the page', () => {
    // Browsers list an image dragged from the page among dragged files
    function startImageDrag() {
      const image = document.createElement('img')
      document.body.append(image)
      fireEvent.dragStart(image, fileDrag([PNG_FILE]))
      return image
    }

    it('is ignored, leaving its drop to the browser', () => {
      const { result, target, onDrop, onDragStart } = renderUseFileDrop()
      startImageDrag()

      fireEvent.dragEnter(target, fileDrag([PNG_FILE]))
      expect(result.current.dragState).toBe('idle')

      expect(fireEvent.drop(target, fileDrag([PNG_FILE]))).toBe(true)
      expect(onDrop).not.toHaveBeenCalled()
      expect(onDragStart).not.toHaveBeenCalled()
    })

    it('stops being ignored once it ends', () => {
      const { result, target } = renderUseFileDrop()
      const image = startImageDrag()
      fireEvent.dragEnd(image, fileDrag([PNG_FILE]))

      fireEvent.dragEnter(target, fileDrag())

      expect(result.current.dragState).toBe('overTarget')
    })
  })

  it('ignores drags, leaving drops to the browser, while there is no target', () => {
    const { result, outside, onDrop } = renderUseFileDrop({ target: null })

    fireEvent.dragEnter(outside, fileDrag())
    expect(result.current.dragState).toBe('idle')

    expect(fireEvent.drop(outside, fileDrag())).toBe(true)
    expect(onDrop).not.toHaveBeenCalled()
  })

  it('picks up a drag that was already over the page when the target is set', () => {
    const { result, rerender, target, outside, onDragStart } =
      renderUseFileDrop({ target: null })
    fireEvent.dragEnter(outside, fileDrag([CSV_FILE, PDF_FILE]))

    rerender({})
    fireEvent.dragOver(target, fileDrag([CSV_FILE, PDF_FILE]))
    fireEvent.dragOver(target, fileDrag([CSV_FILE, PDF_FILE]))

    expect(result.current).toEqual({
      dragState: 'overTarget',
      draggedFileTypes: ['text/csv', 'application/pdf'],
    })
    expect(onDragStart).toHaveBeenCalledTimes(1)
  })

  it('returns to idle when the target is unset during a drag', () => {
    const { result, rerender, outside } = renderUseFileDrop()
    fireEvent.dragEnter(outside, fileDrag())

    rerender({ target: null })

    expect(result.current).toEqual({ dragState: 'idle', draggedFileTypes: [] })
  })

  it('leaves drops to the browser once unmounted', () => {
    const { unmount, target } = renderUseFileDrop()

    unmount()

    expect(fireEvent.drop(target, fileDrag())).toBe(true)
  })

  describe('while disabled', () => {
    it('reports no drag and offers no drop over the target, but still reports that a drag started', () => {
      const { result, target, onDragStart } = renderUseFileDrop({
        disabled: true,
      })

      fireEvent.dragEnter(target, fileDrag())
      const overTarget = fileDrag()
      fireEvent.dragOver(target, overTarget)

      expect(result.current).toEqual({
        dragState: 'idle',
        draggedFileTypes: [],
      })
      expect(overTarget.dataTransfer.dropEffect).toBe('none')
      expect(onDragStart).toHaveBeenCalledTimes(1)
    })

    it('reports no dropped files, but still keeps the browser from opening them', () => {
      const { target, onDrop } = renderUseFileDrop({ disabled: true })
      fireEvent.dragEnter(target, fileDrag())

      expect(fireEvent.drop(target, fileDrag())).toBe(false)
      expect(onDrop).not.toHaveBeenCalled()
    })

    it('takes no files once disabled during a drag, but still keeps the browser from opening them', () => {
      const { result, rerender, target, onDrop } = renderUseFileDrop()
      fireEvent.dragEnter(target, fileDrag())

      rerender({ disabled: true })
      const overTarget = fileDrag()
      fireEvent.dragOver(target, overTarget)

      expect(result.current.dragState).toBe('idle')
      expect(overTarget.dataTransfer.dropEffect).toBe('none')
      expect(fireEvent.drop(target, fileDrag())).toBe(false)
      expect(onDrop).not.toHaveBeenCalled()
    })

    it('reports the drag once enabled during it', () => {
      const { result, rerender, target } = renderUseFileDrop({
        disabled: true,
      })
      fireEvent.dragEnter(target, fileDrag())

      rerender({ disabled: false })
      const overTarget = fileDrag()
      fireEvent.dragOver(target, overTarget)

      expect(result.current).toEqual({
        dragState: 'overTarget',
        draggedFileTypes: ['text/csv'],
      })
      expect(overTarget.dataTransfer.dropEffect).toBe('copy')
    })
  })
})
