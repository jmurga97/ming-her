import type { InsuranceFile, voiceCalls, voiceEvents, voiceSettings } from "@ming-her/db/schema";

export type Settings = Omit<typeof voiceSettings.$inferSelect, "id">;
export type StoredCall = typeof voiceCalls.$inferSelect;
export type VoiceCall = Omit<StoredCall, "reactorPrompt" | "caseFile">;
export type VoiceEvent = Omit<typeof voiceEvents.$inferSelect, "requestKey" | "callId">;
// How much of the agent's previous line reached the caller before this turn.
export type Delivery = "played" | "interrupted" | "unheard";
export type Dashboard = {
  settings: Settings;
  calls: VoiceCall[];
  counts: { kind: string; count: number }[];
  // Only for a tab that polls with `since`.
  version?: string;
};
export type CallDetail = {
  call: VoiceCall;
  events: VoiceEvent[];
  caseFile: InsuranceFile | null;
  reviewRequestId: string | null;
  // The limits policy applies now, for the decision tree.
  thresholds: {
    injection: number;
    action: number;
    consult: number;
    goodbye: number;
    info: number;
    note: number;
    clinic: { date: number; described: number; urgent: number };
    supervisor: { answer: number; message: number; adds: number };
  };
};
