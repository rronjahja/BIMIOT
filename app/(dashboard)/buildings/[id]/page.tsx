"use client";

import { use } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ChevronLeft } from "lucide-react";

const IfcViewer = dynamic(
  () => import("@/components/ifc-viewer").then((m) => m.IfcViewer),
  { ssr: false, loading: () => <ViewerSkeleton /> }
);

function ViewerSkeleton() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      Loading viewer…
    </div>
  );
}

export default function BuildingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <div className="space-y-6">
      <Link
        href="/buildings"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="mr-1 h-4 w-4" />
        Back to buildings
      </Link>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Building detail</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ID: <span className="font-mono">{id}</span>
        </p>
      </div>

      <div className="h-[480px] overflow-hidden rounded-md border">
        <IfcViewer url="/example.ifc" />
      </div>
    </div>
  );
}