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
  Dimensions,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import Colors from '../constants/colors';
import { login } from '../services/api';
import { getAccessToken } from '../services/tokenStorage';
import { getMe } from '../services/api';

const { width } = Dimensions.get('window');

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // ── Auto-redirect if tokens are still valid ──
  useEffect(() => {
    (async () => {
      try {
        const token = await getAccessToken();
        if (token) {
          // Verify the token is actually valid by calling a protected endpoint
          const res = await getMe();
          if (res.success) {
            navigation.replace('Home');
            return;
          }
        }
      } catch {
        // Token invalid / expired – stay on login
      } finally {
        setCheckingAuth(false);
      }
    })();
  }, [navigation]);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const logoScale = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 4,
        tension: 50,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const validate = () => {
    const errs = {};
    if (!email.trim()) errs.email = 'Email or username is required';
    if (!password) errs.password = 'Password is required';
    else if (password.length < 6) errs.password = 'At least 6 characters';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      const isEmail = /\S+@\S+\.\S+/.test(email.trim());
      const payload = isEmail
        ? { email: email.trim(), password }
        : { username: email.trim(), password };

      const result = await login(payload);
      if (result.success) {
        navigation.replace('Home');
      } else {
        Alert.alert('Login Failed', result.message || 'Invalid credentials');
      }
    } catch (err) {
      console.error('Login error:', err);
      const message =
        err.response?.data?.message || err.message || 'Something went wrong. Please try again.';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      {checkingAuth ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Logo / Hero ───────────────────────── */}
          <Animated.View
            style={[
              s.heroSection,
              { opacity: fadeAnim, transform: [{ scale: logoScale }] },
            ]}
          >
            <View style={s.logoCircle}>
              <MaterialCommunityIcons name="chef-hat" size={48} color={Colors.textOnPrimary} />
            </View>
          </Animated.View>

          <Animated.View
            style={[
              s.brandSection,
              { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
            ]}
          >
            <Text style={s.brandName}>Cookify</Text>
            <Text style={s.tagline}>Your personal kitchen companion</Text>
          </Animated.View>

          {/* ── Decorative divider ────────────────── */}
          <Animated.View style={[s.dividerRow, { opacity: fadeAnim }]}>
            <View style={s.dividerLine} />
            <MaterialCommunityIcons name="silverware-fork-knife" size={18} color={Colors.textMuted} />
            <View style={s.dividerLine} />
          </Animated.View>

          {/* ── Form Card ─────────────────────────── */}
          <Animated.View
            style={[
              s.formCard,
              { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
            ]}
          >
            <Text style={s.formTitle}>Welcome Back, Chef!</Text>
            <Text style={s.formSubtitle}>Sign in to access your recipes</Text>

            {/* Email / Username */}
            <View style={s.fieldWrapper}>
              <Text style={s.fieldLabel}>Email or Username</Text>
              <View
                style={[
                  s.inputRow,
                  emailFocused && s.inputRowFocused,
                  errors.email && s.inputRowError,
                ]}
              >
                <Feather
                  name="mail"
                  size={18}
                  color={emailFocused ? Colors.primary : Colors.textMuted}
                  style={s.inputIcon}
                />
                <TextInput
                  style={s.textInput}
                  placeholder="chef@cookify.com"
                  placeholderTextColor={Colors.placeholder}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={(t) => {
                    setEmail(t);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  onFocus={() => setEmailFocused(true)}
                  onBlur={() => setEmailFocused(false)}
                />
              </View>
              {errors.email && <Text style={s.errorText}>{errors.email}</Text>}
            </View>

            {/* Password */}
            <View style={s.fieldWrapper}>
              <Text style={s.fieldLabel}>Password</Text>
              <View
                style={[
                  s.inputRow,
                  passwordFocused && s.inputRowFocused,
                  errors.password && s.inputRowError,
                ]}
              >
                <Feather
                  name="lock"
                  size={18}
                  color={passwordFocused ? Colors.primary : Colors.textMuted}
                  style={s.inputIcon}
                />
                <TextInput
                  style={s.textInput}
                  placeholder="Your secret recipe..."
                  placeholderTextColor={Colors.placeholder}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Feather
                    name={showPassword ? 'eye' : 'eye-off'}
                    size={18}
                    color={Colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
              {errors.password && <Text style={s.errorText}>{errors.password}</Text>}
            </View>

            {/* Forgot password */}
            <TouchableOpacity
              style={s.forgotRow}
              onPress={() => navigation.navigate('ForgotPassword')}
            >
              <Text style={s.forgotText}>Forgot password?</Text>
            </TouchableOpacity>

            {/* Login Button */}
            <TouchableOpacity
              style={[s.primaryButton, loading && s.primaryButtonDisabled]}
              onPress={handleLogin}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={Colors.textOnPrimary} />
              ) : (
                <>
                  <MaterialCommunityIcons name="login" size={20} color={Colors.textOnPrimary} />
                  <Text style={s.primaryButtonText}>Let's Cook!</Text>
                </>
              )}
            </TouchableOpacity>
          </Animated.View>

          {/* ── Bottom toggle ─────────────────────── */}
          <View style={s.bottomRow}>
            <Text style={s.bottomText}>New to the kitchen? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
              <Text style={s.bottomLink}>Create Account</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      )}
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
    paddingTop: 60,
    paddingBottom: 36,
  },

  // Hero
  heroSection: { alignItems: 'center', marginBottom: 12 },
  logoCircle: {
    width: 90,
    height: 90,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadow,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  brandSection: { alignItems: 'center', marginBottom: 18 },
  brandName: { fontSize: 34, fontWeight: '800', color: Colors.primary, letterSpacing: 1 },
  tagline: { fontSize: 14, color: Colors.textSecondary, marginTop: 4 },

  // Divider
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, paddingHorizontal: 20 },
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
  fieldWrapper: { marginBottom: 16 },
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

  // Forgot
  forgotRow: { alignItems: 'flex-end', marginBottom: 20 },
  forgotText: { fontSize: 13, fontWeight: '600', color: Colors.primary },

  // Primary Button
  primaryButton: {
    flexDirection: 'row',
    height: 54,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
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
