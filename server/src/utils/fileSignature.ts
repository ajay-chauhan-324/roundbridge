/**
 * Content sniffing for uploads. A multipart part's Content-Type is whatever the client
 * claims, so the stored file's real format is verified from its leading bytes ("magic
 * numbers") before it is accepted. This blocks, for example, an HTML or executable file
 * uploaded with a forged `application/pdf` or `image/png` type.
 */

function startsWith(buffer: Buffer, bytes: number[], offset = 0): boolean {
  if (buffer.length < offset + bytes.length) return false
  return bytes.every((byte, index) => buffer[offset + index] === byte)
}

function isPlainUtf8Text(buffer: Buffer): boolean {
  if (buffer.includes(0)) return false
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer)
    return true
  } catch {
    return false
  }
}

const SIGNATURE_CHECKS: Record<string, (buffer: Buffer) => boolean> = {
  'application/pdf': (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d]), // %PDF-
  'image/png': (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/jpeg': (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  'image/webp': (b) => startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8), // RIFF....WEBP
  'text/plain': isPlainUtf8Text,
}

/** True only when the buffer's actual content matches the declared MIME type. Unknown
 * types are rejected. */
export function contentMatchesMimeType(buffer: Buffer, mimeType: string): boolean {
  const check = SIGNATURE_CHECKS[mimeType]
  return check ? check(buffer) : false
}
