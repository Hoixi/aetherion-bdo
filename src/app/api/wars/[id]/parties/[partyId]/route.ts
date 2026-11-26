export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { validateParty, PARTY_ROLES } from "@/lib/party-customization";

export async function PUT(req: Request, { params }: { params: { id: string; partyId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user.canManageWars) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({error: "Geçersiz istek."}, {status: 400});
  const error = validateParty(body);
  if (error) return NextResponse.json({error}, {status: 400});
  const partyId = Number(params.partyId);
  const warId = Number(params.id);

  const current = await prisma.party.findFirst({where: {id: partyId, warId}, include: {_count: {select: {members: true}}}});
  if (!current) return NextResponse.json({error: "Parti bulunamadı."}, {status: 404});
  if (body.capacity !== undefined && body.capacity < current._count.members) return NextResponse.json({error: "Kapasite mevcut üye sayısından az olamaz."}, {status: 400});
  const ROLES: readonly string[] = PARTY_ROLES;
  // role verilmezse eski isDefense çağrılarından türetilir
  const nextRole: string | undefined =
    body.role !== undefined ? String(body.role)
      : body.isDefense !== undefined ? (body.isDefense ? "DEFENSE" : "MAIN")
      : undefined;

  if (nextRole !== undefined && !ROLES.includes(nextRole)) {
    return NextResponse.json({ error: "Geçersiz rol." }, { status: 400 });
  }

  // Savaş başına tek savunma partisi — flank için sınır yok, birden çok olabilir
  if (nextRole === "DEFENSE") {
    const existing = await prisma.party.findFirst({
      where: { warId, role: "DEFENSE", id: { not: partyId } },
    });
    if (existing) return NextResponse.json({ error: "Zaten bir defans partisi var" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name.trim();
  for (const key of ["icon", "color", "description", "capacity"] as const) if (body[key] !== undefined) data[key] = body[key];
  /*
    Parti lideri. Yalnızca o partideki biri lider olabilir; `null` lideri
    kaldırır. Partide olmayan biri gönderilirse sessizce yok saymak yerine
    hata veriyoruz — arayüzde yanlış kişiyi seçtiğini kimse fark etmesin.
  */
  if (body.leaderId !== undefined) {
    if (body.leaderId === null) data.leaderId = null;
    else {
      const uye = await prisma.partyMember.findFirst({
        where: { partyId, userId: Number(body.leaderId) },
        select: { id: true },
      });
      if (!uye) return NextResponse.json({ error: "Lider bu partide değil." }, { status: 400 });
      data.leaderId = Number(body.leaderId);
    }
  }
  if (nextRole !== undefined) {
    data.role = nextRole;
    // isDefense senkron kalsın — eski sorgular hâlâ onu okuyor
    data.isDefense = nextRole === "DEFENSE";
  }

  const party = await prisma.party.update({ where: { id: partyId }, data });
  return NextResponse.json(party);
}

export async function DELETE(_req: Request, { params }: { params: { id: string; partyId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user.canManageWars) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const deleted = await prisma.party.deleteMany({ where: { id: Number(params.partyId), warId: Number(params.id) } });
  if (!deleted.count) return NextResponse.json({error: "Parti bulunamadı."}, {status: 404});
  return NextResponse.json({ ok: true });
}
