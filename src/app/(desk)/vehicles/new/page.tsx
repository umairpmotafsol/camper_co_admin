"use client";

import { useRouter } from "next/navigation";
import { PageHead } from "@/components/ui";
import { EMPTY_VEHICLE, VehicleForm } from "@/components/VehicleForm";
import { addVehicle } from "@/lib/actions";

export default function NewVehiclePage() {
  const router = useRouter();
  return (
    <>
      <PageHead title="Add vehicle" intro="Add a van to the fleet. You can block dates once it's saved." back={{ href: "/vehicles", label: "All vehicles" }} />
      <VehicleForm initial={EMPTY_VEHICLE} submitLabel="Add vehicle" onSubmit={(v) => router.push(`/vehicles/${addVehicle(v)}`)} />
    </>
  );
}
