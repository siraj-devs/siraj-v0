export type PlayAppErrorKind =
  | "config"
  | "timeout"
  | "network"
  | "http"
  | "invalid_response";

export class PlayAppError extends Error {
  constructor(
    message: string,
    readonly kind: PlayAppErrorKind,
    readonly status?: number,
  ) {
    super(message);
    this.name = "PlayAppError";
  }
}

/** Stored in `game_sessions.error_code`. */
export type LaunchErrorCode =
  | "config"
  | "timeout"
  | "network"
  | "server_error"
  | "unauthorized"
  | "idempotency_conflict"
  | "rejected"
  | "invalid_response"
  | "unknown";

export type LaunchFailure = {
  code: LaunchErrorCode;
  /**
   * The play app may have created the game but we never saw the answer, so a
   * retry must reuse the same idempotency key (and an identical body) to get
   * that game back instead of creating a second one.
   */
  reuseKey: boolean;
  /** Arabic, shown to the member who clicked "Start". */
  message: string;
};

/** Codes where a retry reuses the attempt's idempotency key. */
export const REUSABLE_LAUNCH_ERRORS: readonly LaunchErrorCode[] = [
  "timeout",
  "network",
  "server_error",
];

export function classifyLaunchError(error: unknown): LaunchFailure {
  if (!(error instanceof PlayAppError)) {
    return { code: "unknown", reuseKey: false, message: "تعذر بدء اللعبة." };
  }

  switch (error.kind) {
    case "config":
      return {
        code: "config",
        reuseKey: false,
        message: "خدمة الألعاب غير مهيأة بعد (PLAY_APP_URL / PLAY_APP_SHARED_SECRET).",
      };
    case "timeout":
      return {
        code: "timeout",
        reuseKey: true,
        message: "تأخرت خدمة الألعاب في الرد. أعد المحاولة.",
      };
    case "network":
      return {
        code: "network",
        reuseKey: true,
        message: "تعذر الاتصال بخدمة الألعاب. أعد المحاولة.",
      };
    case "invalid_response":
      return {
        code: "invalid_response",
        reuseKey: false,
        message: "ردّت خدمة الألعاب برد غير متوقع.",
      };
    case "http":
      break;
  }

  const status = error.status ?? 0;
  if (status === 401) {
    return {
      code: "unauthorized",
      reuseKey: false,
      message:
        "رفضت خدمة الألعاب توقيع الطلب. على المسؤول التأكد من تطابق PLAY_APP_SHARED_SECRET في التطبيقين ومن ضبط ساعة الخادم.",
    };
  }
  if (status === 422) {
    return {
      code: "idempotency_conflict",
      reuseKey: false,
      message: "تغيّرت بيانات اللعبة منذ المحاولة السابقة. أعد المحاولة لبدء محاولة جديدة.",
    };
  }
  if (status >= 500) {
    return {
      code: "server_error",
      reuseKey: true,
      message: "خدمة الألعاب غير متاحة حالياً. أعد المحاولة.",
    };
  }
  return {
    code: "rejected",
    reuseKey: false,
    message: "رفضت خدمة الألعاب بيانات اللعبة.",
  };
}
