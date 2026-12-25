const WEEKDAY_MONTH_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: "long",
  day: "numeric",
  month: "long",
};

/** Time-of-day greeting for a local hour (0–23). */
export function greetingForHour(hour: number) {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 22) return "Good evening";
  return "Good night";
}

function formatParts(
  now: Date,
  timeZone: string | null | undefined,
  options: Intl.DateTimeFormatOptions
) {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      ...options,
      timeZone: timeZone || undefined,
    }).formatToParts(now);
  } catch {
    // An unknown IANA zone (or an unusual runtime) falls back to local time.
    return new Intl.DateTimeFormat("en-GB", options).formatToParts(now);
  }
}

/**
 * Greeting and date for the dashboard header, resolved in the visitor's own
 * timezone. On Vercel the request header carries the IANA zone; elsewhere the
 * server's local zone is used.
 */
export function getDashboardGreeting(
  now = new Date(),
  timeZone?: string | null
) {
  const parts = formatParts(now, timeZone, {
    ...WEEKDAY_MONTH_OPTIONS,
    hour: "numeric",
    hourCycle: "h23",
  });

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  const parsedHour = Number(value("hour"));
  const hour = Number.isFinite(parsedHour) ? parsedHour : now.getHours();

  const weekday = value("weekday");
  const day = value("day");
  const month = value("month");
  const dateLabel =
    weekday && day && month
      ? `${weekday}, ${day} ${month}`
      : new Intl.DateTimeFormat("en-GB", WEEKDAY_MONTH_OPTIONS).format(now);

  return { greeting: greetingForHour(hour), dateLabel, hour };
}
