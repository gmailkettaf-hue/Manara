export function executeAdminBatch(db: D1Database, statements: D1PreparedStatement[]) { return db.batch(statements); }
