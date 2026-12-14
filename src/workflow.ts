export type Role = 'author' | 'coordinator' | 'reviewer' | 'approver'
export type State = 'draft' | 'review' | 'returned' | 'accepted' | 'authorized'
type Action = 'submit' | 'return' | 'accept' | 'authorize'
type Context = {
  role: Role
  assigned: boolean
  current: boolean
  total: number
  verified: number
  reason?: string
}

// The caller derives context from persisted records and authenticated membership.
export function transition(state: State, action: Action, ctx: Context): State {
  if (!ctx.current) throw Error('STALE_VERSION')
  if (state === 'draft' && action === 'submit' && ctx.role === 'coordinator' && ctx.total > 0) return 'review'
  if (state === 'review' && ctx.role === 'reviewer' && ctx.assigned) {
    if (action === 'return') {
      if (!ctx.reason?.trim()) throw Error('MISSING_REASON')
      return 'returned'
    }
    if (action === 'accept') {
      requireEvidence(ctx)
      return 'accepted'
    }
  }
  if (state === 'accepted' && action === 'authorize' && ctx.role === 'approver') {
    requireEvidence(ctx)
    return 'authorized'
  }
  throw Error('INVALID_TRANSITION')
}
function requireEvidence(ctx: Context) {
  if (ctx.total <= 0 || ctx.verified !== ctx.total) throw Error('UNVERIFIED')
}
