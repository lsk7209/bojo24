export type ApplicationStatusType = "upcoming" | "open" | "closing_soon" | "always" | "closed" | "unknown";

export type ApplicationStatus = {
  status: ApplicationStatusType;
  label: string;
  badgeClass: string;
  dDay?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_PATTERN = String.raw`(\d{4})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})(?:\s*[.일])?`;
const RANGE_PATTERN = new RegExp(String.raw`^\s*${DAY_PATTERN}\s*(?:부터\s*|[~～∼–—-]\s*)${DAY_PATTERN}\s*(?:까지)?\s*$`, "u");
const END_ONLY_PATTERN = new RegExp(String.raw`^\s*(?:~|～|∼)?\s*${DAY_PATTERN}\s*까지\s*$`, "u");

const UNKNOWN: ApplicationStatus = {
  status: "unknown",
  label: "일정 확인 필요",
  badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
};
const CLOSED: ApplicationStatus = {
  status: "closed",
  label: "접수 마감",
  badgeClass: "bg-slate-100 text-slate-500 border-slate-200",
};

function calendarDay(yearText: string, monthText: string, dateText: string): number | null {
  const year = Number(yearText);
  const month = Number(monthText);
  const date = Number(dateText);
  if (year < 1900 || month < 1 || month > 12 || date < 1 || date > 31) return null;
  const utc = Date.UTC(year, month - 1, date);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== date) {
    return null;
  }
  return utc / DAY_MS;
}

/** Interpret explicit application dates as whole calendar days in Korea. */
export function parseApplicationStatus(
  deadlineText?: string | null,
  referenceDate = new Date(),
): ApplicationStatus {
  const now = referenceDate.getTime();
  const raw = deadlineText?.trim().replace(/^(?:신청\s*기간|신청\s*기한|접수\s*기간)\s*[:：]\s*/u, "");
  if (!raw || !Number.isFinite(now)) return UNKNOWN;

  if (/^(?:(?:접수|신청)\s*)?(?:마감|종료|완료)(?:\s*됨)?$/u.test(raw)) return CLOSED;
  if (/^(?:상시|연중|수시)(?:\s*(?:접수|신청))?(?:\s*가능)?$/u.test(raw)) {
    return {
      status: "always",
      label: "상시 접수",
      badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    };
  }

  const today = Math.floor((now + KST_OFFSET_MS) / DAY_MS);
  const range = raw.match(RANGE_PATTERN);
  if (!range) {
    // A sole end date may prove closure, but not when applications begin.
    const onlyEnd = raw.match(END_ONLY_PATTERN);
    const end = onlyEnd ? calendarDay(onlyEnd[1], onlyEnd[2], onlyEnd[3]) : null;
    return end !== null && today > end ? CLOSED : UNKNOWN;
  }
  const start = calendarDay(range[1], range[2], range[3]);
  const end = calendarDay(range[4], range[5], range[6]);
  if (start === null || end === null || start > end) return UNKNOWN;
  if (today < start) {
    return {
      status: "upcoming",
      label: "접수 예정",
      badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    };
  }
  if (today > end) return CLOSED;

  const dDay = end - today;
  if (dDay <= 7) {
    return {
      status: "closing_soon",
      label: dDay === 0 ? "오늘 마감" : `마감 임박 (D-${dDay})`,
      badgeClass: "bg-amber-50 text-amber-800 border-amber-300 font-semibold",
      dDay,
    };
  }
  return {
    status: "open",
    label: `접수중 (D-${dDay})`,
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 font-medium",
    dDay,
  };
}

export function getOfficialApplicationLinkLabel(status: ApplicationStatusType): string {
  return status === "open" || status === "closing_soon" || status === "always"
    ? "공식 신청 안내 확인"
    : "공식 일정·상세 확인";
}
