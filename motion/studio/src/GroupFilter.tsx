/** "All" and one chip per group: filters the template picker and the Static library. */
export function GroupFilter({ groups, value, onChange, label }: { groups: string[]; value: string; onChange: (group: string) => void; label: string }) {
  return (
    <div className="fchips" role="radiogroup" aria-label={label}>
      {["", ...groups].map((g) => (
        <button key={g} role="radio" aria-checked={value === g} className={value === g ? "fchip is-on" : "fchip"} onClick={() => onChange(g)}>
          {g || "All"}
        </button>
      ))}
    </div>
  );
}

/** The groups a set of templates fall into, in the order they first appear. */
export const groupsOf = (items: { group?: string }[]) => [...new Set(items.map((t) => t.group).filter((g): g is string => !!g))];
