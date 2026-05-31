"use client";

import { use, useEffect, useState, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ChevronLeft, Activity, Trash2, Plus } from "lucide-react";
import type { Building } from "@/lib/types/building";
import { SENSOR_TYPES, formatReading, nextValue, type Sensor } from "@/lib/types/sensor";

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

  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [simulating, setSimulating] = useState(false);

  const [spaces, setSpaces] = useState<Space[]>([]);
  const [selectedLocalId, setSelectedLocalId] = useState<number | null>(null);
  const getGuidRef = useRef<((localId: number) => Promise<string | null>) | null>(null);

  const [attachMode, setAttachMode] = useState<"room" | "element">("room");
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [newType, setNewType] = useState<string>(SENSOR_TYPES[0]);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const sensorsRef = useRef<Sensor[]>([]);
  useEffect(() => {
    sensorsRef.current = sensors;
  }, [sensors]);

  useEffect(() => {
    fetch(`/api/buildings/${id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Building | null) => setBuilding(data))
      .catch(() => setBuilding(null))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetch(`/api/buildings/${id}/sensors`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Sensor[]) => setSensors(data))
      .catch(() => setSensors([]));
  }, [id]);

  useEffect(() => {
    if (!simulating) return;
    const interval = setInterval(() => {
      const current = sensorsRef.current;
      for (const s of current) {
        const value = nextValue(s.type, s.lastValue);
        setSensors((prev) =>
          prev.map((x) =>
            x.id === s.id
              ? { ...x, lastValue: value, lastReadingAt: new Date().toISOString() }
              : x
          )
        );
        fetch(`/api/sensors/${s.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ value }),
        }).catch(() => { });
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [simulating]);

  const sortedSpaces = useMemo(
    () =>
      [...spaces].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true })
      ),
    [spaces]
  );

  const attachSensor = useCallback(async () => {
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
      const res = await fetch(`/api/buildings/${id}/sensors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          elementLocalId: targetLocalId,
          elementGuid: guid,
          type: newType,
          name: finalName,
          targetName,
        }),
      });
      if (res.ok) {
        const created: Sensor = await res.json();
        setSensors((prev) => [created, ...prev]);
        setNewName("");
      }
    } finally {
      setSaving(false);
    }
  }, [attachMode, selectedRoomId, selectedLocalId, spaces, newName, newType, id]);

  const deleteSensor = useCallback(async (sensorId: string) => {
    const res = await fetch(`/api/sensors/${sensorId}`, { method: "DELETE" });
    if (res.ok) setSensors((prev) => prev.filter((s) => s.id !== sensorId));
  }, []);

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

      <div className="rounded-md border">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">Sensors</h2>
            <p className="text-xs text-muted-foreground">
              {sensors.length} sensor{sensors.length === 1 ? "" : "s"} on this building
            </p>
          </div>
          <button
            onClick={() => setSimulating((s) => !s)}
            className={`inline-flex h-9 items-center gap-1 rounded border px-3 text-xs hover:bg-accent ${simulating ? "bg-accent text-green-600" : ""
              }`}
          >
            <Activity className="h-4 w-4" />
            {simulating ? "Stop simulation" : "Start simulation"}
          </button>
        </div>

        <div className="space-y-2 border-b bg-muted/30 px-4 py-3">
          <div className="flex gap-1">
            <button
              onClick={() => setAttachMode("room")}
              className={`h-8 rounded border px-3 text-xs ${attachMode === "room" ? "bg-accent" : "hover:bg-accent"}`}
            >
              Attach to room
            </button>
            <button
              onClick={() => setAttachMode("element")}
              className={`h-8 rounded border px-3 text-xs ${attachMode === "element" ? "bg-accent" : "hover:bg-accent"}`}
            >
              Attach to element
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {attachMode === "room" ? (
              <select
                value={selectedRoomId ?? ""}
                onChange={(e) => setSelectedRoomId(e.target.value ? Number(e.target.value) : null)}
                className="h-9 min-w-48 rounded border bg-background px-2 text-sm"
              >
                <option value="">
                  {sortedSpaces.length ? "Select a room…" : "No rooms in this model"}
                </option>
                {sortedSpaces.map((s) => (
                  <option key={s.localId} value={s.localId}>{s.name}</option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-muted-foreground">
                {selectedLocalId == null
                  ? "Click an element in the viewer."
                  : <>Selected element <span className="font-mono">#{selectedLocalId}</span></>}
              </span>
            )}

            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="h-9 rounded border bg-background px-2 text-sm"
            >
              {SENSOR_TYPES.map((t: string) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Sensor name (optional)"
              className="h-9 min-w-48 flex-1 rounded border bg-background px-3 text-sm"
            />
            <button
              onClick={attachSensor}
              disabled={!canAttach}
              className="inline-flex h-9 items-center gap-1 rounded bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> {saving ? "Attaching…" : "Attach sensor"}
            </button>
          </div>
        </div>

        {sensors.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            No sensors yet. Pick a room (or an element) above and attach one.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Location</th>
                <th className="px-4 py-2 font-medium">Reading</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {sensors.map((s) => (
                <tr key={s.id} className="border-b last:border-0">
                  <td className="px-4 py-2 font-medium">{s.name}</td>
                  <td className="px-4 py-2 text-muted-foreground">{s.type}</td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {s.targetName ?? `#${s.elementLocalId}`}
                  </td>
                  <td className="px-4 py-2 font-mono">
                    {formatReading(s.type, s.lastValue)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button
                      onClick={() => deleteSensor(s.id)}
                      title="Remove sensor"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}