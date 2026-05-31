
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { unlink } from "fs/promises";
import path from "path";


export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const building = await prisma.building.findUnique({ where: { id } });
    if (!building) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(building);
}

// PATCH /api/buildings/[id] — rename a building
export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";

    if (!name) {
        return NextResponse.json({ error: "name is required" }, { status: 400 });
    }

    try {
        const building = await prisma.building.update({
            where: { id },
            data: { name },
        });
        return NextResponse.json(building);
    } catch {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
}

// DELETE /api/buildings/[id] — remove a building (and its IFC file)
export async function DELETE(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const building = await prisma.building.findUnique({ where: { id } });
        if (!building) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        // Delete the building row (sensors cascade-delete via the schema relation).
        await prisma.building.delete({ where: { id } });

        // Best-effort: remove the uploaded IFC file from disk.
        if (building.ifcPath) {
            const filePath = path.join(process.cwd(), "public", building.ifcPath);
            await unlink(filePath).catch(() => { });
        }

        return NextResponse.json({ ok: true });
    } catch {
        return NextResponse.json({ error: "Delete failed" }, { status: 500 });
    }
}