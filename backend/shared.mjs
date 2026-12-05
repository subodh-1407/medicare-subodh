import { z } from 'zod';

export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export async function rows(db, sql, params = []) {
  return (await db.query(sql, params)).rows;
}
export async function one(db, sql, params = []) {
  return (await rows(db, sql, params))[0];
}
export function found(row, message = 'Record not found') {
  if (!row) fail(404, message);
  return row;
}
export const id = z.coerce.number().int().positive().max(2147483647);
export const text = z.string().trim().min(1).max(1000);
export const optionalText = z.string().trim().max(1000).default('');
export const phone = z.string().regex(/^\d{10}$/, 'Enter a 10-digit phone number');
export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z.string().min(6).refine(value => Buffer.byteLength(value) <= 72, 'Password is limited to 72 bytes');
export const money = z.coerce.number().min(0).max(999999.99);
export const date = z.iso.date();
export const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid time');
export const identity = { name: text, email, phone };
export function paging(req) {
  const page = id.default(1).parse(req.query.page);
  const limit = id.max(100).default(10).parse(req.query.limit);
  return { page, limit, offset: (page - 1) * limit, q: '%' + optionalText.parse(req.query.q) + '%' };
}
export async function list(db, req, sql, values = []) {
  const { page, limit, offset } = paging(req);
  const items = await rows(db, `SELECT * FROM (${sql}) AS result LIMIT $${values.length + 1} OFFSET $${values.length + 2}`, [...values, limit + 1, offset]);
  return { items: items.slice(0, limit), page, hasMore: items.length > limit };
}
export function duplicateItems(items) {
  return new Set(items.map(item => item.medicineId)).size === items.length;
}

