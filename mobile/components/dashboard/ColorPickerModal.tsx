import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { darkenColor } from "./index";

// Course color palette (matching web app)
export const COURSE_COLORS = [
  { hex: "#E0EFFF", name: "Blue" },
  { hex: "#E9E3F5", name: "Purple" },
  { hex: "#D1E7DD", name: "Sage" },
  { hex: "#FFF8E7", name: "Cream" },
  { hex: "#FCE7F3", name: "Pink" },
  { hex: "#C7D2FE", name: "Indigo" },
  { hex: "#FFE8D6", name: "Peach" },
];

interface ColorPickerModalProps {
  visible: boolean;
  onClose: () => void;
  currentColor: string;
  onSelectColor: (color: string) => void;
  saving: boolean;
  accentColor: string;
}

export function ColorPickerModal({
  visible,
  onClose,
  currentColor,
  onSelectColor,
  saving,
  accentColor,
}: ColorPickerModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        className="flex-1 bg-black/50 justify-end"
        onPress={onClose}
      >
        <Pressable
          className="bg-white dark:bg-primary-800 rounded-t-3xl p-6"
          onPress={(e) => e.stopPropagation()}
        >
          <View className="flex-row items-center justify-between mb-6">
            <Text className="text-lg font-semibold text-primary-900 dark:text-white">
              Choose Course Color
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          {saving ? (
            <View className="items-center py-8">
              <ActivityIndicator size="large" color={accentColor} />
              <Text className="text-primary-500 dark:text-primary-400 mt-2">
                Saving...
              </Text>
            </View>
          ) : (
            <View className="flex-row flex-wrap justify-between">
              {COURSE_COLORS.map((color) => {
                const isSelected = currentColor.toLowerCase() === color.hex.toLowerCase();
                const textColor = darkenColor(color.hex, 60);
                return (
                  <TouchableOpacity
                    key={color.hex}
                    onPress={() => onSelectColor(color.hex)}
                    className="w-[30%] mb-3"
                  >
                    <View
                      className="h-16 rounded-xl items-center justify-center"
                      style={{
                        backgroundColor: color.hex,
                        borderWidth: isSelected ? 3 : 0,
                        borderColor: textColor,
                      }}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark-circle" size={24} color={textColor} />
                      )}
                    </View>
                    <Text
                      className="text-xs text-center mt-1 text-primary-600 dark:text-primary-400"
                    >
                      {color.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
