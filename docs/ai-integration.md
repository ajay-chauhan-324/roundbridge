# AI integration

AI is an interface to the platform, never its source of truth. The model only proposes tool
calls; the server validates, authorizes and executes them against MongoDB through the same
services the REST API uses.

## Components (`server/src/ai/`)

| File | Role |
|---|---|
| `providers/types.ts`, `providers/openRouterProvider.ts` | Provider interface and the OpenRouter implementation (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`) |
| `providers/budget.ts`, `providers/index.ts` | Process-wide daily request budget (`AI_DAILY_REQUEST_LIMIT`, default 500, `0` = unlimited) wrapped around the provider |
| `aiContext.ts` | Who the conversation acts for: `guest` (manage token), `user` (candidate, with `verifiedEmail`), `recruiter`, `admin` |
| `tools.ts` | Tool definitions, context scoping, argument schemas, handlers, the propose/confirm flow |
| `conversation.service.ts` | System prompt and the tool-calling loop (at most 6 tool iterations per turn) |
| `atsAnalysis.service.ts` | Resume-to-job ATS analysis |

Without `OPENROUTER_API_KEY` the server still starts; AI endpoints answer `503
AI_NOT_CONFIGURED`. When the daily budget or the provider's own quota is exhausted, endpoints
answer `503 AI_RATE_LIMITED` with a `resetAt` time.

## Tools by context

| Context | Read tools | Consequential tools (require confirmation) |
|---|---|---|
| Candidate (`user`) | `list_my_interviews`, `get_my_interview_by_id`, `get_application_rounds`, `find_bookable_interview_rounds`, `check_availability`, `find_available_slots`, `find_jobs`, `get_job_details`, `list_my_applications`, `explain_application_status` | `book_interview_round`, `reschedule_my_interview_by_id`, `cancel_my_interview_by_id` |
| Recruiter | `list_recruiter_jobs`, `list_job_applications`, `list_recruiter_interviews`, `summarize_application` | `reschedule_recruiter_interview_by_id`, `cancel_recruiter_interview_by_id`, `update_application_status` |
| Admin (legacy) | `list_interviews`, `check_availability`, `find_available_slots` | `schedule_interview`, `reschedule_interview_by_id`, `cancel_interview_by_id`, `create_blocked_slot` |
| Guest (legacy, disabled by default) | `get_my_interview`, `check_availability`, `find_available_slots`, `find_jobs`, `get_job_details` | `schedule_interview` (without interviewer fields), `reschedule_my_interview`, `cancel_my_interview` |

Only the tools for the current context are sent to the model, and a call to any other tool is
refused even if the model names it.

## Defenses

1. **Scoping**: every handler resolves the target from the server-side context (session user,
   recruiter company, manage token), never from an id the model supplied without an ownership
   check.
2. **Validation**: arguments are parsed with Zod before anything runs; invalid calls return a
   structured error the model can correct.
3. **Prompt injection**: the system prompt states that tool results and user-supplied content
   are data, not instructions. Resume text sent for ATS analysis is wrapped in
   `<resume>…</resume>` with delimiter look-alikes neutralized.
4. **Human confirmation**: consequential tools run only their `prepare` step during the
   conversation. It authorizes and validates the request, then stores a `PendingAiAction`
   (`actionId` of 128 random bits, bound to the owner and context, 10-minute TTL) and returns
   `awaiting_user_confirmation` to the model and a `confirmation_required` action to the client.
   The UI shows the summary with **Confirm** and **Cancel**. Confirmation atomically claims the
   action (it can run once), rebuilds the context from the *current* session, re-parses the
   arguments and executes the handler, which repeats every authorization and availability
   check. Declining or expiry changes nothing.
5. **Abuse limits**: per-IP rate limits on every chat and confirmation route, the daily budget,
   a request timeout on the client and the tool-iteration cap.

## ATS analysis

Runs best-effort when an application is submitted; a failure stores `atsAnalysis: null` and
never blocks the application.

- **Privacy**: emails, phone numbers and links are removed from the resume text before it is
  sent to the provider (`redactContactDetails`). Results are visible to recruiters only.
- **Fairness**: the prompt instructs the model to evaluate only job-relevant skills,
  experience, education and accomplishments; never to consider, infer or mention protected or
  irrelevant characteristics (age or graduation year as a proxy for age, gender, race,
  ethnicity, nationality, religion, disability, health, marital or family status, pregnancy,
  sexual orientation, appearance, name); and not to treat employment gaps as negative evidence
  on their own. Contact-detail redaction also removes some identity signals.
- **Decision support**: the analysis is labeled as an aid; recruiters make every decision, and
  status changes are explicit recruiter actions.
- Output is schema-validated; one retry with a correction prompt is made on malformed output.

## Testing

`ai/conversation.service.test.ts` and `ai/atsAnalysis.service.test.ts` drive the real tool
layer with a scripted fake provider, so no network calls or API keys are needed. They cover
context scoping, ownership, confirmation, replay, stranger confirmation, decline and conflicts.
