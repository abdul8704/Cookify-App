import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  Animated,
  Dimensions,
  TouchableWithoutFeedback,
  Switch,
  StyleSheet,
  Alert,
  Image,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useNavigation, CommonActions, useFocusEffect } from '@react-navigation/native';
import { logout, getDailyIntake, getNutritionGoals, getTodayPendingMeals } from '../services/api';
import { getUserData } from '../services/tokenStorage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MENU_WIDTH = SCREEN_WIDTH * 0.7;

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function HomeScreen() {
  const navigation = useNavigation();
  const { colors, isDark, toggleTheme } = useTheme();
  const s = makeStyles(colors);

  const [menuOpen, setMenuOpen] = useState(false);
  const slideAnim = useRef(new Animated.Value(MENU_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;

  // Live dashboard state
  const [userName, setUserName] = useState('');
  const [greeting, setGreeting] = useState(getGreeting());
  const [currentCalories, setCurrentCalories] = useState(0);
  const [targetCalories, setTargetCalories] = useState(2000);
  const [macros, setMacros] = useState([
    { name: 'Protein', value: 0, target: 100, color: '#22c55e', unit: 'g', icon: 'target' },
    { name: 'Carbs', value: 0, target: 250, color: '#fb923c', unit: 'g', icon: 'hexagon' },
    { name: 'Fat', value: 0, target: 70, color: '#3b82f6', unit: 'g', icon: 'droplet' },
  ]);
  const [pendingMeals, setPendingMeals] = useState([]);
  const [mealsLoading, setMealsLoading] = useState(true);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    try {
      setGreeting(getGreeting());

      // Fetch user name
      const user = await getUserData();
      if (user?.name) setUserName(user.name.split(' ')[0]); // first name

      // Fetch goals and daily intake in parallel
      const [goalsRes, intakeRes] = await Promise.all([
        getNutritionGoals().catch(() => null),
        getDailyIntake(todayString()).catch(() => null),
      ]);

      const goals = goalsRes?.success ? goalsRes.data : null;
      const intake = intakeRes?.success ? intakeRes.data : null;

      const targetCal = goals?.dailyCalories || 2000;
      const consumedCal = Math.round(intake?.totals?.calories || 0);
      setTargetCalories(targetCal);
      setCurrentCalories(consumedCal);

      const consumedMacros = intake?.totals?.macros || {};
      setMacros([
        { name: 'Protein', value: Math.round(consumedMacros.protein || 0), target: goals?.macros?.protein || 100, color: '#22c55e', unit: 'g', icon: 'target' },
        { name: 'Carbs', value: Math.round(consumedMacros.carbs || 0), target: goals?.macros?.carbs || 250, color: '#fb923c', unit: 'g', icon: 'hexagon' },
        { name: 'Fat', value: Math.round(consumedMacros.fat || 0), target: goals?.macros?.fat || 70, color: '#3b82f6', unit: 'g', icon: 'droplet' },
      ]);

      // Fetch pending meals for today
      try {
        const pendingRes = await getTodayPendingMeals();
        if (pendingRes?.success && pendingRes.data?.meals) {
          setPendingMeals(pendingRes.data.meals.filter(m => !m.completed));
        } else {
          setPendingMeals([]);
        }
      } catch {
        setPendingMeals([]);
      }
      setMealsLoading(false);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    }
  }, []);

  // Refresh data every time the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      fetchDashboardData();
    }, [fetchDashboardData])
  );

  const calorieProgress = targetCalories > 0 ? (currentCalories / targetCalories) * 100 : 0;

  const openMenu = () => {
    setMenuOpen(true);
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
      Animated.timing(overlayAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
    ]).start();
  };

  const closeMenu = () => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: MENU_WIDTH, duration: 220, useNativeDriver: true }),
      Animated.timing(overlayAnim, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => setMenuOpen(false));
  };

  const SLOT_LABELS = {
    breakfast: 'Breakfast',
    snack1: 'Snack 1',
    lunch: 'Lunch',
    snack2: 'Snack 2',
    dinner: 'Dinner',
  };
  const SLOT_ICONS = {
    breakfast: 'sunrise',
    snack1: 'coffee',
    lunch: 'sun',
    snack2: 'cloud',
    dinner: 'moon',
  };

  // Group pending meals by slot
  const pendingBySlot = {};
  const SLOT_ORDER = ['breakfast', 'snack1', 'lunch', 'snack2', 'dinner'];
  for (const m of pendingMeals) {
    if (!pendingBySlot[m.mealSlot]) pendingBySlot[m.mealSlot] = [];
    pendingBySlot[m.mealSlot].push(m);
  }

  const PLACEHOLDER_IMG = 'https://img.icons8.com/color/96/restaurant.png';

  const openRecipeDetail = (meal) => {
    const recipe = meal.recipeId;
    if (recipe && typeof recipe === 'object') {
      setSelectedRecipe(recipe);
      setDetailVisible(true);
    }
  };

  return (
    <View style={s.root}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* ── Top Bar ────────────────────────────── */}
      <View style={s.topBar}>
        <View style={s.topBarLeft}>
          <View style={s.topBarLogo}>
            <MaterialCommunityIcons name="chef-hat" size={22} color={colors.textOnPrimary} />
          </View>
          <Text style={s.topBarTitle}>Cookify</Text>
        </View>
        <TouchableOpacity style={s.hamburgerBtn} onPress={openMenu}>
          <Feather name="menu" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* ── Page content ───────────────────────── */}
      <ScrollView contentContainerStyle={s.scrollContent}>
        <View style={s.headerCard}>
          <View style={s.headerRow}>
            <View>
              <Text style={s.headerGreeting}>{greeting}</Text>
              <Text style={s.headerName}>{userName}</Text>
            </View>
          </View>

          <View style={s.calorieRow}>
            <View>
              <Text style={s.calorieLabel}>Daily Calories</Text>
              <Text style={s.calorieValue}>
                {currentCalories}
                <Text style={s.calorieTarget}>/{targetCalories}</Text>
              </Text>
            </View>
            <View style={s.calorieProgressBox}>
              <Text style={s.caloriePercent}>{Math.round(calorieProgress)}%</Text>
            </View>
          </View>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${Math.min(100, calorieProgress)}%` }]} />
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionLabel}>Macros Today</Text>
          <View style={s.macrosRow}>
            {macros.map((macro) => (
              <View key={macro.name} style={s.macroCard}>
                <View style={s.macroHeaderRow}>
                  <View style={[s.macroDot, { backgroundColor: macro.color }]} />
                  <Feather name={macro.icon} size={16} color={macro.color} />
                </View>
                <Text style={s.macroName}>{macro.name}</Text>
                <Text style={s.macroValue}>
                  {macro.value}
                  <Text style={s.macroTarget}>/{macro.target}{macro.unit}</Text>
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={s.section}>
          <View style={s.sectionHeaderRow}>
            <Text style={s.sectionLabel}>Today's Meals</Text>
            <TouchableOpacity onPress={() => navigation.navigate('MealPlan')}>
              <Text style={s.seeAllText}>View Plan</Text>
            </TouchableOpacity>
          </View>

          {mealsLoading ? (
            <View style={s.pendingEmpty}>
              <Text style={s.pendingEmptyText}>Loading...</Text>
            </View>
          ) : pendingMeals.length === 0 ? (
            <TouchableOpacity style={s.pendingEmpty} onPress={() => navigation.navigate('MealPlan')}>
              <Feather name="calendar" size={32} color={colors.textMuted} />
              <Text style={s.pendingEmptyTitle}>No meals scheduled</Text>
              <Text style={s.pendingEmptyText}>Tap here to plan your meals for today</Text>
            </TouchableOpacity>
          ) : (
            SLOT_ORDER.filter(slot => pendingBySlot[slot]?.length > 0).map(slot => (
              <View key={slot} style={s.pendingSlot}>
                <View style={s.pendingSlotHeader}>
                  <Feather name={SLOT_ICONS[slot]} size={14} color={colors.primary} />
                  <Text style={s.pendingSlotLabel}>{SLOT_LABELS[slot]}</Text>
                </View>
                {pendingBySlot[slot].map(meal => {
                  const recipe = meal.recipeId;
                  const name = typeof recipe === 'object' ? recipe.name : 'Recipe';
                  const imgUrl = typeof recipe === 'object' ? (recipe.imageUrl || PLACEHOLDER_IMG) : PLACEHOLDER_IMG;
                  const cal = typeof recipe === 'object'
                    ? Math.round(((recipe.nutritionPer100g?.calories || 0) * (recipe.servingSizeGrams || 100)) / 100)
                    : 0;
                  return (
                    <TouchableOpacity
                      key={String(meal._id)}
                      style={s.pendingCard}
                      onPress={() => openRecipeDetail(meal)}
                      activeOpacity={0.85}
                    >
                      <Image source={{ uri: imgUrl }} style={s.pendingCardImage} />
                      <View style={s.pendingCardLeft}>
                        <Text style={s.pendingCardName} numberOfLines={1}>{name}</Text>
                        <Text style={s.pendingCardCal}>{cal} kcal</Text>
                      </View>
                      <Feather name="chevron-right" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* ── Recipe Detail Modal ────────────────────────── */}
      <Modal visible={detailVisible} animationType="slide" transparent onRequestClose={() => setDetailVisible(false)}>
        <View style={s.recipeModalOverlay}>
          <View style={s.recipeModalContent}>
            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
              <TouchableOpacity style={s.recipeModalClose} onPress={() => setDetailVisible(false)}>
                <Feather name="x" size={22} color={colors.textPrimary} />
              </TouchableOpacity>
              {selectedRecipe && (
                <>
                  <Image
                    source={{ uri: selectedRecipe.imageUrl || PLACEHOLDER_IMG }}
                    style={s.recipeDetailImg}
                  />
                  <Text style={s.recipeDetailTitle}>
                    {selectedRecipe.name?.replace(/\b\w/g, (c) => c.toUpperCase())}
                  </Text>
                  <View style={s.recipeMetaRow}>
                    <View style={s.recipeMetaChip}>
                      <Feather name="clock" size={13} color={colors.textSecondary} />
                      <Text style={s.recipeMetaText}>{selectedRecipe.totalDurationMinutes || 0} min</Text>
                    </View>
                    <View style={s.recipeMetaChip}>
                      <Feather name="bar-chart-2" size={13} color={colors.textSecondary} />
                      <Text style={s.recipeMetaText}>
                        {(selectedRecipe.difficulty || 'medium').replace(/\b\w/g, (c) => c.toUpperCase())}
                      </Text>
                    </View>
                    <View style={s.recipeMetaChip}>
                      <Feather name="zap" size={13} color={colors.textSecondary} />
                      <Text style={s.recipeMetaText}>
                        {Math.round(selectedRecipe.nutritionPer100g?.calories || 0)} kcal/100g
                      </Text>
                    </View>
                  </View>
                  {!!selectedRecipe.description && (
                    <Text style={s.recipeDetailDesc}>{selectedRecipe.description}</Text>
                  )}
                  <TouchableOpacity
                    style={s.startCookingBtn}
                    onPress={() => {
                      setDetailVisible(false);
                      navigation.navigate('Cooking', { recipe: selectedRecipe });
                    }}
                  >
                    <MaterialCommunityIcons name="chef-hat" size={18} color="#fff" />
                    <Text style={s.startCookingText}>Start Cooking</Text>
                  </TouchableOpacity>
                  <View style={{ height: 20 }} />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Hamburger Menu (slide-in drawer) ───── */}
      {menuOpen && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <TouchableWithoutFeedback onPress={closeMenu}>
            <Animated.View style={[s.drawerOverlay, { opacity: overlayAnim }]} />
          </TouchableWithoutFeedback>

          <Animated.View
            style={[s.drawer, { transform: [{ translateX: slideAnim }] }]}
          >
            {/* Drawer header */}
            <View style={s.drawerHeader}>
              <View style={s.drawerLogoRow}>
                <View style={s.drawerLogo}>
                  <MaterialCommunityIcons name="chef-hat" size={20} color={colors.textOnPrimary} />
                </View>
                <Text style={s.drawerBrand}>Cookify</Text>
              </View>
              <TouchableOpacity onPress={closeMenu}>
                <Feather name="x" size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Menu items */}
            <View style={s.drawerBody}>
              {/* Theme toggle */}
              <View style={s.drawerItem}>
                <View style={s.drawerItemLeft}>
                  <Feather
                    name={isDark ? 'moon' : 'sun'}
                    size={20}
                    color={colors.textPrimary}
                  />
                  <Text style={s.drawerItemLabel}>Dark Mode</Text>
                </View>
                <Switch
                  value={isDark}
                  onValueChange={toggleTheme}
                  trackColor={{ false: colors.border, true: colors.primaryLight }}
                  thumbColor={isDark ? colors.primary : '#f4f3f4'}
                />
              </View>

              {/* Edit Profile */}
              <TouchableOpacity
                style={s.drawerItem}
                onPress={() => {
                  closeMenu();
                  setTimeout(() => navigation.navigate('EditProfile'), 280);
                }}
                activeOpacity={0.7}
              >
                <View style={s.drawerItemLeft}>
                  <Feather name="user" size={20} color={colors.textPrimary} />
                  <Text style={s.drawerItemLabel}>Edit Profile</Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              {/* Nutrition Goals */}
              <TouchableOpacity
                style={s.drawerItem}
                onPress={() => {
                  closeMenu();
                  setTimeout(() => navigation.navigate('NutritionGoals'), 280);
                }}
                activeOpacity={0.7}
              >
                <View style={s.drawerItemLeft}>
                  <Feather name="target" size={20} color={colors.textPrimary} />
                  <Text style={s.drawerItemLabel}>Nutrition Goals</Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              {/* Logout */}
              <TouchableOpacity
                style={s.drawerItem}
                onPress={() => {
                  closeMenu();
                  Alert.alert('Logout', 'Are you sure you want to log out?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Logout',
                      style: 'destructive',
                      onPress: async () => {
                        await logout();
                        navigation.dispatch(
                          CommonActions.reset({ index: 0, routes: [{ name: 'Login' }] })
                        );
                      },
                    },
                  ]);
                }}
                activeOpacity={0.7}
              >
                <View style={s.drawerItemLeft}>
                  <Feather name="log-out" size={20} color={colors.error} />
                  <Text style={[s.drawerItemLabel, { color: colors.error }]}>Logout</Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

function makeStyles(c) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.background },
    /* ── Top Bar ───────────── */
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 54,
      paddingBottom: 10,
      backgroundColor: c.background,
    },
    topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    topBarLogo: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topBarTitle: { fontSize: 22, fontWeight: '800', color: c.textPrimary, letterSpacing: 0.5 },
    hamburgerBtn: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: c.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    /* ── Scroll / Content ──── */
    scrollContent: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
    headerCard: {
      backgroundColor: c.surface,
      borderRadius: 24,
      padding: 20,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    headerGreeting: { fontSize: 13, color: c.textSecondary },
    headerName: { fontSize: 22, fontWeight: '700', color: c.textPrimary },
    calorieRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    calorieLabel: { fontSize: 13, color: c.textSecondary, marginBottom: 4 },
    calorieValue: { fontSize: 26, fontWeight: '700', color: c.textPrimary },
    calorieTarget: { fontSize: 16, color: c.textMuted },
    calorieProgressBox: {
      width: 72,
      height: 72,
      borderRadius: 24,
      borderWidth: 2,
      borderColor: c.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.surfaceAlt,
    },
    caloriePercent: { fontSize: 18, fontWeight: '600', color: c.primary },
    progressTrack: {
      marginTop: 12,
      height: 8,
      borderRadius: 999,
      backgroundColor: c.border,
      overflow: 'hidden',
    },
    progressFill: { height: '100%', borderRadius: 999, backgroundColor: c.primaryLight },
    section: { marginTop: 16 },
    sectionLabel: { fontSize: 14, color: c.textSecondary, marginBottom: 8 },
    macrosRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
    macroCard: {
      flex: 1,
      padding: 12,
      borderRadius: 18,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    macroHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    macroDot: { width: 8, height: 8, borderRadius: 4 },
    macroName: { fontSize: 11, color: c.textSecondary, marginBottom: 2 },
    macroValue: { fontSize: 18, fontWeight: '600', color: c.textPrimary },
    macroTarget: { fontSize: 11, color: c.textMuted },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    seeAllText: { fontSize: 13, fontWeight: '600', color: c.primary },
    pendingEmpty: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 28,
      backgroundColor: c.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.border,
      gap: 6,
    },
    pendingEmptyTitle: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
    pendingEmptyText: { fontSize: 13, color: c.textMuted },
    pendingSlot: { marginBottom: 10 },
    pendingSlotHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 6,
    },
    pendingSlotLabel: { fontSize: 13, fontWeight: '700', color: c.textSecondary },
    pendingCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 14,
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      marginBottom: 6,
    },
    pendingCardImage: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: c.surfaceAlt,
      marginRight: 12,
    },
    pendingCardLeft: { flex: 1 },
    pendingCardName: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    pendingCardCal: { fontSize: 11, color: c.textSecondary, marginTop: 2 },
    /* ── Recipe Detail Modal ── */
    recipeModalOverlay: { flex: 1, backgroundColor: c.overlay, justifyContent: 'flex-end' },
    recipeModalContent: {
      backgroundColor: c.background,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 32,
      maxHeight: '85%',
    },
    recipeModalClose: {
      alignSelf: 'flex-end',
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: c.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    recipeDetailImg: {
      width: '100%',
      height: 180,
      borderRadius: 18,
      backgroundColor: c.surfaceAlt,
      marginBottom: 14,
    },
    recipeDetailTitle: { fontSize: 20, fontWeight: '800', color: c.textPrimary, marginBottom: 8 },
    recipeMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
    recipeMetaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: c.surfaceAlt,
    },
    recipeMetaText: { fontSize: 12, fontWeight: '600', color: c.textSecondary },
    recipeDetailDesc: { fontSize: 14, color: c.textSecondary, lineHeight: 20, marginBottom: 16 },
    startCookingBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 50,
      borderRadius: 14,
      backgroundColor: c.primary,
      marginTop: 10,
    },
    startCookingText: { fontSize: 14, fontWeight: '700', color: '#fff' },
    /* ── Drawer ─────────────── */
    drawerOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: c.overlay,
    },
    drawer: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: 0,
      width: MENU_WIDTH,
      backgroundColor: c.background,
      paddingTop: 56,
      paddingHorizontal: 20,
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowRadius: 16,
      shadowOffset: { width: -4, height: 0 },
      elevation: 10,
    },
    drawerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 28,
    },
    drawerLogoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    drawerLogo: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    drawerBrand: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
    drawerBody: { gap: 4 },
    drawerItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    drawerItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    drawerItemLabel: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
  });
}

export default HomeScreen;
