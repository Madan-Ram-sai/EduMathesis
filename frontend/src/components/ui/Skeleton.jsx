/** Shimmering placeholder block used inside content-shaped skeletons. */
export function SkeletonBlock({ className = "", style }) {
  return <span className={`skel-block ${className}`.trim()} style={style} aria-hidden="true" />;
}

/**
 * Content-shaped loading placeholder. Pairs with `.reveal-card` / `.reveal-media` / `.reveal-copy`
 * on the loaded content so the page resolves in the same visual order as the skeleton.
 */
export default function SkeletonCard({ variant = "community" }) {
  if (variant === "detail") {
    return (
      <div className="community-page" aria-hidden="true">
        <div className="glass skel-card skel-detail">
          <SkeletonBlock style={{ width: 92, height: 12 }} />
          <SkeletonBlock style={{ width: "42%", height: 44, borderRadius: 16 }} />
          <SkeletonBlock style={{ width: "78%", height: 14 }} />
          <SkeletonBlock style={{ width: "56%", height: 14 }} />
        </div>
        <div className="skel-tabs">
          <SkeletonBlock />
          <SkeletonBlock />
          <SkeletonBlock />
          <SkeletonBlock />
        </div>
        <div className="grid">
          <SkeletonCard variant="content" />
          <SkeletonCard variant="content" />
        </div>
      </div>
    );
  }

  if (variant === "person") {
    return (
      <div className="glass skel-card skel-person" aria-hidden="true">
        <div className="skel-row">
          <SkeletonBlock className="skel-avatar" />
          <div className="skel-lines">
            <SkeletonBlock style={{ width: "64%", height: 14 }} />
            <SkeletonBlock style={{ width: "38%", height: 11 }} />
            <SkeletonBlock style={{ width: "84%", height: 11 }} />
          </div>
        </div>
        <SkeletonBlock style={{ height: 40, borderRadius: 14, marginTop: "auto" }} />
      </div>
    );
  }

  if (variant === "content") {
    return (
      <div className="glass skel-card skel-content" aria-hidden="true">
        <div className="skel-row">
          <SkeletonBlock className="skel-avatar" style={{ width: 42, height: 42 }} />
          <div className="skel-lines">
            <SkeletonBlock style={{ width: "34%", height: 12 }} />
            <SkeletonBlock style={{ width: "54%", height: 10 }} />
          </div>
        </div>
        <SkeletonBlock style={{ width: "66%", height: 20 }} />
        <SkeletonBlock style={{ width: "96%", height: 12 }} />
        <SkeletonBlock style={{ width: "72%", height: 12 }} />
        <SkeletonBlock style={{ width: "100%", height: 122, borderRadius: 18, marginTop: 4 }} />
      </div>
    );
  }

  return (
    <div className="glass skel-card skel-community" aria-hidden="true">
      <SkeletonBlock className="skel-icon" />
      <SkeletonBlock style={{ width: "58%", height: 22, marginTop: 2 }} />
      <SkeletonBlock style={{ width: "94%", height: 12 }} />
      <SkeletonBlock style={{ width: "76%", height: 12 }} />
      <div className="skel-card-foot">
        <SkeletonBlock style={{ width: 72, height: 10 }} />
        <SkeletonBlock style={{ width: 92, height: 10 }} />
      </div>
      <SkeletonBlock style={{ width: 132, height: 14, marginTop: 2 }} />
    </div>
  );
}
