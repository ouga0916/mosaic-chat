import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm";

// ★ここを自分のプロジェクトの値に書き換える（Supabaseの Project Settings → API Keys / Data API）
const SUPABASE_URL = "https://xjlolpaoenumogahqrnq.supabase.co";
const SUPABASE_KEY = "sb_publishable_3XLb1F6CkkdayRe2Y6xAeA_Pxkb6kVf";   // 公開してよいキー。secret / service_role は絶対に書かない

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const log = document.getElementById("log");
const statusEl = document.getElementById("status");
const form = document.getElementById("form");
const input = document.getElementById("input");
const send = document.getElementById("send");
const seen = new Set();   // 表示済みの投稿ID（再接続時などの二重表示を防ぐ）

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.className = isError ? "error" : "";
}
function setEnabled(on) { input.disabled = !on; send.disabled = !on; }

function addMessage(m) {
  if (seen.has(m.id)) return;
  seen.add(m.id);
  const li = document.createElement("li");
  li.dataset.id = m.id;
  const time = document.createElement("time");
  time.textContent = new Date(m.created_at).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
  const p = document.createElement("p");
  p.textContent = m.body;            // innerHTMLは使わない（スクリプト埋め込み対策）
  li.append(time, p);
  const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  log.append(li);
  if (atBottom) log.scrollTop = log.scrollHeight;
}

async function loadRecent() {
  const { data, error } = await supabase
    .from("messages").select("id, body, created_at")
    .order("created_at", { ascending: false }).limit(100);
  if (error) { setStatus("読み込みに失敗しました: " + error.message, true); return; }
  data.reverse().forEach(addMessage);
  log.scrollTop = log.scrollHeight;
}

// リアルタイム購読：messagesテーブルに行が増えたら、全員の画面に届く
supabase.channel("messages-feed")
  .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => addMessage(payload.new))
  .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
    log.querySelector(`li[data-id="${payload.old.id}"]`)?.remove();
  })
  .subscribe(async (state) => {
    if (state === "SUBSCRIBED") {
      setStatus("接続済み");
      await loadRecent();     // 購読を始めてから過去分を読む（抜けを防ぐため）
      setEnabled(true);
    } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
      setStatus("接続エラー。自動で再接続します…", true); setEnabled(false);
    } else if (state === "CLOSED") {
      setStatus("切断されました。", true); setEnabled(false);
    }
  });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = input.value.trim();
  if (!body) return;
  setEnabled(false);
  const { error } = await supabase.from("messages").insert({ body });
  if (error) { setStatus("送信に失敗しました: " + error.message, true); }
  else { input.value = ""; setStatus("接続済み"); }   // 画面への表示は、リアルタイム経由で届く
  setEnabled(true);
  input.focus();
});