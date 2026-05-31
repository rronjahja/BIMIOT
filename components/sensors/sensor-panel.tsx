"use client";

import { Activity, Trash2, Plus } from "lucide-react";
import { SENSOR_TYPES, formatReading, type Sensor } from "@/lib/types/sensor";

type Space = { localId: number; name: string };

export function SensorPanel({
    sensors,
    simulating,
    onToggleSimulation,
    onDelete,
    // attach form
    attachMode,
    onAttachModeChange,
    sortedSpaces,
    selectedRoomId,
    onRoomChange,
    selectedLocalId,
    newType,
    onTypeChange,
    newName,
    onNameChange,
    onAttach,
    canAttach,
    saving,
}: {
    sensors: Sensor[];
    simulating: boolean;
    onToggleSimulation: () => void;
    onDelete: (sensorId: string) => void;
    attachMode: "room" | "element";
    onAttachModeChange: (mode: "room" | "element") => void;
    sortedSpaces: Space[];
    selectedRoomId: number | null;
    onRoomChange: (id: number | null) => void;
    selectedLocalId: number | null;
    newType: string;
    onTypeChange: (type: string) => void;
    newName: string;
    onNameChange: (name: string) => void;
    onAttach: () => void;
    canAttach: boolean;
    saving: boolean;
}) {
    return (
        <div className="rounded-md border">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b px-4 py-3">
                <div>
                    <h2 className="text-sm font-semibold">Sensors</h2>
                    <p className="text-xs text-muted-foreground">
                        {sensors.length} sensor{sensors.length === 1 ? "" : "s"} on this building
                    </p>
                </div>
                <button
                    onClick={onToggleSimulation}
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
                        onClick={() => onAttachModeChange("room")}
                        className={`h-8 rounded border px-3 text-xs ${attachMode === "room" ? "bg-accent" : "hover:bg-accent"}`}
                    >
                        Attach to room
                    </button>
                    <button
                        onClick={() => onAttachModeChange("element")}
                        className={`h-8 rounded border px-3 text-xs ${attachMode === "element" ? "bg-accent" : "hover:bg-accent"}`}
                    >
                        Attach to element
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {attachMode === "room" ? (
                        <select
                            value={selectedRoomId ?? ""}
                            onChange={(e) => onRoomChange(e.target.value ? Number(e.target.value) : null)}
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
                        onChange={(e) => onTypeChange(e.target.value)}
                        className="h-9 rounded border bg-background px-2 text-sm"
                    >
                        {SENSOR_TYPES.map((t: string) => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                    <input
                        value={newName}
                        onChange={(e) => onNameChange(e.target.value)}
                        placeholder="Sensor name (optional)"
                        className="h-9 min-w-48 flex-1 rounded border bg-background px-3 text-sm"
                    />
                    <button
                        onClick={onAttach}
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
                                        onClick={() => onDelete(s.id)}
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
    );
}