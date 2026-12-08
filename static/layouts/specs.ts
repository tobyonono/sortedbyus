// The layout files (controls + defaults) for everything the Static studio can make. Read by the Sanity
// schema, which doesn't need the drawing code.
import brandLine from "./brand-line/layout.json";
import closingPhrase from "./closing-phrase/layout.json";
import decemberGuide from "./december-guide/layout.json";
import delivered from "./delivered/layout.json";
import goodToKnow from "./good-to-know/layout.json";
import photoRequest from "./photo-request/layout.json";
import recentlySorted from "./recently-sorted/layout.json";
import requestSorted from "./request-sorted/layout.json";

export const LAYOUT_SPECS = [brandLine, requestSorted, photoRequest, delivered, recentlySorted, goodToKnow, closingPhrase, decemberGuide];
