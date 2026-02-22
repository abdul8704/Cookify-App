import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import Colors from '../constants/colors';
import { register, checkUsername } from '../services/api';

export default function SignupScreen({ navigation }) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState(null); // null | 'checking' | 'available' | 'taken' | 'error'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  // Debounced username availability check
  const usernameTimer = useRef(null);
  useEffect(() => {
    if (!username.trim() || username.trim().length < 3) {
      setUsernameStatus(null);
      return;
    }
    setUsernameStatus('checking');
    if (usernameTimer.current) clearTimeout(usernameTimer.current);
    usernameTimer.current = setTimeout(async () => {
      try {
        const res = await checkUsername(username.trim());
        setUsernameStatus(res.available ? 'available' : 'taken');
      } catch {
        setUsernameStatus('error');
      }
    }, 500);
    return () => { if (usernameTimer.current) clearTimeout(usernameTimer.current); };
  }, [username]);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 5,
        tension: 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Password strength
  const getPasswordStrength = () => {
    if (!password) return { label: '', color: Colors.disabled, width: '0%' };
    let score = 0;
    if (password.length >= 6) score++;
    if (password.length >= 10) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (score <= 1) return { label: 'Weak', color: Colors.error, width: '20%' };
    if (score <= 2) return { label: 'Fair', color: Colors.warning, width: '40%' };
    if (score <= 3) return { label: 'Good', color: Colors.secondary, width: '60%' };
    if (score <= 4) return { label: 'Strong', color: Colors.accent, width: '80%' };
    return { label: 'Excellent', color: Colors.success, width: '100%' };
  };

  const strength = getPasswordStrength();

  const validate = () => {
    const errs = {};
    if (!fullName.trim()) errs.fullName = 'Name is required';
    if (!username.trim()) errs.username = 'Username is required';
    else if (username.trim().length < 3) errs.username = 'At least 3 characters';
    else if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) errs.username = 'Only letters, numbers & underscores';
    else if (usernameStatus === 'taken') errs.username = 'Username is already taken';
    if (!email.trim()) errs.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Enter a valid email';
    if (!password) errs.password = 'Password is required';
    else if (password.length < 6) errs.password = 'At least 6 characters';
    if (!confirmPassword) errs.confirmPassword = 'Please confirm your password';
    else if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSignup = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      const result = await register({
        name: fullName.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim(),
        password,
      });
      if (result.success) {
        Alert.alert('Success', 'Account created! Please log in.', [
          { text: 'OK', onPress: () => navigation.replace('Login') },
        ]);
      } else {
        Alert.alert('Signup Failed', result.message || 'Could not create account');
      }
    } catch (err) {
      console.error('Signup error:', err);
      const message =
        err.response?.data?.message || err.message || 'Something went wrong. Please try again.';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  const clearError = (field) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const renderField = ({ icon, label, placeholder, value, onChangeText, field, secure, showToggle, toggleValue, onToggle, keyboardType, autoCapitalize, suffix }) => (
    <View style={s.fieldWrapper}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View
        style={[
          s.inputRow,
          focusedField === field && s.inputRowFocused,
          errors[field] && s.inputRowError,
        ]}
      >
        <Feather
          name={icon}
          size={18}
          color={focusedField === field ? Colors.primary : Colors.textMuted}
          style={s.inputIcon}
        />
        <TextInput
          style={s.textInput}
          placeholder={placeholder}
          placeholderTextColor={Colors.placeholder}
          secureTextEntry={secure && !toggleValue}
          keyboardType={keyboardType || 'default'}
          autoCapitalize={autoCapitalize || 'none'}
          autoCorrect={false}
          value={value}
          onChangeText={(t) => {
            onChangeText(t);
            clearError(field);
          }}
          onFocus={() => setFocusedField(field)}
          onBlur={() => setFocusedField(null)}
        />
        {suffix}
        {showToggle && (
          <TouchableOpacity
            onPress={onToggle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather
              name={toggleValue ? 'eye' : 'eye-off'}
              size={18}
              color={Colors.textMuted}
            />
          </TouchableOpacity>
        )}
      </View>
      {errors[field] && <Text style={s.errorText}>{errors[field]}</Text>}
    </View>
  );

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Logo ──────────────────────────────── */}
          <Animated.View
            style={[
              s.heroSection,
              { opacity: fadeAnim, transform: [{ scale: logoScale }] },
            ]}
          >
            <View style={s.logoCircle}>
              <MaterialCommunityIcons name="chef-hat" size={40} color={Colors.textOnPrimary} />
            </View>
          </Animated.View>

          <Animated.View
            style={[
              s.brandSection,
              { opacity: fadeAnim },
            ]}
          >
            <Text style={s.brandName}>Join Cookify</Text>
            <Text style={s.tagline}>Start your culinary journey today</Text>
          </Animated.View>

          {/* ── Decorative divider ────────────────── */}
          <Animated.View style={[s.dividerRow, { opacity: fadeAnim }]}>
            <View style={s.dividerLine} />
            <MaterialCommunityIcons name="pot-steam" size={18} color={Colors.textMuted} />
            <View style={s.dividerLine} />
          </Animated.View>

          {/* ── Form Card ─────────────────────────── */}
          <Animated.View
            style={[
              s.formCard,
              { opacity: fadeAnim },
            ]}
          >
            <Text style={s.formTitle}>Create Your Account</Text>
            <Text style={s.formSubtitle}>Every great chef starts here</Text>

            {renderField({
              icon: 'mail',
              label: 'Email',
              placeholder: 'chef@cookify.com',
              value: email,
              onChangeText: setEmail,
              field: 'email',
              keyboardType: 'email-address',
            })}
            
            {renderField({
              icon: 'user',
              label: 'Full Name',
              placeholder: 'Gordon Ramsay',
              value: fullName,
              onChangeText: setFullName,
              field: 'fullName',
              autoCapitalize: 'words',
            })}

            {renderField({
              icon: 'at-sign',
              label: 'Username',
              placeholder: 'chef_gordon',
              value: username,
              onChangeText: setUsername,
              field: 'username',
              suffix: usernameStatus === 'checking' ? (
                <ActivityIndicator size="small" color={Colors.textMuted} />
              ) : usernameStatus === 'available' ? (
                <Feather name="check-circle" size={18} color={Colors.success} />
              ) : usernameStatus === 'taken' ? (
                <Feather name="x-circle" size={18} color={Colors.error} />
              ) : null,
            })}

            {renderField({
              icon: 'lock',
              label: 'Password',
              placeholder: 'Create a secret recipe...',
              value: password,
              onChangeText: setPassword,
              field: 'password',
              secure: true,
              showToggle: true,
              toggleValue: showPassword,
              onToggle: () => setShowPassword(!showPassword),
            })}

            {/* Password Strength Indicator */}
            {password.length > 0 && (
              <View style={s.strengthWrapper}>
                <View style={s.strengthTrack}>
                  <View
                    style={[
                      s.strengthFill,
                      { width: strength.width, backgroundColor: strength.color },
                    ]}
                  />
                </View>
                <Text style={[s.strengthLabel, { color: strength.color }]}>
                  {strength.label}
                </Text>
              </View>
            )}

            {renderField({
              icon: 'check-circle',
              label: 'Confirm Password',
              placeholder: 'Re-enter your recipe...',
              value: confirmPassword,
              onChangeText: setConfirmPassword,
              field: 'confirmPassword',
              secure: true,
              showToggle: true,
              toggleValue: showConfirm,
              onToggle: () => setShowConfirm(!showConfirm),
            })}

            {/* Signup Button */}
            <TouchableOpacity
              style={[s.primaryButton, loading && s.primaryButtonDisabled]}
              onPress={handleSignup}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={Colors.textOnPrimary} />
              ) : (
                <>
                  <MaterialCommunityIcons name="account-plus" size={20} color={Colors.textOnPrimary} />
                  <Text style={s.primaryButtonText}>Start Cooking!</Text>
                </>
              )}
            </TouchableOpacity>
          </Animated.View>

          {/* ── Bottom toggle ─────────────────────── */}
          <View style={s.bottomRow}>
            <Text style={s.bottomText}>Already a chef? </Text>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={s.bottomLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ─── Styles ──────────────────────────────────────────────────── */
const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 50,
    paddingBottom: 36,
  },

  // Hero
  heroSection: { alignItems: 'center', marginBottom: 8 },
  logoCircle: {
    width: 76,
    height: 76,
    borderRadius: 26,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadow,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  brandSection: { alignItems: 'center', marginBottom: 14 },
  brandName: { fontSize: 30, fontWeight: '800', color: Colors.primary, letterSpacing: 0.5 },
  tagline: { fontSize: 14, color: Colors.textSecondary, marginTop: 4 },

  // Divider
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, paddingHorizontal: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.divider, marginHorizontal: 10 },

  // Form Card
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 24,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  formTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary, marginBottom: 4 },
  formSubtitle: { fontSize: 13, color: Colors.textSecondary, marginBottom: 20 },

  // Fields
  fieldWrapper: { marginBottom: 14 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.inputBackground,
    paddingHorizontal: 14,
  },
  inputRowFocused: {
    borderColor: Colors.borderFocused,
    backgroundColor: Colors.surface,
    shadowColor: Colors.primary,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  inputRowError: { borderColor: Colors.error },
  inputIcon: { marginRight: 10 },
  textInput: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  errorText: { fontSize: 12, color: Colors.error, marginTop: 4, marginLeft: 4 },

  // Password strength
  strengthWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -6,
    marginBottom: 10,
    gap: 10,
  },
  strengthTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.divider,
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: 3,
  },
  strengthLabel: {
    fontSize: 11,
    fontWeight: '600',
    width: 60,
    textAlign: 'right',
  },

  // Primary Button
  primaryButton: {
    flexDirection: 'row',
    height: 54,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  primaryButtonText: { fontSize: 17, fontWeight: '700', color: Colors.textOnPrimary },
  primaryButtonDisabled: {
    opacity: 0.7,
  },

  // Bottom toggle
  bottomRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  bottomText: { fontSize: 14, color: Colors.textSecondary },
  bottomLink: { fontSize: 14, fontWeight: '700', color: Colors.primary },
});
