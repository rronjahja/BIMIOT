"use client";

import { use, useEffect, useState, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ChevronLeft, Activity, Trash2, Plus } from "lucide-react";
import type { Building } from "@/lib/types/building";
import { SENSOR_TYPES, formatReading } from "@/lib/types/sensor";
import { useSensors } from "@/lib/hooks/use-sensors";
import { SensorPanel } from "@/components/sensors/sensor-panel";
import { ErrorBoundary } from "@/components/error-boundary";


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

type Space = { localId: number; name: string };

export default function BuildingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [building, setBuilding] = useState<Building | null>(null);
  const [loading, setLoading] = useState(true);

  // Sensor data + simulation now live in the hook.
  const { sensors, simulating, setSimulating, attachSensor, deleteSensor } =
    useSensors(id);

  const [spaces, setSpaces] = useState<Space[]>([]);
  const [selectedLocalId, setSelectedLocalId] = useState<number | null>(null);
  const getGuidRef = useRef<((localId: number) => Promise<string | null>) | null>(null);

  const [attachMode, setAttachMode] = useState<"room" | "element">("room");
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [newType, setNewType] = useState<string>(SENSOR_TYPES[0]);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/buildings/${id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Building | null) => setBuilding(data))
      .catch(() => setBuilding(null))
      .finally(() => setLoading(false));
  }, [id]);

  const sortedSpaces = useMemo(
    () =>
      [...spaces].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true })
      ),
    [spaces]
  );

  const handleAttach = useCallback(async () => {
    let targetLocalId: number | null = null;
    let targetName: string | null = null;

    if (attachMode === "room") {
      if (selectedRoomId == null) return;
      targetLocalId = selectedRoomId;
      targetName =
        spaces.find((s) => s.localId === selectedRoomId)?.name ??
        `Space ${selectedRoomId}`;
    } else {
      if (selectedLocalId == null) return;
      targetLocalId = selectedLocalId;
      targetName = `Element #${selectedLocalId}`;
    }

    const finalName = newName.trim() || `${targetName} ${newType}`;

    setSaving(true);
    try {
      const guid = (await getGuidRef.current?.(targetLocalId)) ?? null;
      const ok = await attachSensor({
        elementLocalId: targetLocalId,
        elementGuid: guid,
        type: newType,
        name: finalName,
        targetName,
      });
      if (ok) setNewName("");
    } finally {
      setSaving(false);
    }
  }, [attachMode, selectedRoomId, selectedLocalId, spaces, newName, newType, attachSensor]);

  const canAttach =
    !saving &&
    (attachMode === "room" ? selectedRoomId != null : selectedLocalId != null);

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
        <h1 className="text-2xl font-semibold tracking-tight">
          {building?.name ?? "Building detail"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ID: <span className="font-mono">{id}</span>
        </p>
      </div>

      <div className="h-[480px] overflow-hidden rounded-md border">
        {loading ? (
          <ViewerSkeleton />
        ) : building?.ifcPath ? (
          <IfcViewer
            key={building.id}
            url={building.ifcPath}
            onSelectionChange={setSelectedLocalId}
            onSpacesLoaded={setSpaces}
            getGuidRef={getGuidRef}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No model file for this building.
          </div>
        )}
      </div>

      <SensorPanel
        sensors={sensors}
        simulating={simulating}
        onToggleSimulation={() => setSimulating((s) => !s)}
        onDelete={deleteSensor}
        attachMode={attachMode}
        onAttachModeChange={setAttachMode}
        sortedSpaces={sortedSpaces}
        selectedRoomId={selectedRoomId}
        onRoomChange={setSelectedRoomId}
        selectedLocalId={selectedLocalId}
        newType={newType}
        onTypeChange={setNewType}
        newName={newName}
        onNameChange={setNewName}
        onAttach={handleAttach}
        canAttach={canAttach}
        saving={saving}
      />
    </div>
  );
}