import { useEffect, useState } from "react";
import type { ProjectDoc } from "@pms/core";

/**
 * Re-renders the calling component whenever items/strokes/connectors change
 * in the doc — including changes from undo/redo or a remote update, not
 * just edits made through this component.
 */
export function useDocSync(doc: ProjectDoc): void {
  const [, setTick] = useState(0);
  useEffect(() => doc.observe(() => setTick((t) => t + 1)), [doc]);
}
