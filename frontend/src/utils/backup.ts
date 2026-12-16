import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { storage } from "@/src/utils/storage";
import { db } from "@/src/db/store";

export async function checkAndRunAutoBackup() {
  if (Platform.OS === "web") return;
  try {
    const activeOwnerId = db.getOwnerId();
    if (!activeOwnerId) {
      // No active owner session to backup
      return;
    }

    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const K_LAST_AUTO_BACKUP = `lend.last_auto_backup.${activeOwnerId}.v1`;
    const lastBackupDate = await storage.getItem<string>(K_LAST_AUTO_BACKUP, "");

    if (lastBackupDate === today) {
      // Already backed up today
      return;
    }

    // Run auto-backup
    const json = await db.exportAll();
    
    // Ensure backups directory exists in local document storage
    const backupsDir = FileSystem.documentDirectory + "backups/";
    const dirInfo = await FileSystem.getInfoAsync(backupsDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(backupsDir, { intermediates: true });
    }

    // Save backup file scoped by owner ID
    const filename = `lendbook-autobackup-${activeOwnerId}-${today}.json`;
    const fileUri = backupsDir + filename;
    await FileSystem.writeAsStringAsync(fileUri, json, { encoding: "utf8" });

    // Clean up older auto-backups for this owner only (keep only the last 7 days)
    const files = await FileSystem.readDirectoryAsync(backupsDir);
    const prefix = `lendbook-autobackup-${activeOwnerId}-`;
    const backupFiles = files.filter(f => f.startsWith(prefix) && f.endsWith(".json"));
    if (backupFiles.length > 7) {
      // Sort by name (chronological YYYY-MM-DD)
      backupFiles.sort();
      const filesToDelete = backupFiles.slice(0, backupFiles.length - 7);
      for (const f of filesToDelete) {
        await FileSystem.deleteAsync(backupsDir + f, { idempotent: true });
      }
    }

    // Update last backup date
    await storage.setItem(K_LAST_AUTO_BACKUP, today);
    console.log(`[AutoBackup] Daily backup created successfully: ${fileUri}`);
  } catch (error) {
    console.error("[AutoBackup] Daily auto-backup failed:", error);
  }
}
