import type { ReactNode } from 'react'
import { X, AlertCircle } from 'lucide-react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string | ReactNode
  subtitle?: string
  error?: string | null
  children: ReactNode
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl'
}

export default function Modal({ 
  isOpen, 
  onClose, 
  title, 
  subtitle,
  error, 
  children,
  maxWidth = 'md'
}: ModalProps) {
  if (!isOpen) return null

  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  }[maxWidth]

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background/80 backdrop-blur-sm p-4 sm:p-6 flex items-center justify-center min-h-screen">
      {/* Click outside backdrop handler */}
      <div 
        className="fixed inset-0" 
        onClick={onClose}
        aria-hidden="true" 
      />

      {/* Modal Dialog Card */}
      <div 
        className={`relative bg-card border border-border rounded-2xl w-full ${maxWidthClass} shadow-2xl flex flex-col max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3.5rem)] z-10 my-auto animate-in fade-in zoom-in-95 duration-150`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Sticky Header */}
        <div className="flex items-start justify-between p-5 sm:p-6 pb-4 border-b border-border/80 shrink-0">
          <div className="pr-4">
            {typeof title === 'string' ? (
              <h3 className="text-lg font-bold text-foreground tracking-tight">{title}</h3>
            ) : (
              title
            )}
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-lg transition-colors shrink-0 -mr-1 -mt-1"
            title="Close dialog"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content with min-h-0 for proper flexbox shrinking */}
        <div className="overflow-y-auto flex-1 min-h-0 p-5 sm:p-6 space-y-4 custom-scrollbar">
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive text-xs sm:text-sm p-3.5 rounded-lg flex items-start gap-2.5 shrink-0">
              <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              <span className="font-medium">{error}</span>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  )
}

