import 'dotenv/config'
import { assertSafeTestDatabase } from '../utils/databaseSafety.js'

/**
 * The one place tests learn which database to use. Defaults to the project's local
 * replica set; CI overrides it with TEST_MONGODB_URI. Guarded so a misconfigured
 * environment can never point the suite (which deletes fixture records) at real data.
 */
export const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27018/booking_system_test?replicaSet=rs0'

assertSafeTestDatabase(TEST_MONGODB_URI)
