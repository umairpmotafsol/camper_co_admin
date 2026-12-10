import { redirect } from "next/navigation";

/** Payments now live on the Customers & payments list. Keeps old links working. */
export default function PaymentsPage() {
  redirect("/customers");
}
