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
    'inline-flex items-center font-semibold rounded-md transition-colors'

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-0.5',
  }

  const variantStyles = {
    default:
      'bg-secondary text-secondary-foreground border border-border/70',
    primary:
      'bg-foreground/10 text-foreground border border-foreground/20 font-semibold',
    secondary:
      'bg-secondary text-secondary-foreground border border-border/70',
    success:
      'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
    warning:
      'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
    destructive:
      'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20',
    outline:
      'border border-border text-foreground bg-transparent',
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
