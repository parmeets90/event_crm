import { z } from "zod";

export const assistantInput = z.object({
  orgId: z.string().uuid(),
  eventId: z.string().uuid().optional(),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(4000),
  })).min(1).max(20),
});
export type AssistantInput = z.infer<typeof assistantInput>;
export type ChatMessage = AssistantInput["messages"][number];

/** Keep the latest turns within limits, always ending with the user's question. */
export function trimHistory(messages: ChatMessage[], max = 20): ChatMessage[] {
  const out = messages.slice(-max);
  while (out.length > 0 && out[0]?.role !== "user") out.shift();
  return out;
}
