export const WHATSAPP_INBOUND_QUEUE = "whatsapp-inbound";
export const WHATSAPP_STATUS_QUEUE = "whatsapp-status";
export const WHATSAPP_REPLY_QUEUE = "whatsapp-reply";

const DAY_SECONDS = 24 * 60 * 60;

/** Finished jobs keep their jobId for a day, so Meta's redeliveries are dropped early. The database has the final say. */
export const JOB_RETENTION = {
  removeOnComplete: { age: DAY_SECONDS },
  removeOnFail: { age: 7 * DAY_SECONDS },
};

/** Message types whose text the customer wrote or picked. Only these get an automatic reply. */
export const REPLYABLE_TYPES = ["text", "button", "interactive"];
