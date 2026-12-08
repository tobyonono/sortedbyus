// "New composition": pick a template. Each card plays a small live preview of the template with its
// default content, says what it is for in a line, and how long it runs. The same grid is the first thing
// you see in an empty library.
import { useState } from "react";
import { Modal } from "./Modal";
import { compositionSource } from "../../engine";
import { GroupFilter, groupsOf } from "./GroupFilter";
import { PlayablePreview } from "./PlayablePreview";
import { TEMPLATES } from "./templates";

const GROUPS = groupsOf(TEMPLATES);

export function TemplateGrid({ onPick, onPickReel }: { onPick: (templateId: string) => void; onPickReel?: () => void }) {
  const [group, setGroup] = useState("");
  return (
    <>
      <div className="template-filter">
        <GroupFilter groups={GROUPS} value={group} onChange={setGroup} label="Show templates for" />
      </div>
      <div className="template-grid">
        {TEMPLATES.filter((t) => !group || t.group === group).map((t) => {
          const playable = compositionSource(t, t.defaults)("portrait", t.defaults.fps);
          const seconds = Math.round(playable.frames() / playable.fps);
          return (
            <button key={t.id} className="template-card" onClick={() => onPick(t.id)}>
              <PlayablePreview className="template-preview" playable={playable} width={288} fluid />
              <span className="template-title">
                <span className="template-name">{t.name}</span>
                {t.group && <span className="tag">{t.group}</span>}
              </span>
              <span className="template-desc">{t.summary ?? t.description}</span>
              <span className="template-meta">{[`${seconds} s`, /loops/i.test(t.description) ? "Loops" : ""].filter(Boolean).join(" · ")}</span>
            </button>
          );
        })}
        {onPickReel && !group && (
          <button className="template-card" onClick={onPickReel}>
            <span className="template-preview reel-card" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className="template-title">
              <span className="template-name">Reel</span>
              <span className="tag">Longer video</span>
            </span>
            <span className="template-desc">Compositions in order, with transitions between them.</span>
          </button>
        )}
      </div>
    </>
  );
}

export function NewComposition({ onPick, onPickReel, onClose }: { onPick: (templateId: string) => void; onPickReel?: () => void; onClose: () => void }) {
  return (
    <Modal className="new-comp" label="New composition" onClose={onClose}>
      <header className="modal-head">
        <h2>New</h2>
        <button className="btn ghost small" onClick={onClose}>
          Close
        </button>
      </header>
      <TemplateGrid onPick={onPick} onPickReel={onPickReel} />
    </Modal>
  );
}
