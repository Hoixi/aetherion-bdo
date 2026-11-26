export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PUT(req: Request, { params }: { params: { id: string; partyId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user.canManageWars) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({error: "Geçersiz istek."}, {status: 400});
  const { memberIds } = body as {memberIds: number[]};
  const partyId = Number(params.partyId);

  const target = await prisma.party.findFirst({where: {id: partyId, warId: Number(params.id)}});
  if (!target) return NextResponse.json({error: "Parti bulunamadı."}, {status: 404});
  if (!Array.isArray(memberIds) || memberIds.some(id => !Number.isInteger(id) || id <= 0) || new Set(memberIds).size !== memberIds.length) return NextResponse.json({error: "Geçersiz üye listesi."}, {status: 400});
  if (memberIds.length > target.capacity) {
    return NextResponse.json({ error: `Parti kapasitesi: ${target.capacity}` }, { status: 400 });
  }

  // Yöneticinin seçtiği karakter (asClass/asSpec) sil-yeniden-yaz sırasında kaybolmasın
  const eski = await prisma.partyMember.findMany({ where: { partyId }, select: { userId: true, asClass: true, asSpec: true } });
  const secim = new Map(eski.map((m) => [m.userId, m]));
  await prisma.$transaction([
    prisma.partyMember.deleteMany({ where: { partyId } }),
    prisma.partyMember.createMany({
      data: memberIds.map((userId, index) => ({ partyId, userId, order: index, asClass: secim.get(userId)?.asClass ?? null, asSpec: secim.get(userId)?.asSpec ?? null })),
    }),
  ]);

  // Lider partiden çıkarıldıysa taç da gitsin — yoksa sesli odada
  // artık orada olmayan birinin yanında taç duruyordu
  await prisma.party.updateMany({
    where: { id: partyId, leaderId: { notIn: memberIds.length ? memberIds : [-1] } },
    data: { leaderId: null },
  });

  const party = await prisma.party.findUnique({
    where: { id: partyId },
    include: { members: { include: { user: true }, orderBy: { order: "asc" } } },
  });

  return NextResponse.json(party);
}
