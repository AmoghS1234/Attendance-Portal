import { supabase } from '../lib/supabase'

export type AuditAction = 
  | 'ATTENDANCE_OVERRIDE'
  | 'SESSION_STARTED'
  | 'SESSION_ENDED'
  | 'SESSION_DELETED'
  | 'DEVICE_REGISTERED'
  | 'DEVICE_UNLINKED'
  | 'STUDENT_ENROLLED'
  | 'BULK_STUDENT_ENROLLED'
  | 'STUDENT_DELETED'
  | 'COURSE_CREATED'
  | 'COURSE_DELETED'
  | 'TAG_MAPPED'
  | 'TAG_DELETED'

export interface AuditLogItem {
  id: string
  user_id: string | null
  action: AuditAction | string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown>
  ip_address?: string | null
  created_at: string
  users?: {
    name: string
    username: string
    role: string
  } | null
}

export const auditService = {
  /**
   * Non-blocking action logging. Never crashes or interrupts user actions if logging fails.
   */
  async logAction(
    action: AuditAction | string,
    entityType: string,
    entityId?: string | null,
    details: Record<string, unknown> = {}
  ): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      await supabase.from('audit_logs').insert({
        user_id: user.id,
        action,
        entity_type: entityType,
        entity_id: entityId || null,
        details,
      })
    } catch (err) {
      console.warn('[AUDIT] Failed to record audit log:', err)
    }
  },

  async getLogs(options?: { limit?: number; action?: string; entityType?: string }) {
    const limit = options?.limit || 100
    let query = supabase
      .from('audit_logs')
      .select('*, users(name, username, role)')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (options?.action) {
      query = query.eq('action', options.action)
    }
    if (options?.entityType) {
      query = query.eq('entity_type', options.entityType)
    }

    return query
  }
}

