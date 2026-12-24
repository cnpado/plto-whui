import type {ComponentProps} from "react"
import {cva,type VariantProps} from "class-variance-authority"
import {cn} from "@/lib/utils"

// shadcn/ui Alert의 슬롯을 유지하고 안내와 오류에 프로젝트의 의미별 색을 사용한다.
const alertVariants=cva(
  "grid w-full min-w-0 grid-cols-[0_1fr] items-start gap-y-1 rounded-md p-3 text-table has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 [&>svg]:row-start-1 [&>svg]:size-4 [&>svg]:self-center",
  {variants:{variant:{
    default:"bg-muted text-foreground",
    success:"bg-success-bg text-success-fg",
    warning:"bg-warning-bg text-warning-fg",
    destructive:"bg-danger-bg text-danger-fg",
  }},defaultVariants:{variant:"default"}},
)

export function Alert({variant,className,...props}:ComponentProps<"div">&VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" role={variant==="destructive"?"alert":"status"} className={cn(alertVariants({variant}),className)} {...props}/>
}
export function AlertTitle({className,...props}:ComponentProps<"div">) {
  return <div data-slot="alert-title" className={cn("col-start-2 min-w-0 text-table font-semibold",className)} {...props}/>
}
export function AlertDescription({className,...props}:ComponentProps<"div">) {
  return <div data-slot="alert-description" className={cn("col-start-2 min-w-0 break-words text-table text-foreground",className)} {...props}/>
}
