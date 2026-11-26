export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { validateParty } from "@/lib/party-customization";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parties = await prisma.party.findMany({
    where: { warId: Number(params.id) },
    include: { members: { include: { user: true }, orderBy: { order: "asc" } } },
    orderBy: { order: "asc" },
  });

  return NextResponse.json(parties);
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user.canManageWars) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({error: "Geçersiz istek."}, {status: 400});
  const error = validateParty(body);
  if (error || typeof body.name !== "string") return NextResponse.json({error: error || "Parti adı gerekli."}, {status: 400});
  const { name, role } = body;
  const warId = Number(params.id);
  const nextRole = String(role ?? "MAIN");

  const maxOrder = await prisma.party.findFirst({
    where: { warId },
    orderBy: { order: "desc" },
    select: { order: true },
  });

  const party = await prisma.party.create({
    data: {
      warId,
      name: name.trim(),
      icon: body.icon ?? (nextRole === "DEFENSE" ? "Shield" : "Swords"),
      color: body.color ?? (nextRole === "DEFENSE" ? "#4BB98B" : "#EF6464"),
      description: body.description ?? "",
      capacity: body.capacity ?? 20,
      role: nextRole,
      isDefense: nextRole === "DEFENSE",
      order: (maxOrder?.order ?? -1) + 1,
    },
    include: { members: { include: { user: true } } },
  });

  return NextResponse.json(party, { status: 201 });
}
