import { ApiError } from "./ApiError.js";
import { assertUuid } from "./validate.js";

// Cursor = createdAt + id of the last row on the page (newest first).
export const encodeCursor = (row) =>
  Buffer.from(`${new Date(row.createdAt).toISOString()}|${row.id}`).toString("base64url");

// Prisma `where` fragment for "rows after this cursor". Spread it into a where.
export const cursorWhere = (cursor) => {
  if (!cursor) return {};
  try {
    const [iso, id] = Buffer.from(cursor, "base64url").toString().split("|");
    const at = new Date(iso);
    if (isNaN(at) || !id) throw new Error();
    return { OR: [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: assertUuid(id) } }] };
  } catch {
    throw new ApiError(400, "Invalid cursor");
  }
};

export const cursorOrder = [{ createdAt: "desc" }, { id: "desc" }];

// rows were fetched with take + 1
export const pageOf = (rows, take) => ({
  items: rows.slice(0, take),
  nextCursor: rows.length > take ? encodeCursor(rows[take - 1]) : null,
});
