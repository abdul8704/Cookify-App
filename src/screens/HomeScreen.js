import React, { useState, useRef, useEffect } from 'react';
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
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useNavigation, CommonActions } from '@react-navigation/native';
import { logout } from '../services/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MENU_WIDTH = SCREEN_WIDTH * 0.7;

function HomeScreen() {
  const navigation = useNavigation();
  const { colors, isDark, toggleTheme } = useTheme();
  const s = makeStyles(colors);

  const [menuOpen, setMenuOpen] = useState(false);
  const slideAnim = useRef(new Animated.Value(MENU_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;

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

  const userName = 'Sarah';
  const currentCalories = 1250;
  const targetCalories = 2000;
  const calorieProgress = (currentCalories / targetCalories) * 100;

  const macros = [
    { name: 'Protein', value: 85, target: 150, color: '#22c55e', unit: 'g', icon: 'target' },
    { name: 'Carbs', value: 120, target: 200, color: '#fb923c', unit: 'g', icon: 'hexagon' },
    { name: 'Fat', value: 42, target: 65, color: '#3b82f6', unit: 'g', icon: 'droplet' },
  ];

  const quickActions = [
    { label: 'Add Grocery', icon: 'shopping-bag', onPress: () => navigation.navigate('Grocery') },
    { label: 'Start Cooking', icon: 'book-open', onPress: () => navigation.navigate('Recipes') },
    { label: 'Meal Plan', icon: 'calendar', onPress: () => navigation.navigate('MealPlan') },
    { label: 'Nutrition', icon: 'trending-up', onPress: () => navigation.navigate('Nutrition') },
  ];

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
              <Text style={s.headerGreeting}>Good Morning</Text>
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
          <Text style={s.sectionLabel}>Quick Actions</Text>
          <View style={s.quickGrid}>
            {quickActions.map((action) => (
              <TouchableOpacity
                key={action.label}
                style={s.quickCard}
                onPress={action.onPress}
              >
                <Feather name={action.icon} size={24} color={colors.primary} />
                <Text style={s.quickLabel}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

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
    quickGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    quickCard: {
      width: '48%',
      height: 96,
      borderRadius: 20,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginBottom: 10,
    },
    quickLabel: { fontSize: 13, color: c.textPrimary },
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
