import { useEffect, useRef, useState, useCallback } from "react";
import { nextValue, type Sensor } from "@/lib/types/sensor";

// Owns all sensor data for a building: loading, the simulation loop,
// and attach/delete. UI lives elsewhere.
export function useSensors(buildingId: string) {
    const [sensors, setSensors] = useState<Sensor[]>([]);
    const [simulating, setSimulating] = useState(false);

    // Ref so the simulation timer reads the latest sensors without restarting.
    const sensorsRef = useRef<Sensor[]>([]);
    useEffect(() => {
        sensorsRef.current = sensors;
    }, [sensors]);

    // Load this building's sensors once.
    useEffect(() => {
        fetch(`/api/buildings/${buildingId}/sensors`)
            .then((r) => (r.ok ? r.json() : []))
            .then((data: Sensor[]) => setSensors(data))
            .catch(() => setSensors([]));
    }, [buildingId]);

    // Simulation loop: every 3s, give each sensor a fresh value and persist it.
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

    // Attach a sensor and prepend it to the list.
    const attachSensor = useCallback(
        async (input: {
            elementLocalId: number;
            elementGuid: string | null;
            type: string;
            name: string;
            targetName: string | null;
        }): Promise<boolean> => {
            const res = await fetch(`/api/buildings/${buildingId}/sensors`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(input),
            });
            if (res.ok) {
                const created: Sensor = await res.json();
                setSensors((prev) => [created, ...prev]);
                return true;
            }
            return false;
        },
        [buildingId]
    );

    const deleteSensor = useCallback(async (sensorId: string) => {
        const res = await fetch(`/api/sensors/${sensorId}`, { method: "DELETE" });
        if (res.ok) setSensors((prev) => prev.filter((s) => s.id !== sensorId));
    }, []);

    return { sensors, simulating, setSimulating, attachSensor, deleteSensor };
}