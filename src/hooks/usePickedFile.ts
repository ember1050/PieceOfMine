import { useEffect, useState } from 'react'

/** A picked image file plus a preview URL that is revoked when replaced. */
export function usePickedFile() {
  const [picked, setPicked] = useState<{ file: File; url: string }>()
  useEffect(
    () => () => {
      if (picked) URL.revokeObjectURL(picked.url)
    },
    [picked],
  )
  const pick = (file?: File) =>
    setPicked(file ? { file, url: URL.createObjectURL(file) } : undefined)
  return { file: picked?.file, url: picked?.url, pick }
}
