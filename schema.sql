-- MOSAIC 第1段階：匿名チャット用のテーブル
-- Supabaseダッシュボードの「SQL Editor」に貼り付けて、Runを押す。

-- 1) 投稿を入れるテーブル
create table public.messages (
  id         bigint generated always as identity primary key,
  body       text not null check (char_length(body) between 1 and 500),  -- 1〜500文字
  created_at timestamptz not null default now()
);

-- 2) RLS（行レベルセキュリティ）を有効にする。
--    有効にすると、下で許可した操作以外は、全て拒否される。
alter table public.messages enable row level security;

-- 3) 許可する操作を決める（認証なしの第1段階なので anon ロール＝ログインしていない人）
create policy "誰でも読める"   on public.messages for select to anon using (true);
create policy "誰でも投稿できる" on public.messages for insert to anon with check (true);
-- update / delete のポリシーは作らない → anon は編集も削除もできない。

-- 4) リアルタイムで配信する対象にする
alter publication supabase_realtime add table public.messages;

-- ------------------------------------------------------------
-- 授業後に、その日の質問を消す（手動）。SQL Editorで実行する。
--   delete from public.messages;
-- ※ SQL Editorは管理者権限で動くので、RLSの影響を受けずに消せる。
-- ------------------------------------------------------------