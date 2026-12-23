export { registerServiceRoutes } from "./services.routes";
export async function getCompletedServiceForReview(db: D1Database, serviceId: string, customerId: string) {
  return db.prepare("SELECT id, artisan_id, customer_id, status FROM service_orders WHERE id = ? AND customer_id = ? AND status = 'completed'")
    .bind(serviceId, customerId).first<{ id: string; artisan_id: string; customer_id: string; status: string }>();
}
export function createServiceOrder(db: D1Database, input: { id: string; requestId: string; quoteId: string; customerId: string; artisanId: string; now: number }) {
  return db.prepare("INSERT INTO service_orders(id,request_id,quote_id,customer_id,artisan_id,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE changes()=1")
    .bind(input.id, input.requestId, input.quoteId, input.customerId, input.artisanId, input.now, input.now);
}
export async function getServiceForConversation(db: D1Database, requestId: string, userId: string) {
  return db.prepare("SELECT id,request_id,customer_id,artisan_id,status FROM service_orders WHERE request_id=? AND (customer_id=? OR artisan_id=?) LIMIT 1")
    .bind(requestId, userId, userId).first<{ id: string; request_id: string; customer_id: string; artisan_id: string; status: string }>();
}
