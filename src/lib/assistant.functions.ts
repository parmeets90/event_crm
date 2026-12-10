import { createServerFn } from "@tanstack/react-start";
import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assistantInput, trimHistory } from "./assistant";
import { workspaceContext } from "./assistant.server";

const INSTRUCTIONS = `You are the assistant inside EventFlow, software for Indian event businesses.
Answer using only the workspace facts provided. If a fact is not provided, say you can't see it rather than guessing.
You can draft client messages, checklists, schedules and summaries. You cannot send messages or change records; say the user must do that in the app.
Use INR (₹) and Indian conventions. Be concise; use short lists where helpful.`;

export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => assistantInput.parse(d))
  .handler(async ({ data, context }) => {
    const today = new Date().toISOString().slice(0, 10);
    const facts = await workspaceContext(context.supabase, data.orgId, data.eventId, today);
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6.1-sol",
        instructions: `${INSTRUCTIONS}\n\nWorkspace facts:\n${facts}`,
        input: trimHistory(data.messages).map((m) => ({ role: m.role, content: m.content })),
      });
      let text = "";
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") text += ev.delta;
      }
      return { text: text.trim() || "I couldn't produce an answer. Please try rephrasing.", error: null };
    } catch (e) {
      if (e instanceof GatewayError) console.error("assistant gateway error", e.code, e.ids);
      if (e instanceof PaymentRequiredError) return { text: "", error: "AI credits have run out for this workspace. Add credits and try again." };
      if (e instanceof RateLimitError) return { text: "", error: "The assistant is busy. Please wait a minute and try again." };
      if (e instanceof GatewayError) return { text: "", error: "The assistant couldn't answer just now. Please try again." };
      throw e;
    }
  });
