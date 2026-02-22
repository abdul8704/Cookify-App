/**
 * Secure Token Storage using expo-secure-store
 *
 * Stores accessToken and refreshToken as a JSON string
 * in the device's secure storage.
 */
import * as SecureStore from 'expo-secure-store';

const STORAGE_KEY = 'cookify_auth_tokens';

/**
 * Save both tokens to secure storage
 * @param {string} accessToken
 * @param {string} refreshToken
 */
export async function saveTokens(accessToken, refreshToken) {
  const payload = JSON.stringify({ accessToken, refreshToken });
  await SecureStore.setItemAsync(STORAGE_KEY, payload);
}

/**
 * Retrieve tokens from secure storage
 * @returns {{ accessToken: string, refreshToken: string } | null}
 */
export async function getTokens() {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Get only the access token
 * @returns {string | null}
 */
export async function getAccessToken() {
  const tokens = await getTokens();
  return tokens?.accessToken ?? null;
}

/**
 * Get only the refresh token
 * @returns {string | null}
 */
export async function getRefreshToken() {
  const tokens = await getTokens();
  return tokens?.refreshToken ?? null;
}

/**
 * Update only the access token (keeps existing refresh token)
 * @param {string} newAccessToken
 */
export async function updateAccessToken(newAccessToken) {
  const tokens = await getTokens();
  if (!tokens) return;
  await saveTokens(newAccessToken, tokens.refreshToken);
}

/**
 * Clear all stored tokens (logout)
 */
export async function clearTokens() {
  await SecureStore.deleteItemAsync(STORAGE_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}

const USER_KEY = 'cookify_user_data';

/**
 * Save user data (id, name, username, email, role) to secure storage
 */
export async function saveUserData(user) {
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

/**
 * Get stored user data
 * @returns {{ id: string, name: string, username: string, email: string, role: string } | null}
 */
export async function getUserData() {
  try {
    const raw = await SecureStore.getItemAsync(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
