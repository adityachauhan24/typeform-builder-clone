"use client";

import { useParams } from "next/navigation";
import { Responder } from "@/components/responder";

export default function PublicFormPage() {
  const { slug } = useParams<{ slug: string }>();
  return <Responder slug={slug} />;
}
