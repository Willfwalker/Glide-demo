import { View, Text, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />

      {/* Header */}
      <View
        className="px-6"
        style={{ paddingTop: insets.top + 16 }}
      >
        <Text className="text-accent text-3xl font-bold">
          Glide
        </Text>
      </View>

      {/* Hero content - vertically centered */}
      <View className="flex-1 justify-center px-6">
        <Text className="text-5xl font-bold text-primary-900 leading-tight">
          Stay ahead.{"\n"}
          <Text className="text-accent">Stress less.</Text>
        </Text>
        <Text className="text-lg text-primary-500 mt-4">
          Your Canvas courses, assignments, and grades — beautifully organized.
        </Text>
      </View>

      {/* Bottom actions */}
      <View
        className="px-6"
        style={{ paddingBottom: Math.max(insets.bottom + 8, 32) }}
      >
        <TouchableOpacity
          className="bg-accent rounded-full h-14 items-center justify-center mb-4"
          onPress={() => router.push("/(auth)/login?mode=signup")}
          activeOpacity={0.9}
        >
          <Text className="text-white font-semibold text-base">Sync Canvas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          className="h-12 items-center justify-center"
          onPress={() => router.push("/(auth)/login?mode=signin")}
          activeOpacity={0.7}
        >
          <Text className="text-primary-500 text-base">
            Already have an account? <Text className="text-accent font-semibold">Sign In</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
