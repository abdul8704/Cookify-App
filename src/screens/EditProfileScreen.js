import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  StyleSheet,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { getMyProfile, updateMyProfile } from '../services/api';

const GENDER_OPTIONS = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
  { label: 'Other', value: 'other' },
];

const ACTIVITY_OPTIONS = [
  { label: 'Sedentary', value: 'sedentary' },
  { label: 'Light', value: 'light' },
  { label: 'Moderate', value: 'moderate' },
  { label: 'Active', value: 'active' },
  { label: 'Very Active', value: 'very_active' },
];

export default function EditProfileScreen({ navigation }) {
  const { colors } = useTheme();
  const s = makeStyles(colors);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [activityLevel, setActivityLevel] = useState('');
  const [dietaryPreferences, setDietaryPreferences] = useState('');
  const [allergies, setAllergies] = useState('');

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getMyProfile();
      if (res.success && res.data) {
        const d = res.data;
        setDisplayName(d.displayName || '');
        setBio(d.bio || '');
        setPhone(d.phone || '');
        setGender(d.gender || '');
        setHeight(d.height != null ? String(d.height) : '');
        setWeight(d.weight != null ? String(d.weight) : '');
        setActivityLevel(d.activityLevel || '');
        setDietaryPreferences(
          Array.isArray(d.dietaryPreferences) ? d.dietaryPreferences.join(', ') : ''
        );
        setAllergies(
          Array.isArray(d.allergies) ? d.allergies.join(', ') : ''
        );
      }
    } catch (err) {
      console.error('Fetch profile error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        displayName: displayName.trim(),
        bio: bio.trim(),
        phone: phone.trim(),
        gender,
        height: height ? Number(height) : null,
        weight: weight ? Number(weight) : null,
        activityLevel,
        dietaryPreferences: dietaryPreferences
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        allergies: allergies
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const res = await updateMyProfile(payload);
      if (res.success) {
        Alert.alert('Success', 'Profile updated successfully.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Error', res.message || 'Could not update profile.');
      }
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Something went wrong.';
      Alert.alert('Error', msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[s.container, s.centered]}>
        <StatusBar
          barStyle={colors.background === '#FFFFFF' ? 'dark-content' : 'light-content'}
          backgroundColor={colors.background}
        />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar
        barStyle={colors.background === '#FFFFFF' ? 'dark-content' : 'light-content'}
        backgroundColor={colors.background}
      />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Edit Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Avatar placeholder */}
        <View style={s.avatarSection}>
          <View style={s.avatarCircle}>
            <MaterialCommunityIcons
              name="account"
              size={48}
              color={colors.primary}
            />
          </View>
        </View>

        <Text style={s.sectionTitle}>Personal Info</Text>

        <FieldLabel label="Display Name" colors={colors} />
        <TextInput
          style={s.input}
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Your display name"
          placeholderTextColor={colors.placeholder}
        />

        <FieldLabel label="Bio" colors={colors} />
        <TextInput
          style={[s.input, { height: 80, textAlignVertical: 'top' }]}
          value={bio}
          onChangeText={setBio}
          placeholder="Tell us about yourself"
          placeholderTextColor={colors.placeholder}
          multiline
          maxLength={300}
        />

        <FieldLabel label="Phone" colors={colors} />
        <TextInput
          style={s.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="Phone number"
          placeholderTextColor={colors.placeholder}
          keyboardType="phone-pad"
        />

        <FieldLabel label="Gender" colors={colors} />
        <View style={s.chipRow}>
          {GENDER_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                s.chip,
                gender === opt.value && s.chipActive,
              ]}
              onPress={() => setGender(gender === opt.value ? '' : opt.value)}
            >
              <Text
                style={[
                  s.chipText,
                  gender === opt.value && s.chipTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[s.sectionTitle, { marginTop: 20 }]}>Body & Fitness</Text>

        <View style={s.row}>
          <View style={s.halfField}>
            <FieldLabel label="Height (cm)" colors={colors} />
            <TextInput
              style={s.input}
              value={height}
              onChangeText={setHeight}
              placeholder="170"
              placeholderTextColor={colors.placeholder}
              keyboardType="numeric"
            />
          </View>
          <View style={s.halfField}>
            <FieldLabel label="Weight (kg)" colors={colors} />
            <TextInput
              style={s.input}
              value={weight}
              onChangeText={setWeight}
              placeholder="70"
              placeholderTextColor={colors.placeholder}
              keyboardType="numeric"
            />
          </View>
        </View>

        <FieldLabel label="Activity Level" colors={colors} />
        <View style={s.chipRow}>
          {ACTIVITY_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                s.chip,
                activityLevel === opt.value && s.chipActive,
              ]}
              onPress={() =>
                setActivityLevel(activityLevel === opt.value ? '' : opt.value)
              }
            >
              <Text
                style={[
                  s.chipText,
                  activityLevel === opt.value && s.chipTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[s.sectionTitle, { marginTop: 20 }]}>Dietary</Text>

        <FieldLabel label="Dietary Preferences (comma-separated)" colors={colors} />
        <TextInput
          style={s.input}
          value={dietaryPreferences}
          onChangeText={setDietaryPreferences}
          placeholder="e.g. vegetarian, gluten-free"
          placeholderTextColor={colors.placeholder}
        />

        <FieldLabel label="Allergies (comma-separated)" colors={colors} />
        <TextInput
          style={s.input}
          value={allergies}
          onChangeText={setAllergies}
          placeholder="e.g. peanuts, shellfish"
          placeholderTextColor={colors.placeholder}
        />

        {/* Save button */}
        <TouchableOpacity
          style={s.saveBtn}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color={colors.textOnPrimary} />
          ) : (
            <>
              <Feather name="check" size={18} color={colors.textOnPrimary} />
              <Text style={s.saveBtnText}>Save Changes</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function FieldLabel({ label, colors }) {
  return (
    <Text
      style={{
        fontSize: 13,
        fontWeight: '600',
        color: colors.textSecondary,
        marginBottom: 6,
        marginTop: 12,
      }}
    >
      {label}
    </Text>
  );
}

function makeStyles(c) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    centered: { alignItems: 'center', justifyContent: 'center' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 56,
      paddingBottom: 12,
      backgroundColor: c.background,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: c.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: c.textPrimary,
    },
    scrollContent: { paddingHorizontal: 24, paddingBottom: 24 },
    avatarSection: { alignItems: 'center', marginVertical: 16 },
    avatarCircle: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: c.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: c.primary,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: c.textPrimary,
      marginTop: 8,
      marginBottom: 4,
    },
    input: {
      height: 48,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.inputBackground,
      paddingHorizontal: 14,
      fontSize: 15,
      color: c.textPrimary,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    chip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    chipActive: {
      borderColor: c.primary,
      backgroundColor: c.surfaceAlt,
    },
    chipText: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    chipTextActive: { color: c.primary },
    row: { flexDirection: 'row', gap: 12 },
    halfField: { flex: 1 },
    saveBtn: {
      flexDirection: 'row',
      height: 52,
      borderRadius: 16,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginTop: 28,
      shadowColor: c.shadow,
      shadowOpacity: 0.15,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 3,
    },
    saveBtnText: { fontSize: 16, fontWeight: '700', color: c.textOnPrimary },
  });
}
