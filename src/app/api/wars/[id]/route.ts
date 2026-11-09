export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyWarParticipants } from "@/lib/notifications";
import { etkinlikGuncelle, etkinlikSil } from "@/lib/discord-events";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const war = await prisma.war.findUnique({
    where: { id: Number(params.id) },
    include: {
      participants: {
        include: { user: { include: { guild: { select: { id: true, name: true, tag: true, color: true } } } } },
      },
      parties: {
        include: {
          members: {
            include: { user: { include: { guild: { select: { id: true, name: true, tag: true, color: true } } } } },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
    },
  });

  if (!war) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Katılan listesi ve sayısı yöneticiye özel; üye yalnızca kendi durumunu görür.
  // Partiler herkese açık: kurulan parti üyelerinin görmesi gereken şey.
  if (!session.user.canManageWars) {
    return NextResponse.json({ ...war, participants: war.participants.filter((p) => p.userId === session.user.id), participantsHidden: true });
  }
  return NextResponse.json(war);
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user.canManageWars) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const { title, type, date, notes, deadline, result, maxParticipants, isAllyWar, tier } = body;

  const war = await prisma.war.update({
    where: { id: Number(params.id) },
    data: {
      title: title ?? undefined,
      type: type ?? undefined,
      date: date ? new Date(date) : undefined,
      notes: notes !== undefined ? notes : undefined,
      deadline: deadline !== undefined ? (deadline ? new Date(deadline) : null) : undefined,
      result: result !== undefined ? result : undefined,
      tier: ["T1", "T2", "T3"].includes(tier) ? tier : undefined,
      maxParticipants: maxParticipants !== undefined ? (maxParticipants ? parseInt(maxParticipants) : null) : undefined,
      isAllyWar: isAllyWar !== undefined ? isAllyWar : undefined,
    },
  });

  // Tarih/başlık/kademe/not değiştiyse Discord etkinliğini de eşle
  if (title !== undefined || date !== undefined || tier !== undefined || notes !== undefined) await etkinlikGuncelle(war);

  // Sonuç açıklandıysa katılımcılara bildirim gönder
  if (result && ["WIN", "LOSS", "DRAW"].includes(result)) {
    const resultText = result === "WIN" ? "Kazandık! 🎉" : result === "LOSS" ? "Kaybettik" : "Berabere";
    await notifyWarParticipants(
      war.id,
      "WAR_RESULT",
      "Savaş Sonucu",
      `"${war.title}" sonucu: ${resultText}`,
      `/wars/${war.id}`
    );
  }

  return NextResponse.json(war);
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user.canManageWars) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const war = await prisma.war.findUnique({ where: { id: Number(params.id) }, select: { discordEventId: true, discordEvents: true } });
  await prisma.war.delete({ where: { id: Number(params.id) } });
  await etkinlikSil(war);
  return NextResponse.json({ ok: true });
}
