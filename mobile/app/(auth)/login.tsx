import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "../../contexts/AuthContext";

export default function LoginScreen() {
  const { mode } = useLocalSearchParams<{ mode: string }>();
  const isSignUp = mode === "signup";

  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [codeSent, setCodeSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [focused, setFocused] = useState(false);
  const { sendVerificationCode, verifyCode } = useAuth();
  const insets = useSafeAreaInsets();

  const otpRefs = useRef<(TextInput | null)[]>([]);
  const phoneInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  useEffect(() => {
    const code = otp.join("");
    if (code.length === 6 && !loading) {
      handleVerifyCode(code);
    }
  }, [otp]);

  const formatPhoneDisplay = (value: string) => {
    const digits = value.replace(/\D/g, "").substring(0, 10);
    if (digits.length === 0) return "";
    if (digits.length <= 3) return `(${digits}`;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const handlePhoneChange = (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits.startsWith("1") && digits.length > 1) {
      setPhoneNumber(digits.substring(1, 11));
    } else {
      setPhoneNumber(digits.substring(0, 10));
    }
  };

  const getE164PhoneNumber = () => {
    return `+1${phoneNumber}`;
  };

  const handleSendCode = async () => {
    if (phoneNumber.length < 10) {
      Alert.alert("Invalid Number", "Please enter a valid 10-digit phone number");
      return;
    }

    setLoading(true);
    try {
      await sendVerificationCode(getE164PhoneNumber());
      setCodeSent(true);
      setResendTimer(60);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to send verification code");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (value: string, index: number) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyCode = async (code?: string) => {
    const verificationCode = code || otp.join("");
    if (verificationCode.length !== 6) {
      Alert.alert("Invalid Code", "Please enter the 6-digit verification code");
      return;
    }

    setLoading(true);
    try {
      await verifyCode(getE164PhoneNumber(), verificationCode);
      router.replace("/(tabs)");
    } catch (error: any) {
      Alert.alert("Verification Failed", error.message || "Invalid or expired code");
      setOtp(["", "", "", "", "", ""]);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const isPhoneValid = phoneNumber.length === 10;

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="light" />

      {/* Blue header section */}
      <View className="bg-accent" style={{ paddingTop: 12 }}>
        {/* Drag indicator */}
        <View className="items-center mb-8">
          <View className="w-10 h-1 rounded-full bg-white/40" />
        </View>
        <View className="px-8 pb-8">
          <Text className="text-4xl font-bold text-white mb-3">
            {codeSent
              ? "Enter Code"
              : isSignUp
              ? "Join Glide Today"
              : "Welcome Back"}
          </Text>
          <Text className="text-white/80 text-lg">
            {codeSent
              ? `We sent a code to +1 ${formatPhoneDisplay(phoneNumber)}`
              : "Enter your phone number to continue"}
          </Text>
        </View>
      </View>

      {/* Main content */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 bg-white"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          className="flex-1"
        >
          <View
            className="flex-1 px-6 pt-8"
            style={{ paddingBottom: Math.max(insets.bottom, 24) }}
          >
            {!codeSent ? (
              <>
                {/* Phone Input */}
                <View className="mb-6">
                  <Text className="text-primary-700 font-medium mb-2">
                    Phone Number
                  </Text>
                  <View className="flex-row items-center">
                    <View className="bg-primary-100 rounded-xl px-4 py-4 mr-2">
                      <Text className="text-primary-700 font-semibold">+1</Text>
                    </View>
                    <TextInput
                      ref={phoneInputRef}
                      placeholder="(555) 123-4567"
                      placeholderTextColor="#94A3B8"
                      value={formatPhoneDisplay(phoneNumber)}
                      onChangeText={handlePhoneChange}
                      keyboardType="phone-pad"
                      autoFocus
                      style={{
                        flex: 1,
                        fontSize: 18,
                        paddingVertical: 14,
                        paddingHorizontal: 16,
                        borderWidth: 1,
                        borderColor: focused ? '#4169E1' : '#E2E8F0',
                        borderRadius: 12,
                        backgroundColor: '#F8FAFC',
                      }}
                      onFocus={() => setFocused(true)}
                      onBlur={() => setFocused(false)}
                    />
                  </View>
                </View>

                {/* Continue Button */}
                <TouchableOpacity
                  className={`rounded-xl items-center justify-center h-14 ${
                    isPhoneValid && !loading ? "bg-accent" : "bg-primary-200"
                  }`}
                  onPress={handleSendCode}
                  disabled={!isPhoneValid || loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text className={`font-semibold text-base ${
                      isPhoneValid ? "text-white" : "text-primary-400"
                    }`}>
                      Continue
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* OTP Input */}
                <View className="mb-6">
                  <View className="flex-row justify-between">
                    {otp.map((digit, index) => (
                      <TextInput
                        key={index}
                        ref={(ref) => { otpRefs.current[index] = ref; }}
                        value={digit}
                        onChangeText={(v) => handleOtpChange(v, index)}
                        onKeyPress={(e) => handleOtpKeyPress(e, index)}
                        keyboardType="number-pad"
                        maxLength={1}
                        selectTextOnFocus
                        style={{
                          width: 50,
                          height: 60,
                          borderWidth: 1,
                          borderColor: digit ? '#4169E1' : '#E2E8F0',
                          borderRadius: 12,
                          backgroundColor: '#F8FAFC',
                          textAlign: 'center',
                          fontSize: 24,
                          fontWeight: 'bold',
                          color: '#1E293B',
                        }}
                      />
                    ))}
                  </View>
                </View>

                {loading && (
                  <View className="items-center mb-6">
                    <ActivityIndicator size="large" color="#4169E1" />
                    <Text className="text-primary-500 mt-2">Verifying...</Text>
                  </View>
                )}

                <View className="items-center mb-6">
                  {resendTimer > 0 ? (
                    <Text className="text-primary-400">
                      Resend code in <Text className="font-semibold text-primary-600">{resendTimer}s</Text>
                    </Text>
                  ) : (
                    <TouchableOpacity onPress={handleSendCode} disabled={loading}>
                      <Text className="text-accent font-semibold">
                        Resend Code
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  className="py-3 items-center"
                  onPress={() => {
                    setCodeSent(false);
                    setOtp(["", "", "", "", "", ""]);
                  }}
                >
                  <Text className="text-primary-500">
                    Use a different number
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {/* Footer */}
            <View className="mt-auto pt-8">
              <Text className="text-center text-primary-400 text-xs leading-5">
                By continuing, you agree to our{" "}
                <Text className="text-accent">Terms of Service</Text>
                {" "}and{" "}
                <Text className="text-accent">Privacy Policy</Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
