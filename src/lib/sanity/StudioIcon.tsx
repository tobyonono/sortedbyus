import { useId } from "react";

/** The Sorted by Us circle mark for the Studio's workspace icon (same drawing as src/app/icon.svg): an apricot ball
 *  on espresso with its backwards-S channel cut out. */
export function StudioIcon() {
  const mask = `studio-mark-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden>
      <rect width="64" height="64" rx="12" fill="#2f2116" />
      <svg x="7" y="7" width="50" height="50" viewBox="0 0 34 34">
        <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="34" height="34">
          <circle cx="17" cy="17" r="17" fill="#fff" />
          <path d="M-2 9H22.37A5.035 4 0 0 1 22.37 17H14.315A5.035 4 0 0 0 14.315 25H36" fill="none" stroke="#000" strokeWidth="4" />
        </mask>
        <circle cx="17" cy="17" r="17" fill="#ffebd0" mask={`url(#${mask})`} />
      </svg>
    </svg>
  );
}
