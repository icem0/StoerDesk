import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    passWithNoTests: true,
    include: ['src/**/__tests__/**/*.{test,spec}.ts'],
    /*
      The same number of workers as the other projects of the monorepo: vitest
      runs the projects of one run in the same group only when they agree about
      `maxWorkers`, and the workers of all of them together hold the memory of
      the machine.
    */
    maxWorkers: 4,
  },
})
