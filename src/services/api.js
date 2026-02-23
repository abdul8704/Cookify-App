import apiClient from './apiClient';
import { saveTokens, saveUserData } from './tokenStorage';

// ─── Auth APIs (public — no Bearer token needed) ──────────

export async function login({ email, username, password }) {
  const { data } = await apiClient.post('/auth/login', { email, username, password });
  // On success, persist tokens and user data to secure storage
  if (data.success && data.data?.token && data.data?.refreshToken) {
    await saveTokens(data.data.token, data.data.refreshToken);
    if (data.data.user) {
      await saveUserData(data.data.user);
    }
  }
  return data;
}

export async function register({ name, username, email, password }) {
  const { data } = await apiClient.post('/auth/register', { name, username, email, password });
  return data;
}

export async function checkUsername(username) {
  const { data } = await apiClient.post('/auth/check-username', { username });
  return data;
}

export async function logout() {
  const { clearTokens } = await import('./tokenStorage');
  try {
    await apiClient.post('/auth/logout');
  } catch {
    // server call is best-effort
  }
  await clearTokens();
  return { success: true };
}

// ─── Password Reset APIs ──────────────────────────────────

export async function forgotPassword({ email, username }) {
  const { data } = await apiClient.post('/auth/forgot-password', { email, username });
  return data;
}

export async function verifyOTP({ email, otp }) {
  const { data } = await apiClient.post('/auth/verify-otp', { email, otp });
  return data;
}

export async function resetPassword({ email, resetToken, newPassword }) {
  const { data } = await apiClient.post('/auth/reset-password', { email, resetToken, newPassword });
  return data;
}

// ─── Ingredient APIs (protected) ──────────────────────────

export async function searchIngredients(query) {
  const { data } = await apiClient.get('/ingredients/search', { params: { q: query } });
  return data;
}

// ─── Inventory APIs (protected) ───────────────────────────

export async function getInventory() {
  const { data } = await apiClient.get('/inventory');
  return data;
}

export async function addInventoryItem({ ingredientId, type, imageURL }) {
  const { data } = await apiClient.post('/inventory', { ingredientId, type, imageURL });
  return data;
}

export async function deleteInventoryItem(id) {
  const { data } = await apiClient.delete(`/inventory/${id}`);
  return data;
}

// ─── Ingredient Detail API (protected) ────────────────────

export async function getIngredientById(id) {
  const { data } = await apiClient.get(`/ingredients/${id}`);
  return data;
}

// ─── Admin: User Management APIs ──────────────────────────

export async function getMe() {
  const { data } = await apiClient.get('/users/me');
  return data;
}

export async function getAllUsers() {
  const { data } = await apiClient.get('/users');
  return data;
}

export async function updateUserRole(userId, role) {
  const { data } = await apiClient.patch(`/users/${userId}/role`, { role });
  return data;
}

export async function deleteUser(userId) {
  const { data } = await apiClient.delete(`/users/${userId}`);
  return data;
}

// ─── Admin: Ingredient Management APIs ────────────────────

export async function getAllIngredients() {
  const { data } = await apiClient.get('/ingredients');
  return data;
}

export async function createIngredient(ingredientData) {
  const { data } = await apiClient.post('/ingredients', ingredientData);
  return data;
}

export async function updateIngredient(id, ingredientData) {
  const { data } = await apiClient.put(`/ingredients/${id}`, ingredientData);
  return data;
}

export async function deleteIngredient(id) {
  const { data } = await apiClient.delete(`/ingredients/${id}`);
  return data;
}

// ─── Admin: Recipe Management APIs ────────────────────────

export async function getAllRecipes() {
  const { data } = await apiClient.get('/recipes');
  return data;
}

export async function getRecipeById(id) {
  const { data } = await apiClient.get(`/recipes/${id}`);
  return data;
}

export async function createRecipe(recipeData) {
  const { data } = await apiClient.post('/recipes', recipeData);
  return data;
}

export async function updateRecipe(id, recipeData) {
  const { data } = await apiClient.put(`/recipes/${id}`, recipeData);
  return data;
}

export async function deleteRecipe(id) {
  const { data } = await apiClient.delete(`/recipes/${id}`);
  return data;
}

// ─── User Profile APIs (protected) ────────────────────────

export async function getMyProfile() {
  const { data } = await apiClient.get('/profile/me');
  return data;
}

export async function updateMyProfile(profileData) {
  const { data } = await apiClient.put('/profile/me', profileData);
  return data;
}

// ─── Favourite APIs (protected) ───────────────────────────

export async function getMyFavourites() {
  const { data } = await apiClient.get('/favourites');
  return data;
}

export async function getMyFavouriteIds() {
  const { data } = await apiClient.get('/favourites/ids');
  return data;
}

export async function toggleFavourite(recipeId) {
  const { data } = await apiClient.post(`/favourites/${recipeId}/toggle`);
  return data;
}

export async function rateRecipe(recipeId, { score, comment }) {
  const { data } = await apiClient.post(`/favourites/${recipeId}/rate`, { score, comment });
  return data;
}

// ─── Nutrition / Calorie Tracking APIs (protected) ────────

export async function getNutritionGoals() {
  const { data } = await apiClient.get('/nutrition/goals');
  return data;
}

export async function updateNutritionGoals(goalsData) {
  const { data } = await apiClient.put('/nutrition/goals', goalsData);
  return data;
}

export async function getDailyIntake(date) {
  const params = date ? { date } : {};
  const { data } = await apiClient.get('/nutrition/intake', { params });
  return data;
}

export async function addMealEntry(payload) {
  const { data } = await apiClient.post('/nutrition/intake/meal', payload);
  return data;
}

export async function updateMealEntry(payload) {
  const { data } = await apiClient.patch('/nutrition/intake/meal', payload);
  return data;
}

export async function removeMealEntry({ date, mealType, mealEntryId }) {
  const { data } = await apiClient.delete('/nutrition/intake/meal', {
    data: { date, mealType, mealEntryId },
  });
  return data;
}

export async function searchRecipesForMeal(query) {
  const { data } = await apiClient.get('/recipes', { params: { search: query } });
  return data;
}

// ─── Meal Schedule APIs (protected) ───────────────────────

export async function getMealSchedule(date) {
  const params = date ? { date } : {};
  const { data } = await apiClient.get('/meal-schedule', { params });
  return data;
}

export async function getMealScheduleRange(start, end) {
  const { data } = await apiClient.get('/meal-schedule/range', { params: { start, end } });
  return data;
}

export async function addScheduledMeal({ date, recipeId, mealSlot }) {
  const { data } = await apiClient.post('/meal-schedule/meal', { date, recipeId, mealSlot });
  return data;
}

export async function removeScheduledMeal({ date, mealId }) {
  const { data } = await apiClient.delete('/meal-schedule/meal', { data: { date, mealId } });
  return data;
}

export async function completeScheduledMeal({ date, mealId }) {
  const { data } = await apiClient.patch('/meal-schedule/meal/complete', { date, mealId });
  return data;
}

export async function uncompleteScheduledMeal({ date, mealId }) {
  const { data } = await apiClient.patch('/meal-schedule/meal/uncomplete', { date, mealId });
  return data;
}

export async function getTodayPendingMeals() {
  const { data } = await apiClient.get('/meal-schedule/today/pending');
  return data;
}
