"use server";

import env from "@/env";
import { requireGamesPermission } from "@/lib/auth-guards";
import { canRejoinGameSession, GAMES_PATH } from "@/lib/games-access";
import {
  cloneQuestion,
  collectTemplateIssues,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_SLIDER,
  GAME_LIMITS,
  GAME_SESSION_STATUSES,
  GAME_SESSION_TTL_MS,
  isSessionRejoinable,
  parseTemplateDraft,
  resolveTimeLimit,
  type GameQuestionDraft,
  type GameSessionStatus,
  type GameSettings,
  type GameSliderConfig,
  type GameTemplateDraft,
  type GameTemplateRecord,
  type GameTemplateStatus,
  type GameTemplateSummary,
} from "@/lib/games";
import { createPlayGame, requestHostLink } from "@/lib/play-app/client";
import {
  classifyLaunchError,
  PlayAppError,
  REUSABLE_LAUNCH_ERRORS,
  type LaunchErrorCode,
} from "@/lib/play-app/errors";
import { readStoredResults } from "@/lib/play-app/results";
import { createClient } from "@/lib/supabase/server";
import type { GameResultsPlayer } from "@/types/game-results";
import type { GameSnapshot, GameSnapshotQuestion } from "@/types/game-snapshot";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type Result<T extends object = object> =
  | ({ success: true } & T)
  | { success: false; error: string };

const UNAUTHORIZED = "غير مصرح";
const IMAGE_BUCKET = "games";
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const TEMPLATE_SELECT =
  "id, title, description, cover_image_url, default_settings, version, status, updated_at, game_questions(id, position, type, text, media_url, time_limit_sec, points, explanation, config, game_question_options(id, position, text, is_correct))";

const uuidSchema = z.uuid();

function revalidateGames(templateId?: string) {
  revalidatePath(GAMES_PATH);
  if (templateId) revalidatePath(`${GAMES_PATH}/${templateId}`);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message === UNAUTHORIZED
    ? UNAUTHORIZED
    : fallback;
}

function normalizeSettings(raw: unknown): GameSettings {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<GameSettings>;
  return {
    timePerQuestionSec:
      typeof value.timePerQuestionSec === "number"
        ? value.timePerQuestionSec
        : DEFAULT_GAME_SETTINGS.timePerQuestionSec,
    shuffleQuestions: value.shuffleQuestions === true,
    shuffleOptions: value.shuffleOptions === true,
    pointsMode:
      value.pointsMode === "fixed" || value.pointsMode === "none"
        ? value.pointsMode
        : "standard",
  };
}

function normalizeSlider(raw: unknown): GameSliderConfig {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (key: keyof GameSliderConfig) =>
    typeof value[key] === "number" ? (value[key] as number) : (DEFAULT_SLIDER[key] as number);
  return {
    min: num("min"),
    max: num("max"),
    step: num("step"),
    correctValue: num("correctValue"),
    tolerance: num("tolerance"),
    unit: typeof value.unit === "string" ? value.unit : "",
  };
}

type OptionRow = { id: string; position: number; text: string; is_correct: boolean };
type QuestionRow = {
  id: string;
  position: number;
  type: GameQuestionDraft["type"];
  text: string;
  media_url: string | null;
  time_limit_sec: number | null;
  points: number;
  explanation: string | null;
  config: unknown;
  game_question_options: OptionRow[] | null;
};
type TemplateRow = {
  id: string;
  title: string;
  description: string;
  cover_image_url: string | null;
  default_settings: unknown;
  version: number;
  status: GameTemplateStatus;
  updated_at: string;
  game_questions: QuestionRow[] | null;
};

function mapTemplateRow(row: TemplateRow): GameTemplateRecord {
  const questions = [...(row.game_questions ?? [])]
    .sort((a, b) => a.position - b.position)
    .map(
      (question): GameQuestionDraft => ({
        id: question.id,
        type: question.type,
        text: question.text,
        mediaUrl: question.media_url,
        timeLimitSec: question.time_limit_sec,
        points: question.points,
        explanation: question.explanation ?? "",
        options: [...(question.game_question_options ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((option) => ({
            id: option.id,
            text: option.text,
            isCorrect: option.is_correct,
          })),
        slider: question.type === "slider" ? normalizeSlider(question.config) : null,
      }),
    );

  return {
    id: row.id,
    version: row.version,
    updated_at: row.updated_at,
    draft: {
      title: row.title,
      description: row.description,
      coverImageUrl: row.cover_image_url,
      settings: normalizeSettings(row.default_settings),
      status: row.status,
      questions,
    },
  };
}

async function loadTemplate(id: string): Promise<GameTemplateRecord | null> {
  if (!uuidSchema.safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("game_templates")
    .select(TEMPLATE_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Error fetching game template:", error);
    return null;
  }
  return data ? mapTemplateRow(data as unknown as TemplateRow) : null;
}

/** Only images uploaded through `uploadGameImage` (our storage bucket). */
function isOwnImageUrl(url: string | null) {
  if (url === null) return true;
  const prefix = `${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/${IMAGE_BUCKET}/`;
  return url.startsWith(prefix);
}

function toRpcQuestions(questions: GameQuestionDraft[]) {
  return questions.map((question, index) => ({
    id: question.id,
    position: index + 1,
    type: question.type,
    text: question.text,
    media_url: question.mediaUrl,
    time_limit_sec: question.timeLimitSec,
    points: question.points,
    explanation: question.explanation,
    config: question.type === "slider" ? question.slider : null,
    options: question.options.map((option, optionIndex) => ({
      id: option.id,
      position: optionIndex + 1,
      text: option.text,
      is_correct: question.type === "puzzle" ? false : option.isCorrect,
    })),
  }));
}

async function saveViaRpc({
  templateId,
  expectedVersion,
  createdBy,
  draft,
}: {
  templateId: string | null;
  expectedVersion: number | null;
  createdBy: number;
  draft: GameTemplateDraft;
}): Promise<Result<{ id: string; version: number }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_game_template", {
    p_template_id: templateId,
    p_expected_version: expectedVersion,
    p_created_by: createdBy,
    p_template: {
      title: draft.title,
      description: draft.description,
      cover_image_url: draft.coverImageUrl,
      default_settings: draft.settings,
      status: draft.status,
    },
    p_questions: toRpcQuestions(draft.questions),
  });

  if (error) {
    if (error.message.includes("game_template_version_conflict")) {
      return {
        success: false,
        error: "تم تعديل القالب من مكان آخر. أعد تحميل الصفحة ثم حاول مجدداً.",
      };
    }
    if (error.message.includes("game_template_not_found")) {
      return { success: false, error: "القالب غير موجود" };
    }
    console.error("Error saving game template:", error);
    return { success: false, error: "تعذر حفظ القالب" };
  }

  const saved = data as { id: string; version: number };
  return { success: true, id: saved.id, version: saved.version };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export async function listGameTemplates(): Promise<GameTemplateSummary[]> {
  await requireGamesPermission("games.view");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("game_templates")
    .select(
      "id, title, description, cover_image_url, status, version, updated_at, members(name), game_questions(count)",
    )
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Error fetching game templates:", error);
    return [];
  }

  return (data ?? []).map((row) => {
    const creator = Array.isArray(row.members) ? row.members[0] : row.members;
    const counts = row.game_questions as unknown as { count: number }[] | null;
    return {
      id: row.id as string,
      title: row.title as string,
      description: row.description as string,
      cover_image_url: (row.cover_image_url as string | null) ?? null,
      status: row.status as GameTemplateStatus,
      version: row.version as number,
      question_count: counts?.[0]?.count ?? 0,
      created_by_name: (creator as { name?: string } | null)?.name ?? null,
      updated_at: row.updated_at as string,
    };
  });
}

export async function getGameTemplate(
  id: string,
): Promise<GameTemplateRecord | null> {
  await requireGamesPermission("games.view");
  return loadTemplate(id);
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export async function saveGameTemplate(input: {
  id: string | null;
  expectedVersion: number | null;
  draft: unknown;
}): Promise<Result<{ id: string; version: number }>> {
  try {
    const { member } = await requireGamesPermission("games.manage");

    if (input.id !== null && !uuidSchema.safeParse(input.id).success) {
      return { success: false, error: "القالب غير موجود" };
    }
    const expectedVersion =
      input.id !== null &&
      Number.isInteger(input.expectedVersion) &&
      (input.expectedVersion ?? 0) >= 1
        ? input.expectedVersion
        : null;

    const parsed = parseTemplateDraft(input.draft);
    if (!parsed.success) return parsed;

    const { draft } = parsed;
    if (
      !isOwnImageUrl(draft.coverImageUrl) ||
      draft.questions.some((question) => !isOwnImageUrl(question.mediaUrl))
    ) {
      return { success: false, error: "الصور يجب أن تُرفع من المحرر" };
    }

    const result = await saveViaRpc({
      templateId: input.id,
      expectedVersion,
      createdBy: member.id,
      draft,
    });
    if (result.success) revalidateGames(result.id);
    return result;
  } catch (error) {
    return { success: false, error: errorMessage(error, "تعذر حفظ القالب") };
  }
}

export async function deleteGameTemplate(id: string): Promise<Result> {
  try {
    await requireGamesPermission("games.manage");
    if (!uuidSchema.safeParse(id).success) {
      return { success: false, error: "القالب غير موجود" };
    }

    const supabase = await createClient();
    const { error } = await supabase.from("game_templates").delete().eq("id", id);
    if (error) {
      console.error("Error deleting game template:", error);
      return { success: false, error: "تعذر حذف القالب" };
    }

    revalidateGames(id);
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "تعذر حذف القالب") };
  }
}

export async function duplicateGameTemplate(
  id: string,
): Promise<Result<{ id: string }>> {
  try {
    const { member } = await requireGamesPermission("games.manage");
    const source = await loadTemplate(id);
    if (!source) return { success: false, error: "القالب غير موجود" };

    const suffix = " (نسخة)";
    const result = await saveViaRpc({
      templateId: null,
      expectedVersion: null,
      createdBy: member.id,
      draft: {
        ...source.draft,
        title: `${source.draft.title.slice(0, GAME_LIMITS.titleMax - suffix.length)}${suffix}`,
        status: "draft",
        questions: source.draft.questions.map(cloneQuestion),
      },
    });
    if (!result.success) return result;

    revalidateGames();
    return { success: true, id: result.id };
  } catch (error) {
    return { success: false, error: errorMessage(error, "تعذر نسخ القالب") };
  }
}

export async function uploadGameImage(
  formData: FormData,
): Promise<Result<{ url: string }>> {
  try {
    await requireGamesPermission("games.manage");

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { success: false, error: "اختر صورة" };
    }
    if (!IMAGE_TYPES.includes(file.type)) {
      return { success: false, error: "نوع الصورة غير مدعوم" };
    }
    if (file.size > IMAGE_MAX_BYTES) {
      return { success: false, error: "حجم الصورة أكبر من 5 ميغابايت" };
    }

    const ext = file.type.split("/")[1] ?? "bin";
    const path = `images/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const supabase = await createClient();
    const { error } = await supabase.storage
      .from(IMAGE_BUCKET)
      .upload(path, Buffer.from(await file.arrayBuffer()), {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("Error uploading game image:", error);
      return { success: false, error: "تعذر رفع الصورة" };
    }

    const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path);
    return { success: true, url: data.publicUrl };
  } catch (error) {
    return { success: false, error: errorMessage(error, "تعذر رفع الصورة") };
  }
}

// ---------------------------------------------------------------------------
// Start game
// ---------------------------------------------------------------------------

export type StartGameResult =
  | { success: true; hostUrl: string; pin: string }
  | {
      success: false;
      error: string;
      retryable: boolean;
      /** Retry with the same attempt key (the previous response may have been lost). */
      reuseKey: boolean;
    };

const HOST_FALLBACK_NAME = "المضيف";
const GAME_ENDED = "هذه اللعبة انتهت";

function buildSnapshot({
  sessionId,
  template,
  host,
}: {
  sessionId: string;
  template: GameTemplateRecord;
  host: { id: number; name: string };
}): GameSnapshot {
  const { draft } = template;
  return {
    source: {
      app: "base",
      sessionId,
      templateId: template.id,
      templateVersion: template.version,
    },
    host: {
      hostId: String(host.id),
      displayName: host.name.trim().slice(0, 200) || HOST_FALLBACK_NAME,
    },
    settings: { ...draft.settings },
    title: draft.title,
    questions: draft.questions.map((question, index) =>
      snapshotQuestion(question, index, draft.settings),
    ),
  };
}

function snapshotQuestion(
  question: GameQuestionDraft,
  index: number,
  settings: GameSettings,
): GameSnapshotQuestion {
  const base = {
    id: question.id,
    position: index + 1,
    text: question.text,
    mediaUrl: question.mediaUrl,
    timeLimitSec: resolveTimeLimit(question, settings),
    points: question.points,
    explanation: question.explanation.trim() || null,
  };

  switch (question.type) {
    case "slider": {
      const slider = question.slider ?? DEFAULT_SLIDER;
      return {
        ...base,
        type: "slider",
        slider: {
          min: slider.min,
          max: slider.max,
          step: slider.step,
          correctValue: slider.correctValue,
          tolerance: slider.tolerance,
          unit: slider.unit.trim() || null,
        },
      };
    }
    case "puzzle":
      return {
        ...base,
        type: "puzzle",
        items: question.options.map((option, optionIndex) => ({
          id: option.id,
          position: optionIndex + 1,
          text: option.text,
        })),
      };
    default:
      return {
        ...base,
        type: question.type,
        options: question.options.map((option, optionIndex) => ({
          id: option.id,
          position: optionIndex + 1,
          text: option.text,
          isCorrect: option.isCorrect,
        })),
      };
  }
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

function failStart(
  error: string,
  { retryable = false, reuseKey = false } = {},
): StartGameResult {
  return { success: false, error, retryable, reuseKey };
}

async function launchSession(
  supabase: Supabase,
  {
    sessionId,
    template,
    host,
    attemptKey,
  }: {
    sessionId: string;
    template: GameTemplateRecord;
    host: { id: number; name: string };
    attemptKey: string;
  },
): Promise<StartGameResult> {
  const snapshot = buildSnapshot({ sessionId, template, host });

  try {
    const game = await createPlayGame(snapshot, attemptKey);
    const { error: updateError } = await supabase
      .from("game_sessions")
      .update({
        status: "launched",
        play_game_id: game.gameId,
        pin: game.pin,
        host_url: game.hostUrl,
        error_code: null,
        error_message: null,
      })
      .eq("id", sessionId);
    if (updateError) {
      console.error("Error saving launched game session:", updateError);
    }
    revalidateGames(template.id);
    return { success: true, hostUrl: game.hostUrl, pin: game.pin };
  } catch (error) {
    const failure = classifyLaunchError(error);
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`Error launching game (${failure.code}):`, detail);
    await supabase
      .from("game_sessions")
      .update({
        status: "failed",
        error_code: failure.code,
        error_message: detail.slice(0, 1000),
      })
      .eq("id", sessionId);
    revalidateGames(template.id);
    return failStart(failure.message, {
      retryable: true,
      reuseKey: failure.reuseKey,
    });
  }
}

/**
 * Launch a game on the play app.
 *
 * `attemptKey` (uuid) is generated by the client once per "Start" intent and
 * becomes the session's `idempotency_key`. Re-sending the same key returns
 * the existing session. After an ambiguous failure (timeout, network, 5xx)
 * the client retries with the same key and we re-send the identical snapshot
 * so the play app can replay the game it may already have created. After a
 * definite failure (401, 422, 4xx, bad response) the client uses a new key.
 */
export async function startGame(
  templateId: string,
  attemptKey: string,
): Promise<StartGameResult> {
  let member: { id: number; name: string };
  try {
    ({ member } = await requireGamesPermission("games.manage"));
  } catch {
    return failStart(UNAUTHORIZED);
  }

  if (!uuidSchema.safeParse(attemptKey).success) {
    return failStart("طلب غير صالح");
  }

  const template = await loadTemplate(templateId);
  if (!template) return failStart("القالب غير موجود");
  if (template.draft.status !== "ready") {
    return failStart("اجعل حالة القالب «جاهزة» قبل بدء اللعبة.");
  }
  if (collectTemplateIssues(template.draft).length > 0) {
    return failStart("القالب غير مكتمل. افتحه وصحّح الأخطاء.");
  }

  const supabase = await createClient();
  const { data: inserted, error: insertError } = await supabase
    .from("game_sessions")
    .insert({
      template_id: template.id,
      template_version: template.version,
      host_id: member.id,
      idempotency_key: attemptKey,
      status: "launching",
    })
    .select("id")
    .single();

  if (!insertError) {
    return launchSession(supabase, {
      sessionId: inserted.id as string,
      template,
      host: member,
      attemptKey,
    });
  }
  if (insertError.code !== "23505") {
    console.error("Error creating game session:", insertError);
    return failStart("تعذر بدء اللعبة", { retryable: true });
  }

  const { data: existing } = await supabase
    .from("game_sessions")
    .select(
      "id, template_id, template_version, host_id, status, created_at, play_game_id, pin, error_code, player_count",
    )
    .eq("idempotency_key", attemptKey)
    .maybeSingle();

  if (
    !existing ||
    existing.host_id !== member.id ||
    existing.template_id !== template.id
  ) {
    return failStart("طلب غير صالح");
  }

  const status = existing.status as GameSessionStatus;
  if (status === "launching") {
    return failStart("جاري تشغيل اللعبة بالفعل، انتظر لحظة.");
  }
  if (status === "launched" && existing.pin) {
    const link = await fetchHostLink(supabase, existing);
    return link.success
      ? { success: true, hostUrl: link.hostUrl, pin: existing.pin as string }
      : failStart(link.error, { retryable: true });
  }
  if (
    status !== "failed" ||
    !REUSABLE_LAUNCH_ERRORS.includes(existing.error_code as LaunchErrorCode)
  ) {
    return failStart(status === "failed" ? "تعذر بدء اللعبة" : GAME_ENDED, {
      retryable: true,
    });
  }

  // Ambiguous failure: the play app may hold a game under this key, so the
  // retry must send the exact same body. A saved edit changes it (→ 422).
  if (existing.template_version !== template.version) {
    return failStart(
      "تغيّر القالب منذ المحاولة السابقة. أعد المحاولة لبدء محاولة جديدة.",
      { retryable: true },
    );
  }

  const { data: claimed } = await supabase
    .from("game_sessions")
    .update({ status: "launching" })
    .eq("id", existing.id)
    .eq("status", "failed")
    .select("id");
  if (!claimed || claimed.length === 0) {
    return failStart("جاري تشغيل اللعبة بالفعل، انتظر لحظة.");
  }

  return launchSession(supabase, {
    sessionId: existing.id as string,
    template,
    host: member,
    attemptKey,
  });
}

// ---------------------------------------------------------------------------
// Host re-entry
// ---------------------------------------------------------------------------

type HostLinkResult =
  | { success: true; hostUrl: string }
  | { success: false; error: string; ended: boolean };

/**
 * Asks the play app for a fresh host URL (they are short-lived, so the one
 * stored at launch can't be reused). A 404 means the game is gone: the
 * session is closed here as `finished` if results arrived, else `expired`.
 */
async function fetchHostLink(
  supabase: Supabase,
  session: {
    id: string;
    play_game_id: string | null;
    player_count: number | null;
  },
): Promise<HostLinkResult> {
  if (!session.play_game_id) {
    return { success: false, error: GAME_ENDED, ended: true };
  }

  try {
    const { hostUrl } = await requestHostLink(session.play_game_id);
    return { success: true, hostUrl };
  } catch (error) {
    if (error instanceof PlayAppError && error.status === 404) {
      const hasResults = session.player_count != null;
      await supabase
        .from("game_sessions")
        .update(
          hasResults
            ? { status: "finished" }
            : { status: "expired", finished_at: new Date().toISOString() },
        )
        .eq("id", session.id)
        .eq("status", "launched");
      revalidatePath(`${GAMES_PATH}/history`);
      return { success: false, error: GAME_ENDED, ended: true };
    }

    const failure = classifyLaunchError(error);
    console.error(
      `Error requesting host link (${failure.code}):`,
      error instanceof Error ? error.message : String(error),
    );
    return { success: false, error: failure.message, ended: false };
  }
}

export async function rejoinGameSession(
  sessionId: string,
): Promise<HostLinkResult> {
  let ctx: Awaited<ReturnType<typeof requireGamesPermission>>;
  try {
    ctx = await requireGamesPermission("games.manage");
  } catch {
    return { success: false, error: UNAUTHORIZED, ended: false };
  }
  if (!uuidSchema.safeParse(sessionId).success) {
    return { success: false, error: "طلب غير صالح", ended: false };
  }

  const supabase = await createClient();
  await expireStaleSessions(supabase);

  const { data: session } = await supabase
    .from("game_sessions")
    .select("id, host_id, status, created_at, play_game_id, player_count")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) {
    return { success: false, error: "الجلسة غير موجودة", ended: false };
  }
  if (!canRejoinGameSession(ctx.member, ctx.permissions, session)) {
    return { success: false, error: UNAUTHORIZED, ended: false };
  }
  if (!isSessionRejoinable(session)) {
    return { success: false, error: GAME_ENDED, ended: true };
  }

  return fetchHostLink(supabase, session);
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

/**
 * Lazy expiry (no cron): `launched` sessions older than the TTL are closed
 * whenever history is read. Idempotent and cheap thanks to the status index.
 */
async function expireStaleSessions(supabase: Supabase) {
  const cutoff = new Date(Date.now() - GAME_SESSION_TTL_MS).toISOString();
  const { error } = await supabase
    .from("game_sessions")
    .update({ status: "expired" })
    .eq("status", "launched")
    .lt("created_at", cutoff);
  if (error) console.error("Error expiring game sessions:", error);
}

export type GameSessionListItem = {
  id: string;
  status: GameSessionStatus;
  createdAt: string;
  finishedAt: string | null;
  templateId: string | null;
  templateTitle: string | null;
  templateVersion: number;
  hostId: number | null;
  hostName: string | null;
  playerCount: number | null;
  winnerName: string | null;
  pin: string | null;
  errorCode: LaunchErrorCode | null;
  canRejoin: boolean;
};

export type GameSessionPage = {
  items: GameSessionListItem[];
  total: number;
  page: number;
  pageSize: number;
};

const SESSION_LIST_SELECT =
  "id, status, created_at, finished_at, template_id, template_version, host_id, player_count, winner_name, pin, error_code, game_templates(title), members(name)";

const sessionQuerySchema = z.object({
  status: z.enum(GAME_SESSION_STATUSES).optional(),
  templateId: z.uuid().optional(),
  page: z.number().int().min(1).max(10_000).default(1),
  pageSize: z.number().int().min(1).max(50).default(20),
});

function embeddedField(value: unknown, key: string): string | null {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object") return null;
  const field = (row as Record<string, unknown>)[key];
  return typeof field === "string" ? field : null;
}

function mapSessionRow(
  row: Record<string, unknown>,
  viewer: Awaited<ReturnType<typeof requireGamesPermission>>,
): GameSessionListItem {
  const session = {
    status: row.status as GameSessionStatus,
    created_at: row.created_at as string,
    host_id: (row.host_id as number | null) ?? null,
  };
  return {
    id: row.id as string,
    status: session.status,
    createdAt: session.created_at,
    finishedAt: (row.finished_at as string | null) ?? null,
    templateId: (row.template_id as string | null) ?? null,
    templateTitle: embeddedField(row.game_templates, "title"),
    templateVersion: row.template_version as number,
    hostId: session.host_id,
    hostName: embeddedField(row.members, "name"),
    playerCount: (row.player_count as number | null) ?? null,
    winnerName: (row.winner_name as string | null) ?? null,
    pin: (row.pin as string | null) ?? null,
    errorCode: (row.error_code as LaunchErrorCode | null) ?? null,
    canRejoin:
      isSessionRejoinable(session) &&
      canRejoinGameSession(viewer.member, viewer.permissions, session),
  };
}

export async function listGameSessions(
  query: z.input<typeof sessionQuerySchema> = {},
): Promise<GameSessionPage> {
  const viewer = await requireGamesPermission("games.view");
  const { status, templateId, page, pageSize } = sessionQuerySchema.parse(query);

  const supabase = await createClient();
  await expireStaleSessions(supabase);

  const from = (page - 1) * pageSize;
  let request = supabase
    .from("game_sessions")
    .select(SESSION_LIST_SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);
  if (status) request = request.eq("status", status);
  if (templateId) request = request.eq("template_id", templateId);

  const { data, count, error } = await request;
  if (error) {
    console.error("Error listing game sessions:", error);
    throw new Error("تعذر تحميل سجل الألعاب");
  }

  return {
    items: (data ?? []).map((row) => mapSessionRow(row, viewer)),
    total: count ?? 0,
    page,
    pageSize,
  };
}

export type LeaderboardRow = GameResultsPlayer & {
  member: { id: number; name: string } | null;
};

export type GameSessionDetail = GameSessionListItem & {
  errorMessage: string | null;
  questionCount: number | null;
  leaderboard: LeaderboardRow[];
};

/**
 * Maps play-app identities to members: 42 user id → `ft_connection`,
 * Discord id → `dc_connection`. Guests are never matched.
 */
async function linkPlayersToMembers(
  supabase: Supabase,
  players: GameResultsPlayer[],
): Promise<Map<string, { id: number; name: string }>> {
  const ftIds = [
    ...new Set(
      players
        .filter((p) => p.provider === "42" && /^\d{1,18}$/.test(p.providerUserId))
        .map((p) => p.providerUserId),
    ),
  ];
  const dcIds = [
    ...new Set(
      players.filter((p) => p.provider === "discord").map((p) => p.providerUserId),
    ),
  ];

  const [ft, dc] = await Promise.all([
    ftIds.length
      ? supabase.from("members").select("id, name, ft_connection").in("ft_connection", ftIds)
      : null,
    dcIds.length
      ? supabase.from("members").select("id, name, dc_connection").in("dc_connection", dcIds)
      : null,
  ]);

  const links = new Map<string, { id: number; name: string }>();
  for (const row of ft?.data ?? []) {
    links.set(`42:${row.ft_connection}`, { id: row.id, name: row.name });
  }
  for (const row of dc?.data ?? []) {
    links.set(`discord:${row.dc_connection}`, { id: row.id, name: row.name });
  }
  return links;
}

export async function getGameSessionDetail(
  sessionId: string,
): Promise<GameSessionDetail | null> {
  const viewer = await requireGamesPermission("games.view");
  if (!uuidSchema.safeParse(sessionId).success) return null;

  const supabase = await createClient();
  await expireStaleSessions(supabase);

  const { data: row, error } = await supabase
    .from("game_sessions")
    .select(`${SESSION_LIST_SELECT}, error_message, results_summary`)
    .eq("id", sessionId)
    .maybeSingle();
  if (error) {
    console.error("Error loading game session:", error);
    throw new Error("تعذر تحميل الجلسة");
  }
  if (!row) return null;

  const results = readStoredResults(row.results_summary);
  const players = [...(results?.players ?? [])].sort(
    (a, b) => a.rank - b.rank || b.score - a.score,
  );
  const links = await linkPlayersToMembers(supabase, players);

  return {
    ...mapSessionRow(row, viewer),
    errorMessage: (row.error_message as string | null) ?? null,
    questionCount: results?.questionCount ?? null,
    leaderboard: players.map((player) => ({
      ...player,
      member: links.get(`${player.provider}:${player.providerUserId}`) ?? null,
    })),
  };
}
