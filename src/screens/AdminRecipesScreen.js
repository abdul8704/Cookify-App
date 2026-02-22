import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, Modal,
  ActivityIndicator, Alert, StyleSheet, ScrollView, Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Colors from '../constants/colors';
import {
  getAllRecipes, createRecipe, updateRecipe, deleteRecipe,
  getAllIngredients,
} from '../services/api';

const PLACEHOLDER_IMG = 'https://img.icons8.com/color/96/restaurant.png';

const toTitleCase = (str) =>
  str ? str.replace(/\b\w/g, (c) => c.toUpperCase()) : '';

const DIFFICULTY_OPTIONS = ['easy', 'medium', 'hard'];
const MEAL_TYPE_OPTIONS = ['breakfast', 'lunch', 'dinner', 'snack'];

const EMPTY_FORM = {
  name: '',
  description: '',
  difficulty: 'medium',
  mealType: 'lunch',
  servings: '1',
  cuisine: '',
  tags: '',
  totalDurationMinutes: '',
};

export default function AdminRecipesScreen() {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [steps, setSteps] = useState([{ stepNumber: 1, instruction: '', durationMinutes: '' }]);
  const [recipeIngredients, setRecipeIngredients] = useState([]);
  const [saving, setSaving] = useState(false);

  // For ingredient picker
  const [allIngredients, setAllIngredients] = useState([]);
  const [ingredientPickerVisible, setIngredientPickerVisible] = useState(false);
  const [ingredientSearch, setIngredientSearch] = useState('');

  const fetchRecipes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAllRecipes();
      if (res.success) setRecipes(res.data || []);
    } catch (err) {
      console.error('Fetch recipes error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAllIngredients = useCallback(async () => {
    try {
      const res = await getAllIngredients();
      if (res.success) setAllIngredients(res.data || []);
    } catch (err) {
      console.error('Fetch ingredients error:', err);
    }
  }, []);

  useEffect(() => { fetchRecipes(); fetchAllIngredients(); }, [fetchRecipes, fetchAllIngredients]);

  const filtered = recipes.filter((r) => {
    if (!searchQuery.trim()) return true;
    return r.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setSteps([{ stepNumber: 1, instruction: '', durationMinutes: '' }]);
    setRecipeIngredients([]);
    setModalVisible(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || '',
      description: item.description || '',
      difficulty: item.difficulty || 'medium',
      mealType: item.mealType || 'lunch',
      servings: String(item.servings || 1),
      cuisine: item.cuisine || '',
      tags: (item.tags || []).join(', '),
      totalDurationMinutes: String(item.totalDurationMinutes || ''),
    });
    setSteps(
      (item.steps || []).map((s) => ({
        stepNumber: s.stepNumber,
        instruction: s.instruction || '',
        durationMinutes: String(s.durationMinutes || ''),
      }))
    );
    setRecipeIngredients(
      (item.ingredients || []).map((ri) => ({
        ingredient: ri.ingredient?._id || ri.ingredient,
        ingredientName: ri.ingredient?.name || 'Unknown',
        quantity: String(ri.quantity || ''),
        unit: ri.unit || 'g',
      }))
    );
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      Alert.alert('Validation', 'Recipe name is required');
      return;
    }
    if (recipeIngredients.length === 0) {
      Alert.alert('Validation', 'At least one ingredient is required');
      return;
    }
    const validSteps = steps.filter((s) => s.instruction.trim());
    if (validSteps.length === 0) {
      Alert.alert('Validation', 'At least one step instruction is required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        difficulty: form.difficulty,
        mealType: form.mealType,
        servings: Number(form.servings) || 1,
        cuisine: form.cuisine.trim(),
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        totalDurationMinutes: Number(form.totalDurationMinutes) || 0,
        ingredients: recipeIngredients.map((ri) => ({
          ingredient: ri.ingredient,
          quantity: Number(ri.quantity) || 0,
          unit: ri.unit || 'g',
        })),
        steps: validSteps.map((s, i) => ({
          stepNumber: i + 1,
          instruction: s.instruction.trim(),
          durationMinutes: Number(s.durationMinutes) || 0,
        })),
      };

      let res;
      if (editing) {
        res = await updateRecipe(editing._id, payload);
      } else {
        res = await createRecipe(payload);
      }

      if (res.success) {
        setModalVisible(false);
        fetchRecipes();
      } else {
        Alert.alert('Error', res.message || 'Operation failed');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || err.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    Alert.alert(
      'Delete Recipe',
      `Are you sure you want to delete "${item.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await deleteRecipe(item._id);
              if (res.success) fetchRecipes();
              else Alert.alert('Error', res.message || 'Delete failed');
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Delete failed');
            }
          },
        },
      ]
    );
  };

  // Step helpers
  const addStep = () => {
    setSteps([...steps, { stepNumber: steps.length + 1, instruction: '', durationMinutes: '' }]);
  };
  const removeStep = (index) => {
    const updated = steps.filter((_, i) => i !== index).map((s, i) => ({ ...s, stepNumber: i + 1 }));
    setSteps(updated);
  };
  const updateStep = (index, field, value) => {
    const updated = [...steps];
    updated[index] = { ...updated[index], [field]: value };
    setSteps(updated);
  };

  // Ingredient helpers
  const addIngredient = (ingredient) => {
    if (recipeIngredients.some((ri) => String(ri.ingredient) === String(ingredient._id))) return;
    setRecipeIngredients([
      ...recipeIngredients,
      { ingredient: ingredient._id, ingredientName: ingredient.name, quantity: '', unit: 'g' },
    ]);
    setIngredientPickerVisible(false);
    setIngredientSearch('');
  };
  const removeIngredient = (index) => {
    setRecipeIngredients(recipeIngredients.filter((_, i) => i !== index));
  };
  const updateRecipeIngredient = (index, field, value) => {
    const updated = [...recipeIngredients];
    updated[index] = { ...updated[index], [field]: value };
    setRecipeIngredients(updated);
  };

  const filteredIngredients = allIngredients.filter((i) => {
    if (!ingredientSearch.trim()) return true;
    return i.name.toLowerCase().includes(ingredientSearch.toLowerCase());
  });

  const renderItem = ({ item }) => (
    <View style={s.itemCard}>
      <Image
        source={{ uri: item.imageUrl || PLACEHOLDER_IMG }}
        style={s.itemImage}
      />
      <View style={s.itemInfo}>
        <Text style={s.itemName} numberOfLines={1}>{toTitleCase(item.name)}</Text>
        <Text style={s.itemMeta}>
          {toTitleCase(item.difficulty || 'medium')} · {item.servings || 1} serving{(item.servings || 1) !== 1 ? 's' : ''} · {item.totalDurationMinutes || 0} min
        </Text>
      </View>
      <View style={s.itemActions}>
        <TouchableOpacity style={s.editBtn} onPress={() => openEdit(item)}>
          <Feather name="edit-2" size={16} color={Colors.info} />
        </TouchableOpacity>
        <TouchableOpacity style={s.deleteBtn} onPress={() => handleDelete(item)}>
          <Feather name="trash-2" size={16} color={Colors.error} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Recipes</Text>
        <Text style={s.headerSubtitle}>{recipes.length} total</Text>
      </View>

      <View style={s.searchRow}>
        <Feather name="search" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
        <TextInput
          style={s.searchInput}
          placeholder="Search recipes..."
          placeholderTextColor={Colors.placeholder}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Feather name="x" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={s.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.centered}>
          <Feather name="book-open" size={48} color={Colors.disabled} />
          <Text style={s.emptyText}>
            {searchQuery ? 'No matching recipes' : 'No recipes yet'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          renderItem={renderItem}
          keyExtractor={(item) => item._id}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <TouchableOpacity style={s.fab} onPress={openCreate} activeOpacity={0.85}>
        <Feather name="plus" size={24} color={Colors.textOnPrimary} />
      </TouchableOpacity>

      {/* Create/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false} bounces={false} keyboardShouldPersistTaps="handled">
              <View style={s.modalHeader}>
                <Text style={s.modalTitle}>{editing ? 'Edit Recipe' : 'New Recipe'}</Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Feather name="x" size={24} color={Colors.textPrimary} />
                </TouchableOpacity>
              </View>

              <FormField label="Name *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="e.g. Chicken Alfredo" />
              <FormField label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="A brief description..." multiline />

              <OptionPicker label="Difficulty" options={DIFFICULTY_OPTIONS} selected={form.difficulty} onSelect={(v) => setForm({ ...form, difficulty: v })} />
              <OptionPicker label="Meal Type" options={MEAL_TYPE_OPTIONS} selected={form.mealType} onSelect={(v) => setForm({ ...form, mealType: v })} />

              <View style={s.row}>
                <View style={s.halfField}>
                  <FormField label="Servings" value={form.servings} onChangeText={(v) => setForm({ ...form, servings: v })} placeholder="1" keyboardType="numeric" />
                </View>
                <View style={s.halfField}>
                  <FormField label="Total Duration (min)" value={form.totalDurationMinutes} onChangeText={(v) => setForm({ ...form, totalDurationMinutes: v })} placeholder="30" keyboardType="numeric" />
                </View>
              </View>

              <FormField label="Cuisine" value={form.cuisine} onChangeText={(v) => setForm({ ...form, cuisine: v })} placeholder="e.g. italian, indian" />
              <FormField label="Tags (comma-separated)" value={form.tags} onChangeText={(v) => setForm({ ...form, tags: v })} placeholder="e.g. quick, healthy, spicy" />

              {/* Ingredients Section */}
              <View style={s.sectionHeader}>
                <Text style={s.sectionTitle}>Ingredients *</Text>
                <TouchableOpacity style={s.addSmallBtn} onPress={() => setIngredientPickerVisible(true)}>
                  <Feather name="plus" size={16} color={Colors.primary} />
                  <Text style={s.addSmallBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
              {recipeIngredients.map((ri, index) => (
                <View key={index} style={s.ingredientRow}>
                  <Text style={s.ingredientName} numberOfLines={1}>{ri.ingredientName}</Text>
                  <TextInput
                    style={s.ingredientQty}
                    value={ri.quantity}
                    onChangeText={(v) => updateRecipeIngredient(index, 'quantity', v)}
                    placeholder="qty"
                    placeholderTextColor={Colors.placeholder}
                    keyboardType="numeric"
                  />
                  <TextInput
                    style={s.ingredientUnit}
                    value={ri.unit}
                    onChangeText={(v) => updateRecipeIngredient(index, 'unit', v)}
                    placeholder="g"
                    placeholderTextColor={Colors.placeholder}
                  />
                  <TouchableOpacity onPress={() => removeIngredient(index)} style={s.removeSmall}>
                    <Feather name="x" size={16} color={Colors.error} />
                  </TouchableOpacity>
                </View>
              ))}

              {/* Steps Section */}
              <View style={s.sectionHeader}>
                <Text style={s.sectionTitle}>Steps *</Text>
                <TouchableOpacity style={s.addSmallBtn} onPress={addStep}>
                  <Feather name="plus" size={16} color={Colors.primary} />
                  <Text style={s.addSmallBtnText}>Add Step</Text>
                </TouchableOpacity>
              </View>
              {steps.map((step, index) => (
                <View key={index} style={s.stepRow}>
                  <View style={s.stepNumberCircle}>
                    <Text style={s.stepNumberText}>{index + 1}</Text>
                  </View>
                  <View style={s.stepFields}>
                    <TextInput
                      style={s.stepInput}
                      value={step.instruction}
                      onChangeText={(v) => updateStep(index, 'instruction', v)}
                      placeholder="Instruction..."
                      placeholderTextColor={Colors.placeholder}
                      multiline
                    />
                    <TextInput
                      style={s.stepDuration}
                      value={step.durationMinutes}
                      onChangeText={(v) => updateStep(index, 'durationMinutes', v)}
                      placeholder="min"
                      placeholderTextColor={Colors.placeholder}
                      keyboardType="numeric"
                    />
                  </View>
                  {steps.length > 1 && (
                    <TouchableOpacity onPress={() => removeStep(index)} style={s.removeSmall}>
                      <Feather name="x" size={16} color={Colors.error} />
                    </TouchableOpacity>
                  )}
                </View>
              ))}

              <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
                {saving ? (
                  <ActivityIndicator color={Colors.textOnPrimary} />
                ) : (
                  <Text style={s.saveBtnText}>{editing ? 'Update Recipe' : 'Create Recipe'}</Text>
                )}
              </TouchableOpacity>

              <View style={{ height: 40 }} />
            </ScrollView>

            {/* Ingredient Picker – inline overlay inside the modal */}
            {ingredientPickerVisible && (
              <View style={s.pickerOverlay}>
                <View style={s.pickerContainer}>
                  <View style={s.modalHeader}>
                    <Text style={s.modalTitle}>Select Ingredient</Text>
                    <TouchableOpacity onPress={() => { setIngredientPickerVisible(false); setIngredientSearch(''); }}>
                      <Feather name="x" size={24} color={Colors.textPrimary} />
                    </TouchableOpacity>
                  </View>
                  <View style={s.searchRow}>
                    <Feather name="search" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
                    <TextInput
                      style={s.searchInput}
                      placeholder="Search ingredients..."
                      placeholderTextColor={Colors.placeholder}
                      value={ingredientSearch}
                      onChangeText={setIngredientSearch}
                      autoFocus
                    />
                  </View>
                  {filteredIngredients.length === 0 ? (
                    <View style={s.pickerEmpty}>
                      <Feather name="search" size={36} color={Colors.disabled} />
                      <Text style={s.pickerEmptyText}>
                        {ingredientSearch.trim() ? `No ingredients matching "${ingredientSearch.trim()}"` : 'No ingredients available'}
                      </Text>
                    </View>
                  ) : (
                    <FlatList
                      data={filteredIngredients.slice(0, 50)}
                      keyExtractor={(item) => item._id}
                      keyboardShouldPersistTaps="handled"
                      renderItem={({ item }) => {
                        const already = recipeIngredients.some((ri) => String(ri.ingredient) === String(item._id));
                        return (
                          <TouchableOpacity
                            style={[s.pickerItem, already && { opacity: 0.4 }]}
                            onPress={() => !already && addIngredient(item)}
                            disabled={already}
                          >
                            <Text style={s.pickerItemName}>{item.name}</Text>
                            {already && <Feather name="check" size={16} color={Colors.primary} />}
                          </TouchableOpacity>
                        );
                      }}
                      showsVerticalScrollIndicator={false}
                    />
                  )}
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const FormField = ({ label, value, onChangeText, placeholder, keyboardType, multiline }) => (
  <View style={s.fieldGroup}>
    <Text style={s.fieldLabel}>{label}</Text>
    <TextInput
      style={[s.fieldInput, multiline && { height: 80, textAlignVertical: 'top', paddingTop: 12 }]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={Colors.placeholder}
      keyboardType={keyboardType || 'default'}
      multiline={multiline}
    />
  </View>
);

const OptionPicker = ({ label, options, selected, onSelect }) => (
  <View style={s.fieldGroup}>
    <Text style={s.fieldLabel}>{label}</Text>
    <View style={s.optionRow}>
      {options.map((opt) => (
        <TouchableOpacity
          key={opt}
          style={[s.optionChip, selected === opt && s.optionChipActive]}
          onPress={() => onSelect(opt)}
        >
          <Text style={[s.optionChipText, selected === opt && s.optionChipTextActive]}>
            {opt.charAt(0).toUpperCase() + opt.slice(1)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  </View>
);

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 4 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 24, marginVertical: 10,
    height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  listContent: { paddingHorizontal: 24, paddingBottom: 100 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 15, color: Colors.textSecondary, marginTop: 12 },
  itemCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 14, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: Colors.border,
  },
  itemImage: {
    width: 44, height: 44, borderRadius: 10, backgroundColor: Colors.surfaceAlt, marginRight: 12,
  },
  itemInfo: { flex: 1, marginRight: 12 },
  itemName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  itemMeta: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  itemActions: { flexDirection: 'row', gap: 8 },
  editBtn: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#EFF6FF',
    alignItems: 'center', justifyContent: 'center',
  },
  deleteBtn: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#FEF2F2',
    alignItems: 'center', justifyContent: 'center',
  },
  fab: {
    position: 'absolute', right: 24, bottom: 24,
    width: 56, height: 56, borderRadius: 16, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.shadow, shadowOpacity: 0.25, shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  modalOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: Colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32, maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 16, marginBottom: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  addSmallBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
    backgroundColor: Colors.surfaceAlt,
  },
  addSmallBtnText: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  fieldGroup: { marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
  fieldInput: {
    height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 14, fontSize: 15,
    color: Colors.textPrimary,
  },
  row: { flexDirection: 'row', gap: 12 },
  halfField: { flex: 1 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.inputBackground,
  },
  optionChipActive: { borderColor: Colors.primary, backgroundColor: Colors.surfaceAlt },
  optionChipText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  optionChipTextActive: { color: Colors.primary },
  ingredientRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8,
    backgroundColor: Colors.surfaceAlt, borderRadius: 10, padding: 10,
  },
  ingredientName: { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  ingredientQty: {
    width: 60, height: 36, borderRadius: 8, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.background, paddingHorizontal: 8, fontSize: 14,
    color: Colors.textPrimary, textAlign: 'center',
  },
  ingredientUnit: {
    width: 50, height: 36, borderRadius: 8, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.background, paddingHorizontal: 8, fontSize: 14,
    color: Colors.textPrimary, textAlign: 'center',
  },
  removeSmall: { padding: 4 },
  stepRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10,
  },
  stepNumberCircle: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', marginTop: 4,
  },
  stepNumberText: { fontSize: 13, fontWeight: '700', color: Colors.textOnPrimary },
  stepFields: { flex: 1 },
  stepInput: {
    borderRadius: 10, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: Colors.textPrimary, minHeight: 44,
  },
  stepDuration: {
    width: 70, height: 36, borderRadius: 8, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 8, fontSize: 13,
    color: Colors.textPrimary, textAlign: 'center', marginTop: 6,
  },
  saveBtn: {
    height: 52, borderRadius: 14, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', marginTop: 20,
  },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: Colors.textOnPrimary },
  pickerItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  pickerItemName: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  pickerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-start',
  },
  pickerContainer: {
    backgroundColor: Colors.background,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
    maxHeight: '55%',
  },
  pickerEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  pickerEmptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 12,
    textAlign: 'center',
  },
});
