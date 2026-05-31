"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, RotateCcw, ChevronRight, ChevronDown, Move, Rotate3d, Scissors, Eraser, EyeOff, Focus, Eye } from "lucide-react";
import {
    getIfcEngine,
    type IfcEngine,
    type SelectedInfo,
    type SpatialNode,
} from "@/lib/viewer/ifc-engine";

import { TreeNodeView, collectIds } from "@/components/viewer/tree-node";
import { ViewerToolbar } from "@/components/viewer/viewer-toolbar";
import { ElementPanel } from "@/components/viewer/element-panel";
import { SpatialTree } from "@/components/viewer/spatial-tree";

// Collect all element localIds at or under a node.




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

        const engine = getIfcEngine();
        engineRef.current = engine;
        getGuidRef.current = (localId: number) => engine.getGuid(localId);

        engine.attachAndLoad(container, url, {
            onSelect: (info) => {
                setSelected(info);
                onSelectionChange(info ? info.localId : null);
            },
            onModelLoaded: () => {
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
            },
        });

        return () => {
            engine.detach();
            getGuidRef.current = null;
        };
    }, [url]);

    return (
        <div className="relative h-full w-full">
            <div ref={containerRef} className="h-full w-full" />

            {/* Toolbar */}
            <ViewerToolbar
                panMode={panMode}
                clipping={clipping}
                onFit={() => engineRef.current?.fitToModel()}
                onReset={() => engineRef.current?.resetCamera()}
                onTogglePan={() => { const next = !panMode; setPanMode(next); engineRef.current?.setPanMode(next); }}
                onToggleClipping={() => { const next = !clipping; setClipping(next); engineRef.current?.setClippingEnabled(next); }}
                onClearClipping={() => engineRef.current?.clearClippingPlanes()}
            />
            {/* Spatial tree */}
            <SpatialTree
                tree={tree}
                loading={treeLoading}
                open={treeOpen}
                onToggle={() => setTreeOpen((o) => !o)}
                onPick={(picked) => {
                    const ids = collectIds(picked);
                    if (ids.length === 1) {
                        engineRef.current?.selectElement(ids[0]);
                    } else if (ids.length > 1) {
                        engineRef.current?.highlightElements(ids);
                    }
                }}
            />

            {selected && (
                <ElementPanel
                    selected={selected}
                    onClose={() => { setSelected(null); onSelectionChange(null); }}
                    onHide={() => engineRef.current?.hideSelected()}
                    onIsolate={() => engineRef.current?.isolateSelected()}
                    onShowAll={() => engineRef.current?.showAll()}
                />
            )}
        </div>
    );
}