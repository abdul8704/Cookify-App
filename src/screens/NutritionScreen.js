import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    FlatList,
    Modal,
    TextInput,
    ActivityIndicator,
    Alert,
    StyleSheet,
    Dimensions,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import {
    getNutritionGoals,
    getDailyIntake,
    addMealEntry,
    updateMealEntry,
    removeMealEntry,
    getAllRecipes,
} from '../services/api';

const SCREEN_WIDTH = Dimensions.get('window').width;

const MEAL_SECTIONS = [
    { key: 'breakfast', label: 'Breakfast', icon: 'sunrise' },
    { key: 'lunch', label: 'Lunch', icon: 'sun' },
    { key: 'dinner', label: 'Dinner', icon: 'moon' },
    { key: 'snack1', label: 'Snack 1', icon: 'coffee' },
    { key: 'snack2', label: 'Snack 2', icon: 'coffee' },
];

function todayString() {
    return new Date().toISOString().slice(0, 10);
}

export default function NutritionScreen() {
    const { colors, isDark } = useTheme();
    const s = makeStyles(colors);

    const [loading, setLoading] = useState(true);
    const [goals, setGoals] = useState(null);
    const [intake, setIntake] = useState(null);

    // Add meal modal
    const [addModalVisible, setAddModalVisible] = useState(false);
    const [addMealType, setAddMealType] = useState('');
    const [recipes, setRecipes] = useState([]);
    const [filteredRecipes, setFilteredRecipes] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedRecipe, setSelectedRecipe] = useState(null);
    const [addInputMode, setAddInputMode] = useState('servings'); // 'servings' | 'grams'
    const [addServings, setAddServings] = useState('1');
    const [addGrams, setAddGrams] = useState('');
    const [addStep, setAddStep] = useState('search'); // 'search' | 'quantity'
    const [recipesLoading, setRecipesLoading] = useState(false);
    const [addingMeal, setAddingMeal] = useState(false);

    // Detail/edit modal
    const [detailModalVisible, setDetailModalVisible] = useState(false);
    const [detailEntry, setDetailEntry] = useState(null);
    const [detailMealType, setDetailMealType] = useState('');
    const [editInputMode, setEditInputMode] = useState('servings');
    const [editServings, setEditServings] = useState('');
    const [editGrams, setEditGrams] = useState('');
    const [updatingMeal, setUpdatingMeal] = useState(false);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const [goalsRes, intakeRes] = await Promise.all([
                getNutritionGoals(),
                getDailyIntake(todayString()),
            ]);
            if (goalsRes.success) setGoals(goalsRes.data);
            if (intakeRes.success) setIntake(intakeRes.data);
        } catch (err) {
            console.error('Fetch nutrition data error:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // ── Computed values ────────────────────────
    const totals = intake?.totals || { calories: 0, macros: { protein: 0, carbs: 0, fat: 0, fiber: 0 } };
    const targetCalories = goals?.dailyCalories || 2000;
    const consumedCalories = Math.round(totals.calories || 0);
    const remainingCalories = Math.max(0, targetCalories - consumedCalories);
    const caloriePercent = Math.min(100, Math.round((consumedCalories / targetCalories) * 100));

    const macroData = [
        {
            name: 'Protein',
            value: Math.round(totals.macros?.protein || 0),
            target: goals?.macros?.protein || 100,
            color: '#22c55e',
            icon: 'target',
        },
        {
            name: 'Carbs',
            value: Math.round(totals.macros?.carbs || 0),
            target: goals?.macros?.carbs || 250,
            color: '#fb923c',
            icon: 'hexagon',
        },
        {
            name: 'Fat',
            value: Math.round(totals.macros?.fat || 0),
            target: goals?.macros?.fat || 70,
            color: '#3b82f6',
            icon: 'droplet',
        },
        {
            name: 'Fiber',
            value: Math.round(totals.macros?.fiber || 0),
            target: goals?.macros?.fiber || 30,
            color: '#a855f7',
            icon: 'layers',
        },
    ];

    // ── Helpers ────────────────────────────────
    function getRecipeNutrition(recipe) {
        const n = recipe?.nutritionPer100g || recipe?.nutrition || {};
        return {
            calories: n.calories || 0,
            protein: n.macros?.protein || n.protein || 0,
            carbs: n.macros?.carbs || n.carbs || 0,
            fat: n.macros?.fat || n.fat || 0,
            fiber: n.macros?.fiber || n.fiber || 0,
        };
    }

    function getServingSizeGrams(recipe) {
        return recipe?.servingSizeGrams || 100;
    }

    // ── Add Meal ───────────────────────────────
    const openAddModal = async (mealType) => {
        setAddMealType(mealType);
        setSearchQuery('');
        setSelectedRecipe(null);
        setAddServings('1');
        setAddGrams('');
        setAddInputMode('servings');
        setAddStep('search');
        setAddModalVisible(true);

        if (recipes.length === 0) {
            setRecipesLoading(true);
            try {
                const res = await getAllRecipes();
                const list = res.success ? (res.data || []) : [];
                setRecipes(list);
                setFilteredRecipes(list);
            } catch {
                setRecipes([]);
                setFilteredRecipes([]);
            } finally {
                setRecipesLoading(false);
            }
        } else {
            setFilteredRecipes(recipes);
        }
    };

    const handleSearchRecipes = (text) => {
        setSearchQuery(text);
        if (!text.trim()) {
            setFilteredRecipes(recipes);
        } else {
            const q = text.toLowerCase();
            setFilteredRecipes(
                recipes.filter(
                    (r) =>
                        r.name?.toLowerCase().includes(q) ||
                        r.tags?.some((t) => t.toLowerCase().includes(q))
                )
            );
        }
    };

    const selectRecipe = (recipe) => {
        setSelectedRecipe(recipe);
        setAddGrams(String(getServingSizeGrams(recipe)));
        setAddStep('quantity');
    };

    const confirmAddMeal = async () => {
        if (!selectedRecipe) return;
        setAddingMeal(true);
        try {
            const payload = {
                date: todayString(),
                mealType: addMealType,
                recipeId: selectedRecipe._id,
            };

            if (addInputMode === 'grams') {
                payload.gramsConsumed = Number(addGrams) || 100;
            } else {
                payload.servings = Number(addServings) || 1;
            }

            const res = await addMealEntry(payload);
            if (res.success) {
                setIntake(res.data);
                setAddModalVisible(false);
            }
        } catch (err) {
            Alert.alert('Error', err.response?.data?.message || 'Could not add meal');
        } finally {
            setAddingMeal(false);
        }
    };

    // ── Detail / Edit ──────────────────────────
    const openDetailModal = (entry, mealType) => {
        setDetailEntry(entry);
        setDetailMealType(mealType);
        setEditGrams(String(entry.gramsConsumed || 100));
        setEditServings(String(entry.servings || 1));
        setEditInputMode('grams');
        setDetailModalVisible(true);
    };

    const handleUpdateQuantity = async () => {
        if (!detailEntry) return;
        setUpdatingMeal(true);
        try {
            const payload = {
                date: todayString(),
                mealType: detailMealType,
                mealEntryId: detailEntry._id,
            };

            if (editInputMode === 'grams') {
                payload.gramsConsumed = Number(editGrams) || 100;
            } else {
                payload.servings = Number(editServings) || 1;
            }

            const res = await updateMealEntry(payload);
            if (res.success) {
                setIntake(res.data);
                setDetailModalVisible(false);
            }
        } catch (err) {
            Alert.alert('Error', err.response?.data?.message || 'Could not update meal');
        } finally {
            setUpdatingMeal(false);
        }
    };

    const handleRemoveMeal = () => {
        Alert.alert('Remove Meal', 'Are you sure you want to remove this meal?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Remove',
                style: 'destructive',
                onPress: async () => {
                    try {
                        const res = await removeMealEntry({
                            date: todayString(),
                            mealType: detailMealType,
                            mealEntryId: detailEntry._id,
                        });
                        if (res.success) {
                            setIntake(res.data);
                            setDetailModalVisible(false);
                        }
                    } catch (err) {
                        Alert.alert('Error', err.response?.data?.message || 'Could not remove meal');
                    }
                },
            },
        ]);
    };

    // ── Render helpers ─────────────────────────
    const renderMealItem = (entry, mealType) => {
        const recipe = entry.recipeId; // populated
        const name = recipe?.name || 'Unknown';
        const cal = Math.round(entry.nutritionSnapshot?.calories || 0);
        const grams = entry.gramsConsumed || 0;
        const servings = entry.servings || 0;

        // Show grams; if servings > 0 show that too
        const qtyText = servings > 0 && servings !== 1
            ? `${grams}g · ${servings} servings`
            : `${grams}g`;

        return (
            <TouchableOpacity
                key={entry._id}
                style={s.mealCard}
                activeOpacity={0.8}
                onPress={() => openDetailModal(entry, mealType)}
            >
                <View style={s.mealCardIcon}>
                    <Feather name="book-open" size={18} color={colors.primary} />
                </View>
                <Text style={s.mealCardName} numberOfLines={1}>{name}</Text>
                <Text style={s.mealCardCal}>{cal} kcal</Text>
                <Text style={s.mealCardQty}>{qtyText}</Text>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <View style={[s.root, { alignItems: 'center', justifyContent: 'center' }]}>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <View style={s.root}>
            <StatusBar style={isDark ? 'light' : 'dark'} />

            {/* Header */}
            <View style={s.topBar}>
                <Text style={s.topBarTitle}>Nutrition</Text>
                <TouchableOpacity style={s.refreshBtn} onPress={fetchData}>
                    <Feather name="refresh-cw" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
                {/* ── Calorie Summary Card ─────────── */}
                <View style={s.summaryCard}>
                    <View style={s.summaryRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={s.summaryLabel}>Today's Calories</Text>
                            <Text style={s.summaryValue}>
                                {consumedCalories}
                                <Text style={s.summaryTarget}> / {targetCalories}</Text>
                            </Text>
                            <Text style={s.summaryRemaining}>{remainingCalories} remaining</Text>
                        </View>
                        <View style={s.progressCircle}>
                            <Text style={s.progressPercent}>{caloriePercent}%</Text>
                        </View>
                    </View>
                    <View style={s.progressTrack}>
                        <View
                            style={[
                                s.progressFill,
                                {
                                    width: `${caloriePercent}%`,
                                    backgroundColor:
                                        caloriePercent >= 100 ? colors.error : colors.primaryLight,
                                },
                            ]}
                        />
                    </View>
                </View>

                {/* ── Macro Breakdown ──────────────── */}
                <Text style={s.sectionLabel}>Macros</Text>
                <View style={s.macrosRow}>
                    {macroData.map((macro) => {
                        const pct = macro.target > 0 ? Math.min(100, Math.round((macro.value / macro.target) * 100)) : 0;
                        return (
                            <View key={macro.name} style={s.macroCard}>
                                <View style={s.macroHeaderRow}>
                                    <View style={[s.macroDot, { backgroundColor: macro.color }]} />
                                    <Feather name={macro.icon} size={14} color={macro.color} />
                                </View>
                                <Text style={s.macroName}>{macro.name}</Text>
                                <Text style={s.macroValue}>
                                    {macro.value}
                                    <Text style={s.macroTarget}>/{macro.target}g</Text>
                                </Text>
                                <View style={s.macroBar}>
                                    <View
                                        style={[s.macroBarFill, { width: `${pct}%`, backgroundColor: macro.color }]}
                                    />
                                </View>
                            </View>
                        );
                    })}
                </View>

                {/* ── Meal Sections ────────────────── */}
                {MEAL_SECTIONS.map((section) => {
                    const entries = intake?.meals?.[section.key] || [];
                    return (
                        <View key={section.key} style={s.mealSection}>
                            <View style={s.mealSectionHeader}>
                                <View style={s.mealSectionLeft}>
                                    <Feather name={section.icon} size={18} color={colors.primary} />
                                    <Text style={s.mealSectionTitle}>{section.label}</Text>
                                    <Text style={s.mealSectionCount}>({entries.length})</Text>
                                </View>
                                <TouchableOpacity
                                    style={s.addMealBtn}
                                    onPress={() => openAddModal(section.key)}
                                >
                                    <Feather name="plus" size={18} color={colors.textOnPrimary} />
                                </TouchableOpacity>
                            </View>

                            {entries.length === 0 ? (
                                <TouchableOpacity
                                    style={s.emptyMealCard}
                                    onPress={() => openAddModal(section.key)}
                                    activeOpacity={0.7}
                                >
                                    <Feather name="plus-circle" size={22} color={colors.textMuted} />
                                    <Text style={s.emptyMealText}>Add a meal</Text>
                                </TouchableOpacity>
                            ) : (
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.mealScroll}>
                                    {entries.map((entry) => renderMealItem(entry, section.key))}
                                </ScrollView>
                            )}
                        </View>
                    );
                })}

                <View style={{ height: 24 }} />
            </ScrollView>

            {/* ═══ Add Meal Modal ══════════════════════ */}
            <Modal visible={addModalVisible} animationType="slide" transparent>
                <View style={s.modalOverlay}>
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                        style={s.modalContainer}
                    >
                        <View style={s.modalContent}>
                            {/* Modal header */}
                            <View style={s.modalHeader}>
                                <Text style={s.modalTitle}>
                                    {addStep === 'search' ? 'Select Recipe' : 'How much did you eat?'}
                                </Text>
                                <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                                    <Feather name="x" size={22} color={colors.textPrimary} />
                                </TouchableOpacity>
                            </View>

                            {addStep === 'search' ? (
                                <>
                                    <TextInput
                                        style={s.searchInput}
                                        value={searchQuery}
                                        onChangeText={handleSearchRecipes}
                                        placeholder="Search recipes..."
                                        placeholderTextColor={colors.placeholder}
                                        autoFocus
                                    />
                                    {recipesLoading ? (
                                        <ActivityIndicator
                                            size="small"
                                            color={colors.primary}
                                            style={{ marginTop: 20 }}
                                        />
                                    ) : (
                                        <FlatList
                                            data={filteredRecipes}
                                            keyExtractor={(item) => item._id}
                                            style={s.recipeList}
                                            renderItem={({ item }) => {
                                                const n = getRecipeNutrition(item);
                                                const serving = getServingSizeGrams(item);
                                                return (
                                                    <TouchableOpacity
                                                        style={s.recipeItem}
                                                        onPress={() => selectRecipe(item)}
                                                    >
                                                        <View style={s.recipeItemIcon}>
                                                            <Feather name="book-open" size={16} color={colors.primary} />
                                                        </View>
                                                        <View style={{ flex: 1 }}>
                                                            <Text style={s.recipeItemName}>{item.name}</Text>
                                                            <Text style={s.recipeItemMeta}>
                                                                {n.calories} kcal/100g · {n.protein}g P · {serving}g/serving
                                                            </Text>
                                                        </View>
                                                        <Feather name="chevron-right" size={18} color={colors.textMuted} />
                                                    </TouchableOpacity>
                                                );
                                            }}
                                            ListEmptyComponent={
                                                <Text style={s.emptyListText}>No recipes found</Text>
                                            }
                                        />
                                    )}
                                </>
                            ) : (
                                <View style={s.quantitySection}>
                                    <View style={s.selectedRecipeCard}>
                                        <Text style={s.selectedRecipeName}>{selectedRecipe?.name}</Text>
                                        <Text style={s.selectedRecipeDesc} numberOfLines={2}>
                                            {selectedRecipe?.description || 'No description'}
                                        </Text>
                                        {(() => {
                                            const n = getRecipeNutrition(selectedRecipe);
                                            return (
                                                <View style={s.selectedRecipeNutrition}>
                                                    <Text style={s.nutritionChip}>{n.calories} kcal/100g</Text>
                                                    <Text style={s.nutritionChip}>P: {n.protein}g</Text>
                                                    <Text style={s.nutritionChip}>C: {n.carbs}g</Text>
                                                    <Text style={s.nutritionChip}>F: {n.fat}g</Text>
                                                </View>
                                            );
                                        })()}
                                        <Text style={s.servingHint}>
                                            1 serving = {getServingSizeGrams(selectedRecipe)}g
                                        </Text>
                                    </View>

                                    {/* Toggle: Grams vs Servings */}
                                    <View style={s.inputModeToggle}>
                                        <TouchableOpacity
                                            style={[s.modeBtn, addInputMode === 'servings' && s.modeBtnActive]}
                                            onPress={() => setAddInputMode('servings')}
                                        >
                                            <Text style={[s.modeBtnText, addInputMode === 'servings' && s.modeBtnTextActive]}>
                                                Servings
                                            </Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[s.modeBtn, addInputMode === 'grams' && s.modeBtnActive]}
                                            onPress={() => setAddInputMode('grams')}
                                        >
                                            <Text style={[s.modeBtnText, addInputMode === 'grams' && s.modeBtnTextActive]}>
                                                Grams
                                            </Text>
                                        </TouchableOpacity>
                                    </View>

                                    {addInputMode === 'servings' ? (
                                        <>
                                            <Text style={s.quantityLabel}>Number of servings</Text>
                                            <TextInput
                                                style={s.quantityInput}
                                                value={addServings}
                                                onChangeText={setAddServings}
                                                keyboardType="numeric"
                                                placeholder="1"
                                                placeholderTextColor={colors.placeholder}
                                            />
                                        </>
                                    ) : (
                                        <>
                                            <Text style={s.quantityLabel}>Grams consumed</Text>
                                            <TextInput
                                                style={s.quantityInput}
                                                value={addGrams}
                                                onChangeText={setAddGrams}
                                                keyboardType="numeric"
                                                placeholder={String(getServingSizeGrams(selectedRecipe))}
                                                placeholderTextColor={colors.placeholder}
                                            />
                                        </>
                                    )}

                                    <View style={s.quantityActions}>
                                        <TouchableOpacity
                                            style={s.backStepBtn}
                                            onPress={() => setAddStep('search')}
                                        >
                                            <Feather name="arrow-left" size={16} color={colors.textPrimary} />
                                            <Text style={s.backStepText}>Back</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={s.confirmBtn}
                                            onPress={confirmAddMeal}
                                            disabled={addingMeal}
                                        >
                                            {addingMeal ? (
                                                <ActivityIndicator size="small" color={colors.textOnPrimary} />
                                            ) : (
                                                <>
                                                    <Feather name="plus" size={16} color={colors.textOnPrimary} />
                                                    <Text style={s.confirmBtnText}>Add</Text>
                                                </>
                                            )}
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            {/* ═══ Meal Detail / Edit Modal ══════════════ */}
            <Modal visible={detailModalVisible} animationType="fade" transparent>
                <View style={s.modalOverlay}>
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                        style={s.detailModalContainer}
                    >
                        <View style={s.detailModalContent}>
                            {/* Header */}
                            <View style={s.modalHeader}>
                                <Text style={s.modalTitle}>Meal Details</Text>
                                <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
                                    <Feather name="x" size={22} color={colors.textPrimary} />
                                </TouchableOpacity>
                            </View>

                            {detailEntry && (
                                <ScrollView showsVerticalScrollIndicator={false}>
                                    {/* Recipe info */}
                                    <Text style={s.detailRecipeName}>
                                        {detailEntry.recipeId?.name || 'Unknown Recipe'}
                                    </Text>
                                    <Text style={s.detailRecipeDesc} numberOfLines={3}>
                                        {detailEntry.recipeId?.description || 'No description available'}
                                    </Text>

                                    <Text style={s.servingHint}>
                                        1 serving = {getServingSizeGrams(detailEntry.recipeId)}g ·
                                        You ate {detailEntry.gramsConsumed || 0}g ({detailEntry.servings || 0} servings)
                                    </Text>

                                    {/* Nutrition breakdown */}
                                    <Text style={s.detailSectionTitle}>
                                        Nutrition ({detailEntry.gramsConsumed || 0}g consumed)
                                    </Text>
                                    <View style={s.detailNutritionGrid}>
                                        {[
                                            { label: 'Calories', value: Math.round(detailEntry.nutritionSnapshot?.calories || 0), unit: 'kcal' },
                                            { label: 'Protein', value: Math.round(detailEntry.nutritionSnapshot?.macros?.protein || 0), unit: 'g' },
                                            { label: 'Carbs', value: Math.round(detailEntry.nutritionSnapshot?.macros?.carbs || 0), unit: 'g' },
                                            { label: 'Fat', value: Math.round(detailEntry.nutritionSnapshot?.macros?.fat || 0), unit: 'g' },
                                            { label: 'Fiber', value: Math.round(detailEntry.nutritionSnapshot?.macros?.fiber || 0), unit: 'g' },
                                        ].map((item) => (
                                            <View key={item.label} style={s.detailNutritionItem}>
                                                <Text style={s.detailNutritionValue}>{item.value}{item.unit}</Text>
                                                <Text style={s.detailNutritionLabel}>{item.label}</Text>
                                            </View>
                                        ))}
                                    </View>

                                    {/* Toggle: Grams vs Servings */}
                                    <View style={s.inputModeToggle}>
                                        <TouchableOpacity
                                            style={[s.modeBtn, editInputMode === 'grams' && s.modeBtnActive]}
                                            onPress={() => setEditInputMode('grams')}
                                        >
                                            <Text style={[s.modeBtnText, editInputMode === 'grams' && s.modeBtnTextActive]}>
                                                Grams
                                            </Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[s.modeBtn, editInputMode === 'servings' && s.modeBtnActive]}
                                            onPress={() => setEditInputMode('servings')}
                                        >
                                            <Text style={[s.modeBtnText, editInputMode === 'servings' && s.modeBtnTextActive]}>
                                                Servings
                                            </Text>
                                        </TouchableOpacity>
                                    </View>

                                    {editInputMode === 'grams' ? (
                                        <>
                                            <Text style={s.detailSectionTitle}>Grams consumed</Text>
                                            <TextInput
                                                style={s.quantityInput}
                                                value={editGrams}
                                                onChangeText={setEditGrams}
                                                keyboardType="numeric"
                                                placeholder="100"
                                                placeholderTextColor={colors.placeholder}
                                            />
                                        </>
                                    ) : (
                                        <>
                                            <Text style={s.detailSectionTitle}>Servings</Text>
                                            <TextInput
                                                style={s.quantityInput}
                                                value={editServings}
                                                onChangeText={setEditServings}
                                                keyboardType="numeric"
                                                placeholder="1"
                                                placeholderTextColor={colors.placeholder}
                                            />
                                        </>
                                    )}

                                    {/* Action buttons */}
                                    <View style={s.detailActions}>
                                        <TouchableOpacity
                                            style={s.updateBtn}
                                            onPress={handleUpdateQuantity}
                                            disabled={updatingMeal}
                                        >
                                            {updatingMeal ? (
                                                <ActivityIndicator size="small" color={colors.textOnPrimary} />
                                            ) : (
                                                <>
                                                    <Feather name="check" size={16} color={colors.textOnPrimary} />
                                                    <Text style={s.updateBtnText}>Update</Text>
                                                </>
                                            )}
                                        </TouchableOpacity>
                                        <TouchableOpacity style={s.removeBtn} onPress={handleRemoveMeal}>
                                            <Feather name="trash-2" size={16} color={colors.error} />
                                            <Text style={s.removeBtnText}>Remove</Text>
                                        </TouchableOpacity>
                                    </View>
                                </ScrollView>
                            )}
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>
        </View>
    );
}

/* ═══════════════════════════════════════════════════
   Styles
   ═══════════════════════════════════════════════════ */
function makeStyles(c) {
    return StyleSheet.create({
        root: { flex: 1, backgroundColor: c.background },
        topBar: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 24,
            paddingTop: 54,
            paddingBottom: 10,
            backgroundColor: c.background,
        },
        topBarTitle: { fontSize: 22, fontWeight: '800', color: c.textPrimary, letterSpacing: 0.5 },
        refreshBtn: {
            width: 36,
            height: 36,
            borderRadius: 12,
            backgroundColor: c.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
        },
        scrollContent: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 100 },

        /* ── Summary Card ──── */
        summaryCard: {
            backgroundColor: c.surface,
            borderRadius: 24,
            padding: 20,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: c.border,
        },
        summaryRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
        },
        summaryLabel: { fontSize: 13, color: c.textSecondary, marginBottom: 4 },
        summaryValue: { fontSize: 28, fontWeight: '700', color: c.textPrimary },
        summaryTarget: { fontSize: 16, color: c.textMuted },
        summaryRemaining: { fontSize: 13, color: c.primary, marginTop: 4, fontWeight: '600' },
        progressCircle: {
            width: 68,
            height: 68,
            borderRadius: 22,
            borderWidth: 2.5,
            borderColor: c.primaryLight,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.surfaceAlt,
        },
        progressPercent: { fontSize: 18, fontWeight: '700', color: c.primary },
        progressTrack: {
            marginTop: 14,
            height: 8,
            borderRadius: 999,
            backgroundColor: c.border,
            overflow: 'hidden',
        },
        progressFill: { height: '100%', borderRadius: 999 },

        /* ── Macros ──── */
        sectionLabel: { fontSize: 14, color: c.textSecondary, marginBottom: 8, fontWeight: '600' },
        macrosRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
        macroCard: {
            flex: 1,
            padding: 10,
            borderRadius: 16,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
        },
        macroHeaderRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 6,
        },
        macroDot: { width: 7, height: 7, borderRadius: 4 },
        macroName: { fontSize: 10, color: c.textSecondary, marginBottom: 2 },
        macroValue: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
        macroTarget: { fontSize: 10, color: c.textMuted },
        macroBar: {
            marginTop: 6,
            height: 4,
            borderRadius: 999,
            backgroundColor: c.border,
            overflow: 'hidden',
        },
        macroBarFill: { height: '100%', borderRadius: 999 },

        /* ── Meal sections ──── */
        mealSection: { marginTop: 16 },
        mealSectionHeader: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
        },
        mealSectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
        mealSectionTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
        mealSectionCount: { fontSize: 13, color: c.textMuted },
        addMealBtn: {
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: c.primary,
            alignItems: 'center',
            justifyContent: 'center',
        },
        mealScroll: { marginBottom: 4 },
        mealCard: {
            width: 140,
            padding: 12,
            borderRadius: 16,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            marginRight: 10,
            alignItems: 'center',
        },
        mealCardIcon: {
            width: 36,
            height: 36,
            borderRadius: 12,
            backgroundColor: c.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 6,
        },
        mealCardName: { fontSize: 12, fontWeight: '600', color: c.textPrimary, textAlign: 'center', marginBottom: 2 },
        mealCardCal: { fontSize: 11, color: c.primary, fontWeight: '600' },
        mealCardQty: { fontSize: 10, color: c.textMuted, marginTop: 2 },
        emptyMealCard: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingVertical: 16,
            paddingHorizontal: 20,
            borderRadius: 16,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: c.border,
            backgroundColor: c.surfaceAlt,
        },
        emptyMealText: { fontSize: 13, color: c.textMuted },

        /* ── Modals ──── */
        modalOverlay: {
            flex: 1,
            backgroundColor: c.overlay,
            justifyContent: 'flex-end',
        },
        modalContainer: { maxHeight: '80%' },
        modalContent: {
            backgroundColor: c.background,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: 20,
            paddingHorizontal: 20,
            paddingBottom: 32,
            maxHeight: Dimensions.get('window').height * 0.78,
        },
        modalHeader: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
        },
        modalTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
        searchInput: {
            height: 46,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: c.border,
            backgroundColor: c.inputBackground,
            paddingHorizontal: 14,
            fontSize: 15,
            color: c.textPrimary,
            marginBottom: 12,
        },
        recipeList: { maxHeight: 340 },
        recipeItem: {
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: c.divider,
            gap: 10,
        },
        recipeItemIcon: {
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: c.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
        },
        recipeItemName: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
        recipeItemMeta: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
        emptyListText: { fontSize: 14, color: c.textMuted, textAlign: 'center', marginTop: 24 },

        /* ── Quantity step ──── */
        quantitySection: { paddingVertical: 8 },
        selectedRecipeCard: {
            padding: 16,
            borderRadius: 16,
            backgroundColor: c.surfaceAlt,
            borderWidth: 1,
            borderColor: c.border,
            marginBottom: 16,
        },
        selectedRecipeName: { fontSize: 16, fontWeight: '700', color: c.textPrimary, marginBottom: 4 },
        selectedRecipeDesc: { fontSize: 13, color: c.textSecondary, marginBottom: 10 },
        selectedRecipeNutrition: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
        nutritionChip: {
            fontSize: 11,
            fontWeight: '600',
            color: c.primary,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 8,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            overflow: 'hidden',
        },
        servingHint: {
            fontSize: 12,
            color: c.textMuted,
            marginTop: 8,
            fontStyle: 'italic',
        },

        /* ── Input mode toggle ──── */
        inputModeToggle: {
            flexDirection: 'row',
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: c.border,
            overflow: 'hidden',
            marginBottom: 12,
        },
        modeBtn: {
            flex: 1,
            paddingVertical: 10,
            alignItems: 'center',
            backgroundColor: c.surface,
        },
        modeBtnActive: {
            backgroundColor: c.primary,
        },
        modeBtnText: {
            fontSize: 13,
            fontWeight: '600',
            color: c.textSecondary,
        },
        modeBtnTextActive: {
            color: c.textOnPrimary,
        },

        quantityLabel: {
            fontSize: 14,
            fontWeight: '600',
            color: c.textSecondary,
            marginBottom: 6,
        },
        quantityInput: {
            height: 48,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: c.border,
            backgroundColor: c.inputBackground,
            paddingHorizontal: 14,
            fontSize: 18,
            fontWeight: '600',
            color: c.textPrimary,
            textAlign: 'center',
        },
        quantityActions: {
            flexDirection: 'row',
            gap: 12,
            marginTop: 20,
        },
        backStepBtn: {
            flex: 1,
            flexDirection: 'row',
            height: 48,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: c.border,
            backgroundColor: c.surface,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
        },
        backStepText: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
        confirmBtn: {
            flex: 2,
            flexDirection: 'row',
            height: 48,
            borderRadius: 14,
            backgroundColor: c.primary,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
        },
        confirmBtnText: { fontSize: 15, fontWeight: '700', color: c.textOnPrimary },

        /* ── Detail Modal ──── */
        detailModalContainer: { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },
        detailModalContent: {
            backgroundColor: c.background,
            borderRadius: 24,
            padding: 24,
            maxHeight: Dimensions.get('window').height * 0.75,
            shadowColor: '#000',
            shadowOpacity: 0.15,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 8 },
            elevation: 10,
        },
        detailRecipeName: { fontSize: 18, fontWeight: '700', color: c.textPrimary, marginBottom: 4 },
        detailRecipeDesc: { fontSize: 13, color: c.textSecondary, marginBottom: 8 },
        detailSectionTitle: {
            fontSize: 14,
            fontWeight: '600',
            color: c.textSecondary,
            marginBottom: 8,
            marginTop: 8,
        },
        detailNutritionGrid: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 12,
        },
        detailNutritionItem: {
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 12,
            backgroundColor: c.surfaceAlt,
            borderWidth: 1,
            borderColor: c.border,
            alignItems: 'center',
            minWidth: 70,
        },
        detailNutritionValue: { fontSize: 14, fontWeight: '700', color: c.textPrimary },
        detailNutritionLabel: { fontSize: 10, color: c.textSecondary, marginTop: 2 },
        detailActions: {
            flexDirection: 'row',
            gap: 12,
            marginTop: 20,
        },
        updateBtn: {
            flex: 2,
            flexDirection: 'row',
            height: 48,
            borderRadius: 14,
            backgroundColor: c.primary,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
        },
        updateBtnText: { fontSize: 15, fontWeight: '700', color: c.textOnPrimary },
        removeBtn: {
            flex: 1,
            flexDirection: 'row',
            height: 48,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: c.error,
            backgroundColor: c.surface,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
        },
        removeBtnText: { fontSize: 14, fontWeight: '600', color: c.error },
    });
}
