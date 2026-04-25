export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      games: {
        Row: {
          ai_difficulty: string | null;
          analysis: Json | null;
          black_id: string | null;
          black_rating_after: number | null;
          black_rating_before: number | null;
          black_username: string;
          created_at: string;
          id: string;
          is_rated: boolean;
          mode: string;
          pgn: string;
          reason: string;
          room_id: string | null;
          time_control: string;
          white_id: string | null;
          white_rating_after: number | null;
          white_rating_before: number | null;
          white_username: string;
          winner: string | null;
        };
        Insert: {
          ai_difficulty?: string | null;
          analysis?: Json | null;
          black_id?: string | null;
          black_rating_after?: number | null;
          black_rating_before?: number | null;
          black_username: string;
          created_at?: string;
          id?: string;
          is_rated?: boolean;
          mode: string;
          pgn?: string;
          reason: string;
          room_id?: string | null;
          time_control: string;
          white_id?: string | null;
          white_rating_after?: number | null;
          white_rating_before?: number | null;
          white_username: string;
          winner?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["games"]["Insert"]>;
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          blitz_games: number;
          blitz_losses: number;
          blitz_rating: number;
          blitz_wins: number;
          bullet_games: number;
          bullet_losses: number;
          bullet_rating: number;
          bullet_wins: number;
          city: string | null;
          created_at: string;
          id: string;
          puzzle_rating: number;
          rapid_games: number;
          rapid_losses: number;
          rapid_rating: number;
          rapid_wins: number;
          updated_at: string;
          username: string;
        };
        Insert: {
          avatar_url?: string | null;
          blitz_games?: number;
          blitz_losses?: number;
          blitz_rating?: number;
          blitz_wins?: number;
          bullet_games?: number;
          bullet_losses?: number;
          bullet_rating?: number;
          bullet_wins?: number;
          city?: string | null;
          created_at?: string;
          id: string;
          puzzle_rating?: number;
          rapid_games?: number;
          rapid_losses?: number;
          rapid_rating?: number;
          rapid_wins?: number;
          updated_at?: string;
          username: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      puzzles: {
        Row: {
          puzzle_id: string;
          fen: string;
          moves: string;
          rating: number;
          rating_deviation: string | null;
          popularity: string | null;
          nb_plays: number | null;
          themes: string | null;
          game_url: string | null;
          opening_family: string | null;
          opening_variation: string | null;
          created_at: string;
        };
        Insert: {
          puzzle_id: string;
          fen: string;
          moves: string;
          rating: number;
          rating_deviation?: string | null;
          popularity?: string | null;
          nb_plays?: number | null;
          themes?: string | null;
          game_url?: string | null;
          opening_family?: string | null;
          opening_variation?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["puzzles"]["Insert"]>;
        Relationships: [];
      };
      puzzle_attempts: {
        Row: {
          id: string;
          user_id: string;
          puzzle_id: string;
          solved: boolean;
          attempts_count: number;
          rating_change: number;
          solved_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          puzzle_id: string;
          solved: boolean;
          attempts_count?: number;
          rating_change?: number;
          solved_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["puzzle_attempts"]["Insert"]>;
        Relationships: [];
      };
      room_moves: {
        Row: {
          black_time_ms_after: number;
          created_at: string;
          fen_after: string;
          id: string;
          player_id: string;
          ply: number;
          room_id: string;
          san: string;
          uci: string;
          white_time_ms_after: number;
        };
        Insert: {
          black_time_ms_after: number;
          created_at?: string;
          fen_after: string;
          id?: string;
          player_id: string;
          ply: number;
          room_id: string;
          san: string;
          uci: string;
          white_time_ms_after: number;
        };
        Update: Partial<Database["public"]["Tables"]["room_moves"]["Insert"]>;
        Relationships: [];
      };
      rooms: {
        Row: {
          black_heartbeat_at: string | null;
          black_id: string | null;
          black_rating_change: number | null;
          black_time_ms: number;
          created_at: string;
          current_turn: string;
          fen: string;
          guest_id: string | null;
          host_color: string;
          host_id: string;
          id: string;
          increment_ms: number;
          is_rated: boolean;
          last_move_at: string | null;
          pgn: string;
          result_reason: string | null;
          status: string;
          time_control: string;
          updated_at: string;
          white_heartbeat_at: string | null;
          white_id: string | null;
          white_rating_change: number | null;
          white_time_ms: number;
          winner: string | null;
        };
        Insert: {
          black_heartbeat_at?: string | null;
          black_id?: string | null;
          black_rating_change?: number | null;
          black_time_ms: number;
          created_at?: string;
          current_turn?: string;
          fen?: string;
          guest_id?: string | null;
          host_color: string;
          host_id: string;
          id?: string;
          increment_ms?: number;
          is_rated?: boolean;
          last_move_at?: string | null;
          pgn?: string;
          result_reason?: string | null;
          status?: string;
          time_control: string;
          updated_at?: string;
          white_heartbeat_at?: string | null;
          white_id?: string | null;
          white_rating_change?: number | null;
          white_time_ms: number;
          winner?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["rooms"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      finish_room: {
        Args: { p_reason: string; p_room_id: string; p_winner: string };
        Returns: Json;
      };
      join_room: {
        Args: { p_room_id: string };
        Returns: Database["public"]["Tables"]["rooms"]["Row"];
      };
      submit_puzzle_attempt: {
        Args: {
          p_puzzle_id: string;
          p_puzzle_rating: number;
          p_solved: boolean;
          p_attempts: number;
        };
        Returns: Json;
      };
      pick_random_puzzle: {
        Args: {
          p_min_rating: number;
          p_max_rating: number;
        };
        Returns: Database["public"]["Tables"]["puzzles"]["Row"][];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Room = Database["public"]["Tables"]["rooms"]["Row"];
export type RoomMove = Database["public"]["Tables"]["room_moves"]["Row"];
export type Game = Database["public"]["Tables"]["games"]["Row"];
export type Puzzle = Database["public"]["Tables"]["puzzles"]["Row"];
export type PuzzleAttempt = Database["public"]["Tables"]["puzzle_attempts"]["Row"];
