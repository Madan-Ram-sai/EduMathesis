import { prisma } from "../db/index.js";
import { getNotificationsService } from "./notifications.services.js";
import { listPendingRequestsService } from "./teacher-request.service.js";

const DAY = 86400000;
const person = { id: true, name: true, username: true, avatarUrl: true, role: true };
const STAFF = ["teacher", "admin"];

// Rich-text bodies are stored as HTML. The dashboard only needs a short plain preview.
const snippet = (html, max = 180) => {
  const text = String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

const recentActivity = async (userId, limit = 6) => {
  const { notifications, unreadCount } = await getNotificationsService(userId, null, false, limit, 0, "community");
  return { activity: notifications, unreadCount };
};

// A doubt is "unanswered" until a teacher or admin comments on it.
const unansweredDoubt = {
  contentType: "post",
  deletedAt: null,
  post: { is: { postType: "doubt" } },
  comments: { none: { deletedAt: null, user: { role: { in: STAFF } } } },
};

/* ------------------------------------------------------------------ student */
const studentDashboard = async (user) => {
  const now = new Date();
  const memberships = await prisma.communityMember.findMany({
    where: { userId: user.id, community: { deletedAt: null } },
    select: { community: { select: { id: true, name: true, description: true } } },
  });
  const communities = memberships.map((m) => m.community);
  const ids = communities.map((c) => c.id);

  const inMyCommunities = { communityId: { in: ids }, deletedAt: null };

  const [assignments, fresh, announcements, graded, weekly, openDoubts, feed] = await Promise.all([
    // Not yet submitted: overdue in the last week, or due within a month.
    prisma.assignment.findMany({
      where: {
        content: { is: inMyCommunities },
        dueDate: { gte: new Date(now - 7 * DAY), lte: new Date(+now + 30 * DAY) },
        submissions: { none: { studentId: user.id } },
      },
      orderBy: { dueDate: "asc" },
      take: 30,
      include: { content: { select: { communityId: true, community: { select: { name: true } }, creator: { select: person } } } },
    }),
    prisma.content.findMany({
      where: { ...inMyCommunities, contentType: { in: ["video", "note"] } },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { video: true, note: true, creator: { select: person }, community: { select: { id: true, name: true } } },
    }),
    prisma.content.findMany({
      where: { ...inMyCommunities, contentType: "post", post: { is: { postType: "announcement" } }, createdAt: { gte: new Date(now - 14 * DAY) } },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { post: true, creator: { select: person }, community: { select: { id: true, name: true } } },
    }),
    prisma.assignmentSubmission.findMany({
      where: { studentId: user.id, status: "graded" },
      orderBy: { gradedAt: "desc" },
      take: 3,
      include: {
        gradedBy: { select: person },
        assignment: { select: { title: true, content: { select: { communityId: true, community: { select: { name: true } } } } } },
      },
    }),
    ids.length
      ? prisma.content.groupBy({
          by: ["communityId"],
          where: { ...inMyCommunities, createdAt: { gte: new Date(now - 7 * DAY) }, createdBy: { not: user.id } },
          _count: { _all: true },
        })
      : [],
    prisma.content.count({ where: { ...unansweredDoubt, createdBy: user.id } }),
    recentActivity(user.id),
  ]);

  const newByCommunity = new Map(weekly.map((w) => [w.communityId, w._count._all]));

  return {
    role: "student",
    communities: communities
      .map((c) => ({ ...c, newThisWeek: newByCommunity.get(c.id) ?? 0 }))
      .sort((a, b) => b.newThisWeek - a.newThisWeek || a.name.localeCompare(b.name)),
    assignments: assignments.map((a) => ({
      id: a.id,
      title: a.title,
      dueDate: a.dueDate,
      overdue: a.dueDate < now,
      communityId: a.content.communityId,
      communityName: a.content.community.name,
      teacher: a.content.creator,
    })),
    fresh: fresh.map((c) => ({
      id: c.id,
      type: c.contentType,
      title: (c.video ?? c.note)?.title ?? "Untitled",
      description: snippet((c.video ?? c.note)?.description, 90),
      thumbnailUrl: c.video?.thumbnailUrl || "",
      createdAt: c.createdAt,
      communityId: c.communityId,
      communityName: c.community.name,
      author: c.creator,
    })),
    announcements: announcements.map((c) => ({
      id: c.id,
      body: snippet(c.post?.body, 140),
      createdAt: c.createdAt,
      communityId: c.communityId,
      communityName: c.community.name,
      author: c.creator,
    })),
    graded: graded.map((s) => ({
      id: s.assignmentId,
      title: s.assignment.title,
      grade: s.grade,
      feedback: snippet(s.feedback, 120),
      gradedAt: s.gradedAt,
      communityId: s.assignment.content.communityId,
      communityName: s.assignment.content.community.name,
      gradedBy: s.gradedBy,
    })),
    openDoubts,
    ...feed,
  };
};

/* ------------------------------------------------------------------ teacher */
const teacherDashboard = async (user) => {
  const now = new Date();
  const weekAgo = new Date(now - 7 * DAY);
  const memberships = await prisma.communityMember.findMany({
    where: { userId: user.id, community: { deletedAt: null } },
    select: { community: { select: { id: true, name: true, description: true } } },
  });
  const communities = memberships.map((m) => m.community);
  const ids = communities.map((c) => c.id);
  const mine = { communityId: { in: ids }, deletedAt: null };
  const pendingSubmission = {
    status: { in: ["submitted", "late"] },
    assignment: { content: { is: mine } },
  };

  const [studentRows, pendingByAssignment, doubts, doubtTotal, deadlines, publishedThisWeek, weekly, feed, distinctStudents] =
    await Promise.all([
      ids.length
        ? prisma.communityMember.groupBy({
            by: ["communityId"],
            where: { communityId: { in: ids }, user: { role: "student", deletedAt: null } },
            _count: { _all: true },
          })
        : [],
      prisma.assignmentSubmission.groupBy({
        by: ["assignmentId"],
        where: pendingSubmission,
        _count: { _all: true },
        _min: { submittedAt: true },
      }),
      prisma.content.findMany({
        where: { ...unansweredDoubt, communityId: { in: ids } },
        orderBy: { createdAt: "asc" },
        take: 6,
        include: { post: true, creator: { select: person }, community: { select: { id: true, name: true } }, _count: { select: { comments: true } } },
      }),
      prisma.content.count({ where: { ...unansweredDoubt, communityId: { in: ids } } }),
      prisma.assignment.findMany({
        where: { content: { is: mine }, dueDate: { gte: new Date(now - 14 * DAY), lte: new Date(+now + 14 * DAY) } },
        orderBy: { dueDate: "asc" },
        take: 30,
        include: { content: { select: { communityId: true, community: { select: { name: true } } } }, _count: { select: { submissions: true } } },
      }),
      prisma.content.count({ where: { createdBy: user.id, deletedAt: null, createdAt: { gte: weekAgo } } }),
      ids.length
        ? prisma.content.groupBy({ by: ["communityId"], where: { ...mine, createdAt: { gte: weekAgo } }, _count: { _all: true } })
        : [],
      recentActivity(user.id),
      ids.length
        ? prisma.communityMember.findMany({
            where: { communityId: { in: ids }, user: { role: "student", deletedAt: null } },
            select: { userId: true },
            distinct: ["userId"],
          })
        : [],
    ]);

  const studentsBy = new Map(studentRows.map((r) => [r.communityId, r._count._all]));
  const newBy = new Map(weekly.map((r) => [r.communityId, r._count._all]));

  // Titles/community for every assignment that has papers waiting.
  const pendingIds = pendingByAssignment.map((p) => p.assignmentId);
  const pendingMeta = pendingIds.length
    ? await prisma.assignment.findMany({
        where: { id: { in: pendingIds } },
        select: { id: true, title: true, dueDate: true, content: { select: { communityId: true, community: { select: { name: true } } } } },
      })
    : [];
  const metaById = new Map(pendingMeta.map((m) => [m.id, m]));
  const queue = pendingByAssignment
    .map((p) => {
      const m = metaById.get(p.assignmentId);
      return m && {
        assignmentId: p.assignmentId,
        title: m.title,
        dueDate: m.dueDate,
        communityId: m.content.communityId,
        communityName: m.content.community.name,
        pending: p._count._all,
        oldestAt: p._min.submittedAt,
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.oldestAt) - new Date(b.oldestAt));
  const gradingTotal = queue.reduce((sum, q) => sum + q.pending, 0);
  const pendingByCommunity = new Map();
  for (const q of queue) pendingByCommunity.set(q.communityId, (pendingByCommunity.get(q.communityId) ?? 0) + q.pending);
  const doubtsByCommunity = new Map();
  if (doubtTotal) {
    const rows = await prisma.content.groupBy({ by: ["communityId"], where: { ...unansweredDoubt, communityId: { in: ids } }, _count: { _all: true } });
    for (const r of rows) doubtsByCommunity.set(r.communityId, r._count._all);
  }

  const deadlineRows = deadlines.map((a) => ({
    id: a.id,
    title: a.title,
    dueDate: a.dueDate,
    communityId: a.content.communityId,
    communityName: a.content.community.name,
    submitted: a._count.submissions,
    total: studentsBy.get(a.content.communityId) ?? 0,
  }));

  return {
    role: "teacher",
    stats: {
      students: distinctStudents.length,
      communities: communities.length,
      gradingWaiting: gradingTotal,
      doubtsWaiting: doubtTotal,
      publishedThisWeek,
    },
    communities: communities.map((c) => {
      // The assignment closest to today tells the teacher how the class is doing right now.
      const current = deadlineRows
        .filter((d) => d.communityId === c.id)
        .sort((a, b) => Math.abs(new Date(a.dueDate) - now) - Math.abs(new Date(b.dueDate) - now))[0];
      return {
        ...c,
        studentCount: studentsBy.get(c.id) ?? 0,
        newThisWeek: newBy.get(c.id) ?? 0,
        gradingWaiting: pendingByCommunity.get(c.id) ?? 0,
        doubtsWaiting: doubtsByCommunity.get(c.id) ?? 0,
        current: current ?? null,
      };
    }),
    grading: { total: gradingTotal, queue: queue.slice(0, 6) },
    doubts: {
      total: doubtTotal,
      items: doubts.map((d) => ({
        id: d.id,
        body: snippet(d.post?.body, 200),
        createdAt: d.createdAt,
        communityId: d.communityId,
        communityName: d.community.name,
        author: d.creator,
        replyCount: d._count.comments,
      })),
    },
    deadlines: deadlineRows.filter((d) => new Date(d.dueDate) >= new Date(now - 2 * DAY)).slice(0, 10),
    ...feed,
  };
};

/* -------------------------------------------------------------------- admin */
const lastDays = async (table, since, extraWhere = "") => {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, COUNT(*)::int AS n
       FROM ${table} WHERE created_at >= $1 ${extraWhere} GROUP BY 1`,
    since,
  );
  const byDay = new Map(rows.map((r) => [r.day, r.n]));
  return Array.from({ length: 14 }, (_, i) => {
    const day = new Date(Date.now() - (13 - i) * DAY).toISOString().slice(0, 10);
    return { day, n: byDay.get(day) ?? 0 };
  });
};

const adminDashboard = async () => {
  const now = new Date();
  const weekAgo = new Date(now - 7 * DAY);
  const since = new Date(now - 13 * DAY);
  since.setUTCHours(0, 0, 0, 0);
  const live = { deletedAt: null };

  const [roleRows, communities, newUsers, unverified, content7, submissions7, pending, reviews, latest, students, teachers, activity, recent7, signups, posts] =
    await Promise.all([
      prisma.user.groupBy({ by: ["role"], where: live, _count: { _all: true } }),
      prisma.community.findMany({ where: live, select: { id: true, name: true, createdAt: true, _count: { select: { members: true } } } }),
      prisma.user.count({ where: { ...live, createdAt: { gte: weekAgo } } }),
      prisma.user.count({ where: { ...live, isEmailVerified: false } }),
      prisma.content.count({ where: { ...live, createdAt: { gte: weekAgo } } }),
      prisma.assignmentSubmission.count({ where: { submittedAt: { gte: weekAgo } } }),
      listPendingRequestsService({ page: 1, limit: 5, skip: 0 }),
      prisma.teacherRequest.findMany({
        where: { status: { in: ["approved", "rejected"] } },
        orderBy: { reviewedAt: "desc" },
        take: 5,
        include: { user: { select: person } },
      }),
      prisma.user.findMany({ where: live, orderBy: { createdAt: "desc" }, take: 6, select: { ...person, createdAt: true, isEmailVerified: true } }),
      prisma.communityMember.groupBy({ by: ["communityId"], where: { user: { role: "student", ...live } }, _count: { _all: true } }),
      prisma.communityMember.groupBy({ by: ["communityId"], where: { user: { role: "teacher", ...live } }, _count: { _all: true } }),
      prisma.content.groupBy({ by: ["communityId"], where: live, _max: { createdAt: true }, _count: { _all: true } }),
      prisma.content.groupBy({ by: ["communityId"], where: { ...live, createdAt: { gte: weekAgo } }, _count: { _all: true } }),
      lastDays("users", since, "AND deleted_at IS NULL"),
      lastDays("contents", since, "AND deleted_at IS NULL"),
    ]);

  const roles = Object.fromEntries(roleRows.map((r) => [r.role, r._count._all]));
  const studentsBy = new Map(students.map((r) => [r.communityId, r._count._all]));
  const teachersBy = new Map(teachers.map((r) => [r.communityId, r._count._all]));
  const lastBy = new Map(activity.map((r) => [r.communityId, r._max.createdAt]));
  const recentBy = new Map(recent7.map((r) => [r.communityId, r._count._all]));

  const health = communities
    .map((c) => {
      const lastActivityAt = lastBy.get(c.id) ?? null;
      const studentCount = studentsBy.get(c.id) ?? 0;
      const teacherCount = teachersBy.get(c.id) ?? 0;
      const flags = [];
      if (!teacherCount) flags.push("no-teacher");
      if (!studentCount) flags.push("no-students");
      if (!lastActivityAt || now - new Date(lastActivityAt) > 14 * DAY) flags.push("quiet");
      return {
        id: c.id,
        name: c.name,
        memberCount: c._count.members,
        studentCount,
        teacherCount,
        lastActivityAt,
        postsThisWeek: recentBy.get(c.id) ?? 0,
        flags,
      };
    })
    .sort((a, b) => b.flags.length - a.flags.length || b.postsThisWeek - a.postsThisWeek || a.name.localeCompare(b.name));

  return {
    role: "admin",
    stats: {
      students: roles.student ?? 0,
      teachers: roles.teacher ?? 0,
      admins: roles.admin ?? 0,
      communities: communities.length,
      newUsers,
      unverified,
      contentThisWeek: content7,
      submissionsThisWeek: submissions7,
      pendingRequests: pending.total,
    },
    requests: pending.requests,
    recentReviews: reviews,
    latestUsers: latest,
    communities: { total: communities.length, needsAttention: health.filter((h) => h.flags.length).length, items: health.slice(0, 8) },
    trends: { signups, posts },
  };
};

export const getDashboardService = async (user) => {
  if (user.role === "admin") return adminDashboard(user);
  if (user.role === "teacher") return teacherDashboard(user);
  return studentDashboard(user);
};
