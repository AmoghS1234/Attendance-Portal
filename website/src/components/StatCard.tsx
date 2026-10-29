import type { ElementType } from 'react'
import { ArrowRight } from 'lucide-react'

interface StatCardProps {
  icon: ElementType
  label: string
  value: string | number
  colorClass?: string
  bgClass?: string
  active?: boolean
  onClick?: () => void
}

export default function StatCard({ icon: Icon, label, value, active, onClick }: StatCardProps) {
  const isNav = onClick && typeof value === 'string'
  
  return (
    <div
      onClick={onClick}
      className={`relative p-5 rounded-xl border transition-all duration-200 shadow-xs ${
        onClick ? 'cursor-pointer hover:border-foreground/30 hover:shadow-sm group active:scale-[0.99]' : ''
      } ${
        active
          ? 'bg-secondary border-foreground/30'
          : 'bg-card border-border hover:bg-secondary/40'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
            {label}
          </p>
          <p className="text-2xl font-bold text-foreground mt-1.5 tracking-tight font-mono">
            {value}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20 group-hover:bg-primary group-hover:text-primary-foreground transition-all shrink-0 shadow-2xs">
          <Icon className="w-4 h-4" />
        </div>
      </div>
      {onClick && (
        <div className="mt-3 pt-2.5 border-t border-border/50 flex items-center justify-between text-[11px] text-muted-foreground group-hover:text-foreground transition-colors">
          <span className="font-medium">{isNav ? 'Open Module' : 'View Details'}</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </div>
      )}
    </div>
  )
}
