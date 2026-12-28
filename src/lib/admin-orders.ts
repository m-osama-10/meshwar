/**
 * TALLA — Admin order helpers (server-side only).
 */
import { q } from "@/lib/db";

export async function updateOrderStatusFn(orderId: string, status: string, message?: string): Promise<void> {
  await q(`SELECT update_order_status($1,$2,$3)`, [orderId, status, message ?? null]);
}
