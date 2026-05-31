"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, RotateCcw, ChevronRight, ChevronDown, Move, Rotate3d, Scissors, Eraser, EyeOff, Focus, Eye } from "lucide-react";
import {
    IfcEngine,
    type SelectedInfo,
    type SpatialNode,
} from "@/lib/viewer/ifc-engine";


// Collect all element localIds at or under a node.
function collectIds(node: SpatialNode): number[] {
    const ids: number[] = [];
    const walk = (n: SpatialNode) => {
        if (n.localId != null) ids.push(n.localId);
        n.children.forEach(walk);
    };
    walk(node);
    return ids;
}

function TreeNodeView({
    node,
    depth,
    onPick,
}: {
    node: SpatialNode;
    depth: number;
    onPick: (node: SpatialNode) => void;
}) {
    const [open, setOpen] = useState(depth < 1);
    const hasChildren = node.children.length > 0;
    const label = node.name ?? node.category;

    return (
        <div>
            <div
                className="flex items-center gap-1 rounded px-1 py-0.5 text-xs hover:bg-accent"
                style={{ paddingLeft: `${depth * 12 + 4}px` }}
            >
                {hasChildren ? (
                    <button
                        onClick={() => setOpen((o) => !o)}
                        className="flex h-4 w-4 items-center justify-center text-muted-foreground"
                    >
                        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    </button>
                ) : (
                    <span className="h-4 w-4" />
                )}
                <button
                    onClick={() => onPick(node)}
                    className="flex-1 truncate text-left"
                    title={`${label} (${node.category})`}
                >
                    <span className="font-medium">{label}</span>
                </button>
            </div>
            {open &&
                node.children.map((child, i) => (
                    <TreeNodeView
                        key={`${child.localId ?? "n"}-${i}`}
                        node={child}
                        depth={depth + 1}
                        onPick={onPick}
                    />
                ))}
        </div>
    );
}

export function IfcViewer({
    url,
    onSelectionChange,
    onSpacesLoaded,
    getGuidRef,
}: {
    url: string | null;
    onSelectionChange: (localId: number | null) => void;
    onSpacesLoaded: (spaces: { localId: number; name: string }[]) => void;
    getGuidRef: React.MutableRefObject<((localId: number) => Promise<string | null>) | null>;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<IfcEngine | null>(null);
    const [selected, setSelected] = useState<SelectedInfo | null>(null);
    const [tree, setTree] = useState<SpatialNode[] | null>(null);
    const [treeLoading, setTreeLoading] = useState(false);
    const [panMode, setPanMode] = useState(false);
    const [clipping, setClipping] = useState(false);
    const [treeOpen, setTreeOpen] = useState(true);

    useEffect(() => {
        const container = containerRef.current;
        if (!container || !url) return;

        setTree(null);
        setSelected(null);
        onSelectionChange(null);

        const engine = new IfcEngine(container, (info) => {
            setSelected(info);
            onSelectionChange(info ? info.localId : null);
        }, () => {
            setTreeLoading(true);
            engine
                .getSpatialTree()
                .then((t) => setTree(t))
                .catch(() => setTree([]))
                .finally(() => setTreeLoading(false));
            engine
                .getSpaces()
                .then((spaces) => onSpacesLoaded(spaces))
                .catch(() => onSpacesLoaded([]));
        });
        engineRef.current = engine;
        getGuidRef.current = (localId: number) => engine.getGuid(localId);
        engine.loadModel(url);

        return () => {
            engine.dispose();
            engineRef.current = null;
            getGuidRef.current = null;
        };
    }, [url]);

    return (
        <div className="relative h-full w-full">
            <div ref={containerRef} className="h-full w-full" />

            {/* Toolbar */}
            <div className="absolute left-3 top-3 z-10 flex gap-1 rounded-md border bg-background/95 p-1 shadow-sm backdrop-blur">
                <button onClick={() => engineRef.current?.fitToModel()} title="Fit to model" className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent">
                    <Maximize className="h-4 w-4" />
                </button>
                <button onClick={() => engineRef.current?.resetCamera()} title="Reset view" className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent">
                    <RotateCcw className="h-4 w-4" />
                </button>
                <button
                    onClick={() => { const next = !panMode; setPanMode(next); engineRef.current?.setPanMode(next); }}
                    title={panMode ? "Drag to pan (click for orbit)" : "Drag to orbit (click for pan)"}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent ${panMode ? "bg-accent" : ""}`}
                >
                    {panMode ? <Move className="h-4 w-4" /> : <Rotate3d className="h-4 w-4" />}
                </button>
                <button
                    onClick={() => { const next = !clipping; setClipping(next); engineRef.current?.setClippingEnabled(next); }}
                    title={clipping ? "Section mode on — double-click a surface to cut" : "Enable section planes"}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent ${clipping ? "bg-accent" : ""}`}
                >
                    <Scissors className="h-4 w-4" />
                </button>
                <button onClick={() => engineRef.current?.clearClippingPlanes()} title="Clear section planes" className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent">
                    <Eraser className="h-4 w-4" />
                </button>
            </div>

            {/* Spatial tree */}
            <div className={`absolute left-3 top-14 z-10 w-64 overflow-hidden rounded-md border bg-background/95 shadow-sm backdrop-blur ${treeOpen ? "bottom-3" : ""}`}>
                <button
                    onClick={() => setTreeOpen((o) => !o)}
                    className="flex w-full items-center justify-between px-2 py-1.5 text-xs font-semibold hover:bg-accent"
                >
                    <span>Structure</span>
                    {treeOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </button>
                {treeOpen && (
                    <div className="max-h-[calc(100%-2rem)] overflow-auto px-2 pb-2">
                        {treeLoading ? (
                            <p className="px-1 text-xs text-muted-foreground">Loading…</p>
                        ) : tree && tree.length > 0 ? (
                            tree.map((node, i) => (
                                <TreeNodeView
                                    key={`${node.localId ?? "root"}-${i}`}
                                    node={node}
                                    depth={0}
                                    onPick={(picked) => {
                                        const ids = collectIds(picked);
                                        if (ids.length === 1) {
                                            engineRef.current?.selectElement(ids[0]);
                                        } else if (ids.length > 1) {
                                            engineRef.current?.highlightElements(ids);
                                        }
                                    }}
                                />
                            ))
                        ) : (
                            <p className="px-1 text-xs text-muted-foreground">No structure found.</p>
                        )}
                    </div>
                )}
            </div>

            {selected && (
                <div className="absolute right-3 top-3 z-10 max-h-[90%] w-72 overflow-auto rounded-md border bg-background/95 p-3 shadow-sm backdrop-blur">
                    <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-semibold">Element</span>
                        <button onClick={() => { setSelected(null); onSelectionChange(null); }} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
                    </div>
                    <div className="mb-2 text-xs text-muted-foreground">
                        ID: <span className="font-mono">{selected.localId}</span>
                    </div>

                    <div className="mb-2 flex gap-1">
                        <button onClick={() => engineRef.current?.hideSelected()} title="Hide this element" className="inline-flex h-7 items-center gap-1 rounded border px-2 text-xs hover:bg-accent">
                            <EyeOff className="h-3 w-3" /> Hide
                        </button>
                        <button onClick={() => engineRef.current?.isolateSelected()} title="Isolate this element" className="inline-flex h-7 items-center gap-1 rounded border px-2 text-xs hover:bg-accent">
                            <Focus className="h-3 w-3" /> Isolate
                        </button>
                        <button onClick={() => engineRef.current?.showAll()} title="Show all elements" className="inline-flex h-7 items-center gap-1 rounded border px-2 text-xs hover:bg-accent">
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
            )}
        </div>
    );
}