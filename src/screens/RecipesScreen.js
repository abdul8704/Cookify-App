import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, Modal,
  ActivityIndicator, StyleSheet, Image, Dimensions, ScrollView,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import Colors from '../constants/colors';
import {
  getAllRecipes, getInventory, getMyFavouriteIds, toggleFavourite,
} from '../services/api';

const { width: SCREEN_W } = Dimensions.get('window');
const CARD_GAP = 12;
const CARD_W = (SCREEN_W - 24 * 2 - CARD_GAP) / 2;
const PLACEHOLDER_IMG = 'https://img.icons8.com/color/96/restaurant.png';

const toTitleCase = (s) => (s ? s.replace(/\b\w/g, (c) => c.toUpperCase()) : '');

export default function RecipesScreen() {
  const navigation = useNavigation();
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [favouriteIds, setFavouriteIds] = useState(new Set());
  const [userIngredientIds, setUserIngredientIds] = useState(new Set());

  // Detail modal
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [togglingFav, setTogglingFav] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [recipeRes, invRes, favRes] = await Promise.all([
        getAllRecipes(),
        getInventory(),
        getMyFavouriteIds(),
      ]);
      if (recipeRes.success) setRecipes(recipeRes.data || []);
      if (invRes.success) {
        const ids = (invRes.data || []).map((i) => String(i.ingredientId?._id || i.ingredientId));
        setUserIngredientIds(new Set(ids));
      }
      if (favRes.success) setFavouriteIds(new Set(favRes.data || []));
    } catch (err) {
      console.error('Fetch recipes data error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filtered = recipes.filter((r) => {
    if (!searchQuery.trim()) return true;
    return r.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const openDetail = (recipe) => {
    setSelectedRecipe(recipe);
    setDetailVisible(true);
  };

  const handleToggleFav = async () => {
    if (!selectedRecipe || togglingFav) return;
    setTogglingFav(true);
    try {
      const res = await toggleFavourite(selectedRecipe._id);
      if (res.success) {
        setFavouriteIds((prev) => {
          const next = new Set(prev);
          if (res.favourited) next.add(selectedRecipe._id);
          else next.delete(selectedRecipe._id);
          return next;
        });
      }
    } catch (err) {
      console.error('Toggle fav error:', err);
    } finally {
      setTogglingFav(false);
    }
  };

  const handleStartCooking = () => {
    setDetailVisible(false);
    navigation.navigate('Cooking', { recipe: selectedRecipe });
  };

  // ── Grid card ──────────────────────────────────────────
  const renderCard = ({ item }) => {
    const isFav = favouriteIds.has(item._id);
    return (
      <TouchableOpacity style={s.card} activeOpacity={0.85} onPress={() => openDetail(item)}>
        <Image source={{ uri: item.imageUrl || PLACEHOLDER_IMG }} style={s.cardImage} />
        {isFav && (
          <View style={s.favBadge}>
            <MaterialCommunityIcons name="heart" size={14} color={Colors.error} />
          </View>
        )}
        <View style={s.cardBody}>
          <Text style={s.cardTitle} numberOfLines={2}>{toTitleCase(item.name)}</Text>
          <Text style={s.cardMeta}>
            {toTitleCase(item.difficulty || 'medium')} · {item.totalDurationMinutes || 0} min
          </Text>
          {item.rating?.average > 0 && (
            <View style={s.ratingRow}>
              <MaterialCommunityIcons name="star" size={13} color="#F59E0B" />
              <Text style={s.ratingText}>{item.rating.average.toFixed(1)}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // ── Ingredient row inside detail modal ─────────────────
  const renderIngredientRow = (ri) => {
    const ingId = String(ri.ingredient?._id || ri.ingredient);
    const has = userIngredientIds.has(ingId);
    const name = ri.ingredient?.name || 'Unknown';
    const imgUrl = ri.ingredient?.image || ri.ingredient?.imageUrl || PLACEHOLDER_IMG;
    return (
      <View
        key={ingId}
        style={[s.ingredientChip, { backgroundColor: has ? '#DCFCE7' : '#FEE2E2' }]}
      >
        <Image source={{ uri: imgUrl }} style={s.ingredientImage} />
        <View style={s.ingredientTextCol}>
          <Text style={[s.ingredientChipText, { color: has ? '#166534' : '#991B1B' }]}>
            {toTitleCase(name)} — {ri.quantity}{ri.unit}
          </Text>
          <Text style={[s.ingredientHintText, { color: has ? '#15803D' : '#B91C1C' }]}>
            {has ? 'You have this' : 'Not in your grocery'}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>Recipes</Text>
      </View>

      {/* Search bar */}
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

      {/* Grid */}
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
          renderItem={renderCard}
          keyExtractor={(item) => item._id}
          numColumns={2}
          columnWrapperStyle={s.gridRow}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* ── Recipe Detail Modal ─────────────────────────── */}
      <Modal visible={detailVisible} animationType="slide" transparent onRequestClose={() => setDetailVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
              {/* Close button */}
              <TouchableOpacity style={s.modalClose} onPress={() => setDetailVisible(false)}>
                <Feather name="x" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>

              {selectedRecipe && (
                <>
                  {/* Image */}
                  <Image
                    source={{ uri: selectedRecipe.imageUrl || PLACEHOLDER_IMG }}
                    style={s.detailImage}
                  />

                  {/* Title & meta */}
                  <Text style={s.detailTitle}>{toTitleCase(selectedRecipe.name)}</Text>
                  <View style={s.metaRow}>
                    <View style={s.metaChip}>
                      <Feather name="clock" size={13} color={Colors.textSecondary} />
                      <Text style={s.metaText}>{selectedRecipe.totalDurationMinutes || 0} min</Text>
                    </View>
                    <View style={s.metaChip}>
                      <Feather name="bar-chart-2" size={13} color={Colors.textSecondary} />
                      <Text style={s.metaText}>{toTitleCase(selectedRecipe.difficulty || 'medium')}</Text>
                    </View>
                    <View style={s.metaChip}>
                      <Feather name="users" size={13} color={Colors.textSecondary} />
                      <Text style={s.metaText}>{selectedRecipe.servings || 1} serving{(selectedRecipe.servings || 1) !== 1 ? 's' : ''}</Text>
                    </View>
                    {selectedRecipe.rating?.average > 0 && (
                      <View style={s.metaChip}>
                        <MaterialCommunityIcons name="star" size={13} color="#F59E0B" />
                        <Text style={s.metaText}>{selectedRecipe.rating.average.toFixed(1)} ({selectedRecipe.rating.count})</Text>
                      </View>
                    )}
                  </View>

                  {/* Description */}
                  {!!selectedRecipe.description && (
                    <Text style={s.detailDesc}>{selectedRecipe.description}</Text>
                  )}

                  {/* Ingredients */}
                  <Text style={s.sectionTitle}>Ingredients</Text>
                  {(selectedRecipe.ingredients || []).map(renderIngredientRow)}

                  {/* Buttons */}
                  <View style={s.btnRow}>
                    <TouchableOpacity
                      style={[s.favBtn, favouriteIds.has(selectedRecipe._id) && s.favBtnActive]}
                      onPress={handleToggleFav}
                      disabled={togglingFav}
                      activeOpacity={0.8}
                    >
                      {togglingFav ? (
                        <ActivityIndicator color={favouriteIds.has(selectedRecipe._id) ? '#fff' : Colors.error} size="small" />
                      ) : (
                        <>
                          <MaterialCommunityIcons
                            name={favouriteIds.has(selectedRecipe._id) ? 'heart' : 'heart-outline'}
                            size={18}
                            color={favouriteIds.has(selectedRecipe._id) ? '#fff' : Colors.error}
                          />
                          <Text style={[s.favBtnText, favouriteIds.has(selectedRecipe._id) && s.favBtnTextActive]}>
                            {favouriteIds.has(selectedRecipe._id) ? 'Favourited' : 'Add to Favourites'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity style={s.cookBtn} onPress={handleStartCooking} activeOpacity={0.8}>
                      <MaterialCommunityIcons name="chef-hat" size={18} color="#fff" />
                      <Text style={s.cookBtnText}>Start Cooking</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ height: 30 }} />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 24, paddingTop: 50, paddingBottom: 4 },
  headerTitle: { fontSize: 26, fontWeight: '800', color: Colors.textPrimary },

  searchRow: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 24, marginVertical: 10,
    height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.textPrimary },

  listContent: { paddingHorizontal: 24, paddingBottom: 30 },
  gridRow: { justifyContent: 'space-between', marginBottom: CARD_GAP },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 15, color: Colors.textSecondary, marginTop: 12 },

  // Card
  card: {
    width: CARD_W, borderRadius: 16, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border, overflow: 'hidden',
  },
  cardImage: { width: '100%', height: CARD_W * 0.7, backgroundColor: Colors.surfaceAlt },
  cardBody: { padding: 10 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  cardMeta: { fontSize: 11, color: Colors.textSecondary, marginTop: 3 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 3 },
  ratingText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  favBadge: {
    position: 'absolute', top: 8, right: 8,
    width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },

  // Detail modal
  modalOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: Colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32, maxHeight: '92%',
  },
  modalClose: {
    alignSelf: 'flex-end', width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  detailImage: {
    width: '100%', height: 200, borderRadius: 18, backgroundColor: Colors.surfaceAlt, marginBottom: 16,
  },
  detailTitle: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary, marginBottom: 8 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  metaChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
    backgroundColor: Colors.surfaceAlt,
  },
  metaText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  detailDesc: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20, marginBottom: 16 },

  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginBottom: 10 },

  ingredientChip: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, paddingHorizontal: 10, paddingVertical: 10, marginBottom: 8,
  },
  ingredientImage: {
    width: 38, height: 38, borderRadius: 10, backgroundColor: '#fff', marginRight: 10,
  },
  ingredientTextCol: { flex: 1 },
  ingredientChipText: { fontSize: 14, fontWeight: '600' },
  ingredientHintText: { fontSize: 11, marginTop: 2 },

  // Buttons
  btnRow: { flexDirection: 'row', gap: 12, marginTop: 20 },
  favBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    height: 50, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.error,
  },
  favBtnActive: { backgroundColor: Colors.error, borderColor: Colors.error },
  favBtnText: { fontSize: 14, fontWeight: '700', color: Colors.error },
  favBtnTextActive: { color: '#fff' },
  cookBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    height: 50, borderRadius: 14, backgroundColor: Colors.primary,
  },
  cookBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
