import { redirect } from "next/navigation";

// The subscription terms are part of the buyer terms since 03.12.2026.
export default function SubscriptionTermsPage() {
  redirect("/buyer-terms");
}
