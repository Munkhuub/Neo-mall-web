import { Loader2 } from "lucide-react";

export function SubmitButton({ loading, children }: { loading: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60">
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
