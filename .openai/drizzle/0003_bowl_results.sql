CREATE TABLE bowl_results (
  game_name TEXT PRIMARY KEY NOT NULL,
  winner TEXT NOT NULL,
  event_id TEXT NOT NULL UNIQUE
);
