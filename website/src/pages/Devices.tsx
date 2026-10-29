import { Plus, Trash2, Search, Smartphone, ChevronDown, Loader2 } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { useDevices } from '../hooks/useDevices'
import type { DeviceItem } from '../services/devices'

export default function Devices() {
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

  const columns: Column<DeviceItem>[] = [
    { header: 'USN', accessor: (d) => <span className="font-mono text-indigo-300 font-medium">{d.usn}</span> },
    { header: 'Student Name', accessor: (d) => <span className="text-foreground">{d.students?.name || '—'}</span> },
    { header: 'MAC Address', accessor: (d) => <span className="font-mono text-muted-foreground">{d.mac_address}</span> },
    { header: 'Registered', accessor: (d) => <span className="text-muted-foreground">{new Date(d.registered_at).toLocaleDateString()}</span> },
    { 
      header: '', 
      accessor: (d) => (
        <button onClick={() => deleteDevice(d.usn)} className="text-muted-foreground hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10 float-right">
          <Trash2 className="w-4 h-4" />
        </button>
      ) 
    }
  ]

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
    </div>
  )

  return (
    <div className="space-y-6 page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Devices</h1>
          <p className="text-muted-foreground mt-1">Manage MAC address bindings for anti-proxy enforcement</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setModalError(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-foreground text-sm font-semibold rounded-lg transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" /> Register Device
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search devices..."
          className="w-full pl-9 pr-3 py-2 bg-card border border-border backdrop-blur-md rounded-lg text-foreground placeholder-zinc-500 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      <div className="bg-card border border-border backdrop-blur-md rounded-2xl overflow-hidden">
        <DataTable data={devices} columns={columns} keyExtractor={(d) => d.usn} emptyMessage="No devices registered" />
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><Smartphone className="w-5 h-5 text-primary" /> Register Device</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Student USN</label>
            <div className="relative">
              <select className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8" value={newDevice.usn} onChange={(e) => setNewDevice({ ...newDevice, usn: e.target.value })}>
                <option value="">— Select Student —</option>
                {students.map((s) => <option key={s.usn} value={s.usn}>{s.usn} — {s.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Device MAC Address</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary font-mono uppercase" placeholder="AA:BB:CC:DD:EE:FF" value={newDevice.mac_address} onChange={(e) => setNewDevice({ ...newDevice, mac_address: e.target.value.toUpperCase() })} />
            <p className="text-xs text-muted-foreground mt-1">Universal format: 12 hex digits separated by colons</p>
          </div>
          <button onClick={registerDevice} disabled={modalLoading || !newDevice.usn || !newDevice.mac_address}
            className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-foreground font-semibold rounded-lg transition-colors mt-6">
            {modalLoading ? 'Registering...' : 'Register Device'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
