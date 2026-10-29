import { supabase } from '../lib/supabase'

export interface DeviceItem {
  usn: string
  mac_address: string
  registered_at: string
  students?: { name: string } | null
}

export const devicesService = {
  async getAll() {
    return supabase
      .from('device_registry')
      .select('*, students(name)')
      .order('registered_at', { ascending: false })
  },

  async getStudents() {
    return supabase.from('students').select('usn, name')
  },

  async register(usn: string, macAddress: string) {
    return supabase.from('device_registry').upsert({
      usn: usn.toUpperCase().trim(),
      mac_address: macAddress.toUpperCase().trim(),
    })
  },

  async delete(usn: string) {
    return supabase.from('device_registry').delete().eq('usn', usn).select()
  }
}

