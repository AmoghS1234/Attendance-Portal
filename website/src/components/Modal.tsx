import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X, AlertCircle } from 'lucide-react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string | ReactNode
  subtitle?: string
  error?: string | null
  children: ReactNode
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  footer?: ReactNode
}

export default function Modal({ 
  isOpen, 
  onClose, 
  title, 
  subtitle,
  error, 
  children,
  maxWidth = 'md',
  footer
}: ModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    dialogRef.current?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
        if (focusables.length === 0) {
          e.preventDefault()
          return
        }
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey) {
          if (document.activeElement === first || document.activeElement === dialogRef.current) {
            e.preventDefault()
            last.focus()
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }
      }
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
      previouslyFocused?.focus()
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  }[maxWidth]

  const modalElement = (
    <div className="fixed inset-0 z-[100] overflow-y-auto">
      {/* Click outside backdrop handler */}
      <div 
        className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
        aria-hidden="true" 
      />

      {/* Centering wrapper that safely handles vertical overflow */}
      <div className="min-h-full flex items-center justify-center p-3 sm:p-6 text-center">
        {/* Modal Dialog Card */}
        <div 
          ref={dialogRef}
          tabIndex={-1}
          className={`relative bg-card border border-border rounded-2xl w-full ${maxWidthClass} shadow-2xl flex flex-col max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3rem)] z-10 text-left my-auto animate-in fade-in zoom-in-95 duration-150 focus:outline-none`}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          {/* Sticky Header */}
          <div className="flex items-start justify-between p-5 sm:p-6 pb-4 border-b border-border/80 shrink-0 bg-card rounded-t-2xl">
            <div className="pr-4" id={titleId}>
              {typeof title === 'string' ? (
                <h3 className="text-lg font-bold text-foreground tracking-tight">{title}</h3>
              ) : (
                title
              )}
              {subtitle && (
                <p className="text-xs text-muted-foreground mt-1 leading-normal">{subtitle}</p>
              )}
            </div>
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-lg transition-colors shrink-0 -mr-1 -mt-1 cursor-pointer"
              title="Close dialog (Esc)"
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

          {/* Optional Sticky Footer */}
          {footer && (
            <div className="p-4 sm:p-5 border-t border-border/80 shrink-0 bg-secondary/20 rounded-b-2xl">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  )

  return createPortal(modalElement, document.body)
}
