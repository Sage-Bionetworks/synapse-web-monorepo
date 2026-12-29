import { useEffect, useEffectEvent, useState } from 'react'

/** Where files dragged from outside the browser are, relative to a drop target */
export type FileDragState = 'idle' | 'overPage' | 'overTarget'

export type UseFileDropOptions = {
  /**
   * The element that accepts dropped files. While null, the hook ignores drags, and the browser
   * handles a file dropped on the page as it normally does.
   */
  target: HTMLElement | null
  /**
   * While true, the target accepts no files and the hook reports no drag, but a file dropped
   * anywhere on the page is still kept from opening in the browser.
   * @default false
   */
  disabled?: boolean
  /** Called when a drag of files enters the page, including while `disabled` */
  onDragStart?: () => void
  /** Called with the files dropped on the target */
  onDrop: (files: File[]) => void
}

export type UseFileDropResult = {
  dragState: FileDragState
  /**
   * The content type of each file being dragged. Browsers expose no names or sizes until the drop,
   * and report a blank type for a file whose type they can't tell.
   */
  draggedFileTypes: string[]
}

const NO_FILE_DRAG: UseFileDropResult = {
  dragState: 'idle',
  draggedFileTypes: [],
}

// The type browsers list in `DataTransfer.types` while files are dragged
const FILES_DATA_TYPE = 'Files'

type FileDragEvent = DragEvent & { dataTransfer: DataTransfer }

function isFileDrag(event: DragEvent): event is FileDragEvent {
  return event.dataTransfer?.types.includes(FILES_DATA_TYPE) ?? false
}

function getDraggedFileTypes(dataTransfer: DataTransfer): string[] {
  return Array.from(dataTransfer.items)
    .filter(item => item.kind === 'file')
    .map(item => item.type)
}

/**
 * Tracks files dragged from outside the browser, such as from the desktop, over the page and over
 * `target`, and reports the files dropped on `target`. While `target` is set, a file dropped
 * anywhere else on the page goes to another drop zone that accepted the drag, or else does nothing,
 * instead of the browser navigating away to open it.
 */
export function useFileDrop({
  target,
  disabled = false,
  onDragStart,
  onDrop,
}: UseFileDropOptions): UseFileDropResult {
  const [fileDrag, setFileDrag] = useState<UseFileDropResult>(NO_FILE_DRAG)

  const handleDragStart = useEffectEvent(() => onDragStart?.())
  const handleDrop = useEffectEvent((files: File[]) => {
    if (!disabled) {
      onDrop(files)
    }
  })
  const getDropEffect = useEffectEvent(
    (isOverTarget: boolean): DataTransfer['dropEffect'] =>
      isOverTarget && !disabled ? 'copy' : 'none',
  )

  useEffect(() => {
    if (!target) {
      return
    }

    // The drag leaves the page once it has left every element it entered. Elements are tracked
    // instead of counted, because an element removed from under the pointer never fires its
    // dragleave, and a count would then never return to zero.
    const enteredNodes = new Set<Node>()
    // Browsers list an image dragged from the page among dragged files, too. Only a drag that
    // starts on the page fires dragstart there.
    let isDragFromPage = false

    const isFileDragFromOutside = (event: DragEvent): event is FileDragEvent =>
      !isDragFromPage && isFileDrag(event)

    const isOverTarget = (event: DragEvent) =>
      event.target instanceof Node && target.contains(event.target)

    const setDragState = (dragState: FileDragState) =>
      setFileDrag(current =>
        current.dragState === dragState ? current : { ...current, dragState },
      )

    const endDrag = () => {
      enteredNodes.clear()
      setFileDrag(NO_FILE_DRAG)
    }

    const onWindowDragStart = () => {
      isDragFromPage = true
    }

    const onWindowDragEnd = () => {
      isDragFromPage = false
    }

    const enterNode = (event: FileDragEvent) => {
      if (enteredNodes.size === 0) {
        setFileDrag({
          dragState: isOverTarget(event) ? 'overTarget' : 'overPage',
          draggedFileTypes: getDraggedFileTypes(event.dataTransfer),
        })
        handleDragStart()
      }
      if (event.target instanceof Node) {
        enteredNodes.add(event.target)
      }
    }

    const onWindowDragEnter = (event: DragEvent) => {
      if (!isFileDragFromOutside(event)) {
        return
      }
      event.preventDefault()
      enterNode(event)
    }

    const onWindowDragOver = (event: DragEvent) => {
      if (!isFileDragFromOutside(event)) {
        return
      }
      // A drag already over the page when the target was set entered its element before these
      // listeners were added
      if (enteredNodes.size === 0) {
        enterNode(event)
      }
      const overTarget = isOverTarget(event)
      // A drop zone elsewhere on the page that already accepted the drag, such as SWC's uploader,
      // keeps the drop
      if (overTarget || !event.defaultPrevented) {
        event.dataTransfer.dropEffect = getDropEffect(overTarget)
      }
      // Cancelling dragover is what lets a drop happen here, instead of the browser opening the file
      event.preventDefault()
      setDragState(overTarget ? 'overTarget' : 'overPage')
    }

    const onWindowDragLeave = (event: DragEvent) => {
      if (!isFileDragFromOutside(event)) {
        return
      }
      if (event.target instanceof Node) {
        enteredNodes.delete(event.target)
      }
      for (const node of enteredNodes) {
        if (!node.isConnected) {
          enteredNodes.delete(node)
        }
      }
      if (enteredNodes.size === 0) {
        endDrag()
      }
    }

    const onWindowDrop = (event: DragEvent) => {
      if (!isFileDragFromOutside(event)) {
        return
      }
      event.preventDefault()
      endDrag()
      if (isOverTarget(event)) {
        handleDrop(Array.from(event.dataTransfer.files))
      }
    }

    window.addEventListener('dragstart', onWindowDragStart)
    window.addEventListener('dragend', onWindowDragEnd)
    window.addEventListener('dragenter', onWindowDragEnter)
    window.addEventListener('dragover', onWindowDragOver)
    window.addEventListener('dragleave', onWindowDragLeave)
    window.addEventListener('drop', onWindowDrop)
    return () => {
      window.removeEventListener('dragstart', onWindowDragStart)
      window.removeEventListener('dragend', onWindowDragEnd)
      window.removeEventListener('dragenter', onWindowDragEnter)
      window.removeEventListener('dragover', onWindowDragOver)
      window.removeEventListener('dragleave', onWindowDragLeave)
      window.removeEventListener('drop', onWindowDrop)
      setFileDrag(NO_FILE_DRAG)
    }
  }, [target])

  return disabled ? NO_FILE_DRAG : fileDrag
}
