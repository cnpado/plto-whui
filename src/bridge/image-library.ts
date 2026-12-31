/* 메모 서버에 둔 이미지 보관함. 창을 열 때마다 하나 만들고, 드로어나 보관함을 처음 볼 때 불러온다. */
import { defaultPurpose, type ImageSet, type LibraryContext, type LibraryImage, type LibraryPatch, type LibrarySource, type LibraryView, type Reach } from "@/lib/image-library"
import { RequestError } from "@/lib/submission"
import type { UploadedImage } from "./detail-images"

type Reply = { images?: LibraryImage[]; sets?: ImageSet[]; canReplace?: boolean; reach?: Reach }
export type ImageLibraryServer = {
  request(op: string, data?: object): Promise<Reply>
  measure(url: string): Promise<{ width: number; height: number }>
  /** 덮어쓸 새 이미지를 올린다. 아직 원래 이미지는 바뀌지 않는다. */
  upload(file: File, replaces: string): Promise<UploadedImage>
  /** 이 브라우저에 남은 이전 이미지를 새로 받는다. */
  refresh(url: string): void
}
export type ServerLibrary = LibrarySource & {
  /** 처음 볼 때 한 번 불러온다. */
  open(): void
  /** 올린 이미지를 이름, 용도, 이 상품과 함께 기록한다. */
  add(name: string, image: UploadedImage): Promise<void>
  /** 본문에 넣은 이미지의 사용 횟수를 올린다. */
  used(urls: string[]): void
}
const MOST = 200
const chunks = <T>(list: T[]) => Array.from({ length: Math.ceil(list.length / MOST) }, (_, i) => list.slice(i * MOST, (i + 1) * MOST))

/** 화면을 갈무리해 붙여넣으면 이름이 모두 image.png다. */
export function imageName(file: string) {
  const name = file.replace(/\.[a-z]+$/i, "").trim().slice(0, 100)
  return !name || name === "image" ? "붙여넣은 이미지" : name
}

/** 서버의 보관함을 쓸 수 없을 때. 드로어의 「넣기」에 이유만 보인다. */
export function noLibrary(message: string): LibrarySource {
  const view: LibraryView = { status: "off", message, images: [], sets: [], fresh: [] }
  const off = async () => { throw Error(message) }
  return { subscribe: () => () => {}, view: () => view, reload() {}, update: off, saveSet: off, removeSet: off, replace: off, restore: off }
}

export function serverLibrary({ request, measure, upload, refresh }: ImageLibraryServer, context: () => LibraryContext): ServerLibrary {
  let view: LibraryView = { status: "loading", images: [], sets: [], fresh: [] }
  let started = false
  const listeners = new Set<() => void>()
  const set = (next: Partial<LibraryView>) => { view = { ...view, ...next }; listeners.forEach(l => l()) }
  function apply({ images = [], sets = view.sets }: Reply, fresh = view.fresh) {
    const changed = new Map(images.map(i => [i.id, i]))
    const kept = view.images.map(i => { const next = changed.get(i.id); changed.delete(i.id); return next ?? i })
    set({ images: [...changed.values(), ...kept], sets, fresh })
  }
  async function load() {
    started = true
    set({ status: "loading", message: undefined })
    try {
      const { images = [], sets = [], canReplace } = await request("image.list")
      // 불러오는 사이에 올린 이미지는 응답에 없을 수 있다.
      const ids = new Set(images.map(i => i.id))
      set({ status: "ready", images: [...view.images.filter(i => view.fresh.includes(i.id) && !ids.has(i.id)), ...images], sets, canReplace })
      void sizes()
    } catch (err) { set({ status: "error", message: err instanceof Error ? err.message : undefined }) }
  }
  /** 저장소에서 찾은 이전 이미지는 크기를 모른다. 한 번 재서 서버에 남긴다. */
  async function sizes() {
    for (const { id, url } of view.images.filter(i => !i.width && !i.hidden).slice(0, 50)) {
      try { apply(await request("image.size", { id, ...await measure(url) })) } catch { /* 크기를 몰라도 쓸 수 있다. */ }
    }
  }
  const versionOf = (images: LibraryImage[], id: string) => images.find(i => i.id === id)?.shared?.version ?? 1
  async function overwrite(op: string, id: string, version: number, data: object): Promise<Reach> {
    let reply: Reply
    try { reply = await request(op, { ...data, id, version }) } catch (err) {
      if (!(err instanceof RequestError)) throw err
      // 응답만 받지 못했을 수 있다. 다시 덮어쓰지 않고 서버의 기록으로 확인한다.
      const now = await request("image.list").catch(() => { throw Error("덮어쓴 결과를 확인하지 못했습니다. 보관함을 닫았다가 다시 열어 확인하세요.") })
      if (versionOf(now.images ?? [], id) !== version + 1) throw Error("이미지를 덮어쓰지 못했습니다. 연결을 확인하고 다시 시도하세요.")
      reply = { images: now.images!.filter(i => i.id === id), reach: "stuck" }
    }
    apply(reply)
    const url = view.images.find(i => i.id === id)?.url
    if (url) refresh(url)
    return reply.reach ?? "stuck"
  }
  return {
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    view: () => view,
    reload: () => { void load() },
    open() { if (!started) void load() },
    async update(ids: string[], patch: LibraryPatch) { for (const part of chunks(ids)) apply(await request("image.update", { ids: part, patch })) },
    async saveSet(name, images) { apply(await request("image.set", { name, images })) },
    async removeSet(id) { apply(await request("image.unset", { id })) },
    async replace(id, file) {
      if ((file.type === "image/gif") !== id.endsWith(".gif"))
        throw Error(id.endsWith(".gif") ? "GIF 이미지는 GIF로만 덮어쓸 수 있습니다." : "GIF는 GIF 이미지에만 덮어쓸 수 있습니다. JPG, PNG, WebP를 고르세요.")
      const version = versionOf(view.images, id)
      const { sha256, type, width, height } = await upload(file, id)
      return overwrite("image.replace", id, version, { sha256, type, width, height })
    },
    restore: (id, to) => overwrite("image.restore", id, versionOf(view.images, id), { to }),
    async add(name, { width, height, sha256, type }) {
      const { place, brand = "", product = "", code = "" } = context()
      const purpose = defaultPurpose(place)
      const target = purpose ? { brand: brand.slice(0, 100), product: product.slice(0, 300), code: code.slice(0, 100) } : { brand: "", product: "", code: "" }
      const reply = await request("image.add", { sha256, type, width, height, name: imageName(name), purpose, ...target })
      const ids = (reply.images ?? []).map(i => i.id)
      apply(reply, [...view.fresh.filter(id => !ids.includes(id)), ...ids])
    },
    used(urls) {
      const ids = view.images.filter(i => urls.includes(i.url)).map(i => i.id)
      // 횟수는 추천 순서에만 쓴다. 남기지 못해도 넣은 이미지는 그대로다.
      if (ids.length) void request("image.use", { ids }).then(reply => apply(reply), () => {})
    },
  }
}
