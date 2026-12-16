import { useEffect, useState, useCallback, useMemo } from 'react'
import { devicesService } from '../services/devices'
import type { DeviceItem } from '../services/devices'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { auditService } from '../services/audit'

export function useDevices() {
  const toast = useToast()
  const confirm = useConfirm()

  const [loading, setLoading] = useState(true)
  const [devices, setDevices] = useState<DeviceItem[]>([])
  const [students, setStudents] = useState<{ usn: string; name: string }[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newDevice, setNewDevice] = useState({ usn: '', mac_address: '' })

  const loadData = useCallback(async () => {
    try {
      const [d, s] = await Promise.all([
        devicesService.getAll(),
        devicesService.getStudents()
      ])
      if (d.data) setDevices(d.data as DeviceItem[])
      if (s.data) setStudents(s.data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const registerDevice = useCallback(async () => {
    const cleanMac = newDevice.mac_address.toUpperCase().trim().replace(/-/g, ':')
    // MAC address validation (normalized to AA:BB:CC:DD:EE:FF)
    const macRegex = /^([0-9A-F]{2}:){5}([0-9A-F]{2})$/
    if (!macRegex.test(cleanMac)) {
      setModalError('Invalid MAC format. Please use format AA:BB:CC:DD:EE:FF')
      return
    }

    setModalLoading(true)
    setModalError(null)

    const { error } = await devicesService.register(newDevice.usn, cleanMac)

    if (error) {
      if (error.message.includes('unique_mac') || error.message.includes('unique constraint')) {
        setModalError('This MAC address is already registered to another student.')
      } else {
        setModalError(error.message)
      }
      setModalLoading(false)
      return
    }

    setShowModal(false)
    setNewDevice({ usn: '', mac_address: '' })
    setModalLoading(false)
    toast.success(`Device linked to ${newDevice.usn.toUpperCase()}`)
    auditService.logAction('DEVICE_REGISTERED', 'device', newDevice.usn.toUpperCase(), {
      mac_address: cleanMac,
    })
    loadData()
  }, [newDevice, loadData, toast])

  const deleteDevice = useCallback(async (usn: string) => {
    const confirmed = await confirm({
      title: 'Unlink Device Binding',
      message: `Remove registered device for ${usn}? They will have to register their device on next attendance.`,
      confirmText: 'Unlink Device',
      danger: true,
    })

    if (!confirmed) return

    const { data, error } = await devicesService.delete(usn)
    if (error) {
      toast.error(error.message)
    } else if (!data || data.length === 0) {
      toast.error('Deletion failed. You may not have permission to delete this device.')
    } else {
      toast.success(`Unlinked device for ${usn}`)
      auditService.logAction('DEVICE_UNLINKED', 'device', usn)
      loadData()
    }
  }, [confirm, loadData, toast])

  const filteredDevices = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return devices
    return devices.filter(
      (d) =>
        d.usn.toLowerCase().includes(q) ||
        d.mac_address.toLowerCase().includes(q) ||
        d.students?.name?.toLowerCase().includes(q)
    )
  }, [devices, searchQuery])

  return {
    loading,
    devices: filteredDevices,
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
    deleteDevice,
    refreshDevices: loadData
  }
}
