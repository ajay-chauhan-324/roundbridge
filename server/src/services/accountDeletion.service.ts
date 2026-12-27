import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { UserModel } from '../models/User.model.js'
import { ApplicationModel } from '../models/Application.model.js'
import { ResumeModel } from '../models/Resume.model.js'
import { InterviewModel } from '../models/Interview.model.js'
import { JobModel } from '../models/Job.model.js'
import { cancelInterview } from './interview.service.js'
import { deleteResumeFile } from './resume.service.js'
import { deleteAvatarForUser } from './avatar.service.js'
import { AppError } from '../middleware/errorHandler.js'
import { sendAccountDeletedEmail } from './notifications/accountNotifications.js'

/**
 * Self-service account deletion (data-subject erasure).
 *
 * Personal data is removed; the account document itself is kept as an anonymized tombstone
 * (`deletedAt` set, every personal field cleared) so the foreign keys of historical records —
 * a recruiter's past application list, a cancelled interview on someone's calendar — stay
 * valid without retaining who the person was.
 *
 * Steps are ordered so that a failure part-way leaves the account still signed-in-able and
 * the operation safely retryable: side effects that notify other people (cancellations) run
 * first, irreversible erasure runs next, and the account tombstone is written last.
 */

const ACTIVE_APPLICATION_STATUSES = ['applied', 'under_review', 'shortlisted', 'interview_in_progress'] as const
const ANONYMIZED_NAME = 'Deleted user'

export interface AccountDeletionSummary {
  cancelledInterviews: number
  withdrawnApplications: number
  deletedResumes: number
  closedJobs: number
}

function tombstoneEmail(userId: string): string {
  // `.invalid` is reserved (RFC 2606) and can never receive mail; unique per account so the
  // unique email index still holds and the original address becomes free to register again.
  return `deleted-${userId}@deleted.invalid`
}

async function cancelUpcoming(filter: Record<string, unknown>): Promise<number> {
  const upcoming = await InterviewModel.find({
    ...filter,
    status: { $in: ['pending', 'confirmed'] },
    startAt: { $gt: new Date() },
  }).select('_id')
  for (const interview of upcoming) {
    await cancelInterview(interview._id.toString())
  }
  return upcoming.length
}

export async function deleteUserAccount(userId: string): Promise<AccountDeletionSummary> {
  const user = await UserModel.findById(userId)
  if (!user || user.deletedAt) throw new AppError('NOT_FOUND', 'Account not found.', 404)

  const originalEmail = user.email
  const summary: AccountDeletionSummary = { cancelledInterviews: 0, withdrawnApplications: 0, deletedResumes: 0, closedJobs: 0 }

  // Interviews linked to this account by id (never by email alone — see verifiedEmailOf).
  summary.cancelledInterviews += await cancelUpcoming({ userId: user._id })

  if (user.accountType === 'recruiter') {
    // A departing recruiter's open roles stop accepting applicants, and candidates booked
    // with them are released (cancellation notifies each candidate). The company profile is
    // organizational data and is intentionally kept.
    const jobs = await JobModel.find({ recruiterId: user._id }).select('_id status')
    const jobIds = jobs.map((job) => job._id)
    summary.cancelledInterviews += await cancelUpcoming({ jobId: { $in: jobIds } })
    const closed = await JobModel.updateMany(
      { recruiterId: user._id, status: { $in: ['published', 'paused', 'draft'] } },
      { $set: { status: 'closed' } },
    )
    summary.closedJobs = closed.modifiedCount
  }

  // Candidate side: withdraw active applications and erase everything derived from the
  // person (AI analysis quotes resume content; recruiter notes are about the person).
  const withdrawn = await ApplicationModel.updateMany(
    { candidateId: user._id, status: { $in: [...ACTIVE_APPLICATION_STATUSES] } },
    { $set: { status: 'withdrawn' } },
  )
  summary.withdrawnApplications = withdrawn.modifiedCount
  await ApplicationModel.updateMany({ candidateId: user._id }, { $set: { atsAnalysis: null, recruiterNotes: '' } })

  const resumes = await ResumeModel.find({ userId: user._id })
  for (const resume of resumes) {
    await deleteResumeFile(resume.storageKey)
  }
  const deletedResumes = await ResumeModel.deleteMany({ userId: user._id })
  summary.deletedResumes = deletedResumes.deletedCount

  if (user.photoKey) await deleteAvatarForUser(userId)

  // Strip candidate details from every interview record linked to this account.
  await InterviewModel.updateMany(
    { userId: user._id },
    {
      $set: {
        candidateName: ANONYMIZED_NAME,
        candidateEmail: tombstoneEmail(userId),
        candidatePhone: '',
        candidateLinkedIn: '',
        candidateGithub: '',
        candidatePortfolioUrl: '',
        candidateResumeUrl: '',
        candidateNotes: '',
      },
    },
  )

  // Tombstone last. A random unusable password hash makes sign-in impossible even before
  // deletedAt is checked; the tokenVersion bump revokes every live session immediately.
  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        name: ANONYMIZED_NAME,
        email: tombstoneEmail(userId),
        passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 4),
        phone: '',
        linkedIn: '',
        github: '',
        portfolioUrl: '',
        photoKey: '',
        headline: '',
        about: '',
        location: '',
        skills: [],
        experience: [],
        education: [],
        projects: [],
        emailVerifiedAt: null,
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
        deletedAt: new Date(),
      },
      $unset: { experienceLevel: '' },
      $inc: { tokenVersion: 1 },
    },
  )

  sendAccountDeletedEmail(originalEmail).catch((error: unknown) =>
    console.error('[account] failed to send deletion confirmation email:', error),
  )

  return summary
}
