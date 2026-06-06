import { useEffect, useState } from 'react'
import { Plus, Trash2, Search, Smartphone, ChevronDown, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'

export default function Devices() {
  const [loading, setLoading] = useState(true)
  const [devices, setDevices] = useState<any[]>([])
  const [students, setStudents] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newDevice, setNewDevice] = useState({ usn: '', mac_address: '' })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const [d, s] = await Promise.all([
      supabase.from('device_registry').select('*, students(name)').order('registered_at', { ascending: false }),
      supabase.from('students').select('usn, name')
    ])
    if (d.data) setDevices(d.data)
    if (s.data) setStudents(s.data)
    setLoading(false)
  }

  const registerDevice = async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await supabase.from('device_registry').upsert({
      usn: newDevice.usn.toUpperCase(),
      mac_address: newDevice.mac_address.toLowerCase(),
    })

    if (error) { setModalError(error.message); setModalLoading(false); return }
    setShowModal(false)
    setNewDevice({ usn: '', mac_address: '' })
    setModalLoading(false)
    fetchData()
  }

  const deleteDevice = async (usn: string) => {
    if (!confirm(`Remove device binding for ${usn}? They will have to re-register on their next connection.`)) return
    const { data, error } = await supabase.from('device_registry').delete().eq('usn', usn).select()
    if (error) alert(error.message)
    else if (!data || data.length === 0) alert('Deletion failed. You may not have permission to delete this device.')
    else fetchData()
  }

  const filteredDevices = devices.filter(d => 
    d.usn.toLowerCase().includes(searchQuery.toLowerCase()) || 
    d.mac_address.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.students?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const columns: Column<any>[] = [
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
        <DataTable data={filteredDevices} columns={columns} keyExtractor={(d) => d.usn} emptyMessage="No devices registered" />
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
            <label className="block text-sm font-medium text-muted-foreground mb-1">MAC Address</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary font-mono lowercase" placeholder="aa:bb:cc:dd:ee:ff" value={newDevice.mac_address} onChange={(e) => setNewDevice({ ...newDevice, mac_address: e.target.value })} />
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
