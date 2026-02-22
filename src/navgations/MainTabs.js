import React, { useState, useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';

import HomeScreen from '../screens/HomeScreen';
import GroceryScreen from '../screens/GroceryScreen';
import PlaceholderScreen from '../components/PlaceholderScreen';
import AdminPanel from '../screens/AdminPanel';
import { getUserData } from '../services/tokenStorage';

const Tab = createBottomTabNavigator();

const RecipesPlaceholder = () => <PlaceholderScreen title="Recipes" />;
const MealPlanPlaceholder = () => <PlaceholderScreen title="Meal Planner" />;
const NutritionPlaceholder = () => <PlaceholderScreen title="Nutrition" />;

export default function MainTabs() {
  const [isAdmin, setIsAdmin] = useState(false);
  const { colors } = useTheme();

  useEffect(() => {
    (async () => {
      const user = await getUserData();
      setIsAdmin(user?.role === 'admin');
    })();
  }, []);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopWidth: 1,
          borderTopColor: colors.tabBarBorder,
          paddingBottom: 24,
          paddingTop: 10,
          height: 80,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ color, size }) => {
          const icons = {
            Home: 'home',
            Grocery: 'shopping-bag',
            Recipes: 'book-open',
            MealPlan: 'calendar',
            Nutrition: 'trending-up',
            Admin: 'shield',
          };
          return <Feather name={icons[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen
        name="Grocery"
        component={GroceryScreen}
        options={{ tabBarLabel: 'Grocery' }}
      />
      <Tab.Screen name="Recipes" component={RecipesPlaceholder} />
      <Tab.Screen
        name="MealPlan"
        component={MealPlanPlaceholder}
        options={{ tabBarLabel: 'Plan' }}
      />
      <Tab.Screen
        name="Nutrition"
        component={NutritionPlaceholder}
        options={{ tabBarLabel: 'Stats' }}
      />
      {isAdmin && (
        <Tab.Screen
          name="Admin"
          component={AdminPanel}
          options={{ tabBarLabel: 'Admin' }}
        />
      )}
    </Tab.Navigator>
  );
}
