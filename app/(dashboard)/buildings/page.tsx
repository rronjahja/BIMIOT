"use client";

import { useState, useRef } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import type { Building } from "@/lib/types/building";


export default function BuildingsPage() {
    const [buildings, setBuildings] = useState<Building[]>([]);
    const fileInput = useRef<HTMLInputElement>(null);

    function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setBuildings((prev) => [
            {
                id: crypto.randomUUID(),
                name: file.name.replace(/\.ifc$/i, ""),
                status: "Processing",
                uploadedAt: new Date().toLocaleString(),
            },
            ...prev,
        ]);
        e.target.value = ""; // allow re-uploading the same file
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
                <Button onClick={() => fileInput.current?.click()}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload IFC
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
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {buildings.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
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
                                    <TableCell className="text-muted-foreground">{b.uploadedAt}</TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}