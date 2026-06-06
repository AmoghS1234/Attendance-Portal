import type { ElementType } from 'react'
import { ArrowRight } from 'lucide-react'

interface StatCardProps {
  icon: ElementType
  label: string
  value: string | number
  colorClass: string
  bgClass: string
  active?: boolean
  onClick?: () => void
}

export default function StatCard({ icon: Icon, label, value, colorClass, bgClass, active, onClick }: StatCardProps) {
  const isNav = onClick && typeof value === 'string'
  
  return (
    <div
      onClick={onClick}
      className={`p-6 rounded-2xl border transition-all duration-200 ${onClick ? 'cursor-pointer hover:scale-[1.02] hover:shadow-lg' : ''} ${
        active
          ? 'bg-indigo-500/10 border-indigo-500/50 shadow-[0_0_20px_-5px_rgba(99,102,241,0.3)]'
          : 'bg-zinc-900 border border-zinc-800/50 backdrop-blur-md/50 border-zinc-800 hover:border-zinc-700'
      }`}
    >
      <div className="flex items-center gap-4">
        <div className={`p-3 rounded-xl ${active ? 'bg-indigo-500/20 text-indigo-400' : `${bgClass} ${colorClass}`}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          {isNav ? (
            <>
              <p className="text-lg font-bold text-white">{value}</p>
              <p className="text-sm text-zinc-400 mt-0.5">{label}</p>
            </>
          ) : (
            <>
              <p className="text-sm text-zinc-400 font-medium">{label}</p>
              <p className="text-3xl font-bold text-white mt-1">{value}</p>
            </>
          )}
        </div>
        {onClick && (
          <ArrowRight className="w-5 h-5 text-zinc-600 group-hover:text-zinc-400 transition-colors shrink-0" />
        )}
      </div>
    </div>
  )
}
