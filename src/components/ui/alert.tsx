import type {ComponentProps,ReactNode} from "react"
import {cva,type VariantProps} from "class-variance-authority"
import {CircleAlert,CircleCheck,Info,TriangleAlert} from "@/components/icons"
import {cn} from "@/lib/utils"

// shadcn/ui Alert의 슬롯을 유지하고 안내와 오류에 프로젝트의 의미별 색을 사용한다.
const alertVariants=cva(
  "grid w-full min-w-0 grid-cols-[0_1fr] items-start gap-y-1 rounded-md p-3 text-table has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 [&>svg]:row-start-1 [&>svg]:mt-[2px] [&>svg]:size-4",
  {variants:{variant:{
    default:"bg-muted text-foreground",
    success:"bg-success-bg text-success-fg",
    warning:"bg-warning-bg text-warning-fg",
    destructive:"bg-danger-bg text-danger-fg",
  }},defaultVariants:{variant:"default"}},
)
const icons={default:Info,success:CircleCheck,warning:TriangleAlert,destructive:CircleAlert}

/** 아이콘은 뜻에 맞춰 스스로 붙는다. 진행 중처럼 다른 아이콘이 필요할 때만 icon을 넘긴다. */
export function Alert({variant,icon,className,children,...props}:ComponentProps<"div">&VariantProps<typeof alertVariants>&{icon?:ReactNode}) {
  const Icon=icons[variant ?? "default"]
  return <div data-slot="alert" role={variant==="destructive"?"alert":"status"} className={cn(alertVariants({variant}),className)} {...props}>
    {icon===undefined ? <Icon aria-hidden/> : icon}{children}
  </div>
}
export function AlertTitle({className,...props}:ComponentProps<"div">) {
  return <div data-slot="alert-title" className={cn("col-start-2 min-w-0 text-table font-semibold break-keep",className)} {...props}/>
}
export function AlertDescription({className,...props}:ComponentProps<"div">) {
  return <div data-slot="alert-description" className={cn("col-start-2 min-w-0 break-words text-table text-foreground",className)} {...props}/>
}
