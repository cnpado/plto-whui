import { useState } from "react"
import { Check, Copy } from "@/components/icons"
import { Button } from "@/components/ui/button"

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      className="size-5 shrink-0 text-subtle-foreground hover:text-foreground"
      title="복사"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true)
          window.setTimeout(() => setDone(false), 1200)
        })
      }}
    >
      {done ? <Check className="text-success-fg" /> : <Copy />}
    </Button>
  )
}
