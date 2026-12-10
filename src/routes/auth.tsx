import { fdText } from "@/lib/form-data";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/app/Logo";
import { SocialButtons } from "@/components/app/SocialButtons";
import { BRAND } from "@/lib/brand";

type Mode = "signin" | "signup" | "forgot";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ mode: z.string().optional() }),
  head: () => ({
    meta: [
      { title: `Sign in — ${BRAND.name}` },
      { name: "description", content: `Sign in or create your ${BRAND.name} workspace.` },
      { property: "og:title", content: `Sign in — ${BRAND.name}` },
      { property: "og:description", content: `Sign in or create your ${BRAND.name} workspace.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Enter a valid email");
const passwordSchema = z.string().min(8, "Use at least 8 characters");

function AuthPage() {
  const search = Route.useSearch();
  const initial: Mode = search.mode === "signup" ? "signup" : search.mode === "forgot" ? "forgot" : "signin";
  const [mode, setMode] = useState<Mode>(initial);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/app", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) void navigate({ to: "/app", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = emailSchema.safeParse(fd.get("email"));
    if (!email.success) return void toast.error(email.error.issues[0]?.message ?? "Invalid email");
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("We've emailed you a link to reset your password.");
        return;
      }
      const pw = passwordSchema.safeParse(fd.get("password"));
      if (!pw.success) return void toast.error(pw.error.issues[0]?.message ?? "Invalid password");
      if (mode === "signup") {
        const name = fdText(fd, "name").trim();
        if (name.length < 2) return void toast.error("Enter your full name");
        const { data, error } = await supabase.auth.signUp({
          email: email.data,
          password: pw.data,
          options: { emailRedirectTo: window.location.origin + "/auth", data: { full_name: name } },
        });
        if (error) throw error;
        if (!data.session) setSent(`We sent a verification link to ${email.data}. Open it to activate your account.`);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.data, password: pw.data });
        if (error) throw error;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const titles: Record<Mode, [string, string]> = {
    signin: ["Welcome back", "Sign in to your workspace."],
    signup: ["Create your account", "Start running your event business in one place."],
    forgot: ["Reset your password", "We'll email you a secure reset link."],
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link to="/" className="w-fit"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          {sent ? (
            <div className="text-center">
              <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full bg-champagne-soft text-champagne-foreground">
                <MailCheck className="size-5" />
              </div>
              <h1 className="text-2xl font-semibold">Check your inbox</h1>
              <p className="mt-2 text-sm text-muted-foreground">{sent}</p>
              <Button variant="ghost" className="mt-6" onClick={() => { setSent(null); setMode("signin"); }}>
                Back to sign in
              </Button>
            </div>
          ) : (
            <>
              <h1 className="text-[28px] font-semibold">{titles[mode][0]}</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">{titles[mode][1]}</p>
              {mode !== "forgot" && (
                <>
                  <div className="mt-8"><SocialButtons /></div>
                  <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />or with email<span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}
              <form onSubmit={(e) => void onSubmit(e)} className={mode === "forgot" ? "mt-8 grid gap-4" : "grid gap-4"}>
                {mode === "signup" && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="name">Full name</Label>
                    <Input id="name" name="name" autoComplete="name" required />
                  </div>
                )}
                <div className="grid gap-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input id="email" name="email" type="email" autoComplete="email" required />
                </div>
                {mode !== "forgot" && (
                  <div className="grid gap-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      {mode === "signin" && (
                        <button type="button" onClick={() => setMode("forgot")} className="text-xs text-muted-foreground hover:text-foreground">
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <Input id="password" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required />
                  </div>
                )}
                <Button type="submit" className="mt-2 h-10" disabled={busy}>
                  {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
                </Button>
              </form>
              <p className="mt-6 text-center text-sm text-muted-foreground">
                {mode === "signin" ? "New to " + BRAND.name + "? " : "Already have an account? "}
                <button type="button" className="font-medium text-foreground underline-offset-4 hover:underline" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
                  {mode === "signin" ? "Create an account" : "Sign in"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-sidebar text-sidebar-foreground lg:flex lg:flex-col lg:justify-end lg:p-14">
        <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(var(--champagne)_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="relative max-w-md">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-champagne">Event Business OS</p>
          <h2 className="mt-4 text-3xl font-semibold leading-tight text-sidebar-accent-foreground">
            From the first enquiry to the final invoice — one connected workspace.
          </h2>
          <p className="mt-4 text-sm leading-relaxed">
            Replace registers, spreadsheets and scattered chats with leads, clients, events, teams and finances that finally talk to each other.
          </p>
        </div>
      </div>
    </div>
  );
}
