import { useCallback, useEffect, useState } from "react";
import { leaveCommunity } from "../api/communities";
import { listMutedCommunities, muteCommunity, unmuteCommunity } from "../api/notifications";
import { msg } from "../api/http";
import { useToast } from "../context/ToastContext";

export function useCommunityActions({ onLeft, onError } = {}) {
  const toast = useToast();
  const [mutedCommunityIds, setMutedCommunityIds] = useState(() => new Set());
  const [mutingCommunityId, setMutingCommunityId] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [menuState, setMenuState] = useState(null);
  const [confirmCommunity, setConfirmCommunity] = useState(null);

  useEffect(() => {
    let active = true;
    listMutedCommunities()
      .then((res) => active && setMutedCommunityIds(new Set(res.communityIds || [])))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const reportError = useCallback(
    (error) => {
      const text = msg(error);
      if (onError) onError(text);
      else toast.err(text);
    },
    [onError, toast],
  );

  const closeMenu = useCallback(() => {
    setMenuState(null);
  }, []);

  const openContextMenu = useCallback((event, community, options = {}) => {
    event.preventDefault();
    event.stopPropagation();
    setMenuState({
      community,
      canLeave: options.canLeave ?? true,
      x: event.clientX,
      y: event.clientY,
      triggerEl: event.currentTarget,
    });
  }, []);

  const handleContextKeyDown = useCallback((event, community, options = {}) => {
    const isMenuKey = event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
    if (!isMenuKey) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState({
      community,
      canLeave: options.canLeave ?? true,
      x: rect.left + Math.min(rect.width * 0.5, 140),
      y: rect.bottom,
      triggerEl: event.currentTarget,
    });
  }, []);

  const toggleCommunityMute = useCallback(
    async (community) => {
      if (!community || mutingCommunityId) return;
      const communityId = community.id;
      const currentlyMuted = mutedCommunityIds.has(communityId);
      setMutingCommunityId(communityId);
      if (onError) onError("");
      try {
        if (currentlyMuted) {
          await unmuteCommunity(communityId);
          setMutedCommunityIds((prev) => {
            const next = new Set(prev);
            next.delete(communityId);
            return next;
          });
          toast.ok(`Notifications unmuted for ${community.name}`);
        } else {
          await muteCommunity(communityId);
          setMutedCommunityIds((prev) => new Set(prev).add(communityId));
          toast.ok(`Notifications muted for ${community.name}`);
        }
      } catch (error) {
        reportError(error);
      } finally {
        setMutingCommunityId("");
      }
    },
    [mutedCommunityIds, mutingCommunityId, onError, reportError, toast],
  );

  const requestLeave = useCallback((community) => {
    if (!community) return;
    setMenuState(null);
    setConfirmCommunity(community);
  }, []);

  const cancelLeave = useCallback(() => {
    if (!leaving) setConfirmCommunity(null);
  }, [leaving]);

  const confirmLeave = useCallback(async () => {
    if (!confirmCommunity || leaving) return;
    const target = confirmCommunity;
    setLeaving(true);
    if (onError) onError("");
    try {
      await leaveCommunity(target.id);
      setConfirmCommunity(null);
      setMutedCommunityIds((prev) => {
        if (!prev.has(target.id)) return prev;
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
      toast.ok(`Left ${target.name}`);
      onLeft?.(target);
    } catch (error) {
      setConfirmCommunity(null);
      reportError(error);
    } finally {
      setLeaving(false);
    }
  }, [confirmCommunity, leaving, onError, onLeft, reportError, toast]);

  return {
    mutedCommunityIds,
    mutingCommunityId,
    leaving,
    menuState,
    confirmCommunity,
    closeMenu,
    openContextMenu,
    handleContextKeyDown,
    toggleCommunityMute,
    requestLeave,
    cancelLeave,
    confirmLeave,
  };
}
