import Link from "next/link";
import { ApplicationForm } from "../portal/application-form";
import { createClient } from "@/lib/supabase/server";

// Registration on one page: account, company, roles, sites and documents; email confirmation at the end.
export default async function SignupPage() {
  const supabase = await createClient();
  const { data: pct } = await supabase.rpc("get_standard_commission");
  return (
    <div className="space-y-4">
      <ApplicationForm withAccount commissionPct={typeof pct === "number" ? pct : null} />
      <p className="text-center text-sm text-slate-600">
        Already have an account? <Link href="/login" className="text-brand-600 underline">Sign in</Link>
      </p>
    </div>
  );
}
