import { env } from '../../config/env.js'
import { getNotificationTransport, type NotificationTransport } from './notificationTransport.js'

/** Account-lifecycle emails (verification, duplicate-registration notice, deletion
 * confirmation). Plain text only, like every other notification in this codebase. */

export function buildEmailVerificationUrl(rawToken: string): string {
  return `${env.CLIENT_ORIGIN}/verify-email?token=${encodeURIComponent(rawToken)}`
}

export async function sendEmailVerificationEmail(
  to: string,
  name: string,
  rawToken: string,
  transport: NotificationTransport = getNotificationTransport(),
): Promise<void> {
  await transport.send({
    to,
    subject: 'Verify your email for RoundBridge',
    body: [
      `Hi ${name},`,
      '',
      'Please confirm that this email address belongs to you:',
      buildEmailVerificationUrl(rawToken),
      '',
      'This link expires in 24 hours. If you did not create a RoundBridge account, you can ignore this email.',
    ].join('\n'),
  })
}

/** Sent instead of an error when someone registers with an address that already has a
 * verified account — the HTTP response stays identical so registration cannot be used to
 * discover which emails have accounts. */
export async function sendExistingAccountNoticeEmail(
  to: string,
  transport: NotificationTransport = getNotificationTransport(),
): Promise<void> {
  await transport.send({
    to,
    subject: 'Someone tried to register with your email on RoundBridge',
    body: [
      'Hi,',
      '',
      'Someone just tried to create a RoundBridge account with this email address, but an account already exists.',
      `If this was you, sign in instead: ${env.CLIENT_ORIGIN}/login`,
      '',
      'If it was not you, no action is needed — your account was not changed.',
    ].join('\n'),
  })
}

export async function sendAccountDeletedEmail(
  to: string,
  transport: NotificationTransport = getNotificationTransport(),
): Promise<void> {
  await transport.send({
    to,
    subject: 'Your RoundBridge account was deleted',
    body: [
      'Hi,',
      '',
      'Your RoundBridge account and its personal data have been deleted, as you requested.',
      'Upcoming interviews were cancelled and active applications were withdrawn.',
      '',
      'If you did not request this, please contact the platform operator.',
    ].join('\n'),
  })
}
