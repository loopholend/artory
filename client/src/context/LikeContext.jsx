import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from './AuthContext';

const LikeContext = createContext(null);

export const normalizeLikeId = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val._id) return val._id.toString();
  if (typeof val.toString === 'function') return val.toString();
  return '';
};

export const getUniqueLikeIds = (likes) => {
  if (!Array.isArray(likes)) return [];
  const seen = new Set();
  for (const entry of likes) {
    const id = normalizeLikeId(entry);
    if (id && id !== 'me' && id !== '[object Object]') {
      seen.add(id);
    }
  }
  return Array.from(seen);
};

export const getUniqueLikeCount = (item) => {
  if (!item) return 0;
  if (Array.isArray(item.likes)) return getUniqueLikeIds(item.likes).length;
  if (typeof item.likes === 'number') return item.likes;
  if (typeof item.likesCount === 'number') return item.likesCount;
  return 0;
};

export const hasUserLiked = (item, userId) => {
  const uid = normalizeLikeId(userId);
  if (!item || !uid) return false;
  return getUniqueLikeIds(item.likes).includes(uid);
};

export function LikeProvider({ children }) {
  const { user } = useAuth();
  const userId = normalizeLikeId(user?._id);
  const [likeMap, setLikeMap] = useState({});
  const likeMapRef = useRef({});
  const inFlightRef = useRef(new Set());

  likeMapRef.current = likeMap;

  useEffect(() => {
    setLikeMap({});
    inFlightRef.current.clear();
  }, [userId]);

  const syncItems = useCallback((items, kind = 'artwork') => {
    if (!Array.isArray(items) || items.length === 0) return;
    setLikeMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const item of items) {
        const id = normalizeLikeId(item?._id);
        if (!id) continue;
        const key = `${kind}:${id}`;
        if (inFlightRef.current.has(key)) continue;
        const ids = getUniqueLikeIds(item.likes);
        const count = Array.isArray(item.likes) ? ids.length : getUniqueLikeCount(item);
        const liked = userId ? ids.includes(userId) : false;
        const current = next[key];
        if (!current || current.count !== count || current.liked !== liked) {
          next[key] = { liked, count, likes: ids };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [userId]);

  const syncItem = useCallback((item, kind = 'artwork') => {
    if (item?._id) syncItems([item], kind);
  }, [syncItems]);

  const getLikeState = useCallback((item, kind = 'artwork') => {
    const id = normalizeLikeId(item?._id);
    const key = id ? `${kind}:${id}` : '';
    if (key && likeMap[key]) {
      return likeMap[key];
    }
    const ids = getUniqueLikeIds(item?.likes);
    const count = Array.isArray(item?.likes) ? ids.length : getUniqueLikeCount(item);
    const liked = userId ? ids.includes(userId) : false;
    return { liked, count, likes: ids };
  }, [likeMap, userId]);

  const toggleLike = useCallback(async (item, kind = 'artwork', event) => {
    event?.stopPropagation?.();
    event?.preventDefault?.();

    const id = normalizeLikeId(item?._id);
    if (!id) return null;
    if (!userId) {
      toast.error('Please login to like');
      return null;
    }

    const key = `${kind}:${id}`;
    if (inFlightRef.current.has(key)) return likeMapRef.current[key] || null;

    const currentMapEntry = likeMapRef.current[key];
    const baseIds = currentMapEntry?.likes || getUniqueLikeIds(item?.likes);
    const prevLiked = currentMapEntry ? currentMapEntry.liked : hasUserLiked(item, userId);
    const prevCount = currentMapEntry ? currentMapEntry.count : getUniqueLikeCount(item);
    const prevState = { liked: prevLiked, count: prevCount, likes: baseIds };

    const optimisticLiked = !prevLiked;
    const optimisticIds = optimisticLiked
      ? Array.from(new Set([...baseIds, userId]))
      : baseIds.filter((x) => x !== userId);
    const optimisticCount = Math.max(0, prevCount + (optimisticLiked ? 1 : -1));
    const optimisticState = { liked: optimisticLiked, count: optimisticCount, likes: optimisticIds };

    inFlightRef.current.add(key);
    setLikeMap((prev) => ({ ...prev, [key]: optimisticState }));

    try {
      const endpoint = kind === 'comic' ? `/comics/${id}/like` : `/artwork/${id}/like`;
      const res = await api.post(endpoint);
      const serverLiked = Boolean(res.data?.liked);
      const serverCount = typeof res.data?.likes === 'number' ? res.data.likes : optimisticCount;
      const serverIds = Array.isArray(res.data?.likesIds)
        ? getUniqueLikeIds(res.data.likesIds)
        : (serverLiked
            ? Array.from(new Set([...baseIds, userId]))
            : baseIds.filter((x) => x !== userId));
      const confirmed = { liked: serverLiked, count: serverCount, likes: serverIds };
      setLikeMap((prev) => ({ ...prev, [key]: confirmed }));
      return confirmed;
    } catch (err) {
      setLikeMap((prev) => ({ ...prev, [key]: prevState }));
      toast.error(err?.response?.data?.message || 'Failed to update like');
      return null;
    } finally {
      inFlightRef.current.delete(key);
    }
  }, [userId]);

  return (
    <LikeContext.Provider value={{ getLikeState, syncItems, syncItem, toggleLike }}>
      {children}
    </LikeContext.Provider>
  );
}

export const useLikes = () => {
  const ctx = useContext(LikeContext);
  if (!ctx) {
    throw new Error('useLikes must be used inside LikeProvider');
  }
  return ctx;
};
