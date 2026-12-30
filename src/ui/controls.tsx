import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

export const action = cva(
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 text-[15px] font-semibold motion-safe:transition-colors disabled:cursor-default",
  {
    variants: {
      variant: {
        primary: "border-0 bg-primary text-background hover:bg-[#c1adff]",
        outline:
          "border border-solid border-stroke bg-panel text-foreground hover:border-primary hover:bg-[#202336]",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

export function Button({
  type = "button",
  variant,
  className,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof action>) {
  return (
    <button
      data-slot="button"
      type={type}
      className={action({ variant, className })}
      {...props}
    />
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={[
        "block w-full min-w-0 min-h-14 rounded-control border border-solid border-stroke bg-panel px-4 text-base text-foreground placeholder:text-[#959bb2] focus-visible:border-primary aria-invalid:border-error",
        className,
      ].join(" ")}
      {...props}
    />
  );
}
