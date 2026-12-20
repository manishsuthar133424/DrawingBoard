/**
 * Babel configuration for the app.
 *
 * Two entries matter here:
 *
 *  1. presets: ['babel-preset-expo']
 *     The standard Expo preset (JSX, TypeScript, React Native transforms).
 *
 *  2. plugins: ['react-native-worklets/plugin']
 *     Compiles "@worklet" functions for react-native-reanimated (v4) — and
 *     reanimated is pulled in by the gesture-handler stack.
 *
 *     ⚠️ This plugin MUST be the LAST item in `plugins`.
 *     If it is missing you get a red screen saying something like
 *     "Reanimated failed to create a worklet, maybe you forgot to add
 *     Reanimated's Babel plugin?" — see README "Common errors".
 */
module.exports = function (api) {
  api.cache(true);

  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-worklets/plugin'],
  };
};
