# Roadmap

This roadmap lists directions the maintainer considers valuable. It is not a commitment or a
schedule. Items marked with an issue label are good places to contribute; please discuss larger
items in an issue before starting.

## Near term

- **Password reset** for candidate/recruiter accounts (email link, token hashed at rest, session
  revocation on reset) and admin accounts.
- **Persistent file storage**: pluggable storage for resumes and photos (S3-compatible object
  storage) so ephemeral hosts do not lose uploads.
- **Recruiter blocked time** on per-recruiter calendars (today only the legacy admin calendar
  supports blocking).
- **Atomic round linking**: move the interview-to-round link into the booking transaction.
- **Accessibility audit** of the meeting room and recruiter pipeline with automated axe checks
  in end-to-end tests.
- **Broader E2E coverage** against a real API and test database in CI.

## Medium term

- **TURN relay support** for the meeting room (configurable ICE servers).
- **Panel interviews** (more than two participants).
- **Calendar integrations** (Google/Microsoft) for recruiters.
- **Multi-recruiter organizations**: several recruiters per company with roles.
- **Retire or modernize the legacy admin workspace and guest booking flow.**
- **Horizontal scaling**: Socket.IO adapter, a single reminder worker, shared AI budget.

## Exploring

- Interview feedback forms and structured scorecards.
- Offer management.
- Coding assessments.
- Recording with explicit consent from all participants.
- Additional AI providers behind the existing provider interface.
