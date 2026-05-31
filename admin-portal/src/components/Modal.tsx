import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string | ReactNode
  error?: string | null
  children: ReactNode
}

export default function Modal({ isOpen, onClose, title, error, children }: ModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
        onClick={onClose}
      />
      <div className="relative bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col max-h-[90vh]">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
        
        <div className="mb-4 pr-6 shrink-0">
          {typeof title === 'string' ? (
            <h3 className="text-lg font-bold text-white">{title}</h3>
          ) : (
            title
          )}
        </div>

        <div className="overflow-y-auto flex-1 pr-1 custom-scrollbar">
          {error && (
            <div className="mb-4 bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm shrink-0">
              {error}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  )
}
