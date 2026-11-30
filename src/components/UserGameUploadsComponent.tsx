import React, { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  addDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { AlertCircle, Check, Gamepad2, Loader2, XCircle, Trash2 } from 'lucide-react';
import { AUTHORIZED_ADMIN_EMAIL } from '../services/centralContentService';

export function UserGameUploadsComponent({
  showToast,
  onStatsChange,
}: {
  showToast: (msg: string) => void;
  onStatsChange?: (stats: { total: number; pending: number; approved: number; rejected: number }) => void;
}) {
  const [uploads, setUploads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [pendingDeleteSubmission, setPendingDeleteSubmission] = useState<{
    id: string;
    title: string;
    userEmail?: string;
  } | null>(null);
  const [isDeletingSubmission, setIsDeletingSubmission] = useState(false);

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setUploads([]);
      setLoading(false);
      return;
    }

    const isAdmin = currentUser.email === AUTHORIZED_ADMIN_EMAIL;
    const q = isAdmin
      ? query(collection(db, 'user_uploaded_games'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'user_uploaded_games'), where('userId', '==', currentUser.uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: any[] = [];
        snapshot.forEach((docSnap) => list.push({ id: docSnap.id, ...docSnap.data() }));
        setUploads(list);
        const counts = list.reduce(
          (acc, item) => {
            if (item.status === 'pending') acc.pending += 1;
            else if (item.status === 'approved') acc.approved += 1;
            else if (item.status === 'rejected') acc.rejected += 1;
            return acc;
          },
          { total: list.length, pending: 0, approved: 0, rejected: 0 }
        );
        onStatsChange?.(counts);
        setLoading(false);
      },
      (err) => {
        console.warn('[UserGameUploads] Snapshot notice:', err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [onStatsChange]);

  const handleAction = async (game: any, action: 'approved' | 'rejected' | 'unpublished') => {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.email !== AUTHORIZED_ADMIN_EMAIL) {
      showToast('Admin authorization required to moderate user games.');
      return;
    }
    if (processingId === game.id) return;
    setProcessingId(game.id);

    try {
      const docRef = doc(db, 'user_uploaded_games', game.id);
      await updateDoc(docRef, { status: action });

      if (action === 'approved') {
        const resolvedUrl = (game.gameUrl || game.url || game.link || '').trim();
        const resolvedThumb = (game.thumbnailUrl || game.thumbnail || game.image || '').trim();
        await addDoc(collection(db, 'king_games'), {
          title: (game.title || 'User Submitted Game').trim(),
          name: (game.title || 'User Submitted Game').trim(),
          description: game.description || 'User submitted HTML5 game',
          url: resolvedUrl,
          link: resolvedUrl,
          thumbnail: resolvedThumb,
          image: resolvedThumb,
          category: game.category || 'Action',
          source: 'User Submission',
          status: 'approved',
          publicationStatus: 'published',
          approved: true,
          isApproved: true,
          published: true,
          isUserGame: true,
          sourceUploadId: game.id,
          submittedByUid: game.userId,
          approvedAt: serverTimestamp(),
          createdAt: new Date().toISOString(),
          rating: 4.8,
          plays: '1.0K Plays',
        });
      }

      if (game.userId) {
        await addDoc(collection(db, 'user_notifications'), {
          userId: game.userId,
          title:
            action === 'approved'
              ? 'Game Approved!'
              : action === 'unpublished'
              ? 'Game Unpublished'
              : 'Game Rejected',
          message:
            action === 'approved'
              ? `Your game ${game.title} is now live!`
              : action === 'unpublished'
              ? `Your game ${game.title} was unpublished by an admin.`
              : 'Your game was rejected. Check submission guidelines.',
          type: 'game_status_update',
          gameId: game.id,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      showToast(`User game ${action} successfully!`);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Action failed.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteSubmission = async (gameId: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.email !== AUTHORIZED_ADMIN_EMAIL) {
      showToast('Admin authorization required to delete submissions.');
      return false;
    }
    try {
      await deleteDoc(doc(db, 'user_uploaded_games', gameId));
      showToast('Submission removed.');
      return true;
    } catch (err: any) {
      showToast(err?.message || 'Could not remove submission.');
      return false;
    }
  };

  const confirmDeleteSubmission = async () => {
    if (!pendingDeleteSubmission || isDeletingSubmission) return;
    setIsDeletingSubmission(true);
    try {
      const deleted = await handleDeleteSubmission(pendingDeleteSubmission.id);
      if (deleted) {
        setPendingDeleteSubmission(null);
      }
    } finally {
      setIsDeletingSubmission(false);
    }
  };

  if (loading) return <div className="p-4 text-white text-xs">Loading user game submissions...</div>;

  const counts = uploads.reduce((acc, g) => {
    acc[g.status as string] = (acc[g.status as string] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const getStatusBadgeClass = (status: string) =>
    status === 'pending'
      ? 'bg-amber-900/80 text-amber-200 border border-amber-500/30'
      : status === 'approved'
      ? 'bg-emerald-900/80 text-emerald-200 border border-emerald-500/30'
      : 'bg-red-900/80 text-red-200 border border-red-500/30';

  return (
    <div className="w-full p-4 bg-[#080d1a] border border-blue-500/25 shadow-[0_0_24px_rgba(37,99,235,0.1)] rounded-2xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-800/90">
        <h3 className="text-sm font-black text-blue-300 uppercase tracking-wider">
          User Game Submissions ({uploads.length})
        </h3>
        <div className="flex flex-wrap gap-3 text-xs text-slate-400">
          <span className="text-amber-400 font-semibold">Pending: {counts.pending || 0}</span>
          <span className="text-emerald-400 font-semibold">Approved: {counts.approved || 0}</span>
          <span className="text-rose-400 font-semibold">Rejected: {counts.rejected || 0}</span>
        </div>
      </div>

      {uploads.length === 0 ? (
        <div className="text-xs text-slate-400 py-4 text-center bg-[#040711] border border-slate-800 rounded-xl">
          No user-submitted games yet.
        </div>
      ) : (
        <>
          {/* Mobile Card Layout (Prevents Horizontal Page Overflow) */}
          <div className="md:hidden space-y-2.5">
            {uploads.map((g) => {
              const title = g.title || 'User Submitted Game';
              const isBusy = processingId === g.id || isDeletingSubmission;
              return (
                <div
                  key={g.id}
                  className="p-3 bg-[#040711] border border-slate-800/90 rounded-xl space-y-2.5 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    {g.thumbnailUrl ? (
                      <img
                        src={g.thumbnailUrl}
                        alt={title}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 bg-slate-900 border border-slate-800"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 text-blue-400">
                        <Gamepad2 className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-white break-words">{title}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${getStatusBadgeClass(
                            g.status
                          )}`}
                        >
                          {g.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 break-all">
                        {g.userEmail || 'Unknown user'}
                      </div>
                      <div className="text-[10px] text-blue-300 font-medium">
                        Category: {g.category || 'General'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                    {g.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAction(g, 'approved')}
                        className="flex-1 min-h-[38px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    )}
                    {g.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAction(g, 'rejected')}
                        className="flex-1 min-h-[38px] px-3 py-1.5 bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        setPendingDeleteSubmission({
                          id: g.id,
                          title,
                          userEmail: g.userEmail,
                        })
                      }
                      aria-label={`Delete submission ${title}`}
                      className="min-h-[38px] px-3 py-1.5 bg-rose-950/60 hover:bg-rose-900 border border-rose-500/35 text-rose-300 text-xs font-bold rounded-lg flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table Layout */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs text-white">
              <thead className="text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="p-2">Game</th>
                  <th className="p-2">User Email</th>
                  <th className="p-2">Category</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {uploads.map((g) => {
                  const title = g.title || 'User Submitted Game';
                  const isBusy = processingId === g.id || isDeletingSubmission;
                  return (
                    <tr key={g.id} className="border-b border-slate-800/80">
                      <td className="p-2 flex items-center gap-2">
                        {g.thumbnailUrl && (
                          <img src={g.thumbnailUrl} alt={title} className="w-10 h-10 rounded-lg object-cover" />
                        )}
                        <span className="font-bold">{title}</span>
                      </td>
                      <td className="p-2 text-slate-300">{g.userEmail}</td>
                      <td className="p-2 text-slate-300">{g.category}</td>
                      <td className="p-2">
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${getStatusBadgeClass(g.status)}`}>
                          {g.status}
                        </span>
                      </td>
                      <td className="p-2">
                        <div className="flex gap-1.5">
                          {g.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAction(g, 'approved')}
                              title="Approve"
                              aria-label={`Approve ${title}`}
                              className="p-1.5 bg-emerald-600 rounded-lg hover:bg-emerald-500 cursor-pointer disabled:opacity-40"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {g.status === 'pending' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAction(g, 'rejected')}
                              title="Reject"
                              aria-label={`Reject ${title}`}
                              className="p-1.5 bg-red-600 rounded-lg hover:bg-red-500 cursor-pointer disabled:opacity-40"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setPendingDeleteSubmission({
                                id: g.id,
                                title,
                                userEmail: g.userEmail,
                              })
                            }
                            title="Delete Submission"
                            aria-label={`Delete submission ${title}`}
                            className="p-1.5 bg-zinc-800 hover:bg-rose-700 rounded-lg cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* In-App Confirmation Dialog for User Game Submission Deletion */}
      {pendingDeleteSubmission && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-submission-delete-confirm-title"
          onClick={() => !isDeletingSubmission && setPendingDeleteSubmission(null)}
          className="fixed inset-0 z-[190] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#0b1222] border border-rose-500/40 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 id="user-submission-delete-confirm-title" className="text-sm font-black text-white">
                  Delete User Game Submission?
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  This will permanently remove{' '}
                  <span className="font-bold text-white">&quot;{pendingDeleteSubmission.title}&quot;</span>
                  {pendingDeleteSubmission.userEmail ? ` submitted by ${pendingDeleteSubmission.userEmail}` : ''}. This action is irreversible.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeletingSubmission}
                onClick={() => setPendingDeleteSubmission(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingSubmission}
                onClick={() => void confirmDeleteSubmission()}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeletingSubmission ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>Delete Submission</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
