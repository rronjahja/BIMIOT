"use client";

import { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import type { SpatialNode } from "@/lib/viewer/ifc-engine";

// Collect all element localIds at or under a node.
export function collectIds(node: SpatialNode): number[] {
    const ids: number[] = [];
    const walk = (n: SpatialNode) => {
        if (n.localId != null) ids.push(n.localId);
        n.children.forEach(walk);
    };
    walk(node);
    return ids;
}

export function TreeNodeView({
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