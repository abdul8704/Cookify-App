import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Colors from '../constants/colors';

import AdminIngredientsScreen from '../screens/AdminIngredientsScreen';
import AdminRecipesScreen from '../screens/AdminRecipesScreen';
import AdminUsersScreen from '../screens/AdminUsersScreen';

const TABS = [
  { key: 'ingredients', label: 'Ingredients', icon: 'package' },
  { key: 'recipes', label: 'Recipes', icon: 'book-open' },
  { key: 'users', label: 'Users', icon: 'users' },
];

export default function AdminPanel() {
  const [activeTab, setActiveTab] = useState('ingredients');

  const renderScreen = () => {
    switch (activeTab) {
      case 'ingredients':
        return <AdminIngredientsScreen />;
      case 'recipes':
        return <AdminRecipesScreen />;
      case 'users':
        return <AdminUsersScreen />;
      default:
        return null;
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      {/* Header */}
      <View style={s.header}>
        <View style={s.headerLeft}>
          <View style={s.shieldBadge}>
            <Feather name="shield" size={18} color={Colors.textOnPrimary} />
          </View>
          <Text style={s.headerTitle}>Admin Panel</Text>
        </View>
      </View>

      {/* Tab Bar */}
      <View style={s.tabBar}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[s.tab, isActive && s.tabActive]}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.7}
            >
              <Feather
                name={tab.icon}
                size={16}
                color={isActive ? Colors.primary : Colors.textMuted}
              />
              <Text style={[s.tabLabel, isActive && s.tabLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Content */}
      <View style={s.content}>
        {renderScreen()}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 24, paddingTop: 56, paddingBottom: 12,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shieldBadge: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary },
  tabBar: {
    flexDirection: 'row', marginHorizontal: 24, marginBottom: 8,
    backgroundColor: Colors.inputBackground, borderRadius: 12, padding: 4,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 10,
  },
  tabActive: { backgroundColor: Colors.background, shadowColor: Colors.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  tabLabel: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  tabLabelActive: { color: Colors.primary },
  content: { flex: 1 },
});
