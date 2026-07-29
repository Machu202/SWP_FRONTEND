import assert from "node:assert/strict";
import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");
const loginPage = read("src/pages/LoginPage.jsx");
const dashboard = read("src/pages/DashboardPage.jsx");
const seriesPage = read("src/pages/SeriesPage.jsx");
const chaptersPages = read("src/pages/ChaptersPagesPage.jsx");
const canvasWorkspace = read("src/pages/CanvasWorkspacePage.jsx");
const manuscripts = read("src/pages/ManuscriptsPage.jsx");
const styles = read("src/styles.css");
const client = read("src/api/client.js");
const authController = read("../backend/src/main/java/com/mangastudio/backend/controller/AuthController.java");
const authService = read("../backend/src/main/java/com/mangastudio/backend/service/impl/AuthServiceImpl.java");
const resetEntity = read("../backend/src/main/java/com/mangastudio/backend/entity/PasswordResetCode.java");
const resetRepository = read("../backend/src/main/java/com/mangastudio/backend/repository/PasswordResetCodeRepository.java");
const securityConfig = read("../backend/src/main/java/com/mangastudio/backend/config/SecurityConfig.java");
const authFilter = read("../backend/src/main/java/com/mangastudio/backend/security/AuthTokenFilter.java");
const seriesService = read("../backend/src/main/java/com/mangastudio/backend/service/impl/MangaSeriesServiceImpl.java");
const chapterService = read("../backend/src/main/java/com/mangastudio/backend/service/impl/ChapterServiceImpl.java");
const pageService = read("../backend/src/main/java/com/mangastudio/backend/service/impl/PageServiceImpl.java");
const workspaceService = read("../backend/src/main/java/com/mangastudio/backend/service/impl/WorkspaceServiceImpl.java");

assert.match(loginPage, /className="forgot-link" onClick=\{openForgotPassword\}/,
  "Forgot password must no longer be a dead button");
assert.match(loginPage, /mode === "forgot"[\s\S]*Send Reset Code[\s\S]*6-digit reset code[\s\S]*Confirm new password[\s\S]*Reset Password/,
  "Forgot password UI must collect email, one-time code, and confirmed new password");
assert.match(client, /requestPasswordReset:[\s\S]*\/auth\/forgot-password\/request/);
assert.match(client, /resetPassword:[\s\S]*\/auth\/forgot-password\/reset/);
assert.match(authController, /@PostMapping\("\/forgot-password\/request"\)/);
assert.match(authController, /@PostMapping\("\/forgot-password\/reset"\)/);
assert.match(securityConfig, /\/api\/v1\/auth\/forgot-password\/request[\s\S]*\/api\/v1\/auth\/forgot-password\/reset/);
assert.match(authFilter, /\/api\/v1\/auth\/forgot-password\/request[\s\S]*\/api\/v1\/auth\/forgot-password\/reset/);

assert.match(resetEntity, /Password_Reset_Code/,
  "Password reset codes must be separate from passwordless login OTP records");
assert.match(resetRepository, /PESSIMISTIC_WRITE/,
  "A reset code must not be consumed concurrently more than once");
assert.match(authService, /passwordEncoder|encoder\.encode\(request\.getNewPassword\(\)\)/);
assert.match(authService, /user\.setActiveSessionId\(null\)/,
  "Changing a password must revoke the previous login session");
assert.match(authService, /Invalid or expired password reset code/);

assert.match(loginPage, />Google Login<\/span>/,
  "The visible Google control name must be Google Login");
assert.match(loginPage, /locale: "en"/,
  "Google's official rendered button must not inherit a Vietnamese browser locale");
assert.doesNotMatch(loginPage, /Đăng Nhập Bằng Google/);

assert.match(dashboard, /const SERIES_STATUS_OPTIONS = \["ONGOING", "HIATUS", "CANCELLED", "COMPLETED"\]/);
assert.match(dashboard, /const EDITABLE_SERIES_STATUSES = new Set\(\["ONGOING", "HIATUS"\]\)/);
assert.match(dashboard, /if \(status === "HIATUS"\) return \["ONGOING", "CANCELLED"\]/,
  "A HIATUS series must be resumable or cancellable");
assert.match(dashboard, /\{EDITABLE_SERIES_STATUSES\.has\(status\) \? \([\s\S]*Edit Status/,
  "Edit Status must remain visible for ONGOING and HIATUS series");
assert.match(dashboard, /\{rejected \|\| cancelled \? \([\s\S]*Delete Series/,
  "A CANCELLED series must expose the existing permanent Delete Series action");
assert.match(dashboard, /row-between dashboard-series-title-row[\s\S]*StatusBadge value=\{series\.status\}/,
  "The dashboard status badge must use its responsive title row");
assert.match(styles, /\.dashboard-series-title-row\s*\{[\s\S]*flex-wrap:\s*wrap/,
  "Long dashboard statuses must wrap inside the series card instead of being clipped");
assert.match(styles, /\.dashboard-series-card-main \.series-body\s*\{[\s\S]*min-width:\s*0[\s\S]*padding:/,
  "The dashboard series body must shrink within narrow cards while keeping readable spacing");
assert.match(dashboard, /api\.series\.status\(statusTarget\.id, nextSeriesStatus\)/);
assert.match(dashboard, /confirm-edit-series-status-/);
assert.match(seriesService, /case "ONGOING":[\s\S]*"COMPLETED"[\s\S]*"HIATUS"[\s\S]*"CANCELLED"/,
  "The backend must accept every status offered by the ONGOING Edit Status UI");
assert.match(seriesService, /case "HIATUS":[\s\S]*"ONGOING"[\s\S]*"CANCELLED"/,
  "The backend must allow HIATUS to resume or become CANCELLED");
assert.match(seriesService, /Only DRAFT, REJECTED, or CANCELLED projects can be deleted/,
  "The backend must allow permanent deletion of a CANCELLED series");
assert.match(seriesService, /hasRole\(currentUser, "MANGAKA"\)[\s\S]*series\.getMangaka\(\)\.getId\(\)\.equals\(currentUserId\)/,
  "Only the owning Mangaka can change the series status");

for (const source of [seriesPage, chaptersPages, canvasWorkspace, manuscripts]) {
  assert.match(source, /\["COMPLETED", "CANCELLED"\]\.includes\(/,
    "COMPLETED and CANCELLED series content must render read-only");
}
for (const source of [seriesService, chapterService, pageService, workspaceService]) {
  assert.match(source, /COMPLETED[\s\S]*CANCELLED/,
    "Backend mutations must reject closed series even when the UI is bypassed");
}

console.log("Iteration sixteen login reset and closed-series lifecycle contract passed.");
