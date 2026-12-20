import { formatHealthLabel, type HealthState } from "../api/opsClient.ts";

const icons = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  plugins: "M8 3v5m8-5v5M5 8h14v4a7 7 0 0 1-14 0zM12 19v3",
  sync: "M3 8h16l-4-4m6 12H5l4 4",
  traces:
    "M3 18V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm7-10v8l6-4z",
  config: "M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h4",
  refresh:
    "M20 4v6h-6M4 20v-6h6M4 10a8 8 0 0 1 14-3l2 3M4 14l2 3a8 8 0 0 0 14-3",
  lock: "M7 10V8a5 5 0 0 1 10 0v2M5 10h14v11H5zM12 14v3",
  alert: "M12 9v4m0 4v.1M12 3 2 21h20z",
  search: "M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
};

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}

const dates = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

export function Timestamp({ value }: { value?: string }) {
  const ms = Date.parse(value ?? "");
  return Number.isFinite(ms) ? (
    <time dateTime={value}>{dates.format(ms)}</time>
  ) : (
    <>Not reported</>
  );
}

export function Health({ state }: { state: HealthState }) {
  const label = formatHealthLabel(state);
  return <span className={`pill health ${label.toLowerCase()}`}>{label}</span>;
}

export function Unavailable({ subject }: { subject: string }) {
  return <p className="empty">{subject} unavailable. Refresh to try again.</p>;
}
