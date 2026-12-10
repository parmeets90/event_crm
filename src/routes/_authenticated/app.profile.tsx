import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, PageHeader } from "@/components/app/ui";
import { FormField, str } from "@/components/app/forms/FormField";
import { useOrg } from "@/lib/org";

export const Route = createFileRoute("/_authenticated/app/profile")({
  component: Profile,
});

function Profile() {
  const { userId, email } = useOrg();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["profile", userId, "full"], queryFn: async () => (await supabase.from("profiles").select("*").eq("id", userId).maybeSingle()).data });
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const full_name = str(fd, "full_name");
      if (!full_name) throw new Error("Name is required");
      const { error } = await supabase.from("profiles").upsert({ id: userId, full_name, phone: str(fd, "phone") });
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["profile", userId] }); await qc.invalidateQueries({ queryKey: ["members"] }); toast.success("Profile saved"); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <PageHeader title="Your profile" subtitle={email} />
      <Card className="max-w-xl">
        {q.isPending ? <Skeleton className="h-32" /> : (
          <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }} className="grid gap-4">
            <FormField label="Full name"><Input name="full_name" defaultValue={q.data?.full_name ?? ""} required /></FormField>
            <FormField label="Phone"><Input name="phone" type="tel" defaultValue={q.data?.phone ?? ""} /></FormField>
            <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>Save</Button></div>
          </form>
        )}
      </Card>
    </>
  );
}
