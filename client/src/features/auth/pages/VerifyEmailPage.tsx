import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { verifyEmail } from '@/features/auth/api/authApi'
import { ApiError } from '@/lib/apiClient'
import { StandaloneCard } from '@/components/layout/StandaloneCard'
import { BRAND_NAME } from '@/lib/brand'

/** Landing page for the link in the verification email. A successful verification signs
 * the user in and sends them to their dashboard. */
export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const token = searchParams.get('token') ?? ''
  const [error, setError] = useState<string | null>(token ? null : 'This verification link is incomplete.')
  // Tokens are single-use: React StrictMode runs effects twice in development, so guard
  // against submitting the same token twice.
  const submitted = useRef(false)

  useEffect(() => {
    if (!token || submitted.current) return
    submitted.current = true
    verifyEmail(token)
      .then((data) => {
        queryClient.setQueryData(['user-session'], data)
        navigate(data.user.accountType === 'recruiter' ? '/recruiter/dashboard' : '/dashboard', { replace: true })
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
      })
  }, [token, navigate, queryClient])

  return (
    <StandaloneCard title={BRAND_NAME}>
      {error ? (
        <div role="alert">
          <h1 className="text-lg font-medium text-ink-900">We couldn't verify your email</h1>
          <p className="mt-2 text-sm text-ink-700">{error}</p>
          <p className="mt-4 text-sm text-ink-700">
            You can request a new link from the{' '}
            <Link to="/login" className="font-medium text-ink-900 underline">
              sign-in page
            </Link>
            .
          </p>
        </div>
      ) : (
        <p role="status" className="text-sm text-ink-700">
          Verifying your email…
        </p>
      )}
    </StandaloneCard>
  )
}
