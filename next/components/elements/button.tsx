import { cn } from "@/lib/utils";
import React from "react";
import { LinkProps } from "next/link"; 

interface ButtonProps extends React.ComponentPropsWithoutRef<"button"> {
  variant?: "simple" | "outline" | "primary" | "muted";
  as?: any;
  className?: string;
  children?: React.ReactNode;
  href?: LinkProps["href"];
  target?: React.HTMLAttributeAnchorTarget;
  onClick?: () => void;
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  as: Tag = "button",
  className,
  children,
  ...props
}) => {
  
  const variants = {
    simple: "bg-transparent text-primary hover:text-brand border-none shadow-none hover:bg-brand-50 px-0 md:px-4",

    primary: "bg-brand text-white border border-brand hover:bg-brand-hover shadow-sm hover:-translate-y-0.5",

    outline: "bg-white border border-border text-primary hover:bg-brand-50 hover:border-brand",

    muted: "bg-neutral-100 border border-transparent text-neutral-600 hover:bg-neutral-200 hover:text-primary",
  };

  return (
    <Tag
      className={cn(
        "relative z-10 inline-flex min-h-11 items-center justify-center rounded-xl px-6 py-3 text-sm font-bold transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant] || variants.primary,
        className
      )}
      {...props}
    >
      {children ?? `Get Started`}
    </Tag>
  );
};
