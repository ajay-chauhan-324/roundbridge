/**
 * Guards for code that writes synthetic data or deletes records in bulk (dev seed script,
 * automated tests). They must never run against a shared or production database, so they
 * refuse unless the target is unmistakably local and disposable.
 */

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]', 'mongo', 'mongodb'])

/** Hostnames from a mongodb:// URI (may list several replica-set members). */
export function mongoHosts(uri: string): string[] {
  const match = uri.match(/^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)/)
  if (!match?.[1]) return []
  return match[1].split(',').map((host) => host.replace(/:\d+$/, '').toLowerCase())
}

export function mongoDatabaseName(uri: string): string | null {
  const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]+)/)
  return match?.[1] ?? null
}

export function isLocalMongoUri(uri: string): boolean {
  if (uri.startsWith('mongodb+srv://')) return false // SRV records are always remote (Atlas etc.)
  const hosts = mongoHosts(uri)
  return hosts.length > 0 && hosts.every((host) => LOCAL_HOSTS.has(host))
}

/** For the dev seed script: refuses production mode and non-local databases. */
export function assertSafeForSyntheticData(uri: string, nodeEnv: string): void {
  if (nodeEnv === 'production') {
    throw new Error('Refusing to write synthetic data: NODE_ENV is "production".')
  }
  if (!isLocalMongoUri(uri)) {
    throw new Error('Refusing to write synthetic data: MONGODB_URI does not point at a local database.')
  }
}

/** For automated tests, which bulk-delete fixture data: local AND a database whose name
 * ends in "_test". */
export function assertSafeTestDatabase(uri: string): void {
  const name = mongoDatabaseName(uri)
  if (!isLocalMongoUri(uri) || !name?.endsWith('_test')) {
    throw new Error(`Refusing to run tests: TEST_MONGODB_URI must be a local database whose name ends in "_test".`)
  }
}
