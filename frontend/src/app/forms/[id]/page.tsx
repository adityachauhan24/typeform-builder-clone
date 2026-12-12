"use client";

import { useParams } from "next/navigation";
import { Builder } from "@/components/builder";

export default function BuilderPage() {
  const { id } = useParams<{ id: string }>();
  return <Builder formId={id} />;
}
