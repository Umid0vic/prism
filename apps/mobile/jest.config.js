module.exports = {
  projects: ['ios', 'android'].map((platform) => ({
    displayName: platform,
    preset: 'jest-expo/' + platform,
    setupFilesAfterEnv: ['react-native-gesture-handler/jestSetup.js'],
    testMatch: ['**/tests/**/*.test.jsx'],
  })),
}
