import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

// GET /api/buildings/[id]/sensors — list all sensors for a building
export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const sensors = await prisma.sensor.findMany({
        where: { buildingId: id },
        orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(sensors);
}

// POST /api/buildings/[id]/sensors — attach a sensor to a room or element
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const body = await req.json();
    const { elementLocalId, elementGuid, type, name, targetName } = body ?? {};

    if (typeof elementLocalId !== "number" || !type || !name) {
        return NextResponse.json(
            { error: "elementLocalId (number), type, and name are required" },
            { status: 400 }
        );
    }

    const sensor = await prisma.sensor.create({
        data: {
            buildingId: id,
            elementLocalId,
            elementGuid: elementGuid ?? null,
            type: String(type),
            name: String(name),
            targetName: targetName ? String(targetName) : null,
        },
    });

    return NextResponse.json(sensor, { status: 201 });
}