import { useEffect, useState } from "react";
import type { ImageItem, Platform } from "@pms/core";

export function ImageContent({ item, platform, projectId }: { item: ImageItem; platform: Platform; projectId: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    platform.assetStore.assetUrl(projectId, item.assetHash, item.assetExt).then((resolved) => {
      if (cancelled) return;
      objectUrl = resolved;
      setUrl(resolved);
    });
    return () => {
      cancelled = true;
      if (objectUrl?.startsWith("blob:")) URL.revokeObjectURL(objectUrl);
    };
  }, [platform, projectId, item.assetHash, item.assetExt]);

  if (!url) {
    return <div style={{ width: "100%", height: "100%", background: "var(--pms-surface-2)" }} />;
  }
  return (
    <img
      src={url}
      draggable={false}
      alt=""
      style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit", display: "block" }}
    />
  );
}
