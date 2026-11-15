import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground border-2 border-ink shadow-pop-sm hover:-translate-y-0.5 hover:shadow-pop active:translate-y-0 active:shadow-none",
        festive:
          "bg-festive text-primary-foreground border-2 border-ink shadow-pop hover:-translate-y-0.5 hover:shadow-pop-lg active:translate-y-0 active:shadow-pop-sm",
        accent:
          "bg-accent text-accent-foreground border-2 border-ink shadow-pop-sm hover:-translate-y-0.5 hover:shadow-pop active:translate-y-0 active:shadow-none",
        success:
          "bg-status-approved text-on-status border-2 border-ink shadow-pop-sm hover:-translate-y-0.5 hover:shadow-pop active:translate-y-0 active:shadow-none",
        destructive:
          "bg-destructive text-destructive-foreground border-2 border-ink shadow-pop-sm hover:-translate-y-0.5 hover:shadow-pop active:translate-y-0 active:shadow-none",
        outline:
          "border-2 border-ink bg-card text-foreground hover:bg-muted",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-muted hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        google:
          "bg-google-bg text-google-text border border-google-border hover:bg-muted rounded-full",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-8 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
