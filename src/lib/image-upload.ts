export type UploadView = {
  busy: boolean
  done: number
  total: number
  /** 마지막 작업에서 넣은 장수 */
  added: number
  failed: { file: File; message: string }[]
}
export type ImageUpload = {
  subscribe(listener: () => void): () => void
  view(): UploadView
  add(files: readonly File[]): Promise<void>
  retry(): Promise<void>
}

const PARALLEL = 3
const message = (err: unknown) => err instanceof Error && err.message ? err.message : "이미지를 올리지 못했습니다."

/**
 * 고른 순서대로 한 번에 넣는다. 올리는 중에 더 넣은 파일은 이어서 올린다.
 * 일부가 실패해도 올린 이미지는 넣고, 실패한 파일만 다시 시도할 수 있게 남긴다.
 */
export function createImageUpload(upload: (file: File) => Promise<string>, insert: (html: string) => void | Promise<void>): ImageUpload {
  let view: UploadView = { busy: false, done: 0, total: 0, added: 0, failed: [] }
  let queue: File[] = []
  const listeners = new Set<() => void>()
  const set = (next: Partial<UploadView>) => { view = { ...view, ...next }; listeners.forEach(l => l()) }
  async function run(files: File[]) {
    const results: { html?: string; error?: string }[] = []
    let next = 0
    await Promise.all(Array.from({ length: Math.min(PARALLEL, files.length) }, async () => {
      while (next < files.length) {
        const i = next++
        try { results[i] = { html: await upload(files[i]) } } catch (err) { results[i] = { error: message(err) } }
        set({ done: view.done + 1 })
      }
    }))
    const html = results.flatMap(r => r.html ?? [])
    let lost: string | undefined
    try { if (html.length) await insert(html.join("")) } catch (err) { lost = message(err) }
    set({
      added: view.added + (lost ? 0 : html.length),
      failed: [...view.failed, ...files.flatMap((file, i) => {
        const error = results[i].error ?? lost
        return error ? [{ file, message: error }] : []
      })],
    })
  }
  async function add(files: readonly File[]) {
    if (!files.length) return
    queue.push(...files)
    if (view.busy) return set({ total: view.total + files.length })
    set({ busy: true, done: 0, total: files.length, added: 0, failed: [] })
    while (queue.length) {
      const batch = queue
      queue = []
      await run(batch)
    }
    set({ busy: false })
  }
  return {
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    view: () => view,
    add,
    retry: () => add(view.failed.map(f => f.file)),
  }
}
