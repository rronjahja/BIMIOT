
import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/db/prisma";

// GET /api/buildings — list all buildings (newest first)
export async function GET() {
    const buildings = await prisma.building.findMany({
        orderBy: { uploadedAt: "desc" },
    });
    return NextResponse.json(buildings);
}

// POST /api/buildings — upload an IFC, save it, create a Building row
export async function POST(req: NextRequest) {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const id = randomUUID();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const fileName = `${id}_${safeName}`;

    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadsDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadsDir, fileName), buffer);

    const building = await prisma.building.create({
        data: {
            id,
            name: file.name.replace(/\.ifc$/i, ""),
            status: "Ready",
            ifcPath: `/uploads/${fileName}`,
        },
    });

    return NextResponse.json(building, { status: 201 });
}