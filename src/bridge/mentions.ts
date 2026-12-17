import type { Feed } from "./team-memos"

export function pendingMentions(feed:Feed) {
  return feed.notes.flatMap(note => note.messages
    .filter(m => m.by !== feed.me && m.to.includes(feed.me) && !m.seen.includes(feed.me))
    .map(m => note.id + ":" + m.seq))
}

export function newMentions(ids:string[], delivered:string[]) {
  const old = new Set(delivered)
  return [...new Set(ids)].filter(id=>!old.has(id))
}
