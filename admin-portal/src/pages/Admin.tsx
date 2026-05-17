import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users, GraduationCap, Layers, Smartphone, Plus, Trash2,
  ChevronDown, Search, X, UserPlus, BookOpen, Tag
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'

type Tab = 'teachers' | 'classes' | 'students' | 'devices' | 'rfid'

export default function Admin() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const [activeTab, setActiveTab] = useState<Tab>('teachers')

  // Data
  const [teachers, setTeachers] = useState<any[]>([])
  const [classes, setClasses] = useState<any[]>([])
  const [students, setStudents] = useState<any[]>([])
  const [devices, setDevices] = useState<any[]>([])
  const [rfidTags, setRfidTags] = useState<any[]>([])

  // Modal state
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  // Search
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    checkUser()
  }, [])

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { navigate('/login'); return }

    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single()

    if (!profile || profile.role !== 'admin') {
      navigate('/dashboard')
      return
    }

    setUser(profile)
    await fetchAll()
    setLoading(false)
  }

  const fetchAll = async () => {
    const [t, c, s, d, r] = await Promise.all([
      supabase.from('users').select('*').eq('role', 'teacher').order('created_at', { ascending: false }),
      supabase.from('classes').select('*, users(name)').order('created_at', { ascending: false }),
      supabase.from('students').select('*, classes(name)').order('usn', { ascending: true }),
      supabase.from('device_registry').select('*, students(name)').order('registered_at', { ascending: false }),
      supabase.from('rfid_tags').select('*, users(name), classes(name)').order('created_at', { ascending: false }),
    ])
    if (t.data) setTeachers(t.data)
    if (c.data) setClasses(c.data)
    if (s.data) setStudents(s.data)
    if (d.data) setDevices(d.data)
    if (r.data) setRfidTags(r.data)
  }

  // ─── Filtering ──────────────────────────────────────────────────
  const filterData = (data: any[], keys: string[]) => {
    if (!searchQuery.trim()) return data
    const q = searchQuery.toLowerCase()
    return data.filter((item) =>
      keys.some((key) => {
        const val = key.includes('.') ? key.split('.').reduce((o, k) => o?.[k], item) : item[key]
        return val && String(val).toLowerCase().includes(q)
      })
    )
  }

  // ─── Create Teacher ─────────────────────────────────────────────
  const [newTeacher, setNewTeacher] = useState({ email: '', password: '', name: '', username: '', offline_pin: '' })

  const createTeacher = async () => {
    setModalLoading(true)
    setModalError(null)

    // 1. Create auth user via Supabase Admin (requires service role — we call Edge Function or use signup)
    const { data: authData, error: authErr } = await supabase.auth.signUp({
      email: newTeacher.email,
      password: newTeacher.password,
    })

    if (authErr || !authData.user) {
      setModalError(authErr?.message || 'Failed to create auth user')
      setModalLoading(false)
      return
    }

    // 2. Insert into public.users table
    const { error: insertErr } = await supabase.from('users').insert({
      id: authData.user.id,
      name: newTeacher.name,
      username: newTeacher.username,
      role: 'teacher',
      offline_pin: newTeacher.offline_pin || null,
    })

    if (insertErr) {
      setModalError(insertErr.message)
      setModalLoading(false)
      return
    }

    setShowModal(false)
    setNewTeacher({ email: '', password: '', name: '', username: '', offline_pin: '' })
    setModalLoading(false)
    await fetchAll()
  }

  // ─── Create Class ───────────────────────────────────────────────
  const [newClass, setNewClass] = useState({ name: '', teacher_id: '' })

  const createClass = async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await supabase.from('classes').insert({
      name: newClass.name,
      teacher_id: newClass.teacher_id || null,
    })

    if (error) { setModalError(error.message); setModalLoading(false); return }
    setShowModal(false)
    setNewClass({ name: '', teacher_id: '' })
    setModalLoading(false)
    await fetchAll()
  }

  // ─── Create Student ─────────────────────────────────────────────
  const [newStudent, setNewStudent] = useState({ usn: '', name: '', class_id: '' })

  const createStudent = async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await supabase.from('students').insert({
      usn: newStudent.usn.toUpperCase(),
      name: newStudent.name,
      class_id: newStudent.class_id || null,
    })

    if (error) { setModalError(error.message); setModalLoading(false); return }
    setShowModal(false)
    setNewStudent({ usn: '', name: '', class_id: '' })
    setModalLoading(false)
    await fetchAll()
  }

  // ─── Register Device ────────────────────────────────────────────
  const [newDevice, setNewDevice] = useState({ usn: '', mac_address: '' })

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
    await fetchAll()
  }

  // ─── Delete handlers ────────────────────────────────────────────
  const deleteStudent = async (usn: string) => {
    if (!confirm(`Permanently delete student ${usn}?`)) return
    await supabase.from('device_registry').delete().eq('usn', usn)
    await supabase.from('students').delete().eq('usn', usn)
    await fetchAll()
  }

  const deleteClass = async (id: string) => {
    if (!confirm('Permanently delete this class? Students in this class will be unassigned.')) return
    await supabase.from('students').update({ class_id: null }).eq('class_id', id)
    await supabase.from('classes').delete().eq('id', id)
    await fetchAll()
  }

  const deleteDevice = async (usn: string) => {
    if (!confirm(`Remove device binding for ${usn}?`)) return
    await supabase.from('device_registry').delete().eq('usn', usn)
    await fetchAll()
  }

  // ─── Create RFID Tag ──────────────────────────────────────────
  const [newRfid, setNewRfid] = useState({ tag_id: '', teacher_id: '', class_id: '', label: '' })

  const createRfidTag = async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await supabase.from('rfid_tags').upsert({
      tag_id: newRfid.tag_id.trim(),
      teacher_id: newRfid.teacher_id,
      class_id: newRfid.class_id,
      label: newRfid.label,
    })

    if (error) { setModalError(error.message); setModalLoading(false); return }
    setShowModal(false)
    setNewRfid({ tag_id: '', teacher_id: '', class_id: '', label: '' })
    setModalLoading(false)
    await fetchAll()
  }

  const deleteRfidTag = async (tag_id: string) => {
    if (!confirm(`Remove RFID tag ${tag_id}?`)) return
    await supabase.from('rfid_tags').delete().eq('tag_id', tag_id)
    await fetchAll()
  }

  // ─── Tab config ─────────────────────────────────────────────────
  const tabs: { key: Tab; label: string; icon: any; count: number }[] = [
    { key: 'teachers', label: 'Teachers', icon: Users, count: teachers.length },
    { key: 'classes', label: 'Classes', icon: Layers, count: classes.length },
    { key: 'students', label: 'Students', icon: GraduationCap, count: students.length },
    { key: 'devices', label: 'Devices', icon: Smartphone, count: devices.length },
    { key: 'rfid', label: 'RFID Tags', icon: Tag, count: rfidTags.length },
  ]

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    )
  }

  // ─── Modal Forms ────────────────────────────────────────────────
  const renderModalContent = () => {
    const inputClasses = "w-full px-3 py-2.5 bg-slate-900/50 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
    const labelClasses = "block text-sm font-medium text-slate-300 mb-1"

    switch (activeTab) {
      case 'teachers':
        return (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2"><UserPlus className="w-5 h-5 text-indigo-400" /> Create Teacher</h3>
            <div><label className={labelClasses}>Full Name</label>
              <input className={inputClasses} placeholder="Dr. Jane Doe" value={newTeacher.name} onChange={(e) => setNewTeacher({ ...newTeacher, name: e.target.value })} /></div>
            <div><label className={labelClasses}>Username</label>
              <input className={inputClasses} placeholder="jane.doe" value={newTeacher.username} onChange={(e) => setNewTeacher({ ...newTeacher, username: e.target.value })} /></div>
            <div><label className={labelClasses}>Email (for login)</label>
              <input type="email" className={inputClasses} placeholder="jane@college.edu" value={newTeacher.email} onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })} /></div>
            <div><label className={labelClasses}>Password</label>
              <input type="password" className={inputClasses} placeholder="••••••••" value={newTeacher.password} onChange={(e) => setNewTeacher({ ...newTeacher, password: e.target.value })} /></div>
            <div><label className={labelClasses}>Offline PIN (4 digits, for Pi)</label>
              <input className={inputClasses} placeholder="1234" maxLength={4} value={newTeacher.offline_pin} onChange={(e) => setNewTeacher({ ...newTeacher, offline_pin: e.target.value.replace(/\D/g, '') })} /></div>
            <button onClick={createTeacher} disabled={modalLoading || !newTeacher.name || !newTeacher.email || !newTeacher.password}
              className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors">
              {modalLoading ? 'Creating...' : 'Create Teacher'}
            </button>
          </div>
        )
      case 'classes':
        return (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2"><BookOpen className="w-5 h-5 text-indigo-400" /> Create Class</h3>
            <div><label className={labelClasses}>Class Name</label>
              <input className={inputClasses} placeholder="CS-A Section" value={newClass.name} onChange={(e) => setNewClass({ ...newClass, name: e.target.value })} /></div>
            <div>
              <label className={labelClasses}>Assign Teacher</label>
              <div className="relative">
                <select className={inputClasses + " appearance-none pr-8"} value={newClass.teacher_id} onChange={(e) => setNewClass({ ...newClass, teacher_id: e.target.value })}>
                  <option value="">— Unassigned —</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>
            <button onClick={createClass} disabled={modalLoading || !newClass.name}
              className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors">
              {modalLoading ? 'Creating...' : 'Create Class'}
            </button>
          </div>
        )
      case 'students':
        return (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2"><GraduationCap className="w-5 h-5 text-indigo-400" /> Add Student</h3>
            <div><label className={labelClasses}>USN</label>
              <input className={inputClasses + " font-mono uppercase"} placeholder="1RV22CS001" value={newStudent.usn} onChange={(e) => setNewStudent({ ...newStudent, usn: e.target.value })} /></div>
            <div><label className={labelClasses}>Full Name</label>
              <input className={inputClasses} placeholder="John Doe" value={newStudent.name} onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })} /></div>
            <div>
              <label className={labelClasses}>Assign to Class</label>
              <div className="relative">
                <select className={inputClasses + " appearance-none pr-8"} value={newStudent.class_id} onChange={(e) => setNewStudent({ ...newStudent, class_id: e.target.value })}>
                  <option value="">— No Class —</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>
            <button onClick={createStudent} disabled={modalLoading || !newStudent.usn || !newStudent.name}
              className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors">
              {modalLoading ? 'Adding...' : 'Add Student'}
            </button>
          </div>
        )
      case 'devices':
        return (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2"><Smartphone className="w-5 h-5 text-indigo-400" /> Register Device</h3>
            <div>
              <label className={labelClasses}>Student USN</label>
              <div className="relative">
                <select className={inputClasses + " appearance-none pr-8"} value={newDevice.usn} onChange={(e) => setNewDevice({ ...newDevice, usn: e.target.value })}>
                  <option value="">— Select Student —</option>
                  {students.map((s) => <option key={s.usn} value={s.usn}>{s.usn} — {s.name}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>
            <div><label className={labelClasses}>MAC Address</label>
              <input className={inputClasses + " font-mono lowercase"} placeholder="aa:bb:cc:dd:ee:ff" value={newDevice.mac_address} onChange={(e) => setNewDevice({ ...newDevice, mac_address: e.target.value })} /></div>
            <button onClick={registerDevice} disabled={modalLoading || !newDevice.usn || !newDevice.mac_address}
              className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors">
              {modalLoading ? 'Registering...' : 'Register Device'}
            </button>
          </div>
          )
      case 'rfid':
        return (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2"><Tag className="w-5 h-5 text-indigo-400" /> Map RFID Tag</h3>
            <div><label className={labelClasses}>Tag UID</label>
              <input className={inputClasses + " font-mono"} placeholder="A1B2C3D4" value={newRfid.tag_id} onChange={(e) => setNewRfid({ ...newRfid, tag_id: e.target.value })} /></div>
            <div>
              <label className={labelClasses}>Teacher</label>
              <div className="relative">
                <select className={inputClasses + " appearance-none pr-8"} value={newRfid.teacher_id} onChange={(e) => setNewRfid({ ...newRfid, teacher_id: e.target.value })}>
                  <option value="">— Select Teacher —</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className={labelClasses}>Class</label>
              <div className="relative">
                <select className={inputClasses + " appearance-none pr-8"} value={newRfid.class_id} onChange={(e) => setNewRfid({ ...newRfid, class_id: e.target.value })}>
                  <option value="">— Select Class —</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>
            <div><label className={labelClasses}>Display Label</label>
              <input className={inputClasses} placeholder="Dr. Jane — OS Lab" value={newRfid.label} onChange={(e) => setNewRfid({ ...newRfid, label: e.target.value })} /></div>
            <button onClick={createRfidTag} disabled={modalLoading || !newRfid.tag_id || !newRfid.teacher_id || !newRfid.class_id || !newRfid.label}
              className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors">
              {modalLoading ? 'Mapping...' : 'Map RFID Tag'}
            </button>
          </div>
        )
    }
  }

  // ─── Table Renderers ────────────────────────────────────────────
  const renderTeachersTable = () => {
    const filtered = filterData(teachers, ['name', 'username'])
    return (
      <table className="w-full text-left text-sm text-slate-300">
        <thead className="bg-slate-800 text-xs uppercase text-slate-400 font-semibold border-b border-slate-700">
          <tr>
            <th className="px-6 py-4">Name</th>
            <th className="px-6 py-4">Username</th>
            <th className="px-6 py-4">Offline PIN</th>
            <th className="px-6 py-4">Created</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((t) => (
            <tr key={t.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
              <td className="px-6 py-4 font-medium text-white">{t.name}</td>
              <td className="px-6 py-4 font-mono text-indigo-300">{t.username}</td>
              <td className="px-6 py-4 font-mono">{t.offline_pin || <span className="text-slate-600">—</span>}</td>
              <td className="px-6 py-4 text-slate-400">{new Date(t.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  const renderClassesTable = () => {
    const filtered = filterData(classes, ['name', 'users.name'])
    return (
      <table className="w-full text-left text-sm text-slate-300">
        <thead className="bg-slate-800 text-xs uppercase text-slate-400 font-semibold border-b border-slate-700">
          <tr>
            <th className="px-6 py-4">Class Name</th>
            <th className="px-6 py-4">Teacher</th>
            <th className="px-6 py-4">Students</th>
            <th className="px-6 py-4"></th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((c) => (
            <tr key={c.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
              <td className="px-6 py-4 font-medium text-white">{c.name}</td>
              <td className="px-6 py-4">{c.users?.name || <span className="text-amber-400 text-xs">Unassigned</span>}</td>
              <td className="px-6 py-4">
                <span className="px-2 py-0.5 rounded-full bg-slate-700 text-slate-300 text-xs font-medium">
                  {students.filter((s) => s.class_id === c.id).length}
                </span>
              </td>
              <td className="px-6 py-4">
                <button onClick={() => deleteClass(c.id)} className="text-red-400/60 hover:text-red-400 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  const renderStudentsTable = () => {
    const filtered = filterData(students, ['usn', 'name', 'classes.name'])
    return (
      <table className="w-full text-left text-sm text-slate-300">
        <thead className="bg-slate-800 text-xs uppercase text-slate-400 font-semibold border-b border-slate-700">
          <tr>
            <th className="px-6 py-4">USN</th>
            <th className="px-6 py-4">Name</th>
            <th className="px-6 py-4">Class</th>
            <th className="px-6 py-4">Device</th>
            <th className="px-6 py-4"></th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((s) => {
            const device = devices.find((d) => d.usn === s.usn)
            return (
              <tr key={s.usn} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                <td className="px-6 py-4 font-mono text-indigo-300 font-medium">{s.usn}</td>
                <td className="px-6 py-4 text-white">{s.name}</td>
                <td className="px-6 py-4">{s.classes?.name || <span className="text-amber-400 text-xs">Unassigned</span>}</td>
                <td className="px-6 py-4">
                  {device ? (
                    <span className="font-mono text-xs text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">
                      {device.mac_address}
                    </span>
                  ) : (
                    <span className="text-xs text-red-400/70">Not Registered</span>
                  )}
                </td>
                <td className="px-6 py-4">
                  <button onClick={() => deleteStudent(s.usn)} className="text-red-400/60 hover:text-red-400 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }

  const renderDevicesTable = () => {
    const filtered = filterData(devices, ['usn', 'mac_address', 'students.name'])
    return (
      <table className="w-full text-left text-sm text-slate-300">
        <thead className="bg-slate-800 text-xs uppercase text-slate-400 font-semibold border-b border-slate-700">
          <tr>
            <th className="px-6 py-4">USN</th>
            <th className="px-6 py-4">Student Name</th>
            <th className="px-6 py-4">MAC Address</th>
            <th className="px-6 py-4">Registered</th>
            <th className="px-6 py-4"></th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((d) => (
            <tr key={d.usn} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
              <td className="px-6 py-4 font-mono text-indigo-300 font-medium">{d.usn}</td>
              <td className="px-6 py-4 text-white">{d.students?.name || '—'}</td>
              <td className="px-6 py-4 font-mono text-sm">{d.mac_address}</td>
              <td className="px-6 py-4 text-slate-400">{new Date(d.registered_at).toLocaleDateString()}</td>
              <td className="px-6 py-4">
                <button onClick={() => deleteDevice(d.usn)} className="text-red-400/60 hover:text-red-400 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  const renderRfidTable = () => {
    const filtered = filterData(rfidTags, ['tag_id', 'label', 'users.name', 'classes.name'])
    return (
      <table className="w-full text-left text-sm text-slate-300">
        <thead className="bg-slate-800 text-xs uppercase text-slate-400 font-semibold border-b border-slate-700">
          <tr>
            <th className="px-6 py-4">Tag UID</th>
            <th className="px-6 py-4">Label</th>
            <th className="px-6 py-4">Teacher</th>
            <th className="px-6 py-4">Class</th>
            <th className="px-6 py-4"></th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((r) => (
            <tr key={r.tag_id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
              <td className="px-6 py-4 font-mono text-amber-300 font-medium">{r.tag_id}</td>
              <td className="px-6 py-4 text-white">{r.label}</td>
              <td className="px-6 py-4">{r.users?.name || '—'}</td>
              <td className="px-6 py-4">{r.classes?.name || '—'}</td>
              <td className="px-6 py-4">
                <button onClick={() => deleteRfidTag(r.tag_id)} className="text-red-400/60 hover:text-red-400 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  const currentData = { teachers, classes, students, devices, rfid: rfidTags }[activeTab] || []
  const renderTable = { teachers: renderTeachersTable, classes: renderClassesTable, students: renderStudentsTable, devices: renderDevicesTable, rfid: renderRfidTable }[activeTab]

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans selection:bg-indigo-500/30">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => { setActiveTab(t.key); setSearchQuery(''); }}
              className={`p-5 rounded-2xl border transition-all text-left group ${
                activeTab === t.key
                  ? 'bg-indigo-500/10 border-indigo-500/50 shadow-[0_0_20px_-5px_rgba(99,102,241,0.3)]'
                  : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${activeTab === t.key ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-800 text-slate-500 group-hover:text-slate-400'}`}>
                  <t.icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">{t.label}</p>
                  <p className="text-2xl font-bold text-white">{t.count}</p>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between mb-4 gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-full pl-9 pr-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <button
            onClick={() => { setShowModal(true); setModalError(null); }}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold rounded-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add {activeTab === 'teachers' ? 'Teacher' : activeTab === 'classes' ? 'Class' : activeTab === 'students' ? 'Student' : activeTab === 'devices' ? 'Device' : 'RFID Tag'}
          </button>
        </div>

        {/* Data Table */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden">
          {currentData.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <p className="text-lg font-medium mb-1">No {activeTab} found</p>
              <p className="text-sm">Click the "Add" button above to create one.</p>
            </div>
          ) : (
            renderTable()
          )}
        </div>
      </main>

      {/* ── Create Modal ─────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
          <div className="relative bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            {modalError && (
              <div className="mb-4 bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm">
                {modalError}
              </div>
            )}
            {renderModalContent()}
          </div>
        </div>
      )}
    </div>
  )
}
