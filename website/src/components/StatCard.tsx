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
      className={`relative overflow-hidden p-6 rounded-2xl border backdrop-blur-xl transition-all duration-300 shadow-sm ${onClick ? 'cursor-pointer hover:-translate-y-1 hover:shadow-md hover:border-primary/50 group' : ''} ${
        active
          ? 'bg-primary/10 border-primary/30 shadow-[0_0_15px_rgba(var(--primary),0.1)]'
          : 'bg-card border-border hover:border-primary/30'
      }`}
    >
      <div className="flex items-center gap-4 relative z-10">
        <div className={`p-3 rounded-xl transition-colors ${active ? 'bg-primary/20 text-primary' : `${bgClass} ${colorClass}`}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          {isNav ? (
            <>
              <p className="text-lg font-bold text-foreground">{value}</p>
              <p className="text-sm text-muted-foreground mt-0.5">{label}</p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground font-medium">{label}</p>
              <p className="text-3xl font-bold text-foreground mt-1">{value}</p>
            </>
          )}
        </div>
        {onClick && (
          <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
        )}
      </div>
    </div>
  )
}
