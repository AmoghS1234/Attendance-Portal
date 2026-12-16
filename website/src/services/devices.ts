import { supabase } from '../lib/supabase'

export interface DeviceItem {
  usn: string
  mac_address: string
  registered_at: string
  students?: { name: string } | null
}

const PAGE_SIZE = 1000

async function fetchAllPaginated<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
) {
  const allRows: T[] = []
  let from = 0
  while (true) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1)
    if (error) return { data: null as T[] | null, error }
    const rows = data || []
    allRows.push(...rows)
    if (rows.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return { data: allRows, error: null }
}

export const devicesService = {
  async getAll() {
    return fetchAllPaginated<DeviceItem>((from, to) =>
      supabase
        .from('device_registry')
        .select('*, students(name)')
        .order('registered_at', { ascending: false })
        .order('usn', { ascending: true })
        .range(from, to)
    )
  },

  async getStudents() {
    return fetchAllPaginated<{ usn: string; name: string }>((from, to) =>
      supabase
        .from('students')
        .select('usn, name')
        .order('usn', { ascending: true })
        .range(from, to)
    )
  },

  async register(usn: string, macAddress: string) {
    return supabase.from('device_registry').upsert({
      usn: usn.toUpperCase().trim(),
      mac_address: macAddress.toUpperCase().trim().replace(/-/g, ':'),
    })
  },

  async delete(usn: string) {
    return supabase.from('device_registry').delete().eq('usn', usn).select()
  }
}
