"use client";

import { EyeOff, Focus, Eye } from "lucide-react";
import type { SelectedInfo } from "@/lib/viewer/ifc-engine";

export function ElementPanel({
    selected,
    onClose,
    onHide,
    onIsolate,
    onShowAll,
}: {
    selected: SelectedInfo;
    onClose: () => void;
    onHide: () => void;
    onIsolate: () => void;
    onShowAll: () => void;
}) {
    return (
        <div className="absolute right-3 top-3 z-10 max-h-[90%] w-72 overflow-auto rounded-md border bg-background/95 p-3 shadow-sm backdrop-blur">
            <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">Element</span>
                <button onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
            </div>
            <div className="mb-2 text-xs text-muted-foreground">
                ID: <span className="font-mono">{selected.localId}</span>
            </div>

            <div className="mb-2 flex gap-1">
                <button onClick={onHide} title="Hide this element" className="inline-flex h-7 items-center gap-1 rounded border px-2 text-xs hover:bg-accent">
                    <EyeOff className="h-3 w-3" /> Hide
                </button>
                <button onClick={onIsolate} title="Isolate this element" className="inline-flex h-7 items-center gap-1 rounded border px-2 text-xs hover:bg-accent">
                    <Focus className="h-3 w-3" /> Isolate
                </button>
                <button onClick={onShowAll} title="Show all elements" className="inline-flex h-7 items-center gap-1 rounded border px-2 text-xs hover:bg-accent">
                    <Eye className="h-3 w-3" /> Show all
                </button>
            </div>

            {selected.attributes.length === 0 ? (
                <p className="text-xs text-muted-foreground border-t pt-2">No attributes found.</p>
            ) : (
                <dl className="space-y-1 border-t pt-2">
                    {selected.attributes.map((a) => (
                        <div key={a.key} className="grid grid-cols-3 gap-2 text-xs">
                            <dt className="col-span-1 truncate text-muted-foreground">{a.key}</dt>
                            <dd className="col-span-2 break-words font-medium">{a.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    );
}