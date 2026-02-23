import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, Image, Modal,
  TextInput, StyleSheet, Dimensions, Alert, Vibration,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';
import { rateRecipe } from '../services/api';

const { width: SCREEN_W } = Dimensions.get('window');
const PLACEHOLDER_IMG = 'https://img.icons8.com/color/96/restaurant.png';
const toTitleCase = (s) => (s ? s.replace(/\b\w/g, (c) => c.toUpperCase()) : '');

/**
 * Try to extract a timer duration from step instruction text.
 * Looks for patterns like "5 minutes", "10 min", "1 hour", "30 seconds", etc.
 * Returns duration in seconds, or 0 if none found.
 */
function extractTimerSeconds(text) {
  if (!text) return 0;
  const regex = /(\d+)\s*(minutes?|mins?|hours?|hrs?|seconds?|secs?)/gi;
  let totalSec = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const val = parseInt(match[1], 10);
    const unit = match[2].toLowerCase();
    if (unit.startsWith('hour') || unit.startsWith('hr')) totalSec += val * 3600;
    else if (unit.startsWith('min')) totalSec += val * 60;
    else totalSec += val;
  }
  return totalSec;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function StepTimer({ seconds }) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (running && remaining > 0) {
      intervalRef.current = setInterval(() => {
        setRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current);
            setRunning(false);
            Vibration.vibrate(500);
            Alert.alert('Timer Done!', 'Time is up for this step.');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [running]);

  const reset = () => {
    clearInterval(intervalRef.current);
    setRunning(false);
    setRemaining(seconds);
  };

  return (
    <View style={ts.timerRow}>
      <MaterialCommunityIcons name="timer-outline" size={18} color={Colors.primary} />
      <Text style={ts.timerText}>{formatTime(remaining)}</Text>
      {!running ? (
        <TouchableOpacity style={ts.timerBtn} onPress={() => setRunning(true)}>
          <Feather name="play" size={14} color="#fff" />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={[ts.timerBtn, { backgroundColor: Colors.warning }]} onPress={() => { clearInterval(intervalRef.current); setRunning(false); }}>
          <Feather name="pause" size={14} color="#fff" />
        </TouchableOpacity>
      )}
      <TouchableOpacity style={[ts.timerBtn, { backgroundColor: Colors.textSecondary }]} onPress={reset}>
        <Feather name="rotate-ccw" size={14} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

export default function CookingScreen({ route, navigation }) {
  const { recipe } = route.params;
  const steps = recipe.steps || [];
  const [checked, setChecked] = useState(steps.map(() => false));

  // Rating modal
  const [ratingVisible, setRatingVisible] = useState(false);
  const [ratingScore, setRatingScore] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const allDone = checked.every(Boolean);

  const toggleStep = (index) => {
    const next = [...checked];
    next[index] = !next[index];
    setChecked(next);

    // If all now done, show rating popup
    if (next.every(Boolean)) {
      setTimeout(() => setRatingVisible(true), 400);
    }
  };

  const handleSubmitRating = async () => {
    if (ratingScore === 0) {
      Alert.alert('Rating', 'Please select a star rating.');
      return;
    }
    setSubmitting(true);
    try {
      await rateRecipe(recipe._id, { score: ratingScore, comment: ratingComment.trim() });
      setRatingVisible(false);
      Alert.alert('Thank you!', 'Your rating has been submitted.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      console.error('Rate error:', err);
      Alert.alert('Error', 'Could not submit rating. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkipRating = () => {
    setRatingVisible(false);
    navigation.goBack();
  };

  return (
    <View style={cs.container}>
      {/* Top bar */}
      <View style={cs.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Feather name="arrow-left" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={cs.topTitle} numberOfLines={1}>{toTitleCase(recipe.name)}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={cs.scrollContent}>
        {/* Recipe image */}
        <Image source={{ uri: recipe.imageUrl || PLACEHOLDER_IMG }} style={cs.heroImage} />

        {/* Recipe info pills */}
        <View style={cs.pillRow}>
          <View style={cs.pill}>
            <Feather name="clock" size={13} color={Colors.textSecondary} />
            <Text style={cs.pillText}>{recipe.totalDurationMinutes || 0} min</Text>
          </View>
          <View style={cs.pill}>
            <Feather name="users" size={13} color={Colors.textSecondary} />
            <Text style={cs.pillText}>{recipe.servings || 1} serving{(recipe.servings || 1) !== 1 ? 's' : ''}</Text>
          </View>
          <View style={cs.pill}>
            <Feather name="bar-chart-2" size={13} color={Colors.textSecondary} />
            <Text style={cs.pillText}>{toTitleCase(recipe.difficulty || 'medium')}</Text>
          </View>
        </View>

        {/* Ingredients summary */}
        <Text style={cs.sectionTitle}>Ingredients</Text>
        {(recipe.ingredients || []).map((ri, idx) => {
          const name = ri.ingredient?.name || 'Unknown';
          return (
            <Text key={idx} style={cs.ingredientLine}>
              • {toTitleCase(name)} — {ri.quantity}{ri.unit}
            </Text>
          );
        })}

        {/* Steps */}
        <Text style={[cs.sectionTitle, { marginTop: 20 }]}>Steps</Text>
        {steps.map((step, index) => {
          const timerSec = extractTimerSeconds(step.instruction);
          return (
            <TouchableOpacity
              key={index}
              style={[cs.stepCard, checked[index] && cs.stepCardDone]}
              activeOpacity={0.8}
              onPress={() => toggleStep(index)}
            >
              {step.mediaUrl ? (
                <Image source={{ uri: step.mediaUrl }} style={cs.stepImageTop} />
              ) : null}
              <View style={cs.stepHeader}>
                <View style={[cs.checkbox, checked[index] && cs.checkboxDone]}>
                  {checked[index] && <Feather name="check" size={14} color="#fff" />}
                </View>
                <Text style={[cs.stepLabel, checked[index] && cs.stepLabelDone]}>Step {index + 1}</Text>
                {step.durationMinutes > 0 && (
                  <Text style={cs.stepDuration}>{step.durationMinutes} min</Text>
                )}
              </View>

              <Text style={[cs.stepInstruction, checked[index] && cs.stepInstructionDone]}>
                {step.instruction}
              </Text>

              {timerSec > 0 && <StepTimer seconds={timerSec} />}
            </TouchableOpacity>
          );
        })}

        {/* Done button (if user hasn't completed all via checkboxes) */}
        {!allDone && (
          <Text style={cs.hintText}>Tap each step to mark it complete</Text>
        )}
        {allDone && (
          <TouchableOpacity style={cs.doneBtn} onPress={() => setRatingVisible(true)} activeOpacity={0.85}>
            <MaterialCommunityIcons name="trophy" size={20} color="#fff" />
            <Text style={cs.doneBtnText}>Finished! Rate this recipe</Text>
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Rating Modal ─────────────────────────────────── */}
      <Modal visible={ratingVisible} transparent animationType="fade" onRequestClose={() => setRatingVisible(false)}>
        <View style={rs.overlay}>
          <View style={rs.card}>
            <MaterialCommunityIcons name="chef-hat" size={40} color={Colors.primary} />
            <Text style={rs.title}>Great job!</Text>
            <Text style={rs.subtitle}>How was this recipe?</Text>

            {/* Star selector */}
            <View style={rs.starRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRatingScore(star)}>
                  <MaterialCommunityIcons
                    name={star <= ratingScore ? 'star' : 'star-outline'}
                    size={36}
                    color={star <= ratingScore ? '#F59E0B' : Colors.disabled}
                  />
                </TouchableOpacity>
              ))}
            </View>

            {/* Comment */}
            <TextInput
              style={rs.commentInput}
              placeholder="Leave a comment (optional)"
              placeholderTextColor={Colors.placeholder}
              value={ratingComment}
              onChangeText={setRatingComment}
              multiline
            />

            <TouchableOpacity style={rs.submitBtn} onPress={handleSubmitRating} disabled={submitting} activeOpacity={0.85}>
              <Text style={rs.submitBtnText}>{submitting ? 'Submitting...' : 'Submit Rating'}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleSkipRating} style={rs.skipBtn}>
              <Text style={rs.skipText}>Skip</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Cooking screen styles ─────────────────────────────────
const cs = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 24, paddingTop: 50, paddingBottom: 12,
  },
  topTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, flex: 1, textAlign: 'center', marginHorizontal: 8 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 40 },
  heroImage: { width: '100%', height: 200, borderRadius: 18, backgroundColor: Colors.surfaceAlt, marginBottom: 16 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: Colors.surfaceAlt,
  },
  pillText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, marginBottom: 10 },
  ingredientLine: { fontSize: 14, color: Colors.textSecondary, marginBottom: 4, paddingLeft: 4 },

  stepCard: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  stepCardDone: { backgroundColor: '#F0FDF4', borderColor: Colors.primaryLight },
  stepHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 },
  checkbox: {
    width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxDone: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  stepLabel: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flex: 1 },
  stepLabelDone: { color: Colors.primaryDark },
  stepDuration: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  stepImageTop: { width: '100%', height: 160, borderRadius: 12, backgroundColor: Colors.surfaceAlt, marginBottom: 10 },
  stepInstruction: { fontSize: 14, color: Colors.textPrimary, lineHeight: 20 },
  stepInstructionDone: { textDecorationLine: 'line-through', color: Colors.textMuted },
  hintText: { textAlign: 'center', fontSize: 13, color: Colors.textMuted, marginTop: 10 },
  doneBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 52, borderRadius: 14, backgroundColor: Colors.primary, marginTop: 16,
  },
  doneBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});

// ── Timer styles ──────────────────────────────────────────
const ts = StyleSheet.create({
  timerRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.divider,
  },
  timerText: { fontSize: 18, fontWeight: '700', color: Colors.primary, minWidth: 55 },
  timerBtn: {
    width: 32, height: 32, borderRadius: 10, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
});

// ── Rating modal styles ───────────────────────────────────
const rs = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: Colors.overlay, alignItems: 'center', justifyContent: 'center' },
  card: {
    width: SCREEN_W - 48, backgroundColor: Colors.background, borderRadius: 24,
    padding: 28, alignItems: 'center',
  },
  title: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary, marginTop: 12 },
  subtitle: { fontSize: 14, color: Colors.textSecondary, marginTop: 4, marginBottom: 16 },
  starRow: { flexDirection: 'row', gap: 6, marginBottom: 16 },
  commentInput: {
    width: '100%', minHeight: 70, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 14, paddingTop: 12,
    fontSize: 14, color: Colors.textPrimary, textAlignVertical: 'top', marginBottom: 16,
  },
  submitBtn: {
    width: '100%', height: 50, borderRadius: 14, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  submitBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  skipBtn: { marginTop: 14 },
  skipText: { fontSize: 14, fontWeight: '600', color: Colors.textMuted },
});
