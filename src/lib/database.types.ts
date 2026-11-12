export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      allowed_emails: {
        Row: {
          added_by: string | null;
          created_at: string;
          email: string;
          grant_exec: boolean;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          added_by?: string | null;
          created_at?: string;
          email: string;
          grant_exec?: boolean;
          note?: string | null;
        };
        Update: {
          added_by?: string | null;
          created_at?: string;
          email?: string;
          grant_exec?: boolean;
          note?: string | null;
        };
        Relationships: [];
      };
      app_config: {
        Row: {
          key: string;
          updated_at: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          updated_at?: string;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          updated_at?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      chats: {
        Row: {
          created_at: string;
          id: string;
          owner_id: string;
          project_id: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          owner_id?: string;
          project_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          owner_id?: string;
          project_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chats_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chats_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      chunks: {
        Row: {
          content: string;
          created_at: string;
          embed_model: string;
          embedding: string;
          id: string;
          project_id: string | null;
          source_id: string;
          source_type: Database['public']['Enums']['chunk_source'];
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          embed_model: string;
          embedding: string;
          id?: string;
          project_id?: string | null;
          source_id: string;
          source_type: Database['public']['Enums']['chunk_source'];
        };
        Update: {
          content?: string;
          created_at?: string;
          embed_model?: string;
          embedding?: string;
          id?: string;
          project_id?: string | null;
          source_id?: string;
          source_type?: Database['public']['Enums']['chunk_source'];
        };
        Relationships: [
          {
            foreignKeyName: 'chunks_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      message_feedback: {
        Row: {
          comment: string | null;
          created_at: string;
          message_id: string;
          rating: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment?: string | null;
          created_at?: string;
          message_id: string;
          rating: number;
          user_id?: string;
        };
        Update: {
          comment?: string | null;
          created_at?: string;
          message_id?: string;
          rating?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'message_feedback_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'message_feedback_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      messages: {
        Row: {
          attachments: NonNullable<Json>;
          chat_id: string;
          content: string;
          created_at: string;
          id: string;
          model: string | null;
          role: Database['public']['Enums']['message_role'];
          sources: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          attachments?: NonNullable<Json>;
          chat_id: string;
          content: string;
          created_at?: string;
          id?: string;
          model?: string | null;
          role: Database['public']['Enums']['message_role'];
          sources?: NonNullable<Json>;
        };
        Update: {
          attachments?: NonNullable<Json>;
          chat_id?: string;
          content?: string;
          created_at?: string;
          id?: string;
          model?: string | null;
          role?: Database['public']['Enums']['message_role'];
          sources?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'messages_chat_id_fkey';
            columns: ['chat_id'];
            isOneToOne: false;
            referencedRelation: 'chats';
            referencedColumns: ['id'];
          },
        ];
      };
      pending_project_members: {
        Row: {
          added_by: string | null;
          created_at: string;
          email: string;
          project_id: string;
          role: Database['public']['Enums']['project_role'];
        };
        ComputedFields: never;
        Insert: {
          added_by?: string | null;
          created_at?: string;
          email: string;
          project_id: string;
          role: Database['public']['Enums']['project_role'];
        };
        Update: {
          added_by?: string | null;
          created_at?: string;
          email?: string;
          project_id?: string;
          role?: Database['public']['Enums']['project_role'];
        };
        Relationships: [
          {
            foreignKeyName: 'pending_project_members_email_fkey';
            columns: ['email'];
            isOneToOne: false;
            referencedRelation: 'allowed_emails';
            referencedColumns: ['email'];
          },
          {
            foreignKeyName: 'pending_project_members_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          active: boolean;
          created_at: string;
          email: string;
          full_name: string | null;
          id: string;
          is_exec: boolean;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          email: string;
          full_name?: string | null;
          id: string;
          is_exec?: boolean;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          email?: string;
          full_name?: string | null;
          id?: string;
          is_exec?: boolean;
        };
        Relationships: [];
      };
      project_members: {
        Row: {
          created_at: string;
          project_id: string;
          role: Database['public']['Enums']['project_role'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          project_id: string;
          role: Database['public']['Enums']['project_role'];
          user_id: string;
        };
        Update: {
          created_at?: string;
          project_id?: string;
          role?: Database['public']['Enums']['project_role'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'project_members_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'project_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      project_notes: {
        Row: {
          body: string;
          category: Database['public']['Enums']['note_category'];
          created_at: string;
          created_by: string | null;
          id: string;
          project_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string;
          category?: Database['public']['Enums']['note_category'];
          created_at?: string;
          created_by?: string | null;
          id?: string;
          project_id: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          category?: Database['public']['Enums']['note_category'];
          created_at?: string;
          created_by?: string | null;
          id?: string;
          project_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'project_notes_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'project_notes_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      projects: {
        Row: {
          client_name: string | null;
          created_at: string;
          description: string | null;
          drive_folder_id: string | null;
          id: string;
          name: string;
          semester_id: string;
          status: Database['public']['Enums']['project_status'];
        };
        ComputedFields: never;
        Insert: {
          client_name?: string | null;
          created_at?: string;
          description?: string | null;
          drive_folder_id?: string | null;
          id?: string;
          name: string;
          semester_id: string;
          status?: Database['public']['Enums']['project_status'];
        };
        Update: {
          client_name?: string | null;
          created_at?: string;
          description?: string | null;
          drive_folder_id?: string | null;
          id?: string;
          name?: string;
          semester_id?: string;
          status?: Database['public']['Enums']['project_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'projects_semester_id_fkey';
            columns: ['semester_id'];
            isOneToOne: false;
            referencedRelation: 'semesters';
            referencedColumns: ['id'];
          },
        ];
      };
      prompt_templates: {
        Row: {
          body: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          project_id: string | null;
          scope: Database['public']['Enums']['template_scope'];
          title: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          project_id?: string | null;
          scope?: Database['public']['Enums']['template_scope'];
          title: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          project_id?: string | null;
          scope?: Database['public']['Enums']['template_scope'];
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'prompt_templates_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'prompt_templates_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      semesters: {
        Row: {
          created_at: string;
          ends_on: string;
          id: string;
          is_current: boolean;
          name: string;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_on: string;
          id?: string;
          is_current?: boolean;
          name: string;
          starts_on: string;
        };
        Update: {
          created_at?: string;
          ends_on?: string;
          id?: string;
          is_current?: boolean;
          name?: string;
          starts_on?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_add_project_member: {
        Args: {
          p_email: string;
          p_project_id: string;
          p_role: Database['public']['Enums']['project_role'];
        };
        Returns: string;
      };
      can_read_project: { Args: { p_project_id: string }; Returns: boolean };
      can_write_project_notes: { Args: { p_project_id: string }; Returns: boolean };
      hook_before_user_created: { Args: { event: Json }; Returns: Json };
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_exec: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_lead: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_project_lead: { Args: { p_project_id: string }; Returns: boolean };
      is_project_member: { Args: { p_project_id: string }; Returns: boolean };
      match_chunks: {
        Args: {
          filter_embed_model?: string;
          match_count?: number;
          project_ids?: string[];
          query_embedding: string;
        };
        Returns: {
          content: string;
          id: string;
          project_id: string;
          similarity: number;
          source_id: string;
          source_type: Database['public']['Enums']['chunk_source'];
        }[];
      };
      set_current_semester: { Args: { p_semester_id: string }; Returns: undefined };
    };
    Enums: {
      chunk_source: 'chat' | 'note';
      message_role: 'user' | 'assistant' | 'system';
      note_category: 'overview' | 'client_context' | 'scope' | 'decisions' | 'contacts' | 'other';
      project_role: 'pm' | 'sc' | 'consultant';
      project_status: 'active' | 'completed' | 'archived';
      template_scope: 'global' | 'project';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      chunk_source: ['chat', 'note'],
      message_role: ['user', 'assistant', 'system'],
      note_category: ['overview', 'client_context', 'scope', 'decisions', 'contacts', 'other'],
      project_role: ['pm', 'sc', 'consultant'],
      project_status: ['active', 'completed', 'archived'],
      template_scope: ['global', 'project'],
    },
  },
} as const;
