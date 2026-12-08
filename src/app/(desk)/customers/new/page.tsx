"use client";

import { useRouter } from "next/navigation";
import { CustomerForm, EMPTY_CUSTOMER } from "@/components/CustomerForm";
import { PageHead } from "@/components/ui";
import { addCustomer } from "@/lib/actions";

export default function NewCustomerPage() {
  const router = useRouter();
  return (
    <>
      <PageHead title="Add customer" intro="Save someone's details before they book, for example after a phone call." back={{ href: "/customers", label: "All customers" }} />
      <section className="panel sticker" style={{ maxWidth: 760 }}>
        <CustomerForm initial={EMPTY_CUSTOMER} submitLabel="Save customer" onSubmit={(c) => router.push(`/customers/${addCustomer(c)}`)} onCancel={() => router.push("/customers")} />
      </section>
    </>
  );
}
