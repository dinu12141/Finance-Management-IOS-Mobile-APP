export const OwnerGuard = {
  assertCanRead(recordOwnerId: string | undefined, currentOwnerId: string | null) {
    if (!currentOwnerId) {
      const msg = "Security Alert: Read blocked - No active owner session";
      console.warn(msg);
      throw new Error(msg);
    }
    if (recordOwnerId !== currentOwnerId) {
      const msg = `Security Alert: Read blocked - Owner mismatch. Record owner: ${recordOwnerId}, Session owner: ${currentOwnerId}`;
      console.warn(msg);
      throw new Error(msg);
    }
  },

  assertCanWrite(recordOwnerId: string | undefined, currentOwnerId: string | null) {
    if (!currentOwnerId) {
      const msg = "Security Alert: Write blocked - No active owner session";
      console.warn(msg);
      throw new Error(msg);
    }
    if (recordOwnerId && recordOwnerId !== currentOwnerId) {
      const msg = `Security Alert: Write blocked - Owner mismatch. Record owner: ${recordOwnerId}, Session owner: ${currentOwnerId}`;
      console.warn(msg);
      throw new Error(msg);
    }
  },

  assertCanDelete(recordOwnerId: string | undefined, currentOwnerId: string | null) {
    if (!currentOwnerId) {
      const msg = "Security Alert: Delete blocked - No active owner session";
      console.warn(msg);
      throw new Error(msg);
    }
    if (recordOwnerId !== currentOwnerId) {
      const msg = `Security Alert: Delete blocked - Owner mismatch. Record owner: ${recordOwnerId}, Session owner: ${currentOwnerId}`;
      console.warn(msg);
      throw new Error(msg);
    }
  }
};
