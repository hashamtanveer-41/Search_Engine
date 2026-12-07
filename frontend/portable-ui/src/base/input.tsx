import * as React from "react"
import { cn } from "../lib/utils"
import { useFieldControl } from "./field-context"

/** The Input's frame and its focus ring, shared with the fields drawn as one (InlineField, a field that reads as text until renamed). */
export const INPUT_FRAME = "rounded-md border border-input bg-transparent shadow-xs outline-none selection:bg-primary selection:text-primary-foreground dark:bg-field"
export const INPUT_FOCUS = "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/35"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  // Custom: inside a Field, its id and description come from the Field (field-context.ts).
  const wired = useFieldControl(props)
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-8 pointer-coarse:h-11 w-full min-w-0 px-3 py-1 text-base transition-[color,box-shadow] file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        INPUT_FRAME,
        INPUT_FOCUS,
        "aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/35",
        className
      )}
      {...wired}
    />
  )
}

export { Input }
