"use client";

import { ChevronRight, ChevronDown } from "lucide-react";
import type { SpatialNode } from "@/lib/viewer/ifc-engine";
import { TreeNodeView } from "@/components/viewer/tree-node";

export function SpatialTree({
    tree,
    loading,
    open,
    onToggle,
    onPick,
}: {
    tree: SpatialNode[] | null;
    loading: boolean;
    open: boolean;
    onToggle: () => void;
    onPick: (node: SpatialNode) => void;
}) {
    return (
        <div className={`absolute left-3 top-14 z-10 w-64 overflow-hidden rounded-md border bg-background/95 shadow-sm backdrop-blur ${open ? "bottom-3" : ""}`}>
            <button
                onClick={onToggle}
                className="flex w-full items-center justify-between px-2 py-1.5 text-xs font-semibold hover:bg-accent"
            >
                <span>Structure</span>
                {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </button>
            {open && (
                <div className="max-h-[calc(100%-2rem)] overflow-auto px-2 pb-2">
                    {loading ? (
                        <p className="px-1 text-xs text-muted-foreground">Loading…</p>
                    ) : tree && tree.length > 0 ? (
                        tree.map((node, i) => (
                            <TreeNodeView
                                key={`${node.localId ?? "root"}-${i}`}
                                node={node}
                                depth={0}
                                onPick={onPick}
                            />
                        ))
                    ) : (
                        <p className="px-1 text-xs text-muted-foreground">No structure found.</p>
                    )}
                </div>
            )}
        </div>
    );
}