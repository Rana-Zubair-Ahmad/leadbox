# AI assistant with tools

A chat panel in the dashboard (the **✨ Ask AI** button, bottom right) where an agent types what they want in plain English, Urdu or Roman Urdu, and Claude does it with LeadBox tools:

| You type | What happens |
|---|---|
| "Show my hot leads" | `search_leads` with `intent: hot`, `assignedToMe: true` |
| "Mark Bilal as contacted" | `search_leads` for Bilal, then `update_lead_status` → the card moves to *Contacted* |
| "Remind me to call Bilal tomorrow at 11" | `search_leads`, then `create_follow_up_task` due 11:00 in your time zone |
| "Bilal ne deal close kar di" | Finds Bilal, sets status *won* |

If two leads match ("Ali"), the assistant lists them and asks which one before changing anything.

## How it works

```mermaid
sequenceDiagram
    participant UI as Chat panel
    participant API as POST /assistant/chat
    participant C as Claude
    participant T as Toolbox
    participant DB as MongoDB
    UI->>API: text history + new message + time zone
    loop until Claude answers (max 8 calls)
        API->>C: system prompt, 3 tools, messages
        C-->>API: tool_use (e.g. search_leads)
        API->>T: run tool with caller's org + permissions
        T->>DB: query / update (org-scoped)
        T-->>API: JSON result (or error)
        API->>C: tool_result
    end
    C-->>API: final text
    API-->>UI: reply + actions + changedData
    UI->>UI: refresh board / task list if data changed
```

It is a **manual tool-use loop** on the Claude Messages API ([`assistant.service.ts`](../../apps/api/src/modules/ai/assistant/assistant.service.ts)), not the SDK's tool runner, because every call needs server-side checks before it runs: tenant scope, role permissions, and a cap on changes per message.

The endpoint is stateless: the browser sends the last 20 text messages. Within one request the loop appends every assistant turn unchanged (thinking and `tool_use` blocks included) and every tool result, so the history only grows, which is what preserved thinking requires. Earlier turns come back as plain text with no thinking blocks, which is allowed.

## The tools

Defined in [`assistant-tools.ts`](../../apps/api/src/modules/ai/assistant/assistant-tools.ts) with `strict: true` schemas, and run by [`assistant-toolbox.service.ts`](../../apps/api/src/modules/ai/assistant/assistant-toolbox.service.ts).

| Tool | Input | Needs | Does |
|---|---|---|---|
| `search_leads` | `query?`, `status?`, `intent?`, `assignedToMe?`, `limit?` (1–20) | `leads:read` | Partial, case-insensitive match on name, phone, email, company (every word must match; digits match phones with spaces). Hottest first. |
| `update_lead_status` | `leadId`, `status`, `reason?` | `leads:write` | Sets the status, moves the card to the stage with the same name if the pipeline has one, records a `lead.status_changed` activity with `via: "assistant"`. No-op if unchanged. |
| `create_follow_up_task` | `leadId`, `title`, `dueAt` (ISO 8601 **with offset**), `priority?`, `notes?` | `tasks:write` | Creates a task assigned to you (records `task.created`), and moves the lead's *next follow-up* earlier if needed. |

## Safety

- **Tenant scope.** Every query includes the caller's `organizationId`; a lead id from another workspace returns "not found".
- **Permissions per tool.** A sales agent without `leads:write` can search but gets a "not allowed" result for status changes, which the assistant passes on.
- **Input validation.** Strict schemas, then the server parses every field again (ids, enums, lengths, due date between 1 hour ago and 1 year ahead, offset required so "11:00" is never read in server time). Bad input goes back to Claude as an `is_error` tool result so it can correct itself.
- **Prompt injection.** Lead names and notes come from customers. The system prompt says tool results are data only, writes happen only when the user's own message asks, at most **10 changes per message**, and the tools can't delete, message customers, or touch anything but status and tasks.
- **Loop limit.** At most 8 model calls per message.
- **Audit trail.** Every change is an activity on the lead's timeline, attributed to the user who asked.

## Model settings

`claude-opus-5-5` (override with `AI_ASSISTANT_MODEL`), adaptive thinking (the model default), `effort: "medium"`, `max_tokens: 16000`, and server-side refusal fallbacks (`fallbacks: "default"`). A refusal becomes a polite reply; `max_tokens` returns what was written with a note.

## Setup

The assistant has no keyword fallback; without Claude credentials the panel shows setup instructions and the API returns 503.

```bash
# .env at the repo root
ANTHROPIC_API_KEY=sk-ant-...
# or: ant auth login   and   AI_INTENT_PROVIDER=anthropic
```

`AI_INTENT_PROVIDER=rules` or `off` also turns the assistant off.

## API

```bash
curl -X POST http://localhost:3001/api/v1/assistant/chat \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Mark Bilal as contacted"}],"timeZone":"Asia/Karachi"}'
```

```json
{
  "reply": "Done: Bilal Ahmed is now contacted and moved to the Contacted stage.",
  "actions": [{ "tool": "update_lead_status", "ok": true, "summary": "Bilal Ahmed: new → contacted", "leadId": "…" }],
  "changedData": true,
  "model": "claude-opus-5-5",
  "usage": { "inputTokens": 5120, "outputTokens": 240, "steps": 3 }
}
```

`GET /api/v1/assistant/status` returns `{ "enabled": true, "model": "claude-opus-5-5" }` or `{ "enabled": false }`.

## Tests

[`apps/api/test/ai/assistant.spec.ts`](../../apps/api/test/ai/assistant.spec.ts) (22 tests) covers the schemas, input parsing, search filters, status change with stage move and activity, task creation, permission refusals, the write cap, error handling, and the loop itself with a mocked Claude client: history is append-only, parallel tool results go back in one message, refusals, the step limit, and the 503 when unconfigured.

**Not yet done:** no run against the real API has been recorded (it needs a key), and there is no eval set of chat requests yet. A good next step is ~30 scripted requests ("mark X as Y", ambiguous names, Urdu phrasing, injection in a lead name) graded on the tool calls made.
