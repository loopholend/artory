import React, { useState, useEffect } from 'react';
import { X, Heart, MessageCircle, Share2, ZoomIn, ZoomOut, Trash2, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useLikes } from '../context/LikeContext';
import ReportButton from './ReportButton';

const API_BASE = import.meta.env.VITE_API_URL?.replace('/api','') || 'http://localhost:5000';

export default function ImageViewerModal({ isOpen, onClose, artwork, reportTargetType = 'artwork', onDeleted }) {
  const [zoom, setZoom] = useState(1);
  const [comment, setComment] = useState('');
  const [imageIndex, setImageIndex] = useState(0);
  const [fullArtwork, setFullArtwork] = useState(artwork);
  const [comments, setComments] = useState(artwork?.comments || []);
  const { user } = useAuth();
  const { getLikeState, syncItem, toggleLike } = useLikes();
  const navigate = useNavigate();
  const targetKind = reportTargetType === 'comic' ? 'comic' : 'artwork';

  // Hide the top navigation bar while the modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('modal-open');
    } else {
      document.body.classList.remove('modal-open');
    }
    return () => {
      document.body.classList.remove('modal-open');
    };
  }, [isOpen]);

  useEffect(() => {
    setImageIndex(0);
    setZoom(1);
    setComment('');
    setFullArtwork(artwork || null);
    setComments(Array.isArray(artwork?.comments) ? artwork.comments : []);

    if (!isOpen || !artwork?._id) return;
    syncItem(artwork, targetKind);

    let cancelled = false;
    const detailUrl = targetKind === 'comic' ? `/comics/${artwork._id}` : `/artwork/${artwork._id}`;
    api.get(detailUrl)
      .then((res) => {
        if (cancelled || !res.data) return;
        setFullArtwork(res.data);
        if (Array.isArray(res.data.comments)) {
          setComments(res.data.comments);
        }
        syncItem(res.data, targetKind);
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [isOpen, artwork?._id, targetKind, syncItem]);

  if (!isOpen || !artwork) return null;

  const activeItem = fullArtwork || artwork;
  const artistObj = activeItem.artist || activeItem.creator || artwork.artist || artwork.creator;
  const artistId = artistObj?._id || artistObj;
  const canDelete = (reportTargetType === 'artwork' || reportTargetType === 'comic')
    && (artistId?.toString() === user?._id?.toString() || user?.role === 'admin');

  const images = activeItem?.images && activeItem.images.length > 0
    ? activeItem.images.map(img => img.startsWith('http') ? img : `${API_BASE}${img}`)
    : (activeItem?.imageUrl
        ? [activeItem.imageUrl.startsWith('http') ? activeItem.imageUrl : `${API_BASE}${activeItem.imageUrl}`]
        : (activeItem?.coverImage
            ? [activeItem.coverImage.startsWith('http') ? activeItem.coverImage : `${API_BASE}${activeItem.coverImage}`]
            : []));

  const currentImgSrc = images[imageIndex] || images[0];

  const artistImg = artistObj?.profileImage
    ? (artistObj.profileImage.startsWith('http') ? artistObj.profileImage : `${API_BASE}${artistObj.profileImage}`)
    : null;

  const { liked, count: likeCount } = getLikeState(activeItem, targetKind);

  const handleLike = async () => {
    await toggleLike(activeItem, targetKind);
  };

  const handleShare = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    toast.success('Link copied!');
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    if (targetKind === 'comic') {
      toast.error('Comments are only available on artworks');
      return;
    }
    try {
      const res = await api.post(`/artwork/${activeItem._id}/comment`, { content: comment });
      setComments(prev => [...prev, res.data]);
      setComment('');
    } catch (err) {
      toast.error('Failed to comment');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this post?')) return;
    try {
      if (reportTargetType === 'comic') {
        await api.delete(`/comics/${activeItem._id}`);
      } else {
        await api.delete(`/artwork/${activeItem._id}`);
      }
      toast.success('Post deleted');
      onDeleted?.(activeItem._id);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete post');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-xl p-2 sm:p-4 md:p-8 animate-fade-in">
      <button onClick={onClose} className="fixed sm:absolute top-3 right-3 sm:top-4 sm:right-4 text-white/80 hover:text-white p-2 bg-dark-card/90 border border-white/15 rounded-full z-[70] transition-all hover:scale-110">
        <X size={22} />
      </button>

      <div className="flex flex-col md:flex-row w-full max-w-7xl h-[92vh] md:h-full max-h-[92vh] md:max-h-[90vh] bg-dark-card/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.6)] relative border border-white/5">
        {/* Left Side: Image with Zoom Controls */}
        <div className="h-[36vh] sm:h-[42vh] md:h-auto md:flex-1 bg-black/30 relative flex items-center justify-center overflow-hidden shrink-0 group">
          <div className="absolute top-3 left-3 sm:top-6 sm:left-6 flex gap-1.5 sm:gap-2 z-10 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all duration-300 md:transform md:translate-y-2 md:group-hover:translate-y-0">
            <button onClick={() => setZoom(z => Math.min(z + 0.25, 3))} className="p-2.5 bg-dark-card/80 text-white rounded-xl hover:bg-primary transition-colors backdrop-blur-md border border-white/10">
              <ZoomIn size={18} />
            </button>
            <button onClick={() => setZoom(z => Math.max(z - 0.25, 0.5))} className="p-2.5 bg-dark-card/80 text-white rounded-xl hover:bg-primary transition-colors backdrop-blur-md border border-white/10">
              <ZoomOut size={18} />
            </button>
            <button onClick={() => setZoom(1)} className="p-2.5 bg-dark-card/80 text-white rounded-xl hover:bg-primary transition-colors backdrop-blur-md border border-white/10 text-[10px] font-black px-3">
              RESET
            </button>
          </div>
          
          <div className="w-full h-full overflow-auto flex items-center justify-center p-4 hide-scrollbar relative">
            {images.length > 1 && (
              <>
                <button 
                  onClick={(e) => { e.stopPropagation(); setImageIndex(i => (i === 0 ? images.length - 1 : i - 1)); }} 
                  className="absolute left-4 z-20 p-2 bg-black/50 hover:bg-primary text-white rounded-full backdrop-blur-md transition-colors"
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                </button>
                <button 
                  onClick={(e) => { e.stopPropagation(); setImageIndex(i => (i === images.length - 1 ? 0 : i + 1)); }} 
                  className="absolute right-4 z-20 p-2 bg-black/50 hover:bg-primary text-white rounded-full backdrop-blur-md transition-colors"
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                </button>
                <div className="absolute bottom-4 flex gap-1.5 z-20 bg-black/40 px-3 py-1.5 rounded-full backdrop-blur-md">
                  {images.map((_, i) => (
                    <div key={i} className={`w-2 h-2 rounded-full transition-colors ${i === imageIndex ? 'bg-primary' : 'bg-white/50'}`} />
                  ))}
                </div>
              </>
            )}
            <img 
              src={currentImgSrc} 
              alt={activeItem.title} 
              className="max-w-full max-h-full object-contain transition-transform duration-300 ease-out shadow-2xl"
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
              draggable="false"
            />
          </div>
        </div>

        {/* Right Side: Details & Comments */}
        <div className="w-full md:w-[420px] bg-dark-card flex flex-col flex-1 min-h-0 md:h-full border-t md:border-t-0 md:border-l border-dark-border/40">
          {/* Header */}
          <div className="p-4 sm:p-6 border-b border-dark-border/40 bg-surface/20 shrink-0">
            <div
              className="flex items-center gap-3 mb-3 sm:mb-5 cursor-pointer group rounded-2xl p-2 -mx-2 hover:bg-primary/5 transition-all duration-300"
              onClick={() => { if (artistId) { onClose(); navigate(`/profile/${artistId}`); } }}
              title="View artist profile"
            >
              <div className="relative shrink-0">
                {artistImg ? (
                  <img src={artistImg} className="w-10 h-10 sm:w-11 sm:h-11 rounded-full ring-2 ring-primary/20 group-hover:ring-primary transition-all object-cover" alt="" />
                ) : (
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-primary/20 flex items-center justify-center text-base sm:text-lg font-black text-primary group-hover:ring-2 group-hover:ring-primary transition-all border border-primary/30">
                    {artistObj?.username?.[0]?.toUpperCase() || 'A'}
                  </div>
                )}
                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-dark-card" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-white text-sm sm:text-base group-hover:text-primary transition-colors truncate">{artistObj?.username || 'Artist'}</h3>
                <p className="text-[11px] text-gray-500 font-medium uppercase tracking-wider">{new Date(activeItem.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-wider opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all duration-300 shrink-0">
                <ExternalLink size={11} />
                Profile
              </div>
            </div>
            
            <h2 className="text-lg sm:text-xl font-black text-white mb-1 sm:mb-2 leading-tight">{activeItem.title}</h2>
            {activeItem.description && <p className="text-xs sm:text-sm text-gray-400 leading-relaxed line-clamp-2 sm:line-clamp-3">{activeItem.description}</p>}
          </div>

          {/* Action Bar */}
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-dark-border/40 flex items-center justify-between bg-surface/10 shrink-0">
            <div className="flex gap-6">
              <button onClick={handleLike} className={`flex flex-col items-center gap-1 transition-all ${liked ? 'text-primary scale-110' : 'text-gray-500 hover:text-white'}`}>
                <Heart size={20} fill={liked ? 'currentColor' : 'none'} className="transition-transform active:scale-150" />
                <span className="text-[10px] font-bold">{likeCount}</span>
              </button>
              <div className="flex flex-col items-center gap-1 text-gray-500 hover:text-white transition-colors cursor-pointer">
                <MessageCircle size={20} />
                <span className="text-[10px] font-bold">{comments.length}</span>
              </div>
              <button onClick={handleShare} className="flex flex-col items-center gap-1 text-gray-500 hover:text-white transition-colors">
                <Share2 size={20} />
                <span className="text-[10px] font-bold uppercase tracking-tighter">Share</span>
              </button>
            </div>
            {canDelete && (
              <button onClick={handleDelete} className="p-2 text-red-500/70 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all" title="Delete Artwork">
                <Trash2 size={20} />
              </button>
            )}
          </div>
          
          <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-surface/5 shrink-0">
            <ReportButton targetType={reportTargetType} targetId={activeItem._id} compact />
          </div>

          {/* Comments Section */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 custom-scrollbar bg-dark/20">
            {comments.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center opacity-40">
                <div className="w-16 h-16 rounded-3xl bg-surface flex items-center justify-center mb-4">
                  <MessageCircle size={32} />
                </div>
                <p className="text-sm font-bold text-white">No comments yet</p>
                <p className="text-xs text-gray-400 mt-1">Start the conversation!</p>
              </div>
            ) : (
              comments.map(c => (
                <div key={c._id || Math.random()} className="flex gap-3 group/comment">
                  <div className="w-9 h-9 rounded-full bg-surface border border-dark-border/50 flex-shrink-0 flex items-center justify-center text-xs font-black text-primary overflow-hidden">
                    {c.author?.profileImage ? <img src={c.author.profileImage.startsWith('http') ? c.author.profileImage : `${API_BASE}${c.author.profileImage}`} className="w-full h-full object-cover" alt="" /> : (c.author?.username?.[0]?.toUpperCase() || 'U')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="bg-surface/50 p-3 rounded-2xl rounded-tl-none border border-dark-border/30 group-hover/comment:border-primary/20 transition-colors">
                      <span className="font-bold text-primary text-[13px] block mb-0.5 cursor-pointer hover:underline" onClick={() => { onClose(); navigate(`/profile/${c.author?._id}`); }}>
                        {c.author?.username}
                      </span>
                      <p className="text-sm text-gray-300 leading-relaxed">{c.content}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Comment Input */}
          <div className="p-4 sm:p-6 border-t border-dark-border/40 bg-surface/20 shrink-0">
            <form onSubmit={handleComment} className="flex gap-2 sm:gap-3">
              <input 
                value={comment} 
                onChange={e => setComment(e.target.value)} 
                placeholder="Write a comment..." 
                className="w-full min-w-0 bg-dark/50 border border-dark-border/50 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary/50 transition-all" 
              />
              <button type="submit" disabled={!comment.trim()} className="bg-gradient-to-r from-primary to-accent text-white font-bold px-4 sm:px-5 py-2 rounded-xl text-sm shrink-0 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-primary/20 active:scale-95 transition-all">
                Post
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
