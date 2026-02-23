import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    FlatList,
    Modal,
    TextInput,
    ActivityIndicator,
    Animated,
    Dimensions,
    StyleSheet,
    Alert,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useFocusEffect } from '@react-navigation/native';
import {
    getMealSchedule,
    addScheduledMeal,
    removeScheduledMeal,
    completeScheduledMeal,
    uncompleteScheduledMeal,
    getNutritionGoals,
    getDailyIntake,
    searchRecipesForMeal,
} from '../services/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SLOT_ORDER = ['breakfast', 'snack1', 'lunch', 'snack2', 'dinner'];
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
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

function toDateString(d) {
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const dy = String(d.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${dy}`;
}

function todayString() {
    return toDateString(new Date());
}

function getWeekDays(baseDate) {
    const days = [];
    const d = new Date(baseDate);
    for (let i = 0; i < 7; i++) {
        const day = new Date(d);
        day.setDate(d.getDate() + i);
        days.push(day);
    }
    return days;
}

function getMonthGrid(year, month) {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDow = firstDay.getDay(); // 0=Sun
    const daysInMonth = lastDay.getDate();

    const grid = [];
    let week = new Array(startDow).fill(null);

    for (let d = 1; d <= daysInMonth; d++) {
        week.push(new Date(year, month, d));
        if (week.length === 7) {
            grid.push(week);
            week = [];
        }
    }
    if (week.length > 0) {
        while (week.length < 7) week.push(null);
        grid.push(week);
    }
    return grid;
}

export default function MealPlanScreen() {
    const { colors } = useTheme();
    const s = makeStyles(colors);
    const today = todayString();

    // Calendar state
    const [selectedDate, setSelectedDate] = useState(today);
    const [calendarExpanded, setCalendarExpanded] = useState(false);
    const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
    const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
    const calendarHeight = useRef(new Animated.Value(0)).current;

    // Data state
    const [schedule, setSchedule] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(null);
    const [calorieGoal, setCalorieGoal] = useState(2000);
    const [calorieConsumed, setCalorieConsumed] = useState(0);

    // Add recipe modal
    const [addModalVisible, setAddModalVisible] = useState(false);
    const [addSlot, setAddSlot] = useState('breakfast');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [searching, setSearching] = useState(false);

    const weekDays = getWeekDays(new Date());

    const fetchSchedule = useCallback(async (date) => {
        try {
            setLoading(true);
            const [schedRes, goalsRes, intakeRes] = await Promise.all([
                getMealSchedule(date).catch(() => null),
                getNutritionGoals().catch(() => null),
                getDailyIntake(date).catch(() => null),
            ]);
            setSchedule(schedRes?.success ? schedRes.data : null);
            setCalorieGoal(goalsRes?.success ? goalsRes.data?.dailyCalories || 2000 : 2000);
            setCalorieConsumed(Math.round(intakeRes?.success ? intakeRes.data?.totals?.calories || 0 : 0));
        } catch (e) {
            console.error('Fetch schedule error:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            fetchSchedule(selectedDate);
        }, [selectedDate, fetchSchedule])
    );

    // Organize meals by slot
    const mealsBySlot = {};
    for (const slot of SLOT_ORDER) mealsBySlot[slot] = [];
    if (schedule?.meals) {
        for (const meal of schedule.meals) {
            if (mealsBySlot[meal.mealSlot]) mealsBySlot[meal.mealSlot].push(meal);
        }
    }

    const totalMeals = schedule?.meals?.length || 0;
    const completedMeals = schedule?.meals?.filter((m) => m.completed).length || 0;
    const recipeProgress = totalMeals > 0 ? (completedMeals / totalMeals) * 100 : 0;
    const calorieProgress = calorieGoal > 0 ? (calorieConsumed / calorieGoal) * 100 : 0;

    // Sort slots: completed slots go to the bottom
    const sortedSlots = [...SLOT_ORDER].sort((a, b) => {
        const aDone = mealsBySlot[a].length > 0 && mealsBySlot[a].every((m) => m.completed);
        const bDone = mealsBySlot[b].length > 0 && mealsBySlot[b].every((m) => m.completed);
        if (aDone === bDone) return SLOT_ORDER.indexOf(a) - SLOT_ORDER.indexOf(b);
        return aDone ? 1 : -1;
    });

    const handleSelectDate = (date) => {
        const ds = toDateString(date);
        setSelectedDate(ds);
    };

    const toggleCalendar = () => {
        const expanding = !calendarExpanded;
        setCalendarExpanded(expanding);
        Animated.timing(calendarHeight, {
            toValue: expanding ? 1 : 0,
            duration: 300,
            useNativeDriver: false,
        }).start();
    };

    const handleToggleComplete = async (mealId, isCurrentlyCompleted) => {
        try {
            setActionLoading(mealId);
            if (isCurrentlyCompleted) {
                await uncompleteScheduledMeal({ date: selectedDate, mealId });
            } else {
                await completeScheduledMeal({ date: selectedDate, mealId });
            }
            await fetchSchedule(selectedDate);
        } catch (e) {
            Alert.alert('Error', e.message || 'Failed to update meal');
        } finally {
            setActionLoading(null);
        }
    };

    const handleRemove = (mealId) => {
        Alert.alert('Remove Meal', 'Remove this recipe from your schedule?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Remove',
                style: 'destructive',
                onPress: async () => {
                    try {
                        setActionLoading(mealId);
                        await removeScheduledMeal({ date: selectedDate, mealId });
                        await fetchSchedule(selectedDate);
                    } catch (e) {
                        Alert.alert('Error', e.message || 'Failed to remove meal');
                    } finally {
                        setActionLoading(null);
                    }
                },
            },
        ]);
    };

    // Search recipes
    const handleSearch = async (q) => {
        setSearchQuery(q);
        if (q.trim().length < 2) {
            setSearchResults([]);
            return;
        }
        try {
            setSearching(true);
            const res = await searchRecipesForMeal(q);
            setSearchResults(res?.success ? res.data || [] : []);
        } catch {
            setSearchResults([]);
        } finally {
            setSearching(false);
        }
    };

    const handleAddRecipe = async (recipeId) => {
        try {
            setSearching(true);
            await addScheduledMeal({ date: selectedDate, recipeId, mealSlot: addSlot });
            setAddModalVisible(false);
            setSearchQuery('');
            setSearchResults([]);
            await fetchSchedule(selectedDate);
        } catch (e) {
            Alert.alert('Error', e.message || 'Failed to add recipe');
        } finally {
            setSearching(false);
        }
    };

    const openAddModal = (slot) => {
        setAddSlot(slot);
        setSearchQuery('');
        setSearchResults([]);
        setAddModalVisible(true);
    };

    // Calendar month navigation
    const prevMonth = () => {
        if (calendarMonth === 0) {
            setCalendarMonth(11);
            setCalendarYear(calendarYear - 1);
        } else {
            setCalendarMonth(calendarMonth - 1);
        }
    };
    const nextMonth = () => {
        if (calendarMonth === 11) {
            setCalendarMonth(0);
            setCalendarYear(calendarYear + 1);
        } else {
            setCalendarMonth(calendarMonth + 1);
        }
    };

    const monthGrid = getMonthGrid(calendarYear, calendarMonth);

    const getRecipeCalories = (meal) => {
        const recipe = meal.recipeId;
        if (!recipe || typeof recipe === 'string') return 0;
        const perServing = recipe.servingSizeGrams || 100;
        const cal = recipe.nutritionPer100g?.calories || 0;
        return Math.round((cal * perServing) / 100);
    };

    return (
        <View style={s.root}>
            {/* Header */}
            <View style={s.topBar}>
                <Text style={s.topBarTitle}>Meal Plan</Text>
                <TouchableOpacity style={s.calendarToggleBtn} onPress={toggleCalendar}>
                    <Feather name={calendarExpanded ? 'chevron-up' : 'calendar'} size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={s.scrollContent}>
                {/* Week Strip */}
                <View style={s.weekStrip}>
                    {weekDays.map((day) => {
                        const ds = toDateString(day);
                        const isSelected = ds === selectedDate;
                        const isToday = ds === today;
                        return (
                            <TouchableOpacity
                                key={ds}
                                style={[s.dayCell, isSelected && s.dayCellSelected]}
                                onPress={() => handleSelectDate(day)}
                            >
                                <Text style={[s.dayName, isSelected && s.dayNameSelected]}>
                                    {DAY_NAMES[day.getDay()]}
                                </Text>
                                <Text style={[s.dayNum, isSelected && s.dayNumSelected, isToday && !isSelected && s.dayNumToday]}>
                                    {day.getDate()}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* Expandable Month Calendar */}
                <Animated.View
                    style={[
                        s.monthCalendarContainer,
                        {
                            maxHeight: calendarHeight.interpolate({ inputRange: [0, 1], outputRange: [0, 400] }),
                            opacity: calendarHeight,
                        },
                    ]}
                >
                    <View style={s.monthHeader}>
                        <TouchableOpacity onPress={prevMonth}>
                            <Feather name="chevron-left" size={22} color={colors.textPrimary} />
                        </TouchableOpacity>
                        <Text style={s.monthTitle}>
                            {MONTH_NAMES[calendarMonth]} {calendarYear}
                        </Text>
                        <TouchableOpacity onPress={nextMonth}>
                            <Feather name="chevron-right" size={22} color={colors.textPrimary} />
                        </TouchableOpacity>
                    </View>

                    <View style={s.monthDayNames}>
                        {DAY_NAMES.map((d) => (
                            <Text key={d} style={s.monthDayNameText}>{d}</Text>
                        ))}
                    </View>

                    {monthGrid.map((week, wi) => (
                        <View key={wi} style={s.monthWeekRow}>
                            {week.map((day, di) => {
                                if (!day) return <View key={di} style={s.monthDayCell} />;
                                const ds = toDateString(day);
                                const isSelected = ds === selectedDate;
                                const isToday = ds === today;
                                return (
                                    <TouchableOpacity
                                        key={di}
                                        style={[s.monthDayCell, isSelected && s.monthDayCellSelected]}
                                        onPress={() => handleSelectDate(day)}
                                    >
                                        <Text
                                            style={[
                                                s.monthDayNum,
                                                isSelected && s.monthDayNumSelected,
                                                isToday && !isSelected && s.monthDayNumToday,
                                            ]}
                                        >
                                            {day.getDate()}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    ))}
                </Animated.View>

                {/* Progress Card */}
                <View style={s.progressCard}>
                    <View style={s.progressRow}>
                        {/* Recipes Progress */}
                        <View style={s.progressItem}>
                            <View style={s.progressCircleOuter}>
                                <View style={[s.progressCircleInner, { borderColor: colors.primary }]}>
                                    <Text style={s.progressCircleText}>{completedMeals}/{totalMeals}</Text>
                                </View>
                            </View>
                            <Text style={s.progressLabel}>Recipes Done</Text>
                            <View style={s.miniTrack}>
                                <View style={[s.miniFill, { width: `${Math.min(100, recipeProgress)}%`, backgroundColor: colors.primary }]} />
                            </View>
                        </View>

                        {/* Calorie Progress */}
                        <View style={s.progressItem}>
                            <View style={s.progressCircleOuter}>
                                <View style={[s.progressCircleInner, { borderColor: '#fb923c' }]}>
                                    <Text style={[s.progressCircleText, { color: '#fb923c' }]}>
                                        {Math.round(calorieProgress)}%
                                    </Text>
                                </View>
                            </View>
                            <Text style={s.progressLabel}>Calorie Goal</Text>
                            <Text style={s.progressSubLabel}>{calorieConsumed}/{calorieGoal} kcal</Text>
                        </View>
                    </View>
                </View>

                {/* Meal Slots */}
                {loading ? (
                    <View style={s.loadingBox}>
                        <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                ) : (
                    sortedSlots.map((slot) => {
                        const meals = mealsBySlot[slot];
                        const slotComplete = meals.length > 0 && meals.every((m) => m.completed);

                        return (
                            <View key={slot} style={[s.slotSection, slotComplete && s.slotSectionDone]}>
                                <View style={s.slotHeader}>
                                    <View style={s.slotHeaderLeft}>
                                        <Feather name={SLOT_ICONS[slot]} size={18} color={slotComplete ? colors.textMuted : colors.primary} />
                                        <Text style={[s.slotTitle, slotComplete && s.slotTitleDone]}>
                                            {SLOT_LABELS[slot]}
                                        </Text>
                                        {slotComplete && meals.length > 0 && (
                                            <View style={s.doneBadge}>
                                                <Feather name="check" size={12} color="#fff" />
                                            </View>
                                        )}
                                    </View>
                                    <TouchableOpacity style={s.addBtn} onPress={() => openAddModal(slot)}>
                                        <Feather name="plus" size={16} color={colors.primary} />
                                    </TouchableOpacity>
                                </View>

                                {meals.length === 0 ? (
                                    <View style={s.emptySlot}>
                                        <Text style={s.emptySlotText}>No recipes scheduled</Text>
                                    </View>
                                ) : (
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.mealRow}>
                                        {meals.map((meal) => {
                                            const recipe = meal.recipeId;
                                            const name = typeof recipe === 'object' ? recipe.name : 'Recipe';
                                            const cal = getRecipeCalories(meal);
                                            const isLoading = actionLoading === String(meal._id);

                                            return (
                                                <View
                                                    key={String(meal._id)}
                                                    style={[s.mealCard, meal.completed && s.mealCardDone]}
                                                >
                                                    <View style={s.mealCardTop}>
                                                        <Text style={[s.mealCardName, meal.completed && s.mealCardNameDone]} numberOfLines={2}>
                                                            {name}
                                                        </Text>
                                                        <TouchableOpacity onPress={() => handleRemove(String(meal._id))}>
                                                            <Feather name="x" size={14} color={colors.textMuted} />
                                                        </TouchableOpacity>
                                                    </View>
                                                    <Text style={s.mealCardCal}>{cal} kcal</Text>

                                                    <TouchableOpacity
                                                        style={meal.completed ? s.undoBtn : s.markDoneBtn}
                                                        onPress={() => handleToggleComplete(String(meal._id), meal.completed)}
                                                        disabled={isLoading}
                                                    >
                                                        {isLoading ? (
                                                            <ActivityIndicator size="small" color={meal.completed ? colors.primary : '#fff'} />
                                                        ) : meal.completed ? (
                                                            <View style={s.completedBadge}>
                                                                <Feather name="check-circle" size={14} color={colors.primary} />
                                                                <Text style={s.completedText}>Done</Text>
                                                            </View>
                                                        ) : (
                                                            <Text style={s.markDoneText}>Mark Done</Text>
                                                        )}
                                                    </TouchableOpacity>
                                                </View>
                                            );
                                        })}
                                    </ScrollView>
                                )}
                            </View>
                        );
                    })
                )}
            </ScrollView>

            {/* Add Recipe Modal */}
            <Modal visible={addModalVisible} animationType="slide" transparent>
                <View style={s.modalOverlay}>
                    <View style={s.modalBox}>
                        <View style={s.modalHeader}>
                            <Text style={s.modalTitle}>Add to {SLOT_LABELS[addSlot]}</Text>
                            <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                                <Feather name="x" size={22} color={colors.textPrimary} />
                            </TouchableOpacity>
                        </View>

                        {/* Slot Selector */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.slotPicker}>
                            {SLOT_ORDER.map((sl) => (
                                <TouchableOpacity
                                    key={sl}
                                    style={[s.slotChip, addSlot === sl && s.slotChipActive]}
                                    onPress={() => setAddSlot(sl)}
                                >
                                    <Text style={[s.slotChipText, addSlot === sl && s.slotChipTextActive]}>
                                        {SLOT_LABELS[sl]}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        {/* Search */}
                        <View style={s.searchRow}>
                            <Feather name="search" size={18} color={colors.textMuted} />
                            <TextInput
                                style={s.searchInput}
                                placeholder="Search recipes..."
                                placeholderTextColor={colors.placeholder}
                                value={searchQuery}
                                onChangeText={handleSearch}
                                autoFocus
                            />
                        </View>

                        {/* Results */}
                        {searching ? (
                            <ActivityIndicator style={{ marginTop: 20 }} color={colors.primary} />
                        ) : (
                            <FlatList
                                data={searchResults}
                                keyExtractor={(item) => String(item._id)}
                                style={s.searchResultsList}
                                ListEmptyComponent={
                                    searchQuery.length >= 2 ? (
                                        <Text style={s.noResults}>No recipes found</Text>
                                    ) : (
                                        <Text style={s.noResults}>Type at least 2 characters to search</Text>
                                    )
                                }
                                renderItem={({ item }) => (
                                    <TouchableOpacity style={s.resultItem} onPress={() => handleAddRecipe(item._id)}>
                                        <View style={s.resultInfo}>
                                            <Text style={s.resultName} numberOfLines={1}>{item.name}</Text>
                                            <Text style={s.resultCal}>
                                                {Math.round(item.nutritionPer100g?.calories || 0)} kcal/100g
                                            </Text>
                                        </View>
                                        <Feather name="plus-circle" size={22} color={colors.primary} />
                                    </TouchableOpacity>
                                )}
                            />
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}

function makeStyles(c) {
    return StyleSheet.create({
        root: { flex: 1, backgroundColor: c.background },

        /* Top Bar */
        topBar: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
            paddingTop: 54,
            paddingBottom: 12,
            backgroundColor: c.background,
        },
        topBarTitle: { fontSize: 22, fontWeight: '800', color: c.textPrimary },
        calendarToggleBtn: {
            width: 40,
            height: 40,
            borderRadius: 14,
            backgroundColor: c.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
        },

        /* Scroll */
        scrollContent: { paddingHorizontal: 20, paddingBottom: 32 },

        /* Week Strip */
        weekStrip: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginBottom: 12,
            backgroundColor: c.surface,
            borderRadius: 20,
            padding: 8,
            borderWidth: 1,
            borderColor: c.border,
        },
        dayCell: {
            flex: 1,
            alignItems: 'center',
            paddingVertical: 10,
            borderRadius: 14,
        },
        dayCellSelected: {
            backgroundColor: c.primary,
        },
        dayName: { fontSize: 11, color: c.textMuted, marginBottom: 4, fontWeight: '600' },
        dayNameSelected: { color: c.textOnPrimary },
        dayNum: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
        dayNumSelected: { color: c.textOnPrimary },
        dayNumToday: { color: c.primary },

        /* Month Calendar */
        monthCalendarContainer: {
            overflow: 'hidden',
            marginBottom: 4,
            backgroundColor: c.surface,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: c.border,
            paddingHorizontal: 8,
        },
        monthHeader: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: 12,
            paddingHorizontal: 8,
        },
        monthTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
        monthDayNames: { flexDirection: 'row', marginBottom: 4 },
        monthDayNameText: {
            flex: 1,
            textAlign: 'center',
            fontSize: 11,
            fontWeight: '600',
            color: c.textMuted,
        },
        monthWeekRow: { flexDirection: 'row', marginBottom: 2 },
        monthDayCell: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            height: 38,
            borderRadius: 10,
        },
        monthDayCellSelected: { backgroundColor: c.primary },
        monthDayNum: { fontSize: 14, color: c.textPrimary, fontWeight: '500' },
        monthDayNumSelected: { color: c.textOnPrimary, fontWeight: '700' },
        monthDayNumToday: { color: c.primary, fontWeight: '700' },

        /* Progress Card */
        progressCard: {
            backgroundColor: c.surface,
            borderRadius: 20,
            padding: 16,
            marginVertical: 12,
            borderWidth: 1,
            borderColor: c.border,
        },
        progressRow: {
            flexDirection: 'row',
            justifyContent: 'space-around',
        },
        progressItem: { alignItems: 'center', flex: 1 },
        progressCircleOuter: {
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: c.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 8,
        },
        progressCircleInner: {
            width: 56,
            height: 56,
            borderRadius: 28,
            borderWidth: 3,
            backgroundColor: c.background,
            alignItems: 'center',
            justifyContent: 'center',
        },
        progressCircleText: { fontSize: 14, fontWeight: '700', color: c.primary },
        progressLabel: { fontSize: 12, fontWeight: '600', color: c.textSecondary, marginBottom: 4 },
        progressSubLabel: { fontSize: 11, color: c.textMuted },
        miniTrack: {
            width: '80%',
            height: 4,
            borderRadius: 2,
            backgroundColor: c.border,
            overflow: 'hidden',
            marginTop: 4,
        },
        miniFill: { height: '100%', borderRadius: 2 },

        /* Meal Slots */
        slotSection: {
            backgroundColor: c.surface,
            borderRadius: 20,
            padding: 16,
            marginBottom: 12,
            borderWidth: 1,
            borderColor: c.border,
        },
        slotSectionDone: { opacity: 0.6 },
        slotHeader: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
        },
        slotHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
        slotTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
        slotTitleDone: { color: c.textMuted, textDecorationLine: 'line-through' },
        doneBadge: {
            backgroundColor: c.primary,
            borderRadius: 10,
            width: 20,
            height: 20,
            alignItems: 'center',
            justifyContent: 'center',
        },
        addBtn: {
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: c.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: c.border,
        },
        emptySlot: { paddingVertical: 12, alignItems: 'center' },
        emptySlotText: { fontSize: 13, color: c.textMuted, fontStyle: 'italic' },
        mealRow: { marginHorizontal: -4 },

        mealCard: {
            width: 150,
            backgroundColor: c.surfaceAlt,
            borderRadius: 16,
            padding: 12,
            marginHorizontal: 4,
            borderWidth: 1,
            borderColor: c.border,
        },
        mealCardDone: {
            borderColor: c.primary,
            backgroundColor: c.surfaceAlt,
        },
        mealCardTop: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: 4,
        },
        mealCardName: { fontSize: 13, fontWeight: '600', color: c.textPrimary, flex: 1, marginRight: 4 },
        mealCardNameDone: { textDecorationLine: 'line-through', color: c.textMuted },
        mealCardCal: { fontSize: 11, color: c.textSecondary, marginBottom: 8 },
        completedBadge: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
        },
        completedText: { fontSize: 12, fontWeight: '600', color: c.primary },
        markDoneBtn: {
            backgroundColor: c.primary,
            borderRadius: 10,
            paddingVertical: 6,
            alignItems: 'center',
        },
        markDoneText: { color: '#fff', fontSize: 12, fontWeight: '600' },

        loadingBox: { paddingVertical: 40, alignItems: 'center' },

        /* Modal */
        modalOverlay: {
            flex: 1,
            backgroundColor: c.overlay,
            justifyContent: 'flex-start',
            paddingTop: 60,
        },
        modalBox: {
            backgroundColor: c.background,
            borderRadius: 24,
            padding: 20,
            marginHorizontal: 12,
            maxHeight: '80%',
        },
        undoBtn: {
            borderRadius: 10,
            paddingVertical: 6,
            alignItems: 'center',
        },
        modalHeader: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
        },
        modalTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
        slotPicker: { flexGrow: 0, marginBottom: 12 },
        slotChip: {
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 12,
            backgroundColor: c.surfaceAlt,
            marginRight: 8,
            borderWidth: 1,
            borderColor: c.border,
        },
        slotChipActive: {
            backgroundColor: c.primary,
            borderColor: c.primary,
        },
        slotChipText: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
        slotChipTextActive: { color: c.textOnPrimary },
        searchRow: {
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: c.inputBackground,
            borderRadius: 14,
            paddingHorizontal: 12,
            paddingVertical: 10,
            marginBottom: 8,
            borderWidth: 1,
            borderColor: c.border,
            gap: 8,
        },
        searchInput: { flex: 1, fontSize: 15, color: c.textPrimary },
        searchResultsList: { maxHeight: 300 },
        noResults: { textAlign: 'center', color: c.textMuted, marginTop: 20, fontSize: 14 },
        resultItem: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: c.divider,
        },
        resultInfo: { flex: 1, marginRight: 12 },
        resultName: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
        resultCal: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
    });
}
