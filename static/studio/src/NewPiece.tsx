// "New": pick a layout. Each card shows the layout with its starting content, what it is for, and the
// shapes it comes in. The same grid is the first thing you see in an empty library.
import { useState } from "react";
import { GroupFilter } from "../../../motion/studio/src/GroupFilter";
import { Modal } from "../../../motion/studio/src/Modal";
import { SIZES } from "../../engine";
import { GROUPS, LAYOUTS } from "./layouts";
import { PageCanvas } from "./Stage";

export function LayoutGrid({ onPick }: { onPick: (layoutId: string) => void }) {
  const [group, setGroup] = useState("");
  return (
    <>
      <div className="template-filter">
        <GroupFilter groups={GROUPS} value={group} onChange={setGroup} label="Show layouts for" />
      </div>
      <div className="template-grid">
        {LAYOUTS.filter((l) => !group || l.group === group).map((l) => {
          const pages = l.pages(l.defaults).length;
          return (
            <button key={l.id} className="template-card" onClick={() => onPick(l.id)}>
              <span className="template-preview static-preview">
                <PageCanvas layout={l} data={l.defaults} page={0} across={440} fadeIn />
              </span>
              <span className="template-title">
                <span className="template-name">{l.name}</span>
                {l.group && <span className="tag">{l.group}</span>}
              </span>
              <span className="template-desc">{l.summary ?? l.description}</span>
              <span className="template-meta">{[...l.formats.map((f) => SIZES[f].label), pages > 1 ? `${pages} pages` : ""].filter(Boolean).join(" · ")}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function NewPiece({ onPick, onClose }: { onPick: (layoutId: string) => void; onClose: () => void }) {
  return (
    <Modal className="new-comp" label="New piece" onClose={onClose}>
      <header className="modal-head">
        <h2>New</h2>
        <button className="btn ghost small" onClick={onClose}>
          Close
        </button>
      </header>
      <LayoutGrid onPick={onPick} />
    </Modal>
  );
}
