"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Upload, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import type { Building } from "@/lib/types/building";

export default function BuildingsPage() {
    const [buildings, setBuildings] = useState<Building[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);

    // Load the list from the database on mount
    useEffect(() => {
        fetch("/api/buildings")
            .then((res) => res.json())
            .then((data: Building[]) => setBuildings(data))
            .catch(() => setBuildings([]))
            .finally(() => setLoading(false));
    }, []);

    async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = ""; // allow re-uploading the same file

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);
            const res = await fetch("/api/buildings", {
                method: "POST",
                body: formData,
            });
            if (res.ok) {
                const created: Building = await res.json();
                setBuildings((prev) => [created, ...prev]);
            }
        } finally {
            setUploading(false);
        }
    }

    async function handleRename(b: Building) {
        const name = window.prompt("Rename building", b.name)?.trim();
        if (!name || name === b.name) return;
        const res = await fetch(`/api/buildings/${b.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name }),
        });
        if (res.ok) {
            const updated: Building = await res.json();
            setBuildings((prev) =>
                prev.map((x) => (x.id === b.id ? updated : x))
            );
        }
    }

    async function handleDelete(b: Building) {
        if (!window.confirm(`Delete "${b.name}"? This also removes its sensors and model file.`)) {
            return;
        }
        const res = await fetch(`/api/buildings/${b.id}`, { method: "DELETE" });
        if (res.ok) {
            setBuildings((prev) => prev.filter((x) => x.id !== b.id));
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Buildings</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Upload and manage your BIM models.
                    </p>
                </div>
                <Button onClick={() => fileInput.current?.click()} disabled={uploading}>
                    <Upload className="mr-2 h-4 w-4" />
                    {uploading ? "Uploading…" : "Upload IFC"}
                </Button>
                <input
                    ref={fileInput}
                    type="file"
                    accept=".ifc"
                    className="hidden"
                    onChange={handleFile}
                />
            </div>

            <div className="rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Uploaded</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                    Loading…
                                </TableCell>
                            </TableRow>
                        ) : buildings.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                    No buildings yet. Upload an IFC file to begin.
                                </TableCell>
                            </TableRow>
                        ) : (
                            buildings.map((b) => (
                                <TableRow key={b.id}>
                                    <TableCell className="font-medium">
                                        <Link href={`/buildings/${b.id}`} className="hover:underline">
                                            {b.name}
                                        </Link>
                                    </TableCell>
                                    <TableCell>
                                        <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                                            {b.status}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        {new Date(b.uploadedAt).toLocaleString()}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-1">
                                            <button
                                                onClick={() => handleRename(b)}
                                                title="Rename"
                                                className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent"
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(b)}
                                                title="Delete"
                                                className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}