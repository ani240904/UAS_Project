import React from "react";
import { BucketExplorer } from "@/components/BucketExplorer";

export default async function BucketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BucketExplorer bucketParam={id} />;
}
