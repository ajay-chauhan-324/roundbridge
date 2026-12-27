import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { MailCheck, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { deleteAccount, requestMyVerificationEmail, type AuthUser } from '@/features/auth/api/authApi'
import { ApiError } from '@/lib/apiClient'

interface AccountSecuritySectionProps {
  user: AuthUser
}

/**
 * Email verification status and permanent account deletion, shared by the candidate and
 * recruiter settings pages. Deletion is irreversible, so it asks for the password and an
 * explicit typed confirmation; the server re-checks the password.
 */
export function AccountSecuritySection({ user }: AccountSecuritySectionProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [verificationState, setVerificationState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function handleDelete(event: FormEvent) {
    event.preventDefault()
    setDeleteError(null)
    setIsDeleting(true)
    try {
      await deleteAccount(password)
      queryClient.clear()
      navigate('/', { replace: true })
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Could not delete your account. Please try again.')
      setIsDeleting(false)
    }
  }

  return (
    <section className="mt-6 rounded-lg border border-hairline bg-paper-50 p-5 shadow-tag">
      <h2 className="text-md font-medium text-ink-900">Account security</h2>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-ink-700">
          <MailCheck size={15} aria-hidden="true" className={user.emailVerified ? 'text-amber-600' : 'text-ink-500'} />
          {user.emailVerified ? `${user.email} is verified.` : `${user.email} is not verified yet.`}
        </p>
        {!user.emailVerified && (
          <Button
            type="button"
            disabled={verificationState !== 'idle'}
            onClick={() => {
              setVerificationState('sending')
              requestMyVerificationEmail()
                .catch(() => undefined)
                .finally(() => setVerificationState('sent'))
            }}
          >
            {verificationState === 'sent' ? 'Link sent — check your email' : verificationState === 'sending' ? 'Sending…' : 'Send verification link'}
          </Button>
        )}
      </div>
      {!user.emailVerified && (
        <p className="mt-2 text-xs text-ink-500">
          Interviews booked under your email address before you had an account appear here once the address is verified.
        </p>
      )}

      <div className="mt-6 border-t border-hairline pt-5">
        <h3 className="text-sm font-medium text-ink-900">Delete account</h3>
        <p className="mt-1 text-sm text-ink-700">
          {user.accountType === 'recruiter'
            ? 'Cancels upcoming interviews on your jobs, closes your jobs, and erases your personal data. This cannot be undone.'
            : 'Cancels your upcoming interviews, withdraws active applications, deletes your resumes, and erases your personal data. This cannot be undone.'}
        </p>
        {!isDeleteOpen ? (
          <Button type="button" variant="danger" className="mt-4" onClick={() => setIsDeleteOpen(true)}>
            <Trash2 size={14} aria-hidden="true" />
            Delete my account
          </Button>
        ) : (
          <form onSubmit={handleDelete} className="mt-4 flex flex-col gap-3" noValidate>
            <label className="flex flex-col gap-1 text-sm text-ink-700">
              Current password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="rounded-md border border-hairline bg-paper-50 px-3 py-2 text-base text-ink-900 focus-visible:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-ink-700">
              Type DELETE to confirm
              <input
                type="text"
                autoComplete="off"
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                className="rounded-md border border-hairline bg-paper-50 px-3 py-2 text-base text-ink-900 focus-visible:outline-none"
              />
            </label>
            {deleteError && (
              <p role="alert" className="text-sm text-conflict">
                {deleteError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="danger" disabled={isDeleting || password.length === 0 || confirmText !== 'DELETE'}>
                {isDeleting ? 'Deleting…' : 'Permanently delete account'}
              </Button>
              <Button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setIsDeleteOpen(false)
                  setPassword('')
                  setConfirmText('')
                  setDeleteError(null)
                }}
              >
                Keep my account
              </Button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
