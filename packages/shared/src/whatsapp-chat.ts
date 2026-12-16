/**
 * Parses text pasted from WhatsApp ("Export chat", or copied messages) into
 * messages with a sender. Shared so the web app can preview who is in the chat
 * and the API can parse the same text identically.
 *
 * Supported line formats:
 *   Android: 12/08/2026, 10:15 pm - Bilal: Is the plot available?
 *   iPhone:  [12/08/26, 10:15:32 PM] Bilal: Is the plot available?
 *   Copied:  [10:15 pm, 12/08/2026] Bilal: Is the plot available?
 *   Plain:   Bilal: Is the plot available?
 * Lines that do not start a new message are joined to the previous message.
 * Text with no recognisable sender becomes one message from "Customer".
 */

export interface ParsedChatMessage {
  sender: string;
  text: string;
  /** Date and time as written in the export, if present. */
  timestamp?: string;
}

export interface ChatParticipant {
  name: string;
  messageCount: number;
  /** True when the sender label is a phone number (an unsaved contact). */
  looksLikePhone: boolean;
}

export type ChatFormat = "android" | "ios" | "copied" | "plain" | "unstructured";

export interface ParsedChat {
  messages: ParsedChatMessage[];
  /** In order of first message. */
  participants: ChatParticipant[];
  format: ChatFormat;
}

/** Sender label used when the text has no "Name: message" structure. */
export const UNKNOWN_CHAT_SENDER = "Customer";

const DATE = String.raw`\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}`;
const TIME = String.raw`\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s?[AaPp]\.?\s?[Mm]\.?)?`;
const SENDER = String.raw`([^:\n]{1,60}?)`;

const LINE_PATTERNS: Array<{ format: ChatFormat; regex: RegExp; ts: (m: RegExpMatchArray) => string }> = [
  {
    format: "ios",
    regex: new RegExp(String.raw`^\[(${DATE}),?\s(${TIME})\]\s${SENDER}:\s?(.*)$`),
    ts: (m) => `${m[1]} ${m[2]}`,
  },
  {
    format: "copied",
    regex: new RegExp(String.raw`^\[(${TIME}),\s(${DATE})\]\s${SENDER}:\s?(.*)$`),
    ts: (m) => `${m[2]} ${m[1]}`,
  },
  {
    format: "android",
    regex: new RegExp(String.raw`^(${DATE}),?\s(${TIME})\s[-–]\s${SENDER}:\s?(.*)$`),
    ts: (m) => `${m[1]} ${m[2]}`,
  },
];

/** Android system lines: a timestamp with no "Name:" (e.g. "Messages are end-to-end encrypted"). */
const SYSTEM_LINE = new RegExp(String.raw`^\[?(${DATE}),?\s(${TIME})\]?\s[-–]?\s?[^:]*$`);
/** Plain "Name: text". The sender must start with a letter, + or digit and contain no sentence punctuation. */
const PLAIN_LINE = /^([A-Za-z؀-ۿ+][^:\n?!.,]{0,39}):\s+(.+)$/;
const FIELD_LABEL =
  /^(price|budget|rate|cost|total|location|address|area|size|name|phone|mobile|email|note|time|date|qeemat)$/i;
const PHONE_LABEL = /^\+?[\d\s()-]{7,}$/;

const MEDIA_PLACEHOLDER =
  /^(<media omitted>|<attached:.*>|(image|video|audio|sticker|document|gif) omitted|this message was deleted|you deleted this message|null)$/i;

function cleanLine(line: string): string {
  // Exports contain invisible direction marks and narrow no-break spaces (before am/pm).
  return line.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/[\u202f\u00a0]/g, " ").trimEnd();
}

function cleanSender(sender: string): string {
  return sender.replace(/^~\s?/, "").trim();
}

function cleanText(text: string): string {
  const trimmed = text.trim();
  return MEDIA_PLACEHOLDER.test(trimmed) ? "[media]" : trimmed.replace(/\s*<This message was edited>$/i, "");
}

export function parseWhatsAppChat(raw: string): ParsedChat {
  const lines = raw.split(/\r?\n/).map(cleanLine);
  const messages: ParsedChatMessage[] = [];
  let format: ChatFormat | null = null;

  for (const line of lines) {
    let matched = false;
    for (const pattern of LINE_PATTERNS) {
      const m = line.match(pattern.regex);
      if (m) {
        format ??= pattern.format;
        messages.push({ sender: cleanSender(m[3]), text: m[4], timestamp: pattern.ts(m) });
        matched = true;
        break;
      }
    }
    if (matched) continue;
    if (SYSTEM_LINE.test(line) && line.trim()) continue;
    if (messages.length > 0 && line.trim()) {
      messages[messages.length - 1].text += `\n${line}`;
    }
  }

  if (messages.length === 0) {
    messages.push(...parsePlain(lines));
    format = messages.length > 0 ? "plain" : null;
  }

  if (messages.length === 0) {
    const text = raw.trim();
    return text
      ? finish([{ sender: UNKNOWN_CHAT_SENDER, text }], "unstructured")
      : { messages: [], participants: [], format: "unstructured" };
  }
  return finish(messages, format ?? "plain");
}

/** "Name: text" lines. Only trusted when a few senders repeat, so "Price: 50 lakh" is not read as a sender. */
function parsePlain(lines: string[]): ParsedChatMessage[] {
  const candidates = lines.map((l) => l.match(PLAIN_LINE));
  const counts = new Map<string, number>();
  for (const m of candidates) if (m) counts.set(cleanSender(m[1]), (counts.get(cleanSender(m[1])) ?? 0) + 1);
  const senders = new Set([...counts].filter(([, n]) => n >= 2).map(([name]) => name));
  // A chat has two sides: if only one sender repeats, accept one-off senders too,
  // except words that are usually field labels ("Price: 9 lakh").
  if (senders.size === 1) {
    for (const [name, n] of counts) if (n === 1 && !FIELD_LABEL.test(name)) senders.add(name);
  }
  const matchedLines = candidates.filter((m) => m && senders.has(cleanSender(m[1]))).length;
  if (senders.size === 0 || senders.size > 6 || matchedLines < 2) return [];

  const messages: ParsedChatMessage[] = [];
  lines.forEach((line, i) => {
    const m = candidates[i];
    if (m && senders.has(cleanSender(m[1]))) {
      messages.push({ sender: cleanSender(m[1]), text: m[2] });
    } else if (messages.length > 0 && line.trim()) {
      messages[messages.length - 1].text += `\n${line}`;
    }
  });
  return messages;
}

function finish(messages: ParsedChatMessage[], format: ChatFormat): ParsedChat {
  const cleaned = messages
    .map((m) => ({ ...m, text: cleanText(m.text) }))
    .filter((m) => m.sender && m.text);
  const byName = new Map<string, ChatParticipant>();
  for (const m of cleaned) {
    const p = byName.get(m.sender);
    if (p) p.messageCount += 1;
    else byName.set(m.sender, { name: m.sender, messageCount: 1, looksLikePhone: PHONE_LABEL.test(m.sender) });
  }
  return { messages: cleaned, participants: [...byName.values()], format };
}

/**
 * Best guess at which participant is the customer:
 *  1. Anyone who is not a known agent (names of the signed-in user / team).
 *  2. A sender saved as a phone number (agents' own contacts are named).
 *  3. Not "You", "Me" or "Agent"; a sender called "Customer" or "Client" wins.
 *  4. Otherwise the first sender.
 * The UI lets the user change the guess.
 */
export function guessChatCustomer(participants: ChatParticipant[], agentNames: string[] = []): string | null {
  if (participants.length === 0) return null;
  const agents = agentNames.map((n) => n.trim().toLowerCase()).filter(Boolean);
  const isAgent = (name: string) => {
    const lower = name.toLowerCase();
    const first = lower.split(/\s+/)[0];
    return ["you", "me", "agent", "sales", "admin"].includes(lower) || agents.some((a) => lower === a || first === a.split(/\s+/)[0]);
  };
  const others = participants.filter((p) => !isAgent(p.name));
  if (others.length === 1) return others[0].name;
  const pool = others.length > 0 ? others : participants;
  const named = pool.find((p) => /^(customer|client|lead|buyer)$/i.test(p.name));
  return (named ?? pool.find((p) => p.looksLikePhone) ?? pool[0]).name;
}
