// A reference image the person uploads (Regenerate design, Regenerate this slide). The server accepts JPG / PNG / WebP up to 10 MB,
// sent as a data URL, and re-encodes it: nothing of the upload is kept as it came.
export const REFERENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_REFERENCE_BYTES = 10 * 1024 * 1024

/** Why this file cannot be used as a reference, or null when it can. */
export function referenceProblem(file) {
  if (!file) return 'Choose an image.'
  if (!REFERENCE_TYPES.includes(file.type)) return 'Upload a JPG, PNG or WebP image.'
  if (file.size > MAX_REFERENCE_BYTES) return 'The image must be 10 MB or smaller.'
  return null
}

export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
