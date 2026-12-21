/**
 * Notes API — all reads and writes go through the Express backend (JWT + Firestore).
 * File storage itself is handled by Cloudinary (see ./storage.js).
 */
export {
  fetchNotes,
  fetchRecentNotes,
  fetchNoteById,
  fetchNotesByUploader,
  fetchNotesByUploaderId,
  fetchNotesCount,
  recordNoteView,
  fetchNoteComments,
  createNoteComment,
  updateNoteComment,
  deleteNoteComment,
  setNoteCommentLike,
  createNote,
  updateNote,
  incrementDownloadCount,
} from './api'

import { deleteNoteRecord } from './api'

/** Delete the note document and its Cloudinary file (server-side). */
export async function deleteNote(note) {
  if (!note?.id) return
  await deleteNoteRecord(note.id)
}
