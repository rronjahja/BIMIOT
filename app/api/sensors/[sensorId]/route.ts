import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

// PATCH /api/sensors/[sensorId] — update a sensor's latest reading
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sensorId: string }> }
) {
  const { sensorId } = await params;
  const body = await req.json();
  const { value } = body ?? {};

  if (typeof value !== "number") {
    return NextResponse.json({ error: "value (number) is required" }, { status: 400 });
  }

  try {
    const sensor = await prisma.sensor.update({
      where: { id: sensorId },
      data: { lastValue: value, lastReadingAt: new Date() },
    });
    return NextResponse.json(sensor);
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

// DELETE /api/sensors/[sensorId] — remove a sensor
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ sensorId: string }> }
) {
  const { sensorId } = await params;
  try {
    await prisma.sensor.delete({ where: { id: sensorId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}