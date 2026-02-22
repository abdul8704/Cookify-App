import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, Modal,
  ActivityIndicator, Alert, StyleSheet, ScrollView, Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Colors from '../constants/colors';
import {
  getAllIngredients, createIngredient, updateIngredient, deleteIngredient,
} from '../services/api';

const PLACEHOLDER_IMG = 'https://img.icons8.com/color/96/vegetarian-food.png';

const toTitleCase = (str) =>
  str ? str.replace(/\b\w/g, (c) => c.toUpperCase()) : '';

const EMPTY_FORM = {
  name: '',
  category: '',
  baseUnit: 'g',
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  fiber: '',
};

export default function AdminIngredientsScreen() {
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null); // null = create, object = editing
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const fetchIngredients = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAllIngredients();
      if (res.success) setIngredients(res.data || []);
    } catch (err) {
      console.error('Fetch ingredients error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchIngredients(); }, [fetchIngredients]);

  const filtered = ingredients.filter((i) => {
    if (!searchQuery.trim()) return true;
    return i.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setModalVisible(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || '',
      category: item.category || '',
      baseUnit: item.baseUnit || 'g',
      calories: String(item.nutritionPer100g?.calories ?? ''),
      protein: String(item.nutritionPer100g?.macros?.protein ?? ''),
      carbs: String(item.nutritionPer100g?.macros?.carbs ?? ''),
      fat: String(item.nutritionPer100g?.macros?.fat ?? ''),
      fiber: String(item.nutritionPer100g?.macros?.fiber ?? ''),
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      Alert.alert('Validation', 'Name is required');
      return;
    }
    if (!form.calories || isNaN(Number(form.calories))) {
      Alert.alert('Validation', 'Calories must be a valid number');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim() || 'other',
        baseUnit: form.baseUnit.trim() || 'g',
        nutritionPer100g: {
          calories: Number(form.calories),
          macros: {
            protein: Number(form.protein) || 0,
            carbs: Number(form.carbs) || 0,
            fat: Number(form.fat) || 0,
            fiber: Number(form.fiber) || 0,
          },
        },
      };

      let res;
      if (editing) {
        res = await updateIngredient(editing._id, payload);
      } else {
        res = await createIngredient(payload);
      }

      if (res.success) {
        setModalVisible(false);
        fetchIngredients();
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
      'Delete Ingredient',
      `Are you sure you want to delete "${item.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await deleteIngredient(item._id);
              if (res.success) fetchIngredients();
              else Alert.alert('Error', res.message || 'Delete failed');
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Delete failed');
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }) => {
    const cal = item.nutritionPer100g?.calories;
    return (
      <View style={s.itemCard}>
        <Image
          source={{ uri: item.image || PLACEHOLDER_IMG }}
          style={s.itemImage}
        />
        <View style={s.itemInfo}>
          <Text style={s.itemName} numberOfLines={1}>{toTitleCase(item.name)}</Text>
          <Text style={s.itemMeta}>
            {toTitleCase(item.category || 'other')} · {cal != null ? Math.round(cal) : '—'} cal/100g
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
  };

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>Ingredients</Text>
        <Text style={s.headerSubtitle}>{ingredients.length} total</Text>
      </View>

      {/* Search */}
      <View style={s.searchRow}>
        <Feather name="search" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
        <TextInput
          style={s.searchInput}
          placeholder="Search ingredients..."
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

      {/* List */}
      {loading ? (
        <View style={s.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.centered}>
          <Feather name="inbox" size={48} color={Colors.disabled} />
          <Text style={s.emptyText}>
            {searchQuery ? 'No matching ingredients' : 'No ingredients yet'}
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

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={openCreate} activeOpacity={0.85}>
        <Feather name="plus" size={24} color={Colors.textOnPrimary} />
      </TouchableOpacity>

      {/* Create/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false} bounces={false} keyboardShouldPersistTaps="handled">
              <View style={s.modalHeader}>
                <Text style={s.modalTitle}>{editing ? 'Edit Ingredient' : 'New Ingredient'}</Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Feather name="x" size={24} color={Colors.textPrimary} />
                </TouchableOpacity>
              </View>

              <FormField label="Name *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="e.g. Chicken Breast" />
              <FormField label="Category" value={form.category} onChangeText={(v) => setForm({ ...form, category: v })} placeholder="e.g. meat, dairy, vegetable" />
              <FormField label="Base Unit" value={form.baseUnit} onChangeText={(v) => setForm({ ...form, baseUnit: v })} placeholder="g" />

              <Text style={s.sectionTitle}>Nutrition per 100g</Text>
              <FormField label="Calories *" value={form.calories} onChangeText={(v) => setForm({ ...form, calories: v })} placeholder="0" keyboardType="numeric" />
              <View style={s.row}>
                <View style={s.halfField}>
                  <FormField label="Protein (g)" value={form.protein} onChangeText={(v) => setForm({ ...form, protein: v })} placeholder="0" keyboardType="numeric" />
                </View>
                <View style={s.halfField}>
                  <FormField label="Carbs (g)" value={form.carbs} onChangeText={(v) => setForm({ ...form, carbs: v })} placeholder="0" keyboardType="numeric" />
                </View>
              </View>
              <View style={s.row}>
                <View style={s.halfField}>
                  <FormField label="Fat (g)" value={form.fat} onChangeText={(v) => setForm({ ...form, fat: v })} placeholder="0" keyboardType="numeric" />
                </View>
                <View style={s.halfField}>
                  <FormField label="Fiber (g)" value={form.fiber} onChangeText={(v) => setForm({ ...form, fiber: v })} placeholder="0" keyboardType="numeric" />
                </View>
              </View>

              <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
                {saving ? (
                  <ActivityIndicator color={Colors.textOnPrimary} />
                ) : (
                  <Text style={s.saveBtnText}>{editing ? 'Update Ingredient' : 'Create Ingredient'}</Text>
                )}
              </TouchableOpacity>

              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const FormField = ({ label, value, onChangeText, placeholder, keyboardType }) => (
  <View style={s.fieldGroup}>
    <Text style={s.fieldLabel}>{label}</Text>
    <TextInput
      style={s.fieldInput}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={Colors.placeholder}
      keyboardType={keyboardType || 'default'}
    />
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
  modalOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-start', paddingTop: 48 },
  modalContent: {
    backgroundColor: Colors.background, borderRadius: 28,
    marginHorizontal: 8,
    paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32, maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  sectionTitle: {
    fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginTop: 16, marginBottom: 8,
  },
  fieldGroup: { marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
  fieldInput: {
    height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 14, fontSize: 15,
    color: Colors.textPrimary,
  },
  row: { flexDirection: 'row', gap: 12 },
  halfField: { flex: 1 },
  saveBtn: {
    height: 52, borderRadius: 14, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', marginTop: 20,
  },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: Colors.textOnPrimary },
});
