module.exports = {
  projects: ['ios', 'android'].map((platform) => ({
    displayName: platform,
    preset: 'jest-expo/' + platform,
    testMatch: ['**/tests/**/*.test.jsx'],
  })),
}
