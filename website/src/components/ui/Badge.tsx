import React from 'react'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline'
  size?: 'sm' | 'md'
}

export const Badge: React.FC<BadgeProps> = ({
  className = '',
  variant = 'default',
  size = 'md',
  children,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center font-bold rounded-md transition-colors tracking-tight'

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-0.5',
  }

  const variantStyles = {
    default:
      'bg-secondary text-foreground border border-border font-bold',
    primary:
      'bg-primary/10 text-primary border border-primary/25 font-bold',
    secondary:
      'bg-secondary text-foreground border border-border font-bold',
    success:
      'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 font-bold',
    warning:
      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-bold',
    destructive:
      'bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30 font-bold',
    outline:
      'border border-border text-foreground bg-transparent font-bold',
  }

  return (
    <span
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  )
}
