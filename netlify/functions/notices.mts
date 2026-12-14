import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import defaultNotices from "../../data/notices.json";

interface NoticeItem {
  id: string;
  title: string;
  category: string;
  date: string;
  location?: string;
  pinned?: boolean;
  summary: string;
  details?: string;
}

const STORE_NAME = "class-notices";
const ITEMS_KEY = "items";

function jsonNoCache(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

async function readOrSeedNotices(): Promise<NoticeItem[]> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const existing = (await store.get(ITEMS_KEY, { type: "json" })) as NoticeItem[] | null;
  if (Array.isArray(existing)) {
    return existing;
  }
  const initial = Array.isArray(defaultNotices) ? (defaultNotices as NoticeItem[]) : [];
  await store.setJSON(ITEMS_KEY, initial);
  return initial;
}

export default async (req: Request, _context: Context): Promise<Response> => {
  try {
    if (req.method === "GET") {
      const items = await readOrSeedNotices();
      return jsonNoCache({ ok: true, items, provider: "netlify-blobs" });
    }

    if (req.method === "POST") {
      const expectedPin = Netlify.env.get("HOMEWORK_ADMIN_PIN");
      if (!expectedPin) {
        return jsonNoCache(
          { ok: false, error: "Chưa cấu hình biến môi trường HOMEWORK_ADMIN_PIN trên Netlify." },
          500
        );
      }

      const body = (await req.json()) as {
        action?: string;
        pin?: string;
        item?: NoticeItem;
        id?: string;
      };

      const pin = String(body.pin || "").trim();
      if (pin !== expectedPin) {
        return jsonNoCache({ ok: false, error: "Sai mã PIN quản trị!" }, 401);
      }

      const store = getStore({ name: STORE_NAME, consistency: "strong" });
      const current = await readOrSeedNotices();
      const action = body.action || "";

      if (action === "create") {
        const incoming = body.item;
        if (!incoming || !incoming.title || !incoming.summary) {
          return jsonNoCache({ ok: false, error: "Thiếu tiêu đề hoặc nội dung thông báo." }, 400);
        }
        const created: NoticeItem = {
          ...incoming,
          id: incoming.id || `nt-${Date.now()}`
        };
        const nextItems = [created, ...current];
        await store.setJSON(ITEMS_KEY, nextItems);
        return jsonNoCache({ ok: true, items: nextItems });
      }

      if (action === "update") {
        const incoming = body.item;
        if (!incoming || !incoming.id) {
          return jsonNoCache({ ok: false, error: "Thiếu mã thông báo cần sửa." }, 400);
        }
        const idx = current.findIndex((item) => item.id === incoming.id);
        if (idx === -1) {
          return jsonNoCache({ ok: false, error: "Không tìm thấy thông báo để cập nhật." }, 404);
        }
        const nextItems = current.map((item) => (item.id === incoming.id ? incoming : item));
        await store.setJSON(ITEMS_KEY, nextItems);
        return jsonNoCache({ ok: true, items: nextItems });
      }

      if (action === "delete") {
        const targetId = String(body.id || "");
        const nextItems = current.filter((item) => item.id !== targetId);
        await store.setJSON(ITEMS_KEY, nextItems);
        return jsonNoCache({ ok: true, items: nextItems });
      }

      if (action === "reset") {
        const initial = Array.isArray(defaultNotices) ? (defaultNotices as NoticeItem[]) : [];
        await store.setJSON(ITEMS_KEY, initial);
        return jsonNoCache({ ok: true, items: initial });
      }

      return jsonNoCache({ ok: false, error: "Hành động không hợp lệ." }, 400);
    }

    return jsonNoCache({ ok: false, error: "Method not allowed" }, 405);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi máy chủ Netlify Function.";
    return jsonNoCache({ ok: false, error: message }, 500);
  }
};

export const config: Config = {
  path: "/api/notices",
  method: ["GET", "POST"]
};
