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
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { getNutritionGoals, updateNutritionGoals } from '../services/api';

const GOAL_OPTIONS = [
    { label: 'Weight Loss', value: 'weightloss' },
    { label: 'Maintain', value: 'maintain' },
    { label: 'Weight Gain', value: 'weightgain' },
];

export default function NutritionGoalsScreen({ navigation }) {
    const { colors } = useTheme();
    const s = makeStyles(colors);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [goalType, setGoalType] = useState('maintain');
    const [dailyCalories, setDailyCalories] = useState('');
    const [protein, setProtein] = useState('');
    const [carbs, setCarbs] = useState('');
    const [fat, setFat] = useState('');
    const [fiber, setFiber] = useState('');

    const fetchGoals = useCallback(async () => {
        try {
            setLoading(true);
            const res = await getNutritionGoals();
            if (res.success && res.data) {
                const d = res.data;
                setGoalType(d.goalType || 'maintain');
                setDailyCalories(d.dailyCalories != null ? String(d.dailyCalories) : '');
                setProtein(d.macros?.protein != null ? String(d.macros.protein) : '');
                setCarbs(d.macros?.carbs != null ? String(d.macros.carbs) : '');
                setFat(d.macros?.fat != null ? String(d.macros.fat) : '');
                setFiber(d.macros?.fiber != null ? String(d.macros.fiber) : '');
            }
        } catch (err) {
            console.error('Fetch goals error:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchGoals();
    }, [fetchGoals]);

    const handleSave = async () => {
        setSaving(true);
        try {
            const payload = {
                goalType,
                dailyCalories: dailyCalories ? Number(dailyCalories) : undefined,
                macros: {
                    protein: protein ? Number(protein) : undefined,
                    carbs: carbs ? Number(carbs) : undefined,
                    fat: fat ? Number(fat) : undefined,
                    fiber: fiber ? Number(fiber) : undefined,
                },
            };

            const res = await updateNutritionGoals(payload);
            if (res.success) {
                Alert.alert('Success', 'Nutrition goals updated.', [
                    { text: 'OK', onPress: () => navigation.goBack() },
                ]);
            } else {
                Alert.alert('Error', res.message || 'Could not update goals.');
            }
        } catch (err) {
            const msg = err.response?.data?.message || err.message || 'Something went wrong.';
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
                <Text style={s.headerTitle}>Nutrition Goals</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView
                contentContainerStyle={s.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* Goal Type */}
                <Text style={s.sectionTitle}>Your Goal</Text>
                <View style={s.chipRow}>
                    {GOAL_OPTIONS.map((opt) => (
                        <TouchableOpacity
                            key={opt.value}
                            style={[s.chip, goalType === opt.value && s.chipActive]}
                            onPress={() => setGoalType(opt.value)}
                        >
                            <Text style={[s.chipText, goalType === opt.value && s.chipTextActive]}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Daily Calories */}
                <Text style={[s.sectionTitle, { marginTop: 24 }]}>Daily Targets</Text>

                <FieldLabel label="Daily Calories (kcal)" colors={colors} />
                <TextInput
                    style={s.input}
                    value={dailyCalories}
                    onChangeText={setDailyCalories}
                    placeholder="2000"
                    placeholderTextColor={colors.placeholder}
                    keyboardType="numeric"
                />

                {/* Macros */}
                <View style={s.row}>
                    <View style={s.halfField}>
                        <FieldLabel label="Protein (g)" colors={colors} />
                        <TextInput
                            style={s.input}
                            value={protein}
                            onChangeText={setProtein}
                            placeholder="100"
                            placeholderTextColor={colors.placeholder}
                            keyboardType="numeric"
                        />
                    </View>
                    <View style={s.halfField}>
                        <FieldLabel label="Carbs (g)" colors={colors} />
                        <TextInput
                            style={s.input}
                            value={carbs}
                            onChangeText={setCarbs}
                            placeholder="250"
                            placeholderTextColor={colors.placeholder}
                            keyboardType="numeric"
                        />
                    </View>
                </View>

                <View style={s.row}>
                    <View style={s.halfField}>
                        <FieldLabel label="Fat (g)" colors={colors} />
                        <TextInput
                            style={s.input}
                            value={fat}
                            onChangeText={setFat}
                            placeholder="70"
                            placeholderTextColor={colors.placeholder}
                            keyboardType="numeric"
                        />
                    </View>
                    <View style={s.halfField}>
                        <FieldLabel label="Fiber (g)" colors={colors} />
                        <TextInput
                            style={s.input}
                            value={fiber}
                            onChangeText={setFiber}
                            placeholder="30"
                            placeholderTextColor={colors.placeholder}
                            keyboardType="numeric"
                        />
                    </View>
                </View>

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
                            <Text style={s.saveBtnText}>Save Goals</Text>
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
        sectionTitle: {
            fontSize: 17,
            fontWeight: '700',
            color: c.textPrimary,
            marginTop: 8,
            marginBottom: 4,
        },
        chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
        chip: {
            paddingHorizontal: 18,
            paddingVertical: 10,
            borderRadius: 20,
            borderWidth: 1.5,
            borderColor: c.border,
            backgroundColor: c.surface,
        },
        chipActive: {
            borderColor: c.primary,
            backgroundColor: c.surfaceAlt,
        },
        chipText: { fontSize: 14, fontWeight: '600', color: c.textSecondary },
        chipTextActive: { color: c.primary },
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
