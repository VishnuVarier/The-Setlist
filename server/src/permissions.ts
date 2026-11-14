export type Role = 'admin' | 'member' | 'viewer';
export type Action =
  | 'view'
  | 'addMember'
  | 'editBand'
  | 'deleteBand'
  | 'createSong'
  | 'editSetlist'
  | 'editView'
  | 'editAnyView'
  | 'transposeSave'
  | 'deleteSong'
  | 'deleteView'
  | 'deleteSetlist';

// editView = own performer tab or the shared view of an instrument you play;
// editAnyView = any tab, including another performer's or a former performer's (admins only).
// Keep the permission matrix in one place for every HTTP and socket guard.
export function can(role: Role, action: Action) {
  if (action === 'view') return true;
  if (role === 'admin') return true;
  return (
    role === 'member' && ['createSong', 'editSetlist', 'editView', 'transposeSave'].includes(action)
  );
}
