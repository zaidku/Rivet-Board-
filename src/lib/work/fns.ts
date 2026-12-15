import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { authMiddleware } from "@/lib/auth/middleware";
import {
  WorkError,
  type CreateItemInput,
  type CreateProjectInput,
  type PatchItemInput,
} from "@/lib/work/model";

async function store() {
  return import("@/lib/work/store.server");
}

function fail(error: unknown) {
  if (error instanceof WorkError) return { ok: false as const, error: error.message, status: error.status };
  const message = error instanceof Error ? error.message : "Something went wrong";
  if (message === "Unauthorized") return { ok: false as const, error: "Sign in first", status: 401 };
  return { ok: false as const, error: message, status: 500 };
}

export const markGuideTopic = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { topicId: string; status: "started" | "done" | "" }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, guide: await api.markGuide(data.topicId, data.status, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const loadGuide = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, guide: await api.listGuide(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveGuideCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id?: string; name: string; topics: { id?: string; title: string }[]; publish?: boolean; teamIds?: string[] }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, guide: await api.saveGuideCard(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const dropGuideCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, guide: await api.deleteGuideCard(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const addGuidePicture = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { topicId: string; dataUrl: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, guide: await api.addGuideImage(data.topicId, data.dataUrl, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const dropGuidePicture = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, guide: await api.deleteGuideImage(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveGuideText = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { topicId: string; body: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, guide: await api.saveGuideText(data.topicId, data.body, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const publishGuideCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, guide: await api.publishGuide(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const loadCourses = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, courses: await api.listCourses(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const sendCourse = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { cardId: string; userIds: string[] }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, courses: await api.assignCourse(data.cardId, data.userIds, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const takeCourseBack = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { cardId: string; userId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/guide.server");
      return { ok: true as const, courses: await api.unassignCourse(data.cardId, data.userId, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const loadWiki = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.listWiki(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const starWiki = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; starred: boolean }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.starWikiPage(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const seeWiki = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.seeWikiPage(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileWikiSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { name: string; key: string; description: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.createWikiSpace(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const renameWikiSpaceName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; name: string; description?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.renameWikiSpace(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileWikiPage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { spaceId: string; parentId: string; kind: "page" | "folder" | "project"; title: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, ...(await api.createWikiPage(data, context.userId)) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveWiki = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; title: string; body: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.saveWikiPage(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const moveWiki = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; parentId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.moveWikiPage(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const publishWiki = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; title: string; body: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.publishWikiPage(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveWikiAccess = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { spaceId: string; visibility: "team" | "locked" | "hidden"; grants: { userId: string; access: "read" | "write" }[] }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.saveWikiAccess(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const dropWikiSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.removeWikiSpace(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const dropWikiPage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.removeWikiPage(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const postWikiNote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { pageId: string; body: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, wiki: await api.postWikiComment(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const loginName = createServerFn({ method: "POST" })
  .validator((data: { username: string }) => data)
  .handler(async ({ data }) => {
    try {
      const api = await store();
      return { ok: true as const, ...(await api.emailForUsername(data)) };
    } catch (error) {
      return fail(error);
    }
  });

function publicOrigin() {
  const request = getRequest();
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || "";
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export const forgotUser = createServerFn({ method: "POST" })
  .validator((data: { name: string }) => data)
  .handler(async ({ data }) => {
    try {
      const api = await store();
      await api.sendUsername(data);
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const forgotPassword = createServerFn({ method: "POST" })
  .validator((data: { username: string }) => data)
  .handler(async ({ data }) => {
    try {
      const api = await store();
      await api.requestReset(data, publicOrigin());
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const loadRecovery = createServerFn({ method: "POST" })
  .validator((data: { token: string }) => data)
  .handler(async ({ data }) => {
    try {
      const api = await store();
      return { ok: true as const, questions: await api.recoveryQuestions(data.token) };
    } catch (error) {
      return fail(error);
    }
  });

export const finishRecovery = createServerFn({ method: "POST" })
  .validator((data: { token: string; answers: string[]; password: string; confirm: string }) => data)
  .handler(async ({ data }) => {
    try {
      const api = await store();
      await api.finishReset(data);
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const loadSecurity = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      const api = await store();
      return { ok: true as const, questions: await api.mySecurity(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveSecurity = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { questions: { question: string; answer: string }[] }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.saveSecurity(data, context.userId);
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const postComment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { itemId: string; body: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const comments = await api.addComment(data, context.userId);
      return { ok: true as const, comments, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const changeComment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; body: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const comments = await api.updateComment(data, context.userId);
      return { ok: true as const, comments };
    } catch (error) {
      return fail(error);
    }
  });

export const removeComment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const comments = await api.deleteComment(data.id, context.userId);
      return { ok: true as const, comments };
    } catch (error) {
      return fail(error);
    }
  });

export const postTime = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { itemId: string; minutes: number; remainMinutes: number; role: string; note: string; spentOn: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const time = await api.addTime(data, context.userId);
      return { ok: true as const, time, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const setAccess = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string; disabled: boolean }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.setAccess(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const changeOwnPassword = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { password: string; confirm: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.changeOwnPassword(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const resetPassword = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string; password: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.resetPassword(data, context.userId);
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const remindPassword = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.remindPassword(data.userId, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const readNotice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.markNotice(data.id, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const readAllNotices = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      const api = await store();
      await api.markAllNotices(context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const removeTableRow = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { rowId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.deleteRow(data.rowId, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const removeItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.deleteItem(data.id, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveWorkRoles = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string; roleIds: string[] }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.setMemberWork(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveProjectRoles = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { projectId: string; roleIds: string[] }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.setProjectRoles(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const savePrivilege = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string; canPeople: boolean; canApi: boolean; canEditItems: boolean; canDeleteItems: boolean }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.setPrivilege(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const issueToken = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { label: string; scope: "read" | "write"; days: number }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const token = await api.createToken(data, context.userId);
      return { ok: true as const, token, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const revokeApiToken = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { token: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.revokeToken(data.token, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const renameMe = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { name: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.renameMe(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveIdentity = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string; name: string; username?: string; notifyEmail?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.saveIdentity(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const loadMail = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      const api = await store();
      return { ok: true as const, mail: await api.mailSettings(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveMail = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { enabled: boolean; fromName: string; fromEmail: string; host: string; port: number; username: string; password?: string; replyTo?: string; testTo?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.saveMail(data, context.userId);
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const loadStorage = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      const api = await store();
      return { ok: true as const, storage: await api.storageSettings(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveStorage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { accountId: string; bucket: string; accessKey: string; secretKey?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.saveStorage(data, context.userId);
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const teamReady = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const api = await store();
    return { ok: true as const, hasSuperuser: await api.hasSuperuser() };
  } catch (error) {
    return fail(error);
  }
});

export const loadBoard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const runSystemCheck = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { step: number }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, check: await api.systemCheck(context.userId, data.step) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: CreateItemInput) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const result = await api.createItem(data, "board", context.userId);
      return { ok: true as const, ...result, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const changeItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; patch: PatchItemInput }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const item = await api.updateItem(data.id, data.patch, "board", context.userId);
      const opened = await api.getItem(item.id, context.userId);
      return {
        ok: true as const,
        item,
        events: opened.events,
        results: opened.results,
        steps: opened.steps,
        comments: opened.comments,
        time: opened.time,
        shots: opened.shots,
        board: await api.listBoard(context.userId),
      };
    } catch (error) {
      return fail(error);
    }
  });

export const prepareTicketFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { itemId: string; name: string; size: number }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/files.server");
      return { ok: true as const, ...(await api.prepareTicketFile(data.itemId, data.name, data.size, context.userId)) };
    } catch (error) {
      return fail(error);
    }
  });

export const finishTicketFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/files.server");
      return { ok: true as const, files: await api.finishTicketFile(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const prepareWikiFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { pageId: string; name: string; size: number }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/files.server");
      return { ok: true as const, ...(await api.prepareWikiFile(data.pageId, data.name, data.size, context.userId)) };
    } catch (error) {
      return fail(error);
    }
  });

export const finishWikiFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/files.server");
      return { ok: true as const, file: await api.finishWikiFile(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const openTicketFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/files.server");
      return { ok: true as const, ...(await api.ticketFileUrl(data.id, context.userId)) };
    } catch (error) {
      return fail(error);
    }
  });

export const dropTicketFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await import("@/lib/work/files.server");
      return { ok: true as const, files: await api.removeTicketFile(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveShot = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { itemId: string; dataUrl: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const shots = await api.addShot(data.itemId, data.dataUrl, context.userId);
      return { ok: true as const, shots };
    } catch (error) {
      return fail(error);
    }
  });

export const dropShot = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const shots = await api.removeShot(data.id, context.userId);
      return { ok: true as const, shots };
    } catch (error) {
      return fail(error);
    }
  });

export const openItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, ...(await api.getItem(data.id, context.userId)) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileProject = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: CreateProjectInput) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const project = await api.createProject(data, context.userId);
      return { ok: true as const, project, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveProjectStates = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { projectId: string; states: string[] }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.setProjectStates(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileNode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { projectId: string; parentId?: string; kind: "folder" | "dashboard" | "view" | "report" | "list" | "table" | "board" | "bugs" | "tests"; name: string; entity?: string; stateFilter?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const created = await api.createNode(data, context.userId);
      return { ok: true as const, ...created, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const copyView = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; projectId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.copyNode(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const placeNode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; projectId: string; parentId?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.moveNode(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const renameNodeName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; name: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.renameNode(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const removeNode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.deleteNode(data.id, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveAvatar = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string; avatar: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.setAvatar(data.avatar, data.userId, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const removeUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.deleteUser(data.userId, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const archiveProject = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { projectId: string; archived: boolean }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.archiveProject(data.projectId, data.archived, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const openSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { spaceId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.switchSpace(data.spaceId, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const claimSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { spaceId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.makePlatformCompany(data.spaceId, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; name: string; seats: number; licensedUntil: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.saveSpaceSettings(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const archiveSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; archived: boolean }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.setSpaceArchived(data.id, data.archived, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const removeSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.deleteSpace(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const renameSpaceName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; name: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.renameSpace(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileSpace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { name: string; seats: number; licensedUntil: string; adminUserId: string; adminName: string; adminUsername: string; adminPassword: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.createSpace(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const setGrant = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { projectId: string; userId: string; on: boolean }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.setProjectGrant(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileAssignRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { name: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.createAssignRole(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const renameAssignRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; name: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.renameAssignRole(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const dropAssignRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.deleteAssignRole(data.id, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileTeam = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { name: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.createTeam(data.name, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveFlow = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { kind: string; states: { id: string; name: string; final: boolean }[] }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      return { ok: true as const, board: await api.saveWorkflow(data, context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const loadThread = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { withId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const thread = await api.listThread(data.withId, context.userId);
      return { ok: true as const, messages: thread.messages, unread: thread.unread };
    } catch (error) {
      return fail(error);
    }
  });

export const sendNote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { toId: string; body: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const thread = await api.sendMessage(data, context.userId);
      return { ok: true as const, messages: thread.messages, unread: thread.unread };
    } catch (error) {
      return fail(error);
    }
  });

export const setTeam = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { teamId: string; userId: string; on: boolean }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.setTeamMember(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveProjectAccess = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { projectId: string; grants: { userId: string; access: "read" | "write" }[]; visibility: "team" | "locked" | "hidden" }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.saveAccess(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveProjectOwner = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { projectId: string; ownerId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.saveOwner(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const renameProjectName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; name: string; icon?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.renameProject(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileTable = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { projectId: string; name: string; icon?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const id = await api.createTable(data, context.userId);
      return { ok: true as const, id, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const renameTableName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; name: string; icon?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.renameTable(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { tableId: string; name: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.createStatus(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const renameStatusName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; name: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.renameStatus(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileRow = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { tableId: string; title: string; detail?: string; statusId?: string; ownerId?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const itemId = await api.createRow(data, context.userId);
      return { ok: true as const, itemId, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const openTableRow = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { rowId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const itemId = await api.ensureRowTicket(data.rowId, context.userId);
      return { ok: true as const, itemId, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const assignTableRow = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { rowId: string; ownerId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.assignRow(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const moveTableRow = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { rowId: string; statusId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.moveRow(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const fileLink = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { from: string; to: string; relation: "parent" | "blocks" | "relates" | "covers" | "runs" | "duplicate" }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.addLink(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const dropLink = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.removeLink(data.id, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const markResult = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { runId: string; caseId: string; result: "untested" | "passed" | "failed" | "skipped" | "hold" | "blocked"; note: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const results = await api.setResult(data, context.userId);
      return { ok: true as const, results, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const saveStep = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { caseId: string; action: string; expected?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const steps = await api.addStep(data, context.userId);
      return { ok: true as const, steps };
    } catch (error) {
      return fail(error);
    }
  });

export const changeStep = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; action: string; expected?: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const steps = await api.updateStep(data, context.userId);
      return { ok: true as const, steps };
    } catch (error) {
      return fail(error);
    }
  });

export const dropStep = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const steps = await api.removeStep(data.id, context.userId);
      return { ok: true as const, steps };
    } catch (error) {
      return fail(error);
    }
  });

export const markStep = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { runId: string; stepId: string; result: "untested" | "passed" | "failed" | "skipped" | "hold" | "blocked" }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const results = await api.setStepResult(data, context.userId);
      return { ok: true as const, results, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const startRun = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { planId: string }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const item = await api.createRun(data, context.userId);
      return { ok: true as const, item, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const inviteMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { name: string; username: string; password: string; role: "superuser" | "admin" | "administrator" | "dev" | "qa" | "tester" | "pending" }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      const members = await api.createMember(data, context.userId);
      return { ok: true as const, members, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });

export const changeRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { userId: string; role: "superuser" | "admin" | "administrator" | "dev" | "qa" | "tester" | "pending" }) => data)
  .handler(async ({ data, context }) => {
    try {
      const api = await store();
      await api.setRole(data, context.userId);
      return { ok: true as const, board: await api.listBoard(context.userId) };
    } catch (error) {
      return fail(error);
    }
  });
