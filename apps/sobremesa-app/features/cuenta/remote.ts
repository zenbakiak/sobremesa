/** What a form does when its record changes on the server: nothing if it is the version the form already has (its
 *  own save), take it if the form has no unsaved changes, and warn otherwise (a form is never overwritten). */
export function remoteChange(remoteUpdated: string, knownUpdated: string, isDirty: boolean) {
  if (remoteUpdated === knownUpdated) return "ignore";
  return isDirty ? "stale" : "reset";
}
