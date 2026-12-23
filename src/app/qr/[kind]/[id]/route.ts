import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { QrTargetKind } from "@prisma/client";

// Public, unauthenticated tracking+redirect endpoint — this is the URL every
// generated QR code actually encodes. A scan (or a plain visit, e.g. via
// "Copy link") logs a QrScan row, scoped to the TARGET's own organizationId
// (looked up here, not from any session — there may be none yet), then
// redirects to the real page. The real page is exactly as protected as it
// always was (requireSession() et al.): this route widens nothing, it only
// makes the lookup itself logged and auditable. A target that doesn't exist,
// or an unrecognized kind, redirects to /dashboard rather than disclosing
// anything about why.
const DESTINATIONS: Record<
  QrTargetKind,
  { find: (id: string) => Promise<{ organizationId: string; label: string } | null>; path: (id: string) => string }
> = {
  MEMBER: {
    find: async (id) => db.member.findUnique({ where: { id }, select: { organizationId: true, name: true } }).then((m) => (m ? { organizationId: m.organizationId, label: m.name } : null)),
    path: (id) => `/members/${id}`,
  },
  EVENT: {
    find: async (id) => db.event.findUnique({ where: { id }, select: { organizationId: true, name: true } }).then((e) => (e ? { organizationId: e.organizationId, label: e.name } : null)),
    path: (id) => `/events/${id}`,
  },
  GROUP: {
    find: async (id) => db.group.findUnique({ where: { id }, select: { organizationId: true, name: true } }).then((g) => (g ? { organizationId: g.organizationId, label: g.name } : null)),
    path: (id) => `/groups/${id}`,
  },
  MEETING: {
    find: async (id) => db.meeting.findUnique({ where: { id }, select: { organizationId: true, title: true } }).then((m) => (m ? { organizationId: m.organizationId, label: m.title } : null)),
    path: (id) => `/attendance/${id}`,
  },
  PROJECT: {
    find: async (id) => db.project.findUnique({ where: { id }, select: { organizationId: true, name: true } }).then((p) => (p ? { organizationId: p.organizationId, label: p.name } : null)),
    path: (id) => `/projects/${id}`,
  },
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const url = request.nextUrl.clone();
  // The Share button hands out the tracking link with ?via=link; the QR
  // image encodes it bare. Anything else counts as a scan. The query is then
  // dropped so it never carries over onto the page being redirected to.
  const via = url.searchParams.get("via") === "link" ? "LINK" : "SCAN";
  url.search = "";

  const dest = (Object.keys(DESTINATIONS) as QrTargetKind[]).includes(kind as QrTargetKind)
    ? DESTINATIONS[kind as QrTargetKind]
    : null;
  if (!dest) {
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  const target = await dest.find(id);
  if (!target) {
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  // Logged in or not — a scan is still worth recording either way, just
  // without an identified scanner when there's no session yet.
  const session = await getSession();

  await db.qrScan.create({
    data: {
      kind: kind as QrTargetKind,
      targetId: id,
      targetLabel: target.label,
      via,
      organizationId: target.organizationId,
      scannedByUserId: session?.userId ?? null,
    },
  });

  url.pathname = dest.path(id);
  return NextResponse.redirect(url);
}
