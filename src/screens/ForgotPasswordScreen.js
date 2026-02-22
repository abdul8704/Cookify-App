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
import { forgotPassword } from '../services/api';

export default function ForgotPasswordScreen({ navigation }) {
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;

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
    ]).start();
  }, []);

  const validate = () => {
    if (!emailOrUsername.trim()) {
      setError('Email or username is required');
      return false;
    }
    setError('');
    return true;
  };

  const handleSendOTP = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      const isEmail = /\S+@\S+\.\S+/.test(emailOrUsername.trim());
      const payload = isEmail
        ? { email: emailOrUsername.trim() }
        : { username: emailOrUsername.trim() };

      const result = await forgotPassword(payload);
      if (result.success) {
        Alert.alert('OTP Sent', 'Check your email for the verification code.');
        navigation.navigate('VerifyOTP', {
          email: result.data?.email || emailOrUsername.trim(),
        });
      } else {
        Alert.alert('Error', result.message || 'User not found');
      }
    } catch (err) {
      console.error('Forgot password error:', err);
      Alert.alert('Error', err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back button */}
          <TouchableOpacity
            style={s.backButton}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>

          {/* Icon */}
          <Animated.View
            style={[s.heroSection, { opacity: fadeAnim }]}
          >
            <View style={s.iconCircle}>
              <Feather name="key" size={40} color={Colors.textOnPrimary} />
            </View>
          </Animated.View>

          {/* Form Card */}
          <Animated.View
            style={[
              s.formCard,
              { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
            ]}
          >
            <Text style={s.formTitle}>Forgot Password?</Text>
            <Text style={s.formSubtitle}>
              Enter your email or username and we'll send you a verification code to reset your password.
            </Text>

            <View style={s.fieldWrapper}>
              <Text style={s.fieldLabel}>Email or Username</Text>
              <View
                style={[
                  s.inputRow,
                  focused && s.inputRowFocused,
                  error && s.inputRowError,
                ]}
              >
                <Feather
                  name="mail"
                  size={18}
                  color={focused ? Colors.primary : Colors.textMuted}
                  style={s.inputIcon}
                />
                <TextInput
                  style={s.textInput}
                  placeholder="chef@cookify.com or username"
                  placeholderTextColor={Colors.placeholder}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={emailOrUsername}
                  onChangeText={(t) => {
                    setEmailOrUsername(t);
                    if (error) setError('');
                  }}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                />
              </View>
              {error ? <Text style={s.errorText}>{error}</Text> : null}
            </View>

            <TouchableOpacity
              style={[s.primaryButton, loading && s.primaryButtonDisabled]}
              onPress={handleSendOTP}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={Colors.textOnPrimary} />
              ) : (
                <>
                  <Feather name="send" size={18} color={Colors.textOnPrimary} />
                  <Text style={s.primaryButtonText}>Send OTP</Text>
                </>
              )}
            </TouchableOpacity>
          </Animated.View>

          {/* Bottom link */}
          <View style={s.bottomRow}>
            <Text style={s.bottomText}>Remember your password? </Text>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={s.bottomLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 20,
    paddingBottom: 36,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  heroSection: { alignItems: 'center', marginBottom: 24 },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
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
  formTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8 },
  formSubtitle: { fontSize: 14, color: Colors.textSecondary, marginBottom: 24, lineHeight: 20 },
  fieldWrapper: { marginBottom: 20 },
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
  primaryButtonDisabled: { opacity: 0.7 },
  primaryButtonText: { fontSize: 17, fontWeight: '700', color: Colors.textOnPrimary },
  bottomRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  bottomText: { fontSize: 14, color: Colors.textSecondary },
  bottomLink: { fontSize: 14, fontWeight: '700', color: Colors.primary },
});
