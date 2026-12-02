import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import FontAwesome from "@expo/vector-icons/FontAwesome";

const studyTools = [
  { id: "flashcards", name: "Flashcards", icon: "clone" as const, description: "Create and review flashcards" },
  { id: "notes", name: "Notes", icon: "sticky-note" as const, description: "Take and organize notes" },
  { id: "quiz", name: "Practice Quiz", icon: "question-circle" as const, description: "Test your knowledge" },
  { id: "timer", name: "Study Timer", icon: "clock-o" as const, description: "Pomodoro technique timer" },
  { id: "ai-tutor", name: "AI Tutor", icon: "comments" as const, description: "Get help from AI" },
  { id: "summary", name: "Summarizer", icon: "file-text" as const, description: "Summarize documents" },
];

export default function StudyScreen() {
  return (
    <ScrollView className="flex-1 bg-background-light dark:bg-background-dark">
      <View className="p-4">
        {/* Header */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-primary-800 dark:text-white">
            Study Center
          </Text>
          <Text className="text-primary-500 dark:text-primary-300 mt-1">
            Tools to help you learn effectively
          </Text>
        </View>

        {/* Study Tools Grid */}
        <View className="flex-row flex-wrap gap-3">
          {studyTools.map((tool) => (
            <TouchableOpacity
              key={tool.id}
              className="w-[48%] bg-white dark:bg-primary-700 p-4 rounded-xl shadow-sm"
              activeOpacity={0.7}
            >
              <View className="items-center">
                <View className="w-12 h-12 rounded-full bg-accent/10 items-center justify-center mb-3">
                  <FontAwesome name={tool.icon} size={20} color="#3B82F6" />
                </View>
                <Text className="text-primary-800 dark:text-white font-semibold text-center">
                  {tool.name}
                </Text>
                <Text className="text-primary-400 dark:text-primary-300 text-xs text-center mt-1">
                  {tool.description}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Study Sessions */}
        <View className="mt-6">
          <Text className="text-lg font-semibold text-primary-800 dark:text-white mb-3">
            Recent Sessions
          </Text>
          <View className="bg-white dark:bg-primary-700 rounded-xl p-4">
            <Text className="text-primary-400 dark:text-primary-300 text-center py-8">
              Start studying to see your history
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
