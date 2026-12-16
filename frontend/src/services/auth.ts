import { storage } from "@/src/utils/storage";
import { generateSalt, hashPin, verifyPin } from "./pin";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  pinSalt: string;
  createdAt: string;
}

const K_USERS = "auth.users.v2";
const K_CURRENT_USER_ID = "auth.current_user_id.v2";

export const authService = {
  async listUsers(): Promise<UserProfile[]> {
    const raw = await storage.getItem<string>(K_USERS, "");
    if (!raw) return [];
    try {
      return JSON.parse(raw) as UserProfile[];
    } catch {
      return [];
    }
  },

  async saveUsers(users: UserProfile[]) {
    await storage.setItem(K_USERS, JSON.stringify(users));
  },

  async registerUser(name: string, emailOrPhone: string, password: string, pin: string): Promise<UserProfile> {
    const email = emailOrPhone.trim().toLowerCase();
    if (!email) throw new Error("Email/Phone is required");
    if (!password) throw new Error("Password is required");
    if (!pin) throw new Error("PIN is required");

    const users = await this.listUsers();
    if (users.some((u) => u.email === email)) {
      throw new Error("User already exists with this Email/Phone");
    }

    const salt = generateSalt();
    const passwordHash = hashPin(password, salt);
    const pinHash = hashPin(pin, salt);

    // If first user, make them PrimaryAdminOwner so they inherit any existing un-owned production records!
    const userId = users.length === 0 ? "owner-primary-admin" : `user-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;

    // Store sensitive credentials securely in Keychain (SecureStore)
    await storage.secureSet(`auth.user.${userId}.password`, passwordHash);
    await storage.secureSet(`auth.user.${userId}.pin`, pinHash);
    await storage.secureSet(`auth.user.${userId}.salt`, salt);

    const newUser: UserProfile = {
      id: userId,
      name: name.trim() || "Lender",
      email,
      pinSalt: salt,
      createdAt: new Date().toISOString(),
    };

    // Store user profile reference securely in Keychain
    await storage.secureSet(`auth.user.${userId}.profile`, JSON.stringify(newUser));

    users.push(newUser);
    await this.saveUsers(users);

    // Auto start secure session for the registered user
    await this.startSession(userId);

    return newUser;
  },

  async loginUser(emailOrPhone: string, password: string): Promise<UserProfile> {
    const email = emailOrPhone.trim().toLowerCase();
    const users = await this.listUsers();
    const user = users.find((u) => u.email === email);
    if (!user) {
      throw new Error("Invalid Email/Phone or Password");
    }

    // Retrieve credentials from secure store
    const salt = await storage.secureGet(`auth.user.${user.id}.salt`, "");
    const storedPasswordHash = await storage.secureGet(`auth.user.${user.id}.password`, "");

    if (!salt || !storedPasswordHash || !verifyPin(password, salt, storedPasswordHash)) {
      throw new Error("Invalid Email/Phone or Password");
    }

    // Start secure session
    await this.startSession(user.id);

    return user;
  },

  async startSession(userId: string): Promise<void> {
    const sessionToken = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    // Use Keychain for current session details
    await storage.secureSet(K_CURRENT_USER_ID, userId);
    await storage.secureSet(`auth.user.${userId}.sessionToken`, sessionToken);
    await storage.secureSet(`auth.user.${userId}.lastLoggedInAt`, new Date().toISOString());
    await storage.secureSet(`auth.user.${userId}.deviceTrusted`, true);
  },

  async validateSession(): Promise<boolean> {
    try {
      const userId = await this.getActiveUserId();
      if (!userId) return false;

      // Validate user profile exists in local profiles list
      const users = await this.listUsers();
      const user = users.find((u) => u.id === userId);
      if (!user) return false;

      // Validate PIN hash and salt exist in Keychain
      const pinHash = await storage.secureGet(`auth.user.${userId}.pin`, "");
      const salt = await storage.secureGet(`auth.user.${userId}.salt`, "");
      if (!pinHash || !salt) return false;

      // Validate session token exists in Keychain
      const sessionToken = await storage.secureGet(`auth.user.${userId}.sessionToken`, "");
      if (!sessionToken) return false;

      // Validate device is trusted
      const deviceTrusted = await storage.secureGet(`auth.user.${userId}.deviceTrusted`, false);
      if (!deviceTrusted) return false;

      return true;
    } catch {
      return false;
    }
  },

  async hasPin(userId: string): Promise<boolean> {
    const pin = await storage.secureGet(`auth.user.${userId}.pin`, "");
    return !!pin;
  },

  async verifyPin(userId: string, pin: string): Promise<boolean> {
    const salt = await storage.secureGet(`auth.user.${userId}.salt`, "");
    const storedPinHash = await storage.secureGet(`auth.user.${userId}.pin`, "");
    if (!salt || !storedPinHash) return false;
    return verifyPin(pin, salt, storedPinHash);
  },

  async changePin(userId: string, currentPin: string, newPin: string): Promise<void> {
    const salt = await storage.secureGet(`auth.user.${userId}.salt`, "");
    const storedPinHash = await storage.secureGet(`auth.user.${userId}.pin`, "");
    if (!salt || !storedPinHash || !verifyPin(currentPin, salt, storedPinHash)) {
      throw new Error("Incorrect current PIN");
    }
    const newPinHash = hashPin(newPin, salt);
    await storage.secureSet(`auth.user.${userId}.pin`, newPinHash);
  },

  async getActiveUserId(): Promise<string | null> {
    return await storage.secureGet(K_CURRENT_USER_ID, "");
  },

  async getActiveUser(): Promise<UserProfile | null> {
    const userId = await this.getActiveUserId();
    if (!userId) return null;
    const users = await this.listUsers();
    return users.find((u) => u.id === userId) ?? null;
  },

  async logout(): Promise<void> {
    const userId = await this.getActiveUserId();
    if (userId) {
      await storage.secureRemove(`auth.user.${userId}.sessionToken`);
    }
    await storage.secureRemove(K_CURRENT_USER_ID);
  },

  async setActiveUserId(userId: string): Promise<void> {
    await storage.secureSet(K_CURRENT_USER_ID, userId);
  },

  async getBiometricPreference(userId: string): Promise<boolean> {
    return (await storage.secureGet(`auth.user.${userId}.biometricEnabled`, false)) ?? false;
  },

  async setBiometricPreference(userId: string, enabled: boolean): Promise<void> {
    await storage.secureSet(`auth.user.${userId}.biometricEnabled`, enabled);
  },

  async resetCredentials(userId: string, newPassword: string, newPin?: string): Promise<void> {
    const salt = (await storage.secureGet(`auth.user.${userId}.salt`, "")) || generateSalt();
    await storage.secureSet(`auth.user.${userId}.salt`, salt);
    await storage.secureSet(`auth.user.${userId}.password`, hashPin(newPassword, salt));
    if (newPin && newPin.length >= 4) {
      await storage.secureSet(`auth.user.${userId}.pin`, hashPin(newPin, salt));
    }
  }
};
