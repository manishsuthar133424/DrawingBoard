/**
 * App — the entry point.
 *
 * Three things are set up here, in this exact order (very important):
 *
 *  1. <GestureHandlerRootView>  — REQUIRED by react-native-gesture-handler.
 *     Without it, gestures silently do nothing on Android. It must wrap the
 *     entire app and have `flex: 1`.
 *  2. <SafeAreaProvider>        — supplies the safe-area insets used by every
 *     screen so nothing hides behind the status bar / navigation bar.
 *  3. <NavigationContainer>     — hosts the native stack with the two screens.
 *
 * NOTE: `import 'react-native-gesture-handler'` must be the FIRST import of the
 * app (it patches the native touch system). Do not move it.
 */
import 'react-native-gesture-handler';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AboutScreen } from './src/screens/AboutScreen';
import { DrawingScreen } from './src/screens/DrawingScreen';
import { GalleryScreen } from './src/screens/GalleryScreen';
import { colors } from './src/theme';
import type { RootStackParamList } from './src/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Extends React Navigation's built-in dark theme with our own navy palette so
 * the (brief) transition background matches the app instead of flashing grey.
 */
const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.surface,
    text: colors.textPrimary,
    border: colors.border,
  },
};

export default function App() {
  return (
    // Step 1: gesture handler root (must be outermost).
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Step 2: safe-area provider. */}
      <SafeAreaProvider>
        <StatusBar style="light" />
        {/* Step 3: navigation. */}
        <NavigationContainer theme={navigationTheme}>
          <Stack.Navigator
            // The app opens on "My Drawings" so the user first sees everything
            // they have saved, and only then starts a new drawing from there.
            initialRouteName="Gallery"
            screenOptions={{
              // Every screen draws its own app bar, so hide the native header.
              headerShown: false,
              // Dark background behind the screens during the push animation.
              contentStyle: { backgroundColor: colors.background },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="Gallery" component={GalleryScreen} />
            <Stack.Screen name="Drawing" component={DrawingScreen} />
            <Stack.Screen name="About" component={AboutScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
