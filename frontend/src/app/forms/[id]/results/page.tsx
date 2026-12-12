"use client";

import { useParams } from "next/navigation";
import { Results } from "@/components/results";

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  return <Results formId={id} />;
}
