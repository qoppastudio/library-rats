export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      book_nominations: {
        Row: {
          author: string;
          challenge_id: string;
          created_at: string;
          id: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          author?: string;
          challenge_id: string;
          created_at?: string;
          id?: string;
          title: string;
          user_id?: string;
        };
        Update: {
          author?: string;
          challenge_id?: string;
          created_at?: string;
          id?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "book_nominations_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "book_nominations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      challenges: {
        Row: {
          book_author: string | null;
          book_source: string | null;
          book_title: string | null;
          created_at: string;
          created_by: string;
          ends_on: string;
          group_id: string;
          id: string;
          name: string;
          scoring_rule: string;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          book_author?: string | null;
          book_source?: string | null;
          book_title?: string | null;
          created_at?: string;
          created_by?: string;
          ends_on: string;
          group_id: string;
          id?: string;
          name: string;
          scoring_rule: string;
          starts_on: string;
        };
        Update: {
          book_author?: string | null;
          book_source?: string | null;
          book_title?: string | null;
          created_at?: string;
          created_by?: string;
          ends_on?: string;
          group_id?: string;
          id?: string;
          name?: string;
          scoring_rule?: string;
          starts_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "challenges_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "challenges_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      challenge_editions: {
        Row: {
          challenge_id: string;
          created_at: string;
          edition: string;
          total_pages: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          challenge_id: string;
          created_at?: string;
          edition: string;
          total_pages: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          challenge_id?: string;
          created_at?: string;
          edition?: string;
          total_pages?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "challenge_editions_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "challenge_editions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      check_ins: {
        Row: {
          amount: number;
          book_title: string;
          challenge_id: string;
          created_at: string;
          id: string;
          note: string;
          read_on: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          book_title?: string;
          challenge_id: string;
          created_at?: string;
          id?: string;
          note?: string;
          read_on?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          book_title?: string;
          challenge_id?: string;
          created_at?: string;
          id?: string;
          note?: string;
          read_on?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "check_ins_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "check_ins_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      comments: {
        Row: {
          body: string;
          created_at: string;
          group_id: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          group_id: string;
          id?: string;
          user_id?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comments_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      completed_books: {
        Row: {
          author: string;
          challenge_id: string;
          created_at: string;
          finished_on: string;
          id: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          author?: string;
          challenge_id: string;
          created_at?: string;
          finished_on?: string;
          id?: string;
          title: string;
          user_id?: string;
        };
        Update: {
          author?: string;
          challenge_id?: string;
          created_at?: string;
          finished_on?: string;
          id?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "completed_books_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "completed_books_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_members: {
        Row: {
          group_id: string;
          joined_at: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          joined_at?: string;
          role?: string;
          user_id: string;
        };
        Update: {
          group_id?: string;
          joined_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_invites: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          email: string;
          expires_at: string;
          group_id: string;
          id: string;
          invited_by: string;
          status: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          email: string;
          expires_at?: string;
          group_id: string;
          id?: string;
          invited_by: string;
          status?: string;
          token?: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          group_id?: string;
          id?: string;
          invited_by?: string;
          status?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_invites_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_invites_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      groups: {
        Row: {
          comments_visible: boolean;
          created_at: string;
          created_by: string;
          description: string;
          format: string;
          id: string;
          invite_code: string;
          name: string;
          pace_visible: boolean;
          unit: string;
        };
        ComputedFields: never;
        Insert: {
          comments_visible?: boolean;
          created_at?: string;
          created_by: string;
          description?: string;
          format: string;
          id?: string;
          invite_code?: string;
          name: string;
          pace_visible?: boolean;
          unit: string;
        };
        Update: {
          comments_visible?: boolean;
          created_at?: string;
          created_by?: string;
          description?: string;
          format?: string;
          id?: string;
          invite_code?: string;
          name?: string;
          pace_visible?: boolean;
          unit?: string;
        };
        Relationships: [
          {
            foreignKeyName: "groups_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          id: string;
          name?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      challenge_group_stats: {
        Args: { _challenge_id: string };
        Returns: {
          active_readers: number;
          books_finished: number;
          member_count: number;
          reading_days: number;
          total_amount: number;
        }[];
      };
      challenge_member_stats: {
        Args: { _challenge_id: string };
        Returns: {
          avatar_url: string;
          books_finished: number;
          name: string;
          read_days: string[];
          total_amount: number;
          user_id: string;
        }[];
      };
      accept_group_invite: { Args: { _token: string }; Returns: string };
      cancel_group_invite: { Args: { _invite_id: string }; Returns: undefined };
      create_group: {
        Args: {
          _comments_visible: boolean;
          _description: string;
          _format: string;
          _name: string;
          _pace_visible: boolean;
          _unit: string;
        };
        Returns: string;
      };
      draw_book: { Args: { _challenge_id: string }; Returns: string };
      invite_to_group: {
        Args: { _email: string; _group_id: string };
        Returns: {
          email: string;
          id: string;
          token: string;
        }[];
      };
      join_group: { Args: { _code: string }; Returns: string };
      leave_group: { Args: { _group_id: string }; Returns: undefined };
      peek_group_invite: {
        Args: { _token: string };
        Returns: {
          email: string;
          expires_at: string;
          group_name: string;
          status: string;
        }[];
      };
      remove_group_member: {
        Args: { _group_id: string; _user_id: string };
        Returns: undefined;
      };
      user_admin_group_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      user_group_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
