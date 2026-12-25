// The app's mark: a replay arrow around a play triangle
export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#1f1f24" />
      <path
        d="M17.5 22.5A18 18 0 1 1 14 33"
        fill="none"
        stroke="#4ade80"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M12.5 13.5v11.5h11.5"
        fill="none"
        stroke="#4ade80"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28 25.5v13a1.6 1.6 0 0 0 2.4 1.4l11-6.5a1.6 1.6 0 0 0 0-2.8l-11-6.5a1.6 1.6 0 0 0-2.4 1.4z"
        fill="#f4f4f5"
      />
    </svg>
  );
}
