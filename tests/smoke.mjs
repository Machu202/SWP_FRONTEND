import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const assetDir = path.resolve("dist/assets");
const jsFile = fs.readdirSync(assetDir).find((name) => name.endsWith(".js"));
const cssFile = fs.readdirSync(assetDir).find((name) => name.endsWith(".css"));
if (!jsFile || !cssFile) throw new Error("Build assets are missing. Run npm run build first.");
const bundleJs = fs.readFileSync(path.join(assetDir, jsFile), "utf8");
const bundleCss = fs.readFileSync(path.join(assetDir, cssFile), "utf8");
fs.mkdirSync(path.resolve("test-results"), { recursive: true });

const svg = (label, fill = "e2e8f0") => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200"><rect width="100%" height="100%" fill="#${fill}"/><text x="400" y="600" text-anchor="middle" font-size="64" fill="#111827">${label}</text></svg>`).toString("base64")}`;
const imageCurrent = svg("CURRENT", "dbeafe");
const imageOld = svg("VERSION 1", "fef3c7");
const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const nextWeek = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const notificationReceivedAt = new Date(Date.now() - 5 * 60 * 1000).toISOString();
const smokeToken = `eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.${Buffer.from(JSON.stringify({ sub: "smoke-user", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;
const expiredSmokeToken = `eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.${Buffer.from(JSON.stringify({ sub: "expired-user", exp: Math.floor(Date.now() / 1000) - 60 })).toString("base64url")}.signature`;

const fixtures = {
  imageCurrent,
  imageOld,
  tomorrow,
  nextWeek,
  notificationReceivedAt,
  series: [
    { id: 1, title: "Ink Horizon", status: "REVIEWING", genre: "Action", summary: "A test manga series.", description: "Smoke-test production data.", mangakaName: "Mika", tantouId: null, tantouName: "Unassigned", coverImageUrl: imageCurrent },
    { id: 2, title: "Rejected Revision", status: "REJECTED", genre: "Drama", summary: "Needs another Board review cycle.", description: "Rejected smoke-test series.", mangakaName: "Mika", tantouId: 4, tantouName: "Taro Editor", coverImageUrl: imageOld },
    { id: 3, title: "Approved Launch", status: "APPROVED", genre: "Fantasy", summary: "Ready for publication.", description: "Approved publication smoke test.", mangakaName: "Mika", tantouId: 4, tantouName: "Taro Editor", coverImageUrl: imageCurrent }
  ],
  chapters: [{ id: 10, chapterNumber: 1, title: "Opening", publishStatus: "DRAFT", seriesId: 1, tantouId: null, tantouName: "Unassigned" }],
  pages: [{ id: 100, pageNumber: 1, imageUrl: imageCurrent, width: null, height: null, chapterId: 10 }],
  hitboxes: [{ id: 701, xCoord: 100, yCoord: 140, width: 220, height: 180, pageId: 100 }],
  versions: [{ id: 901, versionNumber: 1, imageUrl: imageOld, createdAt: tomorrow }],
  tasks: [{ id: 501, taskNumber: 1, status: "TODO", description: "Ink the background", assistantId: 2, assistantName: "Aya Assistant", seriesId: 1, seriesTitle: "Ink Horizon", chapterId: 10, chapterNumber: 1, chapterTitle: "Opening", pageId: 100, pageNumber: 1, hitboxId: 701, xCoord: 100, yCoord: 140, width: 220, height: 180, referenceImageUrl: imageCurrent, submittedImageUrl: imageOld, pageWidth: null, pageHeight: null }],
  reviewTasks: [{ id: 502, taskNumber: 1, status: "APPROVED", description: "Approved assistant page", assistantId: 2, assistantName: "Aya Assistant", seriesId: 1, seriesTitle: "Ink Horizon", chapterId: 10, chapterNumber: 1, chapterTitle: "Opening", pageId: 100, pageNumber: 1, hitboxId: 701, xCoord: 100, yCoord: 140, width: 220, height: 180, referenceImageUrl: imageCurrent, submittedImageUrl: imageOld, pageWidth: null, pageHeight: null }],
  users: [
    { id: 1, username: "mika", fullName: "Mika Mangaka", email: "mika@example.test", phoneNumber: "0901", roleName: "Mangaka", isActive: true },
    { id: 2, username: "aya", fullName: "Aya Assistant", email: "aya@example.test", phoneNumber: "0902", roleName: "Assistant", isActive: true },
    { id: 3, username: "admin", fullName: "System Admin", email: "admin@example.test", roleName: "Admin", isActive: true },
    { id: 4, username: "taro", fullName: "Taro Editor", email: "taro@example.test", roleName: "Tantou Editor", isActive: true },
    { id: 5, username: "nori", fullName: "Nori Editor", email: "nori@example.test", roleName: "Tantou Editor", isActive: true },
    { id: 9, username: "board", fullName: "Board Member", email: "board@example.test", roleName: "Editorial Board", isActive: true }
  ],
  feedbacks: [{ id: 1001, content: "Strengthen the panel border.", isResolved: false, pageId: 100, xCoord: 100, yCoord: 140, width: 220, height: 180 }],
  boardChatMessages: [{ id: 1401, seriesId: 1, senderId: 9, senderName: "Board Member", content: "The pacing in chapter one is ready for discussion.", createdAt: notificationReceivedAt }],
  directChatMessages: [{ id: 1501, senderId: 1, recipientId: 2, senderName: "Mika Mangaka", recipientName: "Aya Assistant", content: "Hello from Mika.", createdAt: notificationReceivedAt }],
  comments: [{ id: 1101, content: "Use a darker tone here.", userName: "Mika" }],
  resources: [{ id: 801, fileName: "studio-brush.png", resourceType: "BRUSH", fileUrl: imageCurrent }]
};

function profileFor(role) {
  const normalized = String(role || "Mangaka").toLowerCase();
  return fixtures.users.find((user) => user.roleName.toLowerCase() === normalized)
    || { id: 9, username: normalized.replaceAll(" ", "_"), fullName: role, email: `${normalized.replaceAll(" ", ".")}@example.test`, roleName: role, isActive: true };
}

async function bootstrapApp(browser, { role = "", legacyRole = "", token = smokeToken, hash = "/login", chapterStatus = "", assignedSeriesAvailable = true, workspaceSeriesId = "", loginFails = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.setContent('<div id="root"></div>');
  await page.evaluate(({ roleName, legacyRoleName, initialHash, fixtureData, profile, authToken, initialChapterStatus, hasAssignedSeries, initialWorkspaceSeriesId, rejectPasswordLogin }) => {
    function makeStorage() {
      const store = new Map();
      return {
        getItem(key) { return store.has(String(key)) ? store.get(String(key)) : null; },
        setItem(key, value) { store.set(String(key), String(value)); },
        removeItem(key) { store.delete(String(key)); },
        clear() { store.clear(); },
        key(index) { return [...store.keys()][index] ?? null; },
        get length() { return store.size; }
      };
    }
    Object.defineProperty(window, "localStorage", { configurable: true, value: makeStorage() });
    Object.defineProperty(window, "sessionStorage", { configurable: true, value: makeStorage() });

    if (legacyRoleName) {
      localStorage.setItem("accessToken", authToken);
      localStorage.setItem("token", authToken);
      localStorage.setItem("role", legacyRoleName);
      localStorage.setItem("username", "legacy-user");
      localStorage.setItem("userId", "99");
    }

    if (roleName) {
      sessionStorage.setItem("accessToken", authToken);
      sessionStorage.setItem("token", authToken);
      sessionStorage.setItem("role", roleName);
      sessionStorage.setItem("username", "smoke-user");
      sessionStorage.setItem("userId", "1");
      if (initialWorkspaceSeriesId) sessionStorage.setItem("activeSeriesId", String(initialWorkspaceSeriesId));
    }

    window.__DISABLE_NOTIFICATION_STREAM__ = true;
    window.__smokeCapture = {
      lockStates: [], uploads: 0, hitboxesCreated: 0, comments: 0, feedbackComments: 0, restores: 0,
      taskStatuses: [], taskStarts: 0, feedbackCreated: 0, feedbackResolved: 0, votes: [],
      adminDecisions: 0, parameterUpdates: 0, tantouAssignments: [], seriesProfileUpdates: 0,
      tantouChapterStatus: initialChapterStatus || fixtureData.chapters[0].publishStatus,
      boardSubmissions: 0, seriesStatusChanges: [], seriesDeletes: [], publicationSchedules: [], boardChatPosts: 0, directChatPosts: 0,
      directUnread: 1,
      otpRequests: [], googleLogins: []
    };

    window.google = {
      accounts: {
        id: {
          initialize(options) { window.__googleSignInOptions = options; },
          renderButton(target) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = "Sign in with Google";
            button.addEventListener("click", () => window.__googleSignInOptions?.callback?.({ credential: "smoke-google-id-token" }));
            target.replaceChildren(button);
          }
        }
      }
    };

    const f = fixtureData;
    const response = (data, status = 200) => new Response(status === 204 ? null : JSON.stringify(data), {
      status,
      headers: status === 204 ? {} : { "Content-Type": "application/json" }
    });

    window.fetch = async (input, options = {}) => {
      const raw = typeof input === "string" ? input : input.url;
      const url = new URL(raw, "http://localhost:8080");
      const path = url.pathname.replace(/^\/api\/v1/, "");
      const method = String(options.method || "GET").toUpperCase();
      const capture = window.__smokeCapture;

      if (path === "/users/profile" && method === "GET") return response(profile);
      if (path === "/users/profile" && method === "PUT") return response({ ...profile, fullName: "Updated Name" });
      if (path === "/users/all") return response(f.users);
      if (path === "/users" && method === "GET") {
        const requestedRole = url.searchParams.get("role");
        return response(requestedRole ? f.users.filter((user) => user.roleName === requestedRole) : f.users);
      }
      if (/^\/users\/\d+\/lock$/.test(path)) {
        capture.lockStates.push(url.searchParams.get("isActive"));
        const id = Number(path.split("/")[2]);
        return response({ ...f.users.find((item) => item.id === id), isActive: url.searchParams.get("isActive") === "true" });
      }
      if (/^\/users\/\d+\/role$/.test(path)) return response({ id: Number(path.split("/")[2]), roleName: url.searchParams.get("roleName") });

      if (path === "/auth/login") return rejectPasswordLogin
        ? response({ message: "Bad credentials" }, 401)
        : response({ token: authToken, id: 1, username: "smoke", role: roleName || "Mangaka" });
      if (path === "/auth/session") return response({ active: true, id: profile.id, username: profile.username });
      if (path === "/auth/logout") return response({ message: "Logged out" });
      if (path === "/auth/request-otp") {
        capture.otpRequests.push(JSON.parse(String(options.body || "{}")));
        return response({ message: "sent" });
      }
      if (path === "/auth/verify-otp") return response({ token: authToken, id: 1, username: "smoke", role: roleName || "Mangaka" });
      if (path === "/auth/register") return response({ id: 55 });
      if (path === "/auth/google") {
        capture.googleLogins.push(JSON.parse(String(options.body || "{}")));
        return response({ token: authToken, id: 1, username: "smoke", role: roleName || "Mangaka" });
      }

      if (path === "/manga-series/my-series") return response(f.series);
      if (path === "/manga-series/assigned-to-me") return response(hasAssignedSeries ? f.series.map((item) => ({ ...item, displayNumber: 1, tantouId: 4, tantouName: "Taro Editor" })) : []);
      if (path === "/manga-series" && method === "GET") return response(profile.roleName === "Tantou Editor"
        ? [
            ...f.series.map((item) => ({ ...item, displayNumber: 1, tantouId: 4, tantouName: "Taro Editor" })),
            { ...f.series[0], id: 99, displayNumber: 2, title: "Not assigned to this Tantou", tantouId: 88, tantouName: "Another Editor" }
          ]
        : f.series.map((item, index) => ({ ...item, displayNumber: index + 1 })));
      if (path === "/manga-series" && method === "POST") return response({ ...f.series[0], id: 2, status: "DRAFT" });
      if (path === "/manga-series/1" && method === "GET") {
        return response(profile.roleName === "Tantou Editor" ? { ...f.series[0], status: "DRAFT", tantouId: 4, tantouName: "Taro Editor" } : f.series[0]);
      }
      if (path === "/manga-series/1" && method === "PUT") {
        capture.seriesProfileUpdates += 1;
        return response({ ...f.series[0], ...JSON.parse(String(options.body || "{}")) });
      }
      if (path === "/manga-series/1/submit-to-board" && method === "PATCH") {
        capture.boardSubmissions += 1;
        return response({ ...f.series[0], status: "REVIEWING" });
      }
      if (path === "/manga-series/1/admin-decision") {
        capture.adminDecisions += 1;
        return response({ ...f.series[0], status: url.searchParams.get("isApproved") === "true" ? "APPROVED" : "REJECTED" });
      }
      if (/^\/manga-series\/\d+\/status$/.test(path)) {
        const id = Number(path.split("/")[2]);
        const status = url.searchParams.get("newStatus");
        const item = f.series.find((series) => Number(series.id) === id) || f.series[0];
        item.status = status;
        capture.seriesStatusChanges.push({ id, status });
        return response({ ...item, status });
      }
      if (/^\/manga-series\/\d+\/publication-schedule$/.test(path) && method === "POST") {
        const seriesId = Number(path.split("/")[2]);
        const publishAt = url.searchParams.get("publishAt");
        capture.publicationSchedules.push({ seriesId, publishAt });
        return response({ id: 43, seriesId, publishDate: publishAt, frequency: "SERIES_LAUNCH" }, 201);
      }
      if (path === "/manga-series/1/tantou") {
        capture.tantouAssignments.push(url.searchParams.get("tantouId"));
        return response({ ...f.series[0], tantouId: Number(url.searchParams.get("tantouId")), tantouName: "Taro Editor" });
      }
      if (/^\/manga-series\/\d+$/.test(path) && method === "DELETE") {
        capture.seriesDeletes.push(Number(path.split("/")[2]));
        return response(null, 204);
      }

      if (path === "/chapters/tantou-review") return response([
        { ...f.chapters[0], publishStatus: capture.tantouChapterStatus, seriesTitle: f.series[0].title, mangakaName: "Mika Mangaka", tantouId: 4, tantouName: "Taro Editor" }
      ]);
      if (path === "/chapters/series/1") {
        return response(profile.roleName === "Tantou Editor"
          ? [{ ...f.chapters[0], publishStatus: capture.tantouChapterStatus }]
          : f.chapters);
      }
      if (path === "/chapters/10") return response({ ...f.chapters[0], publishStatus: capture.tantouChapterStatus });
      if (path === "/chapters" && method === "POST") return response({ id: 11, chapterNumber: 2, title: "New Chapter" });
      if (path === "/chapters/10/status") {
        capture.tantouChapterStatus = url.searchParams.get("newStatus");
        return response({ ...f.chapters[0], publishStatus: capture.tantouChapterStatus });
      }
      if (path === "/chapters/10" && method === "DELETE") return response(null, 204);

      if (path === "/pages/chapter/10" && method === "GET") return response(f.pages);
      if (path === "/pages/chapter/10" && method === "POST") {
        capture.uploads += 1;
        return response({ id: 100 + capture.uploads, pageNumber: 1 + capture.uploads, imageUrl: f.imageCurrent });
      }
      if (path === "/pages/100/image") return response({ ...f.pages[0], imageUrl: f.imageCurrent });
      if (path === "/pages/100" && method === "DELETE") return response(null, 204);

      if (path === "/chapter-scripts/chapters/10" && method === "GET") return response({ id: 301, chapterId: 10, content: "## Opening\nA formatted script." });
      if (path === "/chapter-scripts/chapters/10" && method === "POST") return response({ id: 301, chapterId: 10, content: String(options.body || "") });
      if (path === "/chapter-scripts/series/1") return response([{ id: 301, chapterId: 10, content: "## Opening" }]);

      if (path === "/workspace/pages/100/canvas-init") return response({ imageUrl: f.imageCurrent, originalWidth: 800, originalHeight: 1200, hitboxes: f.hitboxes });
      if (path === "/workspace/pages/100/hitboxes" && method === "GET") return response(f.hitboxes);
      if (path === "/workspace/pages/100/hitboxes" && method === "POST") {
        capture.hitboxesCreated += 1;
        return response({ id: 702 + capture.hitboxesCreated, xCoord: Number(url.searchParams.get("x")), yCoord: Number(url.searchParams.get("y")), width: Number(url.searchParams.get("width")), height: Number(url.searchParams.get("height")) });
      }
      if (/^\/workspace\/hitboxes\/\d+$/.test(path) && method === "DELETE") return response(null, 204);
      if (/^\/workspace\/hitboxes\/\d+\/task$/.test(path)) return response({ id: 601, description: "Task" });

      if (path === "/page-versions/pages/100") return response(f.versions);
      if (path === "/page-versions/901/hitboxes") return response([{ id: 790, xCoord: 20, yCoord: 30, width: 160, height: 120, pageId: 100, pageVersionId: 901 }]);
      if (path === "/page-versions/901/restore") { capture.restores += 1; return response({ ...f.pages[0], imageUrl: f.imageOld }); }

      if (path === "/hitbox-comments/701" && method === "GET") return response(f.comments);
      if (path === "/hitbox-comments/701" && method === "POST") {
        capture.comments += 1;
        return response({ id: 1200 + capture.comments, content: url.searchParams.get("content"), userName: roleName });
      }

      if (path === "/tasks/my-tasks") return response(f.tasks);
      if (path === "/tasks/series/1") return response(f.reviewTasks);
      if (/^\/tasks\/\d+\/status$/.test(path)) {
        const status = url.searchParams.get("newStatus");
        capture.taskStatuses.push(status);
        return response({ ...f.tasks[0], status });
      }
      if (/^\/tasks\/\d+\/assign$/.test(path)) return response({ ...f.tasks[0], assistantId: Number(url.searchParams.get("assistantId")), assistantName: "Aya Assistant" });
      if (/^\/tasks\/\d+\/start$/.test(path)) { capture.taskStarts += 1; return response({ ...f.tasks[0], status: "DOING" }); }
      if (/^\/tasks\/\d+\/submit$/.test(path)) return response({ ...f.tasks[0], status: "REVIEWING", submittedImageUrl: url.searchParams.get("imageUrl") });

      if (path === "/resources" && method === "GET") return response(f.resources);
      if (path === "/resources/upload") return response({ id: 899, fileUrl: f.imageCurrent, resourceType: "TASK_SUBMISSION" });
      if (/^\/resources\/\d+$/.test(path) && method === "DELETE") return response(null, 204);

      if (path === "/tantou-feedbacks/pages/100" && method === "GET") return response(f.feedbacks);
      if (path === "/tantou-feedbacks/pages/100" && method === "POST") {
        capture.feedbackCreated += 1;
        return response({
          id: 1002,
          content: url.searchParams.get("content"),
          isResolved: false,
          xCoord: Number(url.searchParams.get("x")),
          yCoord: Number(url.searchParams.get("y")),
          width: Number(url.searchParams.get("width")),
          height: Number(url.searchParams.get("height"))
        });
      }
      if (/^\/tantou-feedbacks\/\d+\/comments$/.test(path) && method === "POST") {
        capture.feedbackComments += 1;
        return response({ id: 1300 + capture.feedbackComments, pageId: 100, xCoord: 100, yCoord: 140, width: 220, height: 180, content: `[Mangaka Comment] ${url.searchParams.get("content")}`, isResolved: false });
      }
      if (/^\/tantou-feedbacks\/\d+\/resolve$/.test(path)) { capture.feedbackResolved += 1; return response({ id: Number(path.split("/")[2]), content: "Resolved feedback", isResolved: true }); }

      if (path === "/votes/series/1/summary") return response({ totalVotes: 3, approvedVotes: 2, rejectedVotes: 1, pendingVotes: 0 });
      if (path === "/votes/series/1") { capture.votes.push(url.searchParams.get("isApproved")); return response({ id: 91, isApproved: url.searchParams.get("isApproved") === "true" }); }
      if (path === "/votes/my-history") return response([{ voteId: 91, seriesId: 1, seriesTitle: "Ink Horizon", coverImageUrl: f.imageCurrent, genre: "Action", summary: "A test manga series.", seriesStatus: "REVIEWING", isApproved: true, votedAt: f.notificationReceivedAt }]);
      if (path === "/votes/admin/history") return response([
        { voteId: 91, boardMemberId: 9, boardMemberName: "Board Member", seriesId: 1, seriesTitle: "Ink Horizon", coverImageUrl: f.imageCurrent, isApproved: true, votedAt: f.notificationReceivedAt }
      ]);

      if (path === "/board-chat/series/1/messages" && method === "GET") return response(f.boardChatMessages);
      if (path === "/board-chat/series/1/messages" && method === "POST") {
        capture.boardChatPosts += 1;
        const payload = JSON.parse(String(options.body || "{}"));
        const saved = { id: 1401 + capture.boardChatPosts, seriesId: 1, senderId: profile.id, senderName: profile.fullName, content: payload.content, createdAt: new Date().toISOString() };
        f.boardChatMessages.push(saved);
        return response(saved, 201);
      }

      if (path === "/direct-chat/contacts" && method === "GET") {
        if (profile.roleName === "Assistant") return response([{ ...f.users[0], seriesTitles: ["Ink Horizon"], unreadCount: capture.directUnread }]);
        if (profile.roleName === "Tantou Editor") return response([{ ...f.users[0], seriesTitles: ["Ink Horizon"], unreadCount: capture.directUnread }]);
        return response([
          { ...f.users[1], seriesTitles: ["Ink Horizon"], unreadCount: capture.directUnread },
          { ...f.users[3], seriesTitles: ["Ink Horizon"], unreadCount: 0 }
        ]);
      }
      if (/^\/direct-chat\/users\/\d+\/messages$/.test(path) && method === "GET") {
        capture.directUnread = 0;
        return response(f.directChatMessages);
      }
      if (/^\/direct-chat\/users\/\d+\/messages$/.test(path) && method === "POST") {
        capture.directChatPosts += 1;
        const recipientId = Number(path.split("/")[3]);
        const payload = JSON.parse(String(options.body || "{}"));
        const saved = { id: 1501 + capture.directChatPosts, senderId: profile.id, recipientId, senderName: profile.fullName, recipientName: "Studio member", content: payload.content, createdAt: new Date().toISOString() };
        f.directChatMessages.push(saved);
        return response(saved, 201);
      }

      if (/^\/schedules\/series\/\d+$/.test(path)) return response(path === "/schedules/series/1" ? [{ id: 41, publishDate: f.nextWeek, frequency: "Weekly" }] : []);
      if (path === "/schedules" && method === "POST") return response({ id: 42 });
      if (/^\/schedules\/\d+$/.test(path) && method === "DELETE") return response(null, 204);
      if (path === "/deadlines/series/1" && method === "GET") return response([{ id: 51, eventName: "Chapter delivery", deadlineDateStr: f.tomorrow }]);
      if (path === "/deadlines/series/1" && method === "POST") return response({ id: 52, eventName: url.searchParams.get("eventName"), deadlineDateStr: url.searchParams.get("deadlineDateStr") });
      if (/^\/deadlines\/\d+$/.test(path) && method === "DELETE") return response(null, 204);

      if (path === "/notifications/unread") return response([{ id: 61, message: "Task updated", createdAt: f.notificationReceivedAt }]);
      if (path === "/notifications/61/read") return response({ id: 61, read: true });
      if (path === "/telemetry/series/1") return response({ pageViews: 120, activeReaders: 18, completionRate: 74 });

      if (path === "/system-parameters" && method === "GET") return response([{ key: "MAX_UPLOAD_MB", value: "25" }, { key: "MAX_PAGES_PER_CHAPTER", value: "80" }]);
      if (path === "/system-parameters" && method === "POST") return response({ key: url.searchParams.get("key"), value: url.searchParams.get("value") });
      if (path === "/system-parameters/MAX_UPLOAD_MB" && method === "PUT") { capture.parameterUpdates += 1; return response({ key: "MAX_UPLOAD_MB", value: url.searchParams.get("value") }); }
      if (/^\/system-parameters\//.test(path) && method === "DELETE") return response(null, 204);

      return response({ message: `Unhandled mock ${method} ${path}` }, 404);
    };

    location.hash = initialHash;
  }, { roleName: role, legacyRoleName: legacyRole, initialHash: hash, fixtureData: fixtures, profile: profileFor(role || legacyRole || "Mangaka"), authToken: token, initialChapterStatus: chapterStatus, hasAssignedSeries: assignedSeriesAvailable, initialWorkspaceSeriesId: workspaceSeriesId, rejectPasswordLogin: loginFails });

  await page.addStyleTag({ content: bundleCss });
  await page.addScriptTag({ content: bundleJs, type: "module" });
  return { context, page, pageErrors };
}

async function navigate(page, hash) {
  await page.evaluate((target) => { location.hash = target; }, hash);
}

async function waitText(page, text, timeout = 10000) {
  await page.getByText(text, { exact: false }).first().waitFor({ state: "visible", timeout });
}

async function capture(page) {
  return page.evaluate(() => structuredClone(window.__smokeCapture));
}

function installedChromiumPath() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe"),
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe"),
    process.env["PROGRAMFILES(X86)"] && path.join(process.env["PROGRAMFILES(X86)"], "Microsoft", "Edge", "Application", "msedge.exe")
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate)) || "";
}

async function run() {
  const executablePath = installedChromiumPath();
  if (!executablePath) {
    console.log(JSON.stringify({
      skipped: true,
      reason: "Browser smoke test skipped because Chrome, Edge, or Chromium is not installed."
    }, null, 2));
    return;
  }
  const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const passed = [];
  try {
    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { hash: "/login" });
      await waitText(page, "Publishing Management System");
      assert.equal(await page.locator("#login-password").getAttribute("type"), "password");
      await page.getByRole("button", { name: "Show password" }).click();
      assert.equal(await page.locator("#login-password").getAttribute("type"), "text");
      await page.getByRole("button", { name: "via OTP" }).click();
      const otpForm = page.locator("#form-otp-section");
      await otpForm.locator('input[type="email"]').waitFor();
      assert.equal(await otpForm.locator('input[type="password"]').count(), 0, "OTP mode must not ask for a password");
      await otpForm.locator('input[type="email"]').fill("mika@example.test");
      await otpForm.getByRole("button", { name: "Send OTP", exact: true }).click();
      await waitText(page, "OTP sent. Check your email and enter the code.");
      assert.deepEqual((await capture(page)).otpRequests, [{ email: "mika@example.test" }]);
      await page.getByRole("button", { name: "PASSWORD", exact: true }).click();
      await page.getByRole("button", { name: /create new account/i }).click();
      const registerPassword = page.locator('#form-register-section input[autocomplete="new-password"]');
      assert.equal(await registerPassword.getAttribute("type"), "password");
      await page.locator('#form-register-section').getByRole("button", { name: "Show password" }).click();
      assert.equal(await registerPassword.getAttribute("type"), "text");
      assert.deepEqual(pageErrors, []);
      passed.push("FE-02 password/OTP login and login/register password visibility");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { hash: "/login" });
      await waitText(page, "Sign in with Google");
      await page.getByRole("button", { name: "Sign in with Google", exact: true }).click();
      await waitText(page, "Mangaka Dashboard");
      assert.deepEqual((await capture(page)).googleLogins, [{ token: "smoke-google-id-token" }]);
      assert.deepEqual(pageErrors, []);
      passed.push("Google Sign-In sends the GIS ID credential to the backend and creates a session");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { hash: "/login", loginFails: true });
      await waitText(page, "Manga Creation Workflow");
      await page.locator("#login-username").fill("wrong-user");
      await page.locator("#login-password").fill("wrong-password");
      await page.getByRole("button", { name: "Login", exact: true }).click();
      await waitText(page, "Username or password is incorrect, please try again!");
      assert.equal(await page.getByText("Your session has ended. Please log in again.", { exact: true }).count(), 0);
      assert.match(await page.evaluate(() => location.hash), /^#\/login/);
      assert.deepEqual(pageErrors, []);
      passed.push("Incorrect password login shows a credential error without a false session-expired warning");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { legacyRole: "Mangaka", hash: "/dashboard" });
      await waitText(page, "Publishing Management System");
      const storageState = await page.evaluate(() => ({
        legacyToken: localStorage.getItem("accessToken"),
        tabToken: sessionStorage.getItem("accessToken")
      }));
      assert.deepEqual(storageState, { legacyToken: null, tabToken: null });
      assert.deepEqual(pageErrors, []);
      passed.push("Authentication ignores and removes legacy persistent localStorage sessions");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Mangaka", token: expiredSmokeToken, hash: "/dashboard" });
      await waitText(page, "Publishing Management System");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("accessToken")), null);
      assert.deepEqual(pageErrors, []);
      passed.push("Expired tab JWT is cleared and redirected to Login");
      await context.close();
    }

    {
      const dashboardTitles = [
        ["Mangaka", "Mangaka Dashboard"],
        ["Assistant", "Assistant Dashboard"],
        ["Tantou Editor", "Tantou Editor Dashboard"],
        ["Editorial Board", "Editorial Board Dashboard"],
        ["Admin", "Admin Dashboard"]
      ];
      for (const [role, title] of dashboardTitles) {
        const { context, page, pageErrors } = await bootstrapApp(browser, { role, hash: "/dashboard" });
        await waitText(page, title);
        assert.deepEqual(pageErrors, []);
        await context.close();
      }
      passed.push("Every role dashboard uses the role-specific page title");
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Admin", hash: "/dashboard" });
      await waitText(page, "Admin Dashboard");
      await waitText(page, "System and Publishing Control");
      await waitText(page, "Pending final");
      assert.equal(await page.getByText("Control", { exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Assets", exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Workflow", exact: true }).count(), 0);
      await navigate(page, "/admin/users");
      await waitText(page, "All users");
      await page.getByLabel("Search users").fill("Aya");
      assert.equal(await page.locator("tbody tr").count(), 1);
      await page.getByRole("button", { name: "Lock", exact: true }).click();
      await waitText(page, "User updated");
      assert.equal((await capture(page)).lockStates.at(-1), "false", "Lock must send isActive=false");

      await navigate(page, "/admin/system");
      await waitText(page, "Parameters");
      await page.getByRole("button", { name: "Edit", exact: true }).first().click();
      await page.getByPlaceholder("Value / limit").fill("30");
      await page.getByRole("button", { name: "Update", exact: true }).click();
      await waitText(page, "Updated MAX_UPLOAD_MB");
      assert.equal((await capture(page)).parameterUpdates, 1);

      await navigate(page, "/admin/board-vote-history");
      await waitText(page, "Editorial Board Vote History");
      await waitText(page, "Board Member");
      await waitText(page, "APPROVE");
      await waitText(page, "Ink Horizon");
      assert.equal(await page.locator('[data-testid="admin-board-member-9"]').count(), 1, "Admin must see each Editorial Board member's recorded votes");

      await navigate(page, "/admin-review");
      await waitText(page, "Final series decisions");
      await page.getByRole("button", { name: "Open Series", exact: true }).click();
      await waitText(page, "Complete series review");
      await waitText(page, "Summary: A test manga series.");
      await waitText(page, "Chapter 1: Opening");
      await waitText(page, "Page 1");
      await page.getByRole("button", { name: "Read Chapter" }).click();
      assert.equal(await page.getByRole("dialog", { name: "Read Chapter 1" }).count(), 1, "Admin Final Approval must share the chapter reader");
      assert.equal(await page.locator(".chapter-reader-stage").evaluate((stage) => {
        const image = stage.querySelector("img");
        const stageBox = stage.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();
        return imageBox.width <= stageBox.width + 1 && imageBox.height <= stageBox.height + 1;
      }), true, "Admin chapter page must fit fully inside the reader");
      await page.getByRole("button", { name: "Close chapter reader" }).click();
      await waitText(page, "Admin · read only");
      await waitText(page, "The pacing in chapter one is ready for discussion.");
      assert.equal(await page.locator('[data-testid="board-chat-input-1"]').count(), 0, "Admin must not have a voting chat composer");
      assert.equal(await page.locator('[data-testid="board-series-details-1"]').count(), 1);
      const adminTantouSelect = page.locator('[data-testid="admin-tantou-select"]');
      assert.equal(await adminTantouSelect.locator('option[value="4"]').isDisabled(), true, "A Tantou assigned to another series must be unavailable");
      await adminTantouSelect.selectOption("5");
      await page.getByRole("button", { name: "Admin approve" }).click();
      await waitText(page, "Approve Ink Horizon?");
      const selectedTantouName = page.locator('[data-testid="admin-selected-tantou-name"]');
      await selectedTantouName.waitFor({ state: "visible" });
      assert.equal(await selectedTantouName.textContent(), "Nori Editor");
      await page.getByRole("button", { name: "Confirm final decision" }).click();
      await waitText(page, "Tantou Editor: Nori Editor");
      assert.equal((await capture(page)).adminDecisions, 1);
      assert.deepEqual(pageErrors, []);
      passed.push("FE-04 user filters + lock fix, FE-08 parameter CRUD, FE-18 final approval modal");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Mangaka", hash: "/dashboard" });
      await waitText(page, "Mangaka Dashboard");
      await waitText(page, "Workflow KPI charts");
      const unreadBadge = page.locator('[data-testid="direct-messenger-unread-count"]');
      await unreadBadge.waitFor({ state: "visible" });
      assert.equal(await unreadBadge.textContent(), "1", "Messenger launcher must show the number of unread messages");
      await page.getByTitle("Notifications").click();
      await waitText(page, "Task updated");
      const notificationTime = page.locator('[data-testid="notification-time"]').first();
      await notificationTime.waitFor({ state: "visible" });
      assert.equal(await notificationTime.evaluate((element) => element.tagName), "SMALL");
      assert.match((await notificationTime.textContent()) || "", /^5m ago$/);
      assert.equal(await notificationTime.getAttribute("title"), fixtures.notificationReceivedAt);
      assert.equal(await page.getByText("polling", { exact: true }).count(), 0, "Technical connection state must not be shown");
      await page.getByTitle("Notifications").click();
      await page.getByRole("button", { name: "Series", exact: true }).last().click();
      assert.equal(await page.locator('.kpi-chart[aria-label="series bar chart"]').count(), 1);
      assert.equal(await page.locator('[data-testid="publish-series-1"]').isDisabled(), true, "REVIEWING series must not be publishable");
      assert.equal(await page.locator('[data-testid="publish-series-2"]').isDisabled(), true, "REJECTED series must not be publishable");
      const approvedPublishButton = page.locator('[data-testid="publish-series-3"]');
      assert.equal(await approvedPublishButton.isEnabled(), true, "Only an APPROVED series may activate Publish");
      await approvedPublishButton.click();
      await waitText(page, "Publish Approved Launch");
      await page.getByRole("radio", { name: /Schedule launch/ }).click();
      await page.locator('[data-testid="publish-series-date"]').fill(fixtures.nextWeek.slice(0, 16));
      await page.locator('[data-testid="confirm-publish-series-3"]').click();
      await waitText(page, "is scheduled to launch on");
      await page.locator('[data-testid="series-launch-countdown-3"]').waitFor({ state: "visible" });
      assert.equal((await capture(page)).publicationSchedules.length, 1);
      await page.locator('[data-testid="publish-series-3"]').click();
      await page.getByRole("radio", { name: /Publish Chapter 1 now/ }).click();
      await page.locator('[data-testid="confirm-publish-series-3"]').click();
      await waitText(page, "are now published");
      assert.deepEqual((await capture(page)).seriesStatusChanges.at(-1), { id: 3, status: "ONGOING" });
      assert.equal(await page.locator('[data-testid="publish-series-3"]').isDisabled(), true);
      const deleteButton = page.locator('[data-testid="delete-rejected-series-2"]');
      await deleteButton.waitFor({ state: "visible" });
      await deleteButton.click();
      await waitText(page, "Delete Rejected Revision permanently?");
      await page.locator('[data-testid="confirm-delete-rejected-series-2"]').click();
      await waitText(page, "Deleted Rejected Revision");
      assert.deepEqual((await capture(page)).seriesDeletes, [2]);
      assert.equal(await page.locator('[data-testid="delete-rejected-series-2"]').count(), 0, "Deleted series must disappear from the dashboard");

      await navigate(page, "/series");
      await waitText(page, "Create new series");
      await page.locator('[data-testid="edit-manga-profile-1"]').click();
      await page.locator('[data-testid="edit-series-title-input"]').fill("Ink Horizon Revised");
      await page.locator('[data-testid="edit-series-genre-input"]').selectOption("Fantasy");
      await page.locator('[data-testid="edit-series-summary-input"]').fill("Updated series summary");
      await page.locator('[data-testid="edit-series-description-input"]').fill("Updated series description");
      await page.locator('[data-testid="edit-series-cover-input"]').setInputFiles({ name: "new-cover.png", mimeType: "image/png", buffer: Buffer.from("new-cover") });
      await page.locator('[data-testid="save-manga-profile"]').click();
      await waitText(page, "Updated Ink Horizon Revised");
      assert.equal((await capture(page)).seriesProfileUpdates, 1);
      await page.getByLabel("Title").fill("Smoke Series");
      await page.getByLabel("Genre").selectOption("Action");
      await page.getByRole("button", { name: "Continue" }).click();
      await page.getByLabel("Summary").fill("A short summary");
      await page.getByLabel("Description").fill("A longer project description");
      await page.getByRole("button", { name: "Continue" }).click();
      await page.locator(".wizard-summary-card").waitFor({ state: "visible" });

      await navigate(page, "/series/1");
      await waitText(page, "Upload Pages");
      assert.match(await page.evaluate(() => location.hash), /^#\/chapters-pages\?seriesId=1/, "Mangaka series cards must open the real Chapters & Pages route");

      await navigate(page, "/chapters-pages?seriesId=1");
      await waitText(page, "Upload Pages");
      await page.locator('input[type="file"][multiple]').first().setInputFiles([
        { name: "page-2.png", mimeType: "image/png", buffer: Buffer.from("fake-image-1") },
        { name: "page-3.png", mimeType: "image/png", buffer: Buffer.from("fake-image-2") }
      ]);
      await waitText(page, "Uploaded 2 of 2 page(s)");
      await waitText(page, "2/2");
      assert.equal((await capture(page)).uploads, 2);

      await navigate(page, "/manuscripts?seriesId=1");
      await waitText(page, "Chapter 1 Script");
      assert.equal(await page.locator(".script-toolbar").count(), 1);
      assert.equal(await page.locator(".manuscript-image-pane img").count(), 1);
      assert.equal(await page.locator(".manuscript-tree").count(), 1);
      assert.ok(await page.locator(".tree-page-item").count() >= 1);
      assert.equal(await page.locator(".manuscript-page-preview-grid").count(), 0, "Redundant page thumbnail strip must be removed below script actions");

      await navigate(page, "/workspace/100?seriesId=1&chapterId=10");
      await waitText(page, "Page Versions");
      assert.match(await page.evaluate(() => location.hash), /^#\/canvas-workspace\?/, "Mangaka legacy canvas URLs must redirect to the real Canvas Workspace");

      await navigate(page, "/canvas-workspace?seriesId=1&chapterId=10&pageId=100");
      await waitText(page, "Page Versions");
      const sendCanvasChapter = page.locator('[data-testid="canvas-send-chapter-to-tantou"]');
      await sendCanvasChapter.waitFor({ state: "visible" });
      await sendCanvasChapter.click();
      await waitText(page, "was sent to");
      assert.equal((await capture(page)).tantouChapterStatus, "REVIEWING");
      assert.equal(await sendCanvasChapter.textContent(), "Chapter Sent");
      assert.equal(await page.locator(".chapter-workspace-sidebar").count(), 1);
      assert.ok(await page.locator(".chapter-sidebar-pages button").count() >= 1);
      const chapterWorkspaceStyle = await page.locator(".chapter-sidebar-button").first().evaluate((element) => {
        const style = getComputedStyle(element);
        return { borderRadius: style.borderRadius, backgroundImage: style.backgroundImage, minHeight: style.minHeight };
      });
      assert.equal(chapterWorkspaceStyle.borderRadius, "10px");
      assert.match(chapterWorkspaceStyle.backgroundImage, /linear-gradient/);
      const pageWorkspaceStyle = await page.locator(".chapter-sidebar-pages button").first().evaluate((element) => {
        const style = getComputedStyle(element);
        return { borderRadius: style.borderRadius, minHeight: style.minHeight };
      });
      assert.equal(pageWorkspaceStyle.borderRadius, "8px");
      const canvasStage = page.locator(".hitbox-image-wrap");
      const stageBox = await canvasStage.boundingBox();
      assert.ok(stageBox, "Canvas image must have a measurable drawing area");
      await page.mouse.move(stageBox.x + stageBox.width * 0.58, stageBox.y + stageBox.height * 0.58);
      await page.mouse.down();
      await page.mouse.move(stageBox.x + stageBox.width * 0.76, stageBox.y + stageBox.height * 0.74, { steps: 6 });
      await page.mouse.up();
      await waitText(page, "Hitbox created");
      assert.ok((await capture(page)).hitboxesCreated >= 1);
      await page.getByText("Version 1", { exact: false }).click();
      assert.equal(await page.locator('.version-comparison input[type="range"]').count(), 1);
      const viewedVersionBoxes = page.locator('.canvas-hitbox-stage .saved-hitbox');
      await viewedVersionBoxes.first().waitFor({ state: "visible" });
      assert.equal(await viewedVersionBoxes.count(), 1, "Viewing a historical version must hide current-page hitboxes");
      assert.match(await viewedVersionBoxes.first().getAttribute("title"), /X 20, Y 30/, "Historical version must show only its archived hitbox");
      await page.screenshot({ path: path.resolve("test-results/page-version-hitbox-scope.png"), fullPage: true });
      await page.getByRole("button", { name: "Restore", exact: true }).click();
      await waitText(page, "Restored page to version");
      assert.equal((await capture(page)).restores, 1);

      const savedHitbox = page.locator(".saved-hitbox").first();
      await savedHitbox.waitFor();
      await savedHitbox.click({ button: "right" });
      await waitText(page, "Hitbox comments");
      await page.getByPlaceholder("Add a comment...").fill("Smoke context comment");
      await page.getByRole("button", { name: "Add comment", exact: true }).click();
      await waitText(page, "Comment added");
      assert.equal((await capture(page)).comments, 1);
      await page.locator(".hitbox-context-menu .btn-icon-only").click();
      await savedHitbox.click();
      await page.getByRole("button", { name: "Open Task Assignment Modal" }).click();
      await waitText(page, "Create task from selected hitbox");

      await navigate(page, "/tasks?tab=kanban");
      await waitText(page, "Kanban Board");
      assert.equal(await page.locator('[data-testid="kanban-task-card"]').count(), fixtures.tasks.length, "Kanban must render every API task exactly once");
      const taskCard = page.locator('.task-card[draggable="true"]').first();
      assert.equal(await taskCard.getByRole("button", { name: "Doing", exact: true }).count(), 1);
      assert.equal(await taskCard.getByRole("button", { name: "Approved", exact: true }).count(), 0);
      const doingColumn = page.locator('.kanban-column[data-status="DOING"]');
      await taskCard.dragTo(doingColumn);
      await waitText(page, "moved to DOING");
      assert.ok((await capture(page)).taskStatuses.includes("DOING"));
      const movedCard = page.locator('.kanban-column[data-status="DOING"] [data-testid="kanban-task-card"]').first();
      assert.equal(await movedCard.getByRole("button", { name: "Reviewing", exact: true }).count(), 1);
      assert.equal(await movedCard.getByRole("button", { name: "Todo", exact: true }).count(), 0);
      assert.equal(await movedCard.getByRole("button", { name: "Approved", exact: true }).count(), 0);

      await navigate(page, "/tasks?tab=assignments");
      await waitText(page, "Task Detail");
      assert.equal(await page.locator('[data-testid="task-chapter-meta"]').textContent(), "Chapter 1: Opening", "Task Detail must not show Chapter: Chapter ...");

      await navigate(page, "/assistant-review");
      await waitText(page, "Tantou feedback #1001");
      const feedbackBox = page.locator('[data-testid="feedback-hitbox-1001"]');
      await feedbackBox.waitFor({ state: "visible" });
      assert.equal(await feedbackBox.getByText("Task Area", { exact: true }).count(), 1, "Tantou feedback must display the Task Area label");
      const feedbackGeometry = await feedbackBox.evaluate((element) => {
        const image = element.parentElement?.querySelector("img");
        const box = element.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();
        return {
          left: (box.left - imageBox.left) / imageBox.width * 100,
          top: (box.top - imageBox.top) / imageBox.height * 100,
          width: box.width / imageBox.width * 100,
          height: box.height / imageBox.height * 100
        };
      });
      assert.ok(Math.abs(feedbackGeometry.left - 12.5) < 0.1);
      assert.ok(Math.abs(feedbackGeometry.top - (140 / 1200 * 100)) < 0.1);
      assert.ok(Math.abs(feedbackGeometry.width - (220 / 800 * 100)) < 0.1);
      assert.ok(Math.abs(feedbackGeometry.height - 15) < 0.1);
      await page.getByPlaceholder("Write your response or implementation note for the Tantou feedback.").fill("Mangaka response");
      await page.getByRole("button", { name: "Add comment", exact: true }).click();
      await waitText(page, "Comment added to Tantou feedback #1001");
      assert.equal((await capture(page)).feedbackComments, 1, "Mangaka feedback comment must use the dedicated authorized endpoint");

      await page.getByRole("button", { name: /Assistant Submissions/ }).click();
      await waitText(page, "Send approved chapters to Tantou");
      assert.equal(await page.locator('[data-testid="assistant-work-approved-502"]').count(), 1);
      assert.equal(await page.getByText("Task #1", { exact: true }).count(), 1, "Mangaka Review must show the per-series task number rather than task ID 502");
      assert.equal(await page.getByText("Task #502", { exact: true }).count(), 0);
      assert.equal(await page.locator('[data-testid="approve-assistant-work"]').count(), 0, "Approved tasks must not keep an approval button");
      assert.equal(await page.locator('[data-testid="inline-chapter-handoff-10"]').count(), 1, "Approved task card must show its chapter handoff action");
      const reviewRow = page.locator('[data-testid="assistant-review-task-502"]');
      const reviewHitbox = reviewRow.locator(".task-hitbox-overlay");
      await reviewHitbox.waitFor({ state: "visible" });
      const reviewHitboxGeometry = await reviewHitbox.evaluate((element) => {
        const image = element.parentElement?.querySelector("img");
        const box = element.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();
        return {
          left: (box.left - imageBox.left) / imageBox.width * 100,
          top: (box.top - imageBox.top) / imageBox.height * 100,
          width: box.width / imageBox.width * 100,
          height: box.height / imageBox.height * 100
        };
      });
      assert.ok(Math.abs(reviewHitboxGeometry.left - 12.5) < 0.75, "Review hitbox X must match Mangaka Canvas coordinates");
      assert.ok(Math.abs(reviewHitboxGeometry.top - (140 / 1200 * 100)) < 0.75, "Review hitbox Y must match Mangaka Canvas coordinates");
      assert.ok(Math.abs(reviewHitboxGeometry.width - (220 / 800 * 100)) < 0.75, "Review hitbox width must match Mangaka Canvas coordinates");
      assert.ok(Math.abs(reviewHitboxGeometry.height - 15) < 0.75, "Review hitbox height must match Mangaka Canvas coordinates");
      assert.equal(await reviewRow.locator('img[alt="Reference"]').getAttribute("src"), fixtures.imageCurrent, "Mangaka Review reference must remain the original page image");
      assert.equal(await reviewRow.locator('img[alt="Submitted work"]').getAttribute("src"), fixtures.imageOld, "Mangaka Review submitted work must remain separate");
      await reviewRow.getByRole("button", { name: "Compare 2 Images" }).click();
      assert.equal(await page.getByRole("dialog", { name: "Compare 2 Images" }).count(), 1, "Mangaka must be able to compare reference and submitted images");
      assert.equal(await page.locator('.image-comparison-modal img[alt="Reference for comparison"]').getAttribute("src"), fixtures.imageCurrent);
      assert.equal(await page.locator('.image-comparison-modal img[alt="Submitted work for comparison"]').getAttribute("src"), fixtures.imageOld);
      await page.getByRole("button", { name: "Close image comparison" }).click();
      await page.screenshot({ path: path.resolve("test-results/issue16-approved-task-handoff.png"), fullPage: true });
      assert.equal(await page.locator('[data-testid="series-tantou-select-1"]').count(), 1, "A series must show exactly one visible Tantou selector");
      await page.locator('[data-testid="inline-chapter-tantou-select-1"]').selectOption("4");
      await page.locator('[data-testid="inline-assign-and-send-chapter-10"]').click();
      await waitText(page, "sent to Taro Editor for review");
      assert.deepEqual((await capture(page)).tantouAssignments, ["4"]);
      assert.equal(await page.locator('[data-testid="chapter-sent-10"]').count(), 1);

      await navigate(page, "/schedule");
      await waitText(page, "Upcoming deadline monitoring");
      assert.equal(await page.locator(".month-cell").count(), 42);
      assert.ok(await page.locator(".deadline-warning").count() >= 1);
      assert.deepEqual(pageErrors, []);
      passed.push("FE-10 notifications, FE-12 wizard, FE-14 explorer tree, FE-20 calendar, FE-22 KPI charts, FE-24 deadline warnings, FE-28/29 script split view, FE-32 batch upload, FE-36 pointer hitbox drawing, FE-38 task modal, FE-40 drag/drop, FE-42 context comments, FE-44 version slider/restore, FE-48 chapter sidebar");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Assistant", hash: "/dashboard" });
      await waitText(page, "Assistant Dashboard");
      await waitText(page, "Upcoming Deadlines");
      await waitText(page, "Chapter delivery");
      assert.equal(await page.getByText("NOW", { exact: true }).count(), 0);
      assert.equal(await page.getByText("REV", { exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Assets", exact: true }).count(), 0);
      await page.getByRole("button", { name: "Open direct messenger" }).click();
      await waitText(page, "Hello from Mika.");
      await waitText(page, "(Ink Horizon)");
      await page.getByPlaceholder("Message Mika Mangaka…").fill("Assistant reply from Messenger");
      await page.getByRole("button", { name: "Send direct message" }).click();
      await waitText(page, "Assistant reply from Messenger");
      assert.equal((await capture(page)).directChatPosts, 1, "Assistant direct Messenger reply must be saved through the backend API");
      await page.getByRole("button", { name: "Minimize direct messenger" }).first().click();
      await page.locator(".ast-task-item").first().click();
      assert.match(await page.evaluate(() => location.hash), /^#\/tasks\?tab=assignments/, "Active Assignment cards must open Assignments");
      await waitText(page, "Task Detail");
      await waitText(page, "Task #1");
      assert.equal(await page.locator('[data-testid^="task-status-"]').count(), 0, "Assistant Assignments must not show task status controls");
      assert.equal(await page.getByText("Submitted image", { exact: true }).count(), 0, "Assistant must not see the submitted-image panel");
      assert.equal(await page.locator('.assignment-reference-panel img').first().getAttribute("src"), fixtures.imageCurrent, "Reference image must remain the original page image");
      await page.locator(".task-hitbox-overlay").waitFor({ state: "visible" });
      assert.equal(await page.locator(".task-hitbox-overlay").count(), 1, "Task Area overlay must render for the initially selected task");
      const taskAreaBox = await page.locator(".task-hitbox-label").first().boundingBox();
      assert.ok(taskAreaBox && taskAreaBox.width <= 60 && taskAreaBox.height <= 18, "Task Area label must fit the text instead of using an oversized oval");
      const taskAreaStyle = await page.locator(".task-hitbox-label").first().evaluate((element) => ({
        borderRadius: getComputedStyle(element).borderRadius,
        fontSize: getComputedStyle(element).fontSize
      }));
      assert.equal(taskAreaStyle.borderRadius, "4px");
      assert.equal(taskAreaStyle.fontSize, "8px");
      assert.equal(await page.getByText("Your submitted image", { exact: true }).count(), 1, "Assistant must see their submitted result in Task Detail");
      const detailImages = await page.locator(".assignment-reference-panel img").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src")));
      assert.ok(detailImages.includes(fixtures.imageCurrent), "Reference image must remain the original page");
      assert.ok(detailImages.includes(fixtures.imageOld), "Submitted image must remain separate from the reference");
      assert.equal(await page.getByRole("button", { name: "Compare 2 Images" }).count(), 1, "Assistant compare control must appear after a submission exists");
      const downloadButtonBox = await page.getByRole("button", { name: "Download reference image" }).boundingBox();
      const compareButtonBox = await page.getByRole("button", { name: "Compare 2 Images" }).boundingBox();
      assert.ok(downloadButtonBox && compareButtonBox && Math.abs(downloadButtonBox.width - compareButtonBox.width) < 1 && Math.abs(downloadButtonBox.height - compareButtonBox.height) < 1,
        "Assistant Compare 2 Images button must match Download Reference Image dimensions");
      await page.getByRole("button", { name: "Compare 2 Images" }).click();
      assert.equal(await page.getByRole("dialog", { name: "Compare 2 Images" }).count(), 1);
      const comparisonFits = await page.locator(".comparison-image-stage").evaluateAll((stages) => stages.every((stage) => {
        const image = stage.querySelector("img");
        if (!image) return false;
        const stageBox = stage.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();
        return imageBox.width <= stageBox.width + 1 && imageBox.height <= stageBox.height + 1;
      }));
      assert.equal(comparisonFits, true, "Both comparison images must fit fully inside their stages");
      await page.getByRole("button", { name: "Close image comparison" }).click();
      await page.getByRole("button", { name: "Download reference image" }).click();
      await waitText(page, "started and moved to Doing");
      assert.equal((await capture(page)).taskStarts, 1);
      await page.locator('[data-testid="assistant-work-file"]').setInputFiles({ name: "finished.png", mimeType: "image/png", buffer: Buffer.from("finished-image") });
      assert.equal(await page.locator('[data-testid="assistant-finished-preview"] img').count(), 1, "Chosen finished work must render an image preview");
      await navigate(page, "/tasks?tab=kanban");
      await waitText(page, "Kanban Board");
      assert.equal(await page.locator('[data-testid="kanban-task-card"][draggable="true"]').count(), 0, "Assistant Kanban must be view-only");
      assert.ok(await page.getByText("View only", { exact: true }).count() >= 1);
      await navigate(page, "/resources");
      await waitText(page, "Resources");
      assert.equal(await page.getByRole("button", { name: "Download" }).count(), 1);
      assert.equal(await page.getByText("Upload files", { exact: true }).count(), 0);
      await navigate(page, "/profile");
      await waitText(page, "Edit profile");
      assert.equal(await page.getByLabel("Phone number").count(), 1);
      assert.deepEqual(pageErrors, []);
      passed.push("FE-06 profile editing and FE-46 assistant resource download gallery");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Tantou Editor", hash: "/series" });
      await waitText(page, "Assigned Series");
      assert.equal(await page.getByText("Ink Horizon", { exact: true }).count(), 1);
      assert.equal(await page.getByText("Not assigned to this Tantou", { exact: true }).count(), 0, "Tantou must not see other editors' series");
      assert.equal(await page.locator(".sidebar .ws-logo").count(), 0);
      assert.equal(await page.locator(".sidebar .ws-role").count(), 0);
      assert.equal(await page.locator(".sidebar").getByText("Tantou Editor Workspace", { exact: true }).count(), 1);
      assert.equal(await page.locator('.topbar input[placeholder="Search..."]').count(), 0);
      const sidebarWidth = await page.locator(".sidebar").evaluate((element) => Math.round(element.getBoundingClientRect().width));
      assert.ok(sidebarWidth >= 260, `Expected Tantou sidebar >= 260px, received ${sidebarWidth}px`);
      assert.deepEqual(pageErrors, []);
      passed.push("Tantou Assigned Series is scoped, branding is clean, sidebar is wide, and top search is removed");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, {
        role: "Tantou Editor",
        hash: "/canvas-workspace",
        assignedSeriesAvailable: false
      });
      await waitText(page, "No assigned series");
      assert.equal(await page.getByText("Ink Horizon", { exact: true }).count(), 0, "An unassigned Tantou must not receive another series in Review Canvas");
      assert.equal(await page.locator('[data-testid="canvas-series-select"]').isVisible(), false, "Review Canvas controls must stay hidden without an assignment");
      assert.equal(await page.locator(".canvas-static-split").isVisible(), false, "Review Canvas content must stay empty without an assignment");
      assert.deepEqual(pageErrors, []);
      passed.push("A newly created unassigned Tantou sees an empty Review Canvas");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Mangaka", hash: "/chapters-pages" });
      await page.locator('[data-testid="chapter-series-select"]').waitFor();
      await page.locator('[data-testid="chapter-series-select"]').selectOption("2");
      assert.equal(await page.locator('[data-testid="chapter-series-select"]').inputValue(), "2");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("activeSeriesId")), "2", "Series selection must be saved immediately");
      await page.locator(".sidebar").getByRole("button", { name: "Manuscripts", exact: true }).click();
      await page.locator('[data-testid="manuscript-series-select"]').waitFor();
      assert.equal(await page.locator('[data-testid="manuscript-series-select"]').inputValue(), "2", "Manuscripts must retain the active series");
      await page.locator(".sidebar").getByRole("button", { name: "Canvas Workspace", exact: true }).click();
      await page.locator('[data-testid="canvas-series-select"]').waitFor();
      assert.equal(await page.locator('[data-testid="canvas-series-select"]').inputValue(), "2", "Canvas must retain the active series");
      await page.locator(".sidebar").getByRole("button", { name: "Schedule", exact: true }).click();
      await page.locator('[data-testid="schedule-series-select"]').waitFor();
      assert.equal(await page.locator('[data-testid="schedule-series-select"]').inputValue(), "2", "Schedule must retain the active series");
      await page.locator(".sidebar").getByRole("button", { name: "Chapters & Pages", exact: true }).click();
      await page.locator('[data-testid="chapter-series-select"]').waitFor();
      assert.equal(await page.locator('[data-testid="chapter-series-select"]').inputValue(), "2", "Chapters & Pages must restore the active series after navigation");
      assert.deepEqual(pageErrors, []);
      passed.push("Mangaka workspace pages retain one shared active series per account");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Admin", hash: "/schedule" });
      await page.locator('[data-testid="schedule-series-select"]').waitFor();
      await page.locator('[data-testid="schedule-series-select"]').selectOption("2");
      assert.equal(await page.locator('[data-testid="schedule-series-select"]').inputValue(), "2");
      await page.locator(".sidebar").getByRole("button", { name: "Dashboard", exact: true }).click();
      await waitText(page, "Admin Dashboard");
      await page.locator(".sidebar").getByRole("button", { name: "Deadlines", exact: true }).click();
      await page.locator('[data-testid="schedule-series-select"]').waitFor();
      assert.equal(await page.locator('[data-testid="schedule-series-select"]').inputValue(), "2", "Admin Deadlines must retain the selected series");
      assert.deepEqual(pageErrors, []);
      passed.push("Admin Deadlines retains the selected series after leaving and returning");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Tantou Editor", hash: "/schedule" });
      await page.locator('[data-testid="schedule-series-select"]').waitFor();
      await page.locator('[data-testid="schedule-series-select"]').selectOption("2");
      await page.locator(".sidebar").getByRole("button", { name: "Dashboard", exact: true }).click();
      await waitText(page, "Tantou Editor Dashboard");
      await page.locator(".sidebar").getByRole("button", { name: "Schedule", exact: true }).click();
      await page.locator('[data-testid="schedule-series-select"]').waitFor();
      assert.equal(await page.locator('[data-testid="schedule-series-select"]').inputValue(), "2", "Tantou Schedule must retain the selected series");
      assert.deepEqual(pageErrors, []);
      passed.push("Tantou Schedule retains the selected series after navigation");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Tantou Editor", hash: "/tasks?tab=kanban" });
      await waitText(page, "Kanban Board");
      await waitText(page, "Read-only view of Assistant tasks from manga series assigned to this Tantou Editor.");
      assert.equal(await page.locator('[data-testid="kanban-task-card"]').count(), fixtures.tasks.length, "Tantou Kanban must render tasks returned for assigned series");
      assert.equal(await page.locator('[data-testid="kanban-task-card"][draggable="true"]').count(), 0, "Tantou Kanban must remain read-only");
      assert.equal(await page.getByRole("button", { name: "Assignments", exact: true }).count(), 0, "Tantou task screen must not expose the unrelated Assignments tab");
      assert.ok(await page.getByText("View only", { exact: true }).count() >= 1);
      await page.screenshot({ path: path.resolve("test-results/tantou-kanban-fixed.png"), fullPage: true });
      assert.deepEqual(pageErrors, []);
      passed.push("Tantou Kanban renders assigned-series tasks in a read-only board");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Tantou Editor", hash: "/canvas-workspace?seriesId=1&chapterId=10&pageId=100&feedbackId=1001" });
      await waitText(page, "Tantou Review Canvas");
      await page.locator('[data-testid="canvas-draw-surface"]').waitFor({ state: "visible" });
      const linkedFeedback = page.locator(".saved-hitbox-row.active");
      await linkedFeedback.waitFor({ state: "visible" });
      await waitText(linkedFeedback, "Strengthen the panel border.");
      assert.equal(await page.locator(".tantou-feedback-box.active").count(), 1, "The notification deep-link must select the exact Tantou feedback area");
      assert.match(await page.evaluate(() => location.hash), /seriesId=1&chapterId=10&pageId=100&feedbackId=1001/);
      const surface = await page.locator('[data-testid="canvas-draw-surface"]').boundingBox();
      assert.ok(surface, "Tantou feedback canvas must be visible");
      await page.mouse.move(surface.x + surface.width * 0.62, surface.y + surface.height * 0.62);
      await page.mouse.down();
      await page.mouse.move(surface.x + surface.width * 0.82, surface.y + surface.height * 0.82, { steps: 5 });
      await page.mouse.up();
      await page.locator('[data-testid="draft-hitbox"]').waitFor({ state: "visible" });
      await page.getByPlaceholder("Describe the revision needed in this area...").fill("Correct the border weight");
      await page.getByRole("button", { name: "Save feedback area" }).click();
      await waitText(page, "independent review workspace");
      assert.equal((await capture(page)).feedbackCreated, 1);
      assert.ok(await page.locator(".tantou-feedback-box").count() >= 1);
      assert.equal(await page.locator(".mangaka-hitbox-box").count(), 0, "Tantou workspace must not display Mangaka hitboxes");
      assert.deepEqual(pageErrors, []);
      passed.push("FE-26 Tantou feedback creation uses an independent visible review canvas");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Tantou Editor", hash: "/tantou-review", chapterStatus: "REVIEWING" });
      await waitText(page, "Editorial Board handoff");
      await page.locator('[data-testid="tantou-return-chapter-10"]').click();
      await waitText(page, "sent back to the Mangaka for revision");
      assert.equal((await capture(page)).tantouChapterStatus, "REVISION");
      assert.deepEqual(pageErrors, []);
      passed.push("Tantou can send a reviewed chapter back to Mangaka as REVISION");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Tantou Editor", hash: "/tantou-review", chapterStatus: "APPROVED" });
      await waitText(page, "Editorial Board handoff");
      const sendButton = page.locator('[data-testid="send-series-to-board-1"]');
      await sendButton.waitFor({ state: "visible" });
      assert.equal(await sendButton.isEnabled(), true);
      await sendButton.click();
      await waitText(page, "was sent to the Editorial Board");
      assert.equal((await capture(page)).boardSubmissions, 1);
      assert.equal(await page.locator('[data-testid="series-board-sent-1"]').count(), 1);
      assert.deepEqual(pageErrors, []);
      passed.push("Tantou can submit a fully chapter-approved series to Editorial Board");
      await context.close();
    }

    {
      const { context, page, pageErrors } = await bootstrapApp(browser, { role: "Editorial Board", hash: "/dashboard" });
      await waitText(page, "Editorial Board Dashboard");
      await waitText(page, "Voting Dashboard");
      assert.equal(await page.getByRole("button", { name: "Assets", exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Workflow", exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Vote Queue", exact: true }).count(), 1);
      await navigate(page, "/board-review");
      await waitText(page, "Series waiting for board votes");
      await page.getByRole("button", { name: "Open details", exact: true }).click();
      await waitText(page, "Complete series review");
      await waitText(page, "Chapter 1: Opening");
      await waitText(page, "A formatted script.");
      await waitText(page, "Page 1");
      await page.getByRole("button", { name: "Read Chapter" }).click();
      assert.equal(await page.getByRole("dialog", { name: "Read Chapter 1" }).count(), 1, "Editorial Board must be able to read a chapter page-by-page");
      assert.equal(await page.locator(".chapter-reader-stage").evaluate((stage) => {
        const image = stage.querySelector("img");
        const stageBox = stage.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();
        return imageBox.width <= stageBox.width + 1 && imageBox.height <= stageBox.height + 1;
      }), true, "Editorial Board chapter page must fit fully inside the reader");
      assert.equal(await page.getByRole("button", { name: "Previous page" }).isDisabled(), true);
      assert.equal(await page.getByRole("button", { name: "Next page" }).isDisabled(), true);
      await page.getByRole("button", { name: "Close chapter reader" }).click();
      await waitText(page, "Shared · saved");
      await waitText(page, "The pacing in chapter one is ready for discussion.");
      await page.locator('[data-testid="board-chat-input-1"]').fill("I agree; the opening is ready.");
      await page.locator('[data-testid="board-chat-send-1"]').click();
      await waitText(page, "I agree; the opening is ready.");
      assert.equal((await capture(page)).boardChatPosts, 1, "Editorial Board chat message must be persisted");
      assert.equal(await page.locator('[data-testid="board-series-details-1"]').count(), 1);
      await page.getByRole("button", { name: "Vote approve" }).click();
      await waitText(page, "Approval vote submitted");
      assert.equal((await capture(page)).votes.at(-1), "true");
      await navigate(page, "/board-vote-history");
      await waitText(page, "My Vote History");
      await waitText(page, "Voted APPROVE");
      await waitText(page, "Ink Horizon");
      assert.equal(await page.locator('[data-testid="board-vote-history-list"]').count(), 1);
      assert.deepEqual(pageErrors, []);
      passed.push("FE-16 Editorial Board can review, use the saved voting chat, vote, and view personal vote history");
      await context.close();
    }

    console.log(JSON.stringify({ passed: passed.length, checks: passed }, null, 2));
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
