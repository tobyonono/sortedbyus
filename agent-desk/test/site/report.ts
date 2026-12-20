// Prints how each question does. npm run desk:report            the tuning set
//                                npm run desk:report -- held-out  the set that's never tuned on
import { HELD_OUT, TUNING } from "./questions.ts";
import { score } from "./score.ts";

const heldOut = process.argv.includes("held-out");
const s = await score(heldOut ? HELD_OUT : TUNING);
for (const r of s.rows) {
  const good = r.known ? r.first : !r.invented;
  if (good && !process.argv.includes("all")) continue;
  console.log(`${r.known ? (r.shown ? "~" : "✗") : "✗"} ${r.question}  [${r.result}]\n    ${r.top.join("\n    ") || "nothing"}`);
}
console.log(`\n${heldOut ? "Held-out" : "Tuning"} set. Right answer first: ${s.first}/${s.known}. Right answer shown: ${s.shown}/${s.known}. Wrong answer given as fact: ${s.misled}. Claimed to know what we don't say: ${s.invented}/${s.unknown}.`);
