import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  ActivityIndicator,
  Alert,
  StyleSheet,
  StatusBar,
  Image,
  ScrollView,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';
import {
  getInventory,
  addInventoryItem,
  deleteInventoryItem,
  searchIngredients,
  getIngredientById,
} from '../services/api';

const PLACEHOLDER_IMG = 'https://img.icons8.com/color/96/vegetarian-food.png';

export default function GroceryScreen() {
  const [inventory, setInventory] = useState([]);
  const [loadingInventory, setLoadingInventory] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [modalSearch, setModalSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailInventoryItem, setDetailInventoryItem] = useState(null);

  const fetchInventory = useCallback(async () => {
    try {
      setLoadingInventory(true);
      const res = await getInventory();
      if (res.success) setInventory(res.data || []);
    } catch (err) {
      console.error('Fetch inventory error:', err);
    } finally {
      setLoadingInventory(false);
    }
  }, []);

  useEffect(() => { fetchInventory(); }, [fetchInventory]);

  const filteredInventory = inventory.filter((item) => {
    if (!searchQuery.trim()) return true;
    const name = item.ingredientId?.name || '';
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  useEffect(() => {
    if (!modalSearch.trim() || modalSearch.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchIngredients(modalSearch.trim());
        if (res.success) setSearchResults(res.data || []);
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [modalSearch]);


  const handleAddItem = async (ingredient) => {
    setAdding(ingredient._id);
    try {
      const res = await addInventoryItem({ ingredientId: ingredient._id });
      if (res.success) {
        fetchInventory();
      } else {
        Alert.alert('Error', res.message || 'Could not add item.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Something went wrong.';
      Alert.alert('Error', msg);
    } finally {
      setAdding(null);
    }
  };

  const openDetail = async (inventoryItem) => {
    const ingredientId = inventoryItem.ingredientId?._id || inventoryItem.ingredientId;
    if (!ingredientId) return;
    setDetailInventoryItem(inventoryItem);
    setDetailModalVisible(true);
    setLoadingDetail(true);
    setDetailData(null);
    try {
      const res = await getIngredientById(ingredientId);
      if (res.success) {
        setDetailData(res.data);
      } else {
        Alert.alert('Error', 'Could not load ingredient details.');
        setDetailModalVisible(false);
      }
    } catch (err) {
      console.error('Detail fetch error:', err);
      Alert.alert('Error', 'Could not load ingredient details.');
      setDetailModalVisible(false);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleDelete = (item) => {
    const name = item.ingredientId?.name || 'this item';
    Alert.alert('Remove Item', `Remove ${name} from your grocery list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteInventoryItem(item._id);
            fetchInventory();
            if (detailInventoryItem?._id === item._id) {
              setDetailModalVisible(false);
              setDetailData(null);
              setDetailInventoryItem(null);
            }
          } catch (err) {
            Alert.alert('Error', 'Could not delete item.');
          }
        },
      },
    ]);
  };

  const closeModal = () => {
    setModalVisible(false);
    setModalSearch('');
    setSearchResults([]);
  };

  const isInInventory = (ingredientId) => {
    return inventory.some(
      (item) => (item.ingredientId?._id || item.ingredientId) === ingredientId
    );
  };

  const renderInventoryItem = ({ item }) => {
    const name = item.ingredientId?.name || 'Unknown';
    const imageUrl = item.imageURL || item.ingredientId?.image || PLACEHOLDER_IMG;
    return (
      <TouchableOpacity
        style={s.gridCard}
        onLongPress={() => handleDelete(item)}
        onPress={() => openDetail(item)}
        activeOpacity={0.7}
      >
        <View style={s.gridImageBox}>
          <Image source={{ uri: imageUrl }} style={s.gridImage} />
        </View>
        <Text style={s.gridName} numberOfLines={1}>{name}</Text>
      </TouchableOpacity>
    );
  };

  const renderSearchResult = ({ item }) => {
    const alreadyAdded = isInInventory(item._id);
    return (
      <View style={s.searchResultRow}>
        <View style={s.searchResultLeft}>
          <Image source={{ uri: item.image || PLACEHOLDER_IMG }} style={s.searchResultImage} />
          <Text style={s.searchResultName} numberOfLines={1}>{item.name}</Text>
        </View>
        <TouchableOpacity
          style={[s.searchResultBtn, alreadyAdded && s.searchResultBtnAdded]}
          onPress={() => !alreadyAdded && handleAddItem(item)}
          disabled={alreadyAdded || adding === item._id}
          activeOpacity={0.7}
        >
          {adding === item._id ? (
            <ActivityIndicator size="small" color={Colors.textOnPrimary} />
          ) : alreadyAdded ? (
            <Feather name="check" size={16} color={Colors.primary} />
          ) : (
            <Feather name="plus" size={16} color={Colors.textOnPrimary} />
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const NutritionRow = ({ label, value, unit, color }) => (
    <View style={s.nutriRow}>
      <View style={s.nutriLeft}>
        <View style={[s.nutriDot, { backgroundColor: color || Colors.primary }]} />
        <Text style={s.nutriLabel}>{label}</Text>
      </View>
      <Text style={s.nutriValue}>
        {value !== undefined && value !== null ? `${value}${unit || ''}` : '\u2014'}
      </Text>
    </View>
  );

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      <View style={s.header}>
        <Text style={s.headerTitle}>My Groceries</Text>
        <Text style={s.headerSubtitle}>
          {inventory.length} item{inventory.length !== 1 ? 's' : ''} in your kitchen
        </Text>
      </View>

      <View style={s.searchRow}>
        <Feather name="search" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
        <TextInput
          style={s.searchInput}
          placeholder="Search your groceries..."
          placeholderTextColor={Colors.placeholder}
          value={searchQuery}  
          onChangeText={setSearchQuery}
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Feather name="x" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {loadingInventory ? (
        <View style={s.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filteredInventory.length === 0 ? (
        <View style={s.centered}>
          <MaterialCommunityIcons name="fridge-outline" size={64} color={Colors.disabled} />
          <Text style={s.emptyText}>
            {searchQuery ? 'No matching items' : 'Your grocery list is empty'}
          </Text>
          <Text style={s.emptySubtext}>
            {searchQuery ? 'Try a different search' : 'Tap "Add Ingredient" to get started'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredInventory}
          renderItem={renderInventoryItem}
          keyExtractor={(item) => item._id}
          numColumns={3}
          columnWrapperStyle={s.gridRow}
          contentContainerStyle={s.gridContainer}
          showsVerticalScrollIndicator={false}
        />
      )}

      <View style={s.addButtonContainer}>
        <TouchableOpacity
          style={s.addButton}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.85}
        >
          <Feather name="plus" size={20} color={Colors.textOnPrimary} />
          <Text style={s.addButtonText}>Add Ingredient</Text>
        </TouchableOpacity>
      </View>

      {/* ADD INGREDIENT MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={closeModal}>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Add Ingredient</Text>
              <TouchableOpacity onPress={closeModal}>
                <Feather name="x" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={s.searchRow}>
              <Feather name="search" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
              <TextInput
                style={s.searchInput}
                placeholder="Search ingredients..."
                placeholderTextColor={Colors.placeholder}
                value={modalSearch}
                onChangeText={setModalSearch}
                autoCorrect={false}
                autoFocus
              />
              {modalSearch.length > 0 && (
                <TouchableOpacity onPress={() => { setModalSearch(''); setSearchResults([]); }}>
                  <Feather name="x" size={18} color={Colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {searching ? (
              <View style={s.centeredSmall}>
                <ActivityIndicator size="small" color={Colors.primary} />
              </View>
            ) : searchResults.length === 0 ? (
              <View style={s.centeredSmall}>
                <Text style={s.emptySubtext}>
                  {modalSearch.length < 2 ? 'Type at least 2 characters to search' : 'No ingredients found'}
                </Text>
              </View>
            ) : (
              <FlatList
                data={searchResults}
                renderItem={renderSearchResult}
                keyExtractor={(item) => item._id}
                contentContainerStyle={{ paddingBottom: 8 }}
                showsVerticalScrollIndicator={false}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* INGREDIENT DETAIL MODAL */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => { setDetailModalVisible(false); setDetailData(null); setDetailInventoryItem(null); }}
      >
        <View style={s.detailOverlay}>
          <View style={s.detailContent}>
            {loadingDetail ? (
              <View style={s.detailLoading}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={[s.emptySubtext, { marginTop: 12 }]}>Loading details...</Text>
              </View>
            ) : detailData ? (
              <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                <TouchableOpacity
                  style={s.detailCloseBtn}
                  onPress={() => { setDetailModalVisible(false); setDetailData(null); setDetailInventoryItem(null); }}
                >
                  <Feather name="x" size={24} color={Colors.textPrimary} />
                </TouchableOpacity>

                <View style={s.detailHero}>
                  <Image
                    source={{ uri: detailInventoryItem?.imageURL || detailData.image || PLACEHOLDER_IMG }}
                    style={s.detailImage}
                  />
                  <Text style={s.detailName}>{detailData.name}</Text>
                  {detailData.category && detailData.category !== 'other' && (
                    <View style={s.detailCategoryChip}>
                      <Text style={s.detailCategoryText}>
                        {detailData.category.charAt(0).toUpperCase() + detailData.category.slice(1)}
                      </Text>
                    </View>
                  )}
                </View>

                {detailData.nutritionPer100g && (
                  <View style={s.calorieCard}>
                    <Feather name="zap" size={20} color={Colors.warning} />
                    <View style={{ marginLeft: 12 }}>
                      <Text style={s.calorieValue}>{detailData.nutritionPer100g.calories ?? '\u2014'}</Text>
                      <Text style={s.calorieLabel}>Calories per 100g</Text>
                    </View>
                  </View>
                )}

                {detailData.nutritionPer100g?.macros && (
                  <View style={s.nutriSection}>
                    <Text style={s.nutriSectionTitle}>Macronutrients</Text>
                    <Text style={s.nutriSectionSubtitle}>Per 100g serving</Text>
                    <View style={s.nutriCard}>
                      <NutritionRow label="Protein" value={detailData.nutritionPer100g.macros.protein} unit="g" color="#3B82F6" />
                      <NutritionRow label="Carbs" value={detailData.nutritionPer100g.macros.carbs} unit="g" color="#F59E0B" />
                      <NutritionRow label="Fat" value={detailData.nutritionPer100g.macros.fat} unit="g" color="#EF4444" />
                      <NutritionRow label="Fiber" value={detailData.nutritionPer100g.macros.fiber} unit="g" color="#10B981" />
                    </View>
                  </View>
                )}

                {detailData.nutritionPer100g?.micros && (
                  <View style={s.nutriSection}>
                    <Text style={s.nutriSectionTitle}>Micronutrients</Text>
                    <Text style={s.nutriSectionSubtitle}>Per 100g serving</Text>
                    <View style={s.nutriCard}>
                      <NutritionRow label="Iron" value={detailData.nutritionPer100g.micros.iron} unit="mg" color="#8B5CF6" />
                      <NutritionRow label="Calcium" value={detailData.nutritionPer100g.micros.calcium} unit="mg" color="#06B6D4" />
                      <NutritionRow label="Magnesium" value={detailData.nutritionPer100g.micros.magnesium} unit="mg" color="#EC4899" />
                      <NutritionRow label="Potassium" value={detailData.nutritionPer100g.micros.potassium} unit="mg" color="#F97316" />
                      <NutritionRow label="Sodium" value={detailData.nutritionPer100g.micros.sodium} unit="mg" color="#6366F1" />
                      <NutritionRow label="Zinc" value={detailData.nutritionPer100g.micros.zinc} unit="mg" color="#14B8A6" />
                      <NutritionRow label="Vitamin A" value={detailData.nutritionPer100g.micros.vitaminA} unit="µg" color="#F43F5E" />
                      <NutritionRow label="Vitamin C" value={detailData.nutritionPer100g.micros.vitaminC} unit="mg" color="#FBBF24" />
                      <NutritionRow label="Vitamin D" value={detailData.nutritionPer100g.micros.vitaminD} unit="µg" color="#A78BFA" />
                    </View>
                  </View>
                )}

                <TouchableOpacity style={s.removeButton} onPress={() => handleDelete(detailInventoryItem)} activeOpacity={0.85}>
                  <Feather name="trash-2" size={18} color={Colors.error} />
                  <Text style={s.removeButtonText}>Remove from Groceries</Text>
                </TouchableOpacity>

                <View style={{ height: 40 }} />
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 24, paddingTop: 70, paddingBottom: 8 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 24, marginVertical: 10,
    height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  gridContainer: { paddingHorizontal: 18, paddingBottom: 100 },
  gridRow: { justifyContent: 'flex-start', gap: 10, marginBottom: 10 },
  gridCard: {
    width: '31%', backgroundColor: Colors.surface, borderRadius: 16,
    padding: 10, alignItems: 'center', borderWidth: 1, borderColor: Colors.border,
  },
  gridImageBox: {
    width: 60, height: 60, borderRadius: 14, backgroundColor: Colors.surfaceAlt,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  gridImage: { width: 44, height: 44, borderRadius: 10 },
  gridName: { fontSize: 12, fontWeight: '600', color: Colors.textPrimary, textAlign: 'center' },
  searchResultRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 24, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  searchResultLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12 },
  searchResultImage: { width: 40, height: 40, borderRadius: 10, backgroundColor: Colors.surfaceAlt, marginRight: 12 },
  searchResultName: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary, flex: 1 },
  searchResultBtn: {
    width: 36, height: 36, borderRadius: 12, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  searchResultBtnAdded: { backgroundColor: Colors.surfaceAlt, borderWidth: 1.5, borderColor: Colors.primary },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  centeredSmall: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  emptyText: { fontSize: 17, fontWeight: '600', color: Colors.textSecondary, marginTop: 12 },
  emptySubtext: { fontSize: 13, color: Colors.textMuted, marginTop: 4 },
  addButtonContainer: { position: 'absolute', left: 24, right: 24, bottom: 12 },
  addButton: {
    flexDirection: 'row', height: 50, borderRadius: 16, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: Colors.shadow, shadowOpacity: 0.2, shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  addButtonText: { fontSize: 15, fontWeight: '700', color: Colors.textOnPrimary },
  modalOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-start' },
  modalContent: {
    backgroundColor: Colors.background, borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 56, paddingBottom: 32, maxHeight: '90%',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  detailOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  detailContent: {
    backgroundColor: Colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32, maxHeight: '92%',
  },
  detailLoading: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  detailCloseBtn: { alignSelf: 'flex-end', padding: 4, marginBottom: 4 },
  detailHero: { alignItems: 'center', marginBottom: 20 },
  detailImage: { width: 96, height: 96, borderRadius: 24, backgroundColor: Colors.surfaceAlt, marginBottom: 12 },
  detailName: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center' },
  detailCategoryChip: { marginTop: 8, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, backgroundColor: Colors.surfaceAlt },
  detailCategoryText: { fontSize: 12, fontWeight: '600', color: Colors.primary },
  calorieCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFBEB',
    borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: '#FDE68A',
  },
  calorieValue: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary },
  calorieLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  nutriSection: { marginBottom: 20 },
  nutriSectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary, marginBottom: 2 },
  nutriSectionSubtitle: { fontSize: 12, color: Colors.textMuted, marginBottom: 10 },
  nutriCard: { backgroundColor: Colors.surface, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  nutriRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  nutriLeft: { flexDirection: 'row', alignItems: 'center' },
  nutriDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  nutriLabel: { fontSize: 14, fontWeight: '500', color: Colors.textSecondary },
  nutriValue: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  removeButton: {
    flexDirection: 'row', height: 50, borderRadius: 16, backgroundColor: '#FEF2F2',
    borderWidth: 1.5, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: 8,
  },
  removeButtonText: { fontSize: 15, fontWeight: '700', color: Colors.error },
});
