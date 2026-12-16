# AI Lead Extractor

Paste a WhatsApp chat and get back the customer's **name, phone, budget, requirement, location, timeline** and how interested they are (🔥 hot / 🌤 warm / ❄️ cold / 🚫 not interested) as JSON. The result is saved as a lead.

It's built for agents whose conversations happen on their own phones, outside the connected WhatsApp Business number. Today those details get copied into a sheet by hand.

> Builds on [intent scoring](intent-scoring.md): it uses the same label definitions, score bands, PII masking and prompt-injection defences.

---

## 1. Using it

**In the app:** Leads → **✨ Extract from chat** → paste the chat (or click *Try a sample chat*) → check who the customer is → **Extract & save**.

To get the text out of WhatsApp: open the chat → ⋮ → More → **Export chat** → *Without media*, then paste. Copying a few messages straight from WhatsApp Web works too.

**From the API:**

```bash
curl -X POST http://localhost:3001/api/v1/leads/extract \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "chat": "12/08/2026, 10:15 pm - Ali (Agent): DHA Phase 6 plots available hain\n12/08/2026, 10:21 pm - +92 333 1112222: Mera naam Bilal Ahmed hai, 10 marla chahiye, budget 1.5 crore tak\n12/08/2026, 10:31 pm - +92 333 1112222: Kal site visit kar sakte hain?",
    "save": true
  }'
```

```json
{
  "id": "6761f0…",
  "created": true,
  "customerName": "+92 333 1112222",
  "participants": ["Ali (Agent)", "+92 333 1112222"],
  "messageCount": 3,
  "source": "ai",
  "model": "claude-opus-5-5",
  "promptVersion": "extract-v1",
  "data": {
    "name": "Bilal Ahmed",
    "phone": "+923331112222",
    "email": null,
    "budget": { "min": null, "max": 15000000, "currency": "PKR", "text": "1.5 crore tak" },
    "requirement": "10 marla plot",
    "location": "DHA Phase 6",
    "timeline": "tomorrow",
    "intent": {
      "label": "hot",
      "score": 88,
      "reason": "Customer asked to visit the site tomorrow and gave a budget.",
      "nextAction": "Call to confirm tomorrow's site visit time.",
      "language": "roman_urdu",
      "signals": ["kal site visit", "budget 1.5 crore tak"]
    }
  },
  "lead": { "id": "…", "firstName": "Bilal", "lastName": "Ahmed", "value": 15000000, "currency": "PKR", "intent": { … } }
}
```

| Field | Type | Meaning |
|---|---|---|
| `chat` | string, ≤ 40,000 chars | The pasted text |
| `customerName` | string, optional | Which participant is the customer. Guessed when omitted; must be one of `participants` |
| `save` | boolean, default `true` | `false` returns the extraction without writing anything |

Errors: **400** unknown `customerName` · **422** nothing parseable, or the customer never wrote anything · **503** AI turned off (`AI_INTENT_PROVIDER=off`).

The example output above is illustrative. Exact wording depends on the model run.

---

## 2. How it works

```mermaid
flowchart TB
    P["📋 Pasted chat"] --> PA["parseWhatsAppChat()<br/>Android · iPhone · copied · plain · free text<br/>(packages/shared)"]
    PA --> WHO{"Who is the customer?<br/>picked in UI or guessed"}
    WHO --> LOC["Local regex<br/>phone + email<br/>(never sent to the AI)"]
    WHO --> EX{LeadExtractor}
    EX -->|API key set| CL["ClaudeLeadExtractor<br/>one structured-output call"]
    EX -->|no key| RU["RulesLeadExtractor<br/>regex + keyword baseline"]
    CL --> V["parseExtraction()<br/>validate · clamp · normalise"]
    RU --> V
    LOC --> M["Merge → ExtractedLeadData (JSON)"]
    V --> M
    M -->|save=false| OUT["Return preview"]
    M -->|save=true| UP{"Lead with same<br/>phone or email?"}
    UP -->|yes| UPD["Update intent, score,<br/>budget, details"]
    UP -->|no| NEW["Create WhatsApp lead<br/>in default stage"]
    UPD --> REC[("lead_extractions<br/>messages + result + model + tokens")]
    NEW --> REC
    REC --> ACT["Activity: lead.chat_extracted"]
```

| Piece | File |
|---|---|
| Chat parser + customer guess | `packages/shared/src/whatsapp-chat.ts` |
| Prompt and output schema | `apps/api/src/modules/ai/extract/extraction-prompt.ts` |
| Claude extractor | `apps/api/src/modules/ai/extract/claude-lead.extractor.ts` |
| Rules extractor + budget parser | `apps/api/src/modules/ai/extract/rules-lead.extractor.ts`, `budget.ts` |
| Output validation | `apps/api/src/modules/ai/extract/parse-extraction.ts` |
| Service, endpoint | `apps/api/src/modules/ai/lead-extraction.service.ts`, `lead-extraction.controller.ts` |
| Stored record | `apps/api/src/database/schemas/lead-extraction.schema.ts` |
| Dialog | `apps/web/src/components/leads/extract-chat-dialog.tsx` |
| Tests | `apps/api/test/ai/lead-extraction.spec.ts` |

### Where the data goes on the lead

| Extracted | Lead field |
|---|---|
| name | `firstName` / `lastName` (an auto-named "WhatsApp 1234" lead gets renamed) |
| phone, email | `phone`, `email` (only filled if empty) |
| budget | `value` = max (or min) and `currency`, only if the lead has no value yet; the customer's own words go in the custom field `ai_budget` |
| requirement, location, timeline | custom fields `ai_requirement`, `ai_location`, `ai_timeline` (replaced on each run) |
| intent | `intent` + `score`, same as WhatsApp scoring, so the board badge and sorting just work |

**Re-score** on a lead created this way re-reads the saved chat, since there are no WhatsApp messages to read.

---

## 3. Design decisions

### Parse in code, not in the prompt
WhatsApp exports have fixed formats, so a regex parser is faster, free and testable. It handles:
- Android, iPhone and copied-message formats, plus plain `Name: text`
- multi-line messages
- system lines ("Messages are end-to-end encrypted")
- media placeholders
- the invisible Unicode marks in exports

The parser lives in the shared package, so the **browser shows who's in the chat before anything is sent**. The user confirms the customer, and the AI never has to guess roles.

### PII stays local
Phone numbers and emails are pulled out with regexes in our code. The transcript sent to Claude has them replaced with `[PHONE]` / `[EMAIL]`, even in the chat label of an unsaved contact. The model only extracts what needs language understanding: name, budget, requirement, location, timeline and intent.

### One call, one schema
Extraction and intent come from a single structured-output request, which halves cost and latency compared with two calls. The schema avoids `null` and uses empty strings and `budget.mentioned: false` for "not stated". `parseExtraction()` turns those, and placeholder answers like "N/A", into real `null`s.

### Numbers the model can't get wrong silently
The prompt tells the model to convert amounts to full numbers (1 crore = 10,000,000; 1 lakh = 100,000; 80k = 80,000). The validator then:
- swaps reversed ranges
- turns "0 min" into "no minimum"
- rejects negative or non-numeric values
- keeps only 3-letter currency codes

The customer's original words are kept in `budget.text`, so a human can always check the conversion.

### The agent's price is not the customer's budget
The prompt says so explicitly. "Plots are 1.45 crore" from the agent doesn't count as a budget unless the customer accepts it.

### Long chats keep both ends
Name and budget usually appear early, and the latest position decides intent. For chats over 80 messages the first 15 and last 65 are sent, with a note about how many were omitted.

### Same lead, not a duplicate
Matching by phone (in three formats) or email means pasting a follow-up chat updates the lead the WhatsApp integration may already have created.

### Every run is stored
`lead_extractions` keeps the parsed messages, the JSON result, the model, the prompt version (`extract-v1`) and token usage. That makes results auditable and re-scorable. Once reviewed, these runs become labelled data for an extraction eval.

### Shared prompt sections
The label definitions, score bands, output rules and injection note are shared constants used by both the intent classifier and the extractor, so the two can't drift apart. Splitting them out kept the `intent-v1` prompt byte-for-byte identical; this was checked before and after the refactor.

---

## 4. Known gaps

- **No extraction eval yet.** Field-level accuracy (name, budget, requirement) isn't measured. The next step is a labelled set of pasted chats with expected fields, scored per field (exact match for phone and name, ±5% for budget amounts).
- Date formats are only used for display; messages aren't sorted by time.
- Voice notes and images in the chat are ignored (`[media]`).
- The rules fallback only finds details written in common patterns.
- Very large exports are capped at 40,000 characters. Export a shorter date range for long histories.
