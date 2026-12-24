const DEFAULT_NAME = 'Anonymous';

export function createUserService({ db, adminSub, nameClaim }) {
  // A token without a name must not erase a name we already know.
  const upsert = db.prepare(`
    INSERT INTO users (id, name, role) VALUES (@id, COALESCE(@name, '${DEFAULT_NAME}'), @role)
    ON CONFLICT (id) DO UPDATE SET name = COALESCE(@name, name), role = @role
    RETURNING id, name, role
  `);

  return {
    /** Creates or updates the user from verified claims. The role comes only from ADMIN_SUB. */
    syncFromClaims(claims) {
      const rawName = claims[nameClaim];
      const name = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : null;
      const role = adminSub && claims.sub === adminSub ? 'ADMIN' : 'USER';
      return upsert.get({ id: claims.sub, name, role });
    },
  };
}
