import type {ComponentProps} from "react"
import {Switch as Primitive} from "radix-ui"
import {cn} from "@/lib/utils"

export function Switch({className,...props}:ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="switch" className={cn(
    "inline-flex h-6 w-10 px-1 shrink-0 items-center rounded-full bg-input transition-colors",
    "data-[state=checked]:bg-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:opacity-50",
    className)} {...props}>
    <Primitive.Thumb className="pointer-events-none block size-4 rounded-full bg-background transition-transform data-[state=checked]:translate-x-4"/>
  </Primitive.Root>
}
