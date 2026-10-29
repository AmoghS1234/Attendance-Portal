import { supabase, createIsolatedSignupClient } from '../lib/supabase'

export interface TeacherItem {
  id: string
  name: string
  username: string
  role: string
  created_at: string
  email?: string
}

export interface TeacherInput {
  email: string
  password: string
  name: string
  username: string
}

export const teachersService = {
  async getAll() {
    // Try the RPC that returns teachers with their auth email
    const rpcRes = await supabase.rpc('get_teacher_users_with_email')
    if (!rpcRes.error && rpcRes.data) {
      return rpcRes
    }
    // Fallback to public.users table
    return supabase
      .from('users')
      .select('*')
      .eq('role', 'teacher')
      .order('created_at', { ascending: false })
  },

  async create(input: TeacherInput) {
    // 1. Create auth user via ephemeral isolated client
    const isolatedClient = createIsolatedSignupClient()
    const { data: authData, error: authErr } = await isolatedClient.auth.signUp({
      email: input.email.trim(),
      password: input.password,
    })

    if (authErr || !authData.user) {
      throw new Error(authErr?.message || 'Failed to create auth user')
    }

    // 2. Insert into public.users
    const { error: insertErr } = await supabase.from('users').insert({
      id: authData.user.id,
      name: input.name.trim(),
      username: input.username.trim(),
      role: 'teacher'
    })

    if (insertErr) {
      // Cleanup orphaned auth user if insert fails
      await supabase.rpc('cleanup_orphaned_auth_user', { target_uid: authData.user.id })
      throw new Error(insertErr.message)
    }

    return authData.user
  },

  async delete(id: string) {
    return supabase.from('users').delete().eq('id', id)
  },

  async update(id: string, updates: { name: string; username: string }) {
    return supabase.from('users').update({
      name: updates.name.trim(),
      username: updates.username.trim()
    }).eq('id', id)
  }
}

