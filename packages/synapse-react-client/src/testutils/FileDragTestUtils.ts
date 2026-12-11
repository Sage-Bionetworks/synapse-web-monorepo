/** The parts of a DataTransfer that a drag from outside the browser exposes */
type FakeDataTransfer = {
  types: string[]
  items: Pick<DataTransferItem, 'kind' | 'type'>[]
  files: File[]
  dropEffect: DataTransfer['dropEffect']
}

type FakeDragEventInit = { dataTransfer: FakeDataTransfer }

function createDragEventInit(
  types: string[],
  items: FakeDataTransfer['items'],
  files: File[],
): FakeDragEventInit {
  return { dataTransfer: { types, items, files, dropEffect: 'none' } }
}

/**
 * The event init of a drag of `files` from outside the browser, such as from the desktop, for
 * `fireEvent.dragEnter`, `dragOver`, `dragLeave` and `drop`. jsdom has no DataTransfer, so
 * testing-library sets this object on the event as-is, and a test can read the `dropEffect` the
 * code under test set on it.
 * @param otherDataTypes The types of data dragged with the files that aren't files, such as the
 *   `text/uri-list` of an image dragged from another page
 */
export function createFileDragEventInit(
  files: File[],
  otherDataTypes: string[] = [],
): FakeDragEventInit {
  return createDragEventInit(
    [...otherDataTypes, 'Files'],
    [
      ...otherDataTypes.map(type => ({ kind: 'string', type })),
      ...files.map(file => ({ kind: 'file', type: file.type })),
    ],
    files,
  )
}

/** A file that reports `sizeBytes` as its size, without holding that much content */
export function createFileOfSize(
  name: string,
  type: string,
  sizeBytes: number,
): File {
  const file = new File([''], name, { type })
  Object.defineProperty(file, 'size', { value: sizeBytes })
  return file
}

/** The event init of a drag of text, such as a selection dragged within the page */
export function createTextDragEventInit(): FakeDragEventInit {
  return createDragEventInit(
    ['text/plain'],
    [{ kind: 'string', type: 'text/plain' }],
    [],
  )
}
