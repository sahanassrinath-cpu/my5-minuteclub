export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      challenges: {
        Row: {
          bonus_challenge: Json | null;
          bonus_completed_at: string | null;
          bonus_correct: boolean;
          bonus_points_earned: number;
          bonus_points_possible: number;
          bonus_selected_answer: string | null;
          challenge_date: string;
          completed_at: string | null;
          correct_answers: number;
          id: string;
          points_earned: number;
          questions: Json;
          questions_attempted: number;
          score: number | null;
          started_at: string;
          time_taken_seconds: number | null;
          user_id: string;
        };
        Insert: {
          bonus_challenge?: Json | null;
          bonus_completed_at?: string | null;
          bonus_correct?: boolean;
          bonus_points_earned?: number;
          bonus_points_possible?: number;
          bonus_selected_answer?: string | null;
          challenge_date: string;
          completed_at?: string | null;
          correct_answers?: number;
          id?: string;
          points_earned?: number;
          questions: Json;
          questions_attempted?: number;
          score?: number | null;
          started_at?: string;
          time_taken_seconds?: number | null;
          user_id: string;
        };
        Update: {
          bonus_challenge?: Json | null;
          bonus_completed_at?: string | null;
          bonus_correct?: boolean;
          bonus_points_earned?: number;
          bonus_points_possible?: number;
          bonus_selected_answer?: string | null;
          challenge_date?: string;
          completed_at?: string | null;
          correct_answers?: number;
          id?: string;
          points_earned?: number;
          questions?: Json;
          questions_attempted?: number;
          score?: number | null;
          started_at?: string;
          time_taken_seconds?: number | null;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          age: number;
          best_streak: number;
          created_at: string;
          current_streak: number;
          email: string;
          first_name: string;
          id: string;
          last_challenge_date: string | null;
          mobile_number: string;
          total_challenges_completed: number;
          total_correct_answers: number;
          total_points: number;
          total_questions_attempted: number;
        };
        Insert: {
          age: number;
          best_streak?: number;
          created_at?: string;
          current_streak?: number;
          email: string;
          first_name: string;
          id: string;
          last_challenge_date?: string | null;
          mobile_number: string;
          total_challenges_completed?: number;
          total_correct_answers?: number;
          total_points?: number;
          total_questions_attempted?: number;
        };
        Update: {
          age?: number;
          best_streak?: number;
          created_at?: string;
          current_streak?: number;
          email?: string;
          first_name?: string;
          id?: string;
          last_challenge_date?: string | null;
          mobile_number?: string;
          total_challenges_completed?: number;
          total_correct_answers?: number;
          total_points?: number;
          total_questions_attempted?: number;
        };
        Relationships: [];
      };
      question_history: {
        Row: {
          challenge_id: string;
          correct_answer: string;
          explanation: string;
          id: string;
          is_correct: boolean;
          options: Json;
          question: string;
          question_index: number;
          selected_answer: string | null;
        };
        Insert: {
          challenge_id: string;
          correct_answer: string;
          explanation: string;
          id?: string;
          is_correct?: boolean;
          options: Json;
          question: string;
          question_index: number;
          selected_answer?: string | null;
        };
        Update: {
          challenge_id?: string;
          correct_answer?: string;
          explanation?: string;
          id?: string;
          is_correct?: boolean;
          options?: Json;
          question?: string;
          question_index?: number;
          selected_answer?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "question_history_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
