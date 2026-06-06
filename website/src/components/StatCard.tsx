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
      className={`relative overflow-hidden p-6 rounded-2xl border backdrop-blur-xl transition-all duration-300 ${onClick ? 'cursor-pointer hover:-translate-y-1 hover:shadow-2xl hover:border-white/20 group' : ''} ${
        active
          ? 'bg-gradient-to-br from-violet-500/10 to-fuchsia-500/10 border-fuchsia-500/50 shadow-[0_0_30px_-5px_rgba(217,70,239,0.2)]'
          : 'bg-white/5 border-white/5 shadow-xl hover:shadow-fuchsia-500/10'
      }`}
    >
      <div className="flex items-center gap-4 relative z-10">
        <div className={`p-3 rounded-xl transition-colors ${active ? 'bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 text-fuchsia-400' : `${bgClass} ${colorClass}`}`}>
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
