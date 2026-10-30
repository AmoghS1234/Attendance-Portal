import { Plus, Trash2, Search, Smartphone, ChevronDown, Loader2, ShieldCheck, ShieldAlert } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useDevices } from '../hooks/useDevices'
import { useAuth } from '../contexts/AuthContext'
import type { DeviceItem } from '../services/devices'

export default function Devices() {
  const { user } = useAuth()
  const {
    loading,
    devices,
    students,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newDevice,
    setNewDevice,
    registerDevice,
    deleteDevice
  } = useDevices()

  const isAdmin = user?.role === 'admin'

  const columns: Column<DeviceItem>[] = [
    { 
      header: 'USN', 
      accessor: (d) => <span className="font-mono text-xs font-semibold text-primary">{d.usn}</span> 
    },
    { 
      header: 'Student Name', 
      accessor: (d) => <span className="text-sm font-medium text-foreground">{d.students?.name || '—'}</span> 
    },
    { 
      header: 'Hardware MAC Address', 
      accessor: (d) => (
        <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
          {d.mac_address}
        </span>
      ) 
    },
    { 
      header: 'Registration Date', 
      accessor: (d) => <span className="text-xs text-muted-foreground">{new Date(d.registered_at).toLocaleDateString()}</span> 
    },
    { 
      header: '', 
      accessor: (d) => (
        isAdmin ? (
          <button 
            onClick={() => deleteDevice(d.usn)} 
            className="text-muted-foreground hover:text-destructive transition-colors p-1.5 rounded hover:bg-destructive/10 float-right cursor-pointer"
            title="Unlink Device"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        ) : null
      ) 
    }
  ]

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  )

  return (
    <div className="space-y-6 page-enter">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Registered Devices</h1>
            <Badge variant="secondary" size="sm">{devices.length} Bound</Badge>
            {!isAdmin && (
              <Badge variant="outline" size="sm" className="text-muted-foreground">
                Read-Only
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Hardware MAC address whitelist for 1-device-per-student anti-proxy attendance enforcement
          </p>
        </div>
        {isAdmin ? (
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => { setShowModal(true); setModalError(null); }}
          >
            Register Device
          </Button>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary/80 border border-border text-xs text-muted-foreground">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Admin-Enforced Registry</span>
          </div>
        )}
      </div>

      {!isAdmin && (
        <div className="bg-secondary/40 border border-border px-4 py-2.5 rounded-lg text-xs text-muted-foreground flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Device registry changes are restricted to administrators. Instructors can view student hardware bindings.</span>
        </div>
      )}

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by USN, student, MAC..."
          className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      {/* Data Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
        <DataTable data={devices} columns={columns} keyExtractor={(d) => d.usn} emptyMessage="No devices registered" />
      </div>

      {/* Register Device Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><Smartphone className="w-5 h-5 text-primary" /> Register Hardware Device</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Select Student (USN)
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                value={newDevice.usn} 
                onChange={(e) => setNewDevice({ ...newDevice, usn: e.target.value })}
              >
                <option value="">— Select Student —</option>
                {students.map((s) => <option key={s.usn} value={s.usn}>{s.usn} — {s.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Hardware MAC Address
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary font-mono uppercase text-sm" 
              placeholder="AA:BB:CC:DD:EE:FF" 
              value={newDevice.mac_address} 
              onChange={(e) => setNewDevice({ ...newDevice, mac_address: e.target.value.toUpperCase() })} 
            />
            <p className="text-[11px] text-muted-foreground mt-1">Universal format: 12 hex digits separated by colons</p>
          </div>

          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              className="flex-1" 
              isLoading={modalLoading} 
              disabled={!newDevice.usn || !newDevice.mac_address} 
              onClick={registerDevice}
            >
              Bind Device
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
