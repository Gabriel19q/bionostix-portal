"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailInvoice, loadInvoice } from "@/lib/invoices";

async function requireAdmin() {
  const session = await getSession();
  if (session.profile?.role !== "admin") throw new Error("Admins only");
  return session;
}

const back = (month: string, msg: string, err = false) =>
  redirect(`/admin/invoices?month=${encodeURIComponent(month)}&${err ? "error" : "saved"}=${encodeURIComponent(msg)}`);
const monthOf = (f: FormData) => String(f.get("month") ?? "").slice(0, 7);

// E-mail with the PDF; needs SUPABASE_SERVICE_ROLE_KEY (also to note the date of sending)
async function send(id: string) {
  const db = createAdminClient() ?? (await getSession()).supabase;
  const inv = await loadInvoice(db, { id });
  if (inv) await emailInvoice(db, inv);
}

export async function markPaidAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const paid = formData.get("paid") === "yes";
  const { error } = await supabase.rpc("admin_invoice_paid", { p_id: String(formData.get("id")), p_paid: paid });
  if (error) return back(monthOf(formData), error.message, true);
  revalidatePath("/admin/invoices");
  back(monthOf(formData), paid ? "Marked as paid." : "Marked as open.");
}

export async function cancelInvoiceAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const { data: number, error } = await supabase.rpc("admin_cancel_invoice", { p_id: String(formData.get("id")) });
  if (error) return back(monthOf(formData), error.message, true);
  const { data: row } = await supabase.from("invoices").select("id").eq("number", String(number)).single();
  if (row) await send(row.id as string);
  revalidatePath("/admin/invoices");
  back(monthOf(formData), `Cancellation invoice ${number} issued and sent to the seller.`);
}

export async function issueInvoiceAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const { data: id, error } = await supabase.rpc("admin_create_commission_invoice", { p_order: String(formData.get("order_id")) });
  if (error || !id) return back(monthOf(formData), error?.message ?? "No commission on this order.", true);
  await send(String(id));
  revalidatePath("/admin/invoices");
  back(monthOf(formData), "Invoice issued and sent to the seller.");
}

export async function resendInvoiceAction(formData: FormData) {
  await requireAdmin();
  await send(String(formData.get("id")));
  revalidatePath("/admin/invoices");
  back(monthOf(formData), "Invoice sent again.");
}
