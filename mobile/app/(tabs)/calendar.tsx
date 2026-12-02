import { View, Text, ScrollView } from "react-native";

export default function CalendarScreen() {
  return (
    <ScrollView className="flex-1 bg-background-light dark:bg-background-dark">
      <View className="p-4">
        {/* Calendar Header */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-primary-800 dark:text-white">
            Calendar
          </Text>
          <Text className="text-primary-500 dark:text-primary-300 mt-1">
            View your schedule and deadlines
          </Text>
        </View>

        {/* Calendar Placeholder */}
        <View className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-6">
          <View className="h-64 items-center justify-center">
            <Text className="text-primary-400 dark:text-primary-300 text-center">
              Calendar view coming soon
            </Text>
          </View>
        </View>

        {/* Today's Events */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-primary-800 dark:text-white mb-3">
            Today's Events
          </Text>
          <View className="bg-white dark:bg-primary-700 rounded-xl p-4">
            <Text className="text-primary-400 dark:text-primary-300 text-center py-8">
              No events today
            </Text>
          </View>
        </View>

        {/* Upcoming Deadlines */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-primary-800 dark:text-white mb-3">
            Upcoming Deadlines
          </Text>
          <View className="bg-white dark:bg-primary-700 rounded-xl p-4">
            <Text className="text-primary-400 dark:text-primary-300 text-center py-8">
              No upcoming deadlines
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
