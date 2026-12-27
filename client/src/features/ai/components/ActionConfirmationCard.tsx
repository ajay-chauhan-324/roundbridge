import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  confirmAiAction,
  declineAiAction,
  type AiAction,
  type AiAssistantScope,
  type AiConfirmationResponse,
} from '@/features/ai/api/aiApi'
import { ApiError } from '@/lib/apiClient'

type ConfirmationAction = Extract<AiAction, { type: 'confirmation_required' }>

interface ActionConfirmationCardProps {
  action: ConfirmationAction
  scope: AiAssistantScope
  /** Called once with the server's outcome after Confirm, or `null` after Cancel. */
  onResolved: (result: AiConfirmationResponse | null) => void
}

/**
 * The human-in-the-loop step for consequential AI actions. The assistant can only PROPOSE
 * booking, moving, cancelling or changing an application's status; nothing happens until the
 * signed-in user presses Confirm here. The server re-checks authorization at that moment.
 */
export function ActionConfirmationCard({ action, scope, onResolved }: ActionConfirmationCardProps) {
  const [state, setState] = useState<'idle' | 'confirming' | 'declining' | 'confirmed' | 'declined'>('idle')
  const [error, setError] = useState<string | null>(null)
  const resolved = state === 'confirmed' || state === 'declined'

  async function handleConfirm() {
    setState('confirming')
    setError(null)
    try {
      const result = await confirmAiAction(scope, action.actionId)
      setState('confirmed')
      onResolved(result)
    } catch (err) {
      setState('idle')
      setError(err instanceof ApiError ? err.message : 'Could not complete this action. Please try again.')
    }
  }

  async function handleDecline() {
    setState('declining')
    try {
      await declineAiAction(scope, action.actionId)
    } catch {
      // Declining is best-effort: an unconfirmed proposal simply expires on its own.
    }
    setState('declined')
    onResolved(null)
  }

  return (
    <div className="mt-2 max-w-[85%] self-start rounded-lg border border-amber-600/50 bg-paper-50 p-3 text-sm" role="group" aria-label="Confirm action">
      <p className="flex items-center gap-1.5 text-xs font-medium text-ink-700">
        <ShieldCheck size={14} aria-hidden="true" className="text-amber-600" />
        Needs your confirmation
      </p>
      <p className="mt-1.5 text-ink-900">{action.summary}</p>
      {error && (
        <p role="alert" className="mt-2 text-conflict">
          {error}
        </p>
      )}
      {resolved ? (
        <p className="mt-2 text-xs text-ink-500">{state === 'confirmed' ? 'Confirmed.' : 'Cancelled — nothing was changed.'}</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="primary" onClick={handleConfirm} disabled={state !== 'idle'}>
            {state === 'confirming' ? 'Confirming…' : 'Confirm'}
          </Button>
          <Button type="button" variant="secondary" onClick={handleDecline} disabled={state !== 'idle'}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  )
}
