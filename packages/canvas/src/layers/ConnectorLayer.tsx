import type { Connector, Item } from "@pms/core";
import { anchorPoint } from "../geometry";
import type { Viewport } from "../geometry";
import type { PendingConnector } from "../types";

export function ConnectorLayer({
  connectors,
  items,
  pendingConnector,
  viewport,
}: {
  connectors: Connector[];
  items: Item[];
  pendingConnector: PendingConnector | null;
  viewport: Viewport;
}) {
  const byId = new Map(items.map((i) => [i.id, i]));

  return (
    <svg
      style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}
      width="100%"
      height="100%"
    >
      <defs>
        {/* One marker per connector (rather than a shared marker relying on
            the still-inconsistently-supported context-stroke keyword) so
            each arrowhead reliably matches its line's color. */}
        {connectors.map((c) => (
          <marker key={c.id} id={`pms-arrow-${c.id}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill={c.color} />
          </marker>
        ))}
      </defs>
      <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
        {connectors.map((c) => {
          const from = byId.get(c.fromId);
          const to = byId.get(c.toId);
          if (!from || !to) return null;
          const p1 = anchorPoint(from, c.fromAnchor);
          const p2 = anchorPoint(to, c.toAnchor);
          return (
            <line
              key={c.id}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={c.color}
              strokeWidth={2 / viewport.scale}
              markerEnd={`url(#pms-arrow-${c.id})`}
            />
          );
        })}
        {pendingConnector &&
          (() => {
            const from = byId.get(pendingConnector.fromId);
            if (!from) return null;
            const p1 = anchorPoint(from, pendingConnector.fromAnchor);
            return (
              <line
                x1={p1.x}
                y1={p1.y}
                x2={pendingConnector.cursor.x}
                y2={pendingConnector.cursor.y}
                stroke="var(--pms-accent, #4f46e5)"
                strokeWidth={2 / viewport.scale}
                strokeDasharray={`${6 / viewport.scale} ${4 / viewport.scale}`}
              />
            );
          })()}
      </g>
    </svg>
  );
}
