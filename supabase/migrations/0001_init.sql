-- Bản nháp lược đồ cho các chặng sau (chưa dùng ở chặng 0–1; hiện dữ liệu lưu ở localStorage).
create table items (id text primary key, hanzi text not null, pinyin text not null, vi text, measure text, price int, model text);
create table intents (id text primary key, scene text, patterns text[], params text[]);
create table quests (id text primary key, scene text, need jsonb, reward int);
create table inventory (user_id uuid references auth.users, item_id text references items, qty int default 0, primary key (user_id, item_id));
-- Dữ liệu nghiên cứu: chỉ lưu chữ, không lưu âm thanh.
create table utterances (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users,
  heard text, alternatives text[], pinyin text, intent text, understood boolean,
  quest_id text, source text, created_at timestamptz default now()
);
alter table utterances enable row level security;
create policy "own rows" on utterances for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
