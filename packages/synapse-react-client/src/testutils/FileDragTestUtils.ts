/** The parts of a DataTransfer that a drag from outside the browser exposes */
type FakeDataTransfer = {
  types: string[]
  items: Pick<DataTransferItem, 'kind' | 'type'>[]
  files: File[]
  dropEffect: DataTransfer['dropEffect']
}

/**
 * The event init of a drag of `files` from outside the browser, such as from the desktop, for
 * `fireEvent.dragEnter`, `dragOver`, `dragLeave` and `drop`. jsdom has no DataTransfer, so
 * testing-library sets this object on the event as-is, and a test can read the `dropEffect` the
 * code under test set on it.
 */
export function createFileDragEventInit(files: File[]): {
  dataTransfer: FakeDataTransfer
} {
  return {
    dataTransfer: {
      types: ['Files'],
      items: files.map(file => ({ kind: 'file', type: file.type })),
      files,
      dropEffect: 'none',
    },
  }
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
export function createTextDragEventInit(): { dataTransfer: FakeDataTransfer } {
  return {
    dataTransfer: {
      types: ['text/plain'],
      items: [{ kind: 'string', type: 'text/plain' }],
      files: [],
      dropEffect: 'none',
    },
  }
}
