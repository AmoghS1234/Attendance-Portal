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
      'bg-secondary text-secondary-foreground border border-border/80',
    primary:
      'bg-primary/10 text-primary border border-primary/25 font-semibold',
    secondary:
      'bg-secondary text-secondary-foreground border border-border',
    success:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25',
    warning:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25',
    destructive:
      'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25',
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
