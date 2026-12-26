"use client";
import CarForm from "@/components/CarForm";

export default function NewFormerResidentPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold text-zinc-900 mb-6">Add Former Resident</h1>
      <CarForm mode="new" former />
    </div>
  );
}
