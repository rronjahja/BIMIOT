"use client";

import { Maximize, RotateCcw, Move, Rotate3d, Scissors, Eraser } from "lucide-react";

export function ViewerToolbar({
    panMode,
    clipping,
    onFit,
    onReset,
    onTogglePan,
    onToggleClipping,
    onClearClipping,
}: {
    panMode: boolean;
    clipping: boolean;
    onFit: () => void;
    onReset: () => void;
    onTogglePan: () => void;
    onToggleClipping: () => void;
    onClearClipping: () => void;
}) {
    return (
        <div className="absolute left-3 top-3 z-10 flex gap-1 rounded-md border bg-background/95 p-1 shadow-sm backdrop-blur">
            <button onClick={onFit} title="Fit to model" className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent">
                <Maximize className="h-4 w-4" />
            </button>
            <button onClick={onReset} title="Reset view" className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent">
                <RotateCcw className="h-4 w-4" />
            </button>
            <button
                onClick={onTogglePan}
                title={panMode ? "Drag to pan (click for orbit)" : "Drag to orbit (click for pan)"}
                className={`inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent ${panMode ? "bg-accent" : ""}`}
            >
                {panMode ? <Move className="h-4 w-4" /> : <Rotate3d className="h-4 w-4" />}
            </button>
            <button
                onClick={onToggleClipping}
                title={clipping ? "Section mode on — double-click a surface to cut" : "Enable section planes"}
                className={`inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent ${clipping ? "bg-accent" : ""}`}
            >
                <Scissors className="h-4 w-4" />
            </button>
            <button onClick={onClearClipping} title="Clear section planes" className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent">
                <Eraser className="h-4 w-4" />
            </button>
        </div>
    );
}