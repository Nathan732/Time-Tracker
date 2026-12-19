export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled'
export type ShareOutcome = 'shared' | 'cancelled' | 'unsupported'

/** Downloads a file in the browser. Works everywhere, but can't pre-fill an email. */
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Give the browser a moment to start the download before releasing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * Opens the phone's share sheet with a file, plus an optional title and text
 * (which email apps may use as the subject and body). Must be called straight
 * from a tap. Returns 'unsupported' where the browser can't share files, so
 * the caller can offer another route.
 */
export async function shareFile(
  filename: string,
  blob: Blob,
  message: { title?: string; text?: string } = {},
): Promise<ShareOutcome> {
  const file = new File([blob], filename, { type: blob.type })
  if (!navigator.canShare?.({ files: [file] })) return 'unsupported'
  try {
    await navigator.share({ files: [file], title: message.title ?? filename, text: message.text })
    return 'shared'
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
    return 'unsupported'
  }
}

/**
 * Hands a file to the user: the share sheet where available (Save to Files,
 * Mail, AirDrop...), otherwise a normal download.
 */
export async function saveFile(filename: string, blob: Blob): Promise<SaveOutcome> {
  const outcome = await shareFile(filename, blob)
  if (outcome === 'shared') return 'shared'
  if (outcome === 'cancelled') return 'cancelled'
  downloadBlob(filename, blob)
  return 'downloaded'
}
